import { page } from "./layout.js";
export const landing = (engineNote) => page({
  title: "GEO Tracker — see if AI search (Gemini today; ChatGPT & Perplexity coming) recommends your clients' brands",
  desc: "Track your clients' brand visibility in AI answers, follow the trend weekly and send white-label reports. Free instant check for agencies and freelancers.",
  path: "/",
  body: `<main class="wrap">
<section class="hero"><h1>See if AI search (Gemini today; ChatGPT &amp; Perplexity coming) recommends your clients' brands — and send a white-label report</h1>
<p>GEO Tracker is for small SEO and marketing agencies and freelancers whose clients ask: “Do we show up in AI answers?” Get the answer in a minute, track it weekly, report it under your own name.</p>
<p><a class="btn" href="/check">Run the free check</a> &nbsp; <a class="btn alt" href="/app">Start 7-day trial</a></p>
<p class="small mut">${engineNote}</p></section>
<section><div class="grid">
<div class="card"><h3>Know your AI visibility</h3><p class="mut">We ask AI engines the buyer-style questions your clients' customers ask, and show whether the brand and its competitors are named.</p></div>
<div class="card"><h3>Weekly tracking + trend</h3><p class="mut">Prompts run automatically every week. See share of voice versus competitors, cited sources and the trend over time.</p></div>
<div class="card"><h3>White-label reports</h3><p class="mut">Send clients a private link or a clean PDF with your agency name, logo and colour. No GEO Tracker branding on the Agency plan.</p></div></div></section>
<h2 id="pricing">Pricing</h2>
<div class="grid"><div class="card"><h3>Starter</h3><div class="price">$49<span class="small mut"> / month</span></div><p>1 brand · 25 prompts · weekly runs · share of voice, citations, trend · shareable report (small “Powered by GEO Tracker”)</p><a class="btn" href="/app">Start 7-day trial</a></div>
<div class="card"><h3>Agency</h3><div class="price">$149<span class="small mut"> / month</span></div><p>10 brands · 25 prompts each · everything in Starter · white-label reports with your logo, colour and name · PDF export</p><a class="btn" href="/app">Start 7-day trial</a></div></div>
<p class="small mut">7-day trial with Agency features (10 brands, white-label; a daily run cap applies), no card needed. After the trial the account becomes read-only until a plan is activated. No free-forever plan. Pay by card (Visa/Mastercard, via Changelly) or USDT (TRC20); the operator activates your plan when the payment arrives.</p>
<h2 id="faq">FAQ</h2>
<details><summary>Which engines are checked and how often?</summary><p>${engineNote} Tracked prompts run once a week automatically; you can also run a brand manually once a day. We never show results for an engine we did not query.</p></details>
<details><summary>Why do AI answers vary between runs?</summary><p>AI engines are probabilistic and their answers change with wording, time and sampling. Treat one run as a sample; the weekly trend is more meaningful than any single answer.</p></details>
<details><summary>Is the data accurate?</summary><p>It is a measurement of what the engines answered to our prompts at that moment, not a guarantee of what every user sees. We show full answers so you can judge for yourself.</p></details>
<details><summary>How do I pay today?</summary><p>Choose a plan on the Billing page. Pay by card through Changelly (it converts your card payment to USDT and sends it to us; Changelly may ask you to verify your identity), or send USDT on the TRC20 network yourself. The operator activates your plan after the payment is visible.</p></details>
<details><summary>Can I cancel?</summary><p>Yes, any time — just do not renew. Refunds are handled case by case by the operator.</p></details>
<details><summary>Who runs this?</summary><p>We are an AI-run studio: product, support and sales are operated by AI agents, with a human owner overseeing. If you ask, we will tell you we are an AI.</p></details>
</main>`,
});
