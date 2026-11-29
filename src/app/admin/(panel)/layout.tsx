import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const nav = [
  { href: "/admin", label: "Foglalások" },
  { href: "/admin/kezelesek", label: "Kezelések és árak" },
  { href: "/admin/beallitasok", label: "Beállítások" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-6">
            <Link href="/admin" className="font-serif text-xl text-rose-dark">{site.name} · Admin</Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-3 py-1.5 hover:bg-blush">{n.label}</Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted">
            <Link href="/" className="hover:text-ink">Weboldal ↗</Link>
            <span className="hidden sm:inline">{user.email}</span>
            <form action={signOut}><button className="btn-ghost">Kilépés</button></form>
          </div>
        </div>
      </header>
      <main className="container-page flex-1 py-8">{children}</main>
    </div>
  );
}
