# Juca Kozmetika – weboldal és online időpontfoglalás

Next.js (App Router) weboldal Neon Postgres adatbázissal, Auth.js admin bejelentkezéssel és SMTP-s email küldéssel (Nodemailer).

## Funkciók

- **Weboldal:** főoldal, kezelések leírással, árlista, kapcsolat, adatkezelési tájékoztató.
  Minden kezelésnek saját oldala van (`/kezelesek/<azonosító>`) a borítóképpel és a galériával.
- **Kezelésképek:** kezelésenként egy borítókép és tetszőleges számú galériakép, sorrenddel és
  alt szöveggel, az adminban a kezelést lenyitva kezelhetők. A borító a kezeléslistán, a főoldalon
  és az árlistán jelenik meg. Feltöltéskor a szerver WebP-be alakítja és kicsinyíti a képet (nagy:
  max. 1600 px, kicsi: 640 px); egy fájl legfeljebb 4 MB (a böngésző a nagyobb fotókat előtte
  lekicsinyíti). Az új képek a saját **képtárhelyre** kerülnek FTP-n (Rackhost,
  `kepek.jucakozmetika.hu`), és a böngésző közvetlenül onnan tölti le őket, így a letöltés nem
  terheli a Netlify forgalmát. Ha nincs beállítva képtárhely (`IMAGE_FTP_HOST`), a képek a
  **Netlify Blobs** tárba, helyben a `.data/blobs/` mappába kerülnek, és a `/kepek/<kulcs>` útvonal
  adja ki őket. Az adatbázis `treatment_images` táblája tárolja a sorrendet, a borítót, az alt
  szöveget és azt, hogy melyik tárban van a kép (`storage`); a korábbi képek a Netlify Blobsban maradnak.
- **Időpontfoglalás** (`/idopontfoglalas`): egy vagy több (legfeljebb 5) kezelés kiválasztása,
  heti nézet, a nap időpontjai *szabad / foglalt / nem foglalható* jelöléssel. Több kezelésnél a
  foglalás hossza a kezelések idejének összege, az ár az árak összege; a kezelések az adminban
  beállított sorrendben követik egymást. Kötelező adatok: név, email, telefonszám.
- **Megerősítés emailben:** foglaláskor a vendég egyedi linket kap. A foglalás a linken a
  „Foglalás megerősítése” gombbal válik véglegessé. Ha nem erősíti meg időben (alapból 60 perc),
  az időpont felszabadul.
- **Lemondás:** ugyanazon a linken, ha a kezelésig még legalább **X nap** van hátra. X az admin
  felületen állítható (*Beállítások > Lemondási határidő*). Utána csak telefonon lehet lemondani.
- **Dupla foglalás kizárva:** az adatbázis `exclude` megszorítása nem enged átfedő aktív foglalást,
  egyidejű kattintásnál sem.
- **Admin felület** (`/admin`, email + jelszó, Auth.js): foglalások listája (közelgő, mai, korábbi, lemondott, keresés),
  részletes adatlap, lemondás értesítő emaillel; kezelések és árak szerkesztése; foglalási
  szabályok, nyitvatartás, zárva tartó napok.
- **Admin által rögzített foglalás** (`/admin/foglalasok/uj`): telefonos vagy személyes
  bejelentkezés rögzítése. Azonnal megerősített, nincs vendég link és nem megy ki email; az email
  és a telefonszám nem kötelező. Az előre jelzés és a foglalási horizont nem vonatkozik rá, a
  nyitvatartás, a lépésköz és a zárva tartó nap a „Mégis rögzítem” jelöléssel felülbírálható; az
  ütközés tiltott. Csak az admin tudja lemondani vagy véglegesen törölni.
- **Kapcsolat űrlap:** SMTP-n keresztül emailt küld a kozmetikusnak, a válasz közvetlenül a
  feladónak megy.
- **Értesítések:** a kozmetikus emailt kap minden megerősített és lemondott foglalásról.

## Beüzemelés

### 1. Neon adatbázis

