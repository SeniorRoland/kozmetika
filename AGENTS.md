<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Ágak és kiadás

Új fejlesztés mindig a `develop` ágból indul, és a PR is a `develop` ágba megy. Új funkció:
`feature/<ág-neve>`, a `develop` ágon már meglévő funkció javítása: `bugfix/<ág-neve>`. Kiadás: a
verziószám a `develop` ágon a `package.json`-be kerül, utána `develop` merge a `main` ágba, majd `v*`
tag a mainen (a `release` ágat a GitHub Action állítja, kézzel ne módosítsd). Részletek: README, *Fejlesztési folyamat*.
