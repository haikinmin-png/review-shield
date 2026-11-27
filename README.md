# ReviewShield · 恶意差评防御证据包

**Detect suspected coordinated negative-review bursts in your own review export — and turn them into an appeal-ready evidence pack.**

当竞品一天之内给你的 listing 刷上 8 条一星，平台不会替你举证：没有批量申诉通道，只能逐条举报、开 case，而第一次回复经常是拒绝。ReviewShield 把卖家自己导出的评论 CSV 变成一份能直接附在 case 里的证据包：爆发窗口统计、与基线的倍数、文本雷同组、已验证购买异常、逐条原文与计算口径，一页讲清。

> It assembles **signals + evidence**, never a verdict. Only the marketplace can decide a review is fake.

## Why this exists

Built from real seller reports collected in Nov 2026 (Amazon Seller Central forums and seller blogs):

> "Recently, my product has received eight negative reviews all at once, and it appears that a competitor is continuously adding negative reviews."
> "Amazon's first response to a review report is frequently a rejection…"
> "Prove they're fake."

Sellers are told to *prove it* — but given no tooling to assemble the proof. The detection math is not the hard part; the hard part is that the data can only come from the seller's own export (see Boundaries), and the pack must state its method for every number or it convinces nobody.

## Quickstart

```bash
# zero dependencies, Node >= 18
node bin/reviewshield.js analyze your-reviews.csv --out evidence-pack.md

# try the bundled demo (45 days of reviews, one planted burst on 2026-10-29)
npm run demo
node bin/reviewshield.js analyze examples/demo-reviews.csv --out pack.md
```

Demo result: the planted burst is flagged at **8.5× the baseline 1-star rate, z = 6.0, risk 83/100**, with the 8 attack reviews grouped by text similarity (0.77–0.88) and the one genuine same-day negative correctly left out of the similar-text group. Full sample output: [`examples/evidence-pack-sample.md`](examples/evidence-pack-sample.md).

## Input format

A CSV exported by the seller (e.g. Helium 10 Review Insights via the Customer Feedback API, a browser-extension export of your own listing, or a hand-kept sheet). Accepted header names are flexible (`date`/`review_date`, `rating`/`stars`, `body`/`text`/`review`, `verified_purchase`/`verified`, …). Required: a date column and a rating column.

## How it works

1. **Baseline** — per-day 1-star mean / median / std and overall 1-star share across the whole export.
2. **Burst windows** — sliding 1-day and 3-day windows flagged only when *all three* hold: ≥ 3 new 1-stars, 1-star share ≥ 1.5× baseline, z ≥ 2.5.
3. **Text similarity** — TF cosine over title+body (English words + Chinese character bigrams); pairs ≥ 0.65 link into similar-text groups.
4. **Verified-purchase anomaly** — verified share inside the window vs. the whole export.
5. **Evidence pack** — Markdown with the signal table, a per-day baseline chart, verbatim review rows, similar pairs, full methodology, and an appeal checklist.

## Boundaries (read before use)

- **No scraping, ever.** Marketplace terms prohibit data-mining listing pages; Seller Central has no native bulk review export. v1 input is only files the seller lawfully has.
- **The official API is not a data source for this.** The Customer Feedback API returns top topics per ASIN, not review-level rows — it cannot show that 8 one-stars landed on the same day.
- **Language discipline.** The pack says "suspected" and shows its math. It never writes "confirmed fake" — that determination belongs to the platform, and overstating it weakens an appeal.
- English + Chinese review text supported; other languages fall back to word tokens.

## Roadmap

- Case tracker: log report/case IDs, first-response outcomes, escalation rounds.
- Cluster siblings from the same seller back-office family: FBA claims audit, carrier claims, settlement reconciliation (separate tools, shared evidence-pack format).
- More export adapters (additional CSV dialects) as sellers contribute samples.

## Development

```bash
npm test   # 9 tests, node:test, zero dependencies
```

## License

MIT
