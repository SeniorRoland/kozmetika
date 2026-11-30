import { formatDuration, formatPrice } from "@/lib/format";
import type { BookingItem } from "@/lib/types";

/** A foglalás kezelései tételesen, időtartammal és árral, több kezelésnél végösszeggel. */
export default function BookingItems({
  items,
  fallbackName,
  totalMin,
  totalHuf,
}: {
  items: BookingItem[];
  /** Ha valamiért nincs tétel, ez a (foglalásban tárolt) név jelenik meg. */
  fallbackName: string;
  totalMin: number;
  totalHuf: number;
}) {
  if (items.length <= 1) {
    return (
      <span>
        <span className="font-medium">{items[0]?.treatment_name ?? fallbackName}</span>
        <span className="text-muted"> · {formatDuration(totalMin)} · {formatPrice(totalHuf)}</span>
      </span>
    );
  }
  return (
    <div>
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap justify-between gap-x-4">
            <span className="font-medium">{i.treatment_name}</span>
            <span className="text-muted whitespace-nowrap">
              {formatDuration(i.duration_min)} · {formatPrice(i.price_huf)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap justify-between gap-x-4 border-t border-stone-200 pt-2">
        <span>Összesen ({items.length} kezelés)</span>
        <span className="whitespace-nowrap font-medium">
          {formatDuration(totalMin)} · {formatPrice(totalHuf)}
        </span>
      </p>
    </div>
  );
}
