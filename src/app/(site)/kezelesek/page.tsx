import type { Metadata } from "next";
import Link from "next/link";
import { getActiveTreatments, groupByCategory } from "@/lib/data";
import { formatDuration, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Kezelések" };

export default async function TreatmentsPage() {
  const groups = groupByCategory(await getActiveTreatments());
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
            {list.map((t) => (
              <article key={t.id} id={t.id} className="card flex flex-col !p-6">
                <h3 className="font-serif text-2xl">{t.name}</h3>
                <p className="mt-3 flex-1 text-muted">{t.description}</p>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span>{formatDuration(t.duration_min)} · <strong className="text-base">{formatPrice(t.price_huf)}</strong></span>
                  <Link href={`/idopontfoglalas?kezeles=${t.id}`} className="btn-secondary !px-4 !py-2">Időpontot foglalok</Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
