"use client";

import type { ReactNode } from "react";
import type { ConsentCategory } from "@/lib/consent";
import { useConsent } from "./useConsent";

/**
 * Csak akkor rendereli a tartalmát (pl. egy analitikai `<Script>`-et vagy beágyazott térképet),
 * ha a látogató az adott kategóriához hozzájárult. Példa:
 *
 *   <ConsentGate category="statistics">
 *     <Script src="https://plausible.io/js/script.js" data-domain="jucakozmetika.hu" />
 *   </ConsentGate>
 *
 * Ha a látogató később visszavonja a hozzájárulást, a már betöltött szkript az oldal
 * újratöltéséig fut tovább; a cookie beállítások mentése ezért újratölti az oldalt.
 */
export default function ConsentGate({
  category,
  children,
  fallback = null,
}: {
  category: ConsentCategory;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const consent = useConsent();
  return consent?.[category] ? children : fallback;
}
