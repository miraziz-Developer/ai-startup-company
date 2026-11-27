// Hard daily LLM cap: global + per group. Counters persisted in SQLite, reserved atomically BEFORE a call.
import { tx, dayKey, kvGet, kvSet } from './db.js';

export function groupCap(cfg, plan) { return plan === 'pro' ? cfg.proGroupLlmCap : cfg.freeGroupLlmCap; }

/** Returns { ok, reason?, warn80? }. Atomic: node:sqlite is synchronous and we use an IMMEDIATE transaction. */
export function reserve(db, cfg, { chatId, plan, now }) {
  const day = dayKey(now);
  return tx(db, () => {
    if (cfg.llmDailyCap <= 0) return { ok: false, reason: 'cap_zero' };
    const get = db.prepare('SELECT n FROM llm_counters WHERE day=? AND scope=?');
    const g = get.get(day, 'global')?.n ?? 0;
    const c = get.get(day, String(chatId))?.n ?? 0;
    if (g >= cfg.llmDailyCap) return { ok: false, reason: 'global_cap' };
    if (c >= groupCap(cfg, plan)) return { ok: false, reason: 'group_cap' };
    const up = db.prepare('INSERT INTO llm_counters(day,scope,n) VALUES(?,?,1) ON CONFLICT(day,scope) DO UPDATE SET n=n+1');
    up.run(day, 'global'); up.run(day, String(chatId));
    let warn80 = false;
    if (g + 1 >= Math.ceil(cfg.llmDailyCap * 0.8) && kvGet(db, `warn80:${day}`) !== '1') { kvSet(db, `warn80:${day}`, '1'); warn80 = true; }
    return { ok: true, warn80 };
  });
}

export function recordCall(db, { now, chatId, provider, tokensIn = 0, tokensOut = 0, latencyMs = 0, verdict = null }) {
  db.prepare('INSERT INTO llm_calls(ts,day,chat_id,provider,tokens_in,tokens_out,latency_ms,verdict) VALUES(?,?,?,?,?,?,?,?)')
    .run(now, dayKey(now), chatId, provider, tokensIn, tokensOut, latencyMs, verdict);
}

export function usedToday(db, chatId, now) {
  return db.prepare('SELECT n FROM llm_counters WHERE day=? AND scope=?').get(dayKey(now), chatId == null ? 'global' : String(chatId))?.n ?? 0;
}
