"use server";

import { redirect } from "next/navigation";
import { canCancel, findBookingByToken, logRejected, toMailData } from "@/lib/bookings";
import { getSettings } from "@/lib/data";
import { db } from "@/lib/db";
import {
  bookingCancelledEmail,
  bookingConfirmedEmail,
  confirmRequestEmail,
  salonNotificationEmail,
  sendEmail,
} from "@/lib/email";
import { env } from "@/lib/env";
import { generateToken, hashToken } from "@/lib/token";
import type { Booking } from "@/lib/types";
import { bookingSchema, firstError } from "@/lib/validation";

export type CreateBookingResult =
  | { ok: true; email: string; expiryMin: number }
  | { ok: false; error: string; slotTaken?: boolean };

const DB_ERRORS: Record<string, string> = {
  SLOT_TAKEN: "Ezt az időpontot közben valaki lefoglalta. Kérjük, válassz másikat.",
  TOO_SOON: "Ez az időpont már túl közel van, kérjük, válassz későbbit.",
  TOO_FAR: "Ilyen messzire előre még nem lehet foglalni.",
  OUTSIDE_OPENING_HOURS: "Ez az időpont nyitvatartási időn kívül esik.",
  INVALID_SLOT: "Érvénytelen időpont.",
  CLOSED_DAY: "Ezen a napon zárva vagyunk.",
  TREATMENT_NOT_FOUND: "A kiválasztott kezelés nem foglalható.",
};

export async function createBooking(input: unknown): Promise<CreateBookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data;
  if (data.website) return { ok: false, error: "Hibás kérés." };

  const token = generateToken();
  let booking: Booking;
  try {
    // A create_booking függvény ellenőriz minden szabályt, és kizárja az ütközést.
    // A 18 év feletti nyilatkozat idejét ugyanabban a tranzakcióban mentjük.
    booking = await db().begin(async (tx) => {
      const [{ id }] = await tx<{ id: string }[]>`
        select create_booking(${data.treatmentId}, ${data.startAt}, ${data.name}, ${data.email},
                              ${data.phone}, ${data.note}, ${hashToken(token)}) as id`;
      const [b] = await tx<Booking[]>`
        update bookings set adult_confirmed_at = now() where id = ${id} returning *`;
      return b;
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    const code = Object.keys(DB_ERRORS).find((k) => message.includes(k));
    if (!code) console.error("create_booking hiba", e);
    return {
      ok: false,
      error: code ? DB_ERRORS[code] : "Nem sikerült a foglalás, kérjük, próbáld újra.",
      slotTaken: code === "SLOT_TAKEN",
    };
  }

  const settings = await getSettings();
  const durationMin = Math.round((new Date(booking.end_at).getTime() - new Date(booking.start_at).getTime()) / 60000);

  try {
    await sendEmail(confirmRequestEmail({ ...toMailData(booking), durationMin }, token, settings.pending_expiry_min));
  } catch (e) {
    console.error(e);
    // Ha a levél nem ment ki, ne foglalja tovább az időpontot.
    await db()`delete from bookings where id = ${booking.id}`;
    return {
      ok: false,
      error: "Nem sikerült elküldeni a megerősítő emailt. Kérjük, ellenőrizd a címet, és próbáld újra.",
    };
  }

  return { ok: true, email: data.email, expiryMin: settings.pending_expiry_min };
}

export async function confirmBooking(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const booking = await findBookingByToken(token);
  if (!booking) redirect(`/foglalas/${encodeURIComponent(token)}`);

  const [updated] = await db()<Booking[]>`
    update bookings set status = 'confirmed', confirmed_at = now()
     where id = ${booking.id} and status = 'pending' and expires_at > now()
    returning *`;

  if (updated) {
    const settings = await getSettings();
    const salon = settings.notification_email || env.salonEmail;
    const mail = toMailData(updated);
    await Promise.allSettled([
      sendEmail(bookingConfirmedEmail(mail, token, settings.cancel_deadline_days)),
      salon
        ? sendEmail(salonNotificationEmail(salon, mail, "confirmed", `${env.siteUrl}/admin/foglalasok/${updated.id}`))
        : Promise.resolve(),
    ]).then(logRejected);
  }
  redirect(`/foglalas/${token}`);
}

export async function cancelBookingByCustomer(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const booking = await findBookingByToken(token);
  if (!booking) redirect(`/foglalas/${encodeURIComponent(token)}`);

  const settings = await getSettings();
  if (!canCancel(booking, settings.cancel_deadline_days)) {
    redirect(`/foglalas/${token}?hiba=hatarido`);
  }

  const wasConfirmed = booking.status === "confirmed";
  const [updated] = await db()<Booking[]>`
    update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'customer'
     where id = ${booking.id} and status in ('pending', 'confirmed')
       and start_at - make_interval(days => ${settings.cancel_deadline_days}) >= now()
    returning *`;

  if (updated) {
    const mail = toMailData(updated);
    const salon = settings.notification_email || env.salonEmail;
    await Promise.allSettled([
      sendEmail(bookingCancelledEmail(mail, false)),
      wasConfirmed && salon
        ? sendEmail(salonNotificationEmail(salon, mail, "cancelled", `${env.siteUrl}/admin/foglalasok/${updated.id}`))
        : Promise.resolve(),
    ]).then(logRejected);
  }
  redirect(`/foglalas/${token}`);
}
