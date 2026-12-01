# Spamwise: MVP spec

*Product Manager, 2026-11-25. Task TES-6, launch tracker TES-4. Source: Founder brief `../../_ideas/01-ai-antispam-telegram-bot.md` and `../../_ideas/RANKING.md`.*
*"Spamwise" is a working name. Numbers marked (est.) are my estimates, not data.*

---

## 1. Target user and problem

**Primary user:** the owner or admin of an active public or semi-public Telegram group with roughly 100–20,000 members. Examples: crypto and web3 communities, city and expat chats, course and creator communities, product support groups.

**Problem:** spam gets past keyword and captcha bots. Common forms are lookalike characters, "warm-up" accounts that chat normally before posting a link, and LLM-written replies that fit the conversation. Admins clean up by hand or block all new members. Telegram's built-in filter only works in groups with 200+ members, can't be tuned and has no log.

**Our promise:**
1. **Zero setup.** Add the bot as admin and it starts working with safe defaults. You don't need a server, an API key or a config file.
2. **Transparent.** Every action is logged privately to the admin with the reason, and one tap undoes it.
3. **Cheap to run.** Free prefilters run first. Only suspicious messages reach an LLM, under a hard daily cap.

**Out of scope for the MVP:** channels (comments under channel posts count as groups only if the linked discussion group adds the bot), join captchas, web dashboard, multiple languages beyond EN and RU in the UI, custom keyword lists, cross-group shared ban lists between our customers, an Agency plan, a referral program, analytics exports, and self-hosting.

---

## 2. User flows

### F1. Add the bot to a group
1. The admin finds the bot (from a "Protected by" link, a post or a search) and taps **Add to group**. The deep link `https://t.me/<bot>?startgroup=setup&admin=delete_messages+restrict_members+ban_users` pre-selects the needed rights.
2. When the bot joins (`my_chat_member` update):
   - **If the bot has the rights to delete messages and ban or restrict users:** it posts one short message in the group: "Spamwise is protecting this group. Admins: open @bot to see the log." It then registers the group and starts in **Protect mode** with the default settings (§4).
   - **If rights are missing:** it posts one message that lists the missing rights and stays in **Watch mode** (it detects and logs but takes no action) until the rights are granted. The bot does not spam the group with reminders: it posts at most one reminder in 24 h.
3. **Group limit:** if the adder is on the Free plan and already has one active group, the bot stays in Watch mode in the new group and DMs the admin an upgrade offer (F7).
4. **Owner:** the user who added the bot becomes the group's **billing owner**. Every group admin (checked through `getChatAdministrators`, cached for 10 min) can view the log and restore messages. Only the billing owner can change the plan.

### F2. Admin onboarding (private chat)
1. Telegram bots can't start a DM with a user. The join message therefore includes a button that opens the bot's DM (`/start g<chat_id>`). The admin taps it once.
2. The bot's first DM: "You're set. I'm in Protect mode with safe defaults in <group>." It shows 3 buttons: **Settings**, **See log**, **How it works**. The admin doesn't have to answer any question.
3. The bot sends the admin a log entry or digest only after the admin has started the DM. If no admin has started it, the bot still protects the group and logs to the database, and the join message keeps the "open @bot" button.
4. `/start` without a group shows the list of the user's groups (those where they're an admin and the bot is present) and a "How it works" text.

