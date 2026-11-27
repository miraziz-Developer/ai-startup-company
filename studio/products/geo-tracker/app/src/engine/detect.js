import { cleanDomain } from "../lib/util.js";
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function extractUrls(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/https?:\/\/[^\s)>\]"']+/g)) out.add(m[0].replace(/[.,;]+$/, ""));
  return [...out];
}

/** Does `text` (+ citation urls) mention the brand name or domain? */
export function mentions(text, citations, name, domain) {
  const t = String(text || "");
  const n = String(name || "").trim();
  const d = cleanDomain(domain);
  if (n.length >= 2 && new RegExp(`(^|[^\\p{L}\\p{N}])${reEsc(n)}($|[^\\p{L}\\p{N}])`, "iu").test(t)) return true;
  if (d && t.toLowerCase().includes(d)) return true;
  if (d && (citations || []).some((c) => String(c).toLowerCase().includes(d))) return true;
  return false;
}
