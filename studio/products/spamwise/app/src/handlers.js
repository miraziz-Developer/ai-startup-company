// Group message handling: pipeline -> action -> event -> admin log.
import { getGroup, getUser, touchUser, markJoined, isAdmin, sendDM, t, userLang } from './core.js';
import { migrateChat } from './groups.js';
import { decide } from './pipeline.js';
import { chooseAction, performAction } from './actions.js';
import { sendLogEntries } from './adminlog.js';
import { bump } from './db.js';

const ANON_ADMIN_BOT = 1087968824;
const MEDIA = ['photo', 'video', 'document', 'animation'];

function extractMedia(m) {
  if (m.photo?.length) return { type: 'photo', fileId: m.photo[m.photo.length - 1].file_id };
  for (const k of ['video', 'document', 'animation']) if (m[k]) return { type: k, fileId: m[k].file_id };
  return null;
}

export async function handleGroupMessage(app, m, isEdit = false) {
  const chatId = m.chat.id;
  const now = app.now();
  if (m.migrate_to_chat_id) { migrateChat(app, chatId, m.migrate_to_chat_id); return; }
  if (m.migrate_from_chat_id) { if (!getGroup(app, chatId)) migrateChat(app, m.migrate_from_chat_id, chatId); return; }
  const group = getGroup(app, chatId);
  if (!group || !group.active) return;

  if (m.new_chat_members) {
    for (const u of m.new_chat_members) if (!u.is_bot) markJoined(app, chatId, u.id, now);
    return;
  }
  if (m.left_chat_member || m.is_automatic_forward) return;
  if (!m.from && !m.sender_chat) return;
  const senderChatId = m.sender_chat && m.sender_chat.id !== chatId ? m.sender_chat.id : null;
  const isAnonAdmin = m.from?.id === ANON_ADMIN_BOT || m.sender_chat?.id === chatId;
  const text = m.text ?? m.caption ?? '';
  const media = extractMedia(m);
  const hasUrlButtons = !!m.reply_markup?.inline_keyboard?.flat().some((b) => b.url);
  if (!text && !media && !hasUrlButtons) return;
  const userId = m.from?.id;
  const isSelf = userId === app.me.id;

  let admin = isAnonAdmin || isSelf;
  if (!admin && userId && !senderChatId) admin = await isAdmin(app, chatId, userId);
  if (!admin) { if (userId && !senderChatId) touchUser(app, chatId, userId, now); }

  const user = userId && !senderChatId ? getUser(app, chatId, userId) : undefined;
  bump(app.db, chatId, 'checked', now);

  const deps = {
    ...app, now: () => now,
    onWarn80: () => notifyOperators(app, t('en', 'warn80', { used: app.cfg.llmDailyCap * 0.8 | 0, cap: app.cfg.llmDailyCap })),
  };
  const msg = {
    text, entities: [...(m.entities || []), ...(m.caption_entities || [])], hasUrlButtons,
    isForwardExternal: !!(m.forward_origin || m.forward_date) && !m.is_automatic_forward,
    userId: senderChatId ? null : userId, displayName: m.from ? [m.from.first_name, m.from.last_name].filter(Boolean).join(' ') : m.sender_chat?.title,
    isAdmin: admin, isSelf, isSenderChat: !!senderChatId,
  };
  const d = await decide(deps, { group, msg, user });
  if (d.outcome === 'skip') return;
  if (d.noAi) bump(app.db, chatId, 'noai', now);
  if (d.llmCalled) bump(app.db, chatId, 'llm', now);

  if (d.outcome === 'clean') {
    if (userId && !senderChatId && !isEdit) app.db.prepare('UPDATE users SET clean_count=clean_count+1 WHERE chat_id=? AND user_id=?').run(chatId, userId);
    if (d.suspicious && d.llmCalled) storeEvent(app, { m, chatId, userId, senderChatId, text, media, d, action: 'none', status: 'passed', kind: 'llm_clean', now });
    return;
  }

  const action = chooseAction(group, { ...d, isNew: d.isNew });
  const res = await performAction(app, group, { messageId: m.message_id, userId, senderChatId }, action);
  const finalAction = res.ok ? action : 'watch';
  const kind = finalAction === 'watch' ? 'would' : 'spam';
  const eventId = storeEvent(app, { m, chatId, userId, senderChatId, text, media, d, action: finalAction, status: 'actioned', kind, now });
  if (finalAction !== 'watch') {
    bump(app.db, chatId, 'spam', now);
    if (action === 'mute' || action === 'ban') bump(app.db, chatId, 'mutes', now);
    if (userId) app.db.prepare('UPDATE users SET last_action=? WHERE chat_id=? AND user_id=?').run(action, chatId, userId);
  } else bump(app.db, chatId, 'would', now);
  app.log.info('spam_decision', { chat: chatId, event: eventId, action: finalAction, source: d.source, score: d.score });
  await sendLogEntries(app, getGroup(app, chatId), eventId, {
    action: finalAction, userId, userName: msg.displayName, username: m.from?.username, text: text || (media ? '' : ''), reasons: d.reasons,
  });
}

function storeEvent(app, { m, chatId, userId, senderChatId, text, media, d, action, status, kind, now }) {
  return Number(app.db.prepare(`INSERT INTO events(chat_id,user_id,sender_chat_id,message_id,ts,kind,action,status,score,reasons,verdict,text,file_id,media_type,user_name,username)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    chatId, userId ?? null, senderChatId, m.message_id, now, kind, action, status, d.score, JSON.stringify(d.reasons), d.source,
    text.slice(0, 4000), media?.fileId ?? null, media?.type ?? null,
    m.from ? [m.from.first_name, m.from.last_name].filter(Boolean).join(' ') : m.sender_chat?.title, m.from?.username ?? null).lastInsertRowid);
}

export async function notifyOperators(app, text) {
  for (const id of app.cfg.operatorIds) await sendDM(app, id, text);
}
