import { daysSince, round } from './util.mjs';

/** Per-video numbers that make videos of different channels and ages comparable. */
export function computeMetrics(video, baseline, today = new Date()) {
  const ageDays = daysSince(video.uploadDate, today);
  const interactions = video.likes + video.comments;
  return {
    ageDays,
    viewsPerDay: ageDays ? round(video.views / ageDays, 0) : null,
    engagementRate: video.views ? round((interactions / video.views) * 100, 2) : null,
    commentsPer1k: video.views ? round((video.comments / video.views) * 1000, 2) : null,
    channelMedianViews: baseline,
    outlier: baseline ? round(video.views / baseline, 1) : null,
    viewsPerSubscriber: video.subscribers ? round(video.views / video.subscribers, 2) : null,
  };
}

function percentileRanks(values) {
  const present = values.filter((value) => value != null).sort((a, b) => a - b);
  return values.map((value) => {
    if (value == null || present.length === 0) return null;
    const below = present.filter((other) => other < value).length;
    const equal = present.filter((other) => other === value).length;
    return (below + (equal - 1) / 2) / Math.max(1, present.length - 1);
  });
}

/**
 * Score 0–100 inside this sample: 50% outlier (the topic beat the channel's normal),
 * 30% views per day (demand right now), 20% engagement (people cared enough to react).
 * Without a channel baseline, views per subscriber stands in for the outlier.
 */
export function scoreVideos(videos) {
  const outlier = percentileRanks(videos.map((video) => video.metrics.outlier));
  const perSubscriber = percentileRanks(videos.map((video) => video.metrics.viewsPerSubscriber));
  const perDay = percentileRanks(videos.map((video) => video.metrics.viewsPerDay));
  const engagement = percentileRanks(videos.map((video) => video.metrics.engagementRate));

  videos.forEach((video, index) => {
    const parts = [
      [outlier[index] ?? perSubscriber[index], 0.5],
      [perDay[index], 0.3],
      [engagement[index], 0.2],
    ].filter(([value]) => value != null);
    const weight = parts.reduce((total, [, w]) => total + w, 0);
    video.score = weight ? Math.round((parts.reduce((total, [value, w]) => total + value * w, 0) / weight) * 100) : 0;
  });
  return videos.sort((a, b) => b.score - a.score);
}

export function isInPeriod(uploadDate, period, today = new Date()) {
  if (period === 'all' || !uploadDate) return true;
  const limit = { week: 7, month: 31, year: 366 }[period];
  return daysSince(uploadDate, today) <= limit;
}
