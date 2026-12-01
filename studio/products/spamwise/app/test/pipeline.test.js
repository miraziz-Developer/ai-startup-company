import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeEnv, CHAT, OWNER, USER, USER2, SPAM } from './helpers.js';

const GROUP_ADMIN_RIGHTS = undefined;

test('spam from new member is deleted + muted, admin log sent with buttons', async () => {
  const e = makeEnv();
  await e.join(); await e.startDm(OWNER);
  await e.memberJoin(USER);
  await e.msg(USER, SPAM);
  assert.equal(e.of('deleteMessage').length, 1);
  const r = e.of('restrictChatMember')[0];
  assert.equal(r.params.permissions.can_send_messages, false);
  assert.ok(r.params.until_date - Math.floor(e.clock.t / 1000) === 86400);
  const dm = e.of('sendMessage').find((c) => c.params.chat_id === OWNER);
  assert.ok(dm.params.text.includes('Reasons'));
  assert.equal(dm.params.reply_markup.inline_keyboard[0][0].callback_data.startsWith('r:'), true);
});

test('actions: delete only / ban (AC1)', async () => {
  for (const [action, method] of [['delete', null], ['ban', 'banChatMember']]) {
    const e = makeEnv(); await e.join(); e.db.prepare('UPDATE groups SET action=? WHERE chat_id=?').run(action, CHAT);
    await e.memberJoin(USER); await e.msg(USER, SPAM);
    assert.equal(e.of('deleteMessage').length, 1);
    assert.equal(e.of('restrictChatMember').length, 0);
    if (method) assert.equal(e.of(method).length, 1); else assert.equal(e.of('banChatMember').length, 0);
  }
});

test('CAS hit from new member -> delete + ban, even with default mute (AC2); not in delete-only mode', async () => {
  const e = makeEnv({ casBanned: [USER] }); await e.join(); await e.memberJoin(USER);
  await e.msg(USER, 'hello');
  assert.equal(e.of('banChatMember').length, 1);
  const e2 = makeEnv({ casBanned: [USER] }); await e2.join(); e2.db.prepare("UPDATE groups SET action='delete'").run();
  await e2.memberJoin(USER); await e2.msg(USER, 'hello');
  assert.equal(e2.of('banChatMember').length, 0); assert.equal(e2.of('deleteMessage').length, 1);
});

test('Watch mode deletes nothing and logs "would have deleted" (AC3)', async () => {
  const e = makeEnv(); await e.join(OWNER, { can_delete_messages: false, can_restrict_members: false });
  assert.equal(e.db.prepare('SELECT mode FROM groups').get().mode, 'watch');
  await e.startDm(OWNER); await e.memberJoin(USER); await e.msg(USER, SPAM);
  assert.equal(e.of('deleteMessage').length, 0);
  assert.ok(e.of('sendMessage').some((c) => c.params.chat_id === OWNER && c.params.text.includes('Would have deleted')));
});

test('never acts on admins, anonymous admins, trusted, bot itself (AC3/AC4 B-08)', async () => {
  const e = makeEnv(); await e.join();
  await e.msg(OWNER, SPAM);
  await e.send({ message: { message_id: 1, chat: { id: CHAT, type: 'supergroup' }, from: { id: 1087968824 }, sender_chat: { id: CHAT }, text: SPAM } });
  await e.msg(999, SPAM);
  e.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,trusted) VALUES(?,?,?,1)').run(CHAT, USER, e.clock.t);
  await e.msg(USER, SPAM);
  assert.equal(e.of('deleteMessage').length, 0);
});

test('established users are skipped unless Strict (AC3)', async () => {
  const e = makeEnv(); await e.join();
  e.db.prepare('INSERT INTO users(chat_id,user_id,first_seen,clean_count) VALUES(?,?,?,12)').run(CHAT, USER, e.clock.t - 8 * 86400_000);
  const strong = `${SPAM} \u200b🔥🔥🔥🔥🔥🔥🔥🔥`; // 25 + 30 + 15 = 70
  await e.msg(USER, strong); assert.equal(e.of('deleteMessage').length, 0);
  e.db.prepare("UPDATE groups SET strictness='strict'").run();
  await e.msg(USER, strong); assert.equal(e.of('deleteMessage').length, 1);
});

