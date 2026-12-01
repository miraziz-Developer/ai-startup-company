// Admin log entries and the restore / ban / trust buttons.
import { getGroup, getUser, sendDM, logRecipients, isAdminFresh, userLabel, fmtTime, t, userLang, audit } from './core.js';
import { bump, DAY } from './db.js';

const ACTION_KEY = { delete: 'a_delete', mute: 'a_mute', ban: 'a_ban' };

export function logKeyboard(lang, eventId, action) {
  const row = [{ text: t(lang, 'btn_restore'), callback_data: `r:${eventId}` }];
  const row2 = [];
  if (action !== 'ban') row2.push({ text: t(lang, 'btn_ban'), callback_data: `b:${eventId}` });
  row2.push({ text: t(lang, 'btn_trust'), callback_data: `t:${eventId}` });
  return { inline_keyboard: [row, row2] };
}

export async function sendLogEntries(app, group, eventId, ev) {
  if (group.log_mode !== 'every') return;
  const would = ev.action === 'watch';
  for (const uid of logRecipients(app, group.chat_id, group)) {
    const lang = userLang(app, uid, group);
    const text = t(lang, would ? 'log_would' : 'log_entry', {
      action: t(lang, ACTION_KEY[ev.action] || 'a_delete'), group: group.title,
      user: userLabel(ev.userName, ev.username, ev.userId), reasons: ev.reasons.join('; '), text: (ev.text || '[media]').slice(0, 300),
    });
    const mid = await sendDM(app, uid, text, would ? {} : { reply_markup: logKeyboard(lang, eventId, ev.action) });
    if (mid) app.db.prepare('INSERT OR REPLACE INTO log_msgs(event_id,user_id,message_id) VALUES(?,?,?)').run(eventId, uid, mid);
  }
}

async function editEntry(app, eventId, key, adminName, group) {
  const rows = app.db.prepare('SELECT user_id, message_id FROM log_msgs WHERE event_id=?').all(eventId);
  for (const r of rows) {
    const lang = userLang(app, r.user_id, group);
    try {
      await app.tg.call('editMessageText', { chat_id: r.user_id, message_id: r.message_id, text: t(lang, key, { admin: adminName, time: fmtTime(app.now()) }) });
    } catch (e) { app.log.warn('edit_failed', { code: e.code }); }
  }
}

const unmute = (app, chatId, userId) => app.tg.call('restrictChatMember', {
  chat_id: chatId, user_id: userId,
  permissions: { can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true, can_send_videos: true, can_send_video_notes: true, can_send_voice_notes: true, can_send_polls: true, can_send_other_messages: true, can_add_web_page_previews: true },
});

/** Handle callback_query with data r:/b:/t: <eventId>. */
export async function handleLogButton(app, cq) {
  const [kind, idStr] = cq.data.split(':');
  const ev = app.db.prepare('SELECT * FROM events WHERE id=?').get(Number(idStr));
  const answer = (text) => app.tg.call('answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: false }).catch(() => {});
  if (!ev) return answer('?');
  const group = getGroup(app, ev.chat_id);
  const lang = userLang(app, cq.from.id, group);
  if (!(await isAdminFresh(app, ev.chat_id, cq.from.id))) return answer(t(lang, 'only_admins'));
  const adminName = cq.from.username ? `@${cq.from.username}` : cq.from.first_name || String(cq.from.id);

  if (kind === 't') {
    app.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,trusted) VALUES(?,?,?,1) ON CONFLICT(chat_id,user_id) DO UPDATE SET trusted=1').run(ev.chat_id, ev.user_id, app.now());
    audit(app, ev.chat_id, cq.from.id, 'trust', String(ev.user_id));
    await editEntry(app, ev.id, 'trusted_by', adminName, group);
    return answer(t(lang, 'trust_done'));
  }
  if (kind === 'b') {
    if (ev.status !== 'actioned') return answer(t(lang, 'already'));
    const r = app.db.prepare("UPDATE events SET status='banned', resolved_by=?, resolved_at=? WHERE id=? AND status='actioned'").run(cq.from.id, app.now(), ev.id);
    if (!r.changes) return answer(t(lang, 'already'));
    try { await app.tg.call('banChatMember', { chat_id: ev.chat_id, user_id: ev.user_id }); } catch (e) { app.log.warn('ban_failed', { code: e.code }); }
    audit(app, ev.chat_id, cq.from.id, 'ban', String(ev.user_id));
    await editEntry(app, ev.id, 'banned_by', adminName, group);
    return answer('OK');
  }
  // restore (idempotent: only the first tap wins)
  const claim = app.db.prepare("UPDATE events SET status='restored', resolved_by=?, resolved_at=? WHERE id=? AND status IN ('actioned','banned')").run(cq.from.id, app.now(), ev.id);
  if (!claim.changes) return answer(t(lang, 'already'));
  const tooOld = ev.text_deleted || app.now() - ev.ts > 7 * DAY;
  try {
    if (ev.action === 'ban' || ev.status === 'banned') await app.tg.call('unbanChatMember', { chat_id: ev.chat_id, user_id: ev.user_id, only_if_banned: true });
    else if (ev.action === 'mute') await unmute(app, ev.chat_id, ev.user_id);
    if (ev.sender_chat_id && ev.action === 'ban') await app.tg.call('unbanChatSenderChat', { chat_id: ev.chat_id, sender_chat_id: ev.sender_chat_id });
  } catch (e) { app.log.warn('unrestrict_failed', { code: e.code }); }
  if (tooOld) return answer(t(lang, 'too_old'));
  const name = ev.user_name || String(ev.user_id);
  const body = t('en', 'restored_msg', { name, text: ev.text || '' });
  try {
    if (ev.file_id && ev.media_type) {
      const method = { photo: 'sendPhoto', video: 'sendVideo', document: 'sendDocument', animation: 'sendAnimation' }[ev.media_type] || 'sendDocument';
      const field = { sendPhoto: 'photo', sendVideo: 'video', sendDocument: 'document', sendAnimation: 'animation' }[method];
      await app.tg.call(method, { chat_id: ev.chat_id, [field]: ev.file_id, caption: body.slice(0, 1024) });
    } else await app.tg.call('sendMessage', { chat_id: ev.chat_id, text: ev.text ? body : t('en', 'restored_msg', { name, text: '[media]' }) });
  } catch (e) { app.log.warn('repost_failed', { code: e.code }); }
  app.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,trusted) VALUES(?,?,?,1) ON CONFLICT(chat_id,user_id) DO UPDATE SET trusted=1').run(ev.chat_id, ev.user_id, app.now());
  bump(app.db, ev.chat_id, 'restores', app.now());
  audit(app, ev.chat_id, cq.from.id, 'restore', String(ev.id));
  await editEntry(app, ev.id, 'restored_by', adminName, group);
  return answer('OK');
}