### F3. Detection (each message)
See §3 for the full pipeline. In short: a message arrives → admins and trusted users are skipped → prefilters give a score → the result is clean (no action), spam (act), or suspicious (ask the LLM if there's budget left; otherwise decide by score alone).

### F4. Actions
Each group has an action for spam. The default is **Delete + mute 24 h**. Other choices: **Delete only**, **Delete + ban**, or **Log only** (Watch mode).
- For **first-message spam from a new member** with a CAS hit, the bot always uses delete + ban, unless the group is in Delete-only or Watch mode.
- The bot never acts on group admins, on users in the group's trust list, or on anonymous admins (posting as the group).
- Messages sent "as a channel" (`sender_chat`) are checked the same way. If one is spam, the bot deletes it and bans the sender chat (`banChatSenderChat`) only when the action includes a ban.

### F5. Log and restore
1. For each action, the bot sends a **log entry** to the DM of every admin who has opted in. By default that is the billing owner only; others can opt in from Settings. The entry contains: group, user (name, @username, ID), the action, the reasons (e.g. "CAS listed", "new member + link + LLM: spam 0.93"), and the first 300 characters of the message text.
2. Buttons on the entry: **Not spam – restore**, **Ban** (if the action wasn't already a ban), and **Trust user**.
3. **Not spam – restore** does this:
   - It lifts the mute or ban (`restrictChatMember` with full permissions, or `unbanChatMember` with `only_if_banned`).
   - Telegram can't undelete a message. The bot therefore reposts the text in the group: "Restored message from <name>: <text>". Media is reposted when the bot still has the `file_id`; otherwise it shows "[media]".
   - It adds the user to the group's trust list, so the user is skipped from then on.
   - It records the case as a **false positive**. That is our main quality metric.
   - It edits the log entry to show "Restored by <admin> at <time>". A second tap does nothing (idempotent).
4. Restore works for as long as we keep the message text: **7 days** (§5). After that the button answers "Too old to restore. The user has been unmuted." and only lifts the restriction.
5. Admins can choose **Log mode** in Settings: *Every action* (the default), *Digest only*, or *Off*.

### F6. Daily digest
1. The bot sends one DM per group at 09:00 in the owner's chosen time zone. The default is UTC; the time zone can be set in Settings.
2. Contents:
   - Messages checked, spam removed, users muted or banned, restores (false positives), and LLM checks used out of the limit.
   - Up to 3 example removals (first 100 characters each).
   - The link "Protected by Spamwise".
   - For Free groups that hit the LLM limit: one line, "N suspicious messages were decided without AI today because the free limit was reached. Pro gives 500 AI checks a day," with an Upgrade button.
3. The bot skips the digest when it checked 0 messages that day.

### F7. Upgrade with Telegram Stars
1. The upgrade entry points are the **Upgrade** button (Settings, digest, group-limit message) and `/pro`.
2. The bot sends a Stars invoice (`currency: XTR`, empty `provider_token`). For a recurring plan it uses `createInvoiceLink` with `subscription_period = 2592000` (30 days). The plan applies to the chosen group.
3. On `pre_checkout_query` the bot checks that the group exists and that the payer is its billing owner, then answers OK. On `successful_payment` it stores the payment (telegram_payment_charge_id, amount, payer, group, period end) and turns Pro on immediately. It confirms in the DM.
4. **Renewal and expiry:** Telegram renews subscriptions automatically. If a renewal payment doesn't arrive by the period end + 1 day of grace, the group returns to Free. The bot DMs the owner once.
5. `/terms` and `/paysupport` commands are **required** by Telegram for bots that take payments. The terms text needs board approval (it's a legal document).
6. **Board gate:** live payments stay off (`PAYMENTS_ENABLED=false`) until the board decides who holds the Stars payout (Fragment or TON) and approves the price and terms. Until then the upgrade button says "Pro is coming soon. Tap to join the early list". It records the user's interest, which also gives us a demand signal. The Developer builds and tests the full payment flow against the Telegram **test environment**.
7. Refunds (`refundStarPayment`) are handled by a human only, after board approval. The MVP has no automatic refunds.

### F8. Settings (DM, per group, admins only)
All settings use buttons; there are no free-text commands to memorize.

| Setting | Options | Default |
|---|---|---|
| Mode | Protect / Watch (log only) | Protect |
| Spam action | Delete only / Delete + mute 24 h / Delete + ban | Delete + mute 24 h |
| Strictness | Relaxed / Normal / Strict (moves the score thresholds, §3) | Normal |
| New member window | How long a member counts as "new": 24 h / 3 days / 7 days | 3 days |
| Links from new members | Allow / Check (send to the pipeline) / Always treat as spam | Check |
| AI check | On / Off (prefilter-only for this group) | On (if the global LLM is enabled) |
| Log mode | Every action / Digest only / Off | Every action |
| Log recipients | Admins who started the DM can toggle themselves | Billing owner |
| Digest time and time zone | Hour + UTC offset | 09:00 UTC |
| Trust list | View or remove trusted users (users are added through the "Trust user" button or `/trust` as a reply in the group) | empty |
| Language | EN / RU | From the admin's Telegram language, otherwise EN |

---

## 3. Detection pipeline

### 3.1 What the bot sees
- The bot must be a group **admin**. Admin bots receive all messages regardless of privacy mode. We also disable privacy mode in BotFather.
- The bot checks text messages, captions, and edited messages (`edited_message`), because some spammers edit a clean message into spam later. It also checks forwards (the forward origin counts as a link signal), and new-member service messages (to record join time).
- It skips messages from: group admins, the bot itself, other bots that admins added (`is_bot` and in the admin list), users in the trust list, and **"established" users**: those who have ≥ 10 clean messages over ≥ 7 days in this group, as tracked by us. The established rule can be turned off with Strictness = Strict.

### 3.2 Stage 0: per-user state (free, from our own data)
For each (group, user) we store: first-seen time (the join service message, or the first message if we missed the join), clean message count, and last action. "New member" = first seen within the new-member window.

Telegram's Bot API doesn't expose account creation dates. User-ID ranges can give a rough age estimate. We use that **only as a weak signal**: a high-ID (recent) account adds a small score, and never decides alone.

### 3.3 Stage 1: prefilters (free, < 50 ms, no network calls except CAS)
Each rule adds points. The total is the **prefilter score** (0–100, capped).

| Rule | Points (Normal) | Notes |
|---|---|---|
| CAS ban list hit (`https://api.cas.chat/check?user_id=`) | **instant spam** | Free public API. Cache results 24 h (negative results 6 h). If CAS is unreachable, skip the rule (fail open) and log the failure. |
| New member and message has a link, @mention of a non-member, phone number, or invite link (`t.me/+`, `t.me/joinchat`) | +35 | Group setting "Always treat as spam" makes this instant spam |
| Message is a forward from a channel or user outside the group, from a new member | +25 | |
| Lookalike or mixed-script characters (e.g. Latin + Cyrillic inside one word, Unicode confusables, zero-width characters) | +30 | Use a confusables table; the normal mixed use of RU and EN *words* doesn't count |
| Emoji count ≥ 8, or emoji make up > 30% of characters | +15 | |
| Known spam patterns (a small built-in list we maintain, e.g. "earn $ per day", "DM me for", "airdrop", "investment", "18+", "crypto signals", in EN and RU) | +25 | The list is in code or a config file; it isn't editable per group in the MVP |
| Inline buttons with URLs (`reply_markup`) from a non-bot user, or text-link entities whose visible text differs from the target domain | +30 | |
| The user's first message in the group | +10 | |
| Recent account ID heuristic | +10 | Weak signal, never instant |
| Same text (normalized hash) posted ≥ 3 times in 10 min in this group, or seen in ≥ 3 of our groups in 1 h | +40 | Uses hashes only, not stored text |

**Thresholds** (Normal; Relaxed adds +10 to each, Strict subtracts 10):
- score < 30 → **clean**, no action and no LLM call.
- 30 ≤ score < 70 → **suspicious** → Stage 2.
- score ≥ 70, or an instant rule → **spam** → action (F4).

### 3.4 Stage 2: LLM check (only for suspicious messages)
- Input: the message text (truncated to 1,000 characters), the user's display name, whether they're a new member, the prefilter reasons, and the group title. **No other users' messages, no phone numbers, no IDs.**
- Output (JSON): `{ "verdict": "spam" | "not_spam", "confidence": 0..1, "reason": "<short text>" }`.
- Decision: spam if `verdict == spam` and `confidence ≥ 0.7` (Strict: 0.6, Relaxed: 0.8). Otherwise clean.
- Timeout 5 s. If the call fails, times out, returns invalid JSON, or hits the cap, the bot uses the **fallback** (3.5).
- The bot runs the LLM call asynchronously. The message may stay visible for a few seconds before deletion; that's acceptable.

### 3.5 Prefilter-only fallback
Used when the LLM is disabled globally (`LLM_PROVIDER=none`), disabled for the group, over the daily cap, or erroring:
- If score ≥ 50 and the user is a new member → spam (action).
- Otherwise → clean, but the event is counted as "decided without AI" for the digest.

The bot must work end to end in this mode. **This is the default mode until the board approves an LLM budget.**

### 3.6 LLM provider interface (hard constraint)
```
interface SpamClassifier {
  name: string                          // "none", "openai", "anthropic", "local", ...
  classify(input: ClassifyInput): Promise<ClassifyResult>   // throws or returns error on failure
}
```
- The provider is chosen by config (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`). Adding a provider means writing one adapter file and doesn't change pipeline code.
- A `none` provider exists and is the default. It never makes a network call; it returns "unavailable", which triggers the fallback.
- A `fake` provider for tests returns scripted results.
- The prompt and the parser of the JSON output live outside the adapters, so all providers share them.

### 3.7 Hard daily cap on LLM calls (hard constraint)
- A **global cap**, `LLM_DAILY_CAP`: the total calls per UTC day across all groups. Default **0** until the board approves a budget. A suggested starting value for the approval request is 2,000 calls a day (est.).
- A **per-group cap**: Free = 30 calls a day, Pro = 500 calls a day.
- The counter is persisted (it survives restarts) and checked **before** every call. Counting is atomic, so concurrent messages can't push it over the cap.
- When the global cap is at 80%, the bot logs a warning once a day. When it's at 100%, all groups use the fallback until 00:00 UTC.
- Each call records its token counts so we can report real cost to the board.

---

## 4. Defaults and settings summary
Default for a new group: Protect mode, Delete + mute 24 h, Normal strictness, new-member window 3 days, links from new members = Check, AI = on (it only takes effect if the global LLM is enabled and the cap is > 0), log every action to the billing owner, digest at 09:00 UTC.

---

## 5. Data we store (minimal) and privacy

| Data | Why | Kept for |
|---|---|---|
| Group: chat ID, title, settings, plan, billing owner ID | To run the service | While the bot is in the group, plus 30 days |
| User per group: user ID, first-seen time, clean message count, trust flag, last action | New-member and established-user rules | While the bot is in the group |
| **Text of actioned or flagged messages** (spam, plus suspicious messages sent to the LLM): text up to 4,000 characters, media `file_id`, user name, reasons, scores, verdict | Log, restore, false-positive review | **7 days**, then the text and `file_id` are deleted; only the counts and reasons remain |
| **Clean messages** | — | **We never store the text.** We keep only a normalized hash for 1 h for the duplicate rule, plus a counter |
| LLM call log: time, group, provider, tokens, verdict, latency (no text) | Cost reporting and cap | 90 days |
| Payments: charge ID, payer ID, group, amount, period | Billing and support | As long as Telegram and tax rules require (board to confirm); minimum 1 year |
| Admin actions (restore, trust, settings changes) | Audit and the false-positive metric | 90 days |
| "Pro waitlist" taps | Demand signal | Until launch of payments |

**Privacy rules:**
- Text sent to an LLM provider goes only to the provider the board approves, without user IDs or phone numbers. The privacy note names the provider.
- `/privacy` in the bot shows a short plain-language note: what we store, for how long, which LLM provider sees suspicious messages, and how to delete data. The final wording needs board review (it's a legal-adjacent text).
- When the bot is removed from a group, the bot deletes that group's message texts immediately and all other data after 30 days.
- The `/deletedata` command (billing owner) deletes all of the group's data immediately.
- The database is local (SQLite by default). We use no third-party analytics.

---

## 6. Free vs Pro

| | Free | Pro (per group) |
|---|---|---|
| Groups | 1 per billing owner | 1 group per subscription (an owner can buy several) |
| Prefilters, CAS, actions, log, restore | ✅ | ✅ |
| AI checks | 30 a day | 500 a day (fair-use cap, not "unlimited") |
| Daily digest | ✅ with "Protected by Spamwise" footer | ✅ (footer stays in the MVP) |
| Strictness and link settings | ✅ | ✅ |
| Support | — | `/paysupport` reply within 48 h |
| **Proposed price** | 0 | **300 Stars / 30 days** (≈ $4–6 (est.); board to approve) |

Why the Free tier is generous: the main growth loop is the bot being visible in protected groups, so Free has to be good enough to keep. Pro sells on AI checks for busy groups.

**Later (not MVP):** Agency plan (10 groups), yearly price, removal of the footer.

---

## 7. Technical constraints for the Developer
1. **LLM provider is pluggable** behind `SpamClassifier` (§3.6). There is a `none` (prefilter-only) mode that costs nothing, and it's the default.
2. **Hard daily cap on LLM calls**, global and per group (§3.7). The global default is 0.
3. **No paid services** without board approval: no paid hosting, LLM API, domain, database, monitoring or SMS. Use free and open tools: SQLite, the free CAS API, and the Telegram Bot API. If something paid becomes necessary, stop and ask the PM or CEO to raise a board approval.
4. Configuration through environment variables. Secrets (bot token, API keys) are never committed; provide `.env.example`.
5. Code lives in `studio/products/spamwise/` (the Developer chooses the structure, e.g. `bot/`). Include a README with how to run it locally and with the Telegram test environment.
6. Long polling is fine for the MVP (no public URL needed). Webhooks come later with hosting.
7. Handle Telegram rate limits (429 `retry_after`) and never crash on one bad update.
8. Automated tests for the pipeline: prefilter rules, thresholds, cap logic, fallback, and restore. These use the `fake` classifier and need no network.
9. Structured logs without message text (IDs and reasons only).

---

## 8. Success metrics

### Launch gate (before we invite real groups)
- All MVP backlog items pass QA.
- On the labeled test set (B-15: at least 200 spam and 200 ham messages, EN + RU, collected from public sources and synthetic examples, labeled honestly):
  - **Prefilter-only mode:** false-positive rate ≤ 2%, spam caught ≥ 60%.
  - **With LLM (if approved):** false-positive rate ≤ 1%, spam caught ≥ 85%.
- The bot stays up for 72 h in 2 test groups with no crash.

### First 30 days after launch (targets; these are goals, not forecasts)
| Metric | Definition | Target |
|---|---|---|
| Groups protected | Groups with the bot in Protect mode and ≥ 1 checked message in the last 7 days | 50 |
| Activation | % of groups that add the bot and still have it after 7 days in Protect mode | ≥ 60% |
| Admin engagement | % of billing owners who started the DM | ≥ 70% |
| **False-positive rate in production** | Restores ÷ actions, over the last 7 days | **≤ 2%** (alert the PM if > 5% for any group with ≥ 20 actions) |
| Spam handled | Total actions taken (reported, never inflated) | Report weekly |
| Pro interest | Upgrade-button taps or waitlist joins ÷ active owners | ≥ 10% |
| Conversion to Pro (once payments are approved) | Paying groups ÷ active groups | ≥ 3% (est.), i.e. 2 or more paying groups out of 50 |
| LLM cost | Calls per day and estimated cost vs the approved budget | Always under the cap |
| Removal reasons | When the bot is removed, the DM asks one optional question "Why did you remove me?" | Collect, review weekly |

The Developer adds `/stats` (operator-only, our own Telegram ID from config) that returns these numbers from the database.

---

## 9. Board decisions this spec depends on
1. **LLM budget and provider:** until approved, `LLM_PROVIDER=none` and `LLM_DAILY_CAP=0`. The MVP launches in prefilter-only mode if needed.
2. **Stars payout holder (Fragment or TON, possibly KYC), the price, and `/terms`:** until approved, `PAYMENTS_ENABLED=false` and the bot shows the waitlist.
3. **Hosting:** the MVP runs locally with long polling. 24/7 hosting needs a (small) budget approval.
4. **Privacy and terms texts:** need review before public launch.
5. **Bot username and name:** creating the bot in BotFather needs a Telegram account. If that means the owner's personal account, it needs board approval.

## 10. Open risks
- Spam that LLMs write to fit the conversation may get past prefilter-only mode. That's why the LLM budget matters, and why we track "decided without AI" counts as evidence for the board.
- The "repost on restore" isn't the original message. Admins may find this odd; we watch the feedback.
- A direct AI competitor (@ai_spam_blocker_bot) exists. Our edge is zero setup plus transparency (log, restore and digest).
- Telegram may improve its built-in filter.
