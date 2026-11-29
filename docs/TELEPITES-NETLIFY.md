# Telepítés Netlifyra

Az oldal a **Netlifyn** fut, az adatbázis a **Neonnál** van, a leveleket **SMTP**-n küldi
(pl. a Rackhost email fiókból), a domain a **Rackhostnál** marad.

**Hogyan működik:** a Netlify figyeli a GitHub repositoryt. Minden pusholás után magától
lefuttatja az adatbázis migrációt (`npm run db:migrate`), lefordítja az oldalt, és élesíti.
Szerver nincs, amit karban kellene tartani, a HTTPS tanúsítványt is a Netlify intézi.

| GitHub ág | Netlify környezet | Neon adatbázis ág | Cím |
| --- | --- | --- | --- |
| `main` | Production | `production` branch | https://jucakozmetika.hu |
| `develop` | Branch deploy | `develop` branch | https://develop--&lt;oldalnév&gt;.netlify.app |
| pull request | Deploy Preview | `develop` branch | https://deploy-preview-N--&lt;oldalnév&gt;.netlify.app |

Így a fejlesztés alatt álló változatok soha nem nyúlnak az éles foglalásokhoz.

A példákban a domain `jucakozmetika.hu`. Cseréld a sajátodra.

---

## 1. Neon: két adatbázis ág

