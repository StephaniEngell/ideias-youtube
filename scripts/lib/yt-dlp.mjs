import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const RUN_OPTIONS = { maxBuffer: 128 * 1024 * 1024, timeout: 180_000, windowsHide: true };

// YouTube auto-translates titles into the interface language, so the interface must match
// the language being researched; otherwise Brazilian titles come back in English.
let interfaceLanguage = 'pt';

export function setInterfaceLanguage(lang) {
  interfaceLanguage = lang === 'en' ? 'en' : 'pt';
}

/** Runs yt-dlp and parses the single JSON document it prints. */
export async function ytDlpJson(args, youtubeArgs = [], { lang = interfaceLanguage } = {}) {
  const extractorArgs = `youtube:${[`lang=${lang}`, ...youtubeArgs].join(';')}`;
  const { stdout } = await run('yt-dlp', [...args, '--extractor-args', extractorArgs, '--dump-single-json', '--no-warnings'], RUN_OPTIONS);
  return JSON.parse(stdout);
}

export async function getYtDlpVersion() {
  try {
    const { stdout } = await run('yt-dlp', ['--version'], { timeout: 15_000, windowsHide: true });
    return stdout.trim();
  } catch {
    return null;
  }
}

/** yt-dlp breaks when YouTube changes; versions older than ~2 months are a common cause. */
export function isYtDlpOutdated(version, today = new Date()) {
  const match = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(version ?? '');
  if (!match) return false;
  const released = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return (today - released) / 86_400_000 > 60;
}
