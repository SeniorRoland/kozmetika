import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelBookingAsAdmin, deleteBookingAsAdmin } from "@/app/actions/admin";
import BookingItems from "@/components/BookingItems";
import AdminBadge from "@/components/admin/AdminBadge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import StatusBadge from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/auth";
import { bookingDurationMin, findBookingById, getBookingItems } from "@/lib/bookings";
import { formatDateTime, formatDuration, formatShortDateTime, formatTime } from "@/lib/format";

export default async function AdminBookingDetail({ params }: PageProps<"/admin/foglalasok/[id]">) {
  const { id } = await params;
  await requireAdmin();
  const b = await findBookingById(id);
  if (!b) notFound();

  const items = await getBookingItems(b.id);
  const duration = bookingDurationMin(b);
  const active = b.status === "confirmed" || b.status === "pending";
  const byAdmin = b.created_by === "admin";
  const missing = <span className="text-muted">nincs megadva</span>;

  const rows: [string, React.ReactNode][] = [
    ["Állapot", <StatusBadge key="s" status={b.status} />],
    [
      items.length > 1 ? "Kezelések" : "Kezelés",
      <BookingItems key="k" items={items} fallbackName={b.treatment_name} totalMin={duration} totalHuf={b.price_huf} />,
    ],
    ["Időpont", <span key="t">{formatDateTime(b.start_at)}</span>],
    ["Időtartam", `${formatDuration(duration)} (${formatTime(b.start_at)}–${formatTime(b.end_at)})`],
    ["Név", b.customer_name],
    ["Email", b.email ? <a key="e" className="link" href={`mailto:${b.email}`}>{b.email}</a> : missing],
    ["Telefon", b.phone ? <a key="p" className="link" href={`tel:${b.phone}`}>{b.phone}</a> : missing],
    ["Megjegyzés", b.note || "–"],
    ["Rögzítette", byAdmin ? <AdminBadge key="a" /> : "A vendég, online"],
    ["Foglalás ideje", formatShortDateTime(b.created_at)],
    [
      "18 év feletti",
      b.adult_confirmed_at
        ? byAdmin
          ? `Igen, az admin jelölte (${formatShortDateTime(b.adult_confirmed_at)})`
          : `Igen, nyilatkozott (${formatShortDateTime(b.adult_confirmed_at)})`
        : "Nincs nyilatkozat (korábbi foglalás)",
    ],
    ["Megerősítve", b.confirmed_at ? formatShortDateTime(b.confirmed_at) : "–"],
    [
      "Lemondva",
      b.cancelled_at
        ? `${formatShortDateTime(b.cancelled_at)} (${b.cancelled_by === "admin" ? "admin" : "vendég"})`
        : "–",
    ],
  ];

  return (
    <div className="max-w-2xl">
      <Link href="/admin" className="link text-sm">← Foglalások</Link>
      <h1 className="mt-3 font-serif text-4xl">{b.customer_name}</h1>
      <div className="card mt-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="whitespace-pre-wrap">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {active && (
        <form action={cancelBookingAsAdmin} className="card mt-6">
          <h2 className="font-serif text-2xl">Foglalás lemondása</h2>
          <input type="hidden" name="id" value={b.id} />
          {byAdmin ? (
            <p className="mt-3 text-sm text-muted">
              Admin által rögzített foglalás: a vendég nem kap értesítést. A foglalás a Lemondott fülön marad.
            </p>
          ) : (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" name="notify" defaultChecked className="accent-rose-700" />
              Értesítő email küldése a vendégnek
            </label>
          )}
          <div className="mt-4">
            <ConfirmButton message="Biztosan lemondod ezt a foglalást?">Foglalás lemondása</ConfirmButton>
          </div>
        </form>
      )}
      {byAdmin && (
        <form action={deleteBookingAsAdmin} className="card mt-6">
          <h2 className="font-serif text-2xl">Végleges törlés</h2>
          <input type="hidden" name="id" value={b.id} />
          <p className="mt-3 text-sm text-muted">
            A foglalás és minden adata törlődik az adatbázisból, nem marad nyoma. Az időpont felszabadul.
          </p>
          <div className="mt-4">
            <ConfirmButton message="Biztosan véglegesen törlöd ezt a foglalást? Ez nem vonható vissza.">
              Végleges törlés
            </ConfirmButton>
          </div>
        </form>
      )}
    </div>
  );
}
