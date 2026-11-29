import Link from "next/link";
import { site } from "@/lib/site";

const nav = [
  { href: "/kezelesek", label: "Kezelések" },
  { href: "/arlista", label: "Árlista" },
  { href: "/kapcsolat", label: "Kapcsolat" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-cream/90 backdrop-blur">
      <div className="container-page flex items-center justify-between gap-4 py-4">
        <Link href="/" className="font-serif text-2xl text-rose-dark">{site.name}</Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-4">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hidden rounded-full px-3 py-2 hover:bg-blush sm:inline-block">
              {n.label}
            </Link>
          ))}
          <Link href="/idopontfoglalas" className="btn-primary !px-4 !py-2">Időpontfoglalás</Link>
        </nav>
      </div>
      <nav className="container-page flex gap-1 pb-3 text-sm sm:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="rounded-full bg-white px-3 py-1.5">{n.label}</Link>
        ))}
      </nav>
    </header>
  );
}
