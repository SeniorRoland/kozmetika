// A képtárhely (FTP) ellenőrzése és előkészítése.
// Használat: npm run kepek:ellenorzes
//
// 1. Belép az IMAGE_FTP_* adatokkal, és létrehozza az IMAGE_FTP_DIR mappát, ha nincs.
// 2. Feltölti a scripts/kep-tarhely.htaccess fájlt .htaccess néven (gyorsítótárazás, WebP típus, nincs mappalista).
// 3. Feltölt egy próbaképet, és letölti az IMAGE_BASE_URL címről: így kiderül, hogy a cím jó-e.
// 4. Törli a próbaképet.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { Client } from "basic-ftp";
import sharp from "sharp";

const e = process.env;
const missing = ["IMAGE_FTP_HOST", "IMAGE_FTP_USER", "IMAGE_FTP_PASSWORD", "IMAGE_BASE_URL"].filter((n) => !e[n]);
if (missing.length) {
  console.error(`Hiányzó környezeti változó (.env.local): ${missing.join(", ")}`);
  process.exit(1);
}

const dir = (e.IMAGE_FTP_DIR ?? "").replace(/^\/+|\/+$/g, "");
const baseUrl = e.IMAGE_BASE_URL.replace(/\/+$/, "");
const client = new Client(20_000);

try {
  await client.access({
    host: e.IMAGE_FTP_HOST,
    port: Number(e.IMAGE_FTP_PORT || 21),
    user: e.IMAGE_FTP_USER,
    password: e.IMAGE_FTP_PASSWORD,
    secure: e.IMAGE_FTP_SECURE !== "false",
  });
  console.log(`✓ FTP belépés (${client.ftp.socket.encrypted ? "titkosított" : "NEM titkosított"} kapcsolat)`);
  if (dir) await client.ensureDir(dir);
  console.log(`✓ Mappa: ${await client.pwd()}`);

  const htaccess = await readFile(path.join(process.cwd(), "scripts", "kep-tarhely.htaccess"));
  await client.uploadFrom(Readable.from(htaccess), ".htaccess");
  console.log("✓ .htaccess feltöltve");

  const name = `proba-${Date.now()}.webp`;
  const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c98f8a" } }).webp().toBuffer();
  await client.uploadFrom(Readable.from(image), name);
  console.log(`✓ Próbakép feltöltve: ${name}`);

  try {
    const url = `${baseUrl}/${name}`;
    const res = await fetch(url, { cache: "no-store" });
    const type = res.headers.get("content-type");
    const cache = res.headers.get("cache-control");
    const body = Buffer.from(await res.arrayBuffer());
    if (res.ok && body.equals(image)) {
      console.log(`✓ Letölthető: ${url}`);
      console.log(`  Content-Type: ${type}${type === "image/webp" ? "" : "  (image/webp kellene)"}`);
      console.log(`  Cache-Control: ${cache ?? "nincs"}${cache?.includes("immutable") ? "" : "  (a .htaccess nem hatott)"}`);
    } else {
      process.exitCode = 1;
      console.error(`✗ A próbakép nem érhető el itt: ${url} (HTTP ${res.status}).`);
      console.error("  Az IMAGE_BASE_URL valószínűleg rossz: annak a címnek kell lennie, ahol az FTP mappa tartalma látszik.");
    }
    const list = await fetch(`${baseUrl}/`, { cache: "no-store" });
    const listing = list.ok && (await list.text()).includes(name);
    console.log(listing ? "✗ A mappa tartalma kilistázható (a .htaccess nem hatott)" : "✓ A mappa tartalma nem listázható");
    if (listing) process.exitCode = 1;
  } finally {
    await client.remove(name, true);
    console.log("✓ Próbakép törölve");
  }
} catch (err) {
  process.exitCode = 1;
  console.error("✗ Hiba:", err instanceof Error ? err.message : err);
} finally {
  client.close();
}
