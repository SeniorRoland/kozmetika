import type { Metadata } from "next";
import Link from "next/link";
import { getActiveTreatments, groupByCategory } from "@/lib/data";
import TreatmentPicture from "@/components/TreatmentImage";
import { formatDuration, formatPrice } from "@/lib/format";
import { coverOf, getImagesFor } from "@/lib/images";

export const metadata: Metadata = { title: "Kezelések" };

export default async function TreatmentsPage() {
  const treatments = await getActiveTreatments();
  const groups = groupByCategory(treatments);
  const images = await getImagesFor(treatments.map((t) => t.id));
  return (
    <div className="container-page py-16">
      <p className="eyebrow">Kezelések</p>
      <h1 className="h1 mt-2">Kezeléseink</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Minden kezelést bőrdiagnosztikával kezdünk, hogy a számodra legmegfelelőbb megoldást válasszuk.
      </p>
      {groups.map(([category, list]) => (
        <section key={category} className="mt-14">
          <h2 className="h2">{category}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {list.map((t) => {
              const cover = coverOf(images.get(t.id));
              return (
              <article key={t.id} id={t.id} className="card flex flex-col overflow-hidden !p-0">
                {cover && (
                  <Link href={`/kezelesek/${t.id}`} className="block aspect-[16/9] overflow-hidden bg-stone-100" tabIndex={-1}>
                    <TreatmentPicture image={cover} fallbackAlt={t.name} className="h-full w-full object-cover transition hover:scale-105" />
                  </Link>
                )}
                <div className="flex flex-1 flex-col p-6">
                <h3 className="font-serif text-2xl">
                  <Link href={`/kezelesek/${t.id}`} className="hover:text-rose-dark">{t.name}</Link>
                </h3>
                <p className="mt-3 flex-1 text-muted">{t.description}</p>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span>{formatDuration(t.duration_min)} · <strong className="text-base">{formatPrice(t.price_huf)}</strong></span>
                  <Link href={`/idopontfoglalas?kezeles=${t.id}`} className="btn-secondary !px-4 !py-2">Időpontot foglalok</Link>
                </div>
                </div>
              </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
