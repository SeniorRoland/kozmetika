import { TIME_ZONE } from "@/lib/time";

const huf = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 0 });

export function formatPrice(value: number): string {
  return `${huf.format(value)} Ft`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} perc`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} óra ${m} perc` : `${h} óra`;
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date(value));
}

export function formatShortDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatTime(value: string | Date): string {
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export const WEEKDAYS = ["", "Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"];

export const STATUS_LABELS: Record<string, string> = {
  pending: "Megerősítésre vár",
  confirmed: "Megerősítve",
  cancelled: "Lemondva",
  expired: "Lejárt (nem erősítették meg)",
};
