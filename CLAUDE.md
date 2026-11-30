@AGENTS.md

# Juca Kozmetika – útmutató Claude-nak

Ez a fájl minden információt tartalmaz, ami a fejlesztés folytatásához kell. A korábbi, felhőben
futó munkamenetek projektmemóriájából készült (2026. november 30.). Ha valami változik (új
döntés, kiadás, szabály), ezt a fájlt is frissítsd ugyanabban a PR-ban.

## A projekt

- **Cél:** a Juca Kozmetika (Potony) weboldala: kezelések bemutatása képekkel, árlista,
  kapcsolat, online időpontfoglalás, és egy admin felület a kozmetikusnak.
- **Nyelv:** minden magyarul van: a felület, az emailek, a kódbeli megjegyzések, a commit
  üzenetek, a PR-ok és a dokumentáció. Rolanddal is magyarul beszélj.
- **Fejlesztő és megrendelő:** Roland (GitHub: SeniorRoland). Ő hagy jóvá minden kiadást.
- **Repository:** https://github.com/SeniorRoland/kozmetika
- **Helyi másolat:** `C:\work\projects\juca-kozmetika` (Roland gépe), git klón a GitHubról.
- **Éles oldal:** https://jucakozmetika.hu

## Roland szabályai (mindig tartsd be)

1. **Pusholás, PR nyitás, merge és tag előtt kérdezz.** Csak akkor tedd meg, ha Roland kifejezetten
   kéri, vagy rákérdezésre jóváhagyja. A `main` ágba soha ne merge-elj kérés nélkül.
2. **Új ág mindig a `develop` ágból** indul (`git checkout develop && git pull`, majd
   `git checkout -b <ág-neve>`), és a PR is a **`develop`** ágba megy.
3. **A helyi, nem commitolt változtatásokat ne írd felül.** Ha a munkakönyvtár nem tiszta, előbb
   kérdezz.
4. **Hitelesítő adatokat ne kérj a chatben.** A beállítások helye a `.env.local`, a mintája a
   `.env.example`. A `.env.local` fájlt és bármilyen kulcsot soha ne commitolj.
5. **Ágat ne törölj** és ne írd át más ág történetét (force push) kérés nélkül.
6. Ág neve: rövid, magyar, kötőjeles (pl. `adatok-automatikus-torlese`). Commit üzenet: magyar,
   felszólító vagy főnévi összefoglaló az első sorban (pl. „Foglalás csak 18 év felett: kötelező
   nyilatkozat”).

## Technológia

| Rész | Megoldás |
| --- | --- |
| Keretrendszer | **Next.js 16** App Router, React 19, TypeScript, Tailwind CSS 4, Turbopack |
| Adatbázis | **Neon Postgres** (AWS Frankfurt). Neon branch-ek: `production` (éles), `develop` (fejlesztői és preview). Driver: `postgres` (postgres.js), `prepare: false` a Neon pooler miatt. |
| Admin belépés | **Auth.js v5** (next-auth beta), Credentials, `admin_users` tábla, bcrypt |
| Email | **SMTP**, Nodemailer 10 (a Resend helyett, Roland döntése). A next-auth peer függősége miatt npm `overrides` kell. Levelezés a Rackhostnál. |
| Képek | Netlify Blobs (`kezeles-kepek` store), WebP (sharp, 1600/640 px), helyben `.data/blobs/` |
| Hosting | **Netlify** (Next.js runtime). Nem Vercel, nem VPS, nem PHP. |
| Domain, email | **Rackhost**: A rekord `@ → 75.2.60.5`, CNAME `www → <oldal>.netlify.app`; MX, SPF, DKIM a Rackhostnál marad |

**Next 16:** ez nem az a Next.js, amit a tanítóadatokból ismersz. Kód írása előtt olvasd el a
`node_modules/next/dist/docs/` vonatkozó részét (lásd az AGENTS.md-t).

## Felépítés

