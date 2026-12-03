# Telepítés Netlifyra

Az oldal a **Netlifyn** fut, az adatbázis a **Neonnál** van, a leveleket **SMTP**-n küldi
(pl. a Rackhost email fiókból), a domain a **Rackhostnál** marad.

**Hogyan működik:** a Netlify figyeli a GitHub repository `main` és `release` ágát. Ezekre
pusholás után lefuttatja az adatbázis migrációt (`npm run db:migrate`), lefordítja az oldalt, és
kiteszi. A `develop` ág és a pull requestek nem kapnak Netlify deployt (költségtakarékosság), a
fejlesztés helyben folyik. Élesbe viszont
csak akkor kerül új verzió, ha a main ágon egy commitra `v` kezdetű taget teszel (pl. `v1.0`):
ekkor egy GitHub Action a `release` ágat erre a commitra állítja, és a Netlify a `release`
ágat élesíti. Lásd a [7. lépést](#7-élesítés-tagre).
Szerver nincs, amit karban kellene tartani, a HTTPS tanúsítványt is a Netlify intézi.

| GitHub ág | Netlify környezet | Neon adatbázis ág | Cím |
| --- | --- | --- | --- |
| `release` (a `v*` tag állítja) | Production | `production` branch | https://jucakozmetika.hu |
| `main` (kiadott verziók) | Branch deploy | `develop` branch | https://main--&lt;oldalnév&gt;.netlify.app |
| `develop` (fejlesztés) | nincs deploy | (helyben: `develop` branch) | http://localhost:3000 |
| pull request | nincs deploy | | |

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
   - Branch to deploy: `main` (a GitHub ág; az első deployhoz jó, a 4. lépésben az éles ág
     `release` lesz)
   - Build command: `npm run db:migrate && npm run build`
   - Publish directory: `.next`
4. **Mielőtt az első buildet elindítanád**, add meg a környezeti változókat (3. lépés).
   Ha már elindult és hibára futott a hiányzó `DATABASE_URL` miatt, az rendben van:
   a változók megadása után indítsd újra (**Deploys > Trigger deploy > Deploy site**).

## 3. Környezeti változók

**Project configuration > Environment variables > Add a variable > Add a single variable.**

A titkos értékeknél pipáld be a **Contains secret values** opciót. A `DATABASE_URL`-nél válaszd a
**Different value for each deploy context** lehetőséget:

| Változó | Production | Branch deploys (`main`) |
| --- | --- | --- |
| `DATABASE_URL` | a Neon `production` ág pooled címe | a Neon `develop` ág pooled címe |
| `AUTH_SECRET` | véletlen szöveg | (lehet ugyanaz vagy másik) |
| `NEXT_PUBLIC_SITE_URL` | `https://jucakozmetika.hu` | (hagyd üresen, a Netlify magától a `main--…` címet adja) |
| `SMTP_HOST` | az email szolgáltató SMTP szervere | ugyanaz |
| `SMTP_PORT` | `587` (vagy `465`) | ugyanaz |
| `SMTP_USER` | pl. `foglalas@jucakozmetika.hu` | ugyanaz |
| `SMTP_PASSWORD` | az email fiók jelszava | ugyanaz |
| `EMAIL_FROM` | `Juca Kozmetika <foglalas@jucakozmetika.hu>` | ugyanaz |
| `SALON_EMAIL` | a kozmetikus email címe | a saját (teszt) címed |
| `IMAGE_FTP_HOST` | a képtárhely FTP szervere (Rackhost: a tárhely adatlapján) | ugyanaz |
| `IMAGE_FTP_USER` | a képtárhely FTP fiókja | ugyanaz |
| `IMAGE_FTP_PASSWORD` | az FTP fiók jelszava | ugyanaz |
| `IMAGE_FTP_DIR` | `/` (a fiók gyökere; üres értéket a Netlify nem enged) | `develop` |
| `IMAGE_BASE_URL` | ahol az FTP fiók gyökere látszik, pl. `https://kepek.jucakozmetika.hu/kepek` | ugyanaz + `/develop` |

- `AUTH_SECRET` generálása: `npx auth secret` vagy `openssl rand -base64 32`.
- Rackhost email esetén az SMTP szerver nevét, portját a Rackhost ügyfélkapuban, az
  email fiók beállításainál találod. Felhasználónév a teljes email cím.
- A változók a buildre és a futó oldalra (Functions) is vonatkozzanak (ez az alapbeállítás).

Változó módosítása után új deploy kell: **Deploys > Trigger deploy > Deploy site**. Élesben ez a
`release` ág aktuális állapotát építi újra.

## 4. Ágak és deploy környezetek

**Project configuration > Build & deploy > Continuous deployment > Branches and deploy contexts > Configure:**

- Production branch: `release` (a GitHub ág, ezt a tag állítja, lásd 7. lépés; az éles oldal a
  Neon `production` ágát használja)
- Branch deploys: **Let me add individual branches** > csak `main`
  (a Neon `develop` adatbázisát használja, mert nem éles kontextus)
- Deploy Previews: **Don't deploy pull requests** (a PR-ok nem kapnak előnézetet; a változást
  helyben, `npm run dev`-vel kell kipróbálni)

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

