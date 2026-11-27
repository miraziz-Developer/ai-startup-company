// QA end-to-end scenarios on the fake Telegram harness (no network). Run: node --test qa/e2e.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, OWNER, ADMIN2, USER, USER2, CHAT, SPAM } from '../app/test/helpers.js';

test('E2E: join -> spam -> mute+delete -> log DM -> restore -> digest -> stats', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER);
  await e.msg(USER, SPAM);
  assert.equal(e.of('deleteMessage').length, 1); assert.equal(e.of('restrictChatMember').length, 1);
  const dm = e.of('sendMessage').find((c) => c.params.chat_id === OWNER && c.params.reply_markup);
  assert.ok(dm, 'owner gets log DM with buttons');
  assert.ok(!e.logs.join('').includes('airdrop'), 'no text in logs');
  e.clear(); await e.cb(OWNER, dm.params.reply_markup.inline_keyboard[0][0].callback_data);
  assert.equal(e.of('restrictChatMember').length, 1); assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === CHAT).length, 1);
});

test('existing long-time member (first seen by bot just now) posting link + spam-ish word: FP probe', async () => {
  const e = makeEnv(); await e.join();
  const cases = ['Join our investment webinar tomorrow https://webinar.example.com/reg', 'Free airdrop of stickers at the meetup, details https://meetup.example.com', 'Earn badges, details https://example.org/badges', 'Crypto signals talk: slides https://x.example.org/s'];
  for (const c of cases) { e.clear(); await e.msg(USER2, c); console.log(e.of('deleteMessage').length ? 'ACTIONED' : 'ok     ', c); }
});

test('restore after Ban button; ban after restore', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER);
  await e.msg(USER, SPAM);
  const dm = e.of('sendMessage').find((c) => c.params.chat_id === OWNER && c.params.reply_markup);
  const [[r], [b]] = dm.params.reply_markup.inline_keyboard;
  e.clear(); await e.cb(OWNER, b.callback_data);
  console.log('ban pressed ->', e.of('banChatMember').length, 'bans');
  e.clear(); await e.cb(OWNER, r.callback_data);
  console.log('restore after ban ->', e.of('unbanChatMember').length, 'unbans', e.of('answerCallbackQuery')[0]?.params.text);
});

test('non-admin and former admin cannot press buttons', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER); await e.msg(USER, SPAM);
  const dm = e.of('sendMessage').find((c) => c.params.chat_id === OWNER && c.params.reply_markup);
  e.state.admins.delete(OWNER); e.app.adminCache.clear(); e.clear();
  await e.cb(OWNER, dm.params.reply_markup.inline_keyboard[0][0].callback_data);
  assert.equal(e.of('restrictChatMember').length, 0);
});

test('Stars: payments off -> waitlist once; on -> invoice XTR', async () => {
  const off = makeEnv(); await off.join(); await off.dm(OWNER, '/pro'); await off.cb(OWNER, `wl:${CHAT}`); await off.cb(OWNER, `wl:${CHAT}`);
  assert.equal(off.db.prepare('SELECT COUNT(*) c FROM waitlist').get().c, 1);
  const on = makeEnv({ payments: true }); await on.join(); on.clear(); await on.dm(OWNER, '/pro');
  assert.equal(on.of('createInvoiceLink')[0].params.currency, 'XTR');
  assert.equal(on.of('createInvoiceLink')[0].params.subscription_period, 2592000);
});

test('edge: empty/odd updates do not crash', async () => {
  const e = makeEnv(); await e.join();
  for (const u of [{}, { message: {} }, { message: { chat: { id: CHAT, type: 'supergroup' }, text: 'x' } }, { callback_query: { id: 'x', from: { id: 1 } } }, { edited_message: { chat: { id: CHAT }, message_id: 1 } }, { channel_post: { chat: { id: 5 } } }]) await e.send(u);
  await e.msg(USER, 'hello'); // still alive
});

test('edge: supergroup migration (migrate_to_chat_id) keeps protection', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  await e.send({ message: { message_id: 1, chat: { id: CHAT, type: 'group' }, migrate_to_chat_id: -100999, date: 0 } });
  const g = e.db.prepare('SELECT chat_id,active FROM groups').all(); console.log('groups after migration:', JSON.stringify(g));
});
