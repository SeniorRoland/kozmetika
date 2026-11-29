import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Hiányzó környezeti változó: ${name}`);
  return value;
}

export const env = {
  get siteUrl() {
    return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  },
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  /** SMTP beállítások. SMTP_HOST nélkül a levelek a konzolra íródnak (fejlesztéshez). */
  get smtp() {
    const port = Number(process.env.SMTP_PORT || 587);
    return {
      host: process.env.SMTP_HOST ?? "",
      port,
      // 465-ös porton közvetlen TLS, 587-en STARTTLS
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      user: process.env.SMTP_USER ?? "",
      password: process.env.SMTP_PASSWORD ?? "",
    };
  },
  get emailFrom() {
    return process.env.EMAIL_FROM ?? "Juca Kozmetika <foglalas@example.hu>";
  },
  get salonEmail() {
    return process.env.SALON_EMAIL ?? "";
  },
};
