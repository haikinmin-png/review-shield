// Burst + similarity analysis.
//
// Method (every number in the evidence pack can be recomputed from these):
//  1. Baseline: per-day 1-star counts over the whole export -> mean, std,
//     and the baseline 1-star share (1-star reviews / all reviews).
//  2. Burst windows: sliding 1-day and 3-day windows. A window is flagged when
//     it holds >= MIN_BURST_COUNT new 1-star reviews, its 1-star share is at
//     least RATE_MULTIPLE x the baseline share, and its z-score against the
//     baseline daily rate is at least MIN_Z. (Protocol cross-check: the
//     widely used seller rule of thumb is "1-star rate > 1.5x the 30-day
//     median baseline with >= 3 new 1-stars in the window".)
//  3. Text similarity: TF cosine over title+body for low-star (<=2) reviews
//     inside a flagged window; pairs >= SIMILARITY_EDGE are linked and
//     connected components of size >= 2 are reported as similar-text groups.
//  4. Verified-purchase anomaly: share of verified purchases inside the
//     window vs. the whole export.
//
// Output language is always "suspected" + signals. Nothing here determines
// that a review is fake; only the marketplace can decide that.

import { tokenize, termFreq, cosineSimilarity, reviewText } from "./text.js";

export const DEFAULTS = {
  minBurstCount: 3,
  rateMultiple: 1.5,
  minZ: 2.5,
  similarityEdge: 0.65,
  windowDays: [1, 3],
};

function dayMs(dateStr) { return Date.parse(`${dateStr}T00:00:00Z`); }
function addDays(dateStr, n) {
  const d = new Date(dayMs(dateStr) + n * 86400000);
  return d.toISOString().slice(0, 10);
}

