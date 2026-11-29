"use client";

import { useSyncExternalStore } from "react";
import { consentSnapshot, parseConsent, subscribeConsent, type Consent } from "@/lib/consent";

/**
 * Az aktuális hozzájárulás. A szerveren és az első renderkor `undefined` (még nem tudjuk),
 * utána `null` (nem döntött) vagy a döntés.
 */
export function useConsent(): Consent | null | undefined {
  const raw = useSyncExternalStore(subscribeConsent, consentSnapshot, () => undefined);
  return raw === undefined ? undefined : parseConsent(raw);
}
