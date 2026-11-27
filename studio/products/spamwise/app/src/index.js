import fs from 'node:fs';
import { loadConfig } from './config.js';
import { createTelegram } from './telegram.js';
import { createClassifier } from './classifier/index.js';
import { openDb } from './db-node.js';
import { createApp, handleUpdate } from './bot.js';
import { runDigests, hourlyJobs } from './jobs.js';
import { createLogger } from './log.js';

// Tiny .env loader (no dependency); real env vars win.
if (fs.existsSync('.env')) for (const l of fs.readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
const cfg = loadConfig();
const log = createLogger();
if (!cfg.botToken) { console.error('BOT_TOKEN is not set (see .env.example)'); process.exit(1); }
const tg = createTelegram({ token: cfg.botToken, testEnv: cfg.testEnv });
const classifier = await createClassifier(cfg);
const me = await tg.call('getMe');
const app = createApp({ cfg, db: openDb(cfg.dbPath), tg, classifier, me, log });
log.info('started', { bot: me.username, llm: classifier.name, cap: cfg.llmDailyCap, payments: cfg.paymentsEnabled });

setInterval(() => runDigests(app).catch((e) => log.error('digest_failed', { msg: e.message })), 60_000);
setInterval(() => hourlyJobs(app).catch((e) => log.error('jobs_failed', { msg: e.message })), 3600_000);

let offset = 0;
const allowed = ['message', 'edited_message', 'callback_query', 'my_chat_member', 'chat_member', 'pre_checkout_query'];
for (;;) {
  try {
    const updates = await tg.call('getUpdates', { offset, timeout: 30, allowed_updates: allowed });
    for (const u of updates) { offset = u.update_id + 1; await handleUpdate(app, u); }
  } catch (e) { log.error('poll_failed', { code: e.code, msg: String(e.message).slice(0, 100) }); await new Promise((r) => setTimeout(r, 3000)); }
}
