import { setSubscription, PLANS } from "./plans.js";
import { isEmail } from "./lib/util.js";
import { UserError } from "./checker.js";

export async function hmacHex(secret, body) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

/** D3: provider-agnostic webhook: header x-signature = hex HMAC-SHA256(body, BILLING_WEBHOOK_SECRET). Idempotent on event id. */
export async function handleWebhook(env, raw, signature) {
  if (!env.BILLING_WEBHOOK_SECRET || !signature || !safeEq(await hmacHex(env.BILLING_WEBHOOK_SECRET, raw), String(signature).toLowerCase()))
    return { status: 401, body: { error: "bad signature" } };
  let ev; try { ev = JSON.parse(raw); } catch { return { status: 400, body: { error: "bad json" } }; }
  if (!ev.id || !ev.email || !PLANS[ev.plan]) return { status: 400, body: { error: "missing id, email or plan" } };
  const ins = await env.DB.prepare(`INSERT OR IGNORE INTO webhook_events (id,received_at) VALUES (?,?)`).bind(String(ev.id), new Date().toISOString()).run();
  if (!ins.meta.changes) return { status: 200, body: { ok: true, duplicate: true } };
  const u = await env.DB.prepare(`SELECT id FROM users WHERE email=?`).bind(String(ev.email).toLowerCase()).first();
  if (!u) return { status: 202, body: { ok: true, note: "user not found; event recorded" } };
  const status = ev.type === "subscription.cancelled" ? "expired" : "active";
  await setSubscription(env.DB, u.id, { plan: ev.plan, status, periodEnd: ev.period_end, provider: ev.provider || "webhook", ref: String(ev.id) });
  return { status: 200, body: { ok: true } };
}

/**
 * Card payments go through a public fiat-to-crypto on-ramp: the customer buys USDT (TRC20) by card
 * on the provider's site and it is sent to our wallet. We hold no merchant account.
 * Changelly prefills the USD amount and USDT-on-Tron from the URL without a partner key; the wallet
 * address cannot be prefilled without one, so the billing page shows it with a copy button.
 * feePct = provider fee estimate measured 2026-11-26 (USD 49 -> ~41.5 USDT, USD 149 -> ~135.3 USDT).
 */
export const CARD_PROVIDER = { name: "Changelly", feePct: { starter: 15, agency: 9 } };
export function cardCheckoutUrl(plan) {
  if (!PLANS[plan]) throw new Error("bad plan");
  return "https://changelly.com/buy?" + new URLSearchParams({ from: "usd", to: "usdtrx", amount: String(PLANS[plan].price) });
}
export const METHODS = ["usdt", "card"];

export async function createBillingRequest(db, user, f) {
  const plan = String(f.plan || ""), email = String(f.email || "").trim(), name = String(f.name || "").trim();
  const method = METHODS.includes(f.method) ? f.method : "usdt";
  if (!PLANS[plan]) throw new UserError("Choose a plan.");
  if (!isEmail(email)) throw new UserError("Enter a valid email.");
  if (name.length < 2 || name.length > 80) throw new UserError("Enter your name.");
  await db.prepare(`INSERT INTO billing_requests (user_id,plan,email,name,method,created_at) VALUES (?,?,?,?,?,?)`).bind(user.id, plan, email.toLowerCase(), name, method, new Date().toISOString()).run();
  return { plan, method };
}
/** Operator activation (D2). */
export async function activateByEmail(db, email, plan, days) {
  const u = await db.prepare(`SELECT id FROM users WHERE email=?`).bind(String(email).trim().toLowerCase()).first();
  if (!u) throw new UserError("No user with that email (they must sign in once first).", 404);
  if (!PLANS[plan]) throw new UserError("Bad plan.");
  const d = Math.min(Math.max(parseInt(days, 10) || 30, 1), 366);
  await setSubscription(db, u.id, { plan, status: "active", periodEnd: new Date(Date.now() + d * 86400e3).toISOString(), provider: "manual" });
  await db.prepare(`UPDATE billing_requests SET status='activated' WHERE email=? AND status='open'`).bind(String(email).trim().toLowerCase()).run();
}
