"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn as authSignIn, signOut as authSignOut } from "@/auth";
import { requireAdmin } from "@/lib/auth";
import { bookingError } from "@/lib/booking-errors";
import { loadMailData, logRejected } from "@/lib/bookings";
import { db } from "@/lib/db";
import { bookingCancelledEmail, sendEmail } from "@/lib/email";
import { deleteStoredImage, type TreatmentImage } from "@/lib/images";
import { timeToMinutes, zonedToUtc } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { adminBookingSchema, firstError } from "@/lib/validation";

export type FormState = { status: "idle" | "ok" | "error"; message?: string };

// ---------------------------------------------------------------- belépés

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await authSignIn("credentials", {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: "/admin",
    });
  } catch (e) {
    if (e instanceof AuthError) return { status: "error", message: "Hibás email cím vagy jelszó." };
    throw e; // a sikeres belépés átirányítását tovább kell engedni
  }
  return { status: "ok" };
}

export async function signOut() {
  await authSignOut({ redirectTo: "/admin/belepes" });
}

// ---------------------------------------------------------------- foglalások

export async function cancelBookingAsAdmin(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const notify = formData.get("notify") === "on";

  const [updated] = await db()<Booking[]>`
    update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'admin'
     where id = ${id} and status in ('pending', 'confirmed')
    returning *`;

  // Admin által rögzített foglalásról nem megy levél (a vendégnek nincs foglalási linkje sem).
  if (updated && notify && updated.created_by === "customer") {
    await Promise.allSettled([sendEmail(bookingCancelledEmail(await loadMailData(updated), true))]).then(logRejected);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/foglalasok/${id}`);
}

export type AdminBookingResult = { ok: true; id: string } | { ok: false; error: string; slotTaken?: boolean };

/**
 * Foglalás rögzítése az admin felületről (pl. telefonos bejelentkezésnél): azonnal megerősített,
 * nincs vendég link, és nem megy ki email. A szabályokat a create_booking_admin ellenőrzi.
 */
export async function createBookingAsAdmin(input: unknown): Promise<AdminBookingResult> {
  await requireAdmin();
  const parsed = adminBookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;
  const startAt = zonedToUtc(d.date, timeToMinutes(d.time)).toISOString();

  let id: string;
  try {
    [{ id }] = await db()<{ id: string }[]>`
      select create_booking_admin(${d.treatmentIds}::uuid[], ${startAt}, ${d.name}, ${d.email},
                                  ${d.phone}, ${d.note}, ${d.force}) as id`;
  } catch (e) {
    const err = bookingError(e, true);
    if (!err.code) console.error("create_booking_admin hiba", e);
    return { ok: false, error: err.message, slotTaken: err.code === "SLOT_TAKEN" };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, id };
}

/** Admin által rögzített foglalás végleges törlése (a tételeivel együtt). Email nem megy ki. */
export async function deleteBookingAsAdmin(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  await db()`delete from bookings where id = ${id} and created_by = 'admin'`;
  revalidatePath("/admin", "layout");
  redirect("/admin");
}

// ---------------------------------------------------------------- kezelések

const treatmentSchema = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  category: z.string().trim().min(1, "Add meg a kategóriát.").max(80),
  name: z.string().trim().min(2, "Add meg a kezelés nevét.").max(120),
  description: z.string().trim().max(2000),
  duration_min: z.coerce.number().int().min(5, "Az időtartam legalább 5 perc.").max(480),
  price_huf: z.coerce.number().int().min(0, "Az ár nem lehet negatív."),
  sort_order: z.coerce.number().int().default(0),
  active: z.boolean(),
});

export async function saveTreatment(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = treatmentSchema.safeParse({
    ...Object.fromEntries(formData),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const { id, ...v } = parsed.data;
  try {
    if (id) {
      await db()`
        update treatments set category = ${v.category}, name = ${v.name}, description = ${v.description},
               duration_min = ${v.duration_min}, price_huf = ${v.price_huf}, sort_order = ${v.sort_order},
               active = ${v.active}, updated_at = now()
         where id = ${id}`;
    } else {
      await db()`
        insert into treatments (category, name, description, duration_min, price_huf, sort_order, active)
        values (${v.category}, ${v.name}, ${v.description}, ${v.duration_min}, ${v.price_huf}, ${v.sort_order}, ${v.active})`;
    }
  } catch (e) {
    console.error(e);
    return { status: "error", message: "Mentési hiba." };
  }

  revalidatePath("/", "layout");
  return { status: "ok", message: id ? "Mentve." : "Kezelés hozzáadva." };
}

export async function deleteTreatment(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  // A korábbi foglalások megmaradnak (a kezelés neve és ára el van mentve bennük).
  // A képek sorai a kezeléssel együtt törlődnek, a képfájlokat külön töröljük a tárból.
  const images = await db()<Pick<TreatmentImage, "blob_key" | "storage">[]>`
    delete from treatment_images where treatment_id = ${id} returning blob_key, storage`;
  await db()`delete from treatments where id = ${id}`;
  await Promise.all(images.map((i) => deleteStoredImage(i)));
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- beállítások

const settingsSchema = z.object({
  cancel_deadline_days: z.coerce.number().int().min(0).max(60),
  slot_step_min: z.coerce.number().int().min(5).max(240),
  min_notice_hours: z.coerce.number().int().min(0).max(720),
  booking_horizon_days: z.coerce.number().int().min(1).max(365),
  pending_expiry_min: z.coerce.number().int().min(5).max(1440),
  notification_email: z.union([z.email("Érvénytelen email cím."), z.literal("")]),
});

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "error", message: `Érvénytelen érték: ${issue.path.join(".")} – ${issue.message}` };
  }
  const s = parsed.data;
  await db()`
    update settings set cancel_deadline_days = ${s.cancel_deadline_days}, slot_step_min = ${s.slot_step_min},
           min_notice_hours = ${s.min_notice_hours}, booking_horizon_days = ${s.booking_horizon_days},
           pending_expiry_min = ${s.pending_expiry_min}, notification_email = ${s.notification_email || null},
           updated_at = now()
     where id = 1`;
  revalidatePath("/", "layout");
  return { status: "ok", message: "Beállítások mentve." };
}

const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function saveOpeningHours(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const rows: { weekday: number; open_time: string | null; close_time: string | null }[] = [];
  for (let d = 1; d <= 7; d++) {
    const open = formData.get(`open_${d}`) === "on";
    const from = String(formData.get(`from_${d}`) ?? "");
    const to = String(formData.get(`to_${d}`) ?? "");
    if (open) {
      if (!timeRe.test(from) || !timeRe.test(to) || from >= to) {
        return { status: "error", message: "Minden nyitott napnál adj meg érvényes nyitást és zárást (nyitás < zárás)." };
      }
      rows.push({ weekday: d, open_time: from, close_time: to });
    } else {
      rows.push({ weekday: d, open_time: null, close_time: null });
    }
  }
  await db().begin(async (tx) => {
    for (const r of rows) {
      await tx`
        insert into opening_hours (weekday, open_time, close_time)
        values (${r.weekday}, ${r.open_time}::time, ${r.close_time}::time)
        on conflict (weekday) do update set open_time = excluded.open_time, close_time = excluded.close_time`;
    }
  });
  revalidatePath("/", "layout");
  return { status: "ok", message: "Nyitvatartás mentve. A már meglévő foglalásokat ez nem módosítja." };
}

const closureSchema = z
  .object({
    start_date: z.iso.date("Adj meg kezdő dátumot."),
    end_date: z.iso.date("Adj meg záró dátumot."),
    reason: z.string().trim().max(200),
  })
  .refine((v) => v.end_date >= v.start_date, "A záró dátum nem lehet korábbi a kezdőnél.");

export async function addClosure(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = closureSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };
  const c = parsed.data;
  await db()`insert into closures (start_date, end_date, reason) values (${c.start_date}, ${c.end_date}, ${c.reason})`;
  revalidatePath("/admin/beallitasok");
  return { status: "ok", message: "Zárva tartás hozzáadva. A meglévő foglalásokat ellenőrizd a foglalások között." };
}

export async function deleteClosure(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  await db()`delete from closures where id = ${id}`;
  revalidatePath("/admin/beallitasok");
}
