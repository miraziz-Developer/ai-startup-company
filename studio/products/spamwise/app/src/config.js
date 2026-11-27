// Configuration from environment variables only (see .env.example).
const bool = (v, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };

export function loadConfig(env = process.env) {
  return {
    botToken: env.BOT_TOKEN || '',
    llmProvider: (env.LLM_PROVIDER || 'none').toLowerCase(),
    llmModel: env.LLM_MODEL || '',
    llmName: env.LLM_NAME || 'openai',
    llmApiKey: env.LLM_API_KEY || '',
    llmBaseUrl: env.LLM_BASE_URL || 'https://api.openai.com/v1',
    llmDailyCap: Math.max(0, int(env.LLM_DAILY_CAP, 0)),
    llmTimeoutMs: int(env.LLM_TIMEOUT_MS, 5000),
    paymentsEnabled: bool(env.PAYMENTS_ENABLED, false),
    salesContact: (env.SALES_CONTACT || '').replace(/^@/, ''),
    proPriceUsdt: int(env.PRO_PRICE_USDT, 5),
    cryptoWallet: (env.PAYMENT_CRYPTO_WALLET || '').trim(),
    operatorIds: (env.OPERATOR_IDS || '').split(',').map((s) => parseInt(s.trim(), 10)).filter(Number.isFinite),
    dbPath: env.DB_PATH || 'data/spamwise.db',
    tgBase: env.TELEGRAM_API_BASE || 'https://api.telegram.org',
    testEnv: bool(env.TELEGRAM_TEST_ENV, false),
    freeGroupLlmCap: 30,
    proGroupLlmCap: 500,
  };
}
