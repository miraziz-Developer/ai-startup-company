// Update router. One failing update never stops the next one.
import { createLogger } from './log.js';
import { createCas } from './cas.js';
import { handleMyChatMember, handleChatMember } from './groups.js';
import { handleGroupMessage, notifyOperators } from './handlers.js';
import { handleLogButton } from './adminlog.js';
import { handleStart, handleDmCallback, handleTrustCommand, handlePrivacy, handleDeleteData, handleDeleteDataCallback } from './dm.js';
import { handlePro, handleUpgradeCallback, handlePreCheckout, handleSuccessfulPayment, handleTerms, handlePaySupport, handleGrantPro, handleRevokePro } from './billing.js';
import { statsText } from './jobs.js';
import { t, userLang } from './core.js';

export function createApp({ cfg, db, tg, classifier, cas, log = createLogger(), now = () => Date.now(), me }) {
  return { cfg, db, tg, classifier, cas: cas || createCas({ db, log }), log, now, me, adminCache: new Map() };
}

const cmd = (m) => (m.text?.startsWith('/') ? m.text.split(/[\s@]/)[0].toLowerCase() : null);

async function handlePrivate(app, m) {
  if (m.successful_payment) return handleSuccessfulPayment(app, m);
  const c = cmd(m);
  switch (c) {
    case '/start': return handleStart(app, m);
    case '/help': return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(userLang(app, m.from.id), 'help') });
    case '/privacy': return handlePrivacy(app, m);
    case '/pro': return handlePro(app, m);
    case '/grantpro': return handleGrantPro(app, m);
    case '/revokepro': return handleRevokePro(app, m);
    case '/terms': return handleTerms(app, m);
    case '/paysupport': return handlePaySupport(app, m);
    case '/deletedata': return handleDeleteData(app, m);
    case '/stats': if (app.cfg.operatorIds.includes(m.from.id)) return app.tg.call('sendMessage', { chat_id: m.chat.id, text: statsText(app) }); return;
    default: return;
  }
}

async function handleUpdate0(app, u) {
  if (u.my_chat_member) return handleMyChatMember(app, u.my_chat_member);
  if (u.chat_member) return handleChatMember(app, u.chat_member);
  if (u.pre_checkout_query) return handlePreCheckout(app, u.pre_checkout_query);
  if (u.callback_query) {
    const d = u.callback_query.data || '';
    const k = d.split(':')[0];
    if (['r', 'b', 't'].includes(k)) return handleLogButton(app, u.callback_query);
    if (k === 'up' || k === 'wl') return handleUpgradeCallback(app, u.callback_query);
    if (k === 'dd') return handleDeleteDataCallback(app, u.callback_query);
    return handleDmCallback(app, u.callback_query);
  }
  const m = u.message || u.edited_message;
  if (!m) return;
  const isEdit = !!u.edited_message;
  if (m.chat.type === 'private') return isEdit ? undefined : handlePrivate(app, m);
  if (m.chat.type === 'group' || m.chat.type === 'supergroup') {
    if (cmd(m) === '/trust') return handleTrustCommand(app, m);
    if (cmd(m) === '/privacy') return handlePrivacy(app, m);
    return handleGroupMessage(app, m, isEdit);
  }
}

export async function handleUpdate(app, u) {
  try { await handleUpdate0(app, u); }
  catch (e) { app.log.error('update_failed', { update: u.update_id, err: e?.name, msg: String(e?.message || '').slice(0, 120) }); }
}
export { notifyOperators };
