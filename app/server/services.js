// Cross-cutting services: audit log, notifications (in-app + email), rate limiting.
import { db } from "./supabase.js";
import { env } from "./env.js";
import { tooMany } from "./http.js";

export async function audit(actorId, action, entity, entityId, data) {
  const { error } = await db().from("audit_log").insert({ actor_id: actorId, action, entity, entity_id: entityId, data: data ?? null });
  if (error) console.error("audit failed", action, error.message);
}

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Sends an email through Resend when configured. Without a key (local dev) it logs instead.
export async function sendEmail(to, subject, text, link) {
  if (!env.resendKey) {
    console.log(`[email skipped, no RESEND_API_KEY] to=${to} subject="${subject}"`);
    return false;
  }
  const url = link ? `${env.appOrigin}/${link.replace(/^\//, "")}` : env.appOrigin;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#111814">
    <p>${esc(text)}</p><p><a href="${esc(url)}" style="color:#0b6b4f;font-weight:600">Open Gig Hub</a></p>
    <p style="color:#5a6761;font-size:13px">Gig Hub does not hold or send money. You received this because you have a Gig Hub account.</p></div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.mailFrom, to, subject, html, text: `${text}\n\n${url}` }),
  });
  if (!res.ok) console.error("email failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}

// In-app notification (FR-35). email: true also sends it by email.
export async function notify(userId, { type, title, body, link, email = false }) {
  const { data, error } = await db().from("notifications").insert({ user_id: userId, type, title, body: body ?? null, link: link ?? null }).select("id").single();
  if (error) { console.error("notify failed", type, error.message); return; }
  if (!email) return;
  const { data: p } = await db().from("profiles").select("email").eq("id", userId).single();
  if (p?.email && (await sendEmail(p.email, title, body || title, link))) {
    await db().from("notifications").update({ emailed_at: new Date().toISOString() }).eq("id", data.id);
  }
}

// Fixed-window rate limit backed by Postgres (works across serverless instances).
export async function rateLimit(key, limit, windowSeconds) {
  const { data, error } = await db().rpc("hit_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) { console.error("rate limit check failed", error.message); return; }
  if (data === false) throw tooMany();
}