function mean(xs) { return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; }
function std(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}
function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function dailySeries(reviews) {
  const byDay = new Map();
  for (const r of reviews) {
    if (!byDay.has(r.date)) byDay.set(r.date, { date: r.date, total: 0, oneStar: 0, lowStar: 0 });
    const d = byDay.get(r.date);
    d.total++;
    if (r.rating === 1) d.oneStar++;
    if (r.rating <= 2) d.lowStar++;
  }
  return [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

function similarGroups(windowReviews, edge) {
  const tfs = windowReviews.map((r) => termFreq(tokenize(reviewText(r))));
  const pairs = [];
  const parent = windowReviews.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  for (let i = 0; i < windowReviews.length; i++) {
    for (let j = i + 1; j < windowReviews.length; j++) {
      const sim = cosineSimilarity(tfs[i], tfs[j]);
      if (sim >= edge) {
        pairs.push({ a: windowReviews[i].reviewId, b: windowReviews[j].reviewId, similarity: sim });
        union(i, j);
      }
    }
  }
  const components = new Map();
  windowReviews.forEach((r, i) => {
    const root = find(i);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(r.reviewId);
  });
  const groups = [...components.values()].filter((g) => g.length >= 2);
  return { pairs: pairs.sort((x, y) => y.similarity - x.similarity), groups };
}

function riskScore({ z, rateRatio, avgSim, verifiedGap }) {
  let score = 0;
  score += Math.min(40, Math.max(0, (z - 2.5)) * 8);          // burst strength
  score += Math.min(25, Math.max(0, rateRatio - 1.5) * 10);   // rate anomaly
  score += Math.min(25, avgSim * 25);                          // text similarity
  score += Math.min(10, Math.max(0, verifiedGap) * 20);        // verified anomaly
  return Math.round(Math.min(100, score));
}

/** Analyze one ASIN's reviews. Returns baseline stats + flagged clusters. */
export function analyzeAsin(asin, reviews, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const series = dailySeries(reviews);
  const total = reviews.length;
  const oneStars = reviews.filter((r) => r.rating === 1);
  const baselineShare = total ? oneStars.length / total : 0;
  const dailyOneStar = series.map((d) => d.oneStar);
  const dailyMean = mean(dailyOneStar);
  const dailyStd = Math.max(std(dailyOneStar), 0.5);
  const dailyMedian = median(dailyOneStar);
  const verifiedKnown = reviews.filter((r) => r.verified != null);
  const verifiedShare = verifiedKnown.length
    ? verifiedKnown.filter((r) => r.verified).length / verifiedKnown.length
    : null;

  const clusters = [];
  const seenWindows = new Set();
  for (const w of cfg.windowDays) {
    for (let i = 0; i < series.length; i++) {
      const start = series[i].date;
      const end = addDays(start, w - 1);
      const inWindow = reviews.filter((r) => r.date >= start && r.date <= end);
      const winOne = inWindow.filter((r) => r.rating === 1);
      if (winOne.length < cfg.minBurstCount) continue;
      const winShare = inWindow.length ? winOne.length / inWindow.length : 0;
      const rateRatio = baselineShare > 0 ? winShare / baselineShare : Infinity;
      const expected = dailyMean * w;
      const z = (winOne.length - expected) / (dailyStd * Math.sqrt(w));
      if (!(rateRatio >= cfg.rateMultiple && z >= cfg.minZ)) continue;
      const key = `${start}|${w}`;
      if (seenWindows.has(key)) continue;
      seenWindows.add(key);

      const lowStar = inWindow.filter((r) => r.rating <= 2);
      const { pairs, groups } = similarGroups(lowStar, cfg.similarityEdge);
      const simValues = pairs.map((p) => p.similarity);
      const avgSim = simValues.length ? mean(simValues) : 0;
      const winVerifiedKnown = inWindow.filter((r) => r.verified != null);
      const winVerifiedShare = winVerifiedKnown.length
        ? winVerifiedKnown.filter((r) => r.verified).length / winVerifiedKnown.length
        : null;
      const verifiedGap = verifiedShare != null && winVerifiedShare != null
        ? verifiedShare - winVerifiedShare : 0;

      clusters.push({
        asin,
        windowStart: start,
        windowEnd: end,
        windowDays: w,
        reviewCount: inWindow.length,
        oneStarCount: winOne.length,
        oneStarShare: winShare,
        baselineShare,
        rateRatio,
        expectedOneStars: expected,
        zScore: z,
        lowStarReviews: lowStar,
        similarPairs: pairs,
        similarGroups: groups,
        verifiedShareInWindow: winVerifiedShare,
        verifiedShareOverall: verifiedShare,
        riskScore: riskScore({ z, rateRatio, avgSim, verifiedGap }),
      });
    }
  }
  // Prefer the strongest cluster per start date (1-day beats overlapping 3-day dupes).
  clusters.sort((a, b) => b.riskScore - a.riskScore);
  const deduped = [];
  for (const c of clusters) {
    const overlaps = deduped.some((d) => c.windowStart <= d.windowEnd && d.windowStart <= c.windowEnd);
    if (!overlaps) deduped.push(c);
  }
  deduped.sort((a, b) => (a.windowStart < b.windowStart ? -1 : 1));

  return {
    asin,
    total,
    oneStarTotal: oneStars.length,
    baselineShare,
    dailyMean,
    dailyMedian,
    dailyStd,
    dateRange: series.length ? [series[0].date, series[series.length - 1].date] : null,
    series,
    clusters: deduped,
  };
}

/** Analyze a full export (possibly several ASINs). */
export function analyzeReviews(reviews, opts = {}) {
  const byAsin = new Map();
  for (const r of reviews) {
    if (!byAsin.has(r.asin)) byAsin.set(r.asin, []);
    byAsin.get(r.asin).push(r);
  }
  const perAsin = [...byAsin.entries()].map(([asin, rs]) => analyzeAsin(asin, rs, opts));
  return {
    totalReviews: reviews.length,
    asinCount: perAsin.length,
    perAsin,
    clusterCount: perAsin.reduce((n, a) => n + a.clusters.length, 0),
  };
}
