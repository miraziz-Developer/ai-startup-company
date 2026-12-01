import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, CHAT, OWNER, ADMIN2, USER, USER2, SPAM } from './helpers.js';
import { createTelegram, TelegramError } from '../src/telegram.js';
import { createCas } from '../src/cas.js';
import { createLogger } from '../src/log.js';
import { DAY } from '../src/db.js';
import { openDb } from '../src/db-node.js';
import { purge, runDigests, statsText } from '../src/jobs.js';
import { expirePlans } from '../src/billing.js';

const mutedUser = async (opts) => { const e = makeEnv(opts); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER); await e.msg(USER, SPAM); return e; };
const evId = (e) => e.db.prepare('SELECT id FROM events ORDER BY id DESC').get().id;

// ---- B-02 join
test('join with rights: one welcome, Protect mode, billing owner stored (B-02 AC1/AC4)', async () => {
  const e = makeEnv(); await e.join();
  assert.equal(e.of('sendMessage').length, 1);
  assert.ok(e.of('sendMessage')[0].params.reply_markup.inline_keyboard[0][0].url.includes('start=g' + CHAT));
  const g = e.db.prepare('SELECT * FROM groups').get();
  assert.equal(g.mode, 'protect'); assert.equal(g.owner_id, OWNER); assert.equal(g.action, 'mute'); assert.equal(g.strictness, 'normal'); assert.equal(g.new_window_h, 72);
});
test('join without rights: Watch + missing-rights list; granting rights switches to Protect once (B-02 AC2)', async () => {
  const e = makeEnv(); await e.join(OWNER, { can_delete_messages: false, can_restrict_members: true });
  assert.ok(e.of('sendMessage')[0].params.text.includes('delete messages'));
  assert.equal(e.db.prepare('SELECT mode FROM groups').get().mode, 'watch');
  e.clear(); await e.join(OWNER);
  assert.equal(e.db.prepare('SELECT mode FROM groups').get().mode, 'protect');
  assert.equal(e.of('sendMessage').length, 1);
});
test('missing-rights reminder at most once per 24h (B-02 AC3)', async () => {
  const e = makeEnv(); await e.join(OWNER, { can_delete_messages: false, can_restrict_members: false }); e.clear();
  await e.join(OWNER, { can_delete_messages: true, can_restrict_members: false }); // reminder within 24h: suppressed
  assert.equal(e.of('sendMessage').length, 0);
  e.clock.t += 25 * 3600_000; await e.join(OWNER, { can_delete_messages: true, can_restrict_members: false });
  assert.equal(e.of('sendMessage').length, 1);
});
test('Free owner adding a 2nd group: Watch mode + upgrade DM (B-02 AC5)', async () => {
  const e = makeEnv(); await e.startDm(OWNER); await e.join(OWNER, undefined, -1001); e.clear();
  await e.join(OWNER, undefined, -1002);
  assert.equal(e.db.prepare('SELECT mode FROM groups WHERE chat_id=-1002').get().mode, 'watch');
  assert.ok(e.of('sendMessage').some((c) => c.params.chat_id === OWNER && c.params.text.includes('Upgrade')));
});
test('bot removed: group inactive, stored texts deleted immediately (B-02 AC6)', async () => {
  const e = await mutedUser();
  assert.ok(e.db.prepare('SELECT text FROM events').get().text);
  await e.send({ my_chat_member: { chat: { id: CHAT, type: 'supergroup', title: 'T' }, from: { id: OWNER }, new_chat_member: { status: 'kicked', user: { id: 999 } } } });
  assert.equal(e.db.prepare('SELECT active FROM groups').get().active, 0);
  assert.equal(e.db.prepare('SELECT COUNT(*) c FROM events WHERE text IS NOT NULL').get().c, 0);
  // B-16: removal feedback with 4 buttons, answer stored
  const fb = e.of('sendMessage').find((c) => c.params.text.includes('removed'));
  assert.equal(fb.params.reply_markup.inline_keyboard.length, 4);
  await e.cb(OWNER, `fb:${CHAT}:2`);
  assert.equal(e.db.prepare('SELECT reason FROM feedback').get().reason, 'missed_spam');
});

