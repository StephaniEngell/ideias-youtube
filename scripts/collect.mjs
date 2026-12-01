#!/usr/bin/env node
// Collects the YouTube videos that performed best in a niche and writes data.json for the report.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { detectLanguage } from './lib/language.mjs';
import { PERIODS, mergeCandidates, searchQuery } from './lib/search.mjs';
import { fetchVideo } from './lib/video.mjs';
import { channelBaseline, fetchChannelUploads, saveChannelCache } from './lib/channel.mjs';
import { collectSuggestions } from './lib/suggest.mjs';
import { computeMetrics, isInPeriod, scoreVideos } from './lib/metrics.mjs';
import { loadHistory, markNew, saveHistory } from './lib/history.mjs';
import { getYtDlpVersion, isYtDlpOutdated, setInterfaceLanguage } from './lib/yt-dlp.mjs';
import { dedupeBy, log, mapWithConcurrency, median, slugify, truncate } from './lib/util.mjs';

const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_ROOT = join(homedir(), 'pesquisas-youtube');
const HISTORY_FILE = join(OUTPUT_ROOT, 'historico.json');
const LONG_VIDEO_MIN_SECONDS = 181;

const { values: args } = parseArgs({
  options: {
    check: { type: 'boolean', default: false },
    queries: { type: 'string' },
    lang: { type: 'string', default: 'pt' },
    period: { type: 'string', default: 'year' },
    format: { type: 'string', default: 'long' },
    'per-search': { type: 'string', default: '20' },
    'max-videos': { type: 'string', default: '120' },
    'min-views': { type: 'string', default: '1000' },
    'comment-videos': { type: 'string', default: '12' },
    thumbs: { type: 'string', default: '12' },
    comments: { type: 'string', default: '40' },
    channel: { type: 'string', multiple: true, default: [] },
    name: { type: 'string' },
    'no-suggest': { type: 'boolean', default: false },
    'no-own': { type: 'boolean', default: false },
    'no-history': { type: 'boolean', default: false },
    'no-niche-filter': { type: 'boolean', default: false },
  },
});

async function loadConfig() {
  return JSON.parse(await readFile(join(SKILL_DIR, 'config.json'), 'utf8'));
}

async function check() {
  const version = await getYtDlpVersion();
  console.log(`yt-dlp: ${version ?? 'NÃO instalado — instale com: winget install yt-dlp'}`);
  if (version && isYtDlpOutdated(version)) console.log('  aviso: versão com mais de 60 dias. Rode: python -m pip install -U yt-dlp');
  const { suggestions, errors } = await collectSuggestions(['claude code'], 'pt');
  console.log(`autocomplete do YouTube: ${errors.length ? `falhou (${errors[0]})` : `ok (${suggestions['claude code'].length} sugestões)`}`);
  const config = await loadConfig();
  console.log(`canal próprio: ${config.ownChannel?.name ?? 'não configurado'}`);
  console.log(`termos padrão: ${config.seedQueries.pt.length} em pt, ${config.seedQueries.en.length} em en`);
  console.log(`canais acompanhados: ${config.watchChannels.length}`);
  process.exit(version ? 0 : 1);
}

// Titles in CJK, Cyrillic, Arabic, Devanagari, Thai or Hangul scripts are never pt/en.
const NON_LATIN_SCRIPT = /[Ѐ-ӿ؀-ۿऀ-ॿ฀-๿぀-ヿ一-鿿가-힯]/;

function matchesLanguage(text, lang) {
  if (lang === 'any') return true;
  if (NON_LATIN_SCRIPT.test(text)) return false;
  const detected = detectLanguage(text);
  return detected === lang || detected === 'unknown';
}

function matchesFormat(isShort, format) {
  if (format === 'all') return true;
  return format === 'shorts' ? isShort : !isShort;
}

function isShortByDuration(duration) {
  return duration > 0 && duration < LONG_VIDEO_MIN_SECONDS;
}

