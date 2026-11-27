// Shared schema + helpers. No Node-only imports: this file is bundled into the Cloudflare Worker.

const MIGRATIONS = [
`
CREATE TABLE groups (
  chat_id INTEGER PRIMARY KEY, title TEXT, active INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL DEFAULT 'protect', watch_reason TEXT,
  action TEXT NOT NULL DEFAULT 'mute', strictness TEXT NOT NULL DEFAULT 'normal',
  new_window_h INTEGER NOT NULL DEFAULT 72, links TEXT NOT NULL DEFAULT 'check',
  ai INTEGER NOT NULL DEFAULT 1, log_mode TEXT NOT NULL DEFAULT 'every',
  digest_hour INTEGER NOT NULL DEFAULT 9, tz_offset INTEGER NOT NULL DEFAULT 0,
  lang TEXT, owner_id INTEGER, plan TEXT NOT NULL DEFAULT 'free', plan_until INTEGER,
  added_at INTEGER, removed_at INTEGER, last_reminder_at INTEGER, expiry_notified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE log_recipients (chat_id INTEGER, user_id INTEGER, PRIMARY KEY (chat_id, user_id));
CREATE TABLE users (
  chat_id INTEGER, user_id INTEGER, first_seen INTEGER, clean_count INTEGER NOT NULL DEFAULT 0,
  trusted INTEGER NOT NULL DEFAULT 0, last_action TEXT, PRIMARY KEY (chat_id, user_id)
);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER, user_id INTEGER, sender_chat_id INTEGER,
  message_id INTEGER, ts INTEGER, kind TEXT, action TEXT, status TEXT, score INTEGER, reasons TEXT,
  verdict TEXT, text TEXT, file_id TEXT, media_type TEXT, user_name TEXT, username TEXT,
  text_deleted INTEGER NOT NULL DEFAULT 0, resolved_by INTEGER, resolved_at INTEGER
);
CREATE INDEX events_chat_ts ON events(chat_id, ts);
CREATE TABLE log_msgs (event_id INTEGER, user_id INTEGER, message_id INTEGER, PRIMARY KEY (event_id, user_id));
CREATE TABLE stat_hourly (chat_id INTEGER, hour INTEGER, metric TEXT, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (chat_id, hour, metric));
CREATE TABLE hashes (chat_id INTEGER, hash TEXT, ts INTEGER);
CREATE INDEX hashes_h ON hashes(hash, ts);
CREATE TABLE llm_calls (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, day TEXT, chat_id INTEGER, provider TEXT, tokens_in INTEGER, tokens_out INTEGER, latency_ms INTEGER, verdict TEXT);
CREATE TABLE llm_counters (day TEXT, scope TEXT, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, scope));
CREATE TABLE dm_users (user_id INTEGER PRIMARY KEY, started_at INTEGER, lang TEXT);
CREATE TABLE admin_actions (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, chat_id INTEGER, user_id INTEGER, action TEXT, detail TEXT);
CREATE TABLE payments (charge_id TEXT PRIMARY KEY, ts INTEGER, payer_id INTEGER, chat_id INTEGER, amount INTEGER, currency TEXT, period_end INTEGER);
CREATE TABLE waitlist (user_id INTEGER, chat_id INTEGER, ts INTEGER, PRIMARY KEY (user_id, chat_id));
CREATE TABLE feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, chat_id INTEGER, user_id INTEGER, reason TEXT);
CREATE TABLE cas_cache (user_id INTEGER PRIMARY KEY, banned INTEGER, ts INTEGER);
CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE digests_sent (chat_id INTEGER, day TEXT, PRIMARY KEY (chat_id, day));
CREATE TABLE dm_state (user_id INTEGER PRIMARY KEY, state TEXT);
`,
`ALTER TABLE users ADD COLUMN unknown_tenure INTEGER NOT NULL DEFAULT 0;`,
];

export function migrate(db) {
  let v = db.prepare('PRAGMA user_version').get().user_version;
  while (v < MIGRATIONS.length) {
    const n = v;
    inTx(db, () => { db.exec(MIGRATIONS[n]); db.exec(`PRAGMA user_version = ${n + 1}`); });
    v++;
  }
}

// Synchronous transaction. The Durable Object shim provides db.transaction(fn); node:sqlite uses BEGIN/COMMIT.
function inTx(db, fn, begin = 'BEGIN') {
  if (db.transaction) return db.transaction(fn);
  db.exec(begin);
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function tx(db, fn) { return inTx(db, fn, 'BEGIN IMMEDIATE'); }

export const kvGet = (db, k) => db.prepare('SELECT v FROM kv WHERE k=?').get(k)?.v;
export const kvSet = (db, k, v) => db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));

export const HOUR = 3600_000;
export const DAY = 24 * HOUR;
export const dayKey = (ts) => new Date(ts).toISOString().slice(0, 10);
export const hourBucket = (ts) => Math.floor(ts / HOUR);

export function bump(db, chatId, metric, ts, n = 1) {
  db.prepare('INSERT INTO stat_hourly(chat_id,hour,metric,n) VALUES(?,?,?,?) ON CONFLICT(chat_id,hour,metric) DO UPDATE SET n=n+excluded.n').run(chatId, hourBucket(ts), metric, n);
}
export function sumStat(db, chatId, metric, fromTs, toTs) {
  const q = chatId == null
    ? db.prepare('SELECT COALESCE(SUM(n),0) s FROM stat_hourly WHERE metric=? AND hour>? AND hour<=?').get(metric, hourBucket(fromTs), hourBucket(toTs))
    : db.prepare('SELECT COALESCE(SUM(n),0) s FROM stat_hourly WHERE chat_id=? AND metric=? AND hour>? AND hour<=?').get(chatId, metric, hourBucket(fromTs), hourBucket(toTs));
  return q.s;
}
