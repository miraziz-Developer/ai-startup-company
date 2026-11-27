// Detection pipeline. Depends only on the SpamClassifier interface (no vendor SDKs here).
import crypto from 'node:crypto';
import { runPrefilters, classifyScore } from './prefilter.js';
import { reserve, recordCall } from './cap.js';
import { buildInput, isSpamVerdict } from './classifier/prompt.js';
import { HOUR, DAY } from './db.js';

export function normalizedHash(text) {
  const n = String(text).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return crypto.createHash('sha1').update(n).digest('hex');
}

/** Record a hash (kept 1 h) and return how many times it was seen in this group (10 min) / distinct groups (1 h). */
export function trackDuplicate(db, chatId, text, now) {
  if (!text || text.length < 8) return { dupCount: 0, dupGroups: 0 };
  const h = normalizedHash(text);
  db.prepare('INSERT INTO hashes(chat_id,hash,ts) VALUES(?,?,?)').run(chatId, h, now);
  const dupCount = db.prepare('SELECT COUNT(*) c FROM hashes WHERE chat_id=? AND hash=? AND ts>?').get(chatId, h, now - 10 * 60_000).c;
  const dupGroups = db.prepare('SELECT COUNT(DISTINCT chat_id) c FROM hashes WHERE hash=? AND ts>?').get(h, now - HOUR).c;
  return { dupCount, dupGroups };
}

export function isNewMember(user, group, now) {
  return !!user && !user.unknown_tenure && user.first_seen != null && now - user.first_seen < group.new_window_h * HOUR;
}
export function isEstablished(user, now) {
  return !!user && user.clean_count >= 10 && user.first_seen != null && now - user.first_seen >= 7 * DAY;
}

/**
 * deps: { db, cfg, classifier, cas, log, now(), onWarn80(), onLlmOutcome() }
 * input: { group, msg:{text, entities, hasUrlButtons, isForwardExternal, userId, displayName, isAdmin, isSelf}, user (row|undefined) }
 * -> { outcome: 'skip'|'clean'|'spam', score, reasons[], source: 'skip'|'cas'|'prefilter'|'llm'|'fallback', noAi, llmCalled, isNew, suspicious }
 */
export async function decide(deps, { group, msg, user }) {
  const { db, cfg, classifier, cas, log } = deps;
  const now = deps.now();
  const base = { score: 0, reasons: [], noAi: false, llmCalled: false, isNew: false, suspicious: false };

  if (msg.isSelf || msg.isAdmin) return { ...base, outcome: 'skip', source: 'skip' };
  if (user?.trusted) return { ...base, outcome: 'skip', source: 'skip' };
  if (group.strictness !== 'strict' && isEstablished(user, now)) return { ...base, outcome: 'skip', source: 'skip' };

  const isNew = msg.isSenderChat ? true : isNewMember(user, group, now);
  base.isNew = isNew;

  if (msg.userId && await cas.isBanned(msg.userId, now)) {
    return { ...base, outcome: 'spam', score: 100, reasons: ['CAS listed'], source: 'cas', instant: true };
  }

  const dup = trackDuplicate(db, group.chat_id, msg.text, now);
  const pre = runPrefilters({
    ...msg, isNew, isFirstMessage: msg.isSenderChat || !user || user.first_seen == null || (user.clean_count === 0 && isNew),
    links: group.links, ...dup,
  });
  base.score = pre.score; base.reasons = pre.reasons;
  if (pre.instant) return { ...base, outcome: 'spam', source: 'prefilter', instant: true };

  const verdict = classifyScore(pre.score, group.strictness);
  if (verdict === 'clean') return { ...base, outcome: 'clean', source: 'prefilter' };
  if (verdict === 'spam') return { ...base, outcome: 'spam', source: 'prefilter' };
  base.suspicious = true;

  // Stage 2: LLM, only for suspicious messages
  const fallback = () => {
    const spam = pre.score >= 50 && isNew;
    return { ...base, outcome: spam ? 'spam' : 'clean', source: 'fallback', noAi: true, reasons: [...pre.reasons, 'decided without AI'] };
  };
  if (classifier.name === 'none' || !group.ai) return fallback();
  const r = reserve(db, cfg, { chatId: group.chat_id, plan: group.plan, now });
  if (r.warn80) deps.onWarn80?.();
  if (!r.ok) { deps.onLlmOutcome?.('capped'); return fallback(); }
  try {
    const res = await classifier.classify(buildInput({ text: msg.text, displayName: msg.displayName, isNew, reasons: pre.reasons, groupTitle: group.title }));
    recordCall(db, { now, chatId: group.chat_id, provider: classifier.name, tokensIn: res.tokensIn, tokensOut: res.tokensOut, latencyMs: res.latencyMs, verdict: res.verdict });
    const spam = isSpamVerdict(res, group.strictness);
    const tag = `LLM: ${res.verdict} ${res.confidence.toFixed(2)}${res.reason ? ` (${res.reason})` : ''}`;
    return { ...base, outcome: spam ? 'spam' : 'clean', source: 'llm', llmCalled: true, reasons: [...pre.reasons, tag] };
  } catch (e) {
    recordCall(db, { now, chatId: group.chat_id, provider: classifier.name, verdict: 'error' });
    log?.warn('llm_failed', { chat: group.chat_id, reason: e?.message || 'error' });
    deps.onLlmOutcome?.('error');
    const f = fallback();
    return { ...f, llmCalled: true };
  }
}
