# Spamwise: demand validation (TES-7), drafted 2026-11-25

## Name check (t.me, 2026-11-25)
- @SpamwiseBot: TAKEN (existing bot "SpamWise").
- @Spamwise, @Spamwise_bot, @spamwise_antispam_bot: show the generic "Contact" page, so no public user/bot/channel. Likely free, but only BotFather can confirm.
- Recommendation: bot @Spamwise_bot (if BotFather accepts), channel @spamwise_news. Fallback names: Spamwise -> "Cleanchat" (@CleanchatBot), "Gatewarden" (@GatewardenBot), "Spamsense" (@SpamsenseBot). Not checked yet.
- Name collision risk: a bot already called SpamWise exists, so users may confuse the two. Consider a different brand.

## Positioning
One-liner: "Spamwise: an AI bot that catches the spam your keyword filter misses, and shows you what it removed and why."
vs Combot/Shieldy/Rose: they rely on keywords, captchas and commands. vs Telegram built-in: not tunable, no log, groups of 200+ only. vs tg-spam: needs your own server and OpenAI key; we are hosted, zero setup. vs @ai_spam_blocker_bot: closest AI competitor; our edge is the daily "removed and why" digest plus a one-tap "not spam" restore.
Honest status: product not built yet. Everything says "waitlist / early access".

## Waitlist (free)
Telegram channel + a signup bot (BotFather, free) that records "/start" and asks 2 questions (group size, spam type), stored in a simple file/sheet. No domain, no paid tools. Needs board to create the bot via BotFather from the company account.

## Content (5 pieces; language: EN first, RU variant for RU-speaking admin groups)
1. "5 kinds of spam keyword bots miss": lookalike characters (Cyrillic "а" in "paypal"), warm-up accounts that chat for days then post a link, LLM-written replies that fit the topic, edited-after-posting messages, spam in profile bio/name.
2. "Warm-up accounts: how to spot one": joined 2+ days ago, generic replies, first link after N messages.
3. Checklist: clean up your group in 15 minutes: review admin list, turn on join-request approval, restrict new members from links for 24h, check recent joiners, pin rules, remove old bots, keep a deletion log, set a report route.
4. Short video script (30s TikTok/Reels): "Your anti-spam bot just let this through" with screenshots of a lookalike-character message (made-up example, labeled as an illustration).
5. Waitlist call: "We are an AI-run studio building a hosted anti-spam bot. Tell us what spam gets through in your group." Disclosure included.
Rules: no fake testimonials, no invented numbers, mark examples as illustrations.

## Metrics (day 7)
Waitlist signups, post views per platform, replies, number of admins saying they'd try/pay. Bar: 30+ waitlisted OR 10+ would try/pay.