1. [console.neon.tech](https://console.neon.tech) > a projekt > **Branches**.
   A `production` ág az éles adatbázis.
2. **Create branch** > név: `develop`, forrás: `production`. Ez a fejlesztői adatbázis.
3. Mindkét ágnál: **Connect** > kapcsold be a **Connection pooling** opciót, és másold ki a
   connection stringet (a hosztnévben `-pooler` szerepel). Ez lesz a `DATABASE_URL`.

> A pooled (`-pooler`) címet használd, ez bírja a Netlify sok rövid életű kapcsolatát.

## 2. Netlify: oldal létrehozása a GitHub repositoryból

1. Regisztrálj vagy lépj be a [app.netlify.com](https://app.netlify.com) oldalon (GitHub fiókkal a legegyszerűbb).
2. **Add new project > Import an existing project > GitHub**, engedélyezd a hozzáférést, és
   válaszd a `SeniorRoland/kozmetika` repositoryt.
3. A build beállításokat a repository `netlify.toml` fájlja adja, itt nem kell semmit átírni:
   - Branch to deploy: `main` (a GitHub ág)
   - Build command: `npm run db:migrate && npm run build`
   - Publish directory: `.next`
4. **Mielőtt az első buildet elindítanád**, add meg a környezeti változókat (3. lépés).
   Ha már elindult és hibára futott a hiányzó `DATABASE_URL` miatt, az rendben van:
   a változók megadása után indítsd újra (**Deploys > Trigger deploy > Deploy site**).

## 3. Környezeti változók

**Project configuration > Environment variables > Add a variable > Add a single variable.**

A titkos értékeknél pipáld be a **Contains secret values** opciót. A `DATABASE_URL`-nél válaszd a
**Different value for each deploy context** lehetőséget:

| Változó | Production | Deploy Previews és Branch deploys |
| --- | --- | --- |
| `DATABASE_URL` | a Neon `production` ág pooled címe | a Neon `develop` ág pooled címe |
| `AUTH_SECRET` | véletlen szöveg | (lehet ugyanaz vagy másik) |
| `NEXT_PUBLIC_SITE_URL` | `https://jucakozmetika.hu` | (hagyd üresen, a Netlify magától az előnézeti címet adja) |
| `SMTP_HOST` | az email szolgáltató SMTP szervere | ugyanaz |
| `SMTP_PORT` | `587` (vagy `465`) | ugyanaz |
| `SMTP_USER` | pl. `foglalas@jucakozmetika.hu` | ugyanaz |
| `SMTP_PASSWORD` | az email fiók jelszava | ugyanaz |
| `EMAIL_FROM` | `Juca Kozmetika <foglalas@jucakozmetika.hu>` | ugyanaz |
| `SALON_EMAIL` | a kozmetikus email címe | a saját (teszt) címed |

- `AUTH_SECRET` generálása: `npx auth secret` vagy `openssl rand -base64 32`.
- Rackhost email esetén az SMTP szerver nevét, portját a Rackhost ügyfélkapuban, az
  email fiók beállításainál találod. Felhasználónév a teljes email cím.
- A változók a buildre és a futó oldalra (Functions) is vonatkozzanak (ez az alapbeállítás).

Változó módosítása után új deploy kell: **Deploys > Trigger deploy > Deploy site**.

## 4. A `develop` ág automatikus élesítése

**Project configuration > Build & deploy > Continuous deployment > Branches and deploy contexts > Configure:**

- Production branch: `main` (a GitHub ág; az adatbázis ezt a Neon `production` ágával használja)
- Branch deploys: **Let me add individual branches** > `develop`
- Deploy Previews: **Any pull request against your production branch**

## 5. Domain beállítása (Rackhost DNS)

1. Netlify: **Domain management > Add a domain** > `jucakozmetika.hu` > *Verify* > *Add domain*.
   A Netlify a `www` változatot is felveszi.
2. Rackhost ügyfélkapu > a domain > **DNS beállítások**. A web rekordokat írd át (a régi `A` és
   `AAAA` rekordokat a `@` és `www` névre töröld):

| Típus | Név | Érték |
| --- | --- | --- |
| A | `@` (jucakozmetika.hu) | `75.2.60.5` |
| CNAME | `www` | `<oldalnév>.netlify.app` |

   A pontos értékeket a Netlify a domain mellett az *Awaiting External DNS* / *Pending DNS
   verification* gombra kattintva is megmutatja; ha eltérnek, azokat használd.

3. **Az `MX`, `TXT` (SPF, DKIM) és `mail` rekordokhoz ne nyúlj**, ezek kellenek a Rackhost
   email fiók működéséhez és a levelek kézbesítéséhez.
4. A DNS frissülése után (néhány perc vagy pár óra) a Netlify magától kiadja a Let's Encrypt
   tanúsítványt: **Domain management > HTTPS** alatt *Your site has HTTPS enabled* jelenik meg.
5. Állítsd be a `jucakozmetika.hu`-t elsődleges domainnek (*Options > Set as primary domain*),
   így a `www` és a `netlify.app` cím átirányít rá.

## 6. Kezdő adatok és admin felhasználó

A táblákat a migráció a Netlify buildben magától létrehozza. A minta kezeléseket és az admin
fiókot egyszer, a saját gépedről kell feltölteni, a Neon adatbázis címével.

Windows PowerShellben, a projekt mappájában (`npm install` után):

```powershell
$env:DATABASE_URL = "postgresql://...-pooler.../neondb?sslmode=require"   # a Neon production ág címe
npm run db:seed
npm run admin:create -- juca@example.hu "LegalabbTizKarakter" "Juca"
Remove-Item Env:DATABASE_URL
```

A `develop` adatbázisnál ugyanez a `develop` ág címével (ott a saját címeddel is létrehozhatsz admint).
Az `admin:create` paranccsal később jelszót is lehet cserélni.

Ezután nyisd meg a `https://jucakozmetika.hu/admin` oldalt, és lépj be.

## Hasznos tudnivalók

- **Napló:** Netlify > **Logs > Functions** (az oldal futás közbeni hibái), illetve **Deploys** >
  egy deploy > a build naplója.
- **Visszaállás:** **Deploys** > egy korábbi, sikeres deploy > **Publish deploy**. Ha közben
  adatbázis migráció is futott, ellenőrizd, hogy a régi kód működik-e az új sémával.
- **Kezelésképek:** a Netlify Blobs tárban vannak (`kezeles-kepek` nevű store), külön beállítás
  nem kell hozzá. A Netlify felületén: **Project configuration > Blobs** (vagy *Storage*). A
  deploy previewk (develop ág) ugyanazt a tárat használják, de a képek listáját az adatbázis
  tárolja, így a develop adatbázisban feltöltött kép az élesen nem jelenik meg. Az éles és a
  develop képeit ezért érdemes külön, a saját oldalukon feltölteni.
- **Ingyenes keret:** egy kis szalon forgalma bőven belefér a Netlify és a Neon ingyenes csomagjába.
- **Levelek:** ha nem érkeznek meg, nézd meg a Functions naplót (`Email küldési hiba`), és
  ellenőrizd az SMTP adatokat. A spam mappába kerülés ellen a domainhez az SPF és DKIM
  rekordok kellenek (Rackhost email esetén ezek általában már be vannak állítva).
