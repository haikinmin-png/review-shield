// Tokenization + TF cosine similarity for English and Chinese review text.
// English: lowercase word tokens. Chinese: character bigrams (no dictionary
// needed, robust for short review snippets). Same approach family as the
// classic DeMON study (cosine similarity > 0.7 flags near-duplicate text).

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "is", "it", "this", "that",
  "was", "are", "be", "for", "on", "with", "as", "by", "at", "from", "my", "i",
]);

export function tokenize(text) {
  const s = String(text || "").toLowerCase();
  const tokens = [];
  const words = s.match(/[a-z0-9]+/g) || [];
  for (const w of words) if (w.length >= 2 && !STOPWORDS.has(w)) tokens.push(w);
  const cjk = s.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of cjk) {
    const chars = [...run];
    if (chars.length === 1) tokens.push(chars[0]);
    for (let i = 0; i + 1 < chars.length; i++) tokens.push(chars[i] + chars[i + 1]);
  }
  return tokens;
}

export function termFreq(tokens) {
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  return tf;
}

export function cosineSimilarity(tfA, tfB) {
  if (tfA.size === 0 || tfB.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [t, v] of tfA) { normA += v * v; if (tfB.has(t)) dot += v * tfB.get(t); }
  for (const v of tfB.values()) normB += v * v;
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function reviewText(review) {
  return `${review.title || ""} ${review.body || ""}`.trim();
}
