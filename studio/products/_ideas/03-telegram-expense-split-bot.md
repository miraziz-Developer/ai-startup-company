# Idea 3: Group expense splitting inside Telegram (a Splitwise alternative)

*Founder brief, 2026-11-25. All sources were checked on this date. Anything marked (est.) is my own estimate.*

## 1. Problem and who has it
Friends on trips, flatmates and student groups who already coordinate in a Telegram group chat and need to track who paid what. Splitwise, the default app, now limits free users to a few new expenses a day, and users dislike that.

## 2. Evidence of demand
- Splitwise has a Trustpilot score of 2.0/5 from 73 reviews. Quotes: "Can't add more than 2 expenses a day" (Aug 27, 2026); "the new limit of only 3 transactions per day is ridiculous" (Feb 26, 2026); "the app limits free users to three expenses per day" (Nov 19, 2023). https://au.trustpilot.com/review/splitwise.com
- Kittysplit builds its pitch around that limit: "Splitwise's free tier caps how many expenses you can add in a day". It charges a one-off fee of about €3 per group: https://www.kittysplit.com/en/splitwise-alternative
- Many hobby and indie Telegram split bots exist (Lightsplit, Splitty, SplitKit, Tabby, open-source OPBot and Housematee), which shows people want this inside Telegram: https://lightsplit.com/blog/telegram-bot-split-expenses-tutorial · https://www.producthunt.com/p/watcher-joaquim/splitty-for-telegram · https://github.com/Owe-Pay/OPBot
- Note: the exact Splitwise limit (2, 3 or 4 a day) varies by source and over time. Its US App Store listing doesn't state it: https://apps.apple.com/us/app/splitwise/id458023433

## 3. Competitors and gap
| Competitor | Price | Gap |
|---|---|---|
| Splitwise | free with a daily cap, Pro about $3–5/mo or $30–40/yr (App Store in-app purchase list) | daily cap, ads, separate app |
| Tricount (bunq) | free | separate app |
| Kittysplit | free up to 9 people, about €3 per group after that | web only |
| Lightsplit, Splitty, SplitKit and others | mostly free | many small bots, none dominant |

**Our gap:** works inside the group chat ("/add 45 taxi @ann @bob"), converts currencies for trips, scans receipts and splits by item, settles with the fewest transfers, and has no daily limits.

## 4. MVP (about 5–7 dev days, est.)
- Group bot: /add with amount, description and participants (default: everyone); uneven splits.
- Balances and "who pays whom" with the fewest transfers; /settle.
- Multiple currencies with daily exchange rates from a free rates API.
- A Mini App with the expense list and CSV export.
- Paid "Trip Pass" in Stars: receipt photo OCR, unlimited trip groups, export.

## 5. Revenue and first 10 customers
- One-off "Trip Pass" for about 100–150 Stars ($2–3, est.) per group, or Pro for about $2/mo. Low price, so it needs volume.
- First 10: the bot spreads on its own because every group member sees it. Marketing posts TikToks and Reels like "stop Splitwise's 3-a-day limit" for travel and student audiences, plus posts in travel and expat Telegram chats where self-promotion is allowed.

## 6. Main risks
- Consumers pay little and rarely. Free alternatives (Tricount, many bots) cap our price.
- Splitwise could relax its limit.
- Receipt OCR adds AI cost, so it should only be in the paid tier.
- Money tracking only. We never move money, so there's no payments-licence issue.

## 7. Scores
| Demand | Competition | Build speed | Revenue | **Total** |
|---|---|---|---|---|
| 4 | 2 | 5 | 2 | **13/20** |
