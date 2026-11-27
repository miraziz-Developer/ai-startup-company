// Minimal Telegram Bot API client (no dependencies). 429 -> wait retry_after, retry once.
export class TelegramError extends Error {
  constructor(method, code, description, retryAfter) {
    super(`${method}: ${code} ${description}`);
    this.code = code; this.description = description; this.retryAfter = retryAfter; this.method = method;
  }
}

export function createTelegram({ token, testEnv = false, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), baseUrl = 'https://api.telegram.org' }) {
  const root = `${baseUrl}/bot${token}${testEnv ? '/test' : ''}`;
  async function once(method, params) {
    const res = await fetchImpl(`${root}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params || {}),
    });
    const body = await res.json().catch(() => ({}));
    if (!body.ok) throw new TelegramError(method, body.error_code || res.status, body.description || 'error', body.parameters?.retry_after);
    return body.result;
  }
  async function call(method, params) {
    try { return await once(method, params); }
    catch (e) {
      if (e instanceof TelegramError && e.code === 429) {
        await sleep(((e.retryAfter ?? 1) + 0.1) * 1000);
        return once(method, params);
      }
      throw e;
    }
  }
  return { call };
}
