# Fejlesztési terv: admin foglalás és több kezelés egy foglalásban

*Állapot: mindkét fejlesztés elkészült (2.: PR #13; 1.: PR #15), és az adatkezelési tájékoztató 2.1. pontja is kiegészült (6. lépés, Roland által jóváhagyott szöveg). Készült: 2026. november 29., a `develop` ág (v1.0.1) alapján.*

Két lehetséges fejlesztés:

1. **Admin által rögzített foglalás:** az admin felületen is lehessen foglalást felvenni, például telefonos bejelentkezésnél.
2. **Több kezelés egy foglalásban:** egy időpontra több kezelést is lehessen választani, és a foglalás hossza a kezelések idejének összege legyen.

A két fejlesztés egymástól függetlenül is elkészíthető, de érdemes egymás után megcsinálni, mert ugyanazokat a részeket érintik: a foglalási táblát, a `create_booking` adatbázis függvényt, az időpontszámítást és az admin felületet.

---

## 1. Admin által rögzített foglalás

### Kívánt működés

- Az admin felületen egy új **„Új foglalás”** gomb és oldal lesz (`/admin/foglalasok/uj`). Itt az admin kiválasztja a kezelést, a napot és az időpontot, és megadja a vendég nevét. Az email cím, a telefonszám és a megjegyzés **nem kötelező**.
- Az admin által rögzített foglalás azonnal **megerősített** állapotú lesz. Nincs megerősítő link, és nem jár le.
- **Nem megy ki email,** sem a vendégnek, sem a szalon értesítési címére, akkor sem, ha az admin megadott email címet.
- A foglalási listában és az adatlapon egy jelzés mutatja, hogy a foglalást az admin rögzítette (például „Admin rögzítette” címke).
- Az ilyen foglalást **csak az admin tudja törölni**, szintén email nélkül. A vendég nem kap foglalási linket, így ő nem is tudja lemondani.
- Az időpont ugyanúgy foglaltnak számít a nyilvános naptárban, mint az online foglalás, és az ütközésvizsgálat is ugyanaz.

### Adatbázis változások (új migráció)

| Változás | Miért |
| --- | --- |
| `bookings.created_by text not null default 'customer'`, értéke `'customer'` vagy `'admin'` | Ebből látszik, ki rögzítette a foglalást. A meglévő foglalások `'customer'` értéket kapnak. |
| Az `email` és a `phone` oszlop lehet üres, ha `created_by = 'admin'`. Online foglalásnál továbbra is kötelező mindkettő. | Az admin foglalásnál nem kötelező. |
| A `token_hash` oszlop lehet üres, ha `created_by = 'admin'` | Admin foglaláshoz nincs vendég link. |
| Új adatbázis függvény: `create_booking_admin(...)` | Ugyanazokat a szabályokat ellenőrzi, mint a `create_booking`: kezelés, nyitvatartás, zárva tartó nap és ütközés. A rugalmasabb szabályokat lásd a nyitott kérdéseknél. |

Az ütközés kizárása (`bookings_no_overlap`) változatlanul működik, mert az admin foglalás is `confirmed` állapotú.

### Érintett részek

- **Admin felület:**
  - Új oldal és új szerver akció (`createBookingAsAdmin`).
  - Az időpontválasztó az online foglalás naptárát használja újra (`/api/idopontok`), de csak bejelentkezett admin számára, és lazább szabályokkal.
- **Foglalási lista és adatlap** (`/admin`, `/admin/foglalasok/[id]`):
  - Megjelenik az „Admin rögzítette” címke.
  - A hiányzó email vagy telefonszám helyén „nincs megadva” felirat áll.
  - A keresés így is működik, név alapján.
- **Lemondás** (`cancelBookingAsAdmin`):
  - Admin foglalásnál nem jelenik meg az „értesítsük a vendéget” jelölőnégyzet.
  - A szerver akkor sem küld levelet, ha a kérésben benne van ez a jelölés.
- **Emailek:** nincs új levél. Admin foglalásnál egyik meglévő levél sem megy ki.
- **18 év feletti nyilatkozat:** admin foglalásnál nincs jelölőnégyzet (`adult_confirmed_at` üres marad), erről az admin a helyszínen gondoskodik. Lásd a nyitott kérdéseket.
- **Automatikus törlés:** a 6 hónapos törlés ezekre a foglalásokra is vonatkozik, ehhez nem kell változtatni.
- **Adatkezelési tájékoztató:** a 2.1. pont most csak az online foglalást írja le. A telefonon vagy személyesen kért, admin által rögzített foglalásokról egy mondattal érdemes kiegészíteni, mert ezekben is kezelünk nevet, és esetleg telefonszámot is.

### Roland döntései (2026. november 30.)

1. **Szabályok:** az előre jelzés és a foglalási horizont nem vonatkozik az adminra (múltbeli
   időpont nem lehet). A nyitvatartás, a lépésköz és a zárva tartó nap igen, de a „Mégis rögzítem”
   jelöléssel felülbírálható.
2. **Ütközés:** tilos, ez szigorú marad.
3. **Törlés:** lemondás, mint eddig, és mellette külön „Végleges törlés” gomb.
4. **Módosítás:** nem kell, törlés és újrarögzítés.
5. **18 év:** az admin űrlapon kötelező „a vendég elmúlt 18 éves” jelölőnégyzet
   (`adult_confirmed_at` kitöltődik).
6. **Online foglalás:** továbbra is a vendég (a linkjével) és az admin mondhatja le.

### Nyitott kérdések Rolandnak (lezárva, a döntéseket lásd fent)

1. **Szabályok az adminnak:** az admin is csak a nyilvános szabályok szerint foglalhasson, vagy ezek közül lehessen eltérni?
   - A szabályok: legalább X órával előre, legfeljebb Y nappal előre, csak nyitvatartási időben, csak a lépésköz szerinti időpontokra (például :00, :30).
   - Javaslat: az előre jelzés és a foglalási horizont az adminra ne vonatkozzon. A nyitvatartás és a lépésköz maradjon, de egy „mégis rögzítem” jelöléssel az admin felülbírálhassa.
2. **Ütközés:** az admin rögzíthessen-e foglalást olyan időpontra, ami már foglalt? Javaslat: ne lehessen, ez maradjon szigorú.
3. **Törlés vagy lemondás:** a „törlés” lemondott állapotot jelentsen (a listában a „Lemondott” fülön látszik), vagy végleges törlést az adatbázisból? Javaslat: legyen lemondás, mint most, és mellette egy külön „Végleges törlés” gomb.
4. **Módosítás:** kell-e az admin foglalást utólag szerkeszteni (időpont, kezelés, név), vagy elég a törlés és az újrarögzítés?
5. **18 év:** kell-e az admin felületen is egy „a vendég elmúlt 18 éves” jelölőnégyzet?
6. **Online foglalás az admin oldaláról:** ha egy vendég online foglalt, azt továbbra is csak a vendég (a linkjével) és az admin mondhatja le, ugye?

---

## 2. Több kezelés egy foglalásban

### Kívánt működés

- A foglalásnál a vendég **több kezelést** is kiválaszthat, kategóriák szerint csoportosított jelölőnégyzetekkel.
- A kiválasztás alatt megjelenik az **összesített időtartam és ár**, például: „2 kezelés · 105 perc · 18 500 Ft”.
- A naptár az összesített időtartammal számol:
  - Csak azok az időpontok szabadok, ahol a teljes időtartam belefér a zárásig és a következő foglalás elé.
  - A lefoglalt idősáv a teljes időtartam végéig foglalt.
  - **Példa:** a lépésköz 15 perc, és valaki 7:45-re két kezelést foglal, összesen 90 percben. Ekkor a foglalás 9:15-ig tart, így a 8:00 és 9:00 közötti időpontok is foglaltnak látszanak, a 9:15-ös már szabad. Egy korábbi, például 7:30-as kezdés is csak akkor szabad, ha az új foglalás 7:45 előtt véget ér. Ehhez a meglévő ütközésszámítás (`src/lib/slots.ts`) már jó, mert a foglalás végét (`end_at`) nézi. Csak a foglaláskor kell az összesített időtartamot használni.
- A kezelés oldalán az „Időpontot foglalok” gomb továbbra is az adott kezeléssel nyitja meg a foglalást, és a vendég hozzáadhat további kezeléseket.

### Adatbázis változások (új migráció)

- Új tábla: **`booking_items`**. Ebben vannak egy foglalás kezelései, a foglalás pillanatában érvényes adatokkal:

  ```
  booking_items (
    id, booking_id → bookings (on delete cascade),
    treatment_id → treatments (on delete set null),
    treatment_name, duration_min, price_huf, sort_order
  )
  ```

- A `bookings` tábla `treatment_name` és `price_huf` oszlopa megmarad **összesítésként**: a nevek összefűzve („Arctisztítás + Szemöldökfestés”), az ár pedig a kezelések árának összege. Így a lista, a keresés és a meglévő emailek kevés változtatással működnek. A `treatment_id` csak egy kezelésnél töltődik ki.
- A meglévő foglalásokat a migráció átmásolja a `booking_items` táblába, foglalásonként egy sorral.
- A `create_booking` függvény egy kezelés helyett kezeléslistát kap (`uuid[]`):
  - Ellenőrzi, hogy mind aktív-e.
  - Összeadja az időtartamot és az árat.
  - Ugyanazokkal a szabályokkal ellenőrzi az időpontot, mint eddig.
  - Egy tranzakcióban menti a foglalást és a tételeit.
- A 6 hónapos automatikus törlés a tételeket is törli (`on delete cascade`).

### Érintett részek

- **Foglalási űrlap** (`BookingWizard`):
  - A kezelésválasztó lenyíló lista jelölőnégyzetes listára cserélődik.
  - Megjelenik az összesítő sor.
  - A naptár a kiválasztás minden változásakor újratölt.
  - Az összefoglaló a foglalás előtt felsorolja a kezeléseket.
- **Időpont API** (`/api/idopontok`):
  - A `kezeles` paraméter több azonosítót is fogadhat (`?kezeles=a,b`).
  - Az API összeadja az időtartamokat, és az így kapott hosszal hívja a `getAvailability` függvényt.
  - A régi, egy kezeléses hívás is működik tovább.
- **Ellenőrzés** (`bookingSchema`): `treatmentIds` tömb, legalább 1 és legfeljebb például 5 kezeléssel, ismétlődés nélkül.
- **Emailek** (visszaigazolás, megerősítés, lemondás, szalon értesítés): a kezelések felsorolása, az összes időtartam és a végösszeg.
- **Vendég foglalási oldala** (`/foglalas/[token]`) **és az admin adatlap:** a kezelések listája tételenként, időtartammal és árral, és a végösszeg.
- **Admin foglalási lista:** a kezelés oszlopban az összefűzött nevek.
- **Admin foglalás (1. fejlesztés):** ugyanaz a többes kezelésválasztó kerül bele.

### Megvalósítás

A `005_booking_items.sql` migráció és a hozzá tartozó kód a nyitott kérdéseknél leírt javaslatok
szerint készült el: nincs szünet a kezelések között, a sorrend a kezelések admin felületen
beállított sorrendje, a végösszeg az árak összege, egy foglalásba legfeljebb 5 kezelés kerülhet,
nincsenek kizáró kezelések, és a vendég csak a teljes foglalást tudja lemondani. Ha valamelyik
döntés másképp alakul, ezeket kell módosítani.

### Nyitott kérdések Rolandnak

1. **Szünet a kezelések között:** kell-e szünet (átállási idő) két kezelés között vagy a foglalás végén, például 5–10 perc? Javaslat: egyelőre ne legyen, de a beállításokba bekerülhet egy „szünet a kezelések között (perc)” mező.
2. **Sorrend:** számít-e a kezelések sorrendje? Ha igen, a vendég állítsa be, vagy a kezelések megadott sorrendje döntsön? Javaslat: a kezelések admin felületen beállított sorrendje szerint jelenjenek meg.
3. **Kedvezmény:** több kezelésnél van-e kedvezmény vagy csomagár, vagy mindig az árak összege a végösszeg? Javaslat: egyelőre az összeg.
4. **Korlát:** legfeljebb hány kezelést vagy mennyi összidőt lehessen egy foglalásba tenni? Javaslat: legfeljebb 5 kezelés. Az összidőt a nyitvatartás úgyis korlátozza.
5. **Kizáró kezelések:** vannak-e olyan kezelések, amelyeket nem lehet együtt foglalni? Ha igen, ezt az admin felületen kezelésenként kellene beállítani, ami külön munka.
6. **Részleges lemondás:** elég, ha a vendég csak a teljes foglalást tudja lemondani? Javaslat: igen, egy kezelés törlése csak adminból menjen.

---

## Javasolt sorrend

Minden lépés külön ágon, a `develop` ágból készül, és külön PR-ral kerül vissza a `develop` ágba.

| # | Lépés | Tartalom | Becsült méret |
| --- | --- | --- | --- |
| 1 | Több kezelés: adatbázis | `booking_items` tábla, meglévő foglalások átmásolása, új `create_booking` | kicsi–közepes |
| 2 | Több kezelés: vendég oldal | Foglalási űrlap, időpont API, ellenőrzés, emailek, foglalási oldal | közepes |
| 3 | Több kezelés: admin | Adatlap és lista a tételekkel | kicsi |
| 4 | Admin foglalás: adatbázis | `created_by`, nem kötelező email, telefonszám és token, `create_booking_admin` | kicsi |
| 5 | Admin foglalás: felület | „Új foglalás” oldal, címke, email nélküli lemondás | közepes |
| 6 | Tájékoztató kiegészítése | 2.1. pont: admin által rögzített foglalás (Roland szövege) | kicsi |

**Miért ebben a sorrendben?** Ha a több kezelés készül el előbb, az admin foglalási űrlap már eleve több kezeléssel épülhet, és nem kell kétszer átírni. Ha az admin foglalás sürgősebb, például a telefonos bejelentkezések miatt, a 4–5. lépés előre is hozható. Ilyenkor a 2. fejlesztés során az admin űrlapot is bővíteni kell.

A lépések után a szokásos módon jöhet a kiadás: a `develop` ág merge-e a `main` ágba, majd `v1.1.0` tag. Az új migrációk az éles buildben automatikusan lefutnak a production adatbázison.
