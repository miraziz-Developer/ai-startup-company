import { token, sha256 } from "./lib/util.js";
import { startTrial } from "./plans.js";

const COOKIE = "gt_sid";
export const cookieHeader = (v, maxAge) => `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const readCookie = (req, name) => (req.headers.get("cookie") || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === name)?.[1];

export async function currentUser(db, req) {
  const sid = readCookie(req, COOKIE);
  if (!sid) return null;
  const h = await sha256(sid);
  return db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?`).bind(h, new Date().toISOString()).first();
}
export async function createSession(db, userId) {
  const sid = token(24);
  await db.prepare(`INSERT INTO sessions (id,user_id,expires_at) VALUES (?,?,?)`).bind(await sha256(sid), userId, new Date(Date.now() + 30 * 86400e3).toISOString()).run();
  return sid;
}
export async function destroySession(db, req) {
  const sid = readCookie(req, COOKIE);
  if (sid) await db.prepare(`DELETE FROM sessions WHERE id=?`).bind(await sha256(sid)).run();
}
export async function upsertUser(db, { email, name, sub }) {
  email = email.toLowerCase();
  let u = await db.prepare(`SELECT * FROM users WHERE email=?`).bind(email).first();
  if (!u) {
    await db.prepare(`INSERT INTO users (email,name,google_sub,created_at) VALUES (?,?,?,?)`).bind(email, name || "", sub || null, new Date().toISOString()).run();
    u = await db.prepare(`SELECT * FROM users WHERE email=?`).bind(email).first();
    await startTrial(db, u.id);
  }
  return u;
}
export const isOperator = (env, u) => !!u && String(env.OPERATOR_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).includes(u.email);

export function googleStart(env, origin) {
  const state = token(16);
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: origin + "/auth/google/callback", response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
  return new Response(null, { status: 302, headers: { location: "https://accounts.google.com/o/oauth2/v2/auth?" + q, "set-cookie": `gt_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}
export async function googleCallback(env, req, origin, fetchImpl = fetch) {
  const url = new URL(req.url);
  if (!url.searchParams.get("code") || url.searchParams.get("state") !== readCookie(req, "gt_state")) { console.error("oauth: state/code mismatch", !!readCookie(req, "gt_state")); return null; }
  const tr = await fetchImpl("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: url.searchParams.get("code"), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: origin + "/auth/google/callback", grant_type: "authorization_code" }) });
  if (!tr.ok) { console.error("oauth: token exchange", tr.status, (await tr.text()).slice(0, 200)); return null; }
  const { access_token } = await tr.json();
  const ur = await fetchImpl("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: "Bearer " + access_token } });
  if (!ur.ok) { console.error("oauth: userinfo", ur.status); return null; }
  const info = await ur.json();
  if (!info.email || info.email_verified === false) return null;
  const u = await upsertUser(env.DB, { email: info.email, name: info.name, sub: info.sub });
  const sid = await createSession(env.DB, u.id);
  const h = new Headers({ location: "/app" });
  h.append("set-cookie", cookieHeader(sid, 30 * 86400));
  h.append("set-cookie", "gt_state=; Path=/; Max-Age=0");
  return new Response(null, { status: 302, headers: h });
}
