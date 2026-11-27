// Adapter: Cloudflare Durable Object SQLite storage -> the small node:sqlite surface the bot uses
// (exec, prepare().get/all/run, transaction). Everything stays synchronous.
export function wrapDoSql(storage) {
  const sql = storage.sql;
  const run = (q, p) => sql.exec(q, ...p.map((x) => (x === undefined ? null : x)));
  const meta = () => sql.exec('CREATE TABLE IF NOT EXISTS _meta (k TEXT PRIMARY KEY, v INTEGER)');
  const db = {
    exec(text) {
      for (const stmt of text.split(';').map((x) => x.trim()).filter(Boolean)) {
        const u = stmt.replace(/\s+/g, ' ').toUpperCase();
        if (u === 'BEGIN' || u === 'COMMIT' || u === 'ROLLBACK' || u === 'BEGIN IMMEDIATE') continue;
        if (u.startsWith('PRAGMA USER_VERSION')) {
          const m = u.match(/=\s*(\d+)/);
          if (m) { meta(); sql.exec("INSERT INTO _meta(k,v) VALUES('user_version',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", Number(m[1])); }
          continue;
        }
        if (u.startsWith('PRAGMA')) continue;
        sql.exec(stmt);
      }
    },
    prepare(q) {
      if (/^\s*PRAGMA\s+user_version/i.test(q)) {
        return { get() { meta(); return { user_version: sql.exec("SELECT v FROM _meta WHERE k='user_version'").toArray()[0]?.v ?? 0 }; } };
      }
      return {
        get: (...p) => run(q, p).toArray()[0],
        all: (...p) => run(q, p).toArray(),
        run: (...p) => {
          run(q, p).toArray();
          const r = sql.exec('SELECT changes() c, last_insert_rowid() r').toArray()[0];
          return { changes: r.c, lastInsertRowid: r.r };
        },
      };
    },
    transaction: (fn) => storage.transactionSync(fn),
  };
  return db;
}
