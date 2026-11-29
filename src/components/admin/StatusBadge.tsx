import { STATUS_LABELS } from "@/lib/format";
import type { BookingStatus } from "@/lib/types";

const styles: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-stone-200 text-stone-600",
  expired: "bg-stone-100 text-stone-500",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`badge ${styles[status]}`}>{STATUS_LABELS[status]}</span>;
}
