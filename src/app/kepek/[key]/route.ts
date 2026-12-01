import { netlifyBlobStore } from "@/lib/blobs";

/** GET /kepek/<kulcs> – a Netlify Blobsban tárolt kezelésképek kiszolgálása (az FTP-seket a képtárhely adja). */
export async function GET(_req: Request, ctx: RouteContext<"/kepek/[key]">) {
  const { key } = await ctx.params;
  if (!/^[0-9a-f-]{36}\.webp(-thumb)?$/.test(key)) return new Response("Nem található", { status: 404 });

  const blob = await netlifyBlobStore().get(key);
  if (!blob) return new Response("Nem található", { status: 404 });

  return new Response(new Uint8Array(blob.data), {
    headers: {
      "Content-Type": blob.contentType,
      // A kulcs egyedi, a tartalom sosem változik: hosszan gyorsítótárazható
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