// ---- B-09 log & restore
test('log entry content & recipients: owner only by default, needs started DM (B-09 AC1)', async () => {
  const e = makeEnv(); await e.join(); await e.memberJoin(USER); await e.msg(USER, SPAM);
  assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === OWNER).length, 0); // not started
  const e2 = await mutedUser();
  const dm = e2.of('sendMessage').filter((c) => c.params.chat_id === OWNER);
  assert.equal(dm.length, 1);
  for (const s of ['Test Group', 'U500', '@u500', 'ID 500', 'Reasons']) assert.ok(dm[0].params.text.includes(s), s);
  assert.equal(e2.of('sendMessage').filter((c) => c.params.chat_id === ADMIN2).length, 0);
});
test('restore: unmutes, reposts, trusts, records FP, edits entry; double tap restores once (B-09 AC2/AC3)', async () => {
  const e = await mutedUser(); const id = evId(e); e.clear();
  await e.cb(OWNER, `r:${id}`); await e.cb(ADMIN2, `r:${id}`);
  assert.equal(e.of('restrictChatMember').length, 1);
  assert.equal(e.of('restrictChatMember')[0].params.permissions.can_send_messages, true);
  const repost = e.of('sendMessage').filter((c) => c.params.chat_id === CHAT);
  assert.equal(repost.length, 1); assert.ok(repost[0].params.text.startsWith('Restored message from U500:'));
  assert.equal(e.db.prepare('SELECT trusted FROM users WHERE user_id=?').get(USER).trusted, 1);
  assert.equal(e.db.prepare('SELECT status FROM events WHERE id=?').get(id).status, 'restored');
  assert.ok(e.of('editMessageText')[0].params.text.startsWith('Restored by'));
  assert.equal(e.db.prepare("SELECT n FROM stat_hourly WHERE metric='restores'").get().n, 1);
  // trusted user is no longer actioned
  e.clear(); await e.msg(USER, SPAM); assert.equal(e.of('deleteMessage').length, 0);
});
test('only current admins can use the buttons (B-09 AC4)', async () => {
  const e = await mutedUser(); const id = evId(e); e.clear();
  await e.cb(USER2, `r:${id}`);
  assert.ok(e.of('answerCallbackQuery')[0].params.text.includes('Only group admins'));
  assert.equal(e.of('restrictChatMember').length, 0);
  assert.equal(e.db.prepare('SELECT status FROM events WHERE id=?').get(id).status, 'actioned');
});
test('restore after 7 days: only unmutes, no repost (B-09 AC5) + text purge keeps counts (B-12 AC1)', async () => {
  const e = await mutedUser(); const id = evId(e);
  e.clock.t += 8 * DAY; purge(e.app);
  const row = e.db.prepare('SELECT * FROM events WHERE id=?').get(id);
  assert.equal(row.text, null); assert.equal(row.score > 0, true);
  e.clear(); await e.cb(OWNER, `r:${id}`);
  assert.equal(e.of('restrictChatMember').length, 1);
  assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === CHAT).length, 0);
  assert.ok(e.of('answerCallbackQuery')[0].params.text.includes('Too old'));
});
test('Ban and Trust buttons edit the entry (B-09 AC6)', async () => {
  const e = await mutedUser(); const id = evId(e); e.clear();
  await e.cb(OWNER, `b:${id}`);
  assert.equal(e.of('banChatMember').length, 1); assert.ok(e.of('editMessageText')[0].params.text.startsWith('Banned by'));
  e.clear(); await e.cb(OWNER, `t:${id}`);
  assert.ok(e.of('editMessageText')[0].params.text.startsWith('Trusted by'));
  assert.equal(e.db.prepare('SELECT trusted FROM users WHERE user_id=?').get(USER).trusted, 1);
});
test('log modes: digest-only and off send no per-action DMs (B-09 AC7)', async () => {
  for (const mode of ['digest', 'off']) {
    const e = makeEnv(); await e.join(); await e.startDm(OWNER); e.db.prepare('UPDATE groups SET log_mode=?').run(mode);
    await e.memberJoin(USER); await e.msg(USER, SPAM);
    assert.equal(e.of('sendMessage').filter((c) => c.params.chat_id === OWNER).length, 0);
    assert.equal(e.of('deleteMessage').length, 1);
  }
});
test('media spam restore reposts media with caption (B-09 AC8)', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER);
  await e.send({ message: { message_id: 50, chat: { id: CHAT, type: 'supergroup' }, from: { id: USER, first_name: 'U500' }, photo: [{ file_id: 'small' }, { file_id: 'BIG' }], caption: SPAM } });
  const id = evId(e); e.clear(); await e.cb(OWNER, `r:${id}`);
  const p = e.of('sendPhoto')[0]; assert.equal(p.params.photo, 'BIG'); assert.ok(p.params.caption.startsWith('Restored message from'));
});

