# Spamwise (MVP bot)

Hosted AI anti-spam bot for Telegram groups. Spec: `../spec/SPEC.md`, backlog: `../spec/BACKLOG.md`.
Zero npm dependencies: Node.js >= 24 (uses built-in `node:sqlite`, `fetch`, `node:test`).

## Run locally
```bash
cp .env.example .env      # fill BOT_TOKEN (from @BotFather); never commit .env
npm start                 # long polling, no public URL needed
```
Default config is **free**: `LLM_PROVIDER=none`, `LLM_DAILY_CAP=0`, `PAYMENTS_ENABLED=false` (no LLM, no live payments).
Bot setup in BotFather: disable privacy mode (`/setprivacy` -> Disable), add `/setcommands`: start, privacy, pro, terms, paysupport, deletedata, help.
Add-to-group deep link (pre-selects rights): `https://t.me/<bot>?startgroup=setup&admin=delete_messages+restrict_members+ban_users`.

## Test
```bash
npm test          # 70+ tests, no network (fake Telegram, fake LLM, mocked CAS/HTTP)
npm run gen-eval  # regenerate eval/eval.jsonl (synthetic, seeded)
npm run eval      # FP rate + catch rate in prefilter-only mode; add `-- --llm` for LLM mode (needs config)
```
Manual test in a Telegram group (QA): see "Manual QA steps" below.

## Config (env vars, see `.env.example`)
`BOT_TOKEN`, `LLM_PROVIDER` (`none` | `openai` = any OpenAI-compatible API | `fake` for tests), `LLM_MODEL`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_DAILY_CAP` (hard global cap per UTC day, 0 = never call),
`PAYMENTS_ENABLED`, `PRO_PRICE_STARS`, `OPERATOR_IDS` (comma list; gets `/stats`, cap warnings, `/paysupport` forwards), `DB_PATH`, `TELEGRAM_TEST_ENV`.
Per-group AI caps: Free 30/day, Pro 500/day. Adding a provider = one adapter file in `src/classifier/` exposing `complete({system,user}) -> {text,tokensIn,tokensOut}` plus a `case` in `createClassifier`; prompt, parsing and timeout are shared.

## Layout
`src/prefilter.js` rules + thresholds · `src/pipeline.js` decision flow (CAS -> prefilters -> LLM/fallback) · `src/classifier/` interface, none/fake/openai · `src/cap.js` atomic daily caps ·
`src/actions.js` delete/mute/ban · `src/adminlog.js` log DMs + restore/ban/trust · `src/dm.js` settings, /trust, /privacy, /deletedata · `src/groups.js` join/leave ·
`src/billing.js` Stars · `src/jobs.js` digest, retention, /stats · `src/bot.js` update router · `src/index.js` polling loop + timers.

## Privacy / data
SQLite file at `DB_PATH`. Clean-message text is never stored (only a 1 h hash for duplicate detection). Text of actioned/flagged messages is kept 7 days, then nulled (hourly job).
Logs contain IDs and reasons only, never message text. Removed groups: texts deleted at once, rest after 30 days. `/deletedata` (owner) erases everything.

## Payments (Telegram Stars, XTR)
Off by default: Upgrade shows "Pro is coming soon" + early list. With `PAYMENTS_ENABLED=true` a 300-star / 30-day subscription invoice link is created (`createInvoiceLink`, `subscription_period=2592000`).
Use `TELEGRAM_TEST_ENV=true` with a test-environment bot until the board approves payouts, price and terms. `/terms` is a placeholder. No refund code exists (refunds are manual, board-approved).

## Deploy (Cloudflare Workers, free plan, no card)
Live: https://spamwise.spamwise.workers.dev (webhook `/webhook`, health `/health`). One SQLite-backed Durable Object holds all data; a Cron Trigger (every minute) runs digests, and hourly jobs at minute 0.
1. `npx wrangler login` (company Google account), then `npx wrangler deploy`.
2. Secrets: `printf %s "$BOT_TOKEN" | npx wrangler secret put BOT_TOKEN`; same for `WEBHOOK_SECRET`, and `LLM_API_KEY` if an LLM is enabled. Plain vars (OPERATOR_IDS, SALES_CONTACT, LLM_*) are in `wrangler.jsonc`.
3. `BOT_TOKEN=... WEBHOOK_SECRET=... node scripts/set-webhook.mjs https://spamwise.spamwise.workers.dev/webhook`, then check `getWebhookInfo`.
Data persists across redeploys (Durable Object storage). Local dev/tests still use long polling: `npm start` (needs `deleteWebhook` first).

## Manual QA steps (prefilter-only, no LLM)
1. Create a test bot, put token in `.env`, `npm start`. Add it to a test supergroup as admin (delete + restrict/ban rights): one welcome message appears with "Open @bot".
2. Tap the button, `/start`: menu with Settings / See log / How it works.
3. From a second (non-admin) account that just joined, post `Earn $500 per day! DM me for the airdrop https://x.example.xyz`: message deleted, user muted 24 h, admin DM log with 3 buttons.
4. Tap **Not spam – restore**: user unmuted, message reposted, entry edited; tapping again does nothing. Non-admin tapping is refused.
5. Settings: change action to Delete only / strictness; next spam follows the setting. `/stats` works only for IDs in `OPERATOR_IDS`.
