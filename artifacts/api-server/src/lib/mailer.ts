/**
 * Sends the game's emails (verification and password-reset codes) through
 * Resend's HTTP API: set RESEND_API_KEY and MAIL_FROM (e.g.
 * "Cozy Corner <hello@yourdomain.com>", on a domain verified in Resend).
 *
 * Without RESEND_API_KEY: in development the email is written to the server
 * log so codes can be tested; in production emailEnabled() is false and the
 * routes say email isn't available yet.
 */
import { logger } from "./logger";

const isProduction = process.env.NODE_ENV === "production";

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY) || !isProduction;
}

export type Mail = { to: string; subject: string; text: string };

export async function sendMail(mail: Mail): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (isProduction) throw new Error("email is not configured (RESEND_API_KEY)");
    logger.info({ to: mail.to, subject: mail.subject, text: mail.text }, "DEV EMAIL (not sent)");
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "Cozy Corner <onboarding@resend.dev>",
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`email provider answered ${res.status}`);
}

export const codeEmail = (purpose: "verify" | "reset", code: string): Omit<Mail, "to"> =>
  purpose === "verify"
    ? {
        subject: `${code} is your Cozy Corner code`,
        text: `Your code to confirm this email address is ${code}.\n\nEnter it in the game within 15 minutes. If you didn't create a Cozy Corner account, you can ignore this email.`,
      }
    : {
        subject: `${code} is your Cozy Corner password reset code`,
        text: `Your code to set a new password is ${code}.\n\nEnter it in the game within 15 minutes. If you didn't ask to reset your password, you can ignore this email; your password hasn't changed.`,
      };
