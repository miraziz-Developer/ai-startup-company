// Minimal D1-compatible adapter over node:sqlite for tests.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
export function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of fs.readdirSync(new URL("../migrations/", import.meta.url)).sort()) db.exec(fs.readFileSync(new URL("../migrations/" + f, import.meta.url), "utf8"));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    _exec: () => db.prepare(sql).run(...args),
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) s._exec(); return []; }, _raw: db };
}
