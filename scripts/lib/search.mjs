import { ytDlpJson } from './yt-dlp.mjs';
import { toNumber } from './util.mjs';

// YouTube's "sp" search filter, encoded as YouTube does. Sort by view count, videos only, per period.
const MOST_VIEWED_FILTER = {
  week: 'CAMSBAgDEAE=',
  month: 'CAMSBAgEEAE=',
  year: 'CAMSBAgFEAE=',
  all: 'CAMSAhAB',
};
// Relevance (YouTube's default ranking) in the same period: catches recent videos still growing.
const RELEVANT_FILTER = {
  week: 'EgQIAxAB',
  month: 'EgQIBBAB',
  year: 'EgQIBRAB',
  all: 'EgIQAQ==',
};

export const PERIODS = Object.keys(MOST_VIEWED_FILTER);

function searchUrl(query, filter) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=${encodeURIComponent(filter)}`;
}

function toCandidate(entry, query, ranking) {
  const isShort = String(entry.url ?? '').includes('/shorts/');
  return {
    id: entry.id,
    url: `https://www.youtube.com/watch?v=${entry.id}`,
    title: entry.title ?? '',
    snippet: entry.description ?? '',
    channel: entry.channel ?? entry.uploader ?? '',
    channelId: entry.channel_id ?? null,
    views: toNumber(entry.view_count),
    duration: toNumber(entry.duration),
    isShort,
    foundBy: [{ query, ranking }],
  };
}

/** Two searches per query: the most viewed in the period and the most relevant in the period. */
export async function searchQuery(query, { period, limit }) {
  const rankings = { mais_vistos: MOST_VIEWED_FILTER[period], relevantes: RELEVANT_FILTER[period] };
  const candidates = [];
  for (const [ranking, filter] of Object.entries(rankings)) {
    const result = await ytDlpJson([searchUrl(query, filter), '--flat-playlist', '--playlist-end', String(limit)]);
    for (const entry of result.entries ?? []) {
      if (entry?.id && entry._type !== 'playlist') candidates.push(toCandidate(entry, query, ranking));
    }
  }
  return candidates;
}

/** Merges duplicates found by several queries, keeping every place a video was found. */
export function mergeCandidates(candidates) {
  const byId = new Map();
  for (const candidate of candidates) {
    const existing = byId.get(candidate.id);
    if (!existing) byId.set(candidate.id, { ...candidate, foundBy: [...candidate.foundBy] });
    else existing.foundBy.push(...candidate.foundBy);
  }
  return [...byId.values()];
}
