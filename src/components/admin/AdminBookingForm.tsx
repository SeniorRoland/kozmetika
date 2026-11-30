"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBookingAsAdmin } from "@/app/actions/admin";
import TreatmentPicker from "@/components/TreatmentPicker";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Treatment } from "@/lib/types";

type Slot = { start: string; time: string; state: "free" | "booked" | "unavailable" };
type Day = { date: string; closed: boolean; slots: Slot[] };

/**
 * Foglalás rögzítése az admin felületen. A naptár a lazább admin szabályokkal tölt (előre
 * jelzés és horizont nélkül); egyéni kezdési idő is megadható, és a „Mégis rögzítem” jelöléssel
 * a nyitvatartás, a lépésköz és a zárva tartó nap felülbírálható. Ütközni nem lehet.
 */
export default function AdminBookingForm({ treatments, today }: { treatments: Treatment[]; today: string }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [force, setForce] = useState(false);
  const [day, setDay] = useState<Day | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = treatments.filter((t) => selectedIds.includes(t.id));
  const totalMin = selected.reduce((sum, t) => sum + t.duration_min, 0);
  const totalHuf = selected.reduce((sum, t) => sum + t.price_huf, 0);
  const idsParam = selected.map((t) => t.id).join(",");

  const [reload, setReload] = useState(0);
  const requestKey = idsParam && date >= today ? `${idsParam}|${date}|${reload}` : "";
  const [loadedKey, setLoadedKey] = useState("");
  const loading = requestKey !== "" && loadedKey !== requestKey;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;
    fetch(`/api/idopontok?kezeles=${idsParam}&tol=${date}&napok=1&admin=1`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { days: Day[] };
        if (cancelled) return;
        setLoadError(null);
        setDay(json.days[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Nem sikerült betölteni az időpontokat.");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, idsParam, date]);

  const slotTimes = new Set(day?.slots.map((s) => s.time));
  const customTime = time !== "" && !slotTimes.has(time);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setFormError(null);
    startTransition(async () => {
      const result = await createBookingAsAdmin({
        treatmentIds: selected.map((t) => t.id),
        date,
        time,
        force,
        name: fd.get("name"),
        email: fd.get("email") ?? "",
        phone: fd.get("phone") ?? "",
        note: fd.get("note") ?? "",
        adult: fd.get("adult") === "on",
      });
      if (result.ok) {
        router.push(`/admin/foglalasok/${result.id}`);
      } else {
        setFormError(result.error);
        if (result.slotTaken) setReload((r) => r + 1);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <section className="card">
        <h2 className="font-serif text-2xl">Kezelések</h2>
        <div className="mt-4">
          <TreatmentPicker
            treatments={treatments}
            selectedIds={selectedIds}
            onChange={(ids) => {
              setSelectedIds(ids);
              setFormError(null);
            }}
          />
        </div>
      </section>

      <section className="card">
        <h2 className="font-serif text-2xl">Időpont</h2>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="field">
            <span>Nap *</span>
            <input
              type="date"
              required
              min={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setTime("");
              }}
              className="input !py-2"
            />
          </label>
          <label className="field">
            <span>Kezdés *</span>
            <input
              type="time"
              required
              step={60}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="input !py-2"
            />
          </label>
        </div>

        {selected.length === 0 ? (
          <p className="mt-4 text-sm text-muted">A szabad időpontok a kezelések kiválasztása után jelennek meg.</p>
        ) : (
          <div className="mt-5" aria-busy={loading}>
            {loadError && <p className="alert-error">{loadError}</p>}
            {day?.closed ? (
              <p className="text-sm text-muted">
                Erre a napra zárva vagytok (nyitvatartás vagy zárva tartó nap). Egyéni kezdéssel és a „Mégis
                rögzítem” jelöléssel így is rögzíthető.
              </p>
            ) : day && day.slots.length === 0 ? (
              <p className="text-sm text-muted">A kiválasztott kezelések ezen a napon nem férnek bele a nyitvatartásba.</p>
            ) : (
              day && (
                <>
                  <p className="text-sm text-muted">
                    Szabad kezdések {formatDuration(totalMin)} időtartamra (kattints, vagy adj meg egyéni kezdést fent):
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {day.slots.map((s) => (
                      <button
                        key={s.start}
                        type="button"
                        disabled={s.state !== "free" || loading}
                        onClick={() => setTime(s.time)}
                        aria-pressed={time === s.time}
                        title={s.state === "booked" ? "Foglalt" : s.state === "unavailable" ? "Elmúlt" : "Szabad"}
                        className={`slot slot-${s.state} ${time === s.time ? "slot-selected" : ""}`}
                      >
                        {s.time}
                      </button>
                    ))}
                  </div>
                </>
              )
            )}
          </div>
        )}

        <label className="mt-5 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={force}
            onChange={(e) => setForce(e.target.checked)}
            className="mt-1 accent-rose-700"
          />
          <span>
            <strong>Mégis rögzítem</strong> nyitvatartáson, lépésközön kívül vagy zárva tartó napon is.
            <span className="block text-xs text-muted">Ütköző foglalásra így sem lehet rögzíteni.</span>
          </span>
        </label>
        {customTime && !force && (
          <p className="mt-2 text-xs text-muted">
            Egyéni kezdés: ha nem esik a nyitvatartásba vagy a lépésközre, jelöld be a „Mégis rögzítem” mezőt.
          </p>
        )}
      </section>

      <section className="card">
        <h2 className="font-serif text-2xl">Vendég</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="field sm:col-span-2">
            <span>Név *</span>
            <input name="name" required minLength={2} maxLength={120} autoComplete="off" className="input" />
          </label>
          <label className="field">
            <span>Telefonszám (nem kötelező)</span>
            <input name="phone" type="tel" maxLength={20} autoComplete="off" placeholder="+36 30 123 4567" className="input" />
          </label>
          <label className="field">
            <span>Email cím (nem kötelező)</span>
            <input name="email" type="email" maxLength={254} autoComplete="off" className="input" />
          </label>
          <label className="field sm:col-span-2">
            <span>Megjegyzés (nem kötelező)</span>
            <textarea name="note" rows={3} maxLength={1000} className="input" />
          </label>
          <label className="sm:col-span-2 flex items-start gap-3 text-sm">
            <input name="adult" type="checkbox" required className="mt-1 accent-rose-700" />
            <span>A vendég elmúlt 18 éves. *</span>
          </label>
        </div>
      </section>

      {selected.length > 0 && time && (
        <div className="rounded-2xl bg-blush/60 p-4 text-sm">
          <strong>{date} {time}</strong> · {selected.map((t) => t.name).join(" + ")} · {formatDuration(totalMin)} ·{" "}
          {formatPrice(totalHuf)}
        </div>
      )}
      {formError && <p className="alert-error" role="alert">{formError}</p>}
      <div>
        <button type="submit" className="btn-primary" disabled={pending || selected.length === 0 || !time}>
          {pending ? "Rögzítés…" : "Foglalás rögzítése"}
        </button>
        <p className="mt-3 text-xs text-muted">
          A foglalás azonnal megerősített lesz. A vendég nem kap emailt és foglalási linket, lemondani csak az admin tudja.
        </p>
      </div>
    </form>
  );
}
