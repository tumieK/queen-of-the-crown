import "server-only";
import { env } from "../env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends email via the configured driver. Failures are logged (without content)
 * and never break the user flow — orders are saved regardless.
 */
export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const e = env();
  try {
    if (e.EMAIL_DRIVER === "disabled") return false;
    if (e.EMAIL_DRIVER === "console") {
      // Never prints in production, except in the automated E2E harness (E2E_EMAIL_LOG=1) which reads reset links from the log.
      if (e.NODE_ENV !== "production" || process.env.E2E_EMAIL_LOG === "1") {
        // Development only: shows subject and plain-text body (contains links for testing reset flows).
        console.info(`\n[email:console] To: ${msg.to}\nSubject: ${msg.subject}\n${msg.text}\n`);
      }
      return true;
    }
    if (!e.RESEND_API_KEY) throw new Error("RESEND_API_KEY missing");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!res.ok) throw new Error(`Resend responded ${res.status}`);
    return true;
  } catch (err) {
    console.error("[email] send failed:", err instanceof Error ? err.message : "unknown error");
    return false;
  }
}
