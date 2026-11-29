"use client";

import { useActionState } from "react";
import Link from "next/link";
import { sendContactMessage, type ContactState } from "@/app/actions/contact";

const initial: ContactState = { status: "idle" };

export default function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, initial);

  if (state.status === "ok") {
    return <p className="alert-ok" role="status">{state.message}</p>;
  }

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="field sm:col-span-2">
        <span>Név *</span>
        <input name="name" required minLength={2} maxLength={120} autoComplete="name" className="input" />
      </label>
      <label className="field">
        <span>Email cím *</span>
        <input name="email" type="email" required autoComplete="email" className="input" />
      </label>
      <label className="field">
        <span>Telefonszám</span>
        <input name="phone" type="tel" autoComplete="tel" className="input" />
      </label>
      <label className="field sm:col-span-2">
        <span>Üzenet *</span>
        <textarea name="message" required minLength={10} maxLength={4000} rows={6} className="input" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <label className="flex items-start gap-3 text-sm sm:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1 accent-rose-700" />
        <span>Elfogadom az <Link href="/adatvedelem" className="link" target="_blank">adatkezelési tájékoztatót</Link>. *</span>
      </label>
      {state.status === "error" && <p className="alert-error sm:col-span-2" role="alert">{state.message}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Küldés…" : "Üzenet küldése"}</button>
      </div>
    </form>
  );
}
