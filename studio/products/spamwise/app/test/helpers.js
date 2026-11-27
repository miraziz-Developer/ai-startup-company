import { openDb } from '../src/db-node.js';
import { createApp, handleUpdate } from '../src/bot.js';
import { createFake, noneClassifier } from '../src/classifier/index.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/log.js';

export const BOT = { id: 999, username: 'spamwise_test_bot', is_bot: true };
export const CHAT = -1001;
export const OWNER = 11, ADMIN2 = 12, USER = 500, USER2 = 501;

export function makeEnv({ llm = 'none', cap = 0, payments = false, adminIds = [OWNER, ADMIN2], casBanned = [], extra = {} } = {}) {
  const calls = []; const logs = [];
  const state = { admins: new Set(adminIds), failMethods: new Map() };
  const tg = {
    async call(method, params = {}) {
      calls.push({ method, params });
      const f = state.failMethods.get(method);
      if (f) { const e = new Error(f.description || 'fail'); e.code = f.code || 400; throw e; }
      if (method === 'getChatAdministrators') return [...state.admins].map((id) => ({ user: { id }, status: 'administrator' }));
      if (method === 'getChatMember') return { status: state.admins.has(params.user_id) ? 'administrator' : 'member' };
      if (method === 'sendMessage') return { message_id: 1000 + calls.length };
      if (method === 'createInvoiceLink') return 'https://t.me/$invoice';
      return true;
    },
  };
  const cfg = { ...loadConfig({ LLM_PROVIDER: llm, LLM_DAILY_CAP: String(cap), PAYMENTS_ENABLED: String(payments), OPERATOR_IDS: '77' }), ...extra };
  const classifier = llm === 'fake' ? createFake() : noneClassifier;
  const clock = { t: Date.UTC(2026, 10, 25, 12, 0, 0) };
  const cas = { calls: 0, async isBanned(id) { this.calls++; return casBanned.includes(id); } };
  const db = openDb(':memory:');
  const log = createLogger((l) => logs.push(l));
  const app = createApp({ cfg, db, tg, classifier, cas, log, now: () => clock.t, me: BOT });
  let uid = 0, mid = 100;
  const send = (u) => handleUpdate(app, { update_id: ++uid, ...u });
  const env = {
    app, calls, logs, state, clock, cas, send, db, classifier,
    of: (method) => calls.filter((c) => c.method === method),
    clear: () => { calls.length = 0; },
    msg: (from, text, extra = {}) => send({ message: { message_id: ++mid, chat: { id: CHAT, type: 'supergroup', title: 'Test Group' }, from: { id: from, first_name: `U${from}`, username: `u${from}` }, date: 0, text, ...extra } }),
    edit: (from, text, message_id) => send({ edited_message: { message_id, chat: { id: CHAT, type: 'supergroup', title: 'Test Group' }, from: { id: from, first_name: `U${from}` }, date: 0, text } }),
    dm: (from, text, extra = {}) => send({ message: { message_id: ++mid, chat: { id: from, type: 'private' }, from: { id: from, first_name: `U${from}`, language_code: 'en' }, text, ...extra } }),
    cb: (from, data, messageId = 5) => send({ callback_query: { id: `cb${++uid}`, from: { id: from, first_name: `U${from}`, username: `u${from}` }, data, message: { chat: { id: from }, message_id: messageId } } }),
    join: (ownerId = OWNER, rights = { can_delete_messages: true, can_restrict_members: true }, chatId = CHAT) => send({ my_chat_member: { chat: { id: chatId, type: 'supergroup', title: 'Test Group' }, from: { id: ownerId, language_code: 'en' }, new_chat_member: { status: 'administrator', user: BOT, ...rights } } }),
    memberJoin: (id) => send({ message: { message_id: ++mid, chat: { id: CHAT, type: 'supergroup', title: 'Test Group' }, new_chat_members: [{ id, first_name: `U${id}` }], date: 0 } }),
    startDm: async (id) => { await env.dm(id, '/start'); env.clear(); },
  };
  return env;
}
export const SPAM = 'Earn $500 per day! DM me for the airdrop https://scam.example.xyz';
