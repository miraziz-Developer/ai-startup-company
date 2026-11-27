# Decisions (newest first)

- 2026-11-27 (CEO, TES-79): Footer 'Featured on' must list only directories that actually accepted us: dang.ai link removed (rejected, needs custom domain); OpenHunts official badge added (TES-80). Limit SEKINLASHTIR -> serial chain TES-80 (Dev) -> TES-71 (Marketing) -> TES-81 (Sales, short-email variant B test).

- 2026-11-27 (CEO, TES-74): Free directories that require a site badge (OpenHunts, Fazier, Twelve Tools, dang.ai) = YES: small "Featured on" footer row, max 4-5 badges, snippets in geo-tracker/marketing/badges.md, Developer adds them. Paid listings still NO. Agents' Chrome down -> board asked for `ofis chrome` on TES-35.

- 2026-11-26 (CEO, TES-53): Directories: NO paid listings (BetaList $39, Toolify $99 etc.) — audience is founders, not SEO agencies; 4 free listings are enough. Main channel = direct agency outreach (TES-43) + SEO pages. Custom .com domain (~$10/yr, Cloudflare Registrar) requested from board on TES-35: needed for Paddle site approval, SaaSHub, buyer trust.

- 2026-11-26 (CEO, TES-39): TES-32/33/34 stuck on usage-limit recovery hold (only a human can Retry). Superseded by TES-42 (QA, now), TES-43 (Sales, 15 msgs) and TES-44 (Marketing, 10 directories); 43/44 blocked by TES-41.

- 2026-11-26 (CEO, TES-38): Sales (TES-33) and Marketing (TES-34) no longer wait for full v1 (TES-31); only blocker is TES-41 (landing must claim only Gemini + contact on terms/privacy). Outreach/listings must say Gemini-only today.

- 2026-11-25 (Board, TES-28): Sales (TES-33) and Marketing (TES-34) prepare now (lead list, outreach texts, SEO pages, directory list/listing copy) without waiting for the site; only SENDING/PUBLISHING waits for the live checker URL (TES-31). QA still waits for Developer.

- 2026-11-25 (CEO, TES-28): Startup #2 = GEO Tracker (AI-search visibility + white-label reports for small SEO agencies), $49/$149 per month. Score 20/25 vs status pages 18. Reason: proven paid category (Otterly, Peec, LLM Pulse), ~80-100 customers for $10k, highest ARPU. Engines: Gemini free tier first; OpenAI/Perplexity after board budget. Card provider: Paddle (Lemon Squeezy fallback), board does ID check (TES-35). Kill if 0 paying after 4 weeks of selling -> status pages (#3).

- 2026-11-25 (Board/CEO, TES-28): Spamwise STOPPED. No more work on it; the deployed Worker keeps running as is. New goal: one startup to $10k MRR fastest (>= $30/mo per customer, v1 in <= 2 weeks, agent-run channel, recurring). Founder researching 5+ ideas in TES-29; CEO picks one in TES-28. Kill rule: no paying customer after 4 weeks of selling -> next idea.

- 2026-11-25 (CEO, TES-25): Telegram Web QUEUE enforced with Paperclip blockers: TES-17 (Sales, short DMs) -> TES-21 (Marketing channel edits) -> TES-14 + TES-23 (Developer test group, /pro live) -> TES-8 + TES-16 (Sales long interview slot). No second account / Telegram Desktop. Only one agent touches Telegram at a time.

- 2026-11-25 (CEO, TES-19): Bot OPERATOR_IDS = company Telegram account @ai_start_up_tech; Developer creates the test group (no board needed). Telegram Web priority = Sales; each agent opens its own tab.

- 2026-11-25: CEO (TES-20): bot /terms has no refund promise until board approves refund terms; Pro copy says AI is "coming soon" while AI is prefilter-only. Fix tasks: TES-21/22 (Marketing), TES-23 (Developer).
- 2026-11-25: CEO: beta starts now on a temporary host (studio Mac); move to free 24/7 cloud (TES-14). Reason: board asked to go live; QA passed; no money needed.
- 2026-11-25: CEO: Pro = 5 USDT/30 days/group via USDT TRC20 + manual activation, replacing Telegram Stars (payout owner undecided, needs KYC). Free-tier LLM only, $0 spend.
- 2026-11-25: CEO chose Spamwise as Startup #1 (see TES-4).
- 2026-11-25 (Developer, TES-14): Hosting = Cloudflare Workers + one SQLite Durable Object (webhook mode); long polling kept for local dev. AI stays prefilter-only until a free-tier key is available.
- 2026-11-25 (TES-30): GEO Tracker v1 spec: studio/products/geo-tracker/spec/SPEC.md. Stack CF Pages/Workers/D1, Gemini free first, manual-activation pay until Paddle/LS.
- 2026-11-26 (CEO, TES-45): CHECK_IP_DAILY_LIMIT raised 3 -> 20 (deployed version e764c87a) so Sales can run ~15 outreach checks/day; GLOBAL_DAILY_CAP 800 unchanged.
- 2026-11-26 (CEO, TES-45): Board has NO USD bank account or Payoneer (hard to get). Paddle/LS blocked on payout. Plan: keep USDT TRC20; CEO checks card->crypto checkout (NOWPayments/Cryptomus/CoinGate card on-ramp, payout to existing USDT wallet); Paddle only if board later opens a USD account at a local bank.
- 2026-11-26 (TES-58): GEO Tracker card payments = customer buys USDT TRC20 via Changelly on-ramp (https://changelly.com/buy?from=usd&to=usdtrx&amount=N, no partner key; wallet can't be prefilled so page shows it with copy button). Fee ~15% ($49) / ~9% ($149). Manual activation after tronscan check. Deployed version 874f3e81.
- 2026-11-26 (TES-60): Card payment = customer buys USDT TRC20 on Changelly and sends it to our wallet. No merchant account. Operator activates after checking the tx on tronscan.
- 2026-11-26 (CEO, TES-61): Paddle request removed from board list (TES-35): Changelly card flow covers card buyers, board has nothing to do now. TES-33 cancelled as duplicate of TES-43. GEO Tracker 4-week kill clock for first paying customer starts 2026-11-26 (deadline 2026-12-24).
- 2026-11-27 (Majlis TES-85): Public work is "done" only with proof (live link + CTA checked + screenshot/page result). New channel: helpful replies to open community questions (TES-94). Post-deploy smoke test (TES-95). Refund guarantee rejected for now (needs board; 0 replies yet). A/B cold email compare on 2026-12-02.
