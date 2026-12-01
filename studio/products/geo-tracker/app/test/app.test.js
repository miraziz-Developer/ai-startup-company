import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "./d1shim.js";
import { upsertUser } from "../src/auth.js";
import { createBrand, deleteBrand, listBrands, setReportToken, getBrand } from "../src/brands.js";
import { planFor } from "../src/brands.js";
import { runNow, processRuns, scheduleWeekly, dashboardData, enqueueRun, summarize } from "../src/runs.js";
import { setSubscription, access } from "../src/plans.js";
import { handleWebhook, hmacHex, activateByEmail } from "../src/billing.js";
import { UserError } from "../src/checker.js";
import worker from "../src/worker.js";

const mockFetch = async (url, init) => {
  const t = JSON.parse(init.body).contents[0].parts[0].text;
  const out = t.includes("alt") ? "Try Zeta and https://zeta.io/a" : "Acme is great, also Zeta. See https://acme.com/x";
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: out }] } }] }), { status: 200 });
};
const mkEnv = () => ({ DB: makeDb(), GEMINI_ENABLED: "1", GEMINI_API_KEY: "k", GLOBAL_DAILY_CAP: "800", BILLING_WEBHOOK_SECRET: "s3cret", OPERATOR_EMAILS: "op@x.co" });
const input = (o = {}) => ({ name: "Acme", domain: "acme.com", category: "crm tools", competitors: "Zeta, Beta", prompts: ["best crm", "alt to zeta"], ...o });

