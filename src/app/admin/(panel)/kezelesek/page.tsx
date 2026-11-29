import { deleteTreatment, saveTreatment } from "@/app/actions/admin";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import ImageManager from "@/components/admin/ImageManager";
import TreatmentFields from "@/components/admin/TreatmentFields";
import { requireAdmin } from "@/lib/auth";
import { formatDuration, formatPrice } from "@/lib/format";
import { getAllTreatments } from "@/lib/data";
import { getImagesFor, imageUrl } from "@/lib/images";

export default async function AdminTreatmentsPage() {
  await requireAdmin();
  const treatments = await getAllTreatments();
  const images = await getImagesFor(treatments.map((t) => t.id));
  const categories = [...new Set(treatments.map((t) => t.category))];

  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-4xl">Kezelések és árak</h1>
      <p className="mt-2 text-sm text-muted">
        Az itt megadott kezelések jelennek meg a Kezelések és az Árlista oldalon, és ezekre lehet foglalni. Az
        inaktív kezelés nem látszik a weboldalon. A már meglévő foglalások ára nem változik.
      </p>

      <details className="card mt-8 !p-6" open={treatments.length === 0}>
        <summary className="cursor-pointer font-serif text-2xl">+ Új kezelés</summary>
        <ActionForm action={saveTreatment} submitLabel="Hozzáadás" className="mt-4">
          <TreatmentFields categories={categories} />
        </ActionForm>
        <p className="mt-3 text-xs text-muted">Képeket a kezelés mentése után, a kezelést lenyitva tölthetsz fel.</p>
      </details>

      <div className="mt-6 space-y-4">
        {treatments.map((t) => (
          <details key={t.id} className={`card !p-6 ${t.active ? "" : "opacity-70"}`}>
            <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-2">
              <span>
                <span className="text-xs text-muted">{t.category}</span>
                <span className="ml-2 font-medium">{t.name}</span>
                {!t.active && <span className="badge ml-2 bg-stone-200 text-stone-600">Inaktív</span>}
              </span>
              <span className="text-sm">
                {(images.get(t.id)?.length ?? 0) > 0 && <span className="mr-2 text-xs text-muted">{images.get(t.id)!.length} kép ·</span>}
                {formatDuration(t.duration_min)} · <strong>{formatPrice(t.price_huf)}</strong>
              </span>
            </summary>
            <ActionForm action={saveTreatment} className="mt-4">
              <TreatmentFields t={t} categories={categories} />
            </ActionForm>
            <ImageManager
              treatmentId={t.id}
              images={(images.get(t.id) ?? [])
                .toSorted((a, b) => a.sort_order - b.sort_order)
                .map((img) => ({ id: img.id, thumbUrl: imageUrl(img, "thumb"), alt: img.alt, isCover: img.is_cover }))}
            />
            <form action={deleteTreatment} className="mt-3 text-right">
              <input type="hidden" name="id" value={t.id} />
              <ConfirmButton className="btn-ghost !text-red-700" message={`Biztosan törlöd: ${t.name}? A képei is törlődnek, a korábbi foglalások megmaradnak.`}>
                Kezelés törlése
              </ConfirmButton>
            </form>
          </details>
        ))}
      </div>
    </div>
  );
}
