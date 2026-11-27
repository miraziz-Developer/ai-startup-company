// SpamClassifier interface: { name, classify(input) -> {verdict, confidence, reason, tokensIn, tokensOut, latencyMs} }
// An adapter only implements complete({system,user}, {signal}) -> {text, tokensIn, tokensOut}. Shared code does prompt/parse/timeout.
import { buildPrompt, parseResult } from './prompt.js';

export class Unavailable extends Error { constructor(m = 'llm_unavailable') { super(m); this.name = 'Unavailable'; } }

export function makeClassifier(name, adapter, { timeoutMs = 5000 } = {}) {
  return {
    name,
    async classify(input) {
      const t0 = Date.now();
      const ac = new AbortController();
      let timer;
      const timeout = new Promise((_, rej) => { timer = setTimeout(() => { ac.abort(); rej(new Error('timeout')); }, timeoutMs); });
      try {
        const out = await Promise.race([adapter.complete(buildPrompt(input), { signal: ac.signal }), timeout]);
        const res = parseResult(out.text);
        return { ...res, tokensIn: out.tokensIn || 0, tokensOut: out.tokensOut || 0, latencyMs: Date.now() - t0 };
      } finally { clearTimeout(timer); }
    },
  };
}

export const noneClassifier = { name: 'none', async classify() { throw new Unavailable(); } };

// Scripted provider for tests. script(items): each item is an object {verdict,confidence,reason} | 'invalid_json' | 'timeout' | 'error' | raw string.
export function createFake(timeoutMs = 50) {
  const queue = [];
  let calls = 0;
  const adapter = {
    async complete(_p, { signal } = {}) {
      calls++;
      const item = queue.length ? queue.shift() : { verdict: 'not_spam', confidence: 0.5, reason: 'default' };
      if (item === 'timeout') return new Promise((_, rej) => signal?.addEventListener('abort', () => rej(new Error('aborted'))));
      if (item === 'error') throw new Error('provider_error');
      if (item === 'invalid_json') return { text: 'sorry, I cannot do that', tokensIn: 10, tokensOut: 5 };
      if (typeof item === 'string') return { text: item, tokensIn: 10, tokensOut: 5 };
      return { text: JSON.stringify(item), tokensIn: 100, tokensOut: 20 };
    },
  };
  const c = makeClassifier('fake', adapter, { timeoutMs });
  c.script = (...items) => queue.push(...items);
  Object.defineProperty(c, 'calls', { get: () => calls });
  return c;
}

export async function createClassifier(cfg) {
  switch (cfg.llmProvider) {
    case 'none': return noneClassifier;
    case 'fake': return createFake(cfg.llmTimeoutMs);
    case 'openai': {
      const { openaiAdapter } = await import('./openai.js');
      return makeClassifier(cfg.llmName || 'openai', openaiAdapter(cfg), { timeoutMs: cfg.llmTimeoutMs });
    }
    default: throw new Error(`Unknown LLM_PROVIDER: ${cfg.llmProvider}`);
  }
}
