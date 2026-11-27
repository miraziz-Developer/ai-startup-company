// Stage 1 prefilters (SPEC §3.3). Pure, synchronous, no network.
export const PATTERNS = [
  /earn\s*\$?\s*\d*\s*(per|a|\/)\s*day/i, /dm me for/i, /\bairdrop/i, /\binvestment/i, /\b18\s*\+/, /crypto\s*signals?/i,
  /passive income/i, /guaranteed (profit|returns?)/i, /double your (money|bitcoin|btc)/i, /\bwhatsapp\b.*\+?\d{6,}/i,
  /заработ(ок|ай|ать|ка)\s.*(в день|в сутки|\$)/i, /пиши(те)? в (лс|личку)/i, /\bинвестиц/i, /\bэирдроп|\bаирдроп|\bайрдроп/i,
  /крипто[\s-]*сигнал/i, /пассивн(ый|ого) доход/i, /без вложений/i, /срочно нужны (люди|сотрудники)/i, /удал[её]нная работа.*\$/i,
  /earn money|make money (online|fast|from home)|work from home.*\$/i, /check (out )?my (profile|bio)|see my (profile|bio)|ask me how|write me in private/i,
  /no experience (needed|required)/i, /(зарабатывать|заработать) (онлайн|в интернете|деньги)|лёгк(ие|ий) деньги|легк(ие|ий) деньги|способ подработки/i, /(напишите|пишите|пиши) мне|кому интересно/i,
  /приват(ные|ный) (канал|группа)/i, /18\s*\+\s*(видео|фото|контент)/i,
];
const ZERO_WIDTH = /[​-‏⁠⁢-⁤﻿]/;
const URL_RE = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|me|xyz|ru|top|club|site|online|link|info|cc|co|app|bot|vip|win|bet)\b/i;
const INVITE_RE = /t\.me\/(\+|joinchat)/i;
const MENTION_RE = /(^|\s)@[a-z][a-z0-9_]{4,}/i;
const PHONE_RE = /(\+\d[\d\s\-().]{8,}\d)|(\b\d{3}[\s-]?\d{3}[\s-]?\d{4}\b)/;
const LATIN = /\p{Script=Latin}/u;
const CYR = /\p{Script=Cyrillic}/u;
export const RECENT_ID_THRESHOLD = 7_500_000_000; // est.: IDs above this are very recent accounts; weak signal only

export function hasMixedScriptWord(text) {
  for (const w of text.match(/[\p{L}\p{M}]+/gu) || []) {
    if (w.length < 2) continue;
    let lat = 0, cyr = 0;
    for (const ch of w) { if (LATIN.test(ch)) lat++; else if (CYR.test(ch)) cyr++; }
    if (lat && cyr) return true;
  }
  return false;
}
export function hasZeroWidth(text) { return ZERO_WIDTH.test(text); }

export function emojiStats(text) {
  const em = (text.match(/\p{Extended_Pictographic}/gu) || []).length;
  const chars = [...text.replace(/\s/g, '')].length;
  return { count: em, ratio: chars ? em / chars : 0 };
}
const CONFUSABLES = { 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'к': 'k', 'м': 'm', 'н': 'h', 'т': 't', 'в': 'b', 'і': 'i', 'ѕ': 's', 'ј': 'j', 'ԁ': 'd', 'ɡ': 'g', 'ο': 'o', 'α': 'a', 'ε': 'e', 'ρ': 'p', 'ν': 'v' };
const ZW_G = /[\u200B-\u200F\u2060-\u2064\uFEFF\u00AD]/g;
/** Strip zero-width chars + NFKC (keeps Cyrillic so Russian patterns still work). */
export function normalizeText(text) { return String(text).replace(ZW_G, '').normalize('NFKC'); }
/** For Latin phrase patterns: additionally map Cyrillic/Greek lookalikes inside words that already contain Latin letters. */
export function foldLookalikes(text) {
  return normalizeText(text).replace(/[\p{L}\p{M}]+/gu, (w) => (LATIN.test(w) && /[^\x00-\x7f]/.test(w) ? [...w].map((c) => CONFUSABLES[c] ?? c).join('') : w));
}
/** Undo common link obfuscation so URL detection works. */
export function deobfuscateLinks(text) {
  let s = normalizeText(text);
  s = s.replace(/h(?:xx|tt)p(s?)\s*:\s*\/\s*\/\s*/gi, (m, x) => `http${x}://`).replace(/\bh\s?t\s?t\s?p\s?(s?)\s?:\s?\/\s?\/\s?/gi, (m, x) => `http${x}://`);
  s = s.replace(/\s*[\[({]\s*\.\s*[\])}]\s*/g, '.').replace(/\s*[\[({]\s*dot\s*[\])}]\s*/gi, '.').replace(/(\w)\s+dot\s+(\w)/gi, '$1.$2');
  s = s.replace(/([a-z0-9-])\s+\.\s*([a-z]{2,})\b/gi, '$1.$2').replace(/([a-z0-9-])\.\s+([a-z]{2,})\b(?=\s*(\/|$|\s))/gi, '$1.$2');
  s = s.replace(/\btg:\/\/\S+/gi, 'https://t.me/x');
  return s;
}
export function hasLink(text, entities = []) {
  if (entities.some((e) => e.type === 'url' || e.type === 'text_link')) return true;
  const d = deobfuscateLinks(text);
  return URL_RE.test(d) || INVITE_RE.test(d);
}
export function hasInvite(text) { return INVITE_RE.test(deobfuscateLinks(text)); }
export function hasMention(text, entities = []) { return entities.some((e) => e.type === 'mention') || MENTION_RE.test(text); }
export function hasPhone(text) { return PHONE_RE.test(text); }

