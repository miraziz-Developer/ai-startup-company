// Spam actions: delete / mute / ban, Watch mode, rights-loss handling.
import { getGroup, sendDM, t, userLang, audit } from './core.js';
import { bump } from './db.js';

export function chooseAction(group, decision) {
  if (group.mode === 'watch') return 'watch';
  if (decision.source === 'cas' && decision.isNew && group.action !== 'delete') return 'ban';
  return group.action; // delete | mute | ban
}

/** Perform the action. Returns { action, ok }. Never acts on admins (caller guarantees). */
export async function performAction(app, group, msg, action) {
  const chatId = group.chat_id;
  if (action === 'watch') return { action: 'watch', ok: true };
  try {
    await app.tg.call('deleteMessage', { chat_id: chatId, message_id: msg.messageId });
    if (msg.senderChatId) {
      if (action === 'ban') await app.tg.call('banChatSenderChat', { chat_id: chatId, sender_chat_id: msg.senderChatId });
    } else if (action === 'mute') {
      await app.tg.call('restrictChatMember', {
        chat_id: chatId, user_id: msg.userId, until_date: Math.floor(app.now() / 1000) + 86400,
        permissions: { can_send_messages: false, can_send_audios: false, can_send_documents: false, can_send_photos: false, can_send_videos: false, can_send_video_notes: false, can_send_voice_notes: false, can_send_polls: false, can_send_other_messages: false, can_add_web_page_previews: false },
      });
    } else if (action === 'ban') {
      await app.tg.call('banChatMember', { chat_id: chatId, user_id: msg.userId });
    }
    return { action, ok: true };
  } catch (e) {
    app.log.error('action_failed', { chat: chatId, action, code: e.code });
    if (e.code === 400 || e.code === 403) await onMissingRight(app, group);
    return { action, ok: false };
  }
}

async function onMissingRight(app, group) {
  const fresh = getGroup(app, group.chat_id);
  if (fresh.mode === 'watch') return;
  app.db.prepare("UPDATE groups SET mode='watch', watch_reason='rights' WHERE chat_id=?").run(group.chat_id);
  if (fresh.owner_id) await sendDM(app, fresh.owner_id, t(userLang(app, fresh.owner_id, fresh), 'missing_right_dm', { title: fresh.title }));
}
export { bump, audit };
