import { today } from "../lib/util.js";

/** Atomically reserve n units under a daily key. Returns true if within limit. */
export async function reserve(db, key, n, limit, day = today()) {
  if (limit <= 0 || n > limit) return false;
  const r = await db.prepare(
    `INSERT INTO usage (day,k,n) VALUES (?1,?2,?3) ON CONFLICT(day,k) DO UPDATE SET n = n + ?3 WHERE n + ?3 <= ?4`
  ).bind(day, key, n, limit).run();
  return (r.meta?.changes ?? 0) > 0;
}
export async function release(db, key, n, day = today()) {
  await db.prepare(`UPDATE usage SET n = MAX(0, n - ?3) WHERE day=?1 AND k=?2`).bind(day, key, n).run();
}
export async function used(db, key, day = today()) {
  const r = await db.prepare(`SELECT n FROM usage WHERE day=?1 AND k=?2`).bind(day, key).first();
  return r?.n ?? 0;
}
