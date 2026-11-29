import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { blobStore } from "@/lib/blobs";
import { db } from "@/lib/db";

export type TreatmentImage = {
  id: string;
  treatment_id: string;
  blob_key: string;
  width: number;
  height: number;
  alt: string;
  sort_order: number;
  is_cover: boolean;
};

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // a Netlify függvények kérés-mérethatára alatt
const LARGE = 1600;
const THUMB = 640;

/** A kép nyilvános címe. A kulcs egyedi, ezért a kép tartalma sosem változik. */
export function imageUrl(img: Pick<TreatmentImage, "blob_key">, size: "large" | "thumb" = "large") {
  return `/kepek/${size === "thumb" ? `${img.blob_key}-thumb` : img.blob_key}`;
}

/** Feltöltött képből egy nagy és egy kis WebP változat, a tárba mentve. */
export async function storeImage(input: Buffer) {
  const base = sharp(input, { failOn: "error" }).rotate(); // EXIF szerinti forgatás
  const large = await base
    .clone()
    .resize({ width: LARGE, height: LARGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await base
    .clone()
    .resize({ width: THUMB, height: THUMB, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();

  const key = `${randomUUID()}.webp`;
  const store = blobStore();
  await store.set(key, large.data, "image/webp");
  await store.set(`${key}-thumb`, thumb, "image/webp");
  return { key, width: large.info.width, height: large.info.height };
}

export async function deleteStoredImage(key: string) {
  const store = blobStore();
  await Promise.allSettled([store.delete(key), store.delete(`${key}-thumb`)]);
}

export async function getImagesFor(treatmentIds: string[]): Promise<Map<string, TreatmentImage[]>> {
  const map = new Map<string, TreatmentImage[]>();
  if (treatmentIds.length === 0) return map;
  const rows = await db()<TreatmentImage[]>`
    select id, treatment_id, blob_key, width, height, alt, sort_order, is_cover
      from treatment_images
     where treatment_id in ${db()(treatmentIds)}
     order by is_cover desc, sort_order, created_at`;
  for (const r of rows) map.set(r.treatment_id, [...(map.get(r.treatment_id) ?? []), r]);
  return map;
}

/** A borítókép: a megjelölt, vagy ha nincs, az első kép. */
export function coverOf(images: TreatmentImage[] | undefined) {
  return images?.find((i) => i.is_cover) ?? images?.[0];
}
