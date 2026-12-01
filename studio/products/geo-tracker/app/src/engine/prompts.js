/** Deterministic buyer-style prompts (about 5) from the category. */
export function buildPrompts(category, competitors = []) {
  const c = String(category).trim().replace(/\s+/g, " ");
  const list = [
    `What are the best ${c}?`,
    `Which ${c} would you recommend for a small business, and why?`,
    `I need ${c}. What are the top options right now and how do they compare?`,
    competitors[0] ? `What are the best alternatives to ${competitors[0]}?` : `What are the best alternatives to the most popular ${c}?`,
    `Which ${c} do experts and reviewers rate the highest?`,
  ];
  return list;
}

/** Up to `max` suggested prompts for a category (no LLM call). */
export function suggestPrompts(category, competitors = [], max = 25) {
  const c = String(category).trim();
  const base = buildPrompts(c, competitors);
  const more = [
    `What is the best ${c} for startups?`, `What is the best ${c} for enterprise teams?`, `Top 10 ${c} in 2026`,
    `Which ${c} is the cheapest but still good?`, `Which ${c} has the best customer support?`,
    `Compare the leading ${c}.`, `What ${c} do professionals use?`, `Is there a free ${c} worth using?`,
    `Which ${c} is easiest to set up?`, `What should I look for when choosing ${c}?`,
    ...competitors.flatMap((x) => [`${x} vs alternatives: which ${c} is better?`, `Why do people switch from ${x}?`]),
  ];
  return [...new Set([...base, ...more])].slice(0, max);
}
