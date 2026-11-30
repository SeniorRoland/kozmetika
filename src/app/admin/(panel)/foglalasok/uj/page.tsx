import type { Metadata } from "next";
import Link from "next/link";
import AdminBookingForm from "@/components/admin/AdminBookingForm";
import { requireAdmin } from "@/lib/auth";
import { getActiveTreatments } from "@/lib/data";
import { todayLocal } from "@/lib/time";

export const metadata: Metadata = { title: "Új foglalás" };

export default async function NewAdminBookingPage() {
  await requireAdmin();
  const treatments = await getActiveTreatments();
  return (
    <div className="max-w-3xl">
      <Link href="/admin" className="link text-sm">← Foglalások</Link>
      <h1 className="mt-3 font-serif text-4xl">Új foglalás</h1>
      <p className="mt-2 text-sm text-muted">
        Telefonos vagy személyes bejelentkezés rögzítése. Az időpont ugyanúgy foglalt lesz a nyilvános naptárban, mint
        egy online foglalás.
      </p>
      <div className="mt-6">
        <AdminBookingForm treatments={treatments} today={todayLocal()} />
      </div>
    </div>
  );
}
