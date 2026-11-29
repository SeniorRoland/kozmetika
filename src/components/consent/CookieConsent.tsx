"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onOpenCookieSettings, readConsent, saveConsent } from "@/lib/consent";
import { useConsent } from "./useConsent";

const categories = [
  {
    key: "necessary",
    title: "Szükséges",
    text: "Az oldal működéséhez kellenek (pl. a cookie döntésed megjegyzése, admin belépés). Nem kapcsolhatók ki.",
  },
  {
    key: "statistics",
    title: "Statisztika",
    text: "Névtelen látogatottsági adatok, hogy lássuk, mely oldalak hasznosak, és javíthassuk az oldalt.",
  },
  {
    key: "marketing",
    title: "Marketing",
    text: "Hirdetések és közösségi média (pl. Facebook) mérőkódjai, hogy releváns ajánlatokat mutathassunk.",
  },
] as const;

type Choice = { statistics: boolean; marketing: boolean };

export default function CookieConsent() {
  const consent = useConsent();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<Choice>({ statistics: false, marketing: false });

  useEffect(
    () =>
      onOpenCookieSettings(() => {
        const c = readConsent();
        setDraft({ statistics: c?.statistics ?? false, marketing: c?.marketing ?? false });
        setSettingsOpen(true);
      }),
    [],
  );

  // Szerveren és az első renderkor még nem tudjuk, döntött-e: ilyenkor nem mutatunk semmit.
  if (consent === undefined) return null;
  if (consent !== null && !settingsOpen) return null;

  function decide(choice: Choice) {
    const before = readConsent();
    saveConsent(choice);
    setSettingsOpen(false);
    // Visszavont hozzájárulásnál a már betöltött szkriptek csak újratöltéssel állnak le.
    if ((before?.statistics && !choice.statistics) || (before?.marketing && !choice.marketing)) {
      location.reload();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-cim"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-5 text-sm shadow-[0_8px_40px_rgba(59,42,40,0.18)] sm:left-6 sm:right-auto sm:p-6"
    >
      <h2 id="cookie-cim" className="font-serif text-2xl">Cookie-k</h2>
      {!settingsOpen ? (
        <p className="mt-2 text-muted">
          Az oldal működéséhez szükséges cookie-kat használunk. Ha engedélyezed, statisztikai és marketing
          célú cookie-kat is használhatunk. Bővebben az{" "}
          <Link href="/adatvedelem#cookie" className="link">adatkezelési tájékoztatóban</Link>.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {categories.map((c) => {
            const locked = c.key === "necessary";
            const checked = locked ? true : draft[c.key];
            return (
              <li key={c.key} className="flex gap-3 rounded-2xl bg-cream p-3">
                <div className="flex-1">
                  <label htmlFor={`cookie-${c.key}`} className="font-medium">{c.title}</label>
                  <p className="mt-0.5 text-xs text-muted">{c.text}</p>
                </div>
                <input
                  id={`cookie-${c.key}`}
                  type="checkbox"
                  role="switch"
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-rose-dark)]"
                  checked={checked}
                  disabled={locked}
                  onChange={(e) => !locked && setDraft((d) => ({ ...d, [c.key]: e.target.checked }))}
                />
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-primary !px-5 !py-2.5" onClick={() => decide({ statistics: true, marketing: true })}>
          Mindet elfogadom
        </button>
        <button type="button" className="btn-secondary !px-5 !py-2.5" onClick={() => decide({ statistics: false, marketing: false })}>
          Csak a szükségesek
        </button>
        {settingsOpen ? (
          <button type="button" className="btn-ghost" onClick={() => decide(draft)}>
            Kiválasztottak mentése
          </button>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => setSettingsOpen(true)}>
            Beállítások
          </button>
        )}
      </div>
    </div>
  );
}
