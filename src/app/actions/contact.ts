"use server";

import { getNotificationEmail } from "@/lib/data";
import { contactEmail, sendEmail } from "@/lib/email";
import { contactSchema, firstError } from "@/lib/validation";

export type ContactState = { status: "idle" | "ok" | "error"; message?: string };

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: firstError(parsed.error) };
  if (parsed.data.website) return { status: "ok", message: "Köszönjük az üzenetet!" };

  const to = await getNotificationEmail();
  if (!to) {
    console.error("Nincs beállítva a kozmetikus email címe (SALON_EMAIL vagy admin beállítás).");
    return { status: "error", message: "Az üzenetküldés jelenleg nem elérhető, kérjük, hívj minket telefonon." };
  }

  try {
    await sendEmail(contactEmail(to, parsed.data));
  } catch (e) {
    console.error(e);
    return { status: "error", message: "Nem sikerült elküldeni az üzenetet, kérjük, próbáld újra később." };
  }
  return { status: "ok", message: "Köszönjük az üzenetet! Hamarosan válaszolunk." };
}