## 7. Élesítés tagre

A Netlify éles ága a `release`, amit kézzel nem kell (és nem is érdemes) módosítani. Amikor a
main ágon egy commitra `v` kezdetű taget teszel, a `.github/workflows/eles-tagre.yml` GitHub
Action ellenőrzi, hogy a tag a main ágon van, és a `release` ágat erre a commitra állítja. A
Netlify ezt észleli, lefuttatja a migrációt az éles adatbázison, és élesít. A main ágra
pusholás csak a `main--<oldalnév>.netlify.app` címen lévő tesztváltozatot frissíti.

**Egyszeri beállítás** (a régi, main alapú élesítésről átállva):

1. Tedd fel a GitHubra a mostani éles állapotot taggel, így létrejön a `release` ág:
   `git checkout main && git pull && git tag v1.0 && git push origin v1.0`.
   A GitHub **Actions** fülén az *Élesítés tagre* futásnak zöldnek kell lennie.
2. Netlify: **Project configuration > Build & deploy > Continuous deployment > Branches and
   deploy contexts > Configure**: Production branch: `release`; Branch deploys: csak `main`;
   Deploy Previews: *Don't deploy pull requests* (lásd 4. lépés).
3. A környezeti változókat nem kell módosítani: a Production kontextus változói (Neon
   `production`) mostantól a `release` ágra vonatkoznak.

**Élesítés (verzió kiadása):** a fejlesztés a `develop` ágon folyik (lásd README,
*Fejlesztési folyamat*). Kiadáskor előbb írd be a verziószámot a `develop` ágon a
`package.json`-be, utána nyiss PR-t a `develop` ágból a `main` ágba, merge-eld, majd tegyél
verzió taget a main ágra, ugyanazzal a számmal:

```bash
git checkout develop && git pull
npm version 1.2.1 --no-git-tag-version   # package.json és package-lock.json
git commit -am "Verzió: v1.2.1"
git push origin develop
# ... PR develop -> main, merge ...
git checkout main
git pull
git tag v1.2.1
git push origin v1.2.1
```

**Visszaállás:** a Netlify **Deploys** listájában egy korábbi éles deployra **Publish deploy**
(azonnali), vagy tegyél új taget egy korábbi main commitra, és a `release` ág arra áll vissza.
Ha a tag nem a main ágon van, az Action hibát ír, és nem élesít.

## 8. Képtárhely (Rackhost)

A kezelésképeket a böngésző a Rackhost webtárhelyről tölti le (`kepek.jucakozmetika.hu`), így a
letöltés nem a Netlify forgalmát terheli. Egyszeri beállítás:

1. Rackhost > Webtárhelyek > a tárhely > **Domain hozzáadása** > *külső domain használata*:
   `kepek.jucakozmetika.hu`. A Rackhost felveszi a `kepek` A rekordot a tárhely IP címére; a
   `jucakozmetika.hu` és a `www` rekordja nem változhat (azok a Netlifyra mutatnak).
2. A domain táblázatban kapcsold be a **HTTPS**-t (Let's Encrypt).
3. **FTP** fül: külön FTP fiók, csak a képek mappájához.
4. Állítsd be az `IMAGE_*` változókat (3. lépés), helyben a `.env.local` fájlban is, és futtasd:
   `npm run kepek:ellenorzes`. Ez feltölti a `.htaccess` fájlt (hosszú gyorsítótárazás, WebP
   típus, nincs mappalista), és egy próbaképpel ellenőrzi, hogy az `IMAGE_BASE_URL` jó-e. Az éles
   és a `develop` mappára is futtasd le (az `IMAGE_FTP_DIR` és az `IMAGE_BASE_URL` átírásával).

## Hasznos tudnivalók

- **Napló:** Netlify > **Logs > Functions** (az oldal futás közbeni hibái), illetve **Deploys** >
  egy deploy > a build naplója.
- **Visszaállás:** **Deploys** > egy korábbi, sikeres deploy > **Publish deploy**. Ha közben
  adatbázis migráció is futott, ellenőrizd, hogy a régi kód működik-e az új sémával.
- **Kezelésképek:** az új képek a saját képtárhelyre kerülnek FTP-n (lásd 8. lépés), a korábbiak a
  Netlify Blobs tárban maradnak (`kezeles-kepek` nevű store, Netlify felületén: **Project
  configuration > Blobs**). A képek listáját az adatbázis tárolja, így a develop adatbázisban
  (helyben vagy a `main` branch deployon) feltöltött kép az élesen nem jelenik meg; az éles és a
  teszt képeit a saját oldalukon töltsd fel.
- **Ingyenes keret:** egy kis szalon forgalma bőven belefér a Netlify és a Neon ingyenes csomagjába.
- **Levelek:** ha nem érkeznek meg, nézd meg a Functions naplót (`Email küldési hiba`), és
  ellenőrizd az SMTP adatokat. A spam mappába kerülés ellen a domainhez az SPF és DKIM
  rekordok kellenek (Rackhost email esetén ezek általában már be vannak állítva).
