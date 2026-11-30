"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { createBooking } from "@/app/actions/booking";
import type { Treatment } from "@/lib/types";
import { MAX_TREATMENTS } from "@/lib/validation";

type Slot = { start: string; time: string; state: "free" | "booked" | "unavailable" };
type Day = { date: string; closed: boolean; slots: Slot[] };

const PAGE_DAYS = 7;
const TZ = "Europe/Budapest";

function addDays(dateStr: string, n: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function todayLocal() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
}

function dayLabel(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: new Intl.DateTimeFormat("hu-HU", { weekday: "short", timeZone: "UTC" }).format(date),
    day: new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", timeZone: "UTC" }).format(date),
    long: new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", weekday: "long", timeZone: "UTC" }).format(date),
  };
}

const price = (v: number) => `${new Intl.NumberFormat("hu-HU").format(v)} Ft`;

function duration(min: number) {
  if (min < 60) return `${min} perc`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} óra ${min % 60} perc` : `${h} óra`;
}

export default function BookingWizard({
  treatments,
  initialTreatmentId,
  horizonDays,
}: {
  treatments: Treatment[];
  initialTreatmentId?: string;
  horizonDays: number;
}) {
  const [today] = useState(() => todayLocal());
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    treatments.some((t) => t.id === initialTreatmentId) ? [initialTreatmentId!] : [],
  );
  const [from, setFrom] = useState(today);
  const [days, setDays] = useState<Day[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [done, setDone] = useState<{ email: string; expiryMin: number } | null>(null);
  const [pending, startTransition] = useTransition();

  // A kiválasztott kezelések a beállított sorrendben (a treatments lista már így rendezett).
  const selected = treatments.filter((t) => selectedIds.includes(t.id));
  const totalMin = selected.reduce((sum, t) => sum + t.duration_min, 0);
  const totalHuf = selected.reduce((sum, t) => sum + t.price_huf, 0);
  const idsParam = selected.map((t) => t.id).join(",");
  const maxFrom = addDays(today, Math.max(horizonDays - PAGE_DAYS, 0));

  // Az időpontok betöltése. A "reload" növelésével újratölthető (pl. ütközés után).
  const [reload, setReload] = useState(0);
  const requestKey = idsParam ? `${idsParam}|${from}|${reload}` : "";
  const [loadedKey, setLoadedKey] = useState("");
  const loading = requestKey !== "" && loadedKey !== requestKey;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;
    fetch(`/api/idopontok?kezeles=${idsParam}&tol=${from}&napok=${PAGE_DAYS}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { days: Day[] };
        if (cancelled) return;
        setLoadError(null);
        setDays(json.days);
        setSelectedDate((current) => {
          if (current && json.days.some((d) => d.date === current)) return current;
          return json.days.find((d) => d.slots.some((s) => s.state === "free"))?.date ?? json.days[0]?.date ?? null;
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError("Nem sikerült betölteni az időpontokat. Kérjük, próbáld újra.");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, idsParam, from]);

  const selectedDay = days?.find((d) => d.date === selectedDate) ?? null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selected.length === 0 || !slot) return;
    const fd = new FormData(e.currentTarget);
    setFormError(null);
    startTransition(async () => {
      const result = await createBooking({
        treatmentIds: selected.map((t) => t.id),
        startAt: slot.start,
        name: fd.get("name"),
        email: fd.get("email"),
        phone: fd.get("phone"),
        note: fd.get("note") ?? "",
        adult: fd.get("adult") === "on",
        consent: fd.get("consent") === "on",
        website: fd.get("website") ?? "",
      });
      if (result.ok) {
        setDone({ email: result.email, expiryMin: result.expiryMin });
      } else {
        setFormError(result.error);
        if (result.slotTaken) {
          setSlot(null);
          setReload((r) => r + 1);
        }
      }
    });
  }

  if (done) {
    return (
      <div className="card text-center" role="status">
        <p className="eyebrow">Már csak egy lépés</p>
        <h2 className="font-serif text-3xl text-ink mt-2">Nézd meg a postafiókod!</h2>
        <p className="mt-4 text-muted max-w-prose mx-auto">
          Elküldtük a megerősítő emailt a <strong className="text-ink">{done.email}</strong> címre. A foglalás akkor
          válik véglegessé, ha {done.expiryMin} percen belül megnyitod a levélben lévő linket, és megerősíted.
        </p>
        <p className="mt-2 text-sm text-muted">Ha nem találod, nézd meg a Spam / Promóciók mappát is.</p>
        <Link href="/" className="btn-secondary mt-8 inline-flex">Vissza a főoldalra</Link>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* 1. Kezelések */}
      <section aria-labelledby="step1">
        <h2 id="step1" className="step-title"><span className="step-num">1</span>Válassz kezelést</h2>
        <p className="mt-2 text-sm text-muted">
          Egy időpontra több kezelést is választhatsz (legfeljebb {MAX_TREATMENTS}-öt), ezek egymás után következnek.
        </p>
        <div className="mt-4 space-y-5">
          {Object.entries(
            treatments.reduce<Record<string, Treatment[]>>((acc, t) => {
              (acc[t.category] ??= []).push(t);
              return acc;
            }, {}),
          ).map(([cat, list]) => (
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
                        onChange={(e) => {
                          const on = e.target.checked;
                          setSelectedIds((ids) => (on ? [...ids, t.id] : ids.filter((id) => id !== t.id)));
                          setSlot(null);
                          setFormError(null);
                        }}
                        className="mt-0.5 accent-rose-700"
                      />
                      <span className="flex flex-1 flex-wrap justify-between gap-x-4">
                        <span className="font-medium">{t.name}</span>
                        <span className="text-muted whitespace-nowrap">{duration(t.duration_min)} · {price(t.price_huf)}</span>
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
            <strong>{selected.length} kezelés</strong> · {duration(totalMin)} · {price(totalHuf)}
          </p>
        )}
        {selectedIds.length >= MAX_TREATMENTS && (
          <p className="mt-2 text-xs text-muted">Egy foglalásba legfeljebb {MAX_TREATMENTS} kezelés választható.</p>
        )}
      </section>

      {/* 2. Időpont */}
      {selected.length > 0 && (
        <section aria-labelledby="step2">
          <h2 id="step2" className="step-title"><span className="step-num">2</span>Válassz időpontot</h2>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setSlot(null);
                setFrom((f) => (addDays(f, -PAGE_DAYS) < today ? today : addDays(f, -PAGE_DAYS)));
              }}
              disabled={from <= today || loading}
            >
              ← Előző hét
            </button>
            <span className="text-sm text-muted">
              {dayLabel(from).day} – {dayLabel(addDays(from, PAGE_DAYS - 1)).day}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setSlot(null);
                setFrom((f) => (addDays(f, PAGE_DAYS) > maxFrom ? maxFrom : addDays(f, PAGE_DAYS)));
              }}
              disabled={from >= maxFrom || loading}
            >
              Következő hét →
            </button>
          </div>

          {loadError && <p className="alert-error mt-4">{loadError}</p>}

          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2" aria-busy={loading}>
            {(days ?? Array.from({ length: PAGE_DAYS }, (_, i) => ({ date: addDays(from, i), closed: false, slots: [] }))).map(
              (d) => {
                const free = d.slots.filter((s) => s.state === "free").length;
                const label = dayLabel(d.date);
                const active = d.date === selectedDate;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.date);
                      setSlot(null);
                    }}
                    disabled={!days || loading}
                    aria-pressed={active}
                    className={`day-btn ${active ? "day-btn-active" : ""} ${d.closed || (days && free === 0) ? "opacity-60" : ""}`}
                  >
                    <span className="capitalize text-xs">{label.weekday}</span>
                    <span className="font-medium text-sm">{label.day}</span>
                    <span className="text-[11px] leading-tight mt-0.5">
                      {!days ? "…" : d.closed ? "Zárva" : free === 0 ? "Betelt" : `${free} szabad`}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          {selectedDay && (
            <div className="mt-6">
              <h3 className="font-medium">{dayLabel(selectedDay.date).long}</h3>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                <span className="flex items-center gap-1.5"><i className="legend bg-white border border-rose-300" />Szabad</span>
                <span className="flex items-center gap-1.5"><i className="legend bg-stone-200" />Foglalt</span>
                <span className="flex items-center gap-1.5"><i className="legend bg-stone-100 border border-dashed border-stone-300" />Nem foglalható</span>
              </div>
              {selectedDay.closed ? (
                <p className="mt-4 text-muted">Ezen a napon zárva vagyunk.</p>
              ) : selectedDay.slots.length === 0 ? (
                <p className="mt-4 text-muted">
                  Erre a napra {selected.length > 1 ? "ennyi kezelés" : "ez a kezelés"} nem fér bele a nyitvatartásba.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {selectedDay.slots.map((s) => (
                    <button
                      key={s.start}
                      type="button"
                      disabled={s.state !== "free" || loading}
                      onClick={() => setSlot(s)}
                      aria-pressed={slot?.start === s.start}
                      title={s.state === "booked" ? "Foglalt" : s.state === "unavailable" ? "Nem foglalható" : "Szabad"}
                      className={`slot slot-${s.state} ${slot?.start === s.start ? "slot-selected" : ""}`}
                    >
                      {s.time}
                      {s.state === "booked" && <span className="sr-only"> (foglalt)</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. Adatok */}
      {selected.length > 0 && slot && selectedDay && (
        <section aria-labelledby="step3">
          <h2 id="step3" className="step-title"><span className="step-num">3</span>Add meg az adataid</h2>
          <div className="mt-4 rounded-2xl bg-blush/60 p-4 text-sm">
            <p>
              <strong>{dayLabel(selectedDay.date).long}</strong> {slot.time}
            </p>
            <ul className="mt-2 space-y-0.5">
              {selected.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-x-4">
                  <span>{t.name}</span>
                  <span className="text-muted whitespace-nowrap">{duration(t.duration_min)} · {price(t.price_huf)}</span>
                </li>
              ))}
            </ul>
            {selected.length > 1 && (
              <p className="mt-2 flex flex-wrap justify-between gap-x-4 border-t border-rose-200 pt-2 font-medium">
                <span>Összesen</span>
                <span className="whitespace-nowrap">{duration(totalMin)} · {price(totalHuf)}</span>
              </p>
            )}
          </div>
          <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="field sm:col-span-2">
              <span>Név *</span>
              <input name="name" required minLength={2} maxLength={120} autoComplete="name" className="input" />
            </label>
            <label className="field">
              <span>Email cím *</span>
              <input name="email" type="email" required maxLength={254} autoComplete="email" className="input" />
            </label>
            <label className="field">
              <span>Telefonszám *</span>
              <input name="phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="+36 30 123 4567" className="input" />
            </label>
            <label className="field sm:col-span-2">
              <span>Megjegyzés (nem kötelező)</span>
              <textarea name="note" rows={3} maxLength={1000} className="input" placeholder="Pl. bőrérzékenység, allergia" />
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            <label className="sm:col-span-2 flex items-start gap-3 text-sm">
              <input
                name="adult"
                type="checkbox"
                required
                checked={adult}
                onChange={(e) => setAdult(e.target.checked)}
                className="mt-1 accent-rose-700"
              />
              <span>Kijelentem, hogy elmúltam 18 éves. *</span>
            </label>
            <label className="sm:col-span-2 flex items-start gap-3 text-sm">
              <input name="consent" type="checkbox" required className="mt-1 accent-rose-700" />
              <span>
                Elolvastam és elfogadom az <Link href="/adatvedelem" className="link" target="_blank">adatkezelési tájékoztatót</Link>. *
              </span>
            </label>
            {formError && <p className="alert-error sm:col-span-2" role="alert">{formError}</p>}
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary" disabled={pending || !adult}>
                {pending ? "Foglalás…" : "Időpont lefoglalása"}
              </button>
              {!adult && (
                <p className="mt-3 text-xs text-muted">Foglalni csak 18. életévét betöltött vendég tud.</p>
              )}
              <p className="mt-3 text-xs text-muted">A foglalást az emailben kapott linkkel kell megerősítened.</p>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
