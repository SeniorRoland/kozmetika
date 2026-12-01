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
  /**
   * Képtárhely FTP-n (pl. Rackhost, kepek.jucakozmetika.hu). Ha az IMAGE_FTP_HOST üres, az új
   * képek a Netlify Blobsba (helyben a .data/blobs mappába) kerülnek, mint korábban.
   */
  get imageFtp() {
    const host = process.env.IMAGE_FTP_HOST ?? "";
    if (!host) return null;
    return {
      host,
      port: Number(process.env.IMAGE_FTP_PORT || 21),
      // Alapból titkosított (explicit FTPS); csak "false" értékkel kapcsolható ki
      secure: process.env.IMAGE_FTP_SECURE !== "false",
      user: required("IMAGE_FTP_USER"),
      password: required("IMAGE_FTP_PASSWORD"),
      /** Mappa az FTP fiókon belül ("/" vagy üres: a fiók gyökere), pl. "develop" a teszt környezetekhez. */
      dir: (process.env.IMAGE_FTP_DIR ?? "").replace(/^\/+|\/+$/g, ""),
    };
  },
  /**
   * A képtárhely nyilvános címe, ahol az IMAGE_FTP_DIR mappa tartalma látszik (záró / nélkül).
   * Nem dob hibát, ha hiányzik: egy rossz kép miatt ne álljon le az egész oldal.
   */
  get imageBaseUrl() {
    return (process.env.IMAGE_BASE_URL ?? "").replace(/\/+$/, "");
  },
};
