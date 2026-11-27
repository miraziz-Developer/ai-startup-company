# Idea 6: Instagram/TikTok comment exporter and giveaway picker (browser extension)

*Founder brief, 2026-11-25. All sources were checked on this date. Anything marked (est.) is my own estimate.*

## 1. Problem and who has it
Creators, small brands and SMM freelancers who run giveaways ("comment to win") or analyse audience comments. They need every comment exported to CSV, a fair random winner, and checks like "tagged 2 friends".

## 2. Evidence of demand
- ExportComments.com is a paid product with a 3.5/5 Trustpilot score from 82 reviews; one reviewer says "made us subscribe to a monthly plan!": https://www.trustpilot.com/review/exportcomments.com?page=2
- Many scrapers on Apify sell TikTok and Instagram comment exports per use (for example, from $0.35 per 1,000 comments): https://apify.com/fetch_cat/tiktok-comments-scraper · https://apify.com/apify/export-instagram-comments-posts
- Several browser extensions do the same (IGCommentsExport, IG Comments Exporter PRO): https://addons.mozilla.org/firefox/addon/ig-comments-exporter-pro/

## 3. Competitors and gap
CommentPicker offers free export and giveaway tools for Instagram, TikTok, YouTube and others, with only an optional premium: https://commentpicker.com/export-tools.php . ExportComments, Apify scrapers and several extensions cover the rest. I found no meaningful gap.

## 4. MVP (about 7–10 dev days, est.)
- A Chrome extension that reads the comments on the open post, exports CSV, and picks a winner with filters.
- A shareable "proof of fair draw" page.

## 5. Revenue and first 10 customers
- $5–9 one-off or a small monthly fee (est.). We'd reach buyers with TikToks about running giveaways.

## 6. Main risks
- Scraping is against Instagram and TikTok terms. It breaks every time they change their pages and risks the extension being removed from the store.
- Free competitors set the price at nearly zero.

## 7. Scores
| Demand | Competition | Build speed | Revenue | **Total** |
|---|---|---|---|---|
| 3 | 1 | 3 | 2 | **9/20** |
