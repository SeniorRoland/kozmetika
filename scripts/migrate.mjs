// Lefuttatja a db/migrations mappa még nem alkalmazott SQL fájljait ABC sorrendben.
// Használat: npm run db:migrate          (opcionálisan: npm run db:seed)
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Hiányzik a DATABASE_URL (.env.local).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });
const dir = path.join(process.cwd(), "db", "migrations");

try {
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const applied = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const body = await readFile(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`✓ ${file}`);
  }

  if (process.argv.includes("--seed")) {
    const [{ count }] = await sql`select count(*)::int as count from treatments`;
    if (count > 0) {
      console.log("A kezelések tábla nem üres, a seed kimarad.");
    } else {
      await sql.unsafe(await readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8"));
      console.log("✓ seed.sql");
    }
  }
  console.log("Kész.");
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await sql.end();
}
