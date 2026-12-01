// CAS (Combot Anti-Spam) lookup with cache (positive 24h, negative 6h). Fails open.
import { HOUR } from './db.js';

export function createCas({ db, log, fetchImpl = fetch, timeoutMs = 2000, url = 'https://api.cas.chat/check' }) {
  return {
    async isBanned(userId, now = Date.now()) {
      const row = db.prepare('SELECT banned, ts FROM cas_cache WHERE user_id=?').get(userId);
      if (row && now - row.ts < (row.banned ? 24 * HOUR : 6 * HOUR)) return !!row.banned;
      try {
        const res = await fetchImpl(`${url}?user_id=${userId}`, { signal: AbortSignal.timeout(timeoutMs) });
        const j = await res.json();
        const banned = j.ok === true ? 1 : 0;
        db.prepare('INSERT INTO cas_cache(user_id,banned,ts) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET banned=excluded.banned, ts=excluded.ts').run(userId, banned, now);
        return !!banned;
      } catch (e) {
        log?.warn('cas_failed', { reason: e?.name || 'error' });
        return false;
      }
    },
  };
}
