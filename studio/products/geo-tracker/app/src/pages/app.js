import { page } from "./layout.js";
import { esc } from "../lib/util.js";
import { dashboardHtml, SORT_JS } from "./fragments.js";
import { PLANS } from "../plans.js";
import { CARD_PROVIDER, cardCheckoutUrl } from "../billing.js";

const shell = (title, user, plan, inner, extra = "") => page({ title: title + " — GEO Tracker", desc: "GEO Tracker app", path: "/app", noindex: true, body:
`<main class="wrap"><p class="small mut">${esc(user.email)} · ${esc(plan.label)} · <a href="/app">Brands</a> · <a href="/app/billing">Billing</a> · <a href="/app/settings">Agency settings</a>
 · <form method="post" action="/auth/logout" style="display:inline"><button style="background:none;border:0;color:var(--acc);cursor:pointer;font:inherit;padding:0">Log out</button></form></p>
${!plan.active ? '<div class="err">Your trial or plan has ended — the account is read-only. <a href="/app/billing">Activate a plan</a>.</div>' : ""}${inner}</main>${extra}` });
const msg = (q) => (q.err ? `<div class="err">${esc(q.err)}</div>` : q.msg ? `<div class="note" style="margin:12px 0">${esc(q.msg)}</div>` : "");

export const loginPage = (q = {}) => page({ title: "Sign in — GEO Tracker", desc: "Sign in to GEO Tracker", path: "/app", noindex: true, body: `<main class="wrap"><section class="hero"><h1>Start your 7-day trial</h1>
<p>Sign in with Google to create your account. No card needed.</p>${q.err ? `<div class="err">${esc(q.err)}</div>` : ""}<p><a class="btn" href="/auth/google">Continue with Google</a></p>
<p class="small mut">Email magic-link sign-in is not available yet. By continuing you accept the <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>.</p></section></main>` });

export const dashboardPage = (user, plan, brands, q) => shell("Brands", user, plan, `<h1>Your brands</h1>${msg(q)}
${brands.length ? `<div class="grid">${brands.map((b) => `<div class="card"><h3><a href="/app/brand/${b.id}">${esc(b.name)}</a></h3><div class="mut small">${esc(b.domain)} · ${esc(b.category)}</div><div class="small">Last run: ${b.last_run_at ? esc(b.last_run_at.slice(0, 10)) : "not yet"}</div></div>`).join("")}</div>` : '<p class="mut">No brands yet.</p>'}
<p>${brands.length < plan.limits.brands && plan.active ? '<a class="btn" href="/app/new">Add brand</a>' : `<span class="mut">${plan.active ? `Your ${plan.limits.name} plan allows ${plan.limits.brands} brand(s). <a href="/app/billing">Upgrade</a>.` : ""}</span>`}</p>`);

export const newBrandPage = (user, plan, q) => shell("Add brand", user, plan, `<h1>Add a brand</h1>${msg(q)}
<form class="f" method="post" action="/app/brands"><label>Brand name</label><input name="name" required maxlength="60"><label>Domain</label><input name="domain" placeholder="example.com" required>
<label>Category</label><input name="category" id="cat" placeholder="project management software" required>
<label>Competitors (up to 5, comma separated)</label><input name="competitors" id="comp" placeholder="Trello, Asana">
<label>Prompts (one per line, up to ${plan.limits.prompts})</label><textarea name="prompts" id="prompts" rows="10" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:9px;font:inherit" required></textarea>
<p><button type="button" class="btn alt" id="sug">Suggest prompts from category</button></p><p><button class="btn">Create brand and run now</button></p></form>
<script>document.getElementById('sug').onclick=async()=>{const r=await fetch('/app/suggest?category='+encodeURIComponent(document.getElementById('cat').value)+'&competitors='+encodeURIComponent(document.getElementById('comp').value));const j=await r.json();document.getElementById('prompts').value=(j.prompts||[]).join('\\n');};</script>`);