test("D1 signup starts 7-day trial; expiry makes account read-only", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  const p = await planFor(e.DB, u.id); assert.ok(p.active && p.trial);
  const sub = await e.DB.prepare("select * from subscriptions where user_id=?").bind(u.id).first();
  assert.ok(Math.abs(Date.parse(sub.trial_ends_at) - Date.now() - 7 * 86400e3) < 5000);
  assert.equal(access(sub, Date.now() + 8 * 86400e3).active, false);
  await e.DB.prepare("update subscriptions set trial_ends_at=? where user_id=?").bind(new Date(Date.now() - 1000).toISOString(), u.id).run();
  await assert.rejects(() => createBrand(e.DB, u.id, input()), (x) => x instanceof UserError && x.code === 402);
});
test("B2 plan limits enforced server-side", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  await setSubscription(e.DB, u.id, { plan: "starter", periodEnd: new Date(Date.now() + 86400e3).toISOString() });
  await createBrand(e.DB, u.id, input());
  await assert.rejects(() => createBrand(e.DB, u.id, input({ name: "B2" })), /allows 1 brand/);
  await assert.rejects(() => createBrand(e.DB, u.id, input({ prompts: Array.from({ length: 26 }, (_, i) => "p" + i) })), /25 prompts/);
  await setSubscription(e.DB, u.id, { plan: "agency", periodEnd: new Date(Date.now() + 86400e3).toISOString() });
  for (let i = 0; i < 9; i++) await createBrand(e.DB, u.id, input({ name: "Br" + i }));
  await assert.rejects(() => createBrand(e.DB, u.id, input({ name: "x1" })), /allows 10 brands/);
});
test("B3/B4/B5 runs produce SoV, citations, trend; run-now 1/day; retry once", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  const id = await createBrand(e.DB, u.id, input()); const b = await getBrand(e.DB, u.id, id);
  await enqueueRun(e.DB, e, b, u.id, "initial");
  await processRuns(e, { fetch: mockFetch });
  let d = await dashboardData(e.DB, await getBrand(e.DB, u.id, id));
  assert.equal(d.latest.sov[0].pct, 50); assert.equal(d.latest.sov.find((s) => s.name === "Zeta").pct, 100);
  assert.ok(d.latest.citations.length >= 1); assert.equal(d.trend.length, 1); assert.ok(d.lastRun && d.nextRun);
  await runNow(e.DB, e, u.id, b);
  await assert.rejects(() => runNow(e.DB, e, u.id, b), /1 per day/);
  // seed an older run for trend, then process the new one
  await processRuns(e, { fetch: mockFetch });
  d = await dashboardData(e.DB, b); assert.equal(d.trend.length, 2);
  // failure retried once then recorded
  await e.DB.prepare("update brands set last_manual_day=null").run();
  await runNow(e.DB, e, u.id, b);
  const bad = async () => new Response("x", { status: 400 });
  await processRuns(e, { fetch: bad }); await processRuns(e, { fetch: bad });
  const last = await e.DB.prepare("select * from runs order by id desc limit 1").first();
  assert.equal(last.status, "done"); assert.ok(last.error.includes("failed after retry")); assert.equal(last.attempts, 1);
});
test("caps: user daily cap leaves run queued", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  const id = await createBrand(e.DB, u.id, input({ prompts: Array.from({ length: 25 }, (_, i) => "prompt " + i) }));
  const b = await getBrand(e.DB, u.id, id); await enqueueRun(e.DB, e, b, u.id, "initial");
  e.GLOBAL_DAILY_CAP = "10";
  const n = await processRuns(e, { fetch: mockFetch });
  assert.equal(n, 10);
  const r = await e.DB.prepare("select status from runs").first(); assert.equal(r.status, "running");
});
test("weekly scheduler enqueues only due brands of active accounts", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  const id = await createBrand(e.DB, u.id, input());
  await e.DB.prepare("update brands set created_at=?").bind(new Date(Date.now() - 8 * 86400e3).toISOString()).run();
  assert.equal(await scheduleWeekly(e), 1); assert.equal(await scheduleWeekly(e), 0);
});
test("B6 delete brand removes its data; only owner sees brand", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" }); const o = await upsertUser(e.DB, { email: "o@x.co" });
  const id = await createBrand(e.DB, u.id, input()); const b = await getBrand(e.DB, u.id, id);
  assert.equal(await getBrand(e.DB, o.id, id), null);
  await assert.rejects(() => deleteBrand(e.DB, o.id, id), UserError);
  await enqueueRun(e.DB, e, b, u.id, "x"); await processRuns(e, { fetch: mockFetch });
  await deleteBrand(e.DB, u.id, id);
  for (const t of ["answers", "runs", "prompts", "competitors", "brands"]) assert.equal((await e.DB.prepare(`select count(*) c from ${t}`).first()).c, 0);
});
test("D3 webhook: signature verified, idempotent, sets plan", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  const body = JSON.stringify({ id: "evt_1", type: "subscription.activated", email: "A@x.co", plan: "agency", period_end: "2099-01-01T00:00:00Z" });
  assert.equal((await handleWebhook(e, body, "bad")).status, 401);
  assert.equal((await handleWebhook(e, body, await hmacHex("s3cret", body))).status, 200);
  assert.equal((await planFor(e.DB, u.id)).plan, "agency");
  assert.equal((await handleWebhook(e, body, await hmacHex("s3cret", body))).body.duplicate, true);
});
test("D2 operator activation updates plan instantly", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  await activateByEmail(e.DB, "a@x.co", "agency", 30);
  const p = await planFor(e.DB, u.id); assert.equal(p.plan, "agency"); assert.equal(p.trial, undefined); assert.ok(p.active);
});
test("C1-C4 public report: token, revoke, whitelabel only on Agency", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "a@x.co" });
  await setSubscription(e.DB, u.id, { plan: "starter", periodEnd: new Date(Date.now() + 86400e3).toISOString() });
  const id = await createBrand(e.DB, u.id, input()); const b = await getBrand(e.DB, u.id, id);
  await enqueueRun(e.DB, e, b, u.id, "x"); await processRuns(e, { fetch: mockFetch });
  const t1 = await setReportToken(e.DB, u.id, id, true);
  const get = (t) => worker.fetch(new Request("https://x.dev/r/" + t), e, { waitUntil() {} });
  let r = await get(t1); assert.equal(r.status, 200);
  let h = await r.text(); assert.ok(h.includes("Powered by")); assert.ok(h.includes("Share of voice"));
  await setSubscription(e.DB, u.id, { plan: "agency", periodEnd: new Date(Date.now() + 86400e3).toISOString() });
  await e.DB.prepare("insert into agency_settings (user_id,agency_name,accent) values (?,?,?)").bind(u.id, "Bright Agency", "#ff0000").run();
  h = await (await get(t1)).text(); assert.ok(!h.includes("Powered by")); assert.ok(!h.includes("GEO Tracker —")); assert.ok(h.includes("Bright Agency"));
  const t2 = await setReportToken(e.DB, u.id, id, true);
  assert.equal((await get(t1)).status, 404); assert.equal((await get(t2)).status, 200);
  await setReportToken(e.DB, u.id, id, false); assert.equal((await get(t2)).status, 404);
});
test("app routes require login; admin hidden", async () => {
  const e = mkEnv(); const f = (p) => worker.fetch(new Request("https://x.dev" + p, { redirect: "manual" }), e, { waitUntil() {} });
  assert.equal((await f("/app/brand/1")).status, 303);
  assert.equal((await f("/admin")).status, 303);
  assert.ok((await (await f("/app")).text()).includes("Continue with Google"));
});
test("summarize ignores errored answers", () => {
  const s = summarize([{ prompt_id: 1, error: 1 }, { prompt_id: 2, error: 0, brand_hit: 1, competitor_hits: "[]", citations: "[]" }], [{ id: 1, text: "a" }, { id: 2, text: "b" }], "Acme", []);
  assert.equal(s.answered, 1); assert.equal(s.sov[0].pct, 100);
});

