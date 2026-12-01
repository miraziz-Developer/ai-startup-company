// Runs the detection pipeline over eval/eval.jsonl. Usage: npm run eval [-- --llm]
// Prefilter-only is always run. With LLM_PROVIDER/LLM_API_KEY/LLM_DAILY_CAP configured, pass --llm to also run LLM mode.
import fs from 'node:fs';
import { HOUR } from '../src/db.js';
import { openDb } from '../src/db-node.js';
import { decide } from '../src/pipeline.js';
import { noneClassifier, createClassifier } from '../src/classifier/index.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/log.js';

const samples = fs.readFileSync(new URL('./eval.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const cfgBase = loadConfig();

async function run(label, classifier, cfg) {
  const db = openDb(':memory:'); let now = Date.UTC(2026, 10, 25);
  const cas = { isBanned: async () => false }; const log = createLogger(() => {});
  let tp = 0, fn = 0, fp = 0, tn = 0; const misses = [], falsePos = [];
  let i = 0;
  for (const s of samples) {
    now += 2 * HOUR; i++;
    const group = { chat_id: i, title: 'Eval', strictness: 'normal', new_window_h: 72, links: 'check', ai: 1, plan: 'free' };
    const user = { first_seen: s.new_member ? now : now - 10 * 24 * HOUR, clean_count: s.first_message ? 0 : 1, trusted: 0 };
    const msg = { text: s.text, entities: [], hasUrlButtons: s.buttons, isForwardExternal: s.forward, userId: 1000 + i, displayName: 'User', isAdmin: false, isSelf: false };
    if (!s.first_message && s.new_member) user.clean_count = 1;
    const d = await decide({ db, cfg, classifier, cas, log, now: () => now }, { group, msg, user });
    const spam = d.outcome === 'spam';
    if (s.label === 'spam') (spam ? tp++ : (fn++, misses.push(s.text))); else (spam ? (fp++, falsePos.push(s.text)) : tn++);
  }
  const catchRate = (100 * tp) / (tp + fn), fpRate = (100 * fp) / (fp + tn);
  console.log(`\n[${label}] spam=${tp + fn} ham=${fp + tn}  catch=${catchRate.toFixed(1)}%  FP=${fpRate.toFixed(2)}%`);
  if (process.env.VERBOSE) { console.log('FP:', falsePos); console.log('missed (sample):', misses.slice(0, 15)); }
  return { catchRate, fpRate };
}

const pre = await run('prefilter-only', noneClassifier, { ...cfgBase, llmDailyCap: 0 });
console.log(`Launch gate (prefilter-only): FP <= 2% and catch >= 60%  ->  ${pre.fpRate <= 2 && pre.catchRate >= 60 ? 'PASS' : 'FAIL'}`);
if (process.argv.includes('--llm')) {
  if (cfgBase.llmProvider === 'none' || cfgBase.llmDailyCap <= 0) console.log('\nLLM mode skipped: set LLM_PROVIDER, LLM_API_KEY, LLM_MODEL and LLM_DAILY_CAP > 0 (needs board approval).');
  else { const llm = await run(`llm:${cfgBase.llmProvider}`, await createClassifier(cfgBase), cfgBase); console.log(`Launch gate (LLM): FP <= 1% and catch >= 85%  ->  ${llm.fpRate <= 1 && llm.catchRate >= 85 ? 'PASS' : 'FAIL'}`); }
}
