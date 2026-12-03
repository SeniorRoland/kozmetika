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
2. **Új ág mindig a `develop` ágból** indul, a helyi repóban (`git checkout develop && git pull`,
   majd `git checkout -b <ág-neve>`), és a PR is a **`develop`** ágba megy. Az ág típusa:
   - **Új funkció:** `feature/<ág-neve>` (pl. `feature/admin-foglalas`).
   - **Javítás** egy már a `develop` ágon lévő funkcióban: `bugfix/<ág-neve>`
     (pl. `bugfix/foglalas-idozona`).
3. **A helyi, nem commitolt változtatásokat ne írd felül.** Ha a munkakönyvtár nem tiszta, előbb
   kérdezz.
4. **Hitelesítő adatokat ne kérj a chatben.** A beállítások helye a `.env.local`, a mintája a
   `.env.example`. A `.env.local` fájlt és bármilyen kulcsot soha ne commitolj.
5. **Ágat ne törölj** és ne írd át más ág történetét (force push) kérés nélkül.
6. Ág neve: `feature/` vagy `bugfix/` előtag, utána rövid, magyar, kötőjeles, ékezet nélküli név
   (pl. `feature/adatok-automatikus-torlese`). Commit üzenet: magyar,
   felszólító vagy főnévi összefoglaló az első sorban (pl. „Foglalás csak 18 év felett: kötelező
   nyilatkozat”).
7. **A kommunikáció kizárólag magyar.** Minden üzenet Rolandnak magyarul szól: válasz,
   összefoglaló, kérdés, a munka közbeni rövid tájékoztatás és a gombok felirata is. Akkor is,
   ha egy eszköz, hibaüzenet vagy rendszerüzenet angolul érkezik (Roland kérése, 2026-12-01).

## Technológia

| Rész | Megoldás |
| --- | --- |
| Keretrendszer | **Next.js 16** App Router, React 19, TypeScript, Tailwind CSS 4, Turbopack |
| Adatbázis | **Neon Postgres** (AWS Frankfurt). Neon branch-ek: `production` (éles), `develop` (helyi fejlesztés és a `main` branch deploy). Driver: `postgres` (postgres.js), `prepare: false` a Neon pooler miatt. |
| Admin belépés | **Auth.js v5** (next-auth beta), Credentials, `admin_users` tábla, bcrypt |
| Email | **SMTP**, Nodemailer 10 (a Resend helyett, Roland döntése). A next-auth peer függősége miatt npm `overrides` kell. Levelezés a Rackhostnál. |
| Képek | WebP (sharp, 1600/640 px). Új képek: saját képtárhely FTP-n (Rackhost, `kepek.jucakozmetika.hu`, `basic-ftp`); régiek és `IMAGE_FTP_HOST` nélkül: Netlify Blobs (`kezeles-kepek` store), helyben `.data/blobs/` |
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
src/app/api/idopontok/   szabad időpontok JSON-ben (?kezeles=<uuid>[,<uuid>…]&tol=YYYY-MM-DD&napok=7)
src/app/kepek/           a Netlify Blobsban tárolt képek kiszolgálása (/kepek/<kulcs>)
src/lib/                 db.ts, data.ts, slots.ts (időpontszámítás), bookings.ts, email.ts,
                         validation.ts (zod), site.ts (szalon adatai), env.ts
src/components/          BookingWizard (foglalási űrlap), TreatmentPicker (kezelésválasztó),
                         admin/ (AdminBookingForm: admin foglalás)
src/content/             adatkezelesi-tajekoztato.md (az /adatvedelem oldal szövege)
db/migrations/           001_init, 002_treatment_images, 003_adult_confirmation, 004_adatmegorzes,
                         005_booking_items, 006_admin_bookings, 007_kep_tarolo