/** A video in the channel's own language, once full metadata is known. */
function confirmLanguage(video, lang) {
  if (lang === 'any') return true;
  if (NON_LATIN_SCRIPT.test(video.title)) return false;
  if (video.language) return video.language.toLowerCase().startsWith(lang);
  return detectLanguage(`${video.title} ${video.description}`) === lang;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Matches the keyword as a whole word: "dev" matches "vida de dev", not "devia". */
function wholeWord(keyword) {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(keyword)}(?![\\p{L}\\p{N}])`, 'iu');
}

/**
 * Keeps the sample inside the niche: search terms like "react" or "IA" also bring
 * reaction videos and AI entertainment. Blocks entertainment categories and requires
 * at least one dev keyword (as a whole word) in the title, tags or start of the description.
 */
function createNicheFilter(filter) {
  if (!filter) return () => null;
  const blocked = new Set(filter.blockedCategories ?? []);
  const keywords = (filter.keywords ?? []).map(wholeWord);
  return (video) => {
    if (video.category && blocked.has(video.category)) return `categoria ${video.category}`;
    const text = `${video.title} ${video.tags.join(' ')} ${video.description.slice(0, 400)}`;
    if (keywords.length && !keywords.some((keyword) => keyword.test(text))) return 'fora do nicho (sem palavra-chave dev)';
    return null;
  };
}

async function collectWatchedChannels(channels, format, errors) {
  const tab = format === 'shorts' ? 'shorts' : 'videos';
  const picks = [];
  for (const channel of channels) {
    try {
      const data = await fetchChannelUploads(channel, { tab, originalTitles: true });
      const typical = channelBaseline(data.uploads);
      const standouts = data.uploads
        .filter((upload) => typical && upload.views >= typical * 2)
        .sort((a, b) => b.views - a.views)
        .slice(0, 5);
      for (const upload of standouts) {
        picks.push({ id: upload.id, url: `https://www.youtube.com/watch?v=${upload.id}`, title: upload.title, views: upload.views, isShort: tab === 'shorts', foundBy: [{ query: data.name, ranking: 'canal_acompanhado' }] });
      }
    } catch (error) {
      errors.push(`canal acompanhado ${channel}: ${truncate(error.message, 200)}`);
    }
  }
  return picks;
}

async function collectOwnChannel(ownChannel, errors) {
  if (!ownChannel?.url) return null;
  try {
    const videos = await fetchChannelUploads(ownChannel.url, { tab: 'videos', size: 150, originalTitles: true });
    let shorts = { uploads: [] };
    try {
      shorts = await fetchChannelUploads(ownChannel.url, { tab: 'shorts', size: 60, originalTitles: true });
    } catch {
      // Some channels have no Shorts tab.
    }
    const typical = median(videos.uploads.slice(0, 30).map((upload) => upload.views));
    return {
      name: videos.name || ownChannel.name,
      url: ownChannel.url,
      subscribers: videos.subscribers,
      medianViewsLast30: typical,
      videos: videos.uploads.map((upload) => ({ title: upload.title, views: upload.views, outlier: typical ? Math.round((upload.views / typical) * 10) / 10 : null, url: `https://www.youtube.com/watch?v=${upload.id}` })),
      shorts: shorts.uploads.map((upload) => ({ title: upload.title, views: upload.views })),
    };
  } catch (error) {
    errors.push(`canal próprio: ${truncate(error.message, 200)}`);
    return null;
  }
}

function recurringChannels(videos) {
  const byChannel = new Map();
  for (const video of videos) {
    const entry = byChannel.get(video.channelId) ?? { channel: video.channel, url: video.channelUrl, subscribers: video.subscribers, videos: 0, bestScore: 0, bestOutlier: 0 };
    entry.videos += 1;
    entry.bestScore = Math.max(entry.bestScore, video.score);
    entry.bestOutlier = Math.max(entry.bestOutlier, video.metrics.outlier ?? 0);
    byChannel.set(video.channelId, entry);
  }
  return [...byChannel.values()].filter((entry) => entry.videos >= 2).sort((a, b) => b.videos - a.videos || b.bestScore - a.bestScore);
}

function audienceVoice(videos) {
  const comments = [];
  for (const video of videos) {
    for (const comment of video.topComments ?? []) {
      if (comment.kind !== 'outro') comments.push({ ...comment, video: video.title, url: video.url });
    }
  }
  const sorted = comments.sort((a, b) => b.likes - a.likes);
  return {
    pedidos: sorted.filter((comment) => comment.kind === 'pedido').slice(0, 60),
    duvidas: sorted.filter((comment) => comment.kind === 'duvida').slice(0, 60),
  };
}

