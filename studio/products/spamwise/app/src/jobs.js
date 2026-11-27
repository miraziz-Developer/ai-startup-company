// Scheduled jobs: digest, retention, plan expiry, group purge. Plus /stats.
import { sumStat, DAY, HOUR, dayKey } from './db.js';
import { getGroup, logRecipients, sendDM, t, userLang } from './core.js';
import { usedToday, groupCap } from './cap.js';
import { eraseGroup } from './dm.js';
import { expirePlans } from './billing.js';

export async function runDigests(app) {
  const now = app.now();
  for (const g of app.db.prepare("SELECT * FROM groups WHERE active=1 AND log_mode!='off'").all()) {
    const local = new Date(now + g.tz_offset * HOUR);
    if (local.getUTCHours() !== g.digest_hour) continue;
    const key = local.toISOString().slice(0, 10);
    const claim = app.db.prepare('INSERT OR IGNORE INTO digests_sent(chat_id,day) VALUES(?,?)').run(g.chat_id, key);
    if (!claim.changes) continue;
    const s = digestStats(app, g, now);
    if (s.checked === 0) continue;
    for (const uid of logRecipients(app, g.chat_id, g)) {
      const lang = userLang(app, uid, g);
      let text = t(lang, 'digest', { title: g.title, ...s, llm: s.llm, cap: groupCap(app.cfg, g.plan) });
      const ex = app.db.prepare("SELECT text FROM events WHERE chat_id=? AND kind='spam' AND ts>? AND text IS NOT NULL ORDER BY id DESC LIMIT 3").all(g.chat_id, now - DAY);
      if (ex.length) text += `\n${t(lang, 'digest_examples')}\n${ex.map((e) => `• ${e.text.slice(0, 100)}`).join('\n')}`;
      const markup = { inline_keyboard: [] };
      if (g.plan === 'free' && s.noai > 0) {
        text += `\n\n${t(lang, 'digest_noai', { n: s.noai })}`;
        markup.inline_keyboard.push([{ text: t(lang, 's_upgrade'), callback_data: `up:${g.chat_id}` }]);
      }
      text += `\n\n${t(lang, 'digest_footer')}`;
      await sendDM(app, uid, text, markup.inline_keyboard.length ? { reply_markup: markup } : {});
    }
  }
}

export function digestStats(app, g, now, windowMs = DAY) {
  const from = now - windowMs;
  const q = (m) => sumStat(app.db, g.chat_id, m, from, now);
  return { checked: q('checked'), spam: q('spam'), mutes: q('mutes'), restores: q('restores'), llm: q('llm'), noai: q('noai') };
}

export function purge(app) {
  const now = app.now();
  const r = {};
  r.texts = app.db.prepare('UPDATE events SET text=NULL, file_id=NULL, text_deleted=1 WHERE ts<? AND text_deleted=0').run(now - 7 * DAY).changes;
  r.hashes = app.db.prepare('DELETE FROM hashes WHERE ts<?').run(now - HOUR).changes;
  app.db.prepare('DELETE FROM llm_calls WHERE ts<?').run(now - 90 * DAY);
  app.db.prepare('DELETE FROM admin_actions WHERE ts<?').run(now - 90 * DAY);
  app.db.prepare('DELETE FROM stat_hourly WHERE hour<?').run(Math.floor((now - 90 * DAY) / HOUR));
  app.db.prepare("DELETE FROM llm_counters WHERE day<?").run(dayKey(now - 90 * DAY));
  for (const g of app.db.prepare('SELECT chat_id FROM groups WHERE active=0 AND removed_at IS NOT NULL AND removed_at<?').all(now - 30 * DAY)) { eraseGroup(app, g.chat_id); r.groupsErased = (r.groupsErased || 0) + 1; }
  return r;
}

export async function hourlyJobs(app) { purge(app); await expirePlans(app); }

export function statsText(app) {
  const now = app.now(); const w = now - 7 * DAY; const db = app.db;
  const n = (sql, ...p) => db.prepare(sql).get(...p).c;
  const active = n('SELECT COUNT(*) c FROM groups WHERE active=1');
  const protect = n("SELECT COUNT(*) c FROM groups WHERE active=1 AND mode='protect'");
  const old = n('SELECT COUNT(*) c FROM groups WHERE active=1 AND added_at<?', w);
  const act7 = n("SELECT COUNT(*) c FROM events WHERE kind='spam' AND ts>?", w);
  const res7 = n("SELECT COUNT(*) c FROM events WHERE status='restored' AND ts>?", w);
  const started = n('SELECT COUNT(DISTINCT g.owner_id) c FROM groups g JOIN dm_users d ON d.user_id=g.owner_id WHERE g.active=1');
  const owners = n('SELECT COUNT(DISTINCT owner_id) c FROM groups WHERE active=1');
  const stillProtect = n("SELECT COUNT(*) c FROM groups WHERE active=1 AND mode='protect' AND added_at<?", w);
  const llm = db.prepare('SELECT COUNT(*) c, COALESCE(SUM(tokens_in),0) ti, COALESCE(SUM(tokens_out),0) tout FROM llm_calls WHERE ts>?');
  const l7 = llm.get(w);
  const bad = db.prepare("SELECT g.title, COUNT(*) a, SUM(e.status='restored') r FROM events e JOIN groups g ON g.chat_id=e.chat_id WHERE e.kind='spam' AND e.ts>? GROUP BY e.chat_id HAVING a>=20 AND (1.0*r/a)>0.05").all(w);
  const lines = [
    `Active groups: ${active}`, `Groups in Protect mode: ${protect}`,
    `Activation (7d): ${old ? Math.round((100 * stillProtect) / old) + '%' : 'n/a'} (${stillProtect}/${old})`,
    `Owners who started DM: ${started}/${owners}`, `Actions (7d): ${act7}`, `Restores (7d): ${res7}`,
    `FP rate (7d): ${act7 ? ((100 * res7) / act7).toFixed(1) + '%' : 'n/a'}`,
    `LLM calls today: ${usedToday(db, null, now)}/${app.cfg.llmDailyCap}`, `LLM calls 7d: ${l7.c} (tokens in ${l7.ti}, out ${l7.tout})`,
    `Waitlist taps: ${n('SELECT COUNT(*) c FROM waitlist')}`, `Pro groups: ${n("SELECT COUNT(*) c FROM groups WHERE plan='pro' AND active=1")}`,
  ];
  if (bad.length) lines.push('High FP groups (>5%, ≥20 actions): ' + bad.map((b) => `${b.title} (${b.r}/${b.a})`).join(', '));
  return lines.join('\n');
}
