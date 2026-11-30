import { z } from "zod";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()\-/]{6,20}$/, "Adj meg egy érvényes telefonszámot.")
  .refine((v) => v.replace(/\D/g, "").length >= 8, "Adj meg egy érvényes telefonszámot.");

/** Egy foglalásba legfeljebb ennyi kezelés választható (a create_booking is ellenőrzi). */
export const MAX_TREATMENTS = 5;

const treatmentIds = z
  .array(z.uuid("Válassz kezelést."))
  .min(1, "Válassz legalább egy kezelést.")
  .max(MAX_TREATMENTS, `Egy foglalásba legfeljebb ${MAX_TREATMENTS} kezelés választható.`)
  .refine((ids) => new Set(ids).size === ids.length, "Egy kezelést csak egyszer lehet kiválasztani.");

export const bookingSchema = z.object({
  treatmentIds,
  startAt: z.iso.datetime({ message: "Válassz időpontot." }),
  name: z.string().trim().min(2, "Add meg a neved.").max(120),
  email: z.email("Adj meg egy érvényes email címet.").trim().max(254),
  phone,
  note: z.string().trim().max(1000).optional().default(""),
  adult: z.literal(true, { message: "Foglalni csak 18. életévét betöltött vendég tud." }),
  consent: z.literal(true, { message: "A foglaláshoz el kell fogadnod az adatkezelési tájékoztatót." }),
  website: z.string().max(0).optional(), // honeypot
});

/** Admin által rögzített foglalás: email, telefon és megjegyzés nem kötelező. */
export const adminBookingSchema = z.object({
  treatmentIds,
  date: z.iso.date({ message: "Válassz napot." }),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Válassz vagy adj meg időpontot."),
  force: z.boolean().default(false),
  name: z.string().trim().min(2, "Add meg a vendég nevét.").max(120),
  email: z.union([z.email("Az email cím érvénytelen.").trim().max(254), z.literal("")]).default(""),
  phone: z.union([phone, z.literal("")]).default(""),
  note: z.string().trim().max(1000).optional().default(""),
  adult: z.literal(true, { message: "Csak 18. életévét betöltött vendégnek lehet foglalást rögzíteni." }),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Add meg a neved.").max(120),
  email: z.email("Adj meg egy érvényes email címet.").trim().max(254),
  phone: z.union([phone, z.literal("")]).optional(),
  message: z.string().trim().min(10, "Írj legalább néhány szót.").max(4000),
  consent: z.literal("on", { message: "Az üzenetküldéshez el kell fogadnod az adatkezelési tájékoztatót." }),
  website: z.string().max(0).optional(), // honeypot
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Hibás adatok.";
}