test('edited message that became spam is actioned (AC4)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  await e.msg(USER, 'hi all', { message_id: 777 });
  assert.equal(e.of('deleteMessage').length, 0);
  await e.edit(USER, SPAM, 777);
  assert.equal(e.of('deleteMessage')[0].params.message_id, 777);
});

test('sender_chat spam: deleted; banned only when action includes ban (AC5)', async () => {
  for (const [action, bans] of [['mute', 0], ['ban', 1]]) {
    const e = makeEnv(); await e.join(); e.db.prepare('UPDATE groups SET action=?').run(action);
    await e.send({ message: { message_id: 9, chat: { id: CHAT, type: 'supergroup' }, sender_chat: { id: -555, title: 'Chan', type: 'channel' }, text: SPAM } });
    assert.equal(e.of('deleteMessage').length, 1); assert.equal(e.of('banChatSenderChat').length, bans); assert.equal(e.of('restrictChatMember').length, 0);
  }
});

test('lost right at action time: DM once + switch to Watch (AC6)', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER);
  e.state.failMethods.set('deleteMessage', { code: 400, description: 'not enough rights' });
  await e.memberJoin(USER); await e.msg(USER, SPAM);
  assert.equal(e.db.prepare('SELECT mode FROM groups').get().mode, 'watch');
  assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === OWNER && c.params.text.includes('switched to Watch')).length, 1);
});

test('a throwing handler does not stop the next update (B-01 AC4)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  e.state.failMethods.set('getChatAdministrators', { code: 500 });
  await e.msg(USER, 'x'); // failing admin lookup -> logged, no crash
  e.state.failMethods.delete('getChatAdministrators');
  e.app.tg.call = ((orig) => async (m, p) => { if (m === 'deleteMessage') throw new TypeError('boom'); return orig(m, p); })(e.app.tg.call);
  await e.msg(USER, SPAM); // handler error swallowed
  assert.ok(e.logs.some((l) => l.includes('action_failed') || l.includes('update_failed')));
  await e.msg(USER2_ID(), 'still works');
});
const USER2_ID = () => USER2;

test('no message text or secrets in logs (B-01 AC6)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  const marker = 'ZXQMARKER98765';
  const lines = []; const orig = console.log; console.log = (...a) => lines.push(a.join(' '));
  try { await e.msg(USER, `${SPAM} ${marker}`); await e.msg(USER2, `hello ${marker}`); } finally { console.log = orig; }
  assert.ok(!e.logs.join('\n').includes(marker)); assert.ok(!lines.join('\n').includes(marker));
});

test('clean message text is never stored (B-12 AC2)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  for (let i = 0; i < 100; i++) await e.msg(USER, `perfectly normal chat message number ${i} about lunch`);
  assert.equal(e.db.prepare('SELECT COUNT(*) c FROM events WHERE text IS NOT NULL').get().c, 0);
  assert.equal(e.db.prepare('SELECT clean_count c FROM users WHERE user_id=?').get(USER).c, 100);
});

test('repeated text across messages triggers duplicate rule', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER);
  for (let i = 0; i < 3; i++) await e.msg(USER, 'free airdrop for everyone join now');
  assert.equal(e.of('deleteMessage').length, 1); // 3rd copy: 25 phrase + 40 dup = 65 suspicious -> fallback: new member >= 50 -> spam
});

test('no vendor SDK import in pipeline module (B-05 AC1)', () => {
  const src = fs.readFileSync(new URL('../src/pipeline.js', import.meta.url), 'utf8');
  assert.ok(!/from ['"](openai|@anthropic|anthropic)/.test(src) && !/openai\.js/.test(src));
});

test('fallback: suspicious new member score>=50 -> spam; otherwise clean + noai counted (B-07)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER); await e.memberJoin(USER2);
  await e.msg(USER, 'check https://x.example.com'); // 35+10=45 -> suspicious, <50 -> clean
  assert.equal(e.of('deleteMessage').length, 0);
  await e.msg(USER2, 'earn $5 per day https://x.example.com'); // 35+25+10=70 -> spam directly
  assert.equal(e.of('deleteMessage').length, 1);
  assert.ok(e.db.prepare("SELECT COALESCE(SUM(n),0) s FROM stat_hourly WHERE metric='noai'").get().s >= 1);
});