function domainOf(u) { try { return new URL(/^https?:/i.test(u) ? u : `http://${u}`).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } }
function deceptiveLink(text, entities = []) {
  for (const e of entities) {
    if (e.type !== 'text_link' || !e.url) continue;
    const visible = text.slice(e.offset, e.offset + e.length).trim();
    if (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(visible) && domainOf(visible) !== domainOf(e.url)) return true;
    if (!/^[\w.-]+\.[a-z]{2,}/i.test(visible)) return true; // generic anchor text hiding a URL
  }
  return false;
}

export function thresholds(strictness = 'normal') {
  const d = strictness === 'relaxed' ? 10 : strictness === 'strict' ? -10 : 0;
  return { suspicious: 30 + d, spam: 70 + d };
}
export function classifyScore(score, strictness) {
  const t = thresholds(strictness);
  return score >= t.spam ? 'spam' : score >= t.suspicious ? 'suspicious' : 'clean';
}

/**
 * msg: { text, entities, hasUrlButtons, isForwardExternal, userId, isNew, isFirstMessage, dupCount, dupGroups, links }
 * Returns { score, reasons[], instant }
 */
export function runPrefilters(msg) {
  const text = msg.text || '';
  const reasons = [];
  let score = 0;
  let instant = false;
  const add = (pts, reason) => { score += pts; reasons.push(reason); };

  const linkish = hasLink(text, msg.entities) || hasInvite(text) || hasMention(text, msg.entities) || hasPhone(text);
  if (msg.isNew && linkish && msg.links !== 'allow') {
    if (msg.links === 'spam') { instant = true; reasons.push('new member + link (group rule: always spam)'); score = 100; }
    else add(35, 'new member + link/mention/phone');
  }
  if (msg.isNew && msg.isForwardExternal) add(25, 'forward from outside the group by a new member');
  if (hasMixedScriptWord(text) || hasZeroWidth(text)) add(30, 'lookalike / mixed-script / zero-width characters');
  const em = emojiStats(text);
  if (em.count >= 8 || (em.count >= 3 && em.ratio > 0.3)) add(15, 'emoji flood');
  const ptext = foldLookalikes(text);
  const phrases = PATTERNS.filter((p) => p.test(ptext)).length;
  if (phrases) add(Math.min(50, 25 * phrases), phrases > 1 ? `known spam phrases (${phrases})` : 'known spam phrase'); // each distinct phrase +25, capped at 50
  if (msg.hasUrlButtons || deceptiveLink(text, msg.entities)) add(30, 'URL buttons or deceptive link text');
  if (msg.isFirstMessage) add(10, 'first message in group');
  if (msg.userId && msg.userId > RECENT_ID_THRESHOLD) add(10, 'recent account ID (weak)');
  if (msg.dupCount >= 3 || msg.dupGroups >= 3) add(40, 'same text repeated');
  return { score: Math.min(100, score), reasons, instant };
}
