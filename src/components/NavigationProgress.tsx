"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Vékony töltéscsík az oldal tetején, amíg egy belső linkre kattintás után az új oldal betölt.
 * Kattintáskor indul, és magától eltűnik, amikor az URL megváltozik.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = search ? `${pathname}?${search}` : pathname;
  // Annak az oldalnak az URL-je, ahonnan a navigáció indult. Amíg ez az aktuális, töltünk.
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const loading = pendingFrom === current;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // csak #horgony
      if (url.pathname.startsWith("/kepek/") || url.pathname.startsWith("/api/")) return;
      setPendingFrom(location.pathname + location.search);
      clearTimeout(timer);
      timer = setTimeout(() => setPendingFrom(null), 15000); // ha a navigáció valamiért elmarad
    }
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearTimeout(timer);
    };
  }, []);

  return <ProgressBar loading={loading} />;
}

/** A csík maga. A loading.tsx oldalak is ezt mutatják, amíg az oldal tartalma töltődik. */
export function ProgressBar({ loading }: { loading: boolean }) {
  return (
    <div
      aria-hidden
      className={`nav-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] ${loading ? "is-loading" : ""}`}
    >
      <div className="h-full bg-rose-dark shadow-[0_0_8px_var(--color-rose)]" />
    </div>
  );
}
