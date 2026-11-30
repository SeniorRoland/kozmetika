import "server-only";
import { db } from "@/lib/db";
import type { BookingMailData } from "@/lib/email";
import { hashToken, isTokenShape } from "@/lib/token";
import type { Booking, BookingItem } from "@/lib/types";

export async function findBookingByToken(token: string): Promise<Booking | null> {
  if (!isTokenShape(token)) return null;
  const [b] = await db()<Booking[]>`select * from bookings where token_hash = ${hashToken(token)}`;
  return b ?? null;
}

export async function findBookingById(id: string): Promise<Booking | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [b] = await db()<Booking[]>`select * from bookings where id = ${id}`;
  return b ?? null;
}

/** A foglalás kezelései a foglaláskori sorrendben. */
export async function getBookingItems(bookingId: string): Promise<BookingItem[]> {
  return db()<BookingItem[]>`
    select * from booking_items where booking_id = ${bookingId} order by sort_order, treatment_name`;
}

/** A foglalás hossza percben (a kezelések idejének összege). */
export function bookingDurationMin(b: Booking): number {
  return Math.round((new Date(b.end_at).getTime() - new Date(b.start_at).getTime()) / 60000);
}

/** Lemondható-e még: aktív, és a kezelés előtt legalább X nap van hátra. */
export function canCancel(b: Booking, cancelDays: number, now = Date.now()): boolean {
  if (b.status !== "confirmed" && b.status !== "pending") return false;
  return new Date(b.start_at).getTime() - now >= cancelDays * 86_400_000;
}

export function isPendingActive(b: Booking, now = Date.now()): boolean {
  return b.status === "pending" && !!b.expires_at && new Date(b.expires_at).getTime() > now;
}

export function toMailData(b: Booking, items: BookingItem[] = []): BookingMailData {
  return {
    customerName: b.customer_name,
    email: b.email ?? "",
    phone: b.phone ?? "",
    note: b.note,
    treatmentName: b.treatment_name,
    priceHuf: b.price_huf,
    durationMin: bookingDurationMin(b),
    items: items.map((i) => ({ name: i.treatment_name, durationMin: i.duration_min, priceHuf: i.price_huf })),
    startAt: b.start_at,
  };
}

/** A foglalás levélhez szükséges adatai a kezelésekkel együtt. */
export async function loadMailData(b: Booking): Promise<BookingMailData> {
  return toMailData(b, await getBookingItems(b.id));
}

export function logRejected(results: PromiseSettledResult<unknown>[]) {
  results.forEach((r) => r.status === "rejected" && console.error(r.reason));
}

export function isUpcoming(b: Booking, now = Date.now()): boolean {
  return new Date(b.start_at).getTime() > now;
}
