import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { defaultStorage, storeFor, type StorageKind } from "@/lib/blobs";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export type TreatmentImage = {
  id: string;
  treatment_id: string;
  blob_key: string;
  width: number;
  height: number;
  alt: string;
  sort_order: number;
  is_cover: boolean;
  storage: StorageKind;
};

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // a Netlify függvények kérés-mérethatára alatt
const LARGE = 1600;
const THUMB = 640;

/**
 * A kép nyilvános címe. A kulcs egyedi, ezért a kép tartalma sosem változik. Az FTP-s képeket a
 * böngésző közvetlenül a képtárhelyről tölti le, a többit a /kepek/<kulcs> útvonal adja.
 */
export function imageUrl(img: Pick<TreatmentImage, "blob_key" | "storage">, size: "large" | "thumb" = "large") {
  const key = size === "thumb" ? thumbKey(img.blob_key, img.storage) : img.blob_key;
  const base = img.storage === "ftp" ? env.imageBaseUrl : "";
  return base ? `${base}/${key}` : `/kepek/${key}`;
}

/**
 * A kis kép kulcsa. Netlify Blobsban "<uuid>.webp-thumb" (a /kepek útvonal adja a típust), FTP-n
 * "<uuid>-thumb.webp", hogy a webszerver a kiterjesztésből helyes típussal (image/webp) adja ki.
 */
function thumbKey(key: string, storage: StorageKind) {
  return storage === "ftp" ? key.replace(/\.webp$/, "-thumb.webp") : `${key}-thumb`;
}

/** Feltöltött képből egy nagy és egy kis WebP változat, az új képek tárába mentve. */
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
  const storage = defaultStorage();
  await storeFor(storage).set([
    { key, data: large.data, contentType: "image/webp" },
    { key: thumbKey(key, storage), data: thumb, contentType: "image/webp" },
  ]);
  return { key, storage, width: large.info.width, height: large.info.height };
}

/** A kép mindkét változatának törlése abból a tárból, ahová feltöltöttük. Hibát nem dob. */
export async function deleteStoredImage(img: Pick<TreatmentImage, "blob_key" | "storage">) {
  try {
    await storeFor(img.storage).delete([img.blob_key, thumbKey(img.blob_key, img.storage)]);
  } catch (e) {
    console.error("A képfájl törlése nem sikerült", img.blob_key, e);
  }
}

export async function getImagesFor(treatmentIds: string[]): Promise<Map<string, TreatmentImage[]>> {
  const map = new Map<string, TreatmentImage[]>();
  if (treatmentIds.length === 0) return map;
  const rows = await db()<TreatmentImage[]>`
    select id, treatment_id, blob_key, width, height, alt, sort_order, is_cover, storage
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
