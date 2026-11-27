// Manual USDT (TRC20) Pro. Telegram Stars were removed (no invoices). No automatic refunds anywhere in this codebase.
import { getGroup, sendDM, t, userLang, fmtTime } from './core.js';
import { DAY } from './db.js';

export async function handlePro(app, m, chatIdArg) {
  const uid = m.from.id; const lang = userLang(app, uid);
  const groups = app.db.prepare('SELECT * FROM groups WHERE owner_id=? AND active=1').all(uid);
  if (chatIdArg == null && groups.length !== 1) {
    if (!groups.length) return app.tg.call('sendMessage', { chat_id: uid, text: t(lang, 'no_groups') });
    return app.tg.call('sendMessage', { chat_id: uid, text: t(lang, 'pro_pick'), reply_markup: { inline_keyboard: groups.map((g) => [{ text: g.title, callback_data: `up:${g.chat_id}` }]) } });
  }
  return upgradeFlow(app, uid, chatIdArg ?? groups[0].chat_id);
}

export async function upgradeFlow(app, uid, chatId) {
  const lang = userLang(app, uid); const g = getGroup(app, chatId);
  if (!g) return;
  if (!app.cfg.cryptoWallet) return app.tg.call('sendMessage', { chat_id: uid, text: t(lang, 'terms') });
  return app.tg.call('sendMessage', { chat_id: uid, text: t(lang, 'pro_soon', { price: app.cfg.proPriceUsdt, wallet: app.cfg.cryptoWallet, title: g.title }) });
}

export async function handleUpgradeCallback(app, cq) {
  const [kind, id] = cq.data.split(':'); const chatId = Number(id); const uid = cq.from.id; const lang = userLang(app, uid);
  await app.tg.call('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
  if (kind === 'wl') {
    app.db.prepare('INSERT OR IGNORE INTO waitlist(user_id,chat_id,ts) VALUES(?,?,?)').run(uid, chatId, app.now());
    return app.tg.call('sendMessage', { chat_id: uid, text: t(lang, 'waitlisted') });
  }
  return upgradeFlow(app, uid, chatId);
}

// Stars/Telegram invoices are not sold any more: always decline.
export async function handlePreCheckout(app, q) {
  return app.tg.call('answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: false, error_message: t(userLang(app, q.from.id), 'pay_bad_group') });
}

export async function handleSuccessfulPayment(app, m) {
  const p = m.successful_payment; const now = app.now();
  const chatId = Number(String(p.invoice_payload || '').split(':')[1]);
  const g = getGroup(app, chatId);
  if (!g) return;
  const periodEnd = p.subscription_expiration_date ? p.subscription_expiration_date * 1000 : now + 30 * DAY;
  const ins = app.db.prepare('INSERT OR IGNORE INTO payments(charge_id,ts,payer_id,chat_id,amount,currency,period_end) VALUES(?,?,?,?,?,?,?)')
    .run(p.telegram_payment_charge_id, now, m.from.id, chatId, p.total_amount, p.currency, periodEnd);
  if (!ins.changes) return; // duplicate delivery
  app.db.prepare("UPDATE groups SET plan='pro', plan_until=?, expiry_notified=0 WHERE chat_id=?").run(periodEnd, chatId);
  const lang = userLang(app, m.from.id, g);
  await app.tg.call('sendMessage', { chat_id: m.from.id, text: t(lang, 'pay_ok', { title: g.title, until: fmtTime(periodEnd) }) }).catch(() => {});
}

/** Downgrade groups whose period ended more than 1 day ago. DMs the owner once. */
export async function expirePlans(app) {
  const now = app.now();
  const rows = app.db.prepare("SELECT * FROM groups WHERE plan='pro' AND plan_until IS NOT NULL AND plan_until + ? < ?").all(DAY, now);
  for (const g of rows) {
    app.db.prepare("UPDATE groups SET plan='free', expiry_notified=1 WHERE chat_id=?").run(g.chat_id);
    if (g.owner_id) await sendDM(app, g.owner_id, t(userLang(app, g.owner_id, g), 'plan_expired', { title: g.title }));
  }
}

export async function handleTerms(app, m) { return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(userLang(app, m.from.id), 'terms') }); }

export async function handlePaySupport(app, m) {
  const lang = userLang(app, m.from.id);
  const body = (m.text || '').replace(/^\/paysupport(@\w+)?\s*/i, '').trim();
  if (!body) return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(lang, 'paysupport_ask') });
  for (const op of app.cfg.operatorIds) {
    await app.tg.call('sendMessage', { chat_id: op, text: `[paysupport] from ${m.from.id}${m.from.username ? ` @${m.from.username}` : ''}:\n${body}` }).catch(() => {});
  }
  return app.tg.call('sendMessage', { chat_id: m.chat.id, text: t(lang, 'paysupport') });
}

/** Operator-only: /grantpro <chat_id> <days>. Same fields as a paid period; logged in admin_actions. */
export async function handleGrantPro(app, m) {
  const reply = (text) => app.tg.call('sendMessage', { chat_id: m.chat.id, text });
  if (!app.cfg.operatorIds.includes(m.from.id)) return;
  const [, a, b] = (m.text || '').trim().split(/\s+/);
  const chatId = Number(a); const days = Number(b);
  if (!Number.isInteger(chatId) || !Number.isInteger(days) || days < 1 || days > 366) return reply('Usage: /grantpro <chat_id> <days 1-366>');
  const g = getGroup(app, chatId);
  if (!g || !g.active) return reply(`Group ${a} not found or inactive.`);
  const now = app.now();
  // Extend from the current end if Pro is still running, otherwise from now.
  const base = g.plan === 'pro' && g.plan_until && g.plan_until > now ? g.plan_until : now;
  const until = base + days * DAY;
  app.db.prepare("UPDATE groups SET plan='pro', plan_until=?, expiry_notified=0 WHERE chat_id=?").run(until, chatId);
  app.db.prepare('INSERT INTO admin_actions(ts,chat_id,user_id,action,detail) VALUES(?,?,?,?,?)').run(now, chatId, m.from.id, 'grantpro', `${days}d until ${until}`);
  if (g.owner_id) await sendDM(app, g.owner_id, t(userLang(app, g.owner_id, g), 'pay_ok', { title: g.title, until: fmtTime(until) }));
  return reply(`Pro granted: ${g.title} (${chatId}) until ${new Date(until).toISOString().slice(0, 10)}.`);
}

export async function handleRevokePro(app, m) {
  const reply = (text) => app.tg.call('sendMessage', { chat_id: m.chat.id, text });
  if (!app.cfg.operatorIds.includes(m.from.id)) return;
  const chatId = Number((m.text || '').trim().split(/\s+/)[1]);
  const g = Number.isInteger(chatId) ? getGroup(app, chatId) : null;
  if (!g) return reply('Usage: /revokepro <chat_id> (group not found)');
  app.db.prepare("UPDATE groups SET plan='free', plan_until=NULL WHERE chat_id=?").run(chatId);
  app.db.prepare('INSERT INTO admin_actions(ts,chat_id,user_id,action,detail) VALUES(?,?,?,?,?)').run(app.now(), chatId, m.from.id, 'revokepro', '');
  return reply(`Pro revoked: ${g.title} (${chatId}).`);
}
