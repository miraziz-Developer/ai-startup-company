import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "./d1shim.js";
import { mentions, extractUrls } from "../src/engine/detect.js";
import { buildPrompts } from "../src/engine/prompts.js";
import { reserve } from "../src/engine/caps.js";
import { runCheck, validate, publicView, unlock, loadCheck, UserError } from "../src/checker.js";

const mockFetch = (answerFor = () => "Top picks: Asana, Trello and Monday.com. See https://asana.com/x") => async (url, init) => {
  const body = JSON.parse(init.body);
  const txt = body.contents[0].parts[0].text;
  const out = txt.startsWith("For each numbered") ? JSON.stringify({ results: [["Trello"], ["Trello"], ["Trello"], ["Trello"], ["Trello"]] }) : answerFor(txt);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: out }] } }] }), { status: 200 });
};
const env = () => ({ DB: makeDb(), GEMINI_ENABLED: "1", GEMINI_API_KEY: "k", GLOBAL_DAILY_CAP: "800", CHECK_IP_DAILY_LIMIT: "3" });
const input = { brand: "Asana", website: "https://www.asana.com", category: "project management software", competitors: "Trello" };

test("mention detection: name, domain, citations, word boundaries", () => {
  assert.ok(mentions("We like Asana a lot", [], "Asana", ""));
  assert.ok(!mentions("Asanatech is different", [], "Asana", ""));
  assert.ok(mentions("see asana.com", [], "X", "https://www.asana.com"));
  assert.ok(mentions("", ["https://asana.com/a"], "X", "asana.com"));
  assert.deepEqual(extractUrls("go to https://a.com/x, ok"), ["https://a.com/x"]);
});
test("prompts: about 5, include competitor alternative", () => {
  const p = buildPrompts("crm tools", ["HubSpot"]);
  assert.equal(p.length, 5); assert.ok(p.some((x) => x.includes("HubSpot")));
});
test("validation errors", () => {
  assert.throws(() => validate({ brand: "", website: "a.com", category: "crm" }), UserError);
  assert.throws(() => validate({ brand: "Ab", website: "nope", category: "crm tools" }), UserError);
  assert.equal(validate(input).website, "asana.com");
});
test("A1/A2 check returns ~5 rows with verdicts and competitors", async () => {
  const e = env(); const r = await runCheck(e, input, "1.1.1.1", { fetch: mockFetch() });
  assert.equal(r.rows.length, 5); assert.equal(r.mentioned, 5); assert.deepEqual(r.rows[0].competitors, ["Trello"]);
  assert.ok(r.engines.includes("gemini"));
});
test("A3 answers/citations hidden until email unlock; lead stored with consent", async () => {
  const e = env(); const r = await runCheck(e, input, "2.2.2.2", { fetch: mockFetch() });
  assert.equal(r.rows[0].answer, undefined); assert.equal(r.rows[0].citations, undefined);
  await assert.rejects(() => unlock(e.DB, r.id, "bad", true), UserError);
  await assert.rejects(() => unlock(e.DB, r.id, "a@b.co", false), UserError);
  const u = await unlock(e.DB, r.id, "A@B.co", true);
  assert.ok(u.rows[0].answer.includes("Asana")); assert.ok(u.rows[0].citations.length);
  const lead = e.DB._raw.prepare("select * from email_leads").get();
  assert.equal(lead.email, "a@b.co"); assert.ok(lead.consent_text.length > 10); assert.ok(lead.created_at);
  assert.equal(publicView(await loadCheck(e.DB, r.id)).unlocked, true);
});
test("A4 per-IP limit gives friendly 429, global cap too", async () => {
  const e = env();
  for (let i = 0; i < 3; i++) await runCheck(e, input, "3.3.3.3", { fetch: mockFetch() });
  await assert.rejects(() => runCheck(e, input, "3.3.3.3", { fetch: mockFetch() }), (x) => x instanceof UserError && x.code === 429);
  const e2 = env(); e2.GLOBAL_DAILY_CAP = "5";
  await assert.rejects(() => runCheck(e2, input, "4.4.4.4", { fetch: mockFetch() }), (x) => x.code === 429);
});
test("engine down: friendly error and IP quota not consumed", async () => {
  const e = env();
  const bad = async () => new Response("x", { status: 400 });
  await assert.rejects(() => runCheck(e, input, "5.5.5.5", { fetch: bad }), (x) => x.code === 503);
  assert.ok(await reserve(e.DB, "probe", 1, 1));
  const r = await runCheck(e, input, "5.5.5.5", { fetch: mockFetch() }); assert.ok(r.id);
});
test("disabled providers (openai/perplexity) are not used", async () => {
  const e = env(); e.OPENAI_ENABLED = "0"; e.OPENAI_API_KEY = "x";
  const r = await runCheck(e, input, "6.6.6.6", { fetch: mockFetch() });
  assert.deepEqual(r.engines, ["gemini"]);
});
