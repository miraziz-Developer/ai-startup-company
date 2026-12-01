import { enabledEngines } from "./engine/providers.js";
import { gemini } from "./engine/providers.js";
import { mentions } from "./engine/detect.js";
import { buildPrompts } from "./engine/prompts.js";
import { reserve, release } from "./engine/caps.js";
import { token, sha256, today, cleanDomain } from "./lib/util.js";

export class UserError extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }

export function validate(b) {
  const brand = String(b.brand || "").trim();
  const category = String(b.category || "").trim();
  const website = cleanDomain(b.website || "");
  if (brand.length < 2 || brand.length > 60) throw new UserError("Enter your brand name (2-60 characters).");
  if (!website || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(website)) throw new UserError("Enter a valid website, e.g. example.com.");
  if (category.length < 3 || category.length > 80) throw new UserError("Describe your category (3-80 characters), e.g. \"project management software\".");
  const competitors = (Array.isArray(b.competitors) ? b.competitors : String(b.competitors || "").split(","))
    .map((s) => String(s).trim()).filter(Boolean).slice(0, 2).map((s) => s.slice(0, 60));
  const src = String(b.src || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return { brand, website, category, competitors, src };
}

/** Run the free checker. deps.fetch is injectable for tests. */
export async function runCheck(env, input, ip, deps = {}) {
  const v = validate(input);
  const db = env.DB;
  const engines = enabledEngines(env);
  if (!engines.length) throw new UserError("The checker is temporarily unavailable. Please try again later.", 503);

  const isAgent = !!(env.AGENT_CHECK_KEY && deps.agentKey && deps.agentKey === env.AGENT_CHECK_KEY);
  const ipLimit = isAgent ? Number(env.AGENT_DAILY_LIMIT || 100) : Number(env.CHECK_IP_DAILY_LIMIT || 3);
  const ipHash = isAgent ? "agent" : (await sha256((env.IP_SALT || "geo") + ":" + (ip || "unknown"))).slice(0, 24);
  if (!(await reserve(db, "ip:" + ipHash, 1, ipLimit)))
    throw new UserError(`You have used the ${ipLimit} free checks for today. Come back tomorrow, or start the 7-day trial for unlimited tracking.`, 429);

  const prompts = buildPrompts(v.category, v.competitors);
  const callsNeeded = prompts.length * engines.length + 1;
  const globalCap = Number(env.GLOBAL_DAILY_CAP || 800);
  if (!(await reserve(db, "global", callsNeeded, globalCap))) {
    await release(db, "ip:" + ipHash, 1);
    throw new UserError("We have reached today's free check capacity. Please try again tomorrow (it resets at 00:00 UTC).", 429);
  }

  const rows = [];
  const answers = Array(prompts.length).fill("");
  const perPrompt = prompts.map(() => []);
  // limited concurrency to stay inside free-tier per-minute limits
  const jobs = [];
  prompts.forEach((p, i) => engines.forEach((e) => jobs.push({ i, e, p })));
  let idx = 0, ok = 0;
  const worker = async () => {
    while (idx < jobs.length) {
      const j = jobs[idx++];
      if (idx > 1 && !deps.fetch) await new Promise((r) => setTimeout(r, 1200));
      try {
        let r, err;
        for (let a = 0; a < 3 && !r; a++) {
          try { r = await j.e.ask(j.p, env, deps.fetch); } catch (e) { err = e; if (!deps.fetch) await new Promise((x) => setTimeout(x, 3000 * (a + 1))); }
        }
        if (!r) throw err;
        perPrompt[j.i].push({ engine: j.e.id, ...r }); ok++;
      } catch { perPrompt[j.i].push({ engine: j.e.id, error: true, text: "", citations: [] }); }
    }
  };
  await worker(); // sequential: Gemini free tier rate-limits parallel calls
  if (ok === 0) {
    await release(db, "ip:" + ipHash, 1);
    throw new UserError("The AI engine is busy right now. Please try again in a minute (this check was not counted).", 503);
  }

  prompts.forEach((p, i) => {
    const good = perPrompt[i].filter((x) => !x.error);
    answers[i] = good.map((x) => x.text).join("\n\n");
    const citations = [...new Set(good.flatMap((x) => x.citations))];
    const mentioned = good.some((x) => mentions(x.text, x.citations, v.brand, v.website));
    const compHit = v.competitors.filter((c) => good.some((x) => mentions(x.text, x.citations, c, "")));
    rows.push({ prompt: p, mentioned, answered: good.length > 0, answer: good[0]?.text || "", citations, competitors: compHit, others: [] });
  });
  try {
    const brands = await gemini.extractBrands(answers.map((a) => a || "(no answer)"), env, deps.fetch);
    const self = v.brand.toLowerCase();
    rows.forEach((r, i) => { const seen = new Set(v.competitors.map((x) => x.toLowerCase()));
      r.others = (brands[i] || []).filter((b) => { const k = String(b).toLowerCase().trim(); if (!k || k === self || seen.has(k) || mentions(b, [], v.brand, "") || v.competitors.some((x) => mentions(b, [], x, ""))) return false; seen.add(k); return true; }).slice(0, 6); });
  } catch { /* optional pass */ }

  const answeredRows = rows.filter((r) => r.answered);
  const mentionedCount = rows.filter((r) => r.mentioned).length;
  const id = token(12);
  const engineIds = engines.map((e) => e.id);
  await db.prepare(`INSERT INTO checks (id,created_at,ip_hash,brand,website,category,competitors,engines,result,mentioned,total,src) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, new Date().toISOString(), ipHash, v.brand, v.website, v.category, JSON.stringify(v.competitors), JSON.stringify(engineIds), JSON.stringify(rows), mentionedCount, answeredRows.length, v.src || null).run();
  return { id, ...publicView({ brand: v.brand, website: v.website, category: v.category, rows, engines: engineIds, mentioned: mentionedCount, total: answeredRows.length, unlocked: 0 }) };
}

/** What the user may see: summary always; answers and citations only when unlocked. */
export function publicView(c) {
  const unlocked = !!c.unlocked;
  return {
    brand: c.brand, website: c.website, category: c.category, engines: c.engines,
    mentioned: c.mentioned, total: c.total, unlocked,
    rows: c.rows.map((r) => ({
      prompt: r.prompt, mentioned: r.mentioned, answered: r.answered, competitors: r.competitors, others: r.others,
      ...(unlocked ? { answer: r.answer, citations: r.citations } : {}),
    })),
  };
}

export async function loadCheck(db, id) {
  if (!/^[a-f0-9]{24}$/.test(id || "")) return null;
  const r = await db.prepare(`SELECT * FROM checks WHERE id=?`).bind(id).first();
  if (!r) return null;
  // short-lived link: 7 days
  if (Date.now() - Date.parse(r.created_at) > 7 * 86400e3) return null;
  return { id: r.id, brand: r.brand, website: r.website, category: r.category, engines: JSON.parse(r.engines), rows: JSON.parse(r.result), mentioned: r.mentioned, total: r.total, unlocked: r.unlocked };
}

export const CONSENT_TEXT = "I agree to receive my GEO Tracker report and occasional product emails. I can unsubscribe any time.";
export async function unlock(db, id, email, consent) {
  const { isEmail } = await import("./lib/util.js");
  if (!isEmail(email)) throw new UserError("Enter a valid email address.");
  if (consent !== true) throw new UserError("Please tick the consent box to see the full report.");
  const c = await loadCheck(db, id);
  if (!c) throw new UserError("This result has expired or does not exist. Run a new check.", 404);
  await db.batch([
    db.prepare(`INSERT INTO email_leads (email,check_id,created_at,consent_text) VALUES (?,?,?,?)`).bind(email.toLowerCase(), id, new Date().toISOString(), CONSENT_TEXT),
    db.prepare(`UPDATE checks SET unlocked=1 WHERE id=?`).bind(id),
  ]);
  c.unlocked = 1;
  return publicView(c);
}
