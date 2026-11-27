// Evidence-pack generator. The pack is written for a human appeal: every
// number states its method, every flagged review is quoted verbatim from the
// seller's own export, and the language stays at "suspected signals" — the
// marketplace decides, this document only organizes the evidence.

function pct(x) { return x == null ? "n/a" : `${(x * 100).toFixed(1)}%`; }
function num(x, digits = 2) { return Number.isFinite(x) ? x.toFixed(digits) : "∞"; }
function excerpt(s, n = 140) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}
function bar(count, max) {
  const len = max > 0 ? Math.round((count / max) * 24) : 0;
  return "█".repeat(len);
}

export function renderPack(report, { generatedAt = new Date().toISOString().slice(0, 10) } = {}) {
  const lines = [];
  lines.push("# ReviewShield 证据包 · 疑似协同差评簇");
  lines.push("");
  lines.push(`- 生成日期：${generatedAt}`);
  lines.push(`- 数据来源：卖家自有评论导出（CSV），共 ${report.totalReviews} 条、${report.asinCount} 个 ASIN`);
  lines.push(`- 检出疑似簇：${report.clusterCount} 个`);
  lines.push("");
  lines.push("> **措辞边界**：本文件整理的是**疑似信号与原始证据**，不是对任何评论“虚假”的认定。");
  lines.push("> 是否违规、是否删除，只能由平台判定。本工具不爬取任何平台页面，数据仅来自卖家自己提供的导出文件。");
  lines.push("");

  if (report.clusterCount === 0) {
    lines.push("## 结论");
    lines.push("");
    lines.push("在当前阈值下未检出疑似协同差评簇。基线统计见各 ASIN 小节。");
    lines.push("");
  }

  for (const a of report.perAsin) {
    lines.push(`## ASIN ${a.asin}`);
    lines.push("");
    if (a.dateRange) lines.push(`- 数据区间：${a.dateRange[0]} 至 ${a.dateRange[1]}，共 ${a.total} 条评论，其中 1 星 ${a.oneStarTotal} 条`);
    lines.push(`- 基线 1 星占比：${pct(a.baselineShare)}；日均 1 星 ${num(a.dailyMean)} 条（中位数 ${num(a.dailyMedian)}，标准差 ${num(a.dailyStd)}）`);
    lines.push("");

    lines.push("### 每日 1 星量（基线视图）");
    lines.push("");
    lines.push("```text");
    const maxOne = Math.max(1, ...a.series.map((d) => d.oneStar));
    for (const d of a.series) lines.push(`${d.date}  ${String(d.oneStar).padStart(3)} ${bar(d.oneStar, maxOne)}`);
    lines.push("```");
    lines.push("");

    if (a.clusters.length === 0) {
      lines.push("未检出疑似簇。");
      lines.push("");
      continue;
    }

    a.clusters.forEach((c, idx) => {
      lines.push(`### 疑似簇 ${idx + 1} · ${c.windowStart}${c.windowDays > 1 ? ` 至 ${c.windowEnd}` : ""} · 风险分 ${c.riskScore}/100`);
      lines.push("");
      lines.push("| 信号 | 本窗口 | 基线 | 口径 |");
      lines.push("|---|---|---|---|");
      lines.push(`| 1 星条数 | ${c.oneStarCount} | 日均 ${num(c.expectedOneStars / c.windowDays)} | 窗口 ${c.windowDays} 天 |`);
      lines.push(`| 1 星占比 | ${pct(c.oneStarShare)} | ${pct(c.baselineShare)} | 为基线的 ${num(c.rateRatio, 1)} 倍 |`);
      lines.push(`| 爆发强度 z | ${num(c.zScore, 1)} | — | (窗口 1 星 − 期望) / (日标准差 × √窗口天数) |`);
      lines.push(`| 已验证购买占比 | ${pct(c.verifiedShareInWindow)} | ${pct(c.verifiedShareOverall)} | 仅统计导出中带该字段的评论 |`);
      lines.push(`| 文本雷同组 | ${c.similarGroups.length} 组 | — | 低星评论标题+正文 TF 余弦 ≥ 0.65 连通分组 |`);
      lines.push("");
      lines.push("**窗口内低星评论原文（逐条引用自导出文件）：**");
      lines.push("");
      lines.push("| 评论 ID | 日期 | 星 | 已验证购买 | 标题 | 正文摘录 |");
      lines.push("|---|---|---|---|---|---|");
      for (const r of c.lowStarReviews) {
        lines.push(`| ${r.reviewId} | ${r.date} | ${r.rating} | ${r.verified == null ? "未知" : r.verified ? "是" : "否"} | ${excerpt(r.title, 40)} | ${excerpt(r.body)} |`);
      }
      lines.push("");
      if (c.similarPairs.length) {
        lines.push("**文本雷同对（余弦相似度）：**");
        lines.push("");
        for (const p of c.similarPairs.slice(0, 12)) lines.push(`- ${p.a} ↔ ${p.b}：${num(p.similarity, 2)}`);
        lines.push("");
      }
    });
  }

  lines.push("## 方法说明");
  lines.push("");
  lines.push("1. 基线：以整个导出区间计算日均 1 星量、标准差与整体 1 星占比。");
  lines.push("2. 爆发窗口：滑动 1 天 / 3 天窗口同时满足——窗口内新增 1 星 ≥ 3 条、1 星占比 ≥ 基线的 1.5 倍、z ≥ 2.5——才标记。");
  lines.push("3. 文本雷同：标题+正文分词（英文词 + 中文二元组）后算 TF 余弦相似度，≥ 0.65 连边、连通分量 ≥ 2 条成组。");
  lines.push("4. 风险分（0–100）= 爆发强度、占比异常、文本雷同、已验证购买异常四项加权，仅用于排序，不是判定。");
  lines.push("");
  lines.push("## 申诉清单（以亚马逊为例）");
  lines.push("");
  lines.push("- [ ] 对簇内每条评论逐条使用平台的举报入口举报（平台没有批量申诉通道）");
  lines.push("- [ ] 开 case 时附本证据包：窗口统计、基线口径、逐条原文与雷同对");
  lines.push("- [ ] 第一次回复被拒不等于终局：记录 case ID 与回复时间，按平台流程升级并重复提交证据");
  lines.push("- [ ] 全程只陈述信号与事实（“同一天新增 8 条 1 星、为基线 X 倍、其中 N 组文本雷同”），不写“已证实假评”");
  lines.push("");
  return lines.join("\n");
}
