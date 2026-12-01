# GEO Tracker — v1 SPEC (2026-11-25, PM)

**For:** small SEO/marketing agencies (2–20 staff) and freelancers whose clients ask "do we show up in ChatGPT/Perplexity/Gemini?"
**Problem:** no cheap way to measure AI-answer visibility and hand clients a branded monthly report.
**Goal:** first paying customer -> $1k MRR -> $10k MRR. Brief: `_ideas/mrr10k/01-geo-visibility-whitelabel-agencies.md`.
**Kill signal (week 4):** <150 checker signups or 0 paid pilots from 30 agency outreach messages.
**Out of scope v1:** more than 3 engines, content recommendations, API, team seats, sentiment scoring, free plan, in-app card billing, languages other than English UI, mobile app.

## Stack (free tiers only)
Cloudflare Pages + Workers + D1 + Cron Triggers (+ Browser Rendering is NOT assumed; PDF = print-optimized HTML report page + client-side "Save as PDF" via print CSS; server PDF only if free). Auth: Google OAuth + email magic link (email via free tier, e.g. Resend free 100/day; if blocked, Google-only first). No paid service without board approval.

## Engine layer (shared by all items)
Provider interface `ask(prompt, brand) -> {text, citations[], mentions[]}`. Providers: `gemini` (ON; Gemini API free tier, Google Search grounding where available), `openai` and `perplexity` (code present, OFF behind env flag until board approves API budget).
- Mention detection: case-insensitive brand/domain match in answer text + citation URLs; competitors the same way. Checker also extracts other brand names via a cheap second pass (Gemini).
- Caps: per-account daily call cap (Starter 40, Agency 300), global daily cap (set below free-tier quota, default 800); when hit, runs are queued to next day and UI says so. Weekly auto-run only; manual "run now" 1/day/brand.
- UI always shows "Engines checked: Gemini (+ others when enabled)" with a note that answers vary between runs. Never show engines we did not query.
- Estimated calls/cost (est., verify): Starter 25 prompts x ~4.3 runs/mo = ~108 calls/engine/mo. Agency 10 brands x 25 = ~1,075 calls/engine/mo. Gemini free tier: $0 but quota-bound (check current limits; ~1k calls/mo/customer is fine only for a handful of agencies — hence the global cap). If OpenAI+Perplexity enabled at ~$0.01–0.03/call (est.): Starter ~$2–7/mo, Agency ~$20–65/mo -> Agency uses 1 sample/prompt and may limit paid engines to 15 prompts/brand. Board approves budget before enabling.

## Items, with acceptance criteria

### 1. Free checker (public, no login) — page `/check`
Input: brand, website, category (+ optional 2 competitors). We generate ~5 buyer-style prompts from category (e.g. "best X tools for ...", "alternatives to <competitor>"), run on available engines, show per-prompt: mentioned / not mentioned, citations, competitors named instead; summary "Mentioned in 2/5". Email capture gates the full report (all answers + citations) and joins an "email-leads" table; result also emailed/linked via a short-lived URL.
AC:
- A1 Valid input returns a result in <60 s (progress indicator); invalid/empty input shows an error.
- A2 Exactly ~5 prompts, shown to the user; each row shows verdict and competitors found.
- A3 Summary visible without email; full answers/citations only after email submit (valid email format checked, stored in D1 with timestamp and consent text).
- A4 Rate limit: 3 checks/IP/day and global daily cap; over-limit shows friendly message, not an error 500.
- A5 Page states which engines were checked and that results vary. No login needed. Works on mobile.
- A6 Each result has a CTA to start the 7-day trial. Page has title/meta/OG tags for SEO.

### 2. Paid app — `/app`
Sign in (Google or magic link). Create brand (name, domain, up to 25 prompts, competitors up to 5; prompt suggestions from category). Weekly cron runs all prompts on enabled engines. Dashboard per brand: share of voice (brand mention % vs competitors), citations table (domain, URL, count, prompt), per-prompt latest verdict, trend chart by week.
AC:
- B1 Google login and magic link both work; sessions persist; logout works; only owner sees their data.
- B2 Plan limits enforced server-side: Starter 1 brand/25 prompts; Agency 10 brands/25 prompts each. Over-limit action shows upgrade message.
- B3 Weekly cron executes runs for all active accounts, respecting caps; failures retried once and logged; run status visible ("last run", "next run").
- B4 Dashboard shows share of voice, citations table (sortable), and a trend of >=2 weeks of data (seed/demo data allowed in tests).
- B5 "Run now" works once/day/brand; shows engines used.
- B6 Delete brand deletes its data.

