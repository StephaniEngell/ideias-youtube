import { ytDlpJson } from './yt-dlp.mjs';
import { toNumber, truncate, ytDateToIso } from './util.mjs';

const REQUEST_PATTERN =
  /(?<![\p{L}])(faz|fa[cç]a|traz|traga|ensina|ensine|mostra|mostre|grava|grave)\s+(um|uma|o|a|mais)?\s*(v[ií]deo|aula|tutorial|parte|s[eé]rie|conte[uú]do|curso)|(?<![\p{L}])(podia|poderia|pode|deveria)\s+(fazer|ensinar|mostrar|gravar)(?![\p{L}])|(?<![\p{L}])parte\s*2(?![\p{N}])|pr[oó]ximo\s+v[ií]deo|(um|uma)\s+v[ií]deo\s+(atualizado|ensinando|explicando)/iu;
const DOUBT_PATTERN =
  /\?|(?<![\p{L}])como\s+(eu\s+)?(fa[çz]o|fazer|faz|resolvo|instalo|coloco)(?![\p{L}])|n[aã]o\s+(consegui|consigo|funciona|funcionou|aparece)|deu\s+erro|t[aá]\s+dando\s+erro|preciso\s+de\s+ajuda|d[uú]vida/iu;
// Pinned creator comments and spam: links, calls to subscribe, course sales.
const PROMO_PATTERN = /https?:\/\/|bit\.ly|inscrev|sininho|cupom|desconto/i;

export function classifyComment(text) {
  if (PROMO_PATTERN.test(text)) return 'outro';
  if (REQUEST_PATTERN.test(text)) return 'pedido';
  if (DOUBT_PATTERN.test(text)) return 'duvida';
  return 'outro';
}

function mapComments(rawComments, limit) {
  return (rawComments ?? [])
    .filter((comment) => comment?.parent === 'root' || !comment?.parent)
    .map((comment) => ({
      text: truncate(comment.text, 400),
      likes: toNumber(comment.like_count),
      kind: classifyComment(comment.text ?? ''),
    }))
    .filter((comment) => comment.text)
    .sort((a, b) => b.likes - a.likes)
    .slice(0, limit);
}

/**
 * Full metadata for one video; optionally with its top comments.
 * Read in English because yt-dlp parses localized counts wrong ("151 mil inscritos" -> 151).
 * The title may come back translated; callers keep the original title from the search.
 */
export async function fetchVideo(url, { comments = 0 } = {}) {
  const args = [url, '--skip-download'];
  const youtubeArgs = [];
  if (comments > 0) {
    args.push('--write-comments');
    youtubeArgs.push(`max_comments=${comments * 3},all,0,0`, 'comment_sort=top');
  }
  const info = await ytDlpJson(args, youtubeArgs, { lang: 'en' });
  return {
    id: info.id,
    url: `https://www.youtube.com/watch?v=${info.id}`,
    title: info.title ?? '',
    description: truncate(info.description, 900),
    channel: info.channel ?? info.uploader ?? '',
    channelId: info.channel_id ?? null,
    channelUrl: info.channel_url ?? null,
    subscribers: toNumber(info.channel_follower_count) || null,
    uploadDate: ytDateToIso(info.upload_date),
    duration: toNumber(info.duration),
    views: toNumber(info.view_count),
    likes: toNumber(info.like_count),
    comments: toNumber(info.comment_count),
    language: info.language ?? null,
    category: info.categories?.[0] ?? null,
    tags: (info.tags ?? []).slice(0, 20),
    chapters: (info.chapters ?? []).map((chapter) => chapter.title).slice(0, 25),
    thumbnail: `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg`,
    topComments: comments > 0 ? mapComments(info.comments, comments) : undefined,
  };
}
