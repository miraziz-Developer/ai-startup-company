import { PLANS, TRIAL_DAILY_CALLS, access, getSub } from "./plans.js";
import { UserError } from "./checker.js";
import { cleanDomain, token } from "./lib/util.js";

export async function planFor(db, userId) {
  const sub = await getSub(db, userId);
  const acc = access(sub);
  return { sub, ...acc, limits: acc.trial ? { ...PLANS[acc.plan], dailyCalls: Math.min(PLANS[acc.plan].dailyCalls, TRIAL_DAILY_CALLS) } : PLANS[acc.plan] };
}
const UPGRADE = " Upgrade your plan on the Billing page.";
function requireActive(p) { if (!p.active) throw new UserError("Your trial or plan has ended, so the account is read-only." + UPGRADE, 402); }

export function cleanPrompts(list, max) {
  const out = [...new Set((list || []).map((s) => String(s).trim()).filter(Boolean))];
  if (out.length < 1) throw new UserError("Add at least one prompt.");
  if (out.some((s) => s.length > 300)) throw new UserError("Each prompt must be at most 300 characters.");
  if (out.length > max) throw new UserError(`Your plan allows ${max} prompts per brand.` + UPGRADE, 403);
  return out;
}

export async function createBrand(db, userId, b) {
  const p = await planFor(db, userId);
  requireActive(p);
  const name = String(b.name || "").trim(), category = String(b.category || "").trim(), domain = cleanDomain(b.domain);
  if (name.length < 2 || name.length > 60) throw new UserError("Brand name must be 2-60 characters.");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new UserError("Enter a valid domain, e.g. example.com.");
  if (category.length < 3 || category.length > 80) throw new UserError("Category must be 3-80 characters.");
  const comps = [...new Set((Array.isArray(b.competitors) ? b.competitors : String(b.competitors || "").split(",")).map((s) => String(s).trim()).filter(Boolean))];
  if (comps.length > 5) throw new UserError("You can add up to 5 competitors.");
  const prompts = cleanPrompts(Array.isArray(b.prompts) ? b.prompts : String(b.prompts || "").split("\n"), p.limits.prompts);
  const n = (await db.prepare(`SELECT COUNT(*) c FROM brands WHERE user_id=?`).bind(userId).first()).c;
  if (n >= p.limits.brands) throw new UserError(`Your ${p.limits.name} plan allows ${p.limits.brands} brand${p.limits.brands > 1 ? "s" : ""}.` + UPGRADE, 403);
  const r = await db.prepare(`INSERT INTO brands (user_id,name,domain,category,created_at) VALUES (?,?,?,?,?)`).bind(userId, name, domain, category, new Date().toISOString()).run();
  const id = r.meta.last_row_id;
  await db.batch([
    ...prompts.map((t, i) => db.prepare(`INSERT INTO prompts (brand_id,text,position) VALUES (?,?,?)`).bind(id, t, i)),
    ...comps.map((c) => db.prepare(`INSERT INTO competitors (brand_id,name) VALUES (?,?)`).bind(id, c.slice(0, 60))),
  ]);
  return id;
}
export const listBrands = (db, userId) => db.prepare(`SELECT * FROM brands WHERE user_id=? ORDER BY id`).bind(userId).all().then((r) => r.results);
export const getBrand = (db, userId, id) => db.prepare(`SELECT * FROM brands WHERE id=? AND user_id=?`).bind(Number(id), userId).first();
export const brandPrompts = (db, id) => db.prepare(`SELECT * FROM prompts WHERE brand_id=? ORDER BY position,id`).bind(id).all().then((r) => r.results);
export const brandCompetitors = (db, id) => db.prepare(`SELECT * FROM competitors WHERE brand_id=? ORDER BY id`).bind(id).all().then((r) => r.results);

/** B6: delete brand and all its data. */
export async function deleteBrand(db, userId, id) {
  const b = await getBrand(db, userId, id);
  if (!b) throw new UserError("Brand not found.", 404);
  await db.batch([
    db.prepare(`DELETE FROM answers WHERE brand_id=?`).bind(b.id),
    db.prepare(`DELETE FROM runs WHERE brand_id=?`).bind(b.id),
    db.prepare(`DELETE FROM prompts WHERE brand_id=?`).bind(b.id),
    db.prepare(`DELETE FROM competitors WHERE brand_id=?`).bind(b.id),
    db.prepare(`DELETE FROM brands WHERE id=?`).bind(b.id),
  ]);
}
/** C2: regenerate (or revoke with enable=false) the report token. */
export async function setReportToken(db, userId, id, enable) {
  const b = await getBrand(db, userId, id);
  if (!b) throw new UserError("Brand not found.", 404);
  const t = enable ? token(16) : null;
  await db.prepare(`UPDATE brands SET report_token=? WHERE id=?`).bind(t, b.id).run();
  return t;
}
export { requireActive };