import { GUIDES } from "../src/guides.generated.js";
import { validate } from "../src/checker.js";
test("guides generated, no placeholders left; src sanitized", () => {
  assert.equal(GUIDES.length, 10);
  for (const g of GUIDES) { assert.ok(g.html.includes("<h1>") || g.html.includes("<h2>")); assert.ok(!g.html.includes("{{")); assert.ok(g.html.includes('href="/check?src=')); }
  assert.equal(validate({ brand: "Acme", website: "acme.com", category: "crm software", src: "SEO-x<script>" }).src, "seo-xscript");
});

test("B1 trial starts with Agency features and a capped daily call limit", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "t@x.co" });
  const p = await planFor(e.DB, u.id);
  assert.equal(p.plan, "agency"); assert.ok(p.trial && p.active);
  assert.equal(p.limits.whitelabel, true); assert.equal(p.limits.brands, 10);
  assert.ok(p.limits.dailyCalls < 300);
  await createBrand(e.DB, u.id, input()); await createBrand(e.DB, u.id, input({ name: "Acme2", domain: "acme2.com" }));
});

test("N1 POST with empty body does not 500", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "n@x.co" });
  const id = await createBrand(e.DB, u.id, input());
  const { createSession } = await import("../src/auth.js").catch(() => ({}));
  // unauthenticated POST must redirect, never throw
  const r = await worker.fetch(new Request("https://x.dev/app/brand/" + id + "/share", { method: "POST" }), e, { waitUntil() {} });
  assert.ok(r.status < 500);
});

import { createSession } from "../src/auth.js";
test("N1b authed POST /app/settings with no body and no content-type does not 500", async () => {
  const e = mkEnv(); const u = await upsertUser(e.DB, { email: "s@x.co" }); const sid = await createSession(e.DB, u.id);
  await setSubscription(e.DB, u.id, { plan: "agency", periodEnd: new Date(Date.now() + 86400e3).toISOString() });
  const r = await worker.fetch(new Request("https://x.dev/app/settings", { method: "POST", redirect: "manual", headers: { cookie: "gt_sid=" + sid } }), e, { waitUntil() {} });
  assert.equal(r.status, 303);
});
import { cardCheckoutUrl, CARD_PROVIDER } from "../src/billing.js";
test("E1 card on-ramp: link prefilled per plan, request recorded with method, wallet from env only", async () => {
  for (const [k, price] of [["starter", 49], ["agency", 149]]) {
    const u = new URL(cardCheckoutUrl(k));
    assert.equal(u.origin + u.pathname, "https://changelly.com/buy");
    assert.equal(u.searchParams.get("from"), "usd"); assert.equal(u.searchParams.get("to"), "usdtrx"); assert.equal(u.searchParams.get("amount"), String(price));
  }
  assert.throws(() => cardCheckoutUrl("free"));
  const e = { ...mkEnv(), PAYMENT_CRYPTO_WALLET: "TTestWalletAddr123" };
  const usr = await upsertUser(e.DB, { email: "c@x.co" }); const sid = await createSession(e.DB, usr.id);
  const f = (p, init = {}) => worker.fetch(new Request("https://x.dev" + p, { redirect: "manual", ...init, headers: { cookie: "gt_sid=" + sid, ...(init.headers || {}) } }), e, { waitUntil() {} });
  const page0 = await (await f("/app/billing")).text();
  assert.ok(page0.includes("Pay with card") && page0.includes("Pay with USDT")); assert.ok(!page0.includes("TTestWalletAddr123"));
  const r = await f("/app/billing/request", { method: "POST", body: new URLSearchParams({ plan: "agency", name: "Cara", email: "c@x.co", method: "card" }) });
  assert.equal(r.status, 303); const loc = r.headers.get("location"); assert.ok(loc.includes("method=card") && loc.includes("plan=agency"));
  const row = await e.DB.prepare("select * from billing_requests").first(); assert.equal(row.method, "card"); assert.equal(row.plan, "agency"); assert.equal(row.status, "open");
  const h = await (await f(loc)).text();
  assert.ok(h.includes("changelly.com/buy?from=usd&amp;to=usdtrx&amp;amount=149")); assert.ok(h.includes("TTestWalletAddr123"));
  assert.ok(h.includes(`Fee ~${CARD_PROVIDER.feePct.agency}%`) && h.includes("verify your identity"));
  const r2 = await f("/app/billing/request", { method: "POST", body: new URLSearchParams({ plan: "starter", name: "Cara", email: "c@x.co", method: "usdt" }) });
  const h2 = await (await f(r2.headers.get("location"))).text(); assert.ok(h2.includes("49 USDT") && !h2.includes("changelly.com/buy"));
  await activateByEmail(e.DB, "c@x.co", "agency", 30);
  assert.equal((await e.DB.prepare("select count(*) c from billing_requests where status='activated'").first()).c, 2);
});
