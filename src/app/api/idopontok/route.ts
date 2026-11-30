import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { getActiveTreatmentsByIds } from "@/lib/data";
import { getAvailability } from "@/lib/slots";
import { isValidDateStr, todayLocal } from "@/lib/time";
import { MAX_TREATMENTS } from "@/lib/validation";

/**
 * GET /api/idopontok?kezeles=<uuid>[,<uuid>…]&tol=YYYY-MM-DD&napok=7
 * Több kezelésnél az időpontok a kezelések idejének összegével számolódnak.
 * &admin=1: az admin foglaláshoz, lazább szabályokkal (előre jelzés és horizont nélkül);
 * csak bejelentkezett adminnak.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const today = todayLocal();
  let from = params.get("tol") ?? today;
  const days = Math.min(Math.max(Number(params.get("napok") ?? 7) || 7, 1), 14);

  if (!isValidDateStr(from)) return NextResponse.json({ error: "Hibás dátum." }, { status: 400 });
  if (from < today) from = today;

  const ids = (params.get("kezeles") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length > MAX_TREATMENTS) {
    return NextResponse.json({ error: "Túl sok kezelés." }, { status: 400 });
  }
  const treatments = await getActiveTreatmentsByIds(ids);
  if (!treatments) return NextResponse.json({ error: "Ismeretlen kezelés." }, { status: 404 });

  const admin = params.get("admin") === "1";
  if (admin && !(await auth())?.user) {
    return NextResponse.json({ error: "Bejelentkezés szükséges." }, { status: 401 });
  }

  const durationMin = treatments.reduce((sum, t) => sum + t.duration_min, 0);
  const availability = await getAvailability(durationMin, from, days, { admin });
  return NextResponse.json({ from, days: availability }, { headers: { "Cache-Control": "no-store" } });
}
