import type { Metadata } from "next";
import Link from "next/link";
import { cancelBookingByCustomer, confirmBooking } from "@/app/actions/booking";
import BookingItems from "@/components/BookingItems";
import {
  bookingDurationMin,
  canCancel,
  findBookingByToken,
  getBookingItems,
  isPendingActive,
  isUpcoming,
} from "@/lib/bookings";
import { getSettings } from "@/lib/data";
import { formatDateTime, formatShortDateTime } from "@/lib/format";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Foglalásom",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function BookingTokenPage({ params, searchParams }: PageProps<"/foglalas/[token]">) {
  const { token } = await params;
  const { hiba } = await searchParams;
  const booking = await findBookingByToken(token);

  if (!booking) {
    return (
      <Shell title="A foglalás nem található">
        <p className="text-muted">A link érvénytelen vagy hiányos. Ellenőrizd, hogy a teljes linket nyitottad-e meg az emailből.</p>
        <Link href="/idopontfoglalas" className="btn-primary mt-6">Új foglalás</Link>
      </Shell>
    );
  }

  const [settings, items] = await Promise.all([getSettings(), getBookingItems(booking.id)]);
  const cancellable = canCancel(booking, settings.cancel_deadline_days);
  const pendingActive = isPendingActive(booking);
  const expired = booking.status === "expired" || (booking.status === "pending" && !pendingActive);
  const upcoming = isUpcoming(booking);

  const title =
    booking.status === "confirmed"
      ? upcoming ? "Az időpontod megerősítve" : "Korábbi foglalás"
      : booking.status === "cancelled"
        ? "Ez a foglalás le van mondva"
        : expired
          ? "A foglalás lejárt"
          : "Erősítsd meg a foglalásod";

  return (
    <Shell title={title}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-2xl bg-blush/60 p-5 text-sm">
        <dt className="text-muted">{items.length > 1 ? "Kezelések" : "Kezelés"}</dt>
        <dd>
          <BookingItems
            items={items}
            fallbackName={booking.treatment_name}
            totalMin={bookingDurationMin(booking)}
            totalHuf={booking.price_huf}
          />
        </dd>
        <dt className="text-muted">Időpont</dt><dd className="font-medium">{formatDateTime(booking.start_at)}</dd>
        <dt className="text-muted">Név</dt><dd>{booking.customer_name}</dd>
      </dl>

      {hiba === "hatarido" && (
        <p className="alert-error mt-6">A lemondási határidő lejárt. Kérjük, hívj minket: {site.phone}</p>
      )}

      {pendingActive && (
        <form action={confirmBooking} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <button className="btn-primary">Foglalás megerősítése</button>
          <p className="mt-3 text-xs text-muted">
            Megerősítés nélkül a foglalás {formatShortDateTime(booking.expires_at!)}-kor magától törlődik.
          </p>
        </form>
      )}

      {expired && (
        <div className="mt-6">
          <p className="text-muted">A foglalást nem erősítették meg időben, ezért az időpont felszabadult.</p>
          <Link href="/idopontfoglalas" className="btn-primary mt-6">Új foglalás</Link>
        </div>
      )}

      {booking.status === "confirmed" && upcoming && (
        <div className="mt-8 border-t border-stone-100 pt-6">
          <h2 className="font-serif text-2xl">Lemondás</h2>
          {cancellable ? (
            <form action={cancelBookingByCustomer} className="mt-3">
              <input type="hidden" name="token" value={token} />
              <p className="text-sm text-muted">
                A lemondás a kezelés előtt legalább {settings.cancel_deadline_days} nappal lehetséges online.
              </p>
              <button className="btn-danger mt-4">Időpont lemondása</button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Az online lemondás határideje ({settings.cancel_deadline_days} nappal a kezelés előtt) lejárt. Ha mégsem
              tudsz jönni, kérjük, hívj minket: <a className="link" href={`tel:${site.phoneHref}`}>{site.phone}</a>
            </p>
          )}
        </div>
      )}

      {booking.status === "cancelled" && (
        <Link href="/idopontfoglalas" className="btn-primary mt-8">Új időpont foglalása</Link>
      )}
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="container-page max-w-2xl py-16">
      <p className="eyebrow">Foglalásom</p>
      <h1 className="h1 mt-2">{title}</h1>
      <div className="card mt-8">{children}</div>
    </div>
  );
}
