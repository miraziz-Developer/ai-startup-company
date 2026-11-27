// Cloudflare Worker entry (webhook mode). One SQLite-backed Durable Object ("main") owns the database and runs the
// same bot code as the long-polling entry point (src/index.js). Free plan: no card needed.
import { DurableObject } from 'cloudflare:workers';
import { loadConfig } from './config.js';
import { createTelegram } from './telegram.js';
import { createClassifier } from './classifier/index.js';
import { createApp, handleUpdate } from './bot.js';
import { runDigests, hourlyJobs } from './jobs.js';
import { createLogger } from './log.js';
import { migrate, kvGet, kvSet } from './db.js';
import { wrapDoSql } from './db-do.js';

export class Spamwise extends DurableObject {
  async init() {
    if (this.app) return this.app;
    const cfg = loadConfig(this.env);
    const db = wrapDoSql(this.ctx.storage);
    migrate(db);
    const tg = createTelegram({ token: cfg.botToken, baseUrl: cfg.tgBase });
    const classifier = await createClassifier(cfg);
    let me = kvGet(db, 'me'); me = me ? JSON.parse(me) : null;
    if (!me) { me = await tg.call('getMe'); kvSet(db, 'me', JSON.stringify({ id: me.id, username: me.username })); }
    this.app = createApp({ cfg, db, tg, classifier, me, log: createLogger() });
    return this.app;
  }

  async fetch(req) {
    const url = new URL(req.url);
    const app = await this.init();
    if (url.pathname === '/cron') {
      const now = new Date();
      await runDigests(app).catch((e) => app.log.error('digest_failed', { msg: e.message }));
      if (now.getUTCMinutes() === 0) await hourlyJobs(app).catch((e) => app.log.error('jobs_failed', { msg: e.message }));
      return new Response('ok');
    }
    if (url.pathname === '/webhook' && req.method === 'POST') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== this.env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
      const u = await req.json();
      const last = Number(kvGet(app.db, 'last_update') ?? 0);
      if (u.update_id <= last) return new Response('dup'); // redelivery after a timeout
      await handleUpdate(app, u); // never throws
      kvSet(app.db, 'last_update', u.update_id);
      return new Response('ok');
    }
    return new Response('not found', { status: 404 });
  }
}

const stub = (env) => env.SPAMWISE.get(env.SPAMWISE.idFromName('main'));

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (pathname === '/webhook' && req.method === 'POST') return stub(env).fetch(req);
    if (pathname === '/health') return new Response('spamwise ok');
    return new Response('not found', { status: 404 });
  },
  async scheduled(_event, env) { await stub(env).fetch('https://do/cron'); },
};
