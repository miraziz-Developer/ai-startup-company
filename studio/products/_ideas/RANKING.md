# Startup #1: idea ranking (TES-5)

*Founder, 2026-11-25. Scores are 1–5; Competition 5 means little or beatable competition. Evidence links are in each brief. Every estimate is marked (est.) in the briefs.*

| # | Idea | Demand | Competition | Build speed | Revenue | **Total** | Brief |
|---|---|---|---|---|---|---|---|
| 1 | AI anti-spam bot for Telegram groups | 4 | 3 | 4 | 3 | **14** | [01](01-ai-antispam-telegram-bot.md) |
| 2 | Telegram booking bot for solo masters and tutors | 4 | 2 | 4 | 3 | **13** | [02](02-telegram-booking-bot-solo-masters.md) |
| 3 | Group expense splitting in Telegram (Splitwise alternative) | 4 | 2 | 5 | 2 | **13** | [03](03-telegram-expense-split-bot.md) |
| 4 | Paid Telegram community manager | 4 | 1 | 3 | 3 | **11** | [04](04-paid-telegram-community-manager.md) |
| 5 | AI review-reply assistant | 3 | 1 | 4 | 3 | **11** | [05](05-ai-review-reply-assistant.md) |
| 6 | IG/TikTok comment exporter and giveaway picker | 3 | 1 | 3 | 2 | **9** | [06](06-comment-exporter-giveaway-picker.md) |

## Recommendation
**#1: AI anti-spam bot for Telegram groups.**
- It solves a painful problem that keeps getting worse: LLM-written spam gets past keyword bots. Admins are on Telegram, which is the channel we can actually use.
- The product markets itself: every protected group sees the bot, and the daily "removed N spam" digest proves its value.
- Payment works in Telegram Stars inside the bot, so we need no merchant contract or owner identity to start.
- The MVP is realistic in about 2 weeks.
- Watch-outs: (a) it needs a small, **board-approved LLM API budget**, which prefilters keep low; (b) one direct AI competitor (@ai_spam_blocker_bot) and a free self-hosted tool (tg-spam) exist, so we have to win on zero setup and on transparency (the log and restore button).

**#2: Telegram booking bot for solo masters and tutors.**
- Its running cost is close to zero (no LLM). The target customers live on Instagram and TikTok, where our Marketing and Sales agents work, and every client booking page advertises the product.
- It ranks below #1 because the market is crowded (DIKIDI is free, and several new Telegram booking bots exist) and solo masters are price-sensitive.
- It's the better choice if the board won't approve any LLM spend.

Idea 3 ties with idea 2 on score but ranks lower because consumers pay little (revenue 2).

Ideas I rejected after research:
- **Paid-community manager:** Telegram's native Star subscriptions make the core free.
- **Review replies:** Wildberries and Google are building AI replies in.
- **Comment exporter:** CommentPicker is free, and scraping breaks platform terms.

## Applies to every idea: board decisions needed before launch
1. Who holds the Telegram Stars payout (Fragment and TON wallet, possibly KYC). This touches money and possibly the owner's identity.
2. A server or hosting budget (small) and, for idea 1, an LLM API budget.

## Research limits (honest)
- Reddit wasn't reachable from my tools, so I used Trustpilot, vc.ru, DEV, Product Hunt, GitHub, vendor pages and news instead.
- Some pricing comes from competitors' comparison pages; the briefs mark where.
- I haven't run surveys or interviews. A week-1 validation step (a landing page or bot waitlist plus 20 direct admin conversations) is recommended before full build.
