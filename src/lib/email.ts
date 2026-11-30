import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";
import { formatDateTime, formatDuration, formatPrice } from "@/lib/format";
import { site } from "@/lib/site";

type Mail = { to: string; subject: string; html: string; replyTo?: string };

const globalForMail = globalThis as unknown as { __mailer?: Transporter };

function transporter(): Transporter {
  if (!globalForMail.__mailer) {
    const smtp = env.smtp;
    globalForMail.__mailer = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      requireTLS: !smtp.secure, // titkosítás nélkül ne küldjön
      auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
      // Serverless környezetben nincs tartós kapcsolat, minden levél új kapcsolaton megy.
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
    });
  }
  return globalForMail.__mailer;
}

/** Email küldése SMTP-n. SMTP_HOST nélkül (fejlesztéskor) a konzolra írja a levelet. */
export async function sendEmail(mail: Mail): Promise<void> {
  if (!env.smtp.host) {
    console.info(`[email:dev] To: ${mail.to}\nSubject: ${mail.subject}\n${stripHtml(mail.html)}`);
    return;
  }
  try {
    await transporter().sendMail({
      from: env.emailFrom,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: stripHtml(mail.html),
      replyTo: mail.replyTo,
    });
  } catch (e) {
    throw new Error(`Email küldési hiba: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** A HTML levél egyszerű szöveges változata (a levelezők egy része ezt mutatja). */
function stripHtml(html: string) {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, "$2: $1")
    .replace(/<\/td>\s*<td[^>]*>/g, ": ")
    .replace(/<br\s*\/?>|<\/(p|tr|h1|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, body: string) {
  return `<!doctype html><html lang="hu"><body style="margin:0;background:#f7f1ee;font-family:Arial,Helvetica,sans-serif;color:#3b2f2f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px" cellpadding="0" cellspacing="0">
<tr><td style="padding:28px 32px 8px;font-family:Georgia,serif;font-size:22px;color:#8c5a52">${escapeHtml(site.name)}</td></tr>
<tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.6">
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:0 0 16px">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 32px 28px;font-size:12px;color:#8a7b78;border-top:1px solid #eee">
${escapeHtml(site.name)} · ${escapeHtml(site.address)} · ${escapeHtml(site.phone)}
</td></tr></table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:24px 0"><a href="${href}" style="background:#8c5a52;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;display:inline-block">${escapeHtml(label)}</a></p>`;
}

export type BookingMailData = {
  customerName: string;
  email: string;
  phone: string;
  note?: string | null;
  /** Összefűzött kezelésnevek (a foglalás összesítése). */
  treatmentName: string;
  /** Teljes időtartam percben. */
  durationMin?: number;
  /** Végösszeg. */
  priceHuf: number;
  /** A foglalás kezelései; több kezelésnél tételesen jelennek meg. */
  items?: { name: string; durationMin: number; priceHuf: number }[];
  startAt: string;
};

const label = `style="color:#8a7b78;padding-right:16px;vertical-align:top"`;

function details(b: BookingMailData) {
  const items = b.items ?? [];
  const treatments =
    items.length > 1
      ? `<tr><td ${label}>Kezelések</td><td>${items
          .map((i) => `${escapeHtml(i.name)} <span style="color:#8a7b78">(${formatDuration(i.durationMin)}, ${formatPrice(i.priceHuf)})</span>`)
          .join("<br>")}</td></tr>`
      : `<tr><td ${label}>Kezelés</td><td>${escapeHtml(b.treatmentName)}</td></tr>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.7">
${treatments}
<tr><td ${label}>Időpont</td><td>${escapeHtml(formatDateTime(b.startAt))}</td></tr>
${b.durationMin ? `<tr><td ${label}>${items.length > 1 ? "Teljes időtartam" : "Időtartam"}</td><td>${formatDuration(b.durationMin)}</td></tr>` : ""}
<tr><td ${label}>${items.length > 1 ? "Végösszeg" : "Ár"}</td><td>${formatPrice(b.priceHuf)}</td></tr>
</table>`;
}

export function bookingLink(token: string) {
  return `${env.siteUrl}/foglalas/${token}`;
}

export function confirmRequestEmail(b: BookingMailData, token: string, expiryMin: number): Mail {
  return {
    to: b.email,
    subject: "Kérjük, erősítsd meg az időpontfoglalásod",
    html: layout(
      "Erősítsd meg a foglalásod",
      `<p>Kedves ${escapeHtml(b.customerName)}!</p>
<p>Köszönjük a foglalást. Az időpont akkor válik véglegessé, ha az alábbi gombra kattintva ${expiryMin} percen belül megerősíted.</p>
${details(b)}
${button(bookingLink(token), "Foglalás megerősítése")}
<p style="font-size:13px;color:#8a7b78">Ha nem te foglaltál, nincs teendőd, a foglalás magától törlődik.</p>`,
    ),
  };
}

export function bookingConfirmedEmail(b: BookingMailData, token: string, cancelDays: number): Mail {
  return {
    to: b.email,
    subject: `Időpontod megerősítve: ${formatDateTime(b.startAt)}`,
    html: layout(
      "Várunk szeretettel!",
      `<p>Kedves ${escapeHtml(b.customerName)}!</p>
<p>A foglalásod megerősítettük.</p>
${details(b)}
<p>Lemondani a kezelés előtt legalább ${cancelDays} nappal tudsz, ezen a linken:</p>
${button(bookingLink(token), "Foglalásom megtekintése")}
<p style="font-size:13px;color:#8a7b78">Később telefonon tudsz lemondani: ${escapeHtml(site.phone)}</p>`,
    ),
  };
}

export function bookingCancelledEmail(b: BookingMailData, byAdmin: boolean): Mail {
  return {
    to: b.email,
    subject: "Időpontod lemondva",
    html: layout(
      "A foglalásod lemondtuk",
      `<p>Kedves ${escapeHtml(b.customerName)}!</p>
<p>${byAdmin ? "Sajnos az alábbi időpontot le kellett mondanunk. Kérjük, foglalj új időpontot, vagy keress minket telefonon." : "Az alábbi időpontot lemondtad."}</p>
${details(b)}
${button(`${env.siteUrl}/idopontfoglalas`, "Új időpont foglalása")}`,
    ),
  };
}

export function salonNotificationEmail(
  to: string,
  b: BookingMailData,
  kind: "confirmed" | "cancelled",
  adminUrl: string,
): Mail {
  const title = kind === "confirmed" ? "Új megerősített foglalás" : "Foglalás lemondva";
  return {
    to,
    replyTo: b.email,
    subject: `${title}: ${b.customerName}, ${formatDateTime(b.startAt)}`,
    html: layout(
      title,
      `${details(b)}
<p><strong>Vendég:</strong> ${escapeHtml(b.customerName)}<br>
<strong>Email:</strong> ${escapeHtml(b.email)}<br>
<strong>Telefon:</strong> ${escapeHtml(b.phone)}${b.note ? `<br><strong>Megjegyzés:</strong> ${escapeHtml(b.note)}` : ""}</p>
${button(adminUrl, "Megnyitás az adminban")}`,
    ),
  };
}

export function contactEmail(
  to: string,
  m: { name: string; email: string; phone?: string; message: string },
): Mail {
  return {
    to,
    replyTo: m.email,
    subject: `Üzenet a weboldalról: ${m.name}`,
    html: layout(
      "Új üzenet a kapcsolat oldalról",
      `<p><strong>Név:</strong> ${escapeHtml(m.name)}<br>
<strong>Email:</strong> ${escapeHtml(m.email)}${m.phone ? `<br><strong>Telefon:</strong> ${escapeHtml(m.phone)}` : ""}</p>
<p style="white-space:pre-wrap;background:#f7f1ee;padding:16px;border-radius:8px">${escapeHtml(m.message)}</p>
<p style="font-size:13px;color:#8a7b78">Erre a levélre válaszolva közvetlenül a feladónak írsz.</p>`,
    ),
  };
}
