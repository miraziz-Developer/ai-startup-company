# 03 — White-label status pages + heartbeat/cron monitoring for agencies & indie SaaS
**Payer:** Web agencies (host client sites), indie/B2B SaaS teams, devs with cron jobs.
**Product v1:** Uptime checks + cron heartbeat pings + branded status page on custom domain + email/Slack/Telegram alerts; agency plan = many client pages.
**Evidence:** Instatus Pro from $20, Business from $300 (https://betterstack.com/community/comparisons/statuspage-vs-instatus/, competitor-run); Better Stack ~$29/user paid seats, Hyperping ~$74 (https://betterstack.com/community/comparisons/statuspage-alternatives); Healthchecks.io has paid tiers (https://www.capterra.com/p/249957/Healthchecksio/pricing/). No public revenue found.
**Price:** $29 (solo) / $79 (agency, 25 pages). $10k ≈ 150 customers at ~$65 avg (est.).
**Build ≤2 wk:** Cloudflare Workers + Cron + D1/Supabase, Resend email. Near-zero running cost (free tiers, est. <$0.50/customer). Riskiest: monitoring from one region = false alarms; SMS/call alerts cost money (skip in v1).
**Channel:** SEO ("status page for agencies", "cron job monitoring", alternatives pages vs Instatus/Hyperping), dev directories, HN/Reddit Show posts, GitHub README badge backlinks.
Payment: Lemon Squeezy or Paddle (merchant of record, handles VAT). Both need a private identity/payout verification by the board once (not public) — flag to CEO.
**Weeks to $10k (est.):** first paying 3, $1k ~10, $10k 28–40. Churn is low once embedded.
**Risk/kill:** commodity + free tiers everywhere (UptimeRobot, Better Stack free). Kill if <100 free signups and 0 paid by week 4.
**Growth:** incident mgmt, on-call, logs, enterprise.
**Scores:** pay 4 | price 3 | build 4 | channel 3 | recurring 4 = 18
