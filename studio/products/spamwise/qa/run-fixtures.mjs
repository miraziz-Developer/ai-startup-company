// Usage: node qa/run-fixtures.mjs   (prints per-category FP/FN for prefilter-only and mock-LLM modes, Normal and Strict)
import fs from 'node:fs';
import { openDb, HOUR, DAY } from '../app/src/db.js';
import { decide } from '../app/src/pipeline.js';
import { noneClassifier } from '../app/src/classifier/index.js';
import { loadConfig } from '../app/src/config.js';
import { createLogger } from '../app/src/log.js';

const S = fs.readFileSync(new URL('./fixtures/qa-set.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const truth = new Map(S.map((s) => [s.text, s.label]));
// Mock LLMs: oracle = perfect (pipeline ceiling); weak = flags spam only at 0.75 when text has a link or contact ask (naive)
const mocks = {
  oracle: { name: 'mock', async classify(i) { const sp = truth.get(i.text) === 'spam'; return { verdict: sp ? 'spam' : 'not_spam', confidence: 0.95, reason: 'oracle', tokensIn: 100, tokensOut: 10, latencyMs: 1 }; } },
  allham: { name: 'mock', async classify() { return { verdict: 'not_spam', confidence: 0.95, reason: 'lazy', tokensIn: 100, tokensOut: 10, latencyMs: 1 }; } },
};
async function run(label, classifier, strictness) {
  const cfg = { ...loadConfig({ LLM_PROVIDER: 'none', LLM_DAILY_CAP: classifier === noneClassifier ? '0' : '100000' }) };
  const db = openDb(':memory:'); let now = Date.UTC(2026, 10, 25); let i = 0;
  const cas = { isBanned: async () => false }; const log = createLogger(() => {});
  const cat = {}; let tp = 0, fn = 0, fp = 0, tn = 0, llm = 0; const fps = [];
  for (const s of S) {
    now += 2 * HOUR; i++;
    const group = { chat_id: i, title: 'QA', strictness, new_window_h: 72, links: 'check', ai: 1, plan: 'free' };
    const first = { n: now, n2: now - HOUR, m: now - 3 * DAY, e: now - 20 * DAY }[s.user];
    const clean = { n: 0, n2: 1, m: 4, e: 40 }[s.user];
    const user = { first_seen: first, clean_count: clean, trusted: 0 };
    const msg = { text: s.text, entities: s.entities || [], hasUrlButtons: !!s.buttons, isForwardExternal: !!s.forward, userId: 1000 + i, displayName: 'User', isAdmin: false, isSelf: false };
    const d = await decide({ db, cfg, classifier, cas, log, now: () => now }, { group, msg, user });
    if (d.llmCalled) llm++;
    const spam = d.outcome === 'spam'; const k = `${s.label}/${s.category}`; cat[k] ??= { n: 0, wrong: 0 }; cat[k].n++;
    if (s.label === 'spam') { if (spam) tp++; else { fn++; cat[k].wrong++; } } else if (spam) { fp++; cat[k].wrong++; fps.push(`${s.text.slice(0, 70)}  [${d.reasons.join('; ')}]`); } else tn++;
  }
  console.log(`\n== ${label} / ${strictness} ==  spam=${tp + fn} ham=${fp + tn}  catch=${(100 * tp / (tp + fn)).toFixed(1)}%  FP=${(100 * fp / (fp + tn)).toFixed(2)}% (${fp}/${fp + tn})  llmCalls=${llm}`);
  for (const [k, v] of Object.entries(cat)) console.log(`  ${k.padEnd(28)} ${v.n - v.wrong}/${v.n} correct`);
  if (fps.length) console.log('  FALSE POSITIVES:\n   ' + fps.join('\n   '));
}
for (const st of ['normal', 'strict', 'relaxed']) {
  await run('prefilter-only', noneClassifier, st);
}
for (const st of ['normal', 'strict']) { await run('mock-LLM oracle', mocks.oracle, st); await run('mock-LLM lazy(all not_spam)', mocks.allham, st); }
