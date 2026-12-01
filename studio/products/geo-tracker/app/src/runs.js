import { enabledEngines } from "./engine/providers.js";
import { mentions } from "./engine/detect.js";
import { reserve } from "./engine/caps.js";
import { UserError } from "./checker.js";
import { planFor, brandPrompts, brandCompetitors } from "./brands.js";
import { today } from "./lib/util.js";

export async function enqueueRun(db, env, brand, userId, trigger) {
  const open = await db.prepare(`SELECT id FROM runs WHERE brand_id=? AND status IN ('pending','running')`).bind(brand.id).first();
  if (open) return open.id;
  const engines = enabledEngines(env).map((e) => e.id);
  const r = await db.prepare(`INSERT INTO runs (brand_id,user_id,created_at,status,trigger,engines) VALUES (?,?,?,?,?,?)`)
    .bind(brand.id, userId, new Date().toISOString(), "pending", trigger, JSON.stringify(engines)).run();
  return r.meta.last_row_id;
}

/** B5: one manual run per day per brand. */
export async function runNow(db, env, userId, brand) {
  const p = await planFor(db, userId);
  if (!p.active) throw new UserError("Your trial or plan has ended, so the account is read-only. Upgrade on the Billing page.", 402);
  if (!enabledEngines(env).length) throw new UserError("No engine is available right now.", 503);
  const claimed = await db.prepare(`UPDATE brands SET last_manual_day=? WHERE id=? AND (last_manual_day IS NULL OR last_manual_day<>?)`).bind(today(), brand.id, today()).run();
  if (!claimed.meta.changes) throw new UserError("You already ran this brand today. Manual runs are limited to 1 per day per brand.", 429);
  return enqueueRun(db, env, brand, userId, "manual");
}

