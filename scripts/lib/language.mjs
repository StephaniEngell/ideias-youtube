// Lightweight language check. Search APIs return lots of Spanish and English
// content for Portuguese queries, so we score words that are distinctive of
// each language and keep only text that reads as Portuguese.

const PORTUGUESE_WORDS = new Set([
  'não', 'nao', 'você', 'voce', 'vc', 'vcs', 'pra', 'pro', 'meu', 'minha', 'também', 'tambem', 'muito', 'muita',
  'isso', 'esse', 'essa', 'tá', 'tô', 'né', 'neh', 'então', 'entao', 'mas', 'mais', 'aqui', 'agora',
  'eu', 'ele', 'ela', 'nós', 'gente', 'tudo', 'nada', 'fazer', 'tem', 'são', 'sao', 'está', 'esta', 'uma', 'um',
  'do', 'da', 'dos', 'das', 'na', 'nas', 'ao', 'com', 'em', 'é', 'os', 'uns', 'umas', 'eles', 'elas', 'aí', 'ai',
  'seu', 'sua', 'seus', 'suas', 'pelo', 'pela', 'obrigada', 'obrigado', 'quero', 'queria', 'cadê', 'cade', 'kkk', 'kkkk', 'kkkkk', 'demais', 'legal', 'caro',
]);

const SPANISH_WORDS = new Set([
  'el', 'los', 'las', 'del', 'y', 'es', 'muy', 'pero', 'qué', 'cómo', 'también', 'hay',
  'tus', 'su', 'sus', 'yo', 'con', 'una', 'un', 'en', 'si', 'tú', 'mi', 'al', 'crear', 'lo', 'le', 'les', 'ya', 'puedes', 'puede', 'hacer',
  'así', 'esto', 'ahora', 'cuando', 'donde', 'gracias', 'jaja', 'jajaja', 'negocio', 'sí', 'mismo', 'ustedes', 'eso',
]);

const ENGLISH_WORDS = new Set([
  'the', 'and', 'is', 'are', 'you', 'your', 'this', 'that', 'with', 'for', 'of', 'to', 'it', 'my', 'how', 'what',
  'can', 'will', 'just', 'have', 'has', 'not', 'but', 'they', 'we', 'i', 'so', 'be', 'on', 'in', 'an', 'a',
]);

// Accents and digraphs that Spanish does not use (ç, ã, õ, â, ê, ô, lh, nh) and vice versa (ñ, ¿, ¡).
const PORTUGUESE_PATTERNS = [/ç/, /ã/, /õ/, /[âêô]/, /lh/, /nh/];
const SPANISH_PATTERNS = [/ñ/, /¿/, /¡/, /ción\b/, /ciones\b/];

function words(text) {
  return String(text)
    .toLowerCase()
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .match(/[\p{L}]+/gu) ?? [];
}

function countMatches(tokens, vocabulary) {
  return tokens.reduce((total, token) => total + (vocabulary.has(token) ? 1 : 0), 0);
}

function countPatterns(text, patterns) {
  return patterns.reduce((total, pattern) => total + (pattern.test(text) ? 2 : 0), 0);
}

/** Returns 'pt', 'es', 'en' or 'unknown'. */
export function detectLanguage(text) {
  const lower = String(text ?? '').toLowerCase();
  const tokens = words(lower);
  if (tokens.length < 2) return 'unknown';

  const scores = {
    pt: countMatches(tokens, PORTUGUESE_WORDS) + countPatterns(lower, PORTUGUESE_PATTERNS),
    es: countMatches(tokens, SPANISH_WORDS) + countPatterns(lower, SPANISH_PATTERNS),
    en: countMatches(tokens, ENGLISH_WORDS),
  };

  const [best, bestScore] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const runnerUp = Object.values(scores).sort((a, b) => b - a)[1];
  if (bestScore < 2 || bestScore === runnerUp) return 'unknown';
  return best;
}

/** Keeps Portuguese text and short text we cannot classify (emojis, one-word replies). */
export function isLikelyPortuguese(text) {
  const language = detectLanguage(text);
  return language === 'pt' || language === 'unknown';
}

/** Stricter check for whole posts, where unknown usually means hashtags or another language. */
export function isPortuguese(text) {
  return detectLanguage(text) === 'pt';
}

/** Drops comments that are clearly in another language. */
export function keepPortugueseComments(comments) {
  return comments.filter((comment) => isLikelyPortuguese(comment.text));
}

/**
 * Decides whether a post belongs in a Brazilian sample: a Portuguese caption is
 * enough; a caption we cannot classify (only hashtags) needs mostly Portuguese comments.
 */
export function isPortuguesePost(post, rawComments = post.comments ?? []) {
  const captionLanguage = detectLanguage(`${post.title ?? ''} ${post.text ?? ''}`);
  if (captionLanguage === 'pt') return true;
  if (captionLanguage !== 'unknown') return false;
  const classified = rawComments.map((comment) => detectLanguage(comment.text)).filter((lang) => lang !== 'unknown');
  if (classified.length === 0) return false;
  return classified.filter((lang) => lang === 'pt').length / classified.length >= 0.5;
}

/** Before comments are fetched: drop captions that are clearly in another language. */
export function mayBePortuguesePost(post) {
  const captionLanguage = detectLanguage(`${post.title ?? ''} ${post.text ?? ''}`);
  return captionLanguage === 'pt' || captionLanguage === 'unknown';
}
