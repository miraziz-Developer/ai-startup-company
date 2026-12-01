// Shared helpers used by all handlers. `app` = { cfg, db, tg, log, classifier, cas, now(), me, adminCache }.
import { t, langFromCode } from './i18n.js';

export const getGroup = (app, chatId) => app.db.prepare('SELECT * FROM groups WHERE chat_id=?').get(chatId);
export const getUser = (app, chatId, userId) => app.db.prepare('SELECT * FROM users WHERE chat_id=? AND user_id=?').get(chatId, userId);
/** Plain message: tenure unknown (may be a long-time member). */
export function touchUser(app, chatId, userId, firstSeen) {
  app.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,unknown_tenure) VALUES(?,?,?,1) ON CONFLICT(chat_id,user_id) DO NOTHING').run(chatId, userId, firstSeen ?? app.now());
}
/** Seen joining (new_chat_members / chat_member update): tenure is known, user counts as new. */
export function markJoined(app, chatId, userId, now) {
  app.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,unknown_tenure) VALUES(?,?,?,0) ON CONFLICT(chat_id,user_id) DO UPDATE SET first_seen=excluded.first_seen, unknown_tenure=0, clean_count=0').run(chatId, userId, now ?? app.now());
}
export const audit = (app, chatId, userId, action, detail = '') =>
  app.db.prepare('INSERT INTO admin_actions(ts,chat_id,user_id,action,detail) VALUES(?,?,?,?,?)').run(app.now(), chatId, userId, action, detail);

export function userLang(app, userId, group) {
  const r = app.db.prepare('SELECT lang FROM dm_users WHERE user_id=?').get(userId);
  return r?.lang || group?.lang || 'en';
}
export const hasStartedDm = (app, userId) => !!app.db.prepare('SELECT 1 FROM dm_users WHERE user_id=?').get(userId);

/** Send a DM only to users who started the bot. Returns message_id or null. */
export async function sendDM(app, userId, text, extra = {}) {
  if (!hasStartedDm(app, userId)) return null;
  try { return (await app.tg.call('sendMessage', { chat_id: userId, text, ...extra })).message_id; }
  catch (e) { app.log.warn('dm_failed', { user: userId, code: e.code }); return null; }
}

/** Cached (10 min) list of admin user IDs + bot rights. */
export async function getAdmins(app, chatId) {
  const c = app.adminCache.get(chatId);
  if (c && app.now() - c.ts < 600_000) return c;
  const list = await app.tg.call('getChatAdministrators', { chat_id: chatId });
  const entry = { ts: app.now(), ids: new Set(list.map((a) => a.user.id)), list };
  app.adminCache.set(chatId, entry);
  return entry;
}
export async function isAdmin(app, chatId, userId) {
  try { return (await getAdmins(app, chatId)).ids.has(userId); } catch (e) { app.log.warn('admin_check_failed', { chat: chatId, code: e.code }); return false; }
}
/** Fresh check (no cache) for button taps. */
export async function isAdminFresh(app, chatId, userId) {
  try { const m = await app.tg.call('getChatMember', { chat_id: chatId, user_id: userId }); return m.status === 'administrator' || m.status === 'creator'; }
  catch { return false; }
}

export const esc = (s) => String(s ?? '');
export const userLabel = (name, username, id) => `${name || '?'}${username ? ` @${username}` : ''} (ID ${id})`;
export const fmtTime = (ts) => new Date(ts).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
export { t, langFromCode };

export function logRecipients(app, chatId, group) {
  const rows = app.db.prepare('SELECT user_id FROM log_recipients WHERE chat_id=?').all(chatId).map((r) => r.user_id);
  const set = new Set(rows);
  if (group.owner_id) set.add(group.owner_id);
  return [...set].filter((id) => hasStartedDm(app, id));
}
