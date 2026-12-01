export function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function truncate(text, max) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** "20260212" -> "2026-02-12" */
export function ytDateToIso(value) {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(String(value ?? ''));
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

export function daysSince(isoDate, today = new Date()) {
  if (!isoDate) return null;
  const days = (today - new Date(`${isoDate}T12:00:00`)) / 86_400_000;
  return Math.max(1, Math.round(days));
}

export function median(values) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function round(value, digits = 2) {
  if (value == null || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function dedupeBy(items, keyOf) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

/** Runs tasks with a fixed number of workers; failures are collected, not thrown. */
export async function mapWithConcurrency(items, concurrency, task) {
  const results = new Array(items.length);
  const errors = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = await task(items[index], index);
      } catch (error) {
        errors.push({ item: items[index], message: truncate(error.message, 240) });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return { results, errors };
}

export function log(message) {
  process.stderr.write(`${message}\n`);
}
