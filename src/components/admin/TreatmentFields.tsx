import type { Treatment } from "@/lib/types";

export default function TreatmentFields({ t, categories }: { t?: Treatment; categories: string[] }) {
  const listId = `cats-${t?.id ?? "new"}`;
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="id" value={t?.id ?? ""} />
      <label className="field sm:col-span-2">
        <span>Kategória</span>
        <input name="category" list={listId} defaultValue={t?.category} required className="input !py-2" />
        <datalist id={listId}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="field sm:col-span-4">
        <span>Név</span>
        <input name="name" defaultValue={t?.name} required className="input !py-2" />
      </label>
      <label className="field sm:col-span-6">
        <span>Leírás</span>
        <textarea name="description" defaultValue={t?.description} rows={2} className="input !py-2" />
      </label>
      <label className="field sm:col-span-2">
        <span>Időtartam (perc)</span>
        <input name="duration_min" type="number" min={5} max={480} step={5} defaultValue={t?.duration_min ?? 60} required className="input !py-2" />
      </label>
      <label className="field sm:col-span-2">
        <span>Ár (Ft)</span>
        <input name="price_huf" type="number" min={0} step={100} defaultValue={t?.price_huf} required className="input !py-2" />
      </label>
      <label className="field">
        <span>Sorrend</span>
        <input name="sort_order" type="number" defaultValue={t?.sort_order ?? 100} className="input !py-2" />
      </label>
      <label className="flex items-end gap-2 pb-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={t?.active ?? true} className="accent-rose-700" />
        Aktív
      </label>
    </div>
  );
}
