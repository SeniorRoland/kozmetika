import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getStore } from "@netlify/blobs";
import { Client } from "basic-ftp";
import { env } from "@/lib/env";

/**
 * Képtárak. Minden kép a feltöltéskor kiválasztott tárban marad (treatment_images.storage):
 * - "netlify": Netlifyn a Netlify Blobs "kezeles-kepek" tára, helyi fejlesztésnél (ahol nincs
 *   Netlify környezet) a projekt .data/blobs mappája. A /kepek/<kulcs> útvonal szolgálja ki.
 * - "ftp": saját webtárhely (pl. Rackhost, kepek.jucakozmetika.hu), feltöltés FTP-n. A böngésző
 *   közvetlenül onnan tölti le a képet, így a letöltés nem terheli a Netlify forgalmát.
 */
export type StorageKind = "netlify" | "ftp";
export type StoredFile = { key: string; data: Buffer; contentType: string };

type BlobStore = {
  set(files: StoredFile[]): Promise<void>;
  delete(keys: string[]): Promise<void>;
};
type ReadableBlobStore = BlobStore & {
  get(key: string): Promise<{ data: Buffer; contentType: string } | null>;
};

const STORE_NAME = "kezeles-kepek";

function netlifyStore(): ReadableBlobStore | null {
  try {
    const store = getStore({ name: STORE_NAME, consistency: "strong" });
    return {
      async set(files) {
        for (const f of files) {
          await store.set(f.key, new Uint8Array(f.data).buffer as ArrayBuffer, { metadata: { contentType: f.contentType } });
        }
      },
      async get(key) {
        const res = await store.getWithMetadata(key, { type: "arrayBuffer" });
        if (!res) return null;
        return {
          data: Buffer.from(res.data),
          contentType: String(res.metadata.contentType ?? "application/octet-stream"),
        };
      },
      async delete(keys) {
        await Promise.allSettled(keys.map((k) => store.delete(k)));
      },
    };
  } catch {
    return null; // nincs Netlify környezet
  }
}

function localStore(): ReadableBlobStore {
  const dir = path.join(process.cwd(), ".data", "blobs", STORE_NAME);
  const file = (key: string) => path.join(dir, key.replace(/[^A-Za-z0-9._-]/g, "_"));
  return {
    async set(files) {
      await mkdir(dir, { recursive: true });
      for (const f of files) {
        await writeFile(file(f.key), f.data);
        await writeFile(`${file(f.key)}.type`, f.contentType);
      }
    },
    async get(key) {
      try {
        const [data, contentType] = await Promise.all([readFile(file(key)), readFile(`${file(key)}.type`, "utf8")]);
        return { data, contentType };
      } catch {
        return null;
      }
    },
    async delete(keys) {
      await Promise.all(keys.flatMap((k) => [rm(file(k), { force: true }), rm(`${file(k)}.type`, { force: true })]));
    },
  };
}

/** FTP kapcsolat a képtárhelyhez, a beállított mappában. A hívó zárja le (close). */
export async function ftpClient() {
  const cfg = env.imageFtp;
  if (!cfg) throw new Error("Nincs beállítva a képtárhely (IMAGE_FTP_HOST).");
  const client = new Client(20_000);
  await client.access({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, secure: cfg.secure });
  if (cfg.dir) await client.ensureDir(cfg.dir); // létrehozza, ha nincs, és belép
  return client;
}

function ftpStore(): BlobStore {
  return {
    async set(files) {
      const client = await ftpClient();
      try {
        for (const f of files) await client.uploadFrom(Readable.from(f.data), f.key);
      } finally {
        client.close();
      }
    },
    async delete(keys) {
      const client = await ftpClient();
      try {
        for (const k of keys) await client.remove(k, true); // true: a hiányzó fájl nem hiba
      } finally {
        client.close();
      }
    },
  };
}

let netlifyCached: ReadableBlobStore | undefined;
/** A Netlify Blobs tár (helyben a .data/blobs mappa); a /kepek/<kulcs> útvonal ebből olvas. */
export function netlifyBlobStore(): ReadableBlobStore {
  netlifyCached ??= netlifyStore() ?? localStore();
  return netlifyCached;
}

export function storeFor(kind: StorageKind): BlobStore {
  return kind === "ftp" ? ftpStore() : netlifyBlobStore();
}

/** Ide kerülnek az új képek: FTP, ha be van állítva, különben a Netlify Blobs. */
export function defaultStorage(): StorageKind {
  return env.imageFtp ? "ftp" : "netlify";
}
