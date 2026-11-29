import type { Metadata } from "next";
import CookieSettingsLink from "@/components/consent/CookieSettingsLink";
import { CONSENT_COOKIE } from "@/lib/consent";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Adatkezelési tájékoztató" };

// FELTÉTELEZÉS: minta szöveg. Élesítés előtt jogi szakemberrel véglegesítendő.
export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-16">
      <p className="eyebrow">Adatvédelem</p>
      <h1 className="h1 mt-2">Adatkezelési tájékoztató</h1>
      <div className="card mt-10 space-y-5 text-sm leading-relaxed">
        <p><strong>Adatkezelő:</strong> {site.name}, {site.address}, {site.publicEmail}</p>
        <h2 className="font-serif text-2xl">Milyen adatokat kezelünk?</h2>
        <p>Időpontfoglaláskor a nevedet, email címedet, telefonszámodat és az esetleges megjegyzésedet, a kapcsolat
          űrlapon a nevedet, email címedet, telefonszámodat és az üzenetedet. Foglaláskor azt is rögzítjük, hogy
          mikor nyilatkoztál arról, hogy elmúltál 18 éves, mert foglalni csak nagykorú vendég tud.</p>
        <h2 className="font-serif text-2xl">Mire használjuk?</h2>
        <p>Kizárólag a foglalás kezelésére, a foglalással kapcsolatos értesítésekre és a megkeresésed megválaszolására.
          Az adatokat harmadik félnek nem adjuk át, kivéve a működéshez szükséges szolgáltatókat (tárhely, adatbázis,
          email küldés).</p>
        <h2 className="font-serif text-2xl">Meddig őrizzük?</h2>
        <p>A foglalási adatokat a kezelést követő legfeljebb 2 évig, a kapcsolat üzeneteket a megválaszolásukat követő 1 évig.</p>
        <h2 id="cookie" className="scroll-mt-24 font-serif text-2xl">Cookie-k (sütik)</h2>
        <p>A cookie egy kis szöveges fájl, amelyet a böngésződ tárol. A szükséges cookie-kat a hozzájárulásod
          nélkül is használjuk, mert nélkülük az oldal nem működne. Minden más cookie-t csak akkor, ha az oldal
          első megnyitásakor megjelenő ablakban hozzájárultál.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted">
              <tr><th className="py-2 pr-4">Kategória</th><th className="py-2 pr-4">Cél</th><th className="py-2">Példa, időtartam</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100 align-top">
              <tr>
                <td className="py-2 pr-4 font-medium">Szükséges</td>
                <td className="py-2 pr-4">A cookie döntésed megjegyzése; az admin felület belépése.</td>
                <td className="py-2"><code>{CONSENT_COOKIE}</code>: 6 hónap; admin belépési cookie: a kilépésig, legfeljebb 12 óra.</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">Statisztika</td>
                <td className="py-2 pr-4">Névtelen látogatottsági adatok az oldal fejlesztéséhez.</td>
                <td className="py-2">Jelenleg nem használunk ilyet. Ha bevezetjük, itt felsoroljuk.</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">Marketing</td>
                <td className="py-2 pr-4">Hirdetések és közösségi média mérőkódjai.</td>
                <td className="py-2">Jelenleg nem használunk ilyet. Ha bevezetjük, itt felsoroljuk.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>A hozzájárulásodat bármikor módosíthatod vagy visszavonhatod:{" "}
          <CookieSettingsLink className="link" />. A döntésedet 6 hónap után újra megkérdezzük.</p>
        <h2 className="font-serif text-2xl">Jogaid</h2>
        <p>Kérheted az adataid megtekintését, helyesbítését vagy törlését a(z) {site.publicEmail} címen.</p>
      </div>
    </div>
  );
}
