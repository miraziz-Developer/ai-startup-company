import { html, json, token } from "./lib/util.js";
import { enabledEngines } from "./engine/providers.js";
import { runCheck, loadCheck, publicView, unlock, UserError } from "./checker.js";
import { landing } from "./pages/landing.js";
import { checkPage } from "./pages/check.js";
import { terms, privacy } from "./pages/legal.js";
import { isEmail } from "./lib/util.js";
import { currentUser, destroySession, googleStart, googleCallback, isOperator, cookieHeader } from "./auth.js";
import { planFor, listBrands, getBrand, createBrand, deleteBrand, setReportToken, requireActive } from "./brands.js";
import { runNow, processRuns, scheduleWeekly, firstRun, dashboardData } from "./runs.js";
import { suggestPrompts } from "./engine/prompts.js";
import { loginPage, dashboardPage, newBrandPage, brandPage, billingPage, settingsPage, adminPage } from "./pages/app.js";
import { reportPage } from "./pages/report.js";
import { handleWebhook, createBillingRequest, activateByEmail } from "./billing.js";
import { GUIDES } from "./guides.generated.js";
import { guidePage, guidesIndex } from "./pages/guides.js";
import { PLANS } from "./plans.js";

export const engineNote = (env) => {
  const names = enabledEngines(env).map((e) => e.label);
  return `Engines checked: ${names.join(", ") || "none"}${names.length < 3 ? " (more engines are added when enabled)" : ""}.`;
};
const redirect = (to, extra = {}) => new Response(null, { status: 303, headers: { location: to, ...extra } });
const qs = (o) => "?" + new URLSearchParams(o);
const fail = (to, e) => { if (e instanceof UserError) return redirect(to + qs({ err: e.message })); throw e; };