netlify/functions/       adattorles.mts (napi ütemezett törlés)
.github/workflows/       eles-tagre.yml (élesítés tagre)
docs/                    TELEPITES-NETLIFY.md, FEJLESZTESI-TERV.md
```

## Helyi futtatás

A helyi gépen (Windows, PowerShell vagy Git Bash) az alábbi sorrendben. Node.js 22 vagy újabb kell
(a Netlify a 22-est használja).

### 1. Ág és függőségek

```bash
cd C:\work\projects\juca-kozmetika
git status                         # a munkakönyvtár legyen tiszta (különben előbb kérdezz)
git checkout develop && git pull
git checkout -b feature/<ág-neve>  # javításnál: bugfix/<ág-neve>
npm install                        # a package-lock.json változásakor is futtasd (vagy: npm ci)
```

### 2. Környezeti változók (`.env.local`)

Ha még nincs `.env.local`, másold le a mintát (`cp .env.example .env.local`), és töltsd ki. A
fájlt Roland tölti ki, a tartalmát ne kérd el a chatben, és soha ne commitold.

| Változó | Helyben |
| --- | --- |
| `DATABASE_URL` | A Neon **`develop`** branch *pooled* connection stringje. Soha ne a `production`. |
| `AUTH_SECRET` | Bármilyen hosszú véletlen szöveg (`npx auth secret`). |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` (az emailekben lévő linkekhez). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Üresen hagyott `SMTP_HOST` esetén a levelek a szerver konzoljára íródnak ki, a linkekkel együtt. Ha ki van töltve, valódi levelek mennek ki: teszteléskor csak saját címre foglalj. |
| `SALON_EMAIL` | A szalon értesítései ide mennek (az admin beállítás felülírja). |

A `.env.local` fájlt a Next.js és az `npm run db:*` / `admin:create` szkriptek is beolvassák.

### 3. Adatbázis

```bash
npm run db:migrate     # a még le nem futott db/migrations fájlok, ABC sorrendben
```

- Üres adatbázisnál az `npm run db:seed` a migráció után minta kezeléseket és nyitvatartást is
  betölt (nem üres adatbázison a seed kimarad).
- A Neon `develop` adatbázisát a helyi fejlesztés és a `main` ág Netlify branch deployja használja.
  Új migrációt csak akkor futtass rajta, ha a hozzá tartozó kód a `develop` felé tart, és a
  migráció visszafelé kompatibilis. Bizonytalan esetben előbb kérdezd meg Rolandot.
- Admin felhasználó létrehozása vagy jelszócsere:
  `npm run admin:create -- <email> "<jelszó, min. 10 karakter>" "<név>"`

### 4. Fejlesztői szerver

```bash
npm run dev            # http://localhost:3000, admin: http://localhost:3000/admin
```

- A képek helyben `IMAGE_FTP_HOST` nélkül a `.data/blobs/` mappába kerülnek (nincs a gitben),
  beállított képtárhellyel az FTP `develop` mappájába (`IMAGE_FTP_DIR=develop`).
- A `next dev` az `AGENTS.md` elejére visszaírja a Next.js blokkot; ezt commitold a munkával
  együtt (lásd ott).
- Kipróbálandó: a módosított oldalak a böngészőben, foglalásnál a teljes út (kezelés, időpont,
  adatok, megerősítő link a konzolon vagy az emailben, lemondás), és az admin adatlap.

### 5. Ellenőrzés PR előtt

```bash
npx tsc --noEmit       # típusellenőrzés (új útvonalaknál előtte: npx next typegen)
npm run lint
npm run build          # adatbázis kell hozzá, mert a tartalmi oldalak build közben renderelődnek (ISR)
```

Ha mindhárom hibátlan, commit a feature vagy bugfix ágon, majd Roland jóváhagyásával push és PR
a `develop` ágba.

## Git munkafolyamat és kiadás

| Ág | Szerepe |
| --- | --- |
| `develop` | Fejlesztői ág, minden munka innen indul és ide tér vissza PR-ral. Nincs Netlify deployja. |
| `main` | Kiadott verziók. Csak a `develop` merge-ével változik. Netlify branch deploy (`main--jucakozmetika.netlify.app`) a Neon `develop` adatbázisával. |
| `release` | Az éles oldal (Netlify Production branch). Kézzel nem módosítjuk, a verzió tag állítja. |