1. Hozz létre egy projektet a [neon.tech](https://neon.tech) oldalon (régió: AWS Europe Central / Frankfurt).
2. *Connect*: másold ki a **pooled** connection stringet, ez lesz a `DATABASE_URL`.
3. Másold le a `.env.example` fájlt `.env.local` néven, és írd bele a `DATABASE_URL`-t és egy
   `AUTH_SECRET`-et (`npx auth secret` generál egyet).
4. Hozd létre a táblákat és a minta adatokat:
   ```bash
   npm install
   npm run db:seed        # migráció + minta kezelések és nyitvatartás (csak üres adatbázisra)
   ```
   Későbbi séma változásoknál elég az `npm run db:migrate`.
5. Hozd létre az admin felhasználót:
   ```bash
   npm run admin:create -- juca@example.hu "LegalabbTizKarakter" "Juca"
   ```
   Ugyanezzel a paranccsal lehet később jelszót cserélni.

### 2. Email küldés (SMTP)

Bármilyen SMTP szolgáltató használható, csak a `.env.local` (élesben a Netlify környezeti
változói) beállításai változnak: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`.

| Szolgáltató | SMTP_HOST | SMTP_PORT | Megjegyzés |
| --- | --- | --- | --- |
| Rackhost tárhely email | a Rackhost által megadott levelezőszerver | 465 vagy 587 | felhasználó = a teljes email cím |
| Brevo | `smtp-relay.brevo.com` | 587 | SMTP kulcs a Brevo *SMTP & API* oldalán |
| Mailjet | `in-v3.mailjet.com` | 587 | felhasználó = API key, jelszó = secret key |

A pontos adatokat mindig a szolgáltató felületén ellenőrizd. Az `EMAIL_FROM` címe legyen a
szolgáltatónál engedélyezett (hitelesített) cím, és a domainhez állítsd be az általuk kért SPF és
DKIM DNS rekordokat, különben a levelek a spam mappába kerülhetnek.

### 3. Helyi futtatás

```bash
npm run dev
```

Ha nincs `SMTP_HOST`, a levelek (a linkekkel együtt) a szerver konzoljára íródnak ki.
Helyi fejlesztéshez Neon helyett bármilyen Postgres 14+ is jó (`DATABASE_URL`).

### 4. Élesítés Netlifyn

Az éles oldal a Netlifyn fut. Minden deploynál a Netlify lefuttatja az adatbázis migrációt
(`npm run db:migrate`), majd lefordítja az oldalt. Netlify deploy csak a `release` és a `main`
ágnak van; a `develop` ág és a pull requestek nem kapnak deployt (költségtakarékosság), ezeket
helyben kell kipróbálni.

| GitHub ág | Netlify | Neon adatbázis |
| --- | --- | --- |
| `release` | éles oldal (https://jucakozmetika.hu) | `production` |
| `main` | kiadott verziók tesztváltozata (branch deploy) | `develop` |
| `develop`, pull requestek | nincs deploy (helyben: `npm run dev`) | `develop` |

Élesbe csak a `main` ág `v*` taggel jelölt commitja kerül: a tag feltöltésekor egy GitHub Action
a `release` ágat erre a commitra állítja, és a Netlify a `release` ágat élesíti. A `main` ágra
pusholás önmagában nem élesít. Beállítás lépésről lépésre, a domainnel együtt:
[docs/TELEPITES-NETLIFY.md](docs/TELEPITES-NETLIFY.md).

## Fejlesztési folyamat

| Ág | Szerepe |
| --- | --- |
| `feature/<ág-neve>` | Új funkció fejlesztése. A `develop` ágból indul, PR-ral megy vissza oda. |
| `bugfix/<ág-neve>` | Javítás egy már a `develop` ágon lévő funkcióban. A `develop` ágból indul, PR-ral megy vissza oda. |
| `develop` | Fejlesztői ág. Minden új munka innen indul, és ide megy vissza PR-ral. Netlifyn nem fut, helyben a Neon `develop` adatbázisával. |
| `main` | Kiadott verziók. Csak a `develop` ág merge-ével változik. |
| `release` | Az éles oldal. Kézzel nem módosítjuk, a verzió tag állítja (GitHub Action). |

1. **Új fejlesztés:** `git checkout develop && git pull`, majd új funkciónál
   `git checkout -b feature/<ág-neve>`, javításnál `git checkout -b bugfix/<ág-neve>`.
2. **PR:** a fejlesztési ágból a **`develop`** ágba, helyi kipróbálás után (deploy preview nincs).
3. **Verzió kiadása:**
   1. A verziószám a `develop` ágon kerül a `package.json`-be (külön commit):
      ```bash
      git checkout develop && git pull
      npm version 1.2.1 --no-git-tag-version
      git commit -am "Verzió: v1.2.1"
      git push origin develop
      ```
   2. PR a `develop` ágból a `main` ágba, merge (merge committal), majd verzió tag a mainen,
      ugyanazzal a számmal, mint a `package.json`-ben:
      ```bash
      git checkout main && git pull
      git tag v1.2.1
      git push origin v1.2.1
      ```
   A tag hatására a `release` ág a tagelt commitra áll, és a Netlify élesít (lásd
   [docs/TELEPITES-NETLIFY.md](docs/TELEPITES-NETLIFY.md), 7. lépés).

## Cookie-k

Az oldal csak a működéséhez szükséges cookie-kat használja (pl. az admin belépés), statisztikai
vagy marketing cookie, követőkód nincs. Ezekhez nem kell hozzájárulás, ezért nincs cookie ablak
(az adatkezelési tájékoztató 4. pontja is ezt írja).

Ha később hozzájárulást igénylő szkript kerülne az oldalra (pl. analitika), előbb cookie ablak
kell. A v1.1.0-ig volt egy kész megoldás (`src/lib/consent.ts`, `src/components/consent/`,
`ConsentGate`), ez a git történetből visszahozható (`git checkout v1.1.0 -- src/lib/consent.ts
src/components/consent`). Ilyenkor az adatkezelési tájékoztatót is módosítani kell.

## Adatmegőrzés

Az adatkezelési tájékoztató szerint a foglalásokat a foglalt időponttól számított 6 hónapig
tároljuk. A törlést a `netlify/functions/adattorles.mts` ütemezett függvény végzi minden nap
03:00 UTC-kor, a `purge_old_bookings()` adatbázis függvénnyel (`db/migrations/004_adatmegorzes.sql`).
A Netlify csak az éles oldalon futtatja, a futásokat a Netlify felületén a *Logs → Functions*
alatt látod. Az emailben érkező kapcsolatfelvételi üzeneteket (6 hónap) a levelezőből kézzel
kell törölni.

## Testreszabás

- Szalon adatai (cím, telefon, email): `src/lib/site.ts`
- Kezelések, árak, képek, nyitvatartás, szabályok: admin felületen
- Adatkezelési tájékoztató: `src/content/adatkezelesi-tajekoztato.md` (végleges szöveg, az
  `/adatvedelem` oldal ebből készül). Csak a jóváhagyott szöveg kerülhet bele; ha a szalon adatai
  vagy az adatkezelés változik (pl. új cookie, új szolgáltató), a tájékoztatót is frissíteni kell.

## Felépítés

| Hely | Tartalom |
| --- | --- |
| `db/migrations/` | Adatbázis séma és a `create_booking` függvény |
| `db/seed.sql` | Minta kezelések és nyitvatartás |
| `scripts/` | Migráció, admin létrehozó parancs, képtárhely ellenőrzése (`kepek-ellenorzes.mjs` és a hozzá tartozó `.htaccess`) |
| `netlify.toml`, `docs/` | Netlify beállítás, telepítési leírás, fejlesztési terv |
| `netlify/functions/` | Ütemezett függvény: a régi foglalások napi törlése |
| `.github/workflows/` | Élesítés tagre (a `release` ág állítása) |
| `src/content/` | Az adatkezelési tájékoztató szövege (Markdown) |
| `src/app/(site)/` | Nyilvános oldalak |
| `src/app/admin/`, `src/auth.ts` | Admin felület és Auth.js belépés |
| `src/app/actions/` | Server actionök (foglalás, kapcsolat, admin, képek) |
| `src/app/kepek/` | A Netlify Blobsban tárolt kezelésképek kiszolgálása |
| `src/app/api/idopontok/` | Szabad / foglalt időpontok lekérdezése |
| `src/lib/` | Adatelérés, időzóna kezelés, email sablonok, képtárolás (`images.ts`, `blobs.ts`) |

Minden időpont Europe/Budapest időzónában értendő.

**Sebesség:** a tartalmi oldalak (főoldal, kezelések, árlista, kapcsolat) gyorsítótárból jönnek,
az admin mentéskor azonnal frissíti őket. Ezért a `npm run build` alatt is el kell érni az
adatbázist (a Netlify buildben ez adott, mert előtte a migráció is fut). Oldalváltáskor felül
töltéscsík, lassabb oldalaknál (foglalás, admin) vázlat jelenik meg.
