// OpenAI-compatible chat-completions adapter. Only loaded when LLM_PROVIDER=openai.
// Needs a real key => wait for board LLM budget approval before configuring.
export function openaiAdapter({ llmApiKey, llmModel, llmBaseUrl }, fetchImpl = fetch) {
  if (!llmApiKey || !llmModel) throw new Error('LLM_API_KEY and LLM_MODEL are required for LLM_PROVIDER=openai');
  return {
    async complete({ system, user }, { signal } = {}) {
      const res = await fetchImpl(`${llmBaseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${llmApiKey}` },
        body: JSON.stringify({ model: llmModel, temperature: 0, max_tokens: 120, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      });
      if (!res.ok) throw new Error(`llm_http_${res.status}`);
      const j = await res.json();
      return { text: j.choices?.[0]?.message?.content ?? '', tokensIn: j.usage?.prompt_tokens || 0, tokensOut: j.usage?.completion_tokens || 0 };
    },
  };
}
