import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('eval set has >=200 spam and >=200 ham, EN and RU, each with a source (B-15 AC1)', () => {
  const rows = fs.readFileSync(new URL('../eval/eval.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  for (const label of ['spam', 'ham']) { assert.ok(rows.filter((r) => r.label === label).length >= 200); for (const lang of ['en', 'ru']) assert.ok(rows.some((r) => r.label === label && r.lang === lang)); }
  assert.ok(rows.every((r) => r.source));
});
