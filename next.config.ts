import type { NextConfig } from "next";

// Az emailekben lévő linkek címe. Netlifyn a nem éles buildek (a main branch deploy) a saját
// címüket kapják, az éles build a NEXT_PUBLIC_SITE_URL-t (vagy a Netlify fő domainjét).
const siteUrl =
  process.env.CONTEXT && process.env.CONTEXT !== "production"
    ? process.env.DEPLOY_PRIME_URL
    : process.env.NEXT_PUBLIC_SITE_URL || process.env.URL;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: siteUrl || "http://localhost:3000" },
  // Kis forgalmú oldal: minden oldal kérésenként renderelődik az adatbázisból,
  // így az adminban mentett változás azonnal látszik.
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    // Képfeltöltés: a böngésző előre kicsinyít, egy kérés legfeljebb ~4 MB
    serverActions: { bodySizeLimit: "5mb" },
  },
  turbopack: {
    rules: {
      // A szöveges tartalmak (pl. src/content/adatkezelesi-tajekoztato.md) szövegként importálhatók
      "*.md": { type: "text" },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      { source: "/foglalas/:token", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
};

export default nextConfig;