```
src/app/(site)/          nyilvános oldalak: főoldal, kezelesek, kezelesek/[id], arlista,
                         kapcsolat, adatvedelem, idopontfoglalas, foglalas/[token]
src/app/admin/           belepes, (panel): foglalások, foglalasok/[id], kezelesek, beallitasok
src/app/actions/         szerver akciók: booking.ts, admin.ts, contact.ts, images.ts
src/app/api/idopontok/   szabad időpontok JSON-ben (?kezeles=<uuid>&tol=YYYY-MM-DD&napok=7)
src/app/kepek/           képek kiszolgálása a Blobs tárból (/kepek/<kulcs>)
src/lib/                 db.ts, data.ts, slots.ts (időpontszámítás), bookings.ts, email.ts,
                         validation.ts (zod), consent.ts (cookie), site.ts (szalon adatai), env.ts
src/components/          BookingWizard (foglalási űrlap), consent/ (cookie ablak), admin/
src/content/             adatkezelesi-tajekoztato.md (az /adatvedelem oldal szövege)
db/migrations/           001_init, 002_treatment_images, 003_adult_confirmation, 004_adatmegorzes
netlify/functions/       adattorles.mts (napi ütemezett törlés)
.github/workflows/       eles-tagre.yml (élesítés tagre)
docs/                    TELEPITES-NETLIFY.md, FEJLESZTESI-TERV.md
```

## Helyi futtatás

```bash
npm install
cp .env.example .env.local        # töltsd ki: DATABASE_URL (Neon develop, pooled), AUTH_SECRET, SMTP_*
npm run db:migrate                # új migrációk futtatása (db/migrations, ABC sorrendben)
npm run db:seed                   # migráció + minta adatok, csak üres adatbázisra
npm run admin:create -- <email> "<jelszó min. 10 karakter>" "<név>"   # admin létrehozása, jelszócsere
npm run dev                       # http://localhost:3000
```

- Ha nincs `SMTP_HOST`, a levelek (a linkekkel együtt) a szerver konzoljára íródnak ki.
- Helyben a `develop` Neon adatbázist használd, soha ne a `production`-t.
- Ellenőrzés PR előtt: `npx tsc --noEmit`, `npm run lint`, `npm run build`. A buildhez
  adatbázis kell, mert a tartalmi oldalak build közben előre renderelődnek (ISR).

## Git munkafolyamat és kiadás

| Ág | Szerepe |
| --- | --- |
| `develop` | Fejlesztői ág, minden munka innen indul és ide tér vissza PR-ral. Netlify branch deploy a Neon `develop` adatbázisával. |
| `main` | Kiadott verziók. Csak a `develop` merge-ével változik. |
| `release` | Az éles oldal (Netlify Production branch). Kézzel nem módosítjuk, a verzió tag állítja. |

1. **Fejlesztés:** ág a `develop`-ból, commit, Roland jóváhagyásával push és PR a `develop`-ba.
   A Netlify minden PR-ról deploy previewt készít (`deploy-preview-<szám>--jucakozmetika.netlify.app`).
2. **Kiadás** (csak ha Roland kéri):
   - PR a `develop` ágból a `main` ágba, majd merge.
   - Verzió tag a `main` ágon, és a tag feltöltése (Roland jóváhagyásával; a tag pusholását
     eddig Roland futtatta saját maga):
     ```bash
     git checkout main && git pull
     git tag v1.0.2
     git push origin v1.0.2
     ```
   - A tag elindítja az *Élesítés tagre* GitHub Actiont: ellenőrzi, hogy a tag a `main` ágon van,
     és a `release` ágat a tagelt commitra állítja. Ettől a Netlify élesít.
   - Az éles build parancsa `npm run db:migrate && npm run build`, így az új migrációk
     automatikusan lefutnak a `production` adatbázison. Migráció mindig visszafelé kompatibilis
     legyen, és egyszer fusson le hibátlanul.
3. **Visszaállás:** új tag egy korábbi `main` commitra, és a `release` arra áll vissza.

