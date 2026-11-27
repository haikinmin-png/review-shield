#!/usr/bin/env node
// reviewshield analyze <reviews.csv> [--out pack.md] [--json report.json]
// Reads a seller's OWN review export. Never scrapes, never calls a marketplace.
import { readFileSync, writeFileSync } from "node:fs";
import { parseReviewsCsv } from "../src/csv.js";
import { analyzeReviews } from "../src/analyze.js";
import { renderPack } from "../src/pack.js";

function usage() {
  console.error("Usage: reviewshield analyze <reviews.csv> [--out pack.md] [--json report.json]");
  process.exit(2);
}

const args = process.argv.slice(2);
if (args[0] !== "analyze" || !args[1]) usage();
const csvPath = args[1];
let outPath = null;
let jsonPath = null;
for (let i = 2; i < args.length; i++) {
  if (args[i] === "--out") outPath = args[++i];
  else if (args[i] === "--json") jsonPath = args[++i];
  else usage();
}

const text = readFileSync(csvPath, "utf8");
const { reviews, skipped } = parseReviewsCsv(text);
if (reviews.length === 0) {
  console.error("No usable review rows found (need date + rating columns).");
  process.exit(1);
}
const report = analyzeReviews(reviews);
const pack = renderPack(report);

if (outPath) writeFileSync(outPath, pack);
if (jsonPath) {
  const slim = {
    totalReviews: report.totalReviews,
    asinCount: report.asinCount,
    clusterCount: report.clusterCount,
    perAsin: report.perAsin.map((a) => ({
      asin: a.asin,
      total: a.total,
      baselineShare: a.baselineShare,
      clusters: a.clusters.map((c) => ({
        windowStart: c.windowStart,
        windowEnd: c.windowEnd,
        oneStarCount: c.oneStarCount,
        rateRatio: c.rateRatio,
        zScore: c.zScore,
        riskScore: c.riskScore,
        reviewIds: c.lowStarReviews.map((r) => r.reviewId),
        similarGroups: c.similarGroups,
      })),
    })),
  };
  writeFileSync(jsonPath, JSON.stringify(slim, null, 2));
}

console.log(`Parsed ${reviews.length} reviews (${skipped} rows skipped) across ${report.asinCount} ASIN(s).`);
console.log(`Suspected coordinated-burst clusters: ${report.clusterCount}`);
for (const a of report.perAsin) {
  for (const c of a.clusters) {
    console.log(`  [${a.asin}] ${c.windowStart}..${c.windowEnd}  1-star=${c.oneStarCount}  rate=${c.rateRatio.toFixed(1)}x baseline  z=${c.zScore.toFixed(1)}  risk=${c.riskScore}/100`);
  }
}
if (outPath) console.log(`Evidence pack written to ${outPath}`);
if (!outPath) { console.log("\n--- evidence pack ---\n"); console.log(pack); }
