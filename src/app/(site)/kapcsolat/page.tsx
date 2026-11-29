import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import { OpeningHoursList } from "@/components/SiteFooter";
import { getOpeningHours } from "@/lib/data";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Kapcsolat" };

export default async function ContactPage() {
  const hours = await getOpeningHours();
  return (
    <div className="container-page py-16">
      <p className="eyebrow">Kapcsolat</p>
      <h1 className="h1 mt-2">Írj nekünk</h1>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-8">
          <div className="card !p-6">
            <h2 className="font-serif text-2xl">Elérhetőség</h2>
            <p className="mt-3">{site.address}</p>
            <p><a className="link" href={`tel:${site.phoneHref}`}>{site.phone}</a></p>
            <p><a className="link" href={`mailto:${site.publicEmail}`}>{site.publicEmail}</a></p>
            <a className="link mt-3 inline-block text-sm" href={site.mapUrl} target="_blank" rel="noreferrer">Útvonal a térképen →</a>
          </div>
          <div className="card !p-6">
            <h2 className="font-serif text-2xl">Nyitvatartás</h2>
            <div className="mt-3 text-sm"><OpeningHoursList hours={hours} /></div>
          </div>
        </div>
        <div className="card">
          <h2 className="font-serif text-2xl">Üzenet küldése</h2>
          <p className="mt-2 mb-6 text-sm text-muted">Kérdésed van egy kezeléssel kapcsolatban? Írj, és hamarosan válaszolunk.</p>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