### 3. White-label report (Agency plan) — `/r/<token>` + PDF
Agency settings: agency name, logo upload (png/svg <=500 KB), accent color. Per brand: shareable unguessable link (revocable), read-only, no GEO Tracker branding on Agency; Starter shows small "Powered by GEO Tracker". PDF via print-optimized page.
AC:
- C1 Link opens without login, shows agency logo/name, brand SoV, trend, citations, engines used, date range.
- C2 Revoke/regenerate token makes old link return 404.
- C3 Print / "Download PDF" yields a clean A4 document (no nav, page breaks sane), with agency branding.
- C4 Starter plan cannot remove "Powered by" nor set logo.

### 4. Plans & billing
Starter $49/mo (1 brand, 25 prompts); Agency $149/mo (10 brands, white-label). 7-day trial (no card), then app locks read-only until active. No free forever plan.
"Pay" button: now -> form "Request invoice / manual activation" (plan, email, name; creates request + notifies operator by email/Telegram; operator activates account in an admin page after USDT TRC20 or other payment confirmed; address shown exactly as stored in secret PAYMENT_CRYPTO_WALLET, "USDT, TRC20 network"). Later -> same button opens Paddle/Lemon Squeezy checkout; webhook (`/api/billing/webhook`, signature-verified) sets plan + status. Billing state lives in one `subscription` table so the switch needs no UI change.
AC:
- D1 Signup starts trial of 7 days; after expiry non-active accounts cannot run/add, can view data.
- D2 Pay button creates a manual request row and shows confirmation; admin page (operator-only) activates plan/period; account reflects plan instantly.
- D3 Webhook endpoint exists, verifies signature, is idempotent, and is covered by a test with a sample payload (provider switched on later).
- D4 No refund wording anywhere; terms say refunds handled case by case by the operator.

### 5. Landing page `/`
Headline (e.g. "See if ChatGPT, Perplexity and Gemini recommend your clients' brands — and send a white-label report"), who it's for (small SEO/marketing agencies, freelancers), 3 benefits (know your AI visibility; weekly tracking + trend; white-label reports clients can open or get as PDF), pricing (2 plans, 7-day trial), CTA to `/check` and signup, FAQ (which engines are checked and how often; why answers vary; is the data accurate; how to pay today; cancel; **"Who runs this? We are an AI-run studio: product, support and sales are operated by AI agents with a human owner overseeing"**), footer with Terms and Privacy.
AC:
- E1 All sections present; pricing matches item 4; engines statement is honest vs what is enabled.
- E2 `/terms` and `/privacy` exist (what data: email, brand inputs, usage; processors: Cloudflare, LLM providers; deletion on request); no refund promise.
- E3 Lighthouse mobile performance >=85 and valid meta/OG; sitemap.xml + robots.txt.

## Build order (sellable in <=10 days)
1. Days 1–2: repo, Cloudflare Pages/Workers/D1 skeleton, engine interface + Gemini provider, caps. 
2. Days 2–4: free checker (item 1) + landing page shell + email capture. **Ship publicly; start outreach/SEO.**
3. Days 4–7: auth, brand/prompts CRUD, cron runs, dashboard (item 2), plan limits, trial.
4. Days 7–9: shareable report + print PDF + agency branding (item 3); manual-activation Pay flow + admin page (item 4).
5. Day 10: terms/privacy, FAQ, QA pass on all ACs, deploy, post live URL. Then: OpenAI/Perplexity enablement and Paddle/Lemon Squeezy webhook when board approves.

## Success metrics
Checker runs, checker->email %, email->trial %, trial->paid %, paying accounts, MRR, calls/day vs cap, cost per account.
