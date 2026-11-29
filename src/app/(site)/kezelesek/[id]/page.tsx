import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TreatmentPicture from "@/components/TreatmentImage";
import { getActiveTreatment } from "@/lib/data";
import { formatDuration, formatPrice } from "@/lib/format";
import { coverOf, getImagesFor, imageUrl } from "@/lib/images";

// Az egyes kezelések oldala az első megnyitáskor készül el, utána gyorsítótárból jön.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/kezelesek/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = await getActiveTreatment(id);
  if (!t) return { title: "Kezelés" };
  const cover = coverOf((await getImagesFor([t.id])).get(t.id));
  return {
    title: t.name,
    description: t.description.slice(0, 160),
    openGraph: cover ? { images: [{ url: imageUrl(cover), width: cover.width, height: cover.height }] } : undefined,
  };
}

export default async function TreatmentPage({ params }: PageProps<"/kezelesek/[id]">) {
  const { id } = await params;
  const t = await getActiveTreatment(id);
  if (!t) notFound();
  const images = (await getImagesFor([t.id])).get(t.id) ?? [];
  const cover = coverOf(images);
  const gallery = images.filter((img) => img !== cover);

  return (
    <div className="container-page py-16">
      <Link href="/kezelesek" className="link text-sm">← Összes kezelés</Link>
      <div className={`mt-6 grid gap-10 ${cover ? "lg:grid-cols-[1.1fr_1fr] lg:items-start" : ""}`}>
        {cover && (
          <a href={imageUrl(cover)} target="_blank" rel="noopener" className="block overflow-hidden rounded-3xl bg-stone-100">
            <TreatmentPicture image={cover} size="large" fallbackAlt={t.name} eager className="max-h-[70vh] w-full object-cover" />
          </a>
        )}
        <div className="max-w-2xl">
          <p className="eyebrow">{t.category}</p>
          <h1 className="h1 mt-2">{t.name}</h1>
          <p className="mt-6 whitespace-pre-line text-lg text-muted">{t.description}</p>
          <p className="mt-8 text-lg">
            {formatDuration(t.duration_min)} · <strong>{formatPrice(t.price_huf)}</strong>
          </p>
          <Link href={`/idopontfoglalas?kezeles=${t.id}`} className="btn-primary mt-6">Időpontot foglalok</Link>
        </div>
      </div>

      {gallery.length > 0 && (
        <section className="mt-16">
          <h2 className="h2">Képek</h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            {gallery.map((img) => (
              <li key={img.id}>
                <a href={imageUrl(img)} target="_blank" rel="noopener" className="block aspect-[4/3] overflow-hidden rounded-2xl bg-stone-100">
                  <TreatmentPicture image={img} fallbackAlt={t.name} className="h-full w-full object-cover transition hover:scale-105" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
