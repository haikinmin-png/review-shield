// Minimal RFC-4180-style CSV parser (quotes, embedded commas/newlines) with
// tolerant header mapping for the column names real seller exports use
// (Helium 10 Review Insights, marketplace extension exports, hand-made sheets).

const HEADER_ALIASES = {
  review_id: ["review_id", "reviewid", "id", "review id"],
  date: ["date", "review_date", "reviewdate", "created", "created_at", "time"],
  asin: ["asin", "sku", "product", "product_id", "item"],
  rating: ["rating", "stars", "star", "score"],
  title: ["title", "headline", "subject"],
  body: ["body", "text", "content", "review", "review_text", "comment"],
  verified: ["verified", "verified_purchase", "verifiedpurchase", "vp"],
  helpful: ["helpful", "helpful_votes", "helpfulvotes", "votes"],
};

function parseRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.length > 1 || row[0] !== "") rows.push(row);
  return rows;
}

function normalizeHeader(h) {
  return String(h).trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function mapHeaders(headers) {
  const map = {};
  const normalized = headers.map(normalizeHeader);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const wanted = aliases.map((a) => a.replace(/[\s-]+/g, "_"));
    const idx = normalized.findIndex((h) => wanted.includes(h));
    if (idx >= 0) map[field] = idx;
  }
  return map;
}

function parseDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function parseBool(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().toLowerCase();
  if (["true", "yes", "y", "1", "verified", "是"].includes(s)) return true;
  if (["false", "no", "n", "0", "unverified", "否"].includes(s)) return false;
  return null;
}

/**
 * Parse review-export CSV text into normalized review objects:
 * { reviewId, date, asin, rating, title, body, verified, helpful }
 * Rows without a parseable date or rating are skipped and counted.
 */
export function parseReviewsCsv(text) {
  const rows = parseRows(text);
  if (rows.length < 2) return { reviews: [], skipped: 0 };
  const map = mapHeaders(rows[0]);
  if (map.date == null || map.rating == null) {
    throw new Error("CSV must contain a date column and a rating column (see README for accepted header names).");
  }
  const reviews = [];
  let skipped = 0;
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const get = (f) => (map[f] == null ? "" : (cells[map[f]] ?? ""));
    const date = parseDate(get("date"));
    const rating = Number.parseInt(get("rating"), 10);
    if (!date || !(rating >= 1 && rating <= 5)) { skipped++; continue; }
    reviews.push({
      reviewId: String(get("review_id") || `row-${r}`).trim(),
      date,
      asin: String(get("asin") || "UNKNOWN").trim() || "UNKNOWN",
      rating,
      title: String(get("title") || "").trim(),
      body: String(get("body") || "").trim(),
      verified: parseBool(get("verified")),
      helpful: Number.parseInt(get("helpful"), 10) || 0,
    });
  }
  reviews.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { reviews, skipped };
}
