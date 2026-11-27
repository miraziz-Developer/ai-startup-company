// Private-chat flows: /start, settings menus (buttons only), trust list, privacy, deletedata, feedback.
import { getGroup, isAdminFresh, isAdmin, t, langFromCode, userLang, audit, sendDM } from './core.js';
import { FEEDBACK } from './groups.js';
import { bump } from './db.js';

const ENUMS = {
  mode: { col: 'mode', vals: ['protect', 'watch'], label: (l, v) => t(l, `mode_${v}`) },
  action: { col: 'action', vals: ['delete', 'mute', 'ban'], label: (l, v) => t(l, `v_${v}`) },
  strict: { col: 'strictness', vals: ['relaxed', 'normal', 'strict'], label: (l, v) => t(l, `v_${v}`) },
  window: { col: 'new_window_h', vals: [24, 72, 168], label: (l, v) => t(l, `v_h${v}`) },
  links: { col: 'links', vals: ['allow', 'check', 'spam'], label: (l, v) => t(l, `v_${v}`) },
  ai: { col: 'ai', vals: [1, 0], label: (l, v) => t(l, v ? 'v_on' : 'v_off') },
  logmode: { col: 'log_mode', vals: ['every', 'digest', 'off'], label: (l, v) => t(l, `v_${v === 'every' ? 'every' : v === 'digest' ? 'digest' : 'off'}`) },
  lang: { col: 'lang', vals: ['en', 'ru'], label: (l, v) => (v === 'en' ? 'English' : 'Русский') },
};
const TITLE = { mode: 's_mode', action: 's_action', strict: 's_strict', window: 's_window', links: 's_links', ai: 's_ai', logmode: 's_logmode', lang: 's_lang' };

export function mainMenu(lang, chatId) {
  return { inline_keyboard: [[
    { text: t(lang, 'btn_settings'), callback_data: `m:${chatId}:set` },
    { text: t(lang, 'btn_log'), callback_data: `m:${chatId}:log` },
    { text: t(lang, 'btn_how'), callback_data: 'how' },
  ]] };
}

function settingsKeyboard(app, lang, g, uid) {
  const rows = Object.keys(ENUMS).map((k) => [{ text: `${t(lang, TITLE[k])}: ${ENUMS[k].label(lang, g[ENUMS[k].col])}`, callback_data: `s:${g.chat_id}:${k}` }]);
  const rec = app.db.prepare('SELECT 1 FROM log_recipients WHERE chat_id=? AND user_id=?').get(g.chat_id, uid) || g.owner_id === uid;
  rows.push([{ text: `${t(lang, 's_recip')}: ${rec ? '✅' : '❌'}`, callback_data: `s:${g.chat_id}:recip` }]);
  rows.push([{ text: `${t(lang, 's_digest', { tz: (g.tz_offset >= 0 ? '+' : '') + g.tz_offset })}: ${String(g.digest_hour).padStart(2, '0')}:00`, callback_data: `s:${g.chat_id}:digest` }]);
  rows.push([{ text: t(lang, 's_trust'), callback_data: `s:${g.chat_id}:trust` }]);
  if (g.plan !== 'pro') rows.push([{ text: t(lang, 's_upgrade'), callback_data: `up:${g.chat_id}` }]);
  rows.push([{ text: t(lang, 'btn_back'), callback_data: `m:${g.chat_id}:home` }]);
  return { inline_keyboard: rows };
}

async function userGroups(app, uid) {
  const out = [];
  for (const g of app.db.prepare('SELECT * FROM groups WHERE active=1').all()) {
    if (g.owner_id === uid || await isAdmin(app, g.chat_id, uid)) out.push(g);
  }
  return out;
}

export async function handleStart(app, m) {
  const uid = m.from.id;
  const payload = (m.text.split(/\s+/)[1] || '').trim();
  const existing = app.db.prepare('SELECT lang FROM dm_users WHERE user_id=?').get(uid);
  if (!existing) app.db.prepare('INSERT INTO dm_users(user_id,started_at,lang) VALUES(?,?,?)').run(uid, app.now(), langFromCode(m.from.language_code));
  const lang = userLang(app, uid);
  const reply = (text, markup) => app.tg.call('sendMessage', { chat_id: uid, text, ...(markup ? { reply_markup: markup } : {}) });
  if (payload.startsWith('g')) {
    const chatId = Number(payload.slice(1));
    const g = getGroup(app, chatId);
    if (!g || !(await isAdminFresh(app, chatId, uid))) return reply(t(lang, 'not_admin'));
    return reply(t(lang, 'start_group', { mode: t(lang, `mode_${g.mode}`), title: g.title }), mainMenu(lang, chatId));
  }
  const groups = await userGroups(app, uid);
  const addUrl = `https://t.me/${app.me.username}?startgroup=setup&admin=delete_messages+restrict_members+ban_users`;
  const rows = groups.map((g) => [{ text: g.title, callback_data: `m:${g.chat_id}:home` }]);
  rows.push([{ text: t(lang, 'add_to_group'), url: addUrl }], [{ text: t(lang, 'btn_how'), callback_data: 'how' }]);
  return reply(groups.length ? t(lang, 'your_groups') : t(lang, 'no_groups'), { inline_keyboard: rows });
}

