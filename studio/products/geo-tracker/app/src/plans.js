export const PLANS = {
  starter: { name: "Starter", price: 49, brands: 1, prompts: 25, dailyCalls: 40, whitelabel: false },
  agency: { name: "Agency", price: 149, brands: 10, prompts: 25, dailyCalls: 300, whitelabel: true },
};
export const TRIAL_DAYS = 7;
/** During the trial Agency features apply, but Gemini calls per day are capped. */
export const TRIAL_DAILY_CALLS = 60;
const iso = (d) => new Date(d).toISOString();

export async function getSub(db, userId) {
  return db.prepare(`SELECT * FROM subscriptions WHERE user_id=?`).bind(userId).first();
}
/** Effective access: {plan, active (can run/add), label} */
export function access(sub, now = Date.now()) {
  if (!sub) return { plan: "starter", active: false, label: "No plan" };
  if (sub.status === "active" && (!sub.period_end || Date.parse(sub.period_end) > now))
    return { plan: sub.plan, active: true, label: `${PLANS[sub.plan].name} (active${sub.period_end ? " until " + sub.period_end.slice(0, 10) : ""})` };
  if (sub.status === "trialing" && Date.parse(sub.trial_ends_at) > now)
    // trial gives full Agency features so the agency can evaluate white-label; limits per trial plan
    return { plan: sub.plan, active: true, label: `Trial (ends ${sub.trial_ends_at.slice(0, 10)})`, trial: true };
  return { plan: sub.plan, active: false, label: "Expired (read-only)" };
}
export async function startTrial(db, userId, now = new Date()) {
  const ends = new Date(now.getTime() + TRIAL_DAYS * 86400e3);
  await db.prepare(`INSERT OR IGNORE INTO subscriptions (user_id,plan,status,trial_ends_at,provider,updated_at) VALUES (?,?,?,?,?,?)`)
    .bind(userId, "agency", "trialing", iso(ends), "manual", iso(now)).run();
}
/** Single place that changes billing state (manual admin and webhook both use it). */
export async function setSubscription(db, userId, { plan, status = "active", periodEnd, provider = "manual", ref = null }) {
  if (!PLANS[plan]) throw new Error("bad plan");
  await db.prepare(`INSERT INTO subscriptions (user_id,plan,status,period_end,provider,provider_ref,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)
    ON CONFLICT(user_id) DO UPDATE SET plan=?2,status=?3,period_end=?4,provider=?5,provider_ref=?6,updated_at=?7`)
    .bind(userId, plan, status, periodEnd || null, provider, ref, iso(Date.now())).run();
}
