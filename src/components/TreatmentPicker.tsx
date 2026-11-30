"use client";

import { formatDuration, formatPrice } from "@/lib/format";
import type { Treatment } from "@/lib/types";
import { MAX_TREATMENTS } from "@/lib/validation";

/**
 * Kezelések választása kategóriánként csoportosított jelölőnégyzetekkel, összesítő sorral.
 * A vendég foglalási űrlapja és az admin foglalás is ezt használja.
 */
export default function TreatmentPicker({
  treatments,
  selectedIds,
  onChange,
}: {
  /** Az aktív kezelések a beállított sorrendben. */
  treatments: Treatment[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const selected = treatments.filter((t) => selectedIds.includes(t.id));
  const totalMin = selected.reduce((sum, t) => sum + t.duration_min, 0);
  const totalHuf = selected.reduce((sum, t) => sum + t.price_huf, 0);
  const groups = treatments.reduce<Record<string, Treatment[]>>((acc, t) => {
    (acc[t.category] ??= []).push(t);
    return acc;
  }, {});

  return (
    <div>
      <div className="space-y-5">
        {Object.entries(groups).map(([cat, list]) => (
          <fieldset key={cat}>
            <legend className="text-xs uppercase tracking-[0.15em] text-muted">{cat}</legend>
            <div className="mt-2 grid gap-2">
              {list.map((t) => {
                const checked = selectedIds.includes(t.id);
                const limitReached = !checked && selectedIds.length >= MAX_TREATMENTS;
                return (
                  <label
                    key={t.id}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                      checked ? "border-rose-dark bg-blush/60" : "border-stone-200 bg-white hover:border-rose"
                    } ${limitReached ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={limitReached}
                      onChange={(e) =>
                        onChange(e.target.checked ? [...selectedIds, t.id] : selectedIds.filter((id) => id !== t.id))
                      }
                      className="mt-0.5 accent-rose-700"
                    />
                    <span className="flex flex-1 flex-wrap justify-between gap-x-4">
                      <span className="font-medium">{t.name}</span>
                      <span className="text-muted whitespace-nowrap">
                        {formatDuration(t.duration_min)} · {formatPrice(t.price_huf)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      {selected.length > 0 && (
        <p className="mt-4 rounded-2xl bg-blush/60 px-4 py-3 text-sm" aria-live="polite">
          <strong>{selected.length} kezelés</strong> · {formatDuration(totalMin)} · {formatPrice(totalHuf)}
        </p>
      )}
      {selectedIds.length >= MAX_TREATMENTS && (
        <p className="mt-2 text-xs text-muted">Egy foglalásba legfeljebb {MAX_TREATMENTS} kezelés választható.</p>
      )}
    </div>
  );
}
