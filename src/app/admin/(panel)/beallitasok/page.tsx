import { addClosure, deleteClosure, saveOpeningHours, saveSettings } from "@/app/actions/admin";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { requireAdmin } from "@/lib/auth";
import { formatDate, WEEKDAYS } from "@/lib/format";
import { todayLocal } from "@/lib/time";
import { getOpeningHours, getSettings } from "@/lib/data";
import { db } from "@/lib/db";
import type { Closure } from "@/lib/types";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const today = todayLocal();
  const [s, hoursList, closures] = await Promise.all([
    getSettings(),
    getOpeningHours(),
    db()<Closure[]>`select * from closures where end_date >= ${today}::date order by start_date`,
  ]);
  const hours = new Map(hoursList.map((h) => [h.weekday, h]));

  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="font-serif text-4xl">Beállítások</h1>

      <section className="card !p-6">
        <h2 className="font-serif text-2xl">Foglalási szabályok</h2>
        <ActionForm action={saveSettings} className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField name="cancel_deadline_days" label="Lemondási határidő (nap)" value={s.cancel_deadline_days}
              hint="A vendég a kezelés előtt legalább ennyi nappal mondhatja le online." min={0} max={60} />
            <NumberField name="slot_step_min" label="Időpontok lépésköze (perc)" value={s.slot_step_min}
              hint="Pl. 30: 9:00, 9:30, 10:00…" min={5} max={240} />
            <NumberField name="min_notice_hours" label="Legkorábbi foglalás (óra)" value={s.min_notice_hours}
              hint="Legalább ennyi órával előre lehet foglalni." min={0} max={720} />
            <NumberField name="booking_horizon_days" label="Foglalási ablak (nap)" value={s.booking_horizon_days}
              hint="Legfeljebb ennyi nappal előre lehet foglalni." min={1} max={365} />
            <NumberField name="pending_expiry_min" label="Megerősítési idő (perc)" value={s.pending_expiry_min}
              hint="Ennyi idő alatt kell a vendégnek a linkre kattintania." min={5} max={1440} />
            <label className="field">
              <span>Értesítési email cím</span>
              <input name="notification_email" type="email" defaultValue={s.notification_email ?? ""} className="input !py-2" />
              <small className="font-normal text-muted">Ide érkeznek a foglalások és a kapcsolat üzenetek.</small>
            </label>
          </div>
        </ActionForm>
      </section>

      <section className="card !p-6">
        <h2 className="font-serif text-2xl">Nyitvatartás</h2>
        <ActionForm action={saveOpeningHours} className="mt-4">
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const h = hours.get(d);
              return (
                <div key={d} className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex w-32 items-center gap-2">
                    <input type="checkbox" name={`open_${d}`} defaultChecked={!!h?.open_time} className="accent-rose-700" />
                    {WEEKDAYS[d]}
                  </label>
                  <input type="time" name={`from_${d}`} defaultValue={h?.open_time ?? "09:00"} className="input !w-32 !py-1.5" aria-label={`${WEEKDAYS[d]} nyitás`} />
                  <span>–</span>
                  <input type="time" name={`to_${d}`} defaultValue={h?.close_time ?? "17:00"} className="input !w-32 !py-1.5" aria-label={`${WEEKDAYS[d]} zárás`} />
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">A pipa nélküli napokon zárva.</p>
        </ActionForm>
      </section>

      <section className="card !p-6">
        <h2 className="font-serif text-2xl">Zárva tartás (szabadság, ünnepnap)</h2>
        {closures.length > 0 && (
          <ul className="mt-4 divide-y divide-stone-100 text-sm">
            {closures.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span>{formatDate(c.start_date)}</span>
                  {c.end_date !== c.start_date && <> – <span>{formatDate(c.end_date)}</span></>}
                  {c.reason && <span className="text-muted"> · {c.reason}</span>}
                </span>
                <form action={deleteClosure}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmButton className="btn-ghost !text-red-700" message="Törlöd ezt a zárva tartást?">Törlés</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addClosure} submitLabel="Hozzáadás" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="field"><span>Első nap</span><input type="date" name="start_date" required className="input !py-2" /></label>
            <label className="field"><span>Utolsó nap</span><input type="date" name="end_date" required className="input !py-2" /></label>
            <label className="field"><span>Ok (nem kötelező)</span><input name="reason" className="input !py-2" placeholder="Szabadság" /></label>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}

function NumberField(props: { name: string; label: string; value?: number; hint: string; min: number; max: number }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input name={props.name} type="number" min={props.min} max={props.max} defaultValue={props.value} required className="input !py-2" />
      <small className="font-normal text-muted">{props.hint}</small>
    </label>
  );
}
