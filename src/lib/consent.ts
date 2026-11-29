/**
 * Cookie hozzájárulás. A döntést egy első féltől származó, szükséges cookie tárolja
 * (`cookie_hozzajarulas`), így a szerver is el tudja olvasni, ha később kell.
 *
 * Kategóriák:
 * - szükséges: mindig engedélyezett (pl. admin belépés, maga a hozzájárulás cookie)
 * - statisztika: látogatottság mérése (pl. Google Analytics, Plausible)
 * - marketing: hirdetések, közösségi pixelek (pl. Meta Pixel)
 */
export type ConsentCategory = "statistics" | "marketing";

export type Consent = {
  /** A szabályzat verziója. Ha emeled (lásd CONSENT_VERSION), mindenkit újra megkérdezünk. */
  v: number;
  statistics: boolean;
  marketing: boolean;
  /** A döntés ideje (ISO), a hozzájárulás igazolásához. */
  at: string;
};

export const CONSENT_COOKIE = "cookie_hozzajarulas";
export const CONSENT_VERSION = 1;
const MAX_AGE_DAYS = 180; // fél év után újra megkérdezzük
const CHANGE_EVENT = "cookie-hozzajarulas-valtozott";
const OPEN_EVENT = "cookie-beallitasok-megnyitasa";

export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw)) as Partial<Consent>;
    if (c.v !== CONSENT_VERSION) return null;
    return { v: c.v, statistics: c.statistics === true, marketing: c.marketing === true, at: String(c.at ?? "") };
  } catch {
    return null;
  }
}

function readRaw(): string | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  return match ? match.slice(CONSENT_COOKIE.length + 1) : null;
}

/** A böngészőben: az elmentett hozzájárulás, vagy null, ha még nem döntött. */
export function readConsent(): Consent | null {
  return parseConsent(readRaw());
}

export function saveConsent(choice: Pick<Consent, "statistics" | "marketing">) {
  const value: Consent = { v: CONSENT_VERSION, ...choice, at: new Date().toISOString() };
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Path=/; Max-Age=${MAX_AGE_DAYS * 86400}; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function hasConsent(category: ConsentCategory): boolean {
  return readConsent()?.[category] === true;
}

/** Feliratkozás a hozzájárulás változására (useSyncExternalStore-hoz). */
export function subscribeConsent(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

/** A nyers cookie érték, változásfigyeléshez (useSyncExternalStore snapshot). */
export function consentSnapshot(): string {
  return readRaw() ?? "";
}

/** A cookie beállítások ablak megnyitása bárhonnan (pl. lábléc link). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenCookieSettings(callback: () => void) {
  window.addEventListener(OPEN_EVENT, callback);
  return () => window.removeEventListener(OPEN_EVENT, callback);
}
