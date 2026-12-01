import type { Metadata } from "next";
import { marked } from "marked";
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
    </div>
  );
}