function printSummary(data, file) {
  log('');
  log(`Pesquisa salva em: ${file}`);
  log(`Vídeos analisados: ${data.videos.length} (de ${data.stats.candidates} encontrados) · canais: ${data.stats.channels}`);
  log('');
  log('Top 15 por pontuação (score · outlier · views · views/dia · título):');
  for (const video of data.videos.slice(0, 15)) {
    const outlier = video.metrics.outlier != null ? `${video.metrics.outlier}x` : '—';
    log(`  ${String(video.score).padStart(3)} · ${outlier.padStart(6)} · ${String(video.views).padStart(9)} · ${String(video.metrics.viewsPerDay ?? '—').padStart(7)} · ${truncate(video.title, 70)}${video.isNew ? ' [novo]' : ''}`);
  }
  if (data.errors.length) log(`\n${data.errors.length} erro(s) não fatais — veja "errors" no data.json.`);
  console.log(file);
}

/** Saves the top thumbnails so the report can look at the packaging, not only the topic. */
async function downloadThumbnails(videos, folder, errors) {
  if (videos.length === 0) return;
  await mkdir(folder, { recursive: true });
  await mapWithConcurrency(videos, 4, async (video, index) => {
    const response = await fetch(video.thumbnail, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const file = join(folder, `${String(index + 1).padStart(2, '0')}-${video.id}.jpg`);
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
    video.thumbnailFile = file;
  }).then(({ errors: failures }) => errors.push(...failures.map((failure) => `thumbnail ${failure.item.id}: ${failure.message}`)));
}

async function main() {
  if (args.check) return check();

  const config = await loadConfig();
  const lang = args.lang;
  const period = args.period;
  const format = args.format;
  if (!PERIODS.includes(period)) throw new Error(`--period deve ser um de: ${PERIODS.join(', ')}`);
  if (!['long', 'shorts', 'all'].includes(format)) throw new Error('--format deve ser long, shorts ou all');

  const queries = args.queries
    ? args.queries.split(';').map((query) => query.trim()).filter(Boolean)
    : config.seedQueries[lang] ?? config.seedQueries.pt;
  const perSearch = Number(args['per-search']);
  const maxVideos = Number(args['max-videos']);
  const minViews = Number(args['min-views']);
  const errors = [];
  setInterfaceLanguage(lang);

  log(`Termos (${queries.length}): ${queries.join(' · ')}`);
  log(`Idioma: ${lang} · período: ${period} · formato: ${format}`);

  let suggestions = {};
  if (!args['no-suggest']) {
    log('Lendo o autocomplete do YouTube…');
    const result = await collectSuggestions(queries, lang === 'en' ? 'en' : 'pt');
    suggestions = result.suggestions;
    errors.push(...result.errors);
  }

  log('Buscando vídeos…');
  const searched = await mapWithConcurrency(queries, 3, (query) => searchQuery(query, { period, limit: perSearch }));
  errors.push(...searched.errors.map((error) => `busca "${error.item}": ${error.message}`));
  const watched = await collectWatchedChannels([...config.watchChannels, ...args.channel], format, errors);

  const allCandidates = mergeCandidates([...searched.results.filter(Boolean).flat(), ...watched]);
  const candidates = allCandidates
    .map((candidate) => ({ ...candidate, isShort: candidate.isShort || isShortByDuration(candidate.duration) }))
    .filter((candidate) => matchesFormat(candidate.isShort, format))
    .filter((candidate) => candidate.views >= minViews)
    .filter((candidate) => matchesLanguage(`${candidate.title} ${candidate.snippet ?? ''}`, lang))
    .sort((a, b) => b.foundBy.length - a.foundBy.length || b.views - a.views)
    .slice(0, maxVideos);
  log(`${allCandidates.length} vídeos encontrados, ${candidates.length} passam nos filtros. Lendo detalhes…`);

  const detailed = await mapWithConcurrency(candidates, 6, async (candidate) => {
    const video = await fetchVideo(candidate.url);
    // The search ran in the research language, so its title is the original one.
    return { ...video, title: candidate.title || video.title, isShort: candidate.isShort, foundBy: candidate.foundBy };
  });
  errors.push(...detailed.errors.map((error) => `vídeo ${error.item.url}: ${error.message}`));

  const discarded = [];
  const nicheReason = args['no-niche-filter'] ? () => null : createNicheFilter(config.nicheFilter);
  const videos = detailed.results.filter(Boolean).filter((video) => {
    const outOfNiche = nicheReason(video);
    if (outOfNiche) return discarded.push({ reason: outOfNiche, title: video.title, views: video.views, url: video.url }), false;
    if (!confirmLanguage(video, lang)) return discarded.push({ reason: `idioma ${video.language ?? '?'}`, title: video.title, views: video.views, url: video.url }), false;
    const fromWatchedChannel = video.foundBy.some((origin) => origin.ranking === 'canal_acompanhado');
    if (!fromWatchedChannel && !isInPeriod(video.uploadDate, period)) return discarded.push({ reason: `fora do período (${video.uploadDate})`, title: video.title, url: video.url }), false;
    return true;
  });

  log(`Calculando a média de ${new Set(videos.map((video) => video.channelId)).size} canais…`);
  const channelIds = [...new Set(videos.map((video) => `${video.channelId}|${video.isShort ? 'shorts' : 'videos'}`))];
  const channels = await mapWithConcurrency(channelIds, 6, async (key) => {
    const [channelId, tab] = key.split('|');
    return [key, await fetchChannelUploads(channelId, { tab })];
  });
  errors.push(...channels.errors.map((error) => `canal ${error.item}: ${error.message}`));
  const channelByKey = new Map(channels.results.filter(Boolean));

  for (const video of videos) {
    const channel = channelByKey.get(`${video.channelId}|${video.isShort ? 'shorts' : 'videos'}`);
    video.metrics = computeMetrics(video, channel ? channelBaseline(channel.uploads, video.id) : null);
  }
  scoreVideos(videos);

  const history = args['no-history'] ? { runs: [], videos: {} } : await loadHistory(HISTORY_FILE);
  markNew(videos, history);

  const commentVideos = videos.slice(0, Number(args['comment-videos']));
  log(`Lendo comentários dos ${commentVideos.length} melhores vídeos…`);
  const withComments = await mapWithConcurrency(commentVideos, 3, (video) => fetchVideo(video.url, { comments: Number(args.comments) }));
  errors.push(...withComments.errors.map((error) => `comentários ${error.item.url}: ${error.message}`));
  withComments.results.forEach((result, index) => {
    if (result) commentVideos[index].topComments = result.topComments;
  });

  const ownChannel = args['no-own'] ? null : await collectOwnChannel(config.ownChannel, errors);
  await saveChannelCache();

  const today = new Date().toISOString().slice(0, 10);
  const name = args.name ?? (args.queries ? queries[0] : `nicho-${lang}`);
  const outDir = join(OUTPUT_ROOT, `${today}-${slugify(name)}-${period}`);
  const data = {
    meta: { createdAt: new Date().toISOString(), queries, lang, period, format, minViews, skillDir: SKILL_DIR },
    stats: {
      candidates: allCandidates.length,
      analyzed: videos.length,
      discarded: discarded.length,
      channels: channelByKey.size,
      newSinceLastRun: videos.filter((video) => video.isNew).length,
      previousRuns: history.runs.length,
    },
    suggestions,
    videos,
    recurringChannels: recurringChannels(videos),
    audience: audienceVoice(videos),
    ownChannel,
    discarded,
    errors: dedupeBy(errors, (error) => error),
  };

  await mkdir(outDir, { recursive: true });
  await downloadThumbnails(videos.slice(0, Number(args.thumbs)), join(outDir, 'thumbs'), data.errors);
  const file = join(outDir, 'data.json');
  await writeFile(file, JSON.stringify(data, null, 1), 'utf8');
  if (!args['no-history']) await saveHistory(HISTORY_FILE, history, videos, { date: today, queries, lang, period, folder: outDir });
  printSummary(data, file);
}

main().catch((error) => {
  log(`Erro: ${error.message}`);
  process.exit(1);
});
