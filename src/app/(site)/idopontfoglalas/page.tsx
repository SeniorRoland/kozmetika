import type { Metadata } from "next";
import BookingWizard from "@/components/BookingWizard";
import { getActiveTreatments, getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Időpontfoglalás" };

export default async function BookingPage({ searchParams }: PageProps<"/idopontfoglalas">) {
  const { kezeles } = await searchParams;
  const [treatments, settings] = await Promise.all([getActiveTreatments(), getSettings()]);
  return (
    <div className="container-page max-w-3xl py-16">
      <p className="eyebrow">Online foglalás</p>
      <h1 className="h1 mt-2">Időpontfoglalás</h1>
      <p className="mt-4 text-muted">
        Válaszd ki a kezelést és egy szabad időpontot. A foglalásról megerősítő emailt küldünk. Lemondani a
        kezelés előtt legalább {settings.cancel_deadline_days} nappal tudsz, az emailben kapott linken.
      </p>
      <div className="card mt-10">
        <BookingWizard
          treatments={treatments}
          initialTreatmentId={typeof kezeles === "string" ? kezeles : undefined}
          horizonDays={settings.booking_horizon_days}
        />
      </div>
    </div>
  );
}
