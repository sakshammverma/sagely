import "server-only";
import { BRAND } from "@/lib/brand";

/**
 * Transactional email (password reset, address verification) via Resend's
 * HTTP API, which has a free tier. Needs RESEND_API_KEY and EMAIL_FROM, an
 * address on a domain you've verified with Resend.
 *
 * In development without a key, the message is printed to the server console
 * so the flows can be tested. In production without a key, email features are
 * switched off and the UI says so.
 */

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Whether email flows should be offered at all (dev prints to the console). */
export function emailEnabled(): boolean {
  return isEmailConfigured() || process.env.NODE_ENV !== "production";
}

type Action = { to: string; subject: string; heading: string; body: string; cta: string; url: string; footer: string };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sends one email with a single button. Never throws: failures are logged. */
export async function sendActionEmail(a: Action): Promise<void> {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== "production") console.info(`[email:dev] to=${a.to} subject="${a.subject}"\n  ${a.url}`);
    return;
  }
  const html = `<!doctype html><html><body style="margin:0;background:#f5f1e8;padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#242a25">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:480px;background:#fffefa;border:1px solid #e3ddce;border-radius:20px" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
<p style="margin:0 0 20px;font-family:Georgia,serif;font-size:24px">${BRAND.name}</p>
<h1 style="margin:0 0 12px;font-size:19px">${esc(a.heading)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6">${esc(a.body)}</p>
<a href="${esc(a.url)}" style="display:inline-block;background:#355b45;color:#fbfaf5;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:12px">${esc(a.cta)}</a>
<p style="margin:24px 0 0;font-size:12.5px;line-height:1.6;color:#6f7169">${esc(a.footer)}</p>
<p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#6f7169;word-break:break-all">${esc(a.url)}</p>
</td></tr></table></td></tr></table></body></html>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: a.to,
        subject: a.subject,
        html,
        text: `${a.heading}\n\n${a.body}\n\n${a.url}\n\n${a.footer}`,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error("[email] send failed", res.status, (await res.text().catch(() => "")).slice(0, 300));
  } catch (err) {
    console.error("[email] send failed", err);
  }
}