export async function handleDmCallback(app, cq) {
  const uid = cq.from.id;
  const lang = userLang(app, uid);
  const answer = (text) => app.tg.call('answerCallbackQuery', { callback_query_id: cq.id, ...(text ? { text } : {}) }).catch(() => {});
  const chatIdMsg = cq.message?.chat?.id; const mid = cq.message?.message_id;
  const edit = (text, markup) => app.tg.call('editMessageText', { chat_id: chatIdMsg, message_id: mid, text, ...(markup ? { reply_markup: markup } : {}) }).catch((e) => app.log.warn('edit_failed', { code: e.code }));
  const [kind, a, b, c] = cq.data.split(':');

  if (kind === 'how') { await answer(); return edit(t(lang, 'how_it_works'), { inline_keyboard: [[{ text: t(lang, 'btn_back'), callback_data: 'back' }]] }); }
  if (kind === 'back') { await answer(); return edit(t(lang, 'your_groups')); }
  if (kind === 'fb') { // removal feedback, billing owner only
    const g = getGroup(app, Number(a));
    if (!g || g.owner_id !== uid) return answer();
    const done = app.db.prepare('SELECT 1 FROM feedback WHERE chat_id=? AND user_id=?').get(g.chat_id, uid);
    if (!done) app.db.prepare('INSERT INTO feedback(ts,chat_id,user_id,reason) VALUES(?,?,?,?)').run(app.now(), g.chat_id, uid, FEEDBACK[b] || 'other');
    await answer(); return edit(t(lang, 'fb_thanks'));
  }
  const chatId = Number(a);
  const g = getGroup(app, chatId);
  if (!g) return answer();
  if (!(await isAdminFresh(app, chatId, uid))) return answer(t(lang, 'not_admin'));

  if (kind === 'm') {
    await answer();
    if (b === 'home') return edit(t(lang, 'start_group', { mode: t(lang, `mode_${g.mode}`), title: g.title }), mainMenu(lang, chatId));
    if (b === 'set') return edit(t(lang, 's_title', { title: g.title }), settingsKeyboard(app, lang, g, uid));
    if (b === 'log') {
      const rows = app.db.prepare("SELECT ts, action, reasons, status FROM events WHERE chat_id=? AND kind IN ('spam','would') ORDER BY id DESC LIMIT 10").all(chatId);
      const body = rows.length ? rows.map((r) => `${new Date(r.ts).toISOString().slice(5, 16)} ${r.action} [${r.status}] ${JSON.parse(r.reasons)[0] || ''}`).join('\n') : '—';
      return edit(body, { inline_keyboard: [[{ text: t(lang, 'btn_back'), callback_data: `m:${chatId}:home` }]] });
    }
  }
  if (kind === 's') {
    const key = b;
    if (c !== undefined && ENUMS[key]) { // set a value
      const e = ENUMS[key]; const val = typeof e.vals[0] === 'number' ? Number(c) : c;
      if (!e.vals.includes(val)) return answer();
      app.db.prepare(`UPDATE groups SET ${e.col}=?${key === 'mode' ? ", watch_reason=NULL" : ''} WHERE chat_id=?`).run(val, chatId);
      audit(app, chatId, uid, 'setting', `${key}=${val}`);
      await answer(t(lang, 'saved'));
      const ng = getGroup(app, chatId); const nl = key === 'lang' ? userLang(app, uid, ng) : lang;
      if (key === 'lang') app.db.prepare('UPDATE dm_users SET lang=? WHERE user_id=?').run(val, uid);
      return edit(t(key === 'lang' ? val : nl, 's_title', { title: ng.title }), settingsKeyboard(app, key === 'lang' ? val : nl, ng, uid));
    }
    if (ENUMS[key]) { // show options
      await answer();
      const e = ENUMS[key];
      return edit(t(lang, TITLE[key]), { inline_keyboard: [e.vals.map((v) => ({ text: (g[e.col] === v ? '✅ ' : '') + e.label(lang, v), callback_data: `s:${chatId}:${key}:${v}` })), [{ text: t(lang, 'btn_back'), callback_data: `m:${chatId}:set` }]] });
    }
    if (key === 'recip') {
      const has = app.db.prepare('SELECT 1 FROM log_recipients WHERE chat_id=? AND user_id=?').get(chatId, uid);
      if (has) app.db.prepare('DELETE FROM log_recipients WHERE chat_id=? AND user_id=?').run(chatId, uid);
      else app.db.prepare('INSERT INTO log_recipients(chat_id,user_id) VALUES(?,?)').run(chatId, uid);
      await answer(t(lang, 'saved'));
      return edit(t(lang, 's_title', { title: g.title }), settingsKeyboard(app, lang, g, uid));
    }
    if (key === 'digest') { // cycle: hour +1; tz via 'tz' action
      await answer();
      return edit(t(lang, 's_digest', { tz: (g.tz_offset >= 0 ? '+' : '') + g.tz_offset }), { inline_keyboard: [
        [...[-6, -3, 0, 3, 5, 8].map((z) => ({ text: `UTC${z >= 0 ? '+' : ''}${z}`, callback_data: `s:${chatId}:tz:${z}` }))],
        [...[6, 9, 12, 18, 21].map((h) => ({ text: `${h}:00`, callback_data: `s:${chatId}:hr:${h}` }))],
        [{ text: t(lang, 'btn_back'), callback_data: `m:${chatId}:set` }]]});
    }
    if (key === 'tz' || key === 'hr') {
      const v = Number(c);
      if (key === 'tz' && v >= -12 && v <= 14) app.db.prepare('UPDATE groups SET tz_offset=? WHERE chat_id=?').run(v, chatId);
      if (key === 'hr' && v >= 0 && v <= 23) app.db.prepare('UPDATE groups SET digest_hour=? WHERE chat_id=?').run(v, chatId);
      audit(app, chatId, uid, 'setting', `${key}=${v}`);
      await answer(t(lang, 'saved'));
      return edit(t(lang, 's_title', { title: g.title }), settingsKeyboard(app, lang, getGroup(app, chatId), uid));
    }
    if (key === 'trust') {
      await answer();
      const ids = app.db.prepare('SELECT user_id FROM users WHERE chat_id=? AND trusted=1 LIMIT 20').all(chatId);
      if (!ids.length) return edit(t(lang, 'trust_empty'), { inline_keyboard: [[{ text: t(lang, 'btn_back'), callback_data: `m:${chatId}:set` }]] });
      return edit(t(lang, 'trust_title'), { inline_keyboard: [...ids.map((r) => [{ text: String(r.user_id), callback_data: `s:${chatId}:untrust:${r.user_id}` }]), [{ text: t(lang, 'btn_back'), callback_data: `m:${chatId}:set` }]] });
    }
    if (key === 'untrust') {
      app.db.prepare('UPDATE users SET trusted=0 WHERE chat_id=? AND user_id=?').run(chatId, Number(c));
      audit(app, chatId, uid, 'untrust', c);
      await answer(t(lang, 'saved'));
      return edit(t(lang, 's_title', { title: g.title }), settingsKeyboard(app, lang, g, uid));
    }
  }
  return answer();
}