1. **Fejlesztés:** `feature/<ág-neve>` (új funkció) vagy `bugfix/<ág-neve>` (javítás) ág a
   `develop`-ból, commit, Roland jóváhagyásával push és PR a `develop`-ba.
   **Netlify deploy preview nincs** (a `develop` ág és a PR-ok sem kapnak deployt, Roland
   döntése a költségek miatt, 2026-12-01). A változást helyben kell kipróbálni (`npm run dev`),
   PR után nem kell Netlify ellenőrzésre várni. Netlify build csak a `main` ágon (branch deploy)
   és a `release` ágon (éles) fut.
2. **Kiadás** (csak ha Roland kéri):
   - **Verziószám a `develop` ágon:** a kiadandó verziót előbb a `package.json` (és a
     `package-lock.json`) `version` mezőjébe kell írni, a `develop` ágon, egy külön commitban
     (Roland kérése, 2026-12-03):
     ```bash
     git checkout develop && git pull
     npm version 1.2.1 --no-git-tag-version   # csak a két fájlt írja át, taget nem készít
     git commit -am "Verzió: v1.2.1"
     git push origin develop
     ```
     A verzió szabálya: új funkció vagy migráció: minor (1.2.0 → 1.3.0), csak javítás vagy
     dokumentáció: patch (1.2.0 → 1.2.1). A tag neve ugyanez `v` előtaggal.
   - Utána PR a `develop` ágból a `main` ágba, majd merge (merge committal).
   - Verzió tag a `main` ágon, és a tag feltöltése (Roland jóváhagyásával; a tag pusholását
     eddig Roland futtatta saját maga):
     ```bash
     git checkout main && git pull
     git tag v1.2.1          # egyezzen a package.json verziójával
     git push origin v1.2.1
     ```
   - A tag elindítja az *Élesítés tagre* GitHub Actiont: ellenőrzi, hogy a tag a `main` ágon van,
     és a `release` ágat a tagelt commitra állítja. Ettől a Netlify élesít.
   - Az éles build parancsa `npm run db:migrate && npm run build`, így az új migrációk
     automatikusan lefutnak a `production` adatbázison. Migráció mindig visszafelé kompatibilis
     legyen, és egyszer fusson le hibátlanul.
3. **Visszaállás:** új tag egy korábbi `main` commitra, és a `release` arra áll vissza.

**Kiadások:**
- v1.0.0 (2026-11-29).
- v1.0.1 (2026-11-29, `main` aca0cf2): cookie hozzájárulás, 18+ nyilatkozat, végleges
  adatkezelési tájékoztató, automatikus adattörlés.
