import { extractUrls } from "./detect.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function postJson(url, headers, body, tries = 3, fetchImpl = fetch) {
  // url may contain {model} placeholders handled by callers via geminiCall below

  let last;
  for (let i = 0; i < tries; i++) {
    const r = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    if (r.ok) return r.json();
    last = `${r.status}`;
    if (r.status === 429 || r.status >= 500) { await sleep(700 * (i + 1)); continue; }
    break;
  }
  throw new Error(`provider_error_${last}`);
}

const models = (env) => String(env.GEMINI_MODEL || "gemini-3.1-flash-lite,gemini-3.5-flash-lite").split(",").map((m) => m.trim()).filter(Boolean);
async function geminiCall(env, body, fetchImpl) {
  let err;
  for (const m of models(env)) {
    try { return await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { "x-goog-api-key": env.GEMINI_API_KEY }, body, 2, fetchImpl); }
    catch (e) { err = e; }
  }
  throw err;
}

export const gemini = {
  id: "gemini", label: "Gemini",
  enabled: (env) => env.GEMINI_ENABLED === "1" && !!env.GEMINI_API_KEY,
  async ask(prompt, env, fetchImpl) {
    const body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 1200 } };
    if (env.GEMINI_GROUNDING === "1") body.tools = [{ google_search: {} }]; // needs paid tier; off on free
    const d = await geminiCall(env, body, fetchImpl);
    const cand = d.candidates?.[0];
    const text = (cand?.content?.parts || []).map((p) => p.text || "").join("");
    const chunks = cand?.groundingMetadata?.groundingChunks || [];
    const citations = [...new Set([...chunks.map((c) => c.web?.uri).filter(Boolean), ...extractUrls(text)])];
    return { text, citations };
  },
  /** Cheap second pass: product/brand names recommended in each answer. */
  async extractBrands(answers, env, fetchImpl) {
    const prompt = `For each numbered answer below, list the product/brand/company names it recommends (max 8 each, names only). Reply with JSON only: {"results":[["Name",...],...]} in the same order.\n\n` +
      answers.map((a, i) => `[${i + 1}] ${a.slice(0, 1500)}`).join("\n\n");
    const d = await geminiCall(env,
      { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: "application/json", maxOutputTokens: 1500 } }, fetchImpl);
    const t = (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
    try { const r = JSON.parse(t).results; return answers.map((_, i) => (Array.isArray(r?.[i]) ? r[i].map(String).slice(0, 8) : [])); } catch { return answers.map(() => []); }
  },
};

function openaiLike(id, label, flag, keyName, url, model) {
  return {
    id, label,
    enabled: (env) => env[flag] === "1" && !!env[keyName],
    async ask(prompt, env, fetchImpl) {
      const d = await postJson(url, { authorization: `Bearer ${env[keyName]}` }, { model: env[id.toUpperCase() + "_MODEL"] || model, messages: [{ role: "user", content: prompt }] }, 2, fetchImpl);
      const text = d.choices?.[0]?.message?.content || "";
      const citations = [...new Set([...(d.citations || []), ...extractUrls(text)])];
      return { text, citations };
    },
  };
}
// Present but OFF until the board approves an API budget (set *_ENABLED=1 and the key secret).
export const openai = openaiLike("openai", "ChatGPT (OpenAI)", "OPENAI_ENABLED", "OPENAI_API_KEY", "https://api.openai.com/v1/chat/completions", "gpt-4o-mini");
export const perplexity = openaiLike("perplexity", "Perplexity", "PERPLEXITY_ENABLED", "PERPLEXITY_API_KEY", "https://api.perplexity.ai/chat/completions", "sonar");

export const ALL = [gemini, openai, perplexity];
export const enabledEngines = (env) => ALL.filter((p) => p.enabled(env));
