import Link from "next/link";
import AdminBadge from "@/components/admin/AdminBadge";
import StatusBadge from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import { addDays, todayLocal, zonedToUtc } from "@/lib/time";
import type { Booking } from "@/lib/types";

const views = {
  kozelgo: "Közelgő",
  ma: "Mai nap",
  mult: "Korábbi",
  lemondott: "Lemondott",
  osszes: "Összes",
} as const;
type View = keyof typeof views;

export default async function AdminBookingsPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const view: View = typeof sp.nezet === "string" && sp.nezet in views ? (sp.nezet as View) : "kozelgo";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  await requireAdmin();

  const sql = db();
  const today = todayLocal();
  const dayStart = zonedToUtc(today, 0).toISOString();
  const dayEnd = zonedToUtc(addDays(today, 1), 0).toISOString();
  const filters = {
    kozelgo: sql`start_at >= now() and (status = 'confirmed' or (status = 'pending' and expires_at > now()))`,
    ma: sql`start_at >= ${dayStart} and start_at < ${dayEnd} and status <> 'expired'`,
    mult: sql`status = 'confirmed' and start_at < now()`,
    lemondott: sql`status = 'cancelled'`,
    osszes: sql`true`,
  }[view];
  const ascending = view === "kozelgo" || view === "ma";
  const like = `%${q.replace(/[%_\\]/g, " ")}%`;
  const search = q
    ? sql`and (customer_name ilike ${like} or email ilike ${like} or phone ilike ${like})`
    : sql``;

  const visible = await sql<Booking[]>`
    select * from bookings where ${filters} ${search}
     order by start_at ${ascending ? sql`asc` : sql`desc`}
     limit 500`;

  // Napok szerint csoportosítva
  const groups = new Map<string, Booking[]>();
  for (const b of visible) {
    const key = formatDate(b.start_at);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-serif text-4xl">Foglalások</h1>
          <Link href="/admin/foglalasok/uj" className="btn-primary !py-2">+ Új foglalás</Link>
        </div>
        <form className="flex gap-2">
          <input type="hidden" name="nezet" value={view} />
          <input name="q" defaultValue={q} placeholder="Keresés név, email, telefon" className="input !py-2 w-64" />
          <button className="btn-secondary !py-2">Keresés</button>
        </form>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2 text-sm">
        {Object.entries(views).map(([key, label]) => (
          <Link
            key={key}
            href={`/admin?nezet=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-4 py-1.5 ${key === view ? "bg-rose-dark text-white" : "bg-white hover:bg-blush"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {visible.length === 0 ? (
        <p className="card mt-6 text-muted">Nincs megjeleníthető foglalás.</p>
      ) : (
        <div className="mt-6 space-y-6">
          {[...groups.entries()].map(([day, list]) => (
            <section key={day} className="card !p-0 overflow-x-auto">
              <h2 className="px-5 pt-4 pb-2 font-medium">{day}</h2>
              <table className="table-admin min-w-[720px]">
                <thead>
                  <tr><th>Időpont</th><th>Kezelés</th><th>Vendég</th><th>Elérhetőség</th><th>Állapot</th><th /></tr>
                </thead>
                <tbody>
                  {list.map((b) => (
                    <tr key={b.id}>
                      <td className="whitespace-nowrap font-medium">{formatTime(b.start_at)}–{formatTime(b.end_at)}</td>
                      <td>{b.treatment_name}<div className="text-xs text-muted">{formatPrice(b.price_huf)}</div></td>
                      <td>{b.customer_name}{b.note && <div className="text-xs text-muted line-clamp-1">„{b.note}”</div>}</td>
                      <td className="text-xs">
                        {b.phone ? <a className="link" href={`tel:${b.phone}`}>{b.phone}</a> : <span className="text-muted">nincs telefon</span>}
                        <br />
                        {b.email ? <a className="link" href={`mailto:${b.email}`}>{b.email}</a> : <span className="text-muted">nincs email</span>}
                      </td>
                      <td>
                        <StatusBadge status={b.status} />
                        {b.created_by === "admin" && <div className="mt-1"><AdminBadge /></div>}
                      </td>
                      <td><Link href={`/admin/foglalasok/${b.id}`} className="link text-xs">Részletek</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
