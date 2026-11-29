// Napi adattörlés: a foglalt időpont után 6 hónappal törli a foglalásokat
// (adatkezelési tájékoztató 2.1. pont). A Netlify csak az éles (production) deployon
// futtatja az ütemezett függvényeket, a Neon éles adatbázisán.
// Kézi futtatás helyben: `netlify functions:invoke adattorles`
import postgres from "postgres";

export default async function handler() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("Adattörlés: hiányzik a DATABASE_URL.");
    return;
  }
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    const [{ deleted }] = await sql<{ deleted: number }[]>`select public.purge_old_bookings() as deleted`;
    console.log(`Adattörlés: ${deleted} foglalás törölve (6 hónapnál régebbi időpont).`);
  } finally {
    await sql.end();
  }
}

// Minden nap 03:00 UTC-kor (04:00 / nyáron 05:00 magyar idő szerint)
export const config = { schedule: "0 3 * * *" };
