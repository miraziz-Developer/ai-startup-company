import { esc } from "../lib/util.js";
export const SITE = "GEO Tracker";
export const CSS = `
:root{--bg:#fff;--fg:#0f172a;--mut:#64748b;--line:#e2e8f0;--acc:#4f46e5;--acc2:#eef2ff;--ok:#047857;--bad:#b91c1c}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--fg);background:var(--bg)}
a{color:var(--acc)}.wrap{max-width:1000px;margin:0 auto;padding:0 20px}
header.top{border-bottom:1px solid var(--line)}header.top .wrap{display:flex;align-items:center;justify-content:space-between;height:60px}
.logo{font-weight:800;text-decoration:none;color:var(--fg)}nav a{margin-left:18px;text-decoration:none;color:var(--mut);font-size:15px}
h1{font-size:clamp(28px,5vw,46px);line-height:1.1;margin:.4em 0}h2{font-size:28px;margin:1.6em 0 .5em}
.btn{display:inline-block;background:var(--acc);color:#fff;border:0;border-radius:10px;padding:12px 20px;font-weight:600;font-size:16px;text-decoration:none;cursor:pointer}
.btn.alt{background:var(--acc2);color:var(--acc)}.btn[disabled]{opacity:.6}
.hero{padding:56px 0 24px}.hero p{font-size:19px;color:var(--mut);max-width:680px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.card{border:1px solid var(--line);border-radius:14px;padding:20px}.card h3{margin:.2em 0}
.price{font-size:34px;font-weight:800}.mut{color:var(--mut)}.small{font-size:14px}
details{border-bottom:1px solid var(--line);padding:12px 0}summary{cursor:pointer;font-weight:600}
footer{border-top:1px solid var(--line);margin-top:60px;padding:28px 0;color:var(--mut);font-size:14px}
form.f label{display:block;font-weight:600;margin:14px 0 4px}form.f input[type=text],form.f input[type=email],form.f input:not([type]){width:100%;padding:11px 12px;border:1px solid #cbd5e1;border-radius:9px;font-size:16px}
.err{background:#fef2f2;color:var(--bad);border:1px solid #fecaca;border-radius:9px;padding:10px 12px;margin:12px 0}
.row{border:1px solid var(--line);border-radius:12px;padding:14px;margin:10px 0}.yes{color:var(--ok);font-weight:700}.no{color:var(--bad);font-weight:700}
.badge{display:inline-block;background:var(--acc2);color:var(--acc);border-radius:99px;padding:2px 10px;font-size:13px;margin:2px 4px 2px 0}
.big{font-size:42px;font-weight:800}.note{background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:14px;color:var(--mut)}
.blur{filter:blur(5px);user-select:none}pre.ans{white-space:pre-wrap;font:14px/1.5 inherit;background:#f8fafc;padding:10px;border-radius:8px}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid var(--line);padding:8px;text-align:left}
`;
export function page({ title, desc, path = "/", body, extraHead = "", noindex = false, bare = false }) {
  const t = esc(title), d = esc(desc || "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t}</title><meta name="description" content="${d}">${noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:type" content="website"><meta property="og:site_name" content="${SITE}">
<meta name="twitter:card" content="summary"><link rel="canonical" href="__ORIGIN__${esc(path)}">
<style>${CSS}</style>${extraHead}</head><body>
${bare ? "" : `<header class="top"><div class="wrap"><a class="logo" href="/">◎ ${SITE}</a><nav><a href="/#pricing">Pricing</a><a href="/#faq">FAQ</a><a href="/check">Free check</a><a class="btn" style="color:#fff;margin-left:18px" href="/app">Start 7-day trial</a></nav></div></header>`}
${body}
${bare ? "" : `<footer><div class="wrap">© ${SITE} — run by an AI-run studio with a human owner. · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a><div class="featured" style="margin-top:8px;font-size:.85em;opacity:.8">Community: <a href="https://openhunts.com" target="_blank" title="OpenHunts Club"><img alt="OpenHunts Club Member" height="105" src="https://cdn.openhunts.com/badges/club.webp" style="width:120px;height:auto;vertical-align:middle" width="486"></a></div><div class="listed" style="margin-top:4px;font-size:.85em;opacity:.8">Listed on: <a href="https://www.indiehackers.com/product/geo-tracker" rel="noopener" target="_blank">Indie Hackers</a></div></div></footer>`}</body></html>`;
}
