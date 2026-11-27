import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeEnv, CHAT, OWNER, USER, SPAM } from './helpers.js';
import { buildInput, buildPrompt, isSpamVerdict, parseResult } from '../src/classifier/prompt.js';
import { makeClassifier, createFake, noneClassifier } from '../src/classifier/index.js';
import { openaiAdapter } from '../src/classifier/openai.js';
import { reserve, usedToday } from '../src/cap.js';
import { openDb } from '../src/db-node.js';
import { loadConfig } from '../src/config.js';

// A "suspicious" message for a new member: link (35) + first message (10) = 45
const SUSP = 'check this out https://x.example.com';

async function setup(opts) {
  const e = makeEnv(opts); await e.join(); await e.memberJoin(USER); return e;
}

test('LLM_PROVIDER=none makes zero network calls; 100 suspicious messages use fallback (B-05 AC2)', async () => {
  const realFetch = globalThis.fetch; let netCalls = 0;
  globalThis.fetch = () => { netCalls++; throw new Error('network blocked'); };
  try {
    const e = await setup({ llm: 'none', cap: 1000 });
    for (let i = 0; i < 100; i++) await e.msg(USER, `${SUSP}/${i}`);
    assert.equal(netCalls, 0);
    assert.equal(e.db.prepare('SELECT COUNT(*) c FROM llm_calls').get().c, 0);
  } finally { globalThis.fetch = realFetch; }
});

test('fake provider: spam / not_spam decide; invalid JSON, timeout, error -> fallback (B-05 AC3)', async () => {
  const e = await setup({ llm: 'fake', cap: 100 });
  e.classifier.script({ verdict: 'spam', confidence: 0.93, reason: 'scam' });
  await e.msg(USER, SUSP); assert.equal(e.of('deleteMessage').length, 1);
  e.clear(); e.classifier.script({ verdict: 'not_spam', confidence: 0.99 });
  await e.msg(USER, `${SUSP}/2`); assert.equal(e.of('deleteMessage').length, 0);
  for (const bad of ['invalid_json', 'timeout', 'error']) {
    e.clear(); e.classifier.script(bad);
    await e.msg(USER, `${SUSP}/${bad}`);
    assert.equal(e.of('deleteMessage').length, 0, bad); // 45 < 50 => fallback clean
  }
  assert.ok(e.logs.some((l) => l.includes('llm_failed')));
});

test('confidence thresholds per strictness (B-05 AC5)', () => {
  const r = (c) => ({ verdict: 'spam', confidence: c });
  assert.equal(isSpamVerdict(r(0.7), 'normal'), true); assert.equal(isSpamVerdict(r(0.69), 'normal'), false);
  assert.equal(isSpamVerdict(r(0.6), 'strict'), true); assert.equal(isSpamVerdict(r(0.59), 'strict'), false);
  assert.equal(isSpamVerdict(r(0.8), 'relaxed'), true); assert.equal(isSpamVerdict(r(0.79), 'relaxed'), false);
  assert.equal(isSpamVerdict({ verdict: 'not_spam', confidence: 1 }, 'normal'), false);
});

test('LLM input: no IDs/phones, text truncated at 1000 chars (B-05 AC4)', async () => {
  const input = buildInput({ text: 'call +1 555 123 4567 ' + 'a'.repeat(2000), displayName: 'Bob +79991234567', isNew: true, reasons: ['r'], groupTitle: 'G' });
  assert.equal(input.text.length <= 1000, true);
  const { user, system } = buildPrompt(input);
  assert.ok(!/555 123 4567|79991234567/.test(user + system)); assert.ok(user.includes('[phone]'));
  const e = await setup({ llm: 'fake', cap: 10 });
  let seen = null; const orig = e.classifier.classify;
  e.app.classifier = { name: 'fake', classify: (i) => { seen = i; return orig(i); } };
  await e.msg(USER, `${SUSP} 12345678901`);
  assert.ok(seen);
  assert.deepEqual(Object.keys(seen).sort(), ['displayName', 'groupTitle', 'isNew', 'reasons', 'text']); // no ID fields at all
  assert.ok(!JSON.stringify(seen).includes('12345678901'));
});

test('parseResult rejects malformed output', () => {
  for (const bad of ['', 'nope', '{"verdict":"maybe","confidence":1}', '{"verdict":"spam","confidence":2}']) assert.throws(() => parseResult(bad));
  assert.equal(parseResult('```json\n{"verdict":"spam","confidence":0.8,"reason":"x"}\n```').verdict, 'spam');
});

test('daily cap 0 => no call ever (B-06 AC1)', async () => {
  const e = await setup({ llm: 'fake', cap: 0 });
  for (let i = 0; i < 5; i++) await e.msg(USER, `${SUSP}/${i}`);
  assert.equal(e.classifier.calls, 0);
});

