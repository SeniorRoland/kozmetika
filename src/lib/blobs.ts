import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getStore } from "@netlify/blobs";

/**
 * Képtár. Netlifyn a Netlify Blobs "kezeles-kepek" tárát használja, helyi fejlesztésnél
 * (ahol nincs Netlify környezet) a projekt .data/blobs mappáját.
 */
type BlobStore = {
  set(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ data: Buffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
};

const STORE_NAME = "kezeles-kepek";

function netlifyStore(): BlobStore | null {
  try {
    const store = getStore({ name: STORE_NAME, consistency: "strong" });
    return {
      async set(key, data, contentType) {
        await store.set(key, new Uint8Array(data).buffer as ArrayBuffer, { metadata: { contentType } });
      },
      async get(key) {
        const res = await store.getWithMetadata(key, { type: "arrayBuffer" });
        if (!res) return null;
        return {
          data: Buffer.from(res.data),
          contentType: String(res.metadata.contentType ?? "application/octet-stream"),
        };
      },
      async delete(key) {
        await store.delete(key);
      },
    };
  } catch {
    return null; // nincs Netlify környezet
  }
}

function localStore(): BlobStore {
  const dir = path.join(process.cwd(), ".data", "blobs", STORE_NAME);
  const file = (key: string) => path.join(dir, key.replace(/[^A-Za-z0-9._-]/g, "_"));
  return {
    async set(key, data, contentType) {
      await mkdir(dir, { recursive: true });
      await writeFile(file(key), data);
      await writeFile(`${file(key)}.type`, contentType);
    },
    async get(key) {
      try {
        const [data, contentType] = await Promise.all([readFile(file(key)), readFile(`${file(key)}.type`, "utf8")]);
        return { data, contentType };
      } catch {
        return null;
      }
    },
    async delete(key) {
      await Promise.all([rm(file(key), { force: true }), rm(`${file(key)}.type`, { force: true })]);
    },
  };
}

let cached: BlobStore | undefined;
export function blobStore(): BlobStore {
  cached ??= netlifyStore() ?? localStore();
  return cached;
}
