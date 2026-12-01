// YouTube's search autocomplete: what people actually type in the search box.
const ENDPOINT = 'https://suggestqueries.google.com/complete/search';
const EXPANSIONS = { pt: ['', ' como', ' para', ' do zero', ' com ia', ' vs'], en: ['', ' how to', ' vs', ' tutorial'] };

async function suggestionsFor(query, lang) {
  const params = new URLSearchParams({ client: 'firefox', ds: 'yt', q: query, hl: lang === 'en' ? 'en' : 'pt-BR', gl: lang === 'en' ? 'us' : 'br' });
  const response = await fetch(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`autocomplete HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  // The endpoint answers in latin1 for pt-BR; utf-8 decoding would break accents.
  const text = buffer.toString(/charset=utf-8/i.test(response.headers.get('content-type') ?? '') ? 'utf8' : 'latin1');
  const [, suggestions] = JSON.parse(text);
  return suggestions ?? [];
}

export async function collectSuggestions(queries, lang) {
  const result = {};
  const errors = [];
  for (const query of queries) {
    const found = new Set();
    for (const suffix of EXPANSIONS[lang] ?? EXPANSIONS.pt) {
      try {
        for (const suggestion of await suggestionsFor(`${query}${suffix}`, lang)) found.add(suggestion);
      } catch (error) {
        errors.push(`autocomplete "${query}${suffix}": ${error.message}`);
        break;
      }
    }
    result[query] = [...found].filter((suggestion) => suggestion !== query);
  }
  return { suggestions: result, errors };
}