test('global cap refuses at the limit; resets next UTC day (B-06 AC1/AC5)', () => {
  const db = openDb(':memory:'); const cfg = loadConfig({ LLM_DAILY_CAP: '3' });
  const t0 = Date.UTC(2026, 10, 25, 23, 59);
  const res = [1, 2, 3, 4].map((i) => reserve(db, cfg, { chatId: i, plan: 'pro', now: t0 }).ok);
  assert.deepEqual(res, [true, true, true, false]);
  assert.equal(reserve(db, cfg, { chatId: 1, plan: 'pro', now: t0 + 2 * 60_000 }).ok, true); // 00:01 next day
});

test('per-group caps: Free 30, Pro 500 (B-06 AC2)', () => {
  const db = openDb(':memory:'); const cfg = loadConfig({ LLM_DAILY_CAP: '10000' }); const now = Date.now();
  for (let i = 0; i < 30; i++) assert.equal(reserve(db, cfg, { chatId: 1, plan: 'free', now }).ok, true);
  assert.equal(reserve(db, cfg, { chatId: 1, plan: 'free', now }).ok, false);
  for (let i = 0; i < 500; i++) assert.equal(reserve(db, cfg, { chatId: 2, plan: 'pro', now }).ok, true);
  assert.equal(reserve(db, cfg, { chatId: 2, plan: 'pro', now }).reason, 'group_cap');
});

test('counters survive restart (B-06 AC3)', () => {
  const file = `/tmp/spamwise-cap-${process.pid}.db`;
  const cfg = loadConfig({ LLM_DAILY_CAP: '100' }); const now = Date.now();
  let db = openDb(file);
  for (let i = 0; i < 10; i++) reserve(db, cfg, { chatId: 1, plan: 'pro', now });
  db.close(); db = openDb(file);
  reserve(db, cfg, { chatId: 1, plan: 'pro', now });
  assert.equal(usedToday(db, null, now), 11); db.close();
});

test('50 concurrent suspicious messages with cap 10 => exactly 10 calls (B-06 AC4)', async () => {
  const e = await setup({ llm: 'fake', cap: 10, extra: { freeGroupLlmCap: 1000 } });
  const users = Array.from({ length: 50 }, (_, i) => 2000 + i);
  for (const u of users) await e.memberJoin(u);
  await Promise.all(users.map((u) => e.msg(u, `${SUSP}/${u}`)));
  assert.equal(e.classifier.calls, 10);
  assert.equal(usedToday(e.db, null, e.clock.t), 10);
  assert.equal(e.db.prepare('SELECT COUNT(*) c FROM llm_calls').get().c, 10);
});

test('80% warning goes to operators once per day (B-06 AC6)', async () => {
  const e = await setup({ llm: 'fake', cap: 10, extra: { freeGroupLlmCap: 1000 } });
  e.db.prepare('INSERT INTO dm_users(user_id,started_at,lang) VALUES(77,0,?)').run('en');
  for (let i = 0; i < 10; i++) { await e.memberJoin(3000 + i); await e.msg(3000 + i, `${SUSP}/${i}`); }
  assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === 77 && c.params.text.includes('80%')).length, 1);
});

test('each call stores tokens, latency, provider without text (B-06 AC7)', async () => {
  const e = await setup({ llm: 'fake', cap: 10 });
  e.classifier.script({ verdict: 'not_spam', confidence: 0.9 });
  await e.msg(USER, SUSP);
  const row = e.db.prepare('SELECT * FROM llm_calls').get();
  assert.equal(row.provider, 'fake'); assert.equal(row.tokens_in, 100); assert.equal(row.tokens_out, 20); assert.ok(row.latency_ms >= 0);
  assert.ok(!Object.values(row).some((v) => typeof v === 'string' && v.includes('x.example.com')));
});

test('Free group over its AI limit gets decided without AI (call 31 -> fallback)', async () => {
  const e = await setup({ llm: 'fake', cap: 1000 });
  for (let i = 0; i < 31; i++) { await e.memberJoin(4000 + i); await e.msg(4000 + i, `${SUSP}/${i}`); }
  assert.equal(e.classifier.calls, 30);
});

test('OpenAI-compatible adapter against a mocked HTTP server (B-05 AC6)', async () => {
  let got;
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
      got = { auth: req.headers.authorization, body: JSON.parse(b), url: req.url };
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: '{"verdict":"spam","confidence":0.95,"reason":"scam"}' } }], usage: { prompt_tokens: 42, completion_tokens: 7 } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${srv.address().port}/v1`;
    const c = makeClassifier('openai', openaiAdapter({ llmApiKey: 'test-key', llmModel: 'm', llmBaseUrl: base }), { timeoutMs: 2000 });
    const out = await c.classify(buildInput({ text: 'hi', displayName: 'A', isNew: true, reasons: [], groupTitle: 'G' }));
    assert.equal(out.verdict, 'spam'); assert.equal(out.tokensIn, 42); assert.equal(got.url, '/v1/chat/completions'); assert.equal(got.auth, 'Bearer test-key');
  } finally { srv.close(); }
  assert.throws(() => openaiAdapter({ llmApiKey: '', llmModel: '' }));
});

test('none classifier throws Unavailable without network', async () => {
  await assert.rejects(noneClassifier.classify({}), /unavailable/);
});
