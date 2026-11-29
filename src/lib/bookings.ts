import "server-only";
import { db } from "@/lib/db";
import type { BookingMailData } from "@/lib/email";
import { hashToken, isTokenShape } from "@/lib/token";
import type { Booking } from "@/lib/types";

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

/** Lemondható-e még: aktív, és a kezelés előtt legalább X nap van hátra. */
export function canCancel(b: Booking, cancelDays: number, now = Date.now()): boolean {
  if (b.status !== "confirmed" && b.status !== "pending") return false;
  return new Date(b.start_at).getTime() - now >= cancelDays * 86_400_000;
}

export function isPendingActive(b: Booking, now = Date.now()): boolean {
  return b.status === "pending" && !!b.expires_at && new Date(b.expires_at).getTime() > now;
}

export function toMailData(b: Booking): BookingMailData {
  return {
    customerName: b.customer_name,
    email: b.email,
    phone: b.phone,
    note: b.note,
    treatmentName: b.treatment_name,
    priceHuf: b.price_huf,
    startAt: b.start_at,
  };
}

export function logRejected(results: PromiseSettledResult<unknown>[]) {
  results.forEach((r) => r.status === "rejected" && console.error(r.reason));
}

export function isUpcoming(b: Booking, now = Date.now()): boolean {
  return new Date(b.start_at).getTime() > now;
}
