// Joining / leaving groups (my_chat_member), billing owner, group limit.
import { getGroup, markJoined, sendDM, t, userLang, hasStartedDm } from './core.js';
import { DAY } from './db.js';

const missingRights = (m) => {
  if (m.status !== 'administrator') return ['right_delete', 'right_restrict'];
  const miss = [];
  if (!m.can_delete_messages) miss.push('right_delete');
  if (!m.can_restrict_members) miss.push('right_restrict');
  return miss;
};

const openButton = (app, lang, chatId) => ({ inline_keyboard: [[{ text: t(lang, 'btn_open', { bot: app.me.username }), url: `https://t.me/${app.me.username}?start=g${chatId}` }]] });

export async function handleMyChatMember(app, u) {
  const chat = u.chat;
  if (chat.type !== 'group' && chat.type !== 'supergroup') return;
  const nm = u.new_chat_member;
  const now = app.now();
  const existing = getGroup(app, chat.id);

  if (nm.status === 'left' || nm.status === 'kicked') return onRemoved(app, chat.id, existing);
  if (nm.status !== 'member' && nm.status !== 'administrator') return;

  const lang = u.from?.language_code?.startsWith('ru') ? 'ru' : 'en';
  const miss = missingRights(nm);
  const isNewJoin = !existing || !existing.active;

  if (isNewJoin) {
    const ownerId = u.from.id;
    const limited = app.db.prepare("SELECT COUNT(*) c FROM groups WHERE owner_id=? AND active=1 AND plan='free' AND chat_id!=?").get(ownerId, chat.id).c >= 1;
    const mode = miss.length || limited ? 'watch' : 'protect';
    const reason = miss.length ? 'rights' : limited ? 'limit' : null;
    app.db.prepare(`INSERT INTO groups(chat_id,title,active,mode,watch_reason,owner_id,added_at,removed_at,lang) VALUES(?,?,1,?,?,?,?,NULL,?)
      ON CONFLICT(chat_id) DO UPDATE SET title=excluded.title, active=1, mode=excluded.mode, watch_reason=excluded.watch_reason, owner_id=excluded.owner_id, added_at=excluded.added_at, removed_at=NULL`)
      .run(chat.id, chat.title || '', mode, reason, ownerId, now, lang);
    app.adminCache.delete(chat.id);
    let text;
    if (miss.length) text = t(lang, 'join_missing', { rights: miss.map((k) => t(lang, k)).join(', ') });
    else if (limited) text = t(lang, 'join_limit');
    else text = t(lang, 'join_ok');
    try { await app.tg.call('sendMessage', { chat_id: chat.id, text, reply_markup: openButton(app, lang, chat.id) }); } catch (e) { app.log.warn('welcome_failed', { code: e.code }); }
    if (miss.length) app.db.prepare('UPDATE groups SET last_reminder_at=? WHERE chat_id=?').run(now, chat.id);
    if (limited && hasStartedDm(app, ownerId)) {
      await sendDM(app, ownerId, t(userLang(app, ownerId), 'dm_upgrade_limit', { title: chat.title }), { reply_markup: { inline_keyboard: [[{ text: t(userLang(app, ownerId), 's_upgrade'), callback_data: `up:${chat.id}` }]] } });
    }
    return;
  }

  // Existing group: rights changed
  app.adminCache.delete(chat.id);
  app.db.prepare('UPDATE groups SET title=? WHERE chat_id=?').run(chat.title || existing.title, chat.id);
  if (!miss.length && existing.mode === 'watch' && existing.watch_reason === 'rights') {
    app.db.prepare("UPDATE groups SET mode='protect', watch_reason=NULL WHERE chat_id=?").run(chat.id);
    try { await app.tg.call('sendMessage', { chat_id: chat.id, text: t(existing.lang || 'en', 'rights_ok') }); } catch { /* ignore */ }
  } else if (miss.length) {
    if (existing.mode === 'protect') app.db.prepare("UPDATE groups SET mode='watch', watch_reason='rights' WHERE chat_id=?").run(chat.id);
    if (!existing.last_reminder_at || now - existing.last_reminder_at >= DAY) {
      app.db.prepare('UPDATE groups SET last_reminder_at=? WHERE chat_id=?').run(now, chat.id);
      try { await app.tg.call('sendMessage', { chat_id: chat.id, text: t(existing.lang || 'en', 'rights_reminder', { rights: miss.map((k) => t(existing.lang || 'en', k)).join(', ') }) }); } catch { /* ignore */ }
    }
  }
}

async function onRemoved(app, chatId, g) {
  if (!g || !g.active) return;
  const now = app.now();
  app.db.prepare('UPDATE groups SET active=0, removed_at=? WHERE chat_id=?').run(now, chatId);
  app.db.prepare('UPDATE events SET text=NULL, file_id=NULL, text_deleted=1 WHERE chat_id=?').run(chatId);
  app.db.prepare('DELETE FROM hashes WHERE chat_id=?').run(chatId);
  app.adminCache.delete(chatId);
  if (g.owner_id) {
    const lang = userLang(app, g.owner_id, g);
    await sendDM(app, g.owner_id, t(lang, 'fb_ask', { title: g.title }), {
      reply_markup: { inline_keyboard: [1, 2, 3, 4].map((i) => [{ text: t(lang, `fb_${i}`), callback_data: `fb:${chatId}:${i}` }]) },
    });
  }
}
export const FEEDBACK = { 1: 'too_many_mistakes', 2: 'missed_spam', 3: 'dont_need', 4: 'other' };

/** chat_member update (bot must be admin): a user joined -> tenure known. */
export async function handleChatMember(app, u) {
  const g = getGroup(app, u.chat.id);
  if (!g || !g.active) return;
  const o = u.old_chat_member?.status, n = u.new_chat_member;
  if (!n || n.user?.is_bot) return;
  if (['left', 'kicked'].includes(o) && ['member', 'restricted'].includes(n.status)) markJoined(app, u.chat.id, n.user.id, app.now());
}

/** Group -> supergroup migration: move the row and related data to the new chat id. */
export function migrateChat(app, oldId, newId) {
  const db = app.db;
  if (!getGroup(app, oldId) || oldId === newId) return;
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM groups WHERE chat_id=?').run(newId);
    db.prepare('UPDATE groups SET chat_id=? WHERE chat_id=?').run(newId, oldId);
    for (const tb of ['log_recipients', 'users', 'stat_hourly']) db.prepare(`UPDATE OR REPLACE ${tb} SET chat_id=? WHERE chat_id=?`).run(newId, oldId);
    for (const tb of ['events', 'hashes', 'llm_calls', 'admin_actions', 'payments', 'waitlist', 'feedback', 'digests_sent']) {
      try { db.prepare(`UPDATE OR REPLACE ${tb} SET chat_id=? WHERE chat_id=?`).run(newId, oldId); } catch { /* table w/o chat_id */ }
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  app.adminCache.delete(oldId); app.adminCache.delete(newId);
  app.log.info('chat_migrated', { from: oldId, to: newId });
}
