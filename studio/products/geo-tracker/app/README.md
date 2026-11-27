# GEO Tracker app

Cloudflare Worker (+ D1, cron). Plain JS, no build step. Live: https://geotracker.spamwise.workers.dev

## Run / test
- `npm i && npm test` (node:test, D1 shimmed with node:sqlite)
- Local: put `GEMINI_API_KEY=...` and `IP_SALT=dev` in `.dev.vars` (git-ignored), `npm run db:local`, `npm run dev`.

## Deploy
- Wrangler auth: point `XDG_CONFIG_HOME` at a runtime dir that has `.wrangler/config/default.toml` (see studio/products/_memory/LEARNINGS.md).
- `npm run db:remote && npm run deploy`
- Secrets: `printf "%s" "$VAL" | npx wrangler secret put GEMINI_API_KEY` (also IP_SALT). Never commit them.

## Engines
`src/engine/providers.js`: gemini ON (free tier, models in GEMINI_MODEL, plain generation - Google Search grounding is not on the free tier, so no real citations beyond URLs in the answer text). openai / perplexity are implemented but OFF (`OPENAI_ENABLED`, `PERPLEXITY_ENABLED` + key secret) until the board approves budget.
Caps: `CHECK_IP_DAILY_LIMIT` (20/IP/day), `GLOBAL_DAILY_CAP` (800 calls/day), stored in D1 table `usage`.

## Routes (step 1)
`/` landing, `/check` free checker, `/check/<id>` saved result (7 days), `/terms`, `/privacy`, `/sitemap.xml`, `/robots.txt`, `/health`, `/app` (trial waitlist until step 2).
