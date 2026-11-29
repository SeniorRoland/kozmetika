import Link from "next/link";
import { getActiveTreatments, groupByCategory } from "@/lib/data";
import TreatmentPicture from "@/components/TreatmentImage";
import { formatDuration, formatPrice } from "@/lib/format";
import { coverOf, getImagesFor } from "@/lib/images";
import { site } from "@/lib/site";

export default async function HomePage() {
  const treatments = await getActiveTreatments();
  const featured = treatments.slice(0, 3);
  const images = await getImagesFor(featured.map((t) => t.id));
  const categories = groupByCategory(treatments).map(([c]) => c);

  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-blush" />
        <div aria-hidden className="absolute -bottom-40 right-40 h-72 w-72 rounded-full bg-sage/25" />
        <div className="container-page relative grid gap-10 py-20 sm:py-28 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow">Kozmetika · {site.address.split(",")[0]}</p>
            <h1 className="h1 mt-4 max-w-xl">Szánj időt magadra. A bőröd megérdemli.</h1>
            <p className="mt-6 max-w-lg text-lg text-muted">
              Személyre szabott arckezelések, szempilla- és szemöldökformázás, gyantázás nyugodt, barátságos
              környezetben. Foglalj időpontot online, pár kattintással.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/idopontfoglalas" className="btn-primary">Időpontot foglalok</Link>
              <Link href="/kezelesek" className="btn-secondary">Kezelések megtekintése</Link>
            </div>
          </div>
          <div className="card relative">
            <p className="eyebrow">Miért hozzánk?</p>
            <ul className="mt-4 space-y-4 text-sm">
              <li><strong className="block font-serif text-xl">Személyre szabott kezelés</strong>Minden alkalommal a bőröd aktuális állapotához igazítunk.</li>
              <li><strong className="block font-serif text-xl">Minőségi termékek</strong>Bőrbarát, professzionális kozmetikumokkal dolgozunk.</li>
              <li><strong className="block font-serif text-xl">Egyszerű foglalás</strong>Látod a szabad időpontokat, és azonnal foglalhatsz.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Kezelések</p>
            <h2 className="h2 mt-2">Népszerű kezeléseink</h2>
          </div>
          <Link href="/kezelesek" className="link text-sm">Összes kezelés →</Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {featured.map((t) => {
            const cover = coverOf(images.get(t.id));
            return (
            <article key={t.id} className="card flex flex-col overflow-hidden !p-0">
              {cover && (
                <Link href={`/kezelesek/${t.id}`} className="block aspect-[4/3] overflow-hidden bg-stone-100" tabIndex={-1}>
                  <TreatmentPicture image={cover} fallbackAlt={t.name} className="h-full w-full object-cover transition hover:scale-105" />
                </Link>
              )}
              <div className="flex flex-1 flex-col p-6">
              <p className="text-xs text-muted">{t.category}</p>
              <h3 className="mt-1 font-serif text-2xl">
                <Link href={`/kezelesek/${t.id}`} className="hover:text-rose-dark">{t.name}</Link>
              </h3>
              <p className="mt-3 flex-1 text-sm text-muted">{t.description}</p>
              <div className="mt-6 flex items-center justify-between text-sm">
                <span>{formatDuration(t.duration_min)} · <strong>{formatPrice(t.price_huf)}</strong></span>
                <Link href={`/idopontfoglalas?kezeles=${t.id}`} className="link">Foglalás</Link>
              </div>
              </div>
            </article>
            );
          })}
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container-page">
          <div className="card flex flex-col items-start gap-6 bg-blush !shadow-none sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif text-3xl">Foglalj időpontot még ma</h2>
              <p className="mt-2 text-muted">{categories.join(" · ")}</p>
            </div>
            <Link href="/idopontfoglalas" className="btn-primary shrink-0">Szabad időpontok</Link>
          </div>
        </section>
      )}
    </>
  );
}
