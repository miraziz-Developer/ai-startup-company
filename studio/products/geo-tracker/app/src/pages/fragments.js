import { esc } from "../lib/util.js";

export function trendSvg(trend) {
  if (trend.length < 1) return '<p class="mut">No completed runs yet.</p>';
  const W = 640, H = 200, P = 30;
  const x = (i) => P + (trend.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (trend.length - 1));
  const y = (v) => H - P - (v / 100) * (H - 2 * P);
  const pts = trend.map((t, i) => `${x(i).toFixed(1)},${y(t.pct).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Share of voice trend" style="max-width:${W}px">
<line x1="${P}" y1="${y(0)}" x2="${W - P}" y2="${y(0)}" stroke="#cbd5e1"/><line x1="${P}" y1="${y(100)}" x2="${W - P}" y2="${y(100)}" stroke="#e2e8f0"/>
<text x="2" y="${y(100) + 4}" font-size="11" fill="#64748b">100%</text><text x="8" y="${y(0) + 4}" font-size="11" fill="#64748b">0%</text>
<polyline fill="none" stroke="var(--acc)" stroke-width="3" points="${pts}"/>
${trend.map((t, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(t.pct).toFixed(1)}" r="4" fill="var(--acc)"><title>${esc(t.date)}: ${t.pct}%</title></circle><text x="${x(i).toFixed(1)}" y="${H - 8}" font-size="10" text-anchor="middle" fill="#64748b">${esc(t.date.slice(5))}</text>`).join("")}</svg>`;
}

/** Shared by the dashboard and the public report. */
export function dashboardHtml(d, brand) {
  const L = d.latest;
  if (!L) return `<div class="note">${d.open ? "The first run is in progress or queued. Refresh in a minute." : "No completed run yet."}</div>`;
  const sov = L.sov.map((s) => `<tr><td>${esc(s.name)}${s.isBrand ? " <span class='badge'>brand</span>" : ""}</td><td>${s.pct}%</td><td><div style="background:#e2e8f0;border-radius:6px;height:10px;width:200px"><div style="background:${s.isBrand ? "var(--acc)" : "#94a3b8"};height:10px;border-radius:6px;width:${s.pct * 2}px"></div></div></td></tr>`).join("");
  const rows = L.perPrompt.map((p) => `<tr><td>${esc(p.text)}</td><td>${!p.answered ? '<span class="mut">no answer</span>' : p.brand ? '<span class="yes">✓ mentioned</span>' : '<span class="no">✗ not mentioned</span>'}</td><td>${p.competitors.map((c) => `<span class="badge">${esc(c)}</span>`).join("")}</td></tr>`).join("");
  const cites = L.citations.slice(0, 50).map((c) => `<tr><td>${esc(c.domain)}</td><td class="small" style="word-break:break-all">${esc(c.url)}</td><td>${c.count}</td><td class="small">${esc(c.prompt)}</td></tr>`).join("");
  const eng = d.engines.map((e) => ({ gemini: "Gemini", openai: "ChatGPT (OpenAI)", perplexity: "Perplexity" }[e] || e)).join(", ");
  return `<h2>Share of voice</h2><p class="mut">Share of ${L.answered} answered prompts that name each brand. Engines checked: ${esc(eng)}. Answers vary between runs.</p>
<table><tr><th>Brand</th><th>Share</th><th></th></tr>${sov}</table>
<h2>Trend (${d.trend.length} run${d.trend.length === 1 ? "" : "s"})</h2>${trendSvg(d.trend)}
<h2>Prompts — latest verdict</h2><table><tr><th>Prompt</th><th>${esc(brand.name)}</th><th>Competitors named</th></tr>${rows}</table>
<h2>Citations</h2>${L.citations.length ? `<table class="sortable"><thead><tr><th data-k="0">Domain ↕</th><th data-k="1">URL ↕</th><th data-k="2" data-n="1">Count ↕</th><th data-k="3">Prompt ↕</th></tr></thead><tbody>${cites}</tbody></table>` : '<p class="mut">No sources were returned by the engines in this run (Gemini free tier returns no live citations; URLs appear only if the answer text contains them).</p>'}`;
}
export const SORT_JS = `<script>document.querySelectorAll('table.sortable th').forEach(th=>th.onclick=()=>{const t=th.closest('table'),b=t.tBodyes||t.querySelector('tbody'),k=+th.dataset.k,n=th.dataset.n,d=th.dir=(th.dir==='a'?'d':'a');[...b.rows].sort((x,y)=>{let a=x.cells[k].innerText,c=y.cells[k].innerText;if(n){a=+a;c=+c}return (a>c?1:a<c?-1:0)*(d==='a'?1:-1)}).forEach(r=>b.appendChild(r))});</script>`;
