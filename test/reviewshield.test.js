import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseReviewsCsv } from "../src/csv.js";
import { tokenize, termFreq, cosineSimilarity } from "../src/text.js";
import { analyzeReviews } from "../src/analyze.js";
import { renderPack } from "../src/pack.js";

test("csv: quoted commas and newlines survive parsing", () => {
  const csv = [
    "review_id,date,asin,rating,title,body,verified_purchase",
    'R1,2026-10-01,B0X,5,"Great, really","Line one',
    'line two, with comma",true',
    "R2,2026-10-02,B0X,1,Bad,It broke,false",
  ].join("\n");
  const { reviews, skipped } = parseReviewsCsv(csv);
  assert.equal(skipped, 0);
  assert.equal(reviews.length, 2);
  assert.match(reviews[0].body, /line two, with comma/);
  assert.equal(reviews[0].verified, true);
  assert.equal(reviews[1].verified, false);
});

test("csv: alternate header names are mapped", () => {
  const csv = "ID,Review Date,Stars,Review Text,Verified\nA9,2026-10-03,4,Nice case,yes";
  const { reviews } = parseReviewsCsv(csv);
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].reviewId, "A9");
  assert.equal(reviews[0].rating, 4);
  assert.equal(reviews[0].verified, true);
});

test("csv: rows with bad date or rating are skipped, not fatal", () => {
  const csv = "date,rating,body\nnot-a-date,5,x\n2026-10-01,9,y\n2026-10-01,3,ok";
  const { reviews, skipped } = parseReviewsCsv(csv);
  assert.equal(reviews.length, 1);
  assert.equal(skipped, 2);
});

test("text: cosine is 1 for identical text and 0 for disjoint text", () => {
  const a = termFreq(tokenize("cheap plastic cracked after two days"));
  const b = termFreq(tokenize("cheap plastic cracked after two days"));
  const c = termFreq(tokenize("shipping box was crushed in transit"));
  assert.ok(Math.abs(cosineSimilarity(a, b) - 1) < 1e-9);
  assert.equal(cosineSimilarity(a, c), 0);
});

test("text: Chinese bigrams make near-duplicate Chinese reviews similar", () => {
  const a = termFreq(tokenize("质量太差了用了两天就坏了千万别买"));
  const b = termFreq(tokenize("质量太差，用了两天就坏了，千万别买"));
  const c = termFreq(tokenize("物流很快包装完好颜色也好看"));
  assert.ok(cosineSimilarity(a, b) > 0.6);
  assert.ok(cosineSimilarity(a, c) < 0.2);
});

function fixtureCsv() {
  const lines = ["review_id,date,asin,rating,title,body,verified_purchase"];
  let n = 0;
  const push = (date, rating, title, body, verified = true) =>
    lines.push(`F${++n},${date},B0FIX,${rating},"${title}","${body}",${verified}`);
  // 30 calm days: mostly 4-5 stars, an occasional organic 1-star with unique text.
  for (let d = 1; d <= 30; d++) {
    const date = `2026-09-${String(d).padStart(2, "0")}`;
    push(date, 5, "Great", "Fits perfectly and feels sturdy in hand");
    push(date, 4, "Good", "Solid protection, buttons a little stiff");
    push(date, 5, "Love it", "Color looks great and shipping was fast");
    if (d % 10 === 0) push(date, 1, "Unique complaint", `On day ${d} the stitching near the zipper came loose on my unit specifically`);
  }
  // attack day: 6 similar unverified 1-stars + 1 genuine negative with distinct text
  const atk = "2026-10-05";
  push(atk, 1, "Box crushed", "The shipping carton was crushed and the corner has a scuff from transit", true);
  for (let i = 0; i < 6; i++) {
    push(atk, 1, "Do not buy", "Cheap plastic cracked after two days waste of money do not buy this", false);
  }
  return lines.join("\n");
}

test("analyze: planted burst is flagged, genuine negative is not in a similar-text group", () => {
  const { reviews } = parseReviewsCsv(fixtureCsv());
  const report = analyzeReviews(reviews);
  assert.equal(report.clusterCount, 1);
  const cluster = report.perAsin[0].clusters[0];
  assert.equal(cluster.windowStart, "2026-10-05");
  assert.equal(cluster.oneStarCount, 7);
  assert.ok(cluster.rateRatio >= 1.5);
  assert.ok(cluster.zScore >= 2.5);
  assert.equal(cluster.similarGroups.length, 1);
  assert.equal(cluster.similarGroups[0].length, 6);
  const genuineId = cluster.lowStarReviews.find((r) => /Box crushed/.test(r.title)).reviewId;
  assert.ok(!cluster.similarGroups.flat().includes(genuineId));
});

test("analyze: calm data yields no clusters", () => {
  const lines = ["date,asin,rating,body"];
  for (let d = 1; d <= 20; d++) {
    lines.push(`2026-09-${String(d).padStart(2, "0")},B0CALM,5,"fine product"`);
    lines.push(`2026-09-${String(d).padStart(2, "0")},B0CALM,4,"pretty good overall"`);
  }
  const { reviews } = parseReviewsCsv(lines.join("\n"));
  assert.equal(analyzeReviews(reviews).clusterCount, 0);
});

test("pack: contains signals, methodology and suspected-not-proven language", () => {
  const { reviews } = parseReviewsCsv(fixtureCsv());
  const pack = renderPack(analyzeReviews(reviews), { generatedAt: "2026-11-27" });
  assert.match(pack, /疑似簇 1/);
  assert.match(pack, /方法说明/);
  assert.match(pack, /不是对任何评论“虚假”的认定/);
  assert.match(pack, /申诉清单/);
  assert.doesNotMatch(pack, /已证实为假评|经证实是假评|confirmed as fake/i);
});

test("end-to-end: bundled demo data detects the 2026-10-29 burst", () => {
  const csv = readFileSync(new URL("../examples/demo-reviews.csv", import.meta.url), "utf8");
  const { reviews } = parseReviewsCsv(csv);
  const report = analyzeReviews(reviews);
  assert.equal(report.clusterCount, 1);
  const c = report.perAsin[0].clusters[0];
  assert.equal(c.windowStart, "2026-10-29");
  assert.equal(c.oneStarCount, 9);
  assert.ok(c.riskScore >= 70);
});