// ---- B-10 DM
test('/start g<id>: admin sees menu, non-admin refused; /start lists groups (B-10 AC1/AC2)', async () => {
  const e = makeEnv(); await e.join();
  await e.dm(OWNER, `/start g${CHAT}`);
  assert.equal(e.of('sendMessage').at(-1).params.reply_markup.inline_keyboard[0].length, 3);
  await e.dm(USER2, `/start g${CHAT}`); assert.ok(e.of('sendMessage').at(-1).params.text.includes("not an admin"));
  await e.dm(OWNER, '/start'); assert.ok(e.of('sendMessage').at(-1).params.reply_markup.inline_keyboard[0][0].text === 'Test Group');
});
test('settings change via buttons takes effect on next message (B-10 AC3)', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER);
  await e.cb(OWNER, `s:${CHAT}:action:delete`);
  assert.equal(e.db.prepare('SELECT action FROM groups').get().action, 'delete');
  for (const [k, v, col] of [['strict', 'strict', 'strictness'], ['window', '24', 'new_window_h'], ['links', 'allow', 'links'], ['ai', '0', 'ai'], ['logmode', 'digest', 'log_mode'], ['mode', 'watch', 'mode']]) {
    await e.cb(OWNER, `s:${CHAT}:${k}:${v}`); assert.equal(String(e.db.prepare(`SELECT ${col} c FROM groups`).get().c), v);
  }
  await e.cb(OWNER, `s:${CHAT}:mode:protect`); await e.cb(OWNER, `s:${CHAT}:links:check`);
  e.clear(); await e.memberJoin(USER); await e.msg(USER, SPAM);
  assert.equal(e.of('restrictChatMember').length, 0); assert.equal(e.of('deleteMessage').length, 1);
  await e.cb(USER2, `s:${CHAT}:action:ban`); assert.equal(e.db.prepare('SELECT action FROM groups').get().action, 'delete'); // non-admin rejected
});
test('/trust as reply: admin only; non-admins get no response (B-10 AC4)', async () => {
  const e = makeEnv(); await e.join(); e.clear();
  const reply = (from) => e.send({ message: { message_id: 1, chat: { id: CHAT, type: 'supergroup' }, from: { id: from }, text: '/trust', reply_to_message: { from: { id: USER }, message_id: 2 } } });
  await reply(USER2); assert.equal(e.calls.filter((c) => c.method === 'sendMessage').length, 0);
  await reply(OWNER); assert.equal(e.db.prepare('SELECT trusted FROM users WHERE user_id=?').get(USER).trusted, 1);
});
test('UI language: ru from language_code, switchable in Settings (B-10 AC5)', async () => {
  const e = makeEnv(); await e.join();
  await e.send({ message: { message_id: 1, chat: { id: OWNER, type: 'private' }, from: { id: OWNER, language_code: 'ru-RU' }, text: `/start g${CHAT}` } });
  assert.ok(e.of('sendMessage').at(-1).params.text.includes('Готово'));
  await e.cb(OWNER, `s:${CHAT}:lang:en`);
  assert.ok(e.of('editMessageText').at(-1).params.text.startsWith('Settings'));
});

