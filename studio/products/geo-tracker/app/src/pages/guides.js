import { page } from "./layout.js";
import { esc } from "../lib/util.js";
const STYLE = `<style>.guide h2{font-size:24px}.guide table{margin:14px 0;font-size:15px}.guide blockquote{border-left:3px solid var(--line);margin:12px 0;padding-left:12px;color:var(--mut)}</style>`;
export const guidePage = (g) => page({ title: g.title, desc: g.description, path: "/guides/" + g.slug, extraHead: STYLE,
  body: `<main class="wrap guide" style="max-width:760px;padding-top:30px"><p class="small"><a href="/guides">Guides</a></p>${g.html}</main>` });
export const guidesIndex = (gs) => page({ title: "Guides — GEO Tracker", desc: "Guides on AI search visibility (GEO) for agencies.", path: "/guides",
  body: `<main class="wrap" style="padding-top:30px"><h1>Guides</h1>${gs.map((g) => `<div class="row"><a href="/guides/${esc(g.slug)}"><strong>${esc(g.title)}</strong></a><div class="mut small">${esc(g.description)}</div></div>`).join("")}</main>` });