export const brandPage = (user, plan, b, d, origin, q) => shell(b.name, user, plan, `<h1>${esc(b.name)}</h1><p class="mut">${esc(b.domain)} · ${esc(b.category)}</p>${msg(q)}
<div class="card"><div>Last run: <b>${d.lastRun ? esc(d.lastRun.slice(0, 16).replace("T", " ")) + " UTC" : "not yet"}</b> · Next weekly run: <b>${d.nextRun ? esc(d.nextRun) : "after the first run"}</b> · Engines: <b>${esc(d.engines.join(", ") || "—")}</b>
${d.open ? `<div class="note" style="margin-top:8px">A run is ${d.open.status === "running" ? "in progress" : "queued"} (if daily limits are reached it continues tomorrow). Refresh to see results.</div>` : ""}</div>
<form method="post" action="/app/brand/${b.id}/run" style="margin-top:10px;display:inline"><button class="btn alt">Run now (1/day)</button></form>
<form method="post" action="/app/brand/${b.id}/delete" style="display:inline" onsubmit="return confirm('Delete this brand and all its data?')"><button class="btn alt" style="color:#b91c1c">Delete brand</button></form></div>
<div class="card" style="margin-top:12px"><b>Client report link</b> ${b.report_token ? `<div class="small" style="word-break:break-all;margin:6px 0"><a href="/r/${esc(b.report_token)}">${esc(origin)}/r/${esc(b.report_token)}</a></div>
<form method="post" action="/app/brand/${b.id}/share" style="display:inline"><input type="hidden" name="op" value="regenerate"><button class="btn alt">Regenerate</button></form> <form method="post" action="/app/brand/${b.id}/share" style="display:inline"><input type="hidden" name="op" value="revoke"><button class="btn alt">Revoke</button></form>`
 : `<form method="post" action="/app/brand/${b.id}/share" style="margin-top:6px"><input type="hidden" name="op" value="enable"><button class="btn alt">Create shareable link</button></form>`}</div>
${dashboardHtml(d, b)}`, SORT_JS);

export const billingPage = (user, plan, wallet, q, requested) => shell("Billing", user, plan, `<h1>Billing</h1>${msg(q)}
<div class="grid">${Object.entries(PLANS).map(([k, p]) => `<div class="card"><h3>${p.name}</h3><div class="price">$${p.price}<span class="small mut">/mo</span></div><p class="small">${p.brands} brand(s) · ${p.prompts} prompts each${p.whitelabel ? " · white-label reports" : ""}</p></div>`).join("")}</div>
<h2>Pay</h2><p>Pay by <b>card</b> (Visa / Mastercard) through ${CARD_PROVIDER.name}, or send <b>USDT</b> yourself. Choose your plan and method; the operator activates your plan as soon as the payment arrives.</p>
<form class="f" method="post" action="/app/billing/request"><label>Plan</label><select name="plan">${Object.entries(PLANS).map(([k, p]) => `<option value="${k}"${q.plan === k ? " selected" : ""}>${p.name} $${p.price}/mo</option>`).join("")}</select>
<label>Your name</label><input name="name" required><label>Email</label><input type="email" name="email" value="${esc(user.email)}" required>
<p><button class="btn" name="method" value="card">Pay with card</button> <button class="btn alt" name="method" value="usdt">Pay with USDT (TRC20)</button></p></form>
${requested ? payPanel(PLANS[q.plan] ? q.plan : null, q.method === "card" ? "card" : "usdt", wallet) : ""}`, COPY_JS);

const COPY_JS = `<script>document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{const t=document.getElementById(b.dataset.copy).innerText.trim();navigator.clipboard.writeText(t).then(()=>{b.innerText='Copied';setTimeout(()=>b.innerText='Copy address',1500)})});</script>`;
const walletBox = (wallet) => wallet
  ? `<p><code id="wallet" style="word-break:break-all">${esc(wallet)}</code> <button type="button" class="btn alt" data-copy="wallet">Copy address</button></p>`
  : `<p class="mut">(The operator will email you the address.)</p>`;
