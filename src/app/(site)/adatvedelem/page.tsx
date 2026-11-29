import type { Metadata } from "next";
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
          űrlapon a nevedet, email címedet, telefonszámodat és az üzenetedet.</p>
        <h2 className="font-serif text-2xl">Mire használjuk?</h2>
        <p>Kizárólag a foglalás kezelésére, a foglalással kapcsolatos értesítésekre és a megkeresésed megválaszolására.
          Az adatokat harmadik félnek nem adjuk át, kivéve a működéshez szükséges szolgáltatókat (tárhely, adatbázis,
          email küldés).</p>
        <h2 className="font-serif text-2xl">Meddig őrizzük?</h2>
        <p>A foglalási adatokat a kezelést követő legfeljebb 2 évig, a kapcsolat üzeneteket a megválaszolásukat követő 1 évig.</p>
        <h2 className="font-serif text-2xl">Jogaid</h2>
        <p>Kérheted az adataid megtekintését, helyesbítését vagy törlését a(z) {site.publicEmail} címen.</p>
      </div>
    </div>
  );
}
