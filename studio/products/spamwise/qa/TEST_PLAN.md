# Spamwise QA: test plan (TES-10)

Scope: MVP backlog B-01..B-16 (spec/BACKLOG.md). Environment: Node 26, no network, fake Telegram + fake/mock LLM. No real bot token exists yet, so live-Telegram steps are marked **MANUAL (needs token)**.

## Layers
1. **Developer unit/integration suite** (`node --test app/test/*.test.js`, 72 tests): re-run on every build. Maps 1:1 to ACs (test names carry the AC id).
2. **QA fixtures** `qa/fixtures/qa-set.jsonl` (176 synthetic labelled messages, builder `qa/build-fixtures.mjs`) and runner `node qa/run-fixtures.mjs` (FP/FN per category; prefilter-only; mock LLM oracle = pipeline ceiling; mock LLM lazy = floor; Normal/Strict/Relaxed).
3. **QA E2E scenarios** `node --test qa/e2e.test.mjs` on the fake-Telegram harness: join -> detect -> act -> log -> restore -> ban/trust -> digest -> Stars, plus edge cases.
4. **MANUAL (needs token)**: private test group with a second account; steps in app/README "Manual QA steps" plus the extra checks below.

## AC mapping
| Item | Automated by | Manual (token) |
|---|---|---|
| B-01 skeleton/config/storage | dev tests (AC2-6); **`npm test`/`npm start` must work (AC1)** | start with real token |
| B-02 join/register | admin.test (AC1-6) | AC7 deep-link rights pre-selected |
| B-03 prefilter | prefilter.test, qa fixtures | - |
| B-04 CAS | admin.test, pipeline.test | real CAS API reachable |
| B-05 classifier iface | llm.test | - |
| B-06 daily cap | llm.test | warn80 DM |
| B-07 fallback | pipeline.test; full flow in e2e | - |
| B-08 actions | pipeline.test; e2e | real delete/mute/ban/24h expiry, admin immunity, channel sender |
| B-09 log/restore | admin.test; e2e | button taps in real DM |
| B-10 DM settings | admin.test | RU/EN real clients |
| B-11 digest | admin.test | real hour/tz |
| B-12 retention/privacy | admin.test | - |
| B-13 Stars | admin.test; e2e | test-env invoice + payment |
| B-14 stats | admin.test | - |
| B-15 eval set | `npm run eval`, qa fixtures | - |
| B-16 removal feedback | implemented in dm.js, no dedicated automated test (gap) | - |

## Release gates
- FP (prefilter-only) <= 2% on app/eval and on qa set; catch >= 60% on eval set (SPEC section 8).
- 72 h soak in 2 groups without a crash: needs token and hosting, MANUAL.
- Regression checklist: `qa/REGRESSION.md`.