const payPanel = (planKey, method, wallet) => {
  const p = planKey ? PLANS[planKey] : null;
  if (method === "card" && p) return `<div class="card" id="pay"><h3>Request received — pay $${p.price} by card</h3>
<p>You pay by card via ${CARD_PROVIDER.name}; it is converted to USDT and sent to us. The provider may ask you to verify your identity. Fee ~${CARD_PROVIDER.feePct[planKey]}%: it is taken from the USDT we receive, and ${CARD_PROVIDER.name} shows your final card total before you pay.</p>
<ol><li>Copy our wallet address:${walletBox(wallet)}</li>
<li><a class="btn" href="${esc(cardCheckoutUrl(planKey))}" target="_blank" rel="noopener noreferrer">Open ${CARD_PROVIDER.name}: $${p.price} → USDT (Tron)</a><br><span class="small mut">The amount ($${p.price} USD) and USDT on the Tron (TRC20) network are already filled in.</span></li>
<li>On the “Enter address” step, paste our address into <b>Destination address (USDT)</b>, then pay by card.</li></ol>
<p class="small mut">The operator activates your ${p.name} plan after the USDT is visible on Tron (usually within a few hours). Questions or a failed payment: reply to the email you used here. Refunds are handled case by case by the operator.</p></div>`;
  return `<div class="card" id="pay"><h3>Request received</h3><p>Send ${p ? `<b>${p.price} USDT</b>` : "the amount for your plan"} on the <b>TRC20 (Tron) network</b> (other networks lose the coins) to:</p>${walletBox(wallet)}<p class="small mut">The operator activates your account after the payment is visible on Tron. Refunds are handled case by case by the operator.</p></div>`;
};

export const settingsPage = (user, plan, s, q) => shell("Agency settings", user, plan, `<h1>Agency settings</h1>${msg(q)}
<p class="mut">White-label reports (your name, logo, colour, no GEO Tracker branding) are part of the Agency plan. Starter reports show “Powered by GEO Tracker”.</p>
<form class="f" method="post" action="/app/settings" enctype="multipart/form-data"><label>Agency name</label><input name="agency_name" value="${esc(s?.agency_name || "")}" maxlength="60">
<label>Accent colour</label><input name="accent" value="${esc(s?.accent || "#4f46e5")}" placeholder="#4f46e5"><label>Logo (PNG or SVG, up to 500 KB)</label><input type="file" name="logo" accept="image/png,image/svg+xml">
${s?.logo_b64 ? '<p class="small">A logo is uploaded.</p>' : ""}<p><button class="btn">Save</button></p></form>`);

export const adminPage = (users, reqs, q) => page({ title: "Admin — GEO Tracker", desc: "admin", path: "/admin", noindex: true, body: `<main class="wrap"><h1>Operator admin</h1>${msg(q)}
<h2>Activate a plan</h2><form class="f" method="post" action="/admin/activate"><label>User email</label><input name="email" required><label>Plan</label><select name="plan"><option>starter</option><option>agency</option></select><label>Days</label><input name="days" value="30"><p><button class="btn">Activate</button></p></form>
<h2>Open requests</h2><table><tr><th>Date</th><th>Email</th><th>Name</th><th>Plan</th><th>Method</th><th>Status</th></tr>${reqs.map((r) => `<tr><td>${esc(r.created_at.slice(0, 16))}</td><td>${esc(r.email)}</td><td>${esc(r.name)}</td><td>${esc(r.plan)}</td><td>${esc(r.method || "usdt")}</td><td>${esc(r.status)}</td></tr>`).join("")}</table>
<h2>Users</h2><table><tr><th>Email</th><th>Plan</th><th>Status</th><th>Until</th></tr>${users.map((u) => `<tr><td>${esc(u.email)}</td><td>${esc(u.plan)}</td><td>${esc(u.status)}</td><td>${esc((u.period_end || u.trial_ends_at || "").slice(0, 10))}</td></tr>`).join("")}</table></main>` });
