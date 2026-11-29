/** Időzóna segédfüggvények. Minden helyi idő Europe/Budapest szerint értendő. */
export const TIME_ZONE = "Europe/Budapest";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function zonedParts(date: Date) {
  const parts = partsFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function offsetMs(date: Date): number {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

function parseDate(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split("-").map(Number);
  return [y, m, d];
}

/** Helyi dátum (YYYY-MM-DD) + napon belüli perc → UTC időpont. */
export function zonedToUtc(dateStr: string, minutesOfDay: number): Date {
  const [y, m, d] = parseDate(dateStr);
  const guess = Date.UTC(y, m - 1, d, 0, minutesOfDay);
  const first = offsetMs(new Date(guess));
  let result = guess - first;
  const second = offsetMs(new Date(result));
  if (second !== first) result = guess - second;
  return new Date(result);
}

/** A mai nap Budapesten, YYYY-MM-DD formában. */
export function todayLocal(now = new Date()): string {
  const p = zonedParts(now);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** ISO hét napja: 1 = hétfő … 7 = vasárnap. */
export function isoWeekday(dateStr: string): number {
  const [y, m, d] = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

/** "09:30" vagy "09:30:00" → 570 */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = parseDate(value);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