/** /trust as a reply in the group, admins only. Non-admins get no response. */
export async function handleTrustCommand(app, m) {
  const g = getGroup(app, m.chat.id);
  if (!g || !m.reply_to_message?.from) return;
  if (!(await isAdmin(app, m.chat.id, m.from.id))) return;
  const target = m.reply_to_message.from.id;
  app.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,trusted) VALUES(?,?,?,1) ON CONFLICT(chat_id,user_id) DO UPDATE SET trusted=1').run(m.chat.id, target, app.now());
  audit(app, m.chat.id, m.from.id, 'trust', String(target));
  await app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(g.lang || 'en', 'trust_done') }).catch(() => {});
}

export async function handlePrivacy(app, m) {
  const lang = userLang(app, m.from.id);
  const llm = app.classifier.name === 'none' || app.cfg.llmDailyCap <= 0 ? t(lang, 'llm_off') : t(lang, 'llm_on', { name: app.classifier.name });
  return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(lang, 'privacy', { llm }) });
}

export async function handleDeleteData(app, m) {
  const uid = m.from.id; const lang = userLang(app, uid);
  const rows = app.db.prepare('SELECT * FROM groups WHERE owner_id=? AND active=1').all(uid);
  if (!rows.length) return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(lang, 'owner_only') });
  return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(lang, 'deletedata_confirm', { title: '' }), reply_markup: { inline_keyboard: rows.map((g) => [{ text: `${t(lang, 'deletedata_btn')}: ${g.title}`, callback_data: `dd:${g.chat_id}` }]) } });
}

export async function handleDeleteDataCallback(app, cq) {
  const chatId = Number(cq.data.split(':')[1]);
  const g = getGroup(app, chatId); const lang = userLang(app, cq.from.id);
  if (!g || g.owner_id !== cq.from.id) return app.tg.call('answerCallbackQuery', { callback_query_id: cq.id, text: t(lang, 'owner_only') });
  eraseGroup(app, chatId);
  await app.tg.call('leaveChat', { chat_id: chatId }).catch(() => {});
  await app.tg.call('answerCallbackQuery', { callback_query_id: cq.id, text: t(lang, 'deleted') });
  await app.tg.call('editMessageText', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: t(lang, 'deleted') }).catch(() => {});
}

export function eraseGroup(app, chatId) {
  const evIds = app.db.prepare('SELECT id FROM events WHERE chat_id=?').all(chatId).map((r) => r.id);
  for (const id of evIds) app.db.prepare('DELETE FROM log_msgs WHERE event_id=?').run(id);
  for (const tbl of ['events', 'users', 'log_recipients', 'stat_hourly', 'hashes', 'digests_sent', 'waitlist', 'feedback', 'groups']) {
    app.db.prepare(`DELETE FROM ${tbl} WHERE chat_id=?`).run(chatId);
  }
  app.db.prepare('DELETE FROM admin_actions WHERE chat_id=?').run(chatId);
}
