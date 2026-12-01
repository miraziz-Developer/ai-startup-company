import { page } from "./layout.js";
import { esc } from "../lib/util.js";
import { dashboardHtml, SORT_JS } from "./fragments.js";

export function reportPage({ brand, d, whitelabel, settings, token }) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(settings?.accent || "") ? settings.accent : "#4f46e5";
  const agency = whitelabel && settings?.agency_name ? settings.agency_name : "";
  const logo = whitelabel && settings?.logo_b64 ? `<img src="/r/${esc(token)}/logo" alt="" style="max-height:48px;max-width:200px">` : "";
  const range = d.trend.length ? `${d.trend[0].date} – ${d.trend[d.trend.length - 1].date}` : "no completed runs";
  return page({ title: `AI visibility report — ${brand.name}`, desc: "AI visibility report", path: `/r/${token}`, noindex: true, bare: true,
    extraHead: `<style>:root{--acc:${accent}}@page{size:A4;margin:14mm}@media print{header.top,footer.sitefoot,.noprint{display:none!important}body{font-size:12px}table,.row,.card{page-break-inside:avoid}h2{page-break-after:avoid}}</style>`,
    body: `<main class="wrap" style="padding-top:20px"><div style="display:flex;justify-content:space-between;align-items:center">${logo}<div style="font-weight:700;font-size:18px">${esc(agency)}</div></div>
<h1>AI visibility report: ${esc(brand.name)}</h1><p class="mut">${esc(brand.domain)} · ${esc(brand.category)} · Period: ${esc(range)} · Generated ${new Date().toISOString().slice(0, 10)}</p>
<p class="noprint"><button class="btn" onclick="window.print()">Download PDF</button></p>${dashboardHtml(d, brand)}
${whitelabel ? "" : '<p class="small mut" style="margin-top:30px">Powered by <a href="/">GEO Tracker</a></p>'}</main>${SORT_JS}` });
}
