import test from 'node:test';
import assert from 'node:assert/strict';
import { runPrefilters, classifyScore, hasMixedScriptWord, hasZeroWidth } from '../src/prefilter.js';

const base = { text: 'hello there', entities: [], isNew: false, isFirstMessage: false, dupCount: 0, dupGroups: 0, links: 'check', userId: 1 };
const has = (r, s) => r.reasons.some((x) => x.includes(s));

test('rule: new member + link (+35) positive/negative', () => {
  const p = runPrefilters({ ...base, isNew: true, text: 'visit https://foo.example.com now' });
  assert.equal(p.score, 35);
  assert.equal(runPrefilters({ ...base, isNew: false, text: 'visit https://foo.example.com now' }).score, 0);
  assert.equal(runPrefilters({ ...base, isNew: true, text: 'no links here' }).score, 0);
});
test('rule: invite link, mention, phone count as link-ish for new members', () => {
  for (const text of ['join t.me/+AbCdEf', 'ping @someuser_name', 'call +1 555 123 4567']) assert.ok(has(runPrefilters({ ...base, isNew: true, text }), 'new member + link'), text);
});
test('links=allow disables the link rule; links=spam is instant', () => {
  assert.equal(runPrefilters({ ...base, isNew: true, links: 'allow', text: 'https://a.example.com' }).score, 0);
  const r = runPrefilters({ ...base, isNew: true, links: 'spam', text: 'https://a.example.com' });
  assert.ok(r.instant);
});
test('rule: external forward by new member (+25)', () => {
  assert.equal(runPrefilters({ ...base, isNew: true, isForwardExternal: true }).score, 25);
  assert.equal(runPrefilters({ ...base, isNew: false, isForwardExternal: true }).score, 0);
});
test('rule: lookalike / zero-width (+30); normal RU+EN sentence is NOT flagged (AC5)', () => {
  assert.equal(runPrefilters({ ...base, text: 'Frее crypto' }).score, 30); // Cyrillic е inside Latin word
  assert.ok(hasMixedScriptWord('Frее'));
  assert.equal(runPrefilters({ ...base, text: 'hi​there' }).score, 30);
  assert.ok(hasZeroWidth('a​b'));
  assert.equal(runPrefilters({ ...base, text: 'Привет, я использую Docker и Kubernetes для деплоя' }).score, 0);
  assert.equal(runPrefilters({ ...base, text: 'Сегодня обновил iPhone и Telegram' }).score, 0);
});
test('rule: emoji flood (+15)', () => {
  assert.equal(runPrefilters({ ...base, text: '🔥🔥🔥🔥🔥🔥🔥🔥 wow' }).score, 15);
  assert.equal(runPrefilters({ ...base, text: 'nice 👍' }).score, 0);
});
test('rule: spam phrases EN and RU (+25)', () => {
  assert.equal(runPrefilters({ ...base, text: 'Earn $300 per day from home' }).score, 25);
  assert.equal(runPrefilters({ ...base, text: 'Пассивный доход' }).score, 25);
  assert.equal(runPrefilters({ ...base, text: 'Пассивный доход без вложений' }).score, 50); // 2 distinct phrases, capped at 50
  assert.equal(runPrefilters({ ...base, text: 'Anyone know a good pizza place?' }).score, 0);
});
test('rule: URL buttons and deceptive text links (+30)', () => {
  assert.equal(runPrefilters({ ...base, hasUrlButtons: true }).score, 30);
  const text = 'see google.com';
  assert.equal(runPrefilters({ ...base, text, entities: [{ type: 'text_link', offset: 4, length: 10, url: 'https://evil.example.net' }] }).score, 30);
  assert.equal(runPrefilters({ ...base, text, entities: [{ type: 'text_link', offset: 4, length: 10, url: 'https://google.com/x' }] }).score, 0);
});
test('rule: first message (+10), recent ID (+10), duplicates (+40)', () => {
  assert.equal(runPrefilters({ ...base, isFirstMessage: true }).score, 10);
  assert.equal(runPrefilters({ ...base, userId: 8_000_000_000 }).score, 10);
  assert.equal(runPrefilters({ ...base, userId: 1_000_000 }).score, 0);
  assert.equal(runPrefilters({ ...base, dupCount: 3 }).score, 40);
  assert.equal(runPrefilters({ ...base, dupGroups: 3 }).score, 40);
  assert.equal(runPrefilters({ ...base, dupCount: 2, dupGroups: 2 }).score, 0);
});
test('thresholds Normal: 29/30/69/70 (AC2)', () => {
  assert.deepEqual([29, 30, 69, 70].map((s) => classifyScore(s, 'normal')), ['clean', 'suspicious', 'suspicious', 'spam']);
});
test('thresholds Relaxed (+10) and Strict (-10)', () => {
  assert.deepEqual([39, 40, 79, 80].map((s) => classifyScore(s, 'relaxed')), ['clean', 'suspicious', 'suspicious', 'spam']);
  assert.deepEqual([19, 20, 59, 60].map((s) => classifyScore(s, 'strict')), ['clean', 'suspicious', 'suspicious', 'spam']);
});
test('each result lists human-readable reasons (AC6)', () => {
  const r = runPrefilters({ ...base, isNew: true, isFirstMessage: true, text: 'airdrop https://x.example.com' });
  assert.ok(r.reasons.length >= 3 && r.reasons.every((x) => typeof x === 'string' && x.length > 3));
});
test('perf: < 50 ms per message over 1000 messages (AC7)', () => {
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) runPrefilters({ ...base, isNew: true, isFirstMessage: true, text: `Hello ${i} friends, check https://x.example.com earn $5 per day 😀😀` });
  assert.ok((performance.now() - t0) / 1000 < 50);
});
