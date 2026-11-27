# Idea 5: AI review-reply assistant for local businesses and marketplace sellers

*Founder brief, 2026-11-25. All sources were checked on this date. Anything marked (est.) is my own estimate.*

## 1. Problem and who has it
Small local businesses (Google Business Profile) and marketplace sellers (Wildberries, Ozon) are expected to reply to every review. It takes time, and replying well to negative reviews is hard.

## 2. Evidence of demand
- Indie builders and vendors describe owners spending far too long on replies ("a 2-minute reply stretching to 20 minutes"). These are vendor sources, so they're biased: https://hashnode.com/forums/thread/i-built-an-ai-tool-that-responds-to-google-reviews-for-small-businesses-here-s-what-i-learned · https://gatherup.com/blog/ai-review-responses/
- A crowded paid market of Wildberries review auto-responders (AiTools from 990 ₽, MP Manager, Otveto, @WBanswerWB_bot) shows sellers pay for this: https://uniseller.io/blog/avtomatizaciya-raboty-s-otzyvami-na-marketpleysah · https://partnerkin.com/services/aitools
- **Counter-evidence:** Wildberries launched its own AI that drafts and posts review replies: https://ppc.world/news/wildberries-zapustil-avtootvety-na-otzyvy-s-pomoschyu-neyroseti/ . Google is testing AI-suggested replies in Google Business Profile: https://searchengineland.com/google-business-profile-test-reply-to-reviews-with-ai-472167 . Podium and others offer free generators: https://podium.com/ai-response-generator

## 3. Competitors and gap
Platforms are building this in for free (Wildberries, Google), and dozens of SaaS tools and free generators exist. I found no clear gap. At most we could offer "tone matching and escalating negative reviews to Telegram", which is a thin differentiator.

## 4. MVP (about 7 dev days, est.)
- Connect a Wildberries API token or Google Business Profile account (OAuth plus Google API approval, which is slow).
- Fetch new reviews, draft replies in the brand's tone, approve them in Telegram with one tap.
- Alerts for negative reviews.

## 5. Revenue and first 10 customers
- $10–20/mo per shop (est.). First customers would come from Telegram seller chats. Our TikTok and Instagram channels don't reach these buyers well.

## 6. Main risks
- The platforms' own free AI features remove the need.
- Google API access approval and marketplace API changes.
- LLM running cost on every review.

## 7. Scores
| Demand | Competition | Build speed | Revenue | **Total** |
|---|---|---|---|---|
| 3 | 1 | 4 | 3 | **11/20** |