**Kiadások:** v1.0.0 (2026-11-29), **v1.0.1** (2026-11-29, `main` aca0cf2: cookie hozzájárulás,
18+ nyilatkozat, végleges adatkezelési tájékoztató, automatikus adattörlés). Azóta a `develop`
ágba bekerült a fejlesztési terv (#11), ez még nincs kiadva.

## Fontos működési részletek

- **Foglalás:** a `create_booking` SQL függvény ellenőriz minden szabályt (aktív kezelés,
  előre jelzés, foglalási horizont, nyitvatartás, lépésköz, zárva tartó napok). A dupla foglalást
  az adatbázis `exclude using gist` megszorítása zárja ki (`pending` és `confirmed` foglalásokra).
- **Megerősítés:** a vendég emailben linket kap (`/foglalas/<token>`, az adatbázisban csak a
  token SHA-256 lenyomata van). A foglalás a linken a gombbal lesz végleges; ha nem erősíti meg
  időben (alapból 60 perc), lejár. Ha a megerősítő levél nem megy ki, a foglalás törlődik.
- **Lemondás:** a vendég a linken mondhat le, ha a kezelésig legalább X nap van hátra (X az
  adminban állítható). Az admin bármikor lemondhat, választhatóan értesítő emaillel.
- **18 év:** kötelező jelölőnégyzet a foglaláskor (zod `adult: z.literal(true)`), az idejét a
  `bookings.adult_confirmed_at` tárolja.
- **Időpontok:** `src/lib/slots.ts` a foglalások `start_at`–`end_at` sávja alapján jelöli az
  időpontokat szabadnak, foglaltnak vagy nem foglalhatónak.
- **Gyorsítótár:** a `(site)` layout `revalidate = 3600` (ISR). Admin mentés után
  `revalidatePath("/", "layout")` frissít. `cacheComponents: false`.
- **Admin védelem:** nincs middleware/proxy; minden admin oldal és akció `requireAdmin()`-t hív.
- **Cookie:** a `cookie_hozzajarulas` cookie tárolja a döntést (`src/lib/consent.ts`,
  `CONSENT_VERSION`). Jelenleg csak szükséges cookie-k vannak; új szkriptet `ConsentGate`-tel
  tegyél be, és a tájékoztatót is frissítsd.
- **Adatkezelési tájékoztató:** `src/content/adatkezelesi-tajekoztato.md`, a `marked` csomag
  alakítja HTML-lé (a `next.config.ts` turbopack szabálya a `.md` fájlt szövegként importálja). A
  szöveget Roland adja; változtatás nélkül kell beépíteni, eltérést (pl. telefonszám) jelezni.
- **Adatmegőrzés:** a foglalások az időpont után 6 hónappal törlődnek: `purge_old_bookings()`
  (004 migráció), amit a `netlify/functions/adattorles.mts` ütemezett függvény hív naponta
  03:00 UTC-kor. Csak az éles oldalon fut.
- **Szalon adatai:** `src/lib/site.ts`. Telefonszám formátuma mindenhol: `+36 20 545 9712`
  (kötőjel nélkül).
- **Képfeltöltés:** legfeljebb 4 MB kérésenként (Netlify függvény limit), a böngésző előtte
  kicsinyít.

## Következő fejlesztések

A terv: [docs/FEJLESZTESI-TERV.md](docs/FEJLESZTESI-TERV.md) (PR #11, a `develop` ágban).

1. **Több kezelés egy foglalásban:** `booking_items` tábla, összeadott időtartam és ár, a naptár
   a teljes időtartammal számol.
2. **Admin által rögzített foglalás:** `created_by` oszlop, email és telefon nem kötelező, nincs
   email, csak admin törölheti.

A javasolt sorrend: előbb a több kezelés, utána az admin foglalás. **A nyitott kérdésekre Roland
még nem válaszolt** (szabályok az adminnak, törlés vagy lemondás, szünet a kezelések között,
kedvezmény, korlátok), ezért a kódolás előtt kérdezd meg őt.

További ötletek, amik még nem készültek el:
- A README *Testreszabás* része még „minta szöveg”-ként említi az adatkezelési tájékoztatót, és a
  *Élesítés Netlifyn* rész a `main` ágat nevezi élesnek. Ezt a `release` ágas működéshez kell
  igazítani.
- Admin foglalás esetén a tájékoztató 2.1. pontját ki kell egészíteni (Roland szövege).