async function handle(req, env, ctx) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = req.method;
  const note = engineNote(env);
  const ip = req.headers.get("cf-connecting-ip") || "";
  const q = Object.fromEntries(url.searchParams);
  let mm;

  // ---------- public ----------
  if (m === "GET") {
    if (p === "/") return html(landing(note));
    if (p === "/check") return html(checkPage(note));
    if (p === "/terms") return html(terms());
    if (p === "/privacy") return html(privacy());
    if (p === "/guides") return html(guidesIndex(GUIDES));
    if ((mm = p.match(/^\/guides\/([a-z0-9-]+)$/))) { const g = GUIDES.find((x) => x.slug === mm[1]); return g ? html(guidePage(g)) : html(guidesIndex(GUIDES), 404); }
    if (p === "/robots.txt") return new Response(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /admin\nDisallow: /api\nDisallow: /r/\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { "content-type": "text/plain" } });
    if (p === "/sitemap.xml") return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/check", "/guides", ...GUIDES.map((g) => "/guides/" + g.slug), "/terms", "/privacy"].map((x) => `<url><loc>${url.origin}${x}</loc></url>`).join("")}</urlset>`, { headers: { "content-type": "application/xml" } });
    if ((mm = p.match(/^\/check\/([a-f0-9]{24})$/))) {
      const c = await loadCheck(env.DB, mm[1]);
      if (!c) return html(checkPage(note), 404);
      return html(checkPage(note, { id: c.id, ...publicView(c) }));
    }
    if (p === "/health") return json({ ok: true, engines: enabledEngines(env).map((e) => e.id) });
    if (p === "/auth/google") return env.GOOGLE_CLIENT_ID ? googleStart(env, url.origin) : html(loginPage({ err: "Google sign-in is not configured." }), 503);
    if (p === "/auth/google/callback") return (await googleCallback(env, req, url.origin)) || html(loginPage({ err: "Sign-in failed. Please try again." }), 400);
    // white-label report
    if ((mm = p.match(/^\/r\/([a-f0-9]{32})(\/logo)?$/))) {
      const brand = await env.DB.prepare(`SELECT * FROM brands WHERE report_token=?`).bind(mm[1]).first();
      if (!brand) return html(`<!doctype html><title>Not found</title><p>This report link is not valid.`, 404);
      const plan = await planFor(env.DB, brand.user_id);
      const whitelabel = plan.limits.whitelabel;
      const settings = await env.DB.prepare(`SELECT * FROM agency_settings WHERE user_id=?`).bind(brand.user_id).first();
      if (mm[2]) {
        if (!whitelabel || !settings?.logo_b64) return new Response("", { status: 404 });
        const bytes = Uint8Array.from(atob(settings.logo_b64), (c) => c.charCodeAt(0));
        return new Response(bytes, { headers: { "content-type": settings.logo_mime, "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "cache-control": "private, max-age=300" } });
      }
      const d = await dashboardData(env.DB, brand);
      return html(reportPage({ brand, d, whitelabel, settings, token: mm[1] }), 200, { "x-robots-tag": "noindex", "cache-control": "no-store" });
    }
  }
  if (m === "POST") {
    if (p === "/api/check") return json(await runCheck(env, await req.json().catch(() => ({})), ip, { agentKey: req.headers.get("x-agent-key") || "" }));
    if ((mm = p.match(/^\/api\/check\/([a-f0-9]{24})\/unlock$/))) {
      const body = await req.json().catch(() => ({}));
      return json(await unlock(env.DB, mm[1], body.email, body.consent));
    }
    if (p === "/api/waitlist") {
      const b = await req.json().catch(() => ({}));
      if (!isEmail(b.email)) return json({ error: "Enter a valid email address." }, 400);
      if (b.consent !== true) return json({ error: "Please tick the consent box." }, 400);
      await env.DB.prepare(`INSERT INTO email_leads (email,check_id,created_at,consent_text,source) VALUES (?,?,?,?,?)`).bind(b.email.toLowerCase(), null, new Date().toISOString(), "I agree to be emailed about GEO Tracker.", "waitlist").run();
      return json({ ok: true });
    }
    if (p === "/api/billing/webhook") {
      const r = await handleWebhook(env, await req.text(), req.headers.get("x-signature"));
      return json(r.body, r.status);
    }
    if (p === "/auth/logout") { await destroySession(env.DB, req); return redirect("/app", { "set-cookie": cookieHeader("", 0) }); }
  }

  // ---------- authenticated app ----------
  if (p === "/app" || p.startsWith("/app/") || p === "/admin" || p.startsWith("/admin/")) {
    const user = await currentUser(env.DB, req);
    if (!user) return m === "GET" && p === "/app" ? html(loginPage(q)) : redirect("/app");
    const plan = await planFor(env.DB, user.id);
    const form = m === "POST" && !(req.headers.get("content-type") || "").includes("multipart") ? Object.fromEntries(await req.formData().catch(() => new FormData())) : null;

    if (p === "/admin" || p.startsWith("/admin/")) {
      if (!isOperator(env, user)) return html("Not found", 404);
      if (m === "GET" && p === "/admin") {
        const users = (await env.DB.prepare(`SELECT u.email,s.plan,s.status,s.period_end,s.trial_ends_at FROM users u LEFT JOIN subscriptions s ON s.user_id=u.id ORDER BY u.id DESC LIMIT 200`).all()).results;
        const reqs = (await env.DB.prepare(`SELECT * FROM billing_requests ORDER BY id DESC LIMIT 100`).all()).results;
        return html(adminPage(users, reqs, q));
      }
      if (m === "POST" && p === "/admin/activate") {
        try { await activateByEmail(env.DB, form.email, form.plan, form.days); return redirect("/admin" + qs({ msg: "Activated." })); } catch (e) { return fail("/admin", e); }
      }
    }
    if (m === "GET") {
      if (p === "/app") return html(dashboardPage(user, plan, await listBrands(env.DB, user.id), q));
      if (p === "/app/new") return html(newBrandPage(user, plan, q));
      if (p === "/app/suggest") return json({ prompts: suggestPrompts(q.category || "your category", String(q.competitors || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5), plan.limits.prompts) });
      if (p === "/app/billing") return html(billingPage(user, plan, env.PAYMENT_CRYPTO_WALLET, q, q.requested === "1"));
      if (p === "/app/settings") return html(settingsPage(user, plan, await env.DB.prepare(`SELECT * FROM agency_settings WHERE user_id=?`).bind(user.id).first(), q));
      if ((mm = p.match(/^\/app\/brand\/(\d+)$/))) {
        const b = await getBrand(env.DB, user.id, mm[1]);
        if (!b) return html("Not found", 404);
        return html(brandPage(user, plan, b, await dashboardData(env.DB, b), url.origin, q));
      }
    }
    if (m === "POST") {
      if (p === "/app/brands") {
        try {
          const id = await createBrand(env.DB, user.id, { ...form, competitors: form.competitors, prompts: String(form.prompts || "").split("\n") });
          const b = await getBrand(env.DB, user.id, id);
          await firstRun(env.DB, env, b, user.id);
          ctx.waitUntil(processRuns(env, { maxCalls: 40 }).catch((e) => console.error("run", e)));
          return redirect(`/app/brand/${id}` + qs({ msg: "Brand created. The first run has started." }));
        } catch (e) { return fail("/app/new", e); }
      }
      if (p === "/app/billing/request") {
        try { const r = await createBillingRequest(env.DB, user, form); return redirect("/app/billing" + qs({ requested: "1", plan: r.plan, method: r.method })); } catch (e) { return fail("/app/billing", e); }
      }
      if (p === "/app/settings") {
        try {
          if (!plan.limits.whitelabel) throw new UserError("White-label settings are part of the Agency plan. Upgrade on the Billing page.", 403);
          requireActive(plan);
          const fd = await req.formData().catch(() => new FormData());
          const name = String(fd.get("agency_name") || "").trim().slice(0, 60);
          let accent = String(fd.get("accent") || "").trim();
          if (!/^#[0-9a-fA-F]{6}$/.test(accent)) accent = "#4f46e5";
          await env.DB.prepare(`INSERT INTO agency_settings (user_id,agency_name,accent) VALUES (?1,?2,?3) ON CONFLICT(user_id) DO UPDATE SET agency_name=?2,accent=?3`).bind(user.id, name, accent).run();
          const f = fd.get("logo");
          if (f && typeof f === "object" && f.size > 0) {
            if (f.size > 500 * 1024) throw new UserError("Logo must be 500 KB or smaller.");
            if (!["image/png", "image/svg+xml"].includes(f.type)) throw new UserError("Logo must be PNG or SVG.");
            const bytes = new Uint8Array(await f.arrayBuffer());
            let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
            await env.DB.prepare(`UPDATE agency_settings SET logo_mime=?, logo_b64=? WHERE user_id=?`).bind(f.type, btoa(bin), user.id).run();
          }
          return redirect("/app/settings" + qs({ msg: "Saved." }));
        } catch (e) { return fail("/app/settings", e); }
      }
      if ((mm = p.match(/^\/app\/brand\/(\d+)\/(run|delete|share)$/))) {
        const b = await getBrand(env.DB, user.id, mm[1]);
        if (!b) return html("Not found", 404);
        const back = `/app/brand/${b.id}`;
        try {
          if (mm[2] === "run") { await runNow(env.DB, env, user.id, b); ctx.waitUntil(processRuns(env, { maxCalls: 40 }).catch(() => {})); return redirect(back + qs({ msg: "Run started." })); }
          if (mm[2] === "delete") { await deleteBrand(env.DB, user.id, b.id); return redirect("/app" + qs({ msg: "Brand deleted." })); }
          if (mm[2] === "share") { requireActive(plan); await setReportToken(env.DB, user.id, b.id, form.op !== "revoke"); return redirect(back + qs({ msg: form.op === "revoke" ? "Link revoked." : "Link ready." })); }
        } catch (e) { return fail(back, e); }
      }
    }
  }
  return html(`<!doctype html><title>Not found</title><p>Not found. <a href="/">Home</a>`, 404);
}

export default {
  async fetch(req, env, ctx) {
    let res;
    try { res = await handle(req, env, ctx); }
    catch (e) {
      if (e instanceof UserError) res = json({ error: e.message }, e.code);
      else { console.error("unhandled", e?.stack || e); res = json({ error: "Something went wrong. Please try again." }, 500); }
    }
    if (res.headers.get("content-type")?.startsWith("text/html")) {
      const origin = new URL(req.url).origin;
      return new Response((await res.text()).replaceAll("__ORIGIN__", origin), { status: res.status, headers: res.headers });
    }
    return res;
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => { await scheduleWeekly(env); await processRuns(env, { maxCalls: 40 }); })().catch((e) => console.error("cron", e)));
  },
};
