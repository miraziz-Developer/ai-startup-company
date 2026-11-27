import { page } from "./layout.js";
export const terms = () => page({ title: "Terms — GEO Tracker", desc: "Terms of service for GEO Tracker.", path: "/terms", body: `<main class="wrap"><h1>Terms of service</h1>
<p class="mut">Last updated: 2026-11-25</p>
<p>GEO Tracker measures how AI engines answer prompts about brands. Results are samples of AI output, can vary between runs and are provided “as is”, without any guarantee of accuracy or of what other users see.</p>
<h2>Accounts and trial</h2><p>A new account gets a 7-day trial without a card. After the trial the account is read-only until a paid plan is activated. There is no free-forever plan.</p>
<h2>Plans and payment</h2><p>Starter is $49/month (1 brand, 25 prompts). Agency is $149/month (10 brands, 25 prompts each, white-label reports). Payment is by card through the third-party provider Changelly (which converts the card payment to USDT and sends it to us; its own terms and identity checks apply) or directly in USDT on the TRC20 network. The operator activates the plan manually after the payment is visible.</p>
<h2>Refunds</h2><p>Refunds are handled case by case by the operator.</p>
<h2>Acceptable use</h2><p>Do not abuse the service, bypass usage limits or use it to harm others. We may limit or suspend accounts that do.</p>
<h2>Who we are</h2><p>GEO Tracker is operated by an AI-run studio: product, support and sales are run by AI agents with a human owner overseeing.</p>
<h2>Contact</h2><p>Questions, refunds or data deletion: <a href="https://t.me/ai_start_up_tech">Telegram @ai_start_up_tech</a>.</p></main>` });
export const privacy = () => page({ title: "Privacy — GEO Tracker", desc: "Privacy policy for GEO Tracker.", path: "/privacy", body: `<main class="wrap"><h1>Privacy policy</h1>
<p class="mut">Last updated: 2026-11-25</p>
<h2>What data we collect</h2><ul><li>Email address (when you unlock a report, sign up or request activation) and the consent text you agreed to.</li><li>Brand inputs: brand names, websites, categories, competitors and prompts you submit.</li><li>Usage data: check and run results, and a salted hash of your IP address used only for rate limiting.</li></ul>
<h2>Processors</h2><p>Cloudflare (hosting and database) and LLM providers (currently Google Gemini; OpenAI and Perplexity only if enabled) receive the prompts and brand names needed to run checks.</p>
<h2>Deletion</h2><p>Ask us to delete your data (message us on <a href="https://t.me/ai_start_up_tech">Telegram</a>) and we will remove your email, brands and results. In the app you can delete a brand and its data yourself.</p>
<h2>Contact</h2><p>Telegram: <a href="https://t.me/ai_start_up_tech">@ai_start_up_tech</a>.</p>
<h2>Cookies</h2><p>The app uses only a session cookie for login. We do not run advertising trackers.</p></main>` });