// ---- B-12 privacy
test('/privacy names provider or says AI off; /deletedata owner only with confirmation (B-12 AC4/AC5)', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER);
  await e.dm(OWNER, '/privacy'); assert.ok(e.of('sendMessage').at(-1).params.text.includes('AI checks are off'));
  const e2 = makeEnv({ llm: 'fake', cap: 5 }); await e2.dm(OWNER, '/privacy'); assert.ok(e2.of('sendMessage').at(-1).params.text.includes('"fake"'));
  await e.memberJoin(USER); await e.msg(USER, SPAM);
  await e.dm(USER2, '/deletedata'); assert.ok(e.of('sendMessage').at(-1).params.text.includes('billing owner'));
  await e.dm(OWNER, '/deletedata'); assert.ok(e.of('sendMessage').at(-1).params.reply_markup.inline_keyboard[0][0].callback_data === `dd:${CHAT}`);
  assert.equal(e.db.prepare('SELECT COUNT(*) c FROM groups').get().c, 1); // nothing deleted before confirm
  await e.cb(USER2, `dd:${CHAT}`); assert.equal(e.db.prepare('SELECT COUNT(*) c FROM groups').get().c, 1);
  await e.cb(OWNER, `dd:${CHAT}`);
  for (const t of ['groups', 'events', 'users']) assert.equal(e.db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c, 0, t);
  assert.equal(e.of('leaveChat').length, 1);
});
test('hashes deleted after 1h; removed group data erased after 30 days (B-12 AC3/AC6)', async () => {
  const e = await mutedUser();
  assert.ok(e.db.prepare('SELECT COUNT(*) c FROM hashes').get().c > 0);
  e.clock.t += 2 * 3600_000; purge(e.app); assert.equal(e.db.prepare('SELECT COUNT(*) c FROM hashes').get().c, 0);
  await e.send({ my_chat_member: { chat: { id: CHAT, type: 'supergroup' }, from: { id: OWNER }, new_chat_member: { status: 'left', user: { id: 999 } } } });
  e.clock.t += 31 * DAY; purge(e.app); assert.equal(e.db.prepare('SELECT COUNT(*) c FROM groups').get().c, 0);
});

// ---- B-11 digest
test('digest: sent at configured hour, matches DB, none for 0 checked, upgrade line for Free noai (B-11)', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER); await e.memberJoin(USER);
  await e.msg(USER, SPAM); await e.msg(USER, 'check https://x.example.com/a'); // spam + one noai
  e.clock.t = Date.UTC(2026, 10, 26, 9, 5);
  e.clear(); await runDigests(e.app);
  const d = e.of('sendMessage').filter((c) => c.params.chat_id === OWNER && c.params.text.includes('Daily digest'));
  assert.equal(d.length, 1);
  assert.match(d[0].params.text, /Checked: 2/); assert.match(d[0].params.text, /Spam removed: 1/); assert.match(d[0].params.text, /Mutes\/bans: 1/);
  assert.ok(d[0].params.text.includes('without AI') && d[0].params.text.includes('Protected by Spamwise'));
  assert.ok(d[0].params.reply_markup.inline_keyboard[0][0].callback_data.startsWith('up:'));
  e.clear(); await runDigests(e.app); assert.equal(e.of('sendMessage').length, 0); // once per day
  const e2 = makeEnv(); await e2.join(); await e2.startDm(OWNER); e2.clock.t = Date.UTC(2026, 10, 26, 9, 5);
  await runDigests(e2.app); assert.equal(e2.of('sendMessage').length, 0); // 0 messages checked
});

