import { NextResponse, type NextRequest } from "next/server";
import { getActiveTreatment } from "@/lib/data";
import { getAvailability } from "@/lib/slots";
import { isValidDateStr, todayLocal } from "@/lib/time";

/** GET /api/idopontok?kezeles=<uuid>&tol=YYYY-MM-DD&napok=7 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const today = todayLocal();
  let from = params.get("tol") ?? today;
  const days = Math.min(Math.max(Number(params.get("napok") ?? 7) || 7, 1), 14);

  if (!isValidDateStr(from)) return NextResponse.json({ error: "Hibás dátum." }, { status: 400 });
  if (from < today) from = today;

  const treatment = await getActiveTreatment(params.get("kezeles") ?? "");
  if (!treatment) return NextResponse.json({ error: "Ismeretlen kezelés." }, { status: 404 });

  const availability = await getAvailability(treatment.duration_min, from, days);
  return NextResponse.json({ from, days: availability }, { headers: { "Cache-Control": "no-store" } });
}
