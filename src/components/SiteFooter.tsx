import Link from "next/link";
import CookieSettingsLink from "@/components/consent/CookieSettingsLink";
import { site } from "@/lib/site";
import { WEEKDAYS } from "@/lib/format";
import type { OpeningHour } from "@/lib/types";

export default function SiteFooter({ hours }: { hours: OpeningHour[] }) {
  return (
    <footer className="mt-24 bg-ink text-stone-300">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-3">
        <div>
          <p className="font-serif text-2xl text-white">{site.name}</p>
          <p className="mt-3 text-sm">{site.tagline}</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-stone-400">Elérhetőség</p>
          <p>{site.address}</p>
          <p><a href={`tel:${site.phoneHref}`} className="hover:text-white">{site.phone}</a></p>
          <p><a href={`mailto:${site.publicEmail}`} className="hover:text-white">{site.publicEmail}</a></p>
        </div>
        <div className="text-sm">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-stone-400">Nyitvatartás</p>
          <OpeningHoursList hours={hours} />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap justify-between gap-2 py-5 text-xs text-stone-400">
          <span>© {new Date().getFullYear()} {site.name}</span>
          <span className="flex gap-4">
            <CookieSettingsLink className="hover:text-white" />
            <Link href="/adatvedelem" className="hover:text-white">Adatkezelési tájékoztató</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}

export function OpeningHoursList({ hours }: { hours: OpeningHour[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
      {hours.map((h) => (
        <div key={h.weekday} className="contents">
          <dt>{WEEKDAYS[h.weekday]}</dt>
          <dd>{h.open_time && h.close_time ? `${h.open_time.slice(0, 5)} – ${h.close_time.slice(0, 5)}` : "Zárva"}</dd>
        </div>
      ))}
    </dl>
  );
}