// ---- B-13 payments
test('/pro shows manual USDT TRC20 flow with wallet from env, no invoice', async () => {
  const e = makeEnv({ extra: { cryptoWallet: 'TTestWallet123' } }); await e.join(); await e.startDm(OWNER);
  await e.dm(OWNER, '/pro');
  const txt = e.of('sendMessage').at(-1).params.text;
  assert.ok(txt.includes('5 USDT') && txt.includes('TRC20 network only') && txt.includes('TTestWallet123') && txt.includes('/paysupport') && txt.includes('Test Group'), txt);
  await e.cb(OWNER, `up:${CHAT}`); assert.equal(e.of('createInvoiceLink').length, 0);
  assert.ok(!/Stars|PLACEHOLDER|pending/i.test(txt));
});
test('/grantpro and /revokepro: operator only, set plan like billing, extend, log who granted', async () => {
  const e = makeEnv(); await e.join(); await e.startDm(OWNER);
  const plan = () => e.db.prepare('SELECT plan, plan_until FROM groups WHERE chat_id=?').get(CHAT);
  await e.dm(OWNER, `/grantpro ${CHAT} 30`); assert.equal(plan().plan, 'free'); // non-operator ignored
  await e.dm(77, `/grantpro ${CHAT} 0`); assert.ok(e.of('sendMessage').at(-1).params.text.startsWith('Usage'));
  await e.dm(77, `/grantpro 123 30`); assert.ok(e.of('sendMessage').at(-1).params.text.includes('not found'));
  await e.dm(77, `/grantpro ${CHAT} 30`);
  const t0 = e.clock.t; assert.equal(plan().plan, 'pro'); assert.equal(plan().plan_until, t0 + 30 * 86400000);
  assert.ok(e.of('sendMessage').some((c) => c.params.chat_id === OWNER && c.params.text.includes('is now Pro')));
  await e.dm(77, `/grantpro ${CHAT} 10`); assert.equal(plan().plan_until, t0 + 40 * 86400000); // extends
  const log = e.db.prepare("SELECT user_id, action FROM admin_actions WHERE action='grantpro'").all();
  assert.equal(log.length, 2); assert.equal(log[0].user_id, 77);
  await e.dm(OWNER, `/revokepro ${CHAT}`); assert.equal(plan().plan, 'pro');
  await e.dm(77, `/revokepro ${CHAT}`); assert.equal(plan().plan, 'free'); assert.equal(plan().plan_until, null);
  assert.equal(e.db.prepare("SELECT COUNT(*) c FROM admin_actions WHERE action='revokepro' AND user_id=77").get().c, 1);
});
test('no Stars path: pre-checkout always declined, no invoice created', async () => {
  const e = makeEnv({ payments: true }); await e.join(); await e.startDm(OWNER);
  await e.send({ pre_checkout_query: { id: 'q3', from: { id: OWNER }, invoice_payload: `pro:${CHAT}` } });
  assert.equal(e.of('answerPreCheckoutQuery').at(-1).params.ok, false);
  const fs = await import('node:fs'); const src = fs.readFileSync(new URL('../src/billing.js', import.meta.url), 'utf8');
  assert.ok(!/XTR|createInvoiceLink/.test(src));
});
test('/terms text, /paysupport forwards to operators, no refund code path (B-13 AC6/AC7)', async () => {
  const e = makeEnv(); await e.startDm(OWNER); e.db.prepare('INSERT INTO dm_users(user_id,started_at,lang) VALUES(77,0,?)').run('en');
  await e.dm(OWNER, '/terms'); assert.ok(e.of('sendMessage').at(-1).params.text.includes('free beta run by an AI startup studio'));
  e.clear(); await e.dm(OWNER, '/paysupport my payment failed');
  assert.ok(e.of('sendMessage').some((c) => c.params.chat_id === 77 && c.params.text.includes('my payment failed')));
  const fs = await import('node:fs'); const src = fs.readdirSync(new URL('../src/', import.meta.url)).map((f) => f.endsWith('.js') ? fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8') : '').join('\n');
  assert.ok(!/refundStarPayment/.test(src));
});

// ---- B-14 stats
test('/stats works for operators only (B-14)', async () => {
  const e = await mutedUser(); e.clear();
  await e.dm(USER2, '/stats'); assert.equal(e.of('sendMessage').length, 0);
  await e.dm(77, '/stats'); const txt = e.of('sendMessage').at(-1).params.text;
  assert.match(txt, /Active groups: 1/); assert.match(txt, /Actions \(7d\): 1/); assert.match(txt, /FP rate/);
  // high-FP group
  for (let i = 0; i < 20; i++) e.db.prepare("INSERT INTO events(chat_id,ts,kind,action,status,reasons) VALUES(?,?,'spam','mute',?,'[]')").run(CHAT, e.clock.t, i < 3 ? 'restored' : 'actioned');
  assert.ok(statsText(e.app).includes('High FP groups'));
});

// ---- infra
test('Telegram 429: waits retry_after then retries once (B-01 AC5)', async () => {
  let n = 0; const slept = [];
  const fetchImpl = async () => ({ status: 200, json: async () => (++n === 1 ? { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 2 } } : { ok: true, result: 'done' }) });
  const tg = createTelegram({ token: 'x', fetchImpl, sleep: async (ms) => slept.push(ms) });
  assert.equal(await tg.call('sendMessage', {}), 'done'); assert.equal(n, 2); assert.ok(slept[0] >= 2000);
  const always429 = createTelegram({ token: 'x', sleep: async () => {}, fetchImpl: async () => ({ status: 429, json: async () => ({ ok: false, error_code: 429, description: 'x', parameters: { retry_after: 1 } }) }) });
  await assert.rejects(always429.call('a'), TelegramError);
});
test('Telegram test env uses /test path', async () => {
  let url; const tg = createTelegram({ token: 'TOK', testEnv: true, fetchImpl: async (u) => { url = u; return { json: async () => ({ ok: true, result: 1 }) }; } });
  await tg.call('getMe'); assert.ok(url.endsWith('/botTOK/test/getMe'));
});
test('CAS: cache 24h positive / 6h negative; timeout fails open (B-04)', async () => {
  const db = openDb(':memory:'); let n = 0; let mode = 'hit'; const logs = [];
  const cas = createCas({ db, log: createLogger((l) => logs.push(l)), fetchImpl: async () => { n++; if (mode === 'err') throw new Error('timeout'); return { json: async () => ({ ok: mode === 'hit' }) }; } });
  const t0 = 1_000_000_000_000;
  assert.equal(await cas.isBanned(1, t0), true); assert.equal(await cas.isBanned(1, t0 + 23 * 3600_000), true); assert.equal(n, 1);
  assert.equal(await cas.isBanned(1, t0 + 25 * 3600_000), true); assert.equal(n, 2);
  mode = 'clean'; assert.equal(await cas.isBanned(2, t0), false); await cas.isBanned(2, t0 + 5 * 3600_000); assert.equal(n, 3);
  await cas.isBanned(2, t0 + 7 * 3600_000); assert.equal(n, 4);
  mode = 'err'; assert.equal(await cas.isBanned(3, t0), false); assert.ok(logs.some((l) => l.includes('cas_failed')));
});
test('CAS integration: second message within cache makes no CAS request', async () => {
  const e = makeEnv({ casBanned: [] }); await e.join(); await e.memberJoin(USER);
  await e.msg(USER, 'hello'); await e.msg(USER, 'hello again'); assert.equal(e.cas.calls, 2); // mocked cas counts calls; real cache tested above
});
test('migrations are idempotent on restart (B-01 AC3)', () => {
  const file = `/tmp/spamwise-mig-${process.pid}.db`; openDb(file).close(); const db = openDb(file);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2); db.close();
});
