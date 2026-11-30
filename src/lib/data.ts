import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Closure, OpeningHour, Settings, Treatment } from "@/lib/types";

export async function getActiveTreatments(): Promise<Treatment[]> {
  return db()<Treatment[]>`
    select * from treatments where active order by sort_order, name`;
}

export async function getAllTreatments(): Promise<Treatment[]> {
  return db()<Treatment[]>`select * from treatments order by sort_order, name`;
}

export async function getActiveTreatment(id: string): Promise<Treatment | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [t] = await db()<Treatment[]>`select * from treatments where id = ${id} and active`;
  return t ?? null;
}

/**
 * A megadott aktív kezelések a beállított sorrendjükben. Null, ha valamelyik azonosító
 * hibás, ismétlődik, vagy nem aktív kezeléshez tartozik.
 */
export async function getActiveTreatmentsByIds(ids: string[]): Promise<Treatment[] | null> {
  if (ids.length === 0 || new Set(ids).size !== ids.length) return null;
  if (!ids.every((id) => /^[0-9a-f-]{36}$/i.test(id))) return null;
  const list = await db()<Treatment[]>`
    select * from treatments where id = any(${ids}::uuid[]) and active order by sort_order, name`;
  return list.length === ids.length ? list : null;
}

export function groupByCategory(treatments: Treatment[]): [string, Treatment[]][] {
  const map = new Map<string, Treatment[]>();
  for (const t of treatments) {
    const list = map.get(t.category) ?? [];
    list.push(t);
    map.set(t.category, list);
  }
  return [...map.entries()];
}

export async function getSettings(): Promise<Settings> {
  const [s] = await db()<Settings[]>`
    select cancel_deadline_days, slot_step_min, min_notice_hours, booking_horizon_days,
           pending_expiry_min, notification_email
      from settings where id = 1`;
  return s;
}

export async function getOpeningHours(): Promise<OpeningHour[]> {
  return db()<OpeningHour[]>`
    select weekday, to_char(open_time, 'HH24:MI') as open_time, to_char(close_time, 'HH24:MI') as close_time
      from opening_hours order by weekday`;
}

export async function getClosures(fromDate: string, toDate: string): Promise<Closure[]> {
  return db()<Closure[]>`
    select * from closures
     where start_date <= ${toDate}::date and end_date >= ${fromDate}::date
     order by start_date`;
}

/** A kozmetikus értesítési címe: admin beállítás, különben SALON_EMAIL. */
export async function getNotificationEmail(): Promise<string> {
  const settings = await getSettings();
  return settings.notification_email || env.salonEmail;
}
