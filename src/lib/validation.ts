import { z } from "zod";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()\-/]{6,20}$/, "Adj meg egy érvényes telefonszámot.")
  .refine((v) => v.replace(/\D/g, "").length >= 8, "Adj meg egy érvényes telefonszámot.");

export const bookingSchema = z.object({
  treatmentId: z.uuid("Válassz kezelést."),
  startAt: z.iso.datetime({ message: "Válassz időpontot." }),
  name: z.string().trim().min(2, "Add meg a neved.").max(120),
  email: z.email("Adj meg egy érvényes email címet.").trim().max(254),
  phone,
  note: z.string().trim().max(1000).optional().default(""),
  adult: z.literal(true, { message: "Foglalni csak 18. életévét betöltött vendég tud." }),
  consent: z.literal(true, { message: "A foglaláshoz el kell fogadnod az adatkezelési tájékoztatót." }),
  website: z.string().max(0).optional(), // honeypot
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