- **v1.1.0** (2026-11-30, `main` 0b5f039, PR #18): több kezelés egy foglalásban (#13), admin által
  rögzített foglalás (#15), tájékoztató 2.1. pont (#16), dokumentáció (#11, #12, #14, #17).
  Migrációk: `005_booking_items`, `006_admin_bookings`.
- **v1.1.1** (2026-12-01, `main` a6ce71a, PR #21): cookie ablak elhagyása, mert csak szükséges
  cookie-k vannak (#20); CLAUDE.md frissítése (#19). Nincs új migráció.
- **v1.2.0** (2026-12-01, `main` c2404a7, PR #25): kezelésképek saját képtárhelyről (Rackhost,
  FTP) (#23); nincs develop deploy és deploy preview (#24); CLAUDE.md v1.1.1 és magyar
  kommunikáció (#22, #23). Migráció: `007_kep_tarolo`. A `package.json` verziója ennél még
  `0.1.0` volt, utólag lett `1.2.0`.

A kiadási PR-t (`develop` → `main`) **merge committal** (nem squash) kell bevinni, hogy a két ág
ne váljon szét. A v1.0.1 még squash merge-gel ment be.

## Fontos működési részletek

- **Több kezelés:** egy foglalásba 1–5 kezelés kerülhet (`MAX_TREATMENTS`), tételei a
  `booking_items` táblában vannak a foglaláskori névvel, idővel és árral. A `bookings`
  `treatment_name` és `price_huf` oszlopa összesítés (összefűzött nevek, árak összege), a
  foglalás hossza a kezelések idejének összege. A sorrend a kezelések admin sorrendje.
- **Foglalás:** a `create_booking(uuid[], …)` SQL függvény ellenőriz minden szabályt (aktív kezelés,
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
- **Admin foglalás:** `/admin/foglalasok/uj`, `createBookingAsAdmin` → `create_booking_admin`.
  `bookings.created_by = 'admin'`, azonnal `confirmed`, nincs token és lejárat, email és telefon
  nem kötelező, és semmilyen email nem megy ki róla (lemondáskor sem). Az előre jelzés és a
  horizont nem vonatkozik rá, a nyitvatartás, a lépésköz és a zárva tartó nap a `force`
  („Mégis rögzítem”) jelöléssel kihagyható; ütközés nem lehet. A közös szabályellenőrzés a
  `check_booking` SQL függvényben van. Az időpont API `&admin=1`-gyel (csak bejelentkezve) a
  lazább szabályokkal számol. Végleges törlés: `deleteBookingAsAdmin`, csak admin foglalásra.
- **Admin védelem:** nincs middleware/proxy; minden admin oldal és akció `requireAdmin()`-t hív.
- **Cookie:** csak szükséges cookie-k vannak, ezért nincs cookie ablak (Roland döntése,
  2026-11-30; a tájékoztató 4. pontja szerint). Hozzájárulást igénylő szkriptet (analitika,
  pixel) csak Roland kérésére tegyél be: előbb a v1.1.0-ban még meglévő consent kódot kell
  visszahozni (`src/lib/consent.ts`, `src/components/consent/`), és a tájékoztatót módosítani.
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
- **Képtárhely:** a `treatment_images.storage` (007 migráció) mondja meg, hol a kép: `netlify`
  (Netlify Blobs, a `/kepek/<kulcs>` útvonal adja) vagy `ftp` (Rackhost, a böngésző közvetlenül az
  `IMAGE_BASE_URL` címről tölti le; a kis kép neve `<uuid>-thumb.webp`). Az új képek FTP-re
  kerülnek, ha az `IMAGE_FTP_HOST` be van állítva (`src/lib/blobs.ts`). Ellenőrzés és `.htaccess`
  feltöltés: `npm run kepek:ellenorzes`. Az adatkezelési tájékoztatóba a Rackhost webtárhelyet
  még fel kell venni (Roland szövege később jön).

## Következő fejlesztések

A terv: [docs/FEJLESZTESI-TERV.md](docs/FEJLESZTESI-TERV.md) (PR #11, a `develop` ágban).

1. **Több kezelés egy foglalásban:** elkészült (PR #13), a terv javaslatai szerinti döntésekkel
   (nincs szünet, admin sorrend, árak összege, legfeljebb 5 kezelés).
2. **Admin által rögzített foglalás:** elkészült (PR #15), Roland döntései
   szerint (lásd a tervben): lazább szabályok „Mégis rögzítem” felülbírálással, lemondás és
   végleges törlés, nincs módosítás, kötelező 18 év jelölés.

További ötletek, amik még nem készültek el (a terv nyitott kérdéseiből, Roland döntésére várnak):
- Szünet (átállási idő) a kezelések között, beállítható percben.
- Kedvezmény vagy csomagár több kezelésnél (most az árak összege).
- Kizáró kezelések (nem foglalhatók együtt), kezelésenként beállítva.
- Részleges lemondás a vendégnek (most csak a teljes foglalás mondható le).
- Admin foglalás módosítása (most törlés és újrarögzítés).
