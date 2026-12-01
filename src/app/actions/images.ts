"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteStoredImage, MAX_UPLOAD_BYTES, storeImage, type TreatmentImage } from "@/lib/images";

export type ImageActionResult = { ok: true } | { ok: false; error: string };

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function done(): ImageActionResult {
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function uploadTreatmentImage(formData: FormData): Promise<ImageActionResult> {
  await requireAdmin();
  const treatmentId = z.uuid().safeParse(formData.get("treatmentId"));
  const file = formData.get("file");
  if (!treatmentId.success) return { ok: false, error: "Ismeretlen kezelés." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Nincs kiválasztott kép." };
  if (!ALLOWED_TYPES.includes(file.type)) return { ok: false, error: "Csak JPG, PNG vagy WebP kép tölthető fel." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "A kép túl nagy (legfeljebb 4 MB)." };

  const [treatment] = await db()`select id from treatments where id = ${treatmentId.data}`;
  if (!treatment) return { ok: false, error: "Ismeretlen kezelés." };

  let stored;
  try {
    stored = await storeImage(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    console.error("Képfeldolgozási hiba", e);
    return { ok: false, error: "A képet nem sikerült feldolgozni. Próbálj másik fájlt." };
  }

  const alt = z.string().trim().max(200).catch("").parse(formData.get("alt") ?? "");
  try {
    await db()`
      insert into treatment_images (treatment_id, blob_key, storage, width, height, alt, sort_order, is_cover)
      select ${treatmentId.data}, ${stored.key}, ${stored.storage}, ${stored.width}, ${stored.height}, ${alt},
             coalesce(max(sort_order), 0) + 1,
             not exists (select 1 from treatment_images where treatment_id = ${treatmentId.data} and is_cover)
        from treatment_images where treatment_id = ${treatmentId.data}`;
  } catch (e) {
    console.error(e);
    await deleteStoredImage({ blob_key: stored.key, storage: stored.storage });
    return { ok: false, error: "Mentési hiba, próbáld újra." };
  }
  return done();
}

export async function updateImageAlt(id: string, alt: string): Promise<ImageActionResult> {
  await requireAdmin();
  const parsed = z.object({ id: z.uuid(), alt: z.string().trim().max(200) }).safeParse({ id, alt });
  if (!parsed.success) return { ok: false, error: "Hibás adat (az alt szöveg legfeljebb 200 karakter)." };
  await db()`update treatment_images set alt = ${parsed.data.alt} where id = ${parsed.data.id}`;
  return done();
}

export async function setCoverImage(id: string): Promise<ImageActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Hibás kép." };
  await db().begin(async (tx) => {
    const [img] = await tx<TreatmentImage[]>`select treatment_id from treatment_images where id = ${id}`;
    if (!img) return;
    await tx`update treatment_images set is_cover = false where treatment_id = ${img.treatment_id} and is_cover`;
    await tx`update treatment_images set is_cover = true where id = ${id}`;
  });
  return done();
}

export async function moveImage(id: string, direction: "up" | "down"): Promise<ImageActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Hibás kép." };
  await db().begin(async (tx) => {
    const [img] = await tx<TreatmentImage[]>`select treatment_id from treatment_images where id = ${id}`;
    if (!img) return;
    const list = await tx<{ id: string }[]>`
      select id from treatment_images where treatment_id = ${img.treatment_id} order by sort_order, created_at`;
    const ids = list.map((r) => r.id);
    const i = ids.indexOf(id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (const [index, imageId] of ids.entries()) {
      await tx`update treatment_images set sort_order = ${index + 1} where id = ${imageId}`;
    }
  });
  return done();
}

export async function deleteImage(id: string): Promise<ImageActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Hibás kép." };
  const [removed] = await db()<TreatmentImage[]>`delete from treatment_images where id = ${id} returning *`;
  if (!removed) return done();
  if (removed.is_cover) {
    // Új borító: a sorrendben első megmaradt kép
    await db()`
      update treatment_images set is_cover = true
       where id = (select id from treatment_images where treatment_id = ${removed.treatment_id}
                    order by sort_order, created_at limit 1)`;
  }
  await deleteStoredImage(removed);
  return done();
}
