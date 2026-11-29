import type { Metadata } from "next";
import { signIn } from "@/app/actions/admin";
import ActionForm from "@/components/admin/ActionForm";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Admin belépés", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/belepes">) {
  const { hiba } = await searchParams;
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="card w-full max-w-md">
        <p className="eyebrow">{site.name}</p>
        <h1 className="mt-2 font-serif text-3xl">Admin belépés</h1>
        {hiba === "jogosultsag" && <p className="alert-error mt-4">Ehhez a fiókhoz nincs admin jogosultság.</p>}
        <ActionForm action={signIn} submitLabel="Belépés" className="mt-6 space-y-4">
          <label className="field">
            <span>Email cím</span>
            <input name="email" type="email" required autoComplete="username" className="input" />
          </label>
          <label className="field">
            <span>Jelszó</span>
            <input name="password" type="password" required autoComplete="current-password" className="input" />
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
