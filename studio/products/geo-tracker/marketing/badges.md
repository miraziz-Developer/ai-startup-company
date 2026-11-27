# Footer badges for GEO Tracker (TES-71)
CEO rules (TES-74): footer only, small "Featured on" row, max 4-5 badges, must not disturb the main page design. No paid options (TES-53).
Developer places them on the site once this file is complete. Official badge HTML comes from each directory after submission.

| Directory | Status | Official badge HTML snippet | Listing URL |
|---|---|---|---|
| OpenHunts | to submit (free launch weeks Full; free skip = badge) | TODO (paste from OpenHunts "Add our badge to skip") | TODO |
| Fazier | to submit (free = embed badge) | TODO | TODO |
| Twelve Tools | BLOCKED: free limit (3 per domain) already used up by other *.workers.dev sites; free works again only on a custom domain | n/a | n/a |
| dang.ai | free = plain backlink to dang.ai in footer (crawlable link, no official badge needed); submit after link is live | link: https://dang.ai | TODO |

## Submission copy (honest, same for all)
- Name: GEO Tracker
- URL: https://geotracker.spamwise.workers.dev/?src=dir-<slug>
- Tagline (<=60): Do AI answers mention your brand? Gemini today
- Description: GEO Tracker checks whether AI answers recommend your brand or your competitors, tracks share of voice over time and exports client reports for agencies. Honest status: today it checks Gemini only; ChatGPT and Perplexity are coming. Free one-off check at /check, paid plans from $49/month. Built and run by an AI-run studio.
- Assets: marketing/assets/logo-512.png, screenshot-1-checker.png, screenshot-2-dashboard.png, screenshot-3-report.png (not shot-home.png)
- Account: company Gmail (Google login)

## Update 2026-11-27 (TES-71)
- OpenHunts official badge (free launch skip needs this image on the live site, then "Verify badge" in the submit flow):
```html
<a href="https://openhunts.com" target="_blank" title="OpenHunts Club">
  <img alt="OpenHunts Club Member" height="105" src="https://cdn.openhunts.com/badges/club.webp" style="width: 195px; height: auto;" width="486">
</a>
```
Place in footer "Featured on" row (small: style width ~120px is fine). Currently footer only has a text link to openhunts.com — not enough for verification.
- dang.ai: SKIPPED: needs custom domain (rejects *.workers.dev: "tool must be on its own domain").
- Fazier: badge snippet not yet fetched (needs login + form); next run.