/** Process pending runs within a call budget (free Workers plan allows ~50 subrequests per invocation). */
export async function processRuns(env, { maxCalls = 40, fetch: fetchImpl } = {}) {
  const db = env.DB;
  const engines = enabledEngines(env);
  const engById = Object.fromEntries(engines.map((e) => [e.id, e]));
  let calls = 0;
  const runs = (await db.prepare(`SELECT * FROM runs WHERE status IN ('pending','running') ORDER BY id LIMIT 10`).all()).results;
  for (const run of runs) {
    if (calls >= maxCalls) break;
    const brand = await db.prepare(`SELECT * FROM brands WHERE id=?`).bind(run.brand_id).first();
    if (!brand) { await db.prepare(`UPDATE runs SET status='failed',error='brand deleted' WHERE id=?`).bind(run.id).run(); continue; }
    const prompts = await brandPrompts(db, brand.id);
    const comps = await brandCompetitors(db, brand.id);
    const plan = await planFor(db, run.user_id);
    const runEngines = JSON.parse(run.engines).map((id) => engById[id]).filter(Boolean);
    if (!runEngines.length) { await db.prepare(`UPDATE runs SET status='failed',error='no engines' WHERE id=?`).bind(run.id).run(); continue; }
    const done = new Set((await db.prepare(`SELECT prompt_id||':'||engine k FROM answers WHERE run_id=? AND error=0`).bind(run.id).all()).results.map((r) => r.k));
    const todo = [];
    for (const p of prompts) for (const e of runEngines) if (!done.has(`${p.id}:${e.id}`)) todo.push({ p, e });
    await db.prepare(`UPDATE runs SET status='running' WHERE id=?`).bind(run.id).run();
    let capped = false;
    const batch = [];
    for (const t of todo) {
      if (calls + batch.length >= maxCalls) break;
      const userOk = await reserve(db, "u:" + run.user_id, 1, plan.limits.dailyCalls);
      const globalOk = userOk && (await reserve(db, "global", 1, Number(env.GLOBAL_DAILY_CAP || 800)));
      if (!globalOk) { capped = true; break; }
      batch.push(t);
    }
    // 2 at a time (free-tier rate limits)
    let i = 0, errors = 0;
    const work = async () => {
      while (i < batch.length) {
        const t = batch[i++];
        let row;
        try {
          const r = await t.e.ask(t.p.text, env, fetchImpl);
          const hits = comps.filter((c) => mentions(r.text, r.citations, c.name, "")).map((c) => c.name);
          row = [run.id, brand.id, t.p.id, t.e.id, r.text, JSON.stringify(r.citations), mentions(r.text, r.citations, brand.name, brand.domain) ? 1 : 0, JSON.stringify(hits), 0];
        } catch (e) { errors++; row = [run.id, brand.id, t.p.id, t.e.id, "", "[]", 0, "[]", 1]; }
        await db.prepare(`INSERT INTO answers (run_id,brand_id,prompt_id,engine,text,citations,brand_hit,competitor_hits,error,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(...row, new Date().toISOString()).run();
      }
    };
    await Promise.all([work(), work()]);
    calls += batch.length;
    if (capped) continue; // stays running; continues on a later tick (next day when caps reset)
    if (batch.length === todo.length) {
      const failed = (await db.prepare(`SELECT COUNT(*) c FROM answers WHERE run_id=? AND error=1`).bind(run.id).first()).c;
      if (failed > 0 && run.attempts < 1) {
        // retry once: drop failed rows so they are queued again
        await db.batch([db.prepare(`DELETE FROM answers WHERE run_id=? AND error=1`).bind(run.id), db.prepare(`UPDATE runs SET attempts=attempts+1 WHERE id=?`).bind(run.id)]);
      } else {
        await db.batch([
          db.prepare(`UPDATE runs SET status='done',finished_at=?,error=? WHERE id=?`).bind(new Date().toISOString(), failed ? `${failed} call(s) failed after retry` : null, run.id),
          db.prepare(`UPDATE brands SET last_run_at=? WHERE id=?`).bind(new Date().toISOString(), brand.id),
        ]);
      }
    }
  }
  return calls;
}

/** B3: weekly auto-run for active accounts. */
export async function scheduleWeekly(env, now = Date.now()) {
  const db = env.DB;
  const cutoff = new Date(now - 7 * 86400e3).toISOString();
  const due = (await db.prepare(`SELECT b.* FROM brands b WHERE (b.last_run_at IS NULL OR b.last_run_at < ?1) AND b.created_at < ?1
    AND NOT EXISTS (SELECT 1 FROM runs r WHERE r.brand_id=b.id AND (r.status IN ('pending','running') OR r.created_at >= ?1)) LIMIT 20`).bind(cutoff).all()).results;
  let n = 0;
  for (const b of due) { const p = await planFor(db, b.user_id); if (!p.active) continue; await enqueueRun(db, env, b, b.user_id, "weekly"); n++; }
  return n;
}
/** New brands get a first run right away. */
export const firstRun = (db, env, brand, userId) => enqueueRun(db, env, brand, userId, "initial");

// ---- aggregation ----
/** answers of one run -> share of voice etc. A prompt counts as a hit if any engine hit. */
export function summarize(answers, prompts, brandName, competitors) {
  const byPrompt = new Map();
  for (const a of answers) { if (a.error) continue; (byPrompt.get(a.prompt_id) || byPrompt.set(a.prompt_id, []).get(a.prompt_id)).push(a); }
  const answered = [...byPrompt.keys()].length;
  const names = [brandName, ...competitors.map((c) => c.name)];
  const counts = Object.fromEntries(names.map((n) => [n, 0]));
  const perPrompt = prompts.map((p) => {
    const list = byPrompt.get(p.id) || [];
    const brand = list.some((a) => a.brand_hit);
    const comps = [...new Set(list.flatMap((a) => JSON.parse(a.competitor_hits || "[]")))];
    if (list.length) { if (brand) counts[brandName]++; comps.forEach((c) => { if (c in counts) counts[c]++; }); }
    return { id: p.id, text: p.text, answered: list.length > 0, brand, competitors: comps, engines: list.map((a) => a.engine) };
  });
  const sov = names.map((n) => ({ name: n, isBrand: n === brandName, count: counts[n], pct: answered ? Math.round((counts[n] / answered) * 100) : 0 }));
  const cites = new Map();
  for (const a of answers) {
    if (a.error) continue;
    for (const u of JSON.parse(a.citations || "[]")) {
      let domain = u; try { domain = new URL(u).hostname.replace(/^www\./, ""); } catch {}
      const k = u; const e = cites.get(k) || { domain, url: u, count: 0, prompts: new Set() };
      e.count++; e.prompts.add(a.prompt_id); cites.set(k, e);
    }
  }
  const pText = Object.fromEntries(prompts.map((p) => [p.id, p.text]));
  const citations = [...cites.values()].map((e) => ({ domain: e.domain, url: e.url, count: e.count, prompt: [...e.prompts].map((i) => pText[i]).filter(Boolean)[0] || "" })).sort((a, b) => b.count - a.count);
  return { answered, sov, perPrompt, citations };
}

export async function dashboardData(db, brand) {
  const prompts = await brandPrompts(db, brand.id), competitors = await brandCompetitors(db, brand.id);
  const runs = (await db.prepare(`SELECT * FROM runs WHERE brand_id=? AND status='done' ORDER BY id DESC LIMIT 26`).bind(brand.id).all()).results.reverse();
  const open = await db.prepare(`SELECT * FROM runs WHERE brand_id=? AND status IN ('pending','running') ORDER BY id DESC LIMIT 1`).bind(brand.id).first();
  const trend = [];
  let latest = null;
  for (const r of runs) {
    const answers = (await db.prepare(`SELECT * FROM answers WHERE run_id=?`).bind(r.id).all()).results;
    const s = summarize(answers, prompts, brand.name, competitors);
    trend.push({ date: (r.finished_at || r.created_at).slice(0, 10), pct: s.sov[0].pct, sov: s.sov });
    latest = { run: r, ...s };
  }
  const last = runs[runs.length - 1];
  const next = brand.last_run_at ? new Date(Date.parse(brand.last_run_at) + 7 * 86400e3).toISOString().slice(0, 10) : null;
  return { prompts, competitors, latest, trend, open, lastRun: last?.finished_at || null, nextRun: next, engines: last ? JSON.parse(last.engines) : [] };
}
