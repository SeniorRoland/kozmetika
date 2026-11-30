import "server-only";
import { db } from "@/lib/db";
import { getClosures, getOpeningHours, getSettings } from "@/lib/data";
import { addDays, isoWeekday, minutesToTime, timeToMinutes, todayLocal, zonedToUtc } from "@/lib/time";

export type SlotState = "free" | "booked" | "unavailable";

export type Slot = { start: string; time: string; state: SlotState };

export type DayAvailability = {
  date: string;
  closed: boolean;
  slots: Slot[];
};

/**
 * Kiszámolja az adott kezelés időpontjait a megadott napokra (admin: lazább szabályokkal).
 * "booked": más foglalás miatt foglalt, "unavailable": túl közeli vagy túl távoli időpont.
 * Személyes adat nem kerül ki, csak a foglalt idősávok.
 */
export async function getAvailability(
  durationMin: number,
  fromDate: string,
  days: number,
  { admin = false }: { admin?: boolean } = {},
): Promise<DayAvailability[]> {
  const toDate = addDays(fromDate, days - 1);
  const [settings, hours, closures] = await Promise.all([
    getSettings(),
    getOpeningHours(),
    getClosures(fromDate, toDate),
  ]);

  const rangeStart = zonedToUtc(fromDate, 0);
  const rangeEnd = zonedToUtc(addDays(toDate, 1), 0);

  // Aktív foglalások (megerősített, vagy még megerősíthető) – személyes adat nélkül.
  const busyRows = await db()<{ start_at: string; end_at: string }[]>`
    select start_at, end_at from bookings
     where (status = 'confirmed' or (status = 'pending' and expires_at > now()))
       and start_at < ${rangeEnd.toISOString()} and end_at > ${rangeStart.toISOString()}`;
  const busy = busyRows.map((b) => [new Date(b.start_at).getTime(), new Date(b.end_at).getTime()] as const);

  const now = Date.now();
  // Az adminra az előre jelzés és a foglalási horizont nem vonatkozik, csak a múlt nem foglalható.
  const earliest = admin ? now : now + settings.min_notice_hours * 3_600_000;
  const latest = admin ? Infinity : now + settings.booking_horizon_days * 86_400_000;
  const hoursByDay = new Map(hours.map((h) => [h.weekday, h]));

  const result: DayAvailability[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(fromDate, i);
    const oh = hoursByDay.get(isoWeekday(date));
    const isClosed =
      !oh?.open_time ||
      !oh.close_time ||
      closures.some((c) => c.start_date <= date && date <= c.end_date);

    if (isClosed) {
      result.push({ date, closed: true, slots: [] });
      continue;
    }

    const open = timeToMinutes(oh!.open_time!);
    const close = timeToMinutes(oh!.close_time!);
    const slots: Slot[] = [];
    for (let m = open; m + durationMin <= close; m += settings.slot_step_min) {
      const start = zonedToUtc(date, m).getTime();
      const end = start + durationMin * 60_000;
      let state: SlotState = "free";
      if (busy.some(([bs, be]) => bs < end && be > start)) state = "booked";
      else if (start < earliest || start > latest) state = "unavailable";
      slots.push({ start: new Date(start).toISOString(), time: minutesToTime(m), state });
    }
    result.push({ date, closed: false, slots });
  }
  return result;
}

export function defaultFromDate(): string {
  return todayLocal();
}
