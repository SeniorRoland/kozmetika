"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteImage,
  moveImage,
  setCoverImage,
  updateImageAlt,
  uploadTreatmentImage,
  type ImageActionResult,
} from "@/app/actions/images";

export type ManagedImage = { id: string; thumbUrl: string; alt: string; isCover: boolean };

const MAX_SIDE = 2400;
const MAX_BYTES = 4 * 1024 * 1024;

/** A böngészőben kicsinyíti a képet, hogy a feltöltés gyors legyen és beleférjen a mérethatárba. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= MAX_BYTES && ["image/jpeg", "image/webp"].includes(file.type)) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // a böngésző nem tudja megnyitni (pl. HEIC): a szerver dönt róla
  }
}

export default function ImageManager({ treatmentId, images }: { treatmentId: string; images: ManagedImage[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, startTransition] = useTransition();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<ImageActionResult>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = [...files];
    const errors: string[] = [];
    for (const [i, original] of list.entries()) {
      setProgress(`Feltöltés: ${i + 1} / ${list.length}`);
      const file = await shrink(original);
      const fd = new FormData();
      fd.set("treatmentId", treatmentId);
      fd.set("file", file);
      try {
        const result = await uploadTreatmentImage(fd);
        if (!result.ok) errors.push(`${original.name}: ${result.error}`);
      } catch {
        errors.push(`${original.name}: a feltöltés nem sikerült.`);
      }
      router.refresh();
    }
    setProgress(null);
    if (errors.length) setError(errors.join(" "));
    if (inputRef.current) inputRef.current.value = "";
  }

  const disabled = busy || progress !== null;

  return (
    <div className="mt-6 border-t border-stone-100 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium">Képek</h3>
        <label className={`btn-secondary !px-4 !py-2 cursor-pointer ${disabled ? "pointer-events-none opacity-60" : ""}`}>
          {progress ?? "+ Képek feltöltése"}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={disabled}
            onChange={(e) => void onFiles(e.target.files)}
          />
        </label>
      </div>
      <p className="mt-1 text-xs text-muted">
        JPG, PNG vagy WebP. A borítókép jelenik meg a listákon, a többi a kezelés oldalán, a megadott sorrendben.
        Az alt szöveg röviden leírja a képet (gyengénlátóknak és a keresőknek).
      </p>
      {error && <p className="alert-error mt-3" role="alert">{error}</p>}

      {images.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Még nincs kép ehhez a kezeléshez.</p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy={disabled}>
          {images.map((img, i) => (
            <li key={img.id} className={`rounded-2xl border p-3 ${img.isCover ? "border-rose-dark" : "border-stone-200"}`}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.thumbUrl} alt={img.alt} className="h-full w-full object-cover" loading="lazy" />
                {img.isCover && (
                  <span className="badge absolute left-2 top-2 bg-rose-dark text-white">Borítókép</span>
                )}
              </div>
              <input
                defaultValue={img.alt}
                maxLength={200}
                placeholder="Alt szöveg, pl. arctisztító kezelés közben"
                aria-label="Alt szöveg"
                className="input mt-2 !py-1.5 text-sm"
                onBlur={(e) => {
                  if (e.target.value.trim() !== img.alt) run(() => updateImageAlt(img.id, e.target.value));
                }}
              />
              <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">
                <button type="button" className="btn-ghost" disabled={disabled || i === 0} onClick={() => run(() => moveImage(img.id, "up"))} aria-label="Előrébb">
                  ←
                </button>
                <button type="button" className="btn-ghost" disabled={disabled || i === images.length - 1} onClick={() => run(() => moveImage(img.id, "down"))} aria-label="Hátrébb">
                  →
                </button>
                {!img.isCover && (
                  <button type="button" className="btn-ghost" disabled={disabled} onClick={() => run(() => setCoverImage(img.id))}>
                    Legyen borító
                  </button>
                )}
                <button
                  type="button"
                  className="btn-ghost ml-auto !text-red-700"
                  disabled={disabled}
                  onClick={() => {
                    if (window.confirm("Biztosan törlöd ezt a képet?")) run(() => deleteImage(img.id));
                  }}
                >
                  Törlés
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
