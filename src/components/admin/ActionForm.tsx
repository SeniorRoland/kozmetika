"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/admin";

/** Űrlap, ami egy server actiont hív, és kiírja az eredményét. */
export default function ActionForm({
  action,
  children,
  submitLabel = "Mentés",
  className = "",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as FormState);
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn-primary !py-2.5" disabled={pending}>{pending ? "Mentés…" : submitLabel}</button>
        {state.status === "ok" && <span className="text-sm text-emerald-700" role="status">{state.message}</span>}
        {state.status === "error" && <span className="text-sm text-red-700" role="alert">{state.message}</span>}
      </div>
    </form>
  );
}
