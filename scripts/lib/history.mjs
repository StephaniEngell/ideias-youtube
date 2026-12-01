import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Remembers which videos earlier runs already showed, so a new run can point out what is new. */
export async function loadHistory(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return { runs: [], videos: {} };
  }
}

export function markNew(videos, history) {
  for (const video of videos) video.isNew = !history.videos[video.id];
}

export async function saveHistory(file, history, videos, run) {
  const today = new Date().toISOString().slice(0, 10);
  for (const video of videos) {
    history.videos[video.id] ??= { firstSeen: today, title: video.title };
  }
  history.runs.push(run);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(history, null, 1), 'utf8');
}
