# Spamwise: backlog and acceptance criteria

*Product Manager, 2026-11-25. Task TES-6. The full spec is in [SPEC.md](SPEC.md); section references (§) point there.*

**How to use this:** the Developer builds the items in priority order (P0 first). Every acceptance criterion (AC) is written so QA can test it. Where an AC says "in a test", it means an automated test that uses the `fake` classifier and no network. Every other AC is checked manually in a Telegram test group.
Estimates are in dev days (est.). The MVP total is ~10 days.

---

## MVP must-haves

### P0: core (without these, there's nothing to ship)

#### B-01 Project skeleton, config and storage (0.5 d)
- AC1: `studio/products/spamwise/` contains the bot code, a README, `.env.example` and tests. One command starts the bot with long polling; another runs the tests.
- AC2: The config is read from environment variables: `BOT_TOKEN`, `LLM_PROVIDER` (default `none`), `LLM_MODEL`, `LLM_API_KEY`, `LLM_DAILY_CAP` (default `0`), `PAYMENTS_ENABLED` (default `false`), `OPERATOR_IDS`, `DB_PATH`, `TELEGRAM_TEST_ENV` (default `false`).
- AC3: The data is in SQLite, and schema migrations run on startup. There are no secrets in the repo (`git grep` for the token finds nothing).
- AC4: If one update fails, the bot logs the error and continues. In a test, a handler that throws doesn't stop the next update from being processed.
- AC5: On a Telegram 429 response the bot waits `retry_after` and retries once.
- AC6: Application logs contain no message text (checked by a test that sends a message with a marker string and asserts it isn't in the logs).

#### B-02 Join group and register (0.5 d)
- AC1: When the bot is added with delete and ban/restrict rights, it posts exactly one welcome message with an "Open @bot" button, registers the group, and the group is in Protect mode with the §4 defaults.
- AC2: When rights are missing, the welcome lists the missing rights and the group is in Watch mode. After the rights are granted (a `my_chat_member` update), the bot switches to Protect mode and posts one confirmation.
- AC3: The bot posts at most 1 "missing rights" reminder per 24 h.
- AC4: The user who added the bot is stored as the billing owner.
- AC5: If a Free owner adds the bot to a 2nd group, that group stays in Watch mode and the owner gets an upgrade DM (if they've started the DM).
- AC6: When the bot is removed, the group is marked inactive and its stored message texts are deleted immediately (this is checked in the DB).
- AC7: The add-to-group deep link pre-selects the required admin rights.

#### B-03 Prefilter engine (2 d)
- AC1: Every rule in the §3.3 table is implemented with the listed points, and each has at least 1 positive and 1 negative test.
- AC2: The thresholds work as in §3.3 for Relaxed, Normal and Strict. A test for each: a score of 29/30/69/70 at Normal gives clean/suspicious/suspicious/spam.
- AC3: These users are skipped (no score, no action): admins, anonymous admins, trusted users, the bot itself, and established users (≥ 10 clean messages over ≥ 7 days), except that Strict mode doesn't skip established users. A test for each.
- AC4: Edited messages are checked again. A clean message edited to contain spam is actioned.
- AC5: Lookalike detection flags "Frее" (Cyrillic "е" inside a Latin word) and zero-width characters, and does **not** flag a normal sentence that mixes Russian and English words.
- AC6: Each result contains the list of human-readable reasons that triggered it (these are used in the log).
- AC7: A prefilter run with CAS cached takes < 50 ms per message on a dev laptop (measured in a test over 1,000 messages).

#### B-04 CAS integration (0.5 d)
- AC1: A CAS-listed user is instant spam. The test uses a mocked CAS response.
- AC2: Results are cached: positive results 24 h, negative results 6 h. A 2nd message from the same user within the cache time makes no CAS request.
- AC3: If CAS times out (> 2 s) or errors, the rule is skipped and the message continues through the pipeline. The failure is logged, and the bot doesn't crash.

#### B-05 LLM classifier interface + `none` and `fake` providers (1 d)
- AC1: There is one `SpamClassifier` interface (§3.6). The pipeline code only depends on the interface. A grep of the pipeline module for any vendor SDK import finds nothing.
- AC2: `LLM_PROVIDER=none` makes **zero** network calls. In a test with the network blocked, 100 suspicious messages are processed through the fallback.
- AC3: The `fake` provider can be scripted to return spam, not_spam, invalid JSON, a timeout, or an error. Each case is tested: invalid JSON, timeout and error all lead to the fallback.
- AC4: The LLM input contains only the fields in §3.4. A test asserts that no user ID or phone number is in the prompt, and that the text is truncated at 1,000 characters.
- AC5: Decisions follow the confidence thresholds per strictness (§3.4).
- AC6: One real adapter (e.g. an OpenAI-compatible HTTP adapter) exists **but is only used when configured**. Wiring it up with a real key waits for the board's LLM budget approval. Its unit test runs against a mocked HTTP server.

#### B-06 Hard daily LLM cap (0.5 d)
- AC1: Calls are refused when the global count reaches `LLM_DAILY_CAP` for the current UTC day. With `LLM_DAILY_CAP=0`, no call is ever made.
- AC2: Per-group caps: Free 30 a day, Pro 500 a day. Call 31 in a Free group goes to the fallback.
- AC3: The counters survive a restart: in a test, after 10 calls, a restart, and 1 more call, the count is 11.
- AC4: The counters are atomic. In a test, 50 concurrent suspicious messages with a cap of 10 produce exactly 10 calls.
- AC5: The counters reset at 00:00 UTC.
- AC6: At 80% of the global cap, one warning per day goes to the operators (`OPERATOR_IDS`) by DM.
- AC7: Each call stores its tokens in, tokens out, latency, and provider (without text).

#### B-07 Prefilter-only fallback (0.25 d)
- AC1: Fallback rules as in §3.5: a score ≥ 50 from a new member → spam; otherwise clean and counted as "decided without AI".
- AC2: With `LLM_PROVIDER=none`, the whole flow (detect → act → log → restore → digest) works. QA runs the full manual test in this mode.

#### B-08 Actions (1 d)
- AC1: Each spam action works in a test group: Delete only, Delete + mute 24 h (the user can't send messages, and the restriction ends after 24 h), Delete + ban.
- AC2: A new member's CAS hit leads to delete + ban, unless the mode is Delete only or Watch.
- AC3: Watch mode deletes nothing and only logs ("would have deleted").
- AC4: The bot never acts on an admin, even when the message is spam-like (a manual test with an admin posting a CAS-like spam link).
- AC5: Spam sent as a channel (`sender_chat`) is deleted. The sender chat is banned only when the action includes a ban.
- AC6: If the bot lacks a right at action time (e.g. an admin removed it), the error is logged, the admin gets one DM about the missing right, and the group switches to Watch mode.

#### B-09 Admin log + restore (1.5 d)
- AC1: Each action sends one log DM to each opted-in admin who has started the DM. It contains the group, the user (name, @username, ID), the action, the reasons, and up to 300 characters of the text.
- AC2: **Not spam – restore** lifts the mute or ban, reposts "Restored message from <name>: <text>" in the group, adds the user to the trust list, records a false positive, and edits the log entry to "Restored by <admin> at <time>".
- AC3: A restore tapped twice (or by two admins) restores only once.
- AC4: Only current group admins can use the buttons. A non-admin (e.g. a former admin) gets "Only group admins can do this" and nothing changes.
- AC5: After 7 days, restore says "Too old to restore. The user has been unmuted," and only lifts the restriction.
- AC6: The **Ban** button bans the user; the **Trust user** button adds them to the trust list. Both edit the entry to show the result.
- AC7: Log mode "Digest only" sends no per-action DMs; "Off" sends neither these nor the digest.
- AC8: Media spam: when the `file_id` is still stored, restore reposts the media with its caption.

#### B-10 Admin onboarding & settings in DM (1 d)
- AC1: `/start g<chat_id>` from a group admin opens the group's welcome with the Settings, See log and How it works buttons. From a non-admin it shows "You're not an admin of that group."
- AC2: `/start` with no payload lists the user's groups (where they're an admin and the bot is present).
- AC3: Each setting in the §2 F8 table can be changed with buttons only, and it takes effect on the next message (tested by changing the action to Delete only and sending spam).
- AC4: `/trust` as a reply in the group (admin only) adds the replied-to user to the trust list. Non-admins get no response.
- AC5: The UI is in EN and RU, chosen from the admin's Telegram language (`language_code` starting with `ru` → RU, otherwise EN), and can be changed in Settings.

### P1: needed for launch (build after P0)

#### B-11 Daily digest (0.5 d)
- AC1: One DM per group per day at the configured hour and time zone. It contains: messages checked, spam removed, mutes or bans, restores, LLM checks used out of the limit, up to 3 example removals (100 characters each), and the "Protected by Spamwise" link.
- AC2: No digest is sent when 0 messages were checked that day.
- AC3: For a Free group with any "decided without AI because of the limit" events that day, the digest includes the upgrade line and the button.
- AC4: The numbers match the database for that day (QA compares to `/stats`).

#### B-12 Data retention & privacy commands (0.5 d)
- AC1: A daily job deletes message text and `file_id` older than 7 days (in a test with faked time, a 7-day-old record keeps its counts but loses the text).
- AC2: Clean messages' text is never written to the DB. A test sends 100 clean messages and asserts that no text is stored.
- AC3: Duplicate-text hashes are deleted after 1 h.
- AC4: `/privacy` shows the note from §5, including the configured LLM provider's name (or "AI checks are off").
- AC5: `/deletedata` (billing owner only, with a confirmation button) deletes all of the group's data and the bot leaves the group.
- AC6: 30 days after the bot is removed, the group's remaining data is deleted.

#### B-13 Telegram Stars upgrade, behind a flag (1 d)
- AC1: With `PAYMENTS_ENABLED=false`, every Upgrade button and `/pro` show "Pro is coming soon. Tap to join the early list," and a tap records (user, group, time) once per user and group.
- AC2: With `PAYMENTS_ENABLED=true` (in the **Telegram test environment only**, until the board approves), `/pro` sends a Stars invoice (`XTR`, 30-day subscription) for the chosen group.
- AC3: `pre_checkout_query` is rejected with a clear message when the payer isn't the group's billing owner or the group doesn't exist.
- AC4: On `successful_payment`, the payment is stored and the group becomes Pro immediately (its per-group LLM cap becomes 500). The owner gets a confirmation.
- AC5: Without renewal, the group returns to Free at the period end + 1 day. The owner gets one DM.
- AC6: `/terms` and `/paysupport` exist. `/paysupport` forwards the user's message to `OPERATOR_IDS`. The text of `/terms` is a placeholder marked "pending board approval".
- AC7: There is no code path that refunds automatically.

#### B-14 Operator stats (0.25 d)
- AC1: `/stats` only works for `OPERATOR_IDS`; everyone else gets no response.
- AC2: It shows the §8 metrics: active groups, groups in Protect mode, activation (7-day), owners who started the DM, actions (7-day), restores (7-day), FP rate (7-day), LLM calls today and over 7 days with tokens, waitlist taps, and Pro groups.
- AC3: It shows any group with an FP rate > 5% and ≥ 20 actions over 7 days.

#### B-15 Labeled evaluation set + eval script (1 d; QA can co-own)
- AC1: There's a file of ≥ 200 spam and ≥ 200 ham messages, EN and RU, each with its source noted (public spam examples, our test groups, or synthetic). It contains no private data from real users' groups without the admins' consent.
- AC2: One command runs the pipeline on the set in prefilter-only mode and prints the FP rate and catch rate. With an LLM configured, it prints the same numbers for LLM mode.
- AC3: Launch gate (§8): prefilter-only FP ≤ 2% and catch ≥ 60%. If the gate fails, the Developer tunes the points and thresholds, and the PM is told what changed.

#### B-16 Removal feedback (0.25 d)
- AC1: When the bot is removed from a group, the billing owner (if they started the DM) gets one optional question with 4 buttons ("Too many mistakes", "Missed spam", "Don't need it", "Other") and the answer is stored.

---

## Later (not in the MVP)
| ID | Item | Why later |
|---|---|---|
| L-01 | Webhooks + 24/7 hosting | Needs a board-approved hosting budget |
| L-02 | Agency plan (10 groups) and yearly price | Validate Pro first |
| L-03 | Per-group custom keywords and allow-lists of domains | Asked for by power users; adds settings complexity |
| L-04 | Shared spam signals across our groups (a "seen in 3+ groups" ban) | Needs privacy review and enough groups |
| L-05 | Join captcha for new members | Other bots do this; it isn't our edge |
| L-06 | Web dashboard for the log | The DM log is enough at first |
| L-07 | More UI languages (UZ, ES, PT, …) | After we know where the users are |
| L-08 | Image and voice spam detection (OCR, transcripts) | Costs more; measure demand first |
| L-09 | Removing the digest footer for Pro | Keep the growth loop during launch |
| L-10 | Weekly report for admins with trends | Nice-to-have |
| L-11 | A local (free) LLM provider adapter | Useful if the board doesn't approve an API budget |

---

## Definition of done (for every item)
- All ACs pass. The automated ones run in CI or with the local test command.
- The README is updated if commands or config changed.
- There's no message text in the logs and no secrets in the repo.
- The Developer comments on their task with what was built and how QA can test it. The PM reviews it against the ACs before it goes to QA.

## Suggested task split (Developer)
1. B-01, B-02, B-03, B-04: skeleton, join, prefilters, CAS
2. B-05, B-06, B-07: classifier interface, cap, fallback
3. B-08, B-09, B-10: actions, log and restore, settings
4. B-11, B-12, B-14, B-16: digest, retention, stats, feedback
5. B-13: Stars, behind a flag
6. B-15: eval set (Developer + QA)
