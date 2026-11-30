/** A create_booking / create_booking_admin adatbázis függvények hibakódjai és üzenetei. */
const CUSTOMER_ERRORS: Record<string, string> = {
  SLOT_TAKEN: "Ezt az időpontot közben valaki lefoglalta. Kérjük, válassz másikat.",
  TOO_SOON: "Ez az időpont már túl közel van, kérjük, válassz későbbit.",
  TOO_FAR: "Ilyen messzire előre még nem lehet foglalni.",
  OUTSIDE_OPENING_HOURS: "Ez az időpont nyitvatartási időn kívül esik.",
  INVALID_SLOT: "Érvénytelen időpont.",
  CLOSED_DAY: "Ezen a napon zárva vagyunk.",
  TREATMENT_NOT_FOUND: "A kiválasztott kezelések egyike már nem foglalható. Kérjük, frissítsd az oldalt.",
  INVALID_TREATMENTS: "Hibás kezelésválasztás.",
};

const FORCE_HINT = " Ha mégis rögzíteni szeretnéd, jelöld be a „Mégis rögzítem” mezőt.";

const ADMIN_ERRORS: Record<string, string> = {
  ...CUSTOMER_ERRORS,
  SLOT_TAKEN: "Erre az időpontra már van foglalás (vagy megerősítésre váró foglalás). Válassz másikat.",
  IN_PAST: "Múltbeli időpontra nem lehet foglalást rögzíteni.",
  OUTSIDE_OPENING_HOURS: "Ez az időpont nyitvatartási időn kívül esik, vagy a kezelések nem férnek bele." + FORCE_HINT,
  INVALID_SLOT: "Ez a kezdési idő nem esik a lépésközre (pl. :00, :30)." + FORCE_HINT,
  CLOSED_DAY: "Ez a nap zárva tartó napnak van jelölve." + FORCE_HINT,
};

export type BookingError = { code: string | null; message: string };

/** Az adatbázis hibájából a felhasználónak szóló üzenet. Ismeretlen hibánál code = null. */
export function bookingError(e: unknown, admin = false): BookingError {
  const map = admin ? ADMIN_ERRORS : CUSTOMER_ERRORS;
  const text = e instanceof Error ? e.message : "";
  const code = Object.keys(map).find((k) => text.includes(k)) ?? null;
  return {
    code,
    message: code ? map[code] : "Nem sikerült a foglalás, kérjük, próbáld újra.",
  };
}
