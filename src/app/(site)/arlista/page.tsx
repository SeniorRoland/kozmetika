import type { Metadata } from "next";
import Link from "next/link";
import { getActiveTreatments, groupByCategory } from "@/lib/data";
import { formatDuration, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Árlista" };

export default async function PriceListPage() {
  const groups = groupByCategory(await getActiveTreatments());
  return (
    <div className="container-page max-w-3xl py-16">
      <p className="eyebrow">Árlista</p>
      <h1 className="h1 mt-2">Áraink</h1>
      <p className="mt-4 text-muted">Az árak forintban értendők, és tartalmazzák az áfát.</p>
      <div className="card mt-10 space-y-10">
        {groups.map(([category, list]) => (
          <section key={category}>
            <h2 className="font-serif text-2xl text-rose-dark">{category}</h2>
            <ul className="mt-3 divide-y divide-stone-100">
              {list.map((t) => (
                <li key={t.id} className="flex items-baseline gap-3 py-3">
                  <Link href={`/kezelesek#${t.id}`} className="hover:text-rose-dark">{t.name}</Link>
                  <span className="text-xs text-muted whitespace-nowrap">{formatDuration(t.duration_min)}</span>
                  <span aria-hidden className="flex-1 border-b border-dotted border-stone-300" />
                  <span className="font-medium whitespace-nowrap">{formatPrice(t.price_huf)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-10 text-center">
        <Link href="/idopontfoglalas" className="btn-primary">Időpontot foglalok</Link>
      </div>
    </div>
  );
}
