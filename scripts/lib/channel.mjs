import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ytDlpJson } from './yt-dlp.mjs';
import { median, toNumber } from './util.mjs';

const CACHE_FILE = join(homedir(), '.cache', 'ideias-youtube', 'channels.json');
const CACHE_DAYS = 5;
const BASELINE_SIZE = 30;

let cache = null;

async function loadCache() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(CACHE_FILE, 'utf8'));
  } catch {
    cache = {};
  }
  return cache;
}

export async function saveChannelCache() {
  if (!cache) return;
  await mkdir(join(homedir(), '.cache', 'ideias-youtube'), { recursive: true });
  await writeFile(CACHE_FILE, JSON.stringify(cache), 'utf8');
}

export function channelTabUrl(channel, tab) {
  const base = channel.startsWith('http') ? channel.replace(/\/(videos|shorts|featured|streams)\/?$/, '') : `https://www.youtube.com/channel/${channel}`;
  return `${base}/${tab}`;
}

/**
 * Latest uploads of a channel tab ("videos" or "shorts"), from cache when fresh.
 * Channel pages only show rounded view text ("19 mil"), and yt-dlp reads it right only in
 * English, so views always come from an English page. With originalTitles, a second
 * Portuguese read restores titles that YouTube would otherwise translate into English.
 */
export async function fetchChannelUploads(channel, { tab = 'videos', size = BASELINE_SIZE, originalTitles = false } = {}) {
  const store = await loadCache();
  const key = `${channel}|${tab}|${size}|${originalTitles ? 'pt' : 'en'}`;
  const cached = store[key];
  if (cached && (Date.now() - cached.fetchedAt) / 86_400_000 < CACHE_DAYS) return cached;

  const pageArgs = [channelTabUrl(channel, tab), '--flat-playlist', '--playlist-end', String(size)];
  const result = await ytDlpJson(pageArgs, [], { lang: 'en' });
  const titles = new Map();
  if (originalTitles) {
    const portuguese = await ytDlpJson(pageArgs, [], { lang: 'pt' });
    for (const entry of portuguese.entries ?? []) if (entry?.id) titles.set(entry.id, entry.title);
  }
  const uploads = (result.entries ?? [])
    .filter((entry) => entry?.id)
    .map((entry) => ({ id: entry.id, title: titles.get(entry.id) ?? entry.title ?? '', views: toNumber(entry.view_count), duration: toNumber(entry.duration) }));
  const entry = {
    fetchedAt: Date.now(),
    name: result.channel ?? result.uploader ?? result.title ?? '',
    channelId: result.channel_id ?? null,
    subscribers: toNumber(result.channel_follower_count) || null,
    uploads,
  };
  store[key] = entry;
  return entry;
}

/** Typical views of the channel: median of recent uploads, leaving the video being judged out. */
export function channelBaseline(uploads, excludeId) {
  const views = uploads.filter((upload) => upload.id !== excludeId && upload.views > 0).map((upload) => upload.views);
  if (views.length < 5) return null;
  return median(views);
}
