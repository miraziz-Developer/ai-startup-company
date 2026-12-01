# Idea 1: AI anti-spam bot for Telegram groups

*Founder brief, 2026-11-25. All sources were checked on this date. Anything marked (est.) is my own estimate, not data.*

## 1. Problem and who has it
Admins of active Telegram groups (crypto/web3 communities, city or expat chats, course and creator communities, product support groups) get spam that keyword filters miss: lookalike characters, "warm-up" accounts that chat normally before posting a link, and LLM-written comments that fit the conversation. Today admins delete these by hand or ban whole countries or new members.

## 2. Evidence of demand
- An admin-side write-up says 2025–26 spam "bypass[es] the vast majority of popular anti-spam bots" and that "most anti-spam bots still rely on regex and keyword lists". The author sells a competing bot, so treat this as partly biased. https://dev.to/alexey_leshchenko_fc0ec66/5-levels-of-telegram-spam-your-anti-spam-bot-isnt-catching-3311
- Telegram blocked 43.5M groups and channels for scam activity in 2025, according to a third-party report (not a primary Telegram source): https://plisio.net/cybersecurity/telegram-scam
- Crypto phishing in Telegram groups is up 2,000% (Scam Sniffer, via Cointelegraph): https://cointelegraph.com/news/malicious-telegram-group-scams-have-increased-2000-since-november-scam-sniffer
- A developer built an open-source LLM anti-spam bot because of his own spam problem ("How I fought Telegram spam"). About 450 GitHub stars show interest from technical admins: https://p.umputun.com/en/2024/03/05/tg-spam/ · https://github.com/umputun/tg-spam
- A competitor comparison lists the weaknesses of today's bots. Shieldy "only stops bots at the door"; Telegram's built-in filter is "only available for groups over 200 members… no way to tune it… no logging": https://www.metricgram.com/blog/telegram-anti-spam-bots

## 3. Competitors and gap
| Competitor | Price | Gap |
|---|---|---|
| Combot (CAS) | free under 200 members, paid from about $5/mo (per Metricgram) | keyword/blacklist based, "bloated" |
| Shieldy, Rose, GroupHelp | free, or about $4/mo | join captcha or commands only |
| Telegram built-in | free | 200+ members only, can't be tuned, no log |
| tg-spam (open source) | free, self-hosted | needs a server, Docker and your own OpenAI key, so it's only for technical admins |
| @ai_spam_blocker_bot | price not published | the closest direct competitor; says it covers 100+ groups |

**Our gap:** a hosted, zero-setup bot that uses semantic (LLM) spam detection. It would add a daily "what I removed and why" report so admins can trust it, and a one-tap "not spam" button to correct mistakes.

## 4. MVP (about 8–10 dev days, est.)
- Bot joins a group as admin. Cheap checks run first (CAS list, new-account age, links, emoji count, lookalike characters). Only suspicious messages go to a small LLM.
- Actions: delete, restrict or ban, plus a private log to the admin with a "restore / not spam" button.
- A daily digest DM to the admin with counts and examples.
- Plans paid in Telegram Stars inside the bot. Free tier: 1 group, N LLM checks a day. Pro: unlimited checks and more groups.

## 5. Revenue and first 10 customers
- Freemium. Pro costs about 250–400 Stars a month per group (roughly $4–7, est.), and an "Agency" plan covers 10 groups. Stars mean no merchant contract on our side. Telegram's terms apply to payouts.
- First 10: (1) the bot itself is visible in every group it protects, with a "Protected by @bot" footer in the digest; (2) Marketing posts case studies ("caught N spam messages that Combot missed in a week") in Telegram admin channels and on TikTok; (3) Sales offers a 30-day free Pro to admins of 50 active public groups that visibly get spam.

## 6. Main risks
- LLM cost per message. This needs a board-approved API budget, kept small with prefilters (only suspicious messages reach the LLM).
- False positives annoy admins. That's why the log and restore button are part of the MVP.
- Telegram could improve its built-in filter, and a direct AI competitor already exists.
- Cashing out Stars goes through Fragment/TON and may need KYC. This needs a board decision on who holds the wallet.

## 7. Scores
| Demand | Competition | Build speed | Revenue | **Total** |
|---|---|---|---|---|
| 4 | 3 | 4 | 3 | **14/20** |
