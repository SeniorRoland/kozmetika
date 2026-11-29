import "server-only";
import postgres from "postgres";
import { env } from "@/lib/env";

/** Postgres kapcsolat (Neon). Neon esetén a "pooled" connection stringet használd. */
function create() {
  return postgres(env.databaseUrl, {
    // Serverless (Netlify Functions): kevés, rövid életű kapcsolat a Neon poolerén keresztül
    max: 3,
    idle_timeout: 10,
    connect_timeout: 10,
    prepare: false, // a Neon pooler (PgBouncer) tranzakciós módja miatt
    connection: { TimeZone: "UTC" },
    types: {
      // date → "YYYY-MM-DD" szöveg
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      // timestamptz → ISO szöveg
      timestamptz: {
        to: 1184,
        from: [1184],
        serialize: (x: string | Date) => (x instanceof Date ? x.toISOString() : x),
        parse: (x: string) => new Date(x.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")).toISOString(),
      },
    },
  });
}

type Sql = ReturnType<typeof create>;
const globalForDb = globalThis as unknown as { __sql?: Sql };

/** Lusta inicializálás, hogy a build ne igényeljen adatbázist. */
export function db(): Sql {
  if (!globalForDb.__sql) globalForDb.__sql = create();
  return globalForDb.__sql;
}
