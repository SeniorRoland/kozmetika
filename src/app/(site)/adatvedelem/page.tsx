import type { Metadata } from "next";
import { marked } from "marked";
import CookieSettingsLink from "@/components/consent/CookieSettingsLink";
import tajekoztato from "@/content/adatkezelesi-tajekoztato.md";

export const metadata: Metadata = { title: "Adatkezelési tájékoztató" };

// A tájékoztató szövege: src/content/adatkezelesi-tajekoztato.md (ott szerkeszthető).
// A fájl a repository része, ezért a belőle készült HTML megbízható.
const html = marked.parse(tajekoztato, { async: false, gfm: true });

export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-16">
      <p className="eyebrow">Adatvédelem</p>
      <article className="legal card mt-4 text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
      <div id="cookie" className="card mt-6 scroll-mt-24 text-sm">
        <h2 className="font-serif text-2xl">Cookie beállítások</h2>
        <p className="mt-2 text-muted">
          A cookie-kkal kapcsolatos döntésedet itt bármikor megtekintheted és módosíthatod:{" "}
          <CookieSettingsLink className="link" />.
        </p>
      </div>
    </div>
  );
}
