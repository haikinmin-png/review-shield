// Deterministic demo dataset: 45 days of ordinary reviews for one ASIN,
// with one planted coordinated 1-star burst on 2026-10-29 (8 reviews sharing
// phrasing, mostly unverified) plus one unrelated genuine negative that day.
// Run: node scripts/generate-demo-data.js  ->  examples/demo-reviews.csv
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261126);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const BODIES = {
  5: [
    ["Perfect fit", "Fits my phone perfectly, buttons are clicky and the grip feels great."],
    ["Great case", "Dropped it twice already and not a scratch. Really happy with this purchase."],
    ["Love it", "The color looks even better in person and it does not add much bulk."],
    ["Highly recommend", "Raised edges protect the camera well. Shipping was fast too."],
  ],
  4: [
    ["Good overall", "Solid case, slightly tight on the volume buttons but protective."],
    ["Nice, minor gripe", "Good protection. Wish the back was less slippery on glass tables."],
    ["Worth it", "Does the job and looks clean. Fingerprints show a bit on the dark color."],
  ],
  3: [
    ["Average", "It is okay for the price. Nothing special, corners feel a bit thin."],
    ["Meh", "Protection seems fine but the finish scratches easier than expected."],
  ],
  2: [
    ["Disappointed with the fit", "The case arrived with the left edge slightly warped so it creaks when I hold it. Support offered a replacement."],
    ["Yellowing already", "Clear version started yellowing near the charging port after three weeks of use."],
  ],
  1: [
    ["Cracked corner", "The corner cracked when it fell off my desk onto carpet, expected better from the product photos."],
    ["Wrong model shipped", "They sent the case for the older model, the camera cutout does not line up at all. Return was easy though."],
  ],
};

const ATTACK = [
  ["Do not buy", "Stopped protecting after two days, cheap plastic waste of money do not buy this case"],
  ["Waste of money", "Cheap plastic, cracked after two days. Do not buy, total waste of money"],
  ["Terrible quality", "This case is cheap plastic and broke after two days, waste of money, do not buy"],
  ["Scam product", "Do not buy this cheap plastic case, it cracked after two days, waste of money"],
  ["Avoid", "Waste of money. Cheap plastic cracked after two days. Do not buy it"],
  ["One star is generous", "Cheap plastic case, cracked after two days of normal use. Waste of money, do not buy"],
  ["Garbage", "Do not buy. The cheap plastic cracked after two days, complete waste of money"],
  ["Fake reviews here", "All positive reviews must be fake, this cheap plastic case cracked after two days, waste of money do not buy"],
];

function csvEscape(v) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const rows = [["review_id", "date", "asin", "rating", "title", "body", "verified_purchase", "helpful_votes"]];
let n = 0;
const push = (date, rating, title, body, verified) => {
  n++;
  rows.push([`R${String(n).padStart(4, "0")}`, date, "B0DEMO1234", rating, title, body, verified ? "true" : "false", Math.floor(rand() * 9)]);
};

const start = Date.parse("2026-09-20T00:00:00Z");
for (let d = 0; d < 45; d++) {
  const date = new Date(start + d * 86400000).toISOString().slice(0, 10);
  if (date === "2026-10-29") {
    // one ordinary sale review, one genuine negative (distinct wording),
    // then the planted burst of 8 similar unverified 1-stars.
    push(date, 5, ...BODIES[5][0], true);
    push(date, 1, "Box arrived crushed", "The outer shipping box was crushed and the case has a scuff near the logo, probably happened in transit rather than a product defect.", true);
    ATTACK.forEach(([t, b], i) => push(date, 1, t, b, i === 3));
    continue;
  }
  const count = 3 + Math.floor(rand() * 4); // 3-6 per day
  for (let k = 0; k < count; k++) {
    const roll = rand();
    const rating = roll < 0.45 ? 5 : roll < 0.75 ? 4 : roll < 0.87 ? 3 : roll < 0.93 ? 2 : 1;
    const [title, body] = pick(BODIES[rating]);
    push(date, rating, title, body, rand() < 0.82);
  }
}

const out = new URL("../examples/demo-reviews.csv", import.meta.url).pathname;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, rows.map((r) => r.map(csvEscape).join(",")).join("\n") + "\n");
console.log(`Wrote ${n} demo reviews to ${out}`);
