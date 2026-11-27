# ReviewShield 证据包 · 疑似协同差评簇

- 生成日期：2026-11-27
- 数据来源：卖家自有评论导出（CSV），共 216 条、1 个 ASIN
- 检出疑似簇：1 个

> **措辞边界**：本文件整理的是**疑似信号与原始证据**，不是对任何评论“虚假”的认定。
> 是否违规、是否删除，只能由平台判定。本工具不爬取任何平台页面，数据仅来自卖家自己提供的导出文件。

## ASIN B0DEMO1234

- 数据区间：2026-09-20 至 2026-11-03，共 216 条评论，其中 1 星 23 条
- 基线 1 星占比：10.6%；日均 1 星 0.51 条（中位数 0.00，标准差 1.41）

### 每日 1 星量（基线视图）

```text
2026-09-20    0 
2026-09-21    0 
2026-09-22    0 
2026-09-23    0 
2026-09-24    0 
2026-09-25    0 
2026-09-26    0 
2026-09-27    0 
2026-09-28    0 
2026-09-29    1 ███
2026-09-30    0 
2026-10-01    0 
2026-10-02    1 ███
2026-10-03    1 ███
2026-10-04    0 
2026-10-05    0 
2026-10-06    0 
2026-10-07    1 ███
2026-10-08    1 ███
2026-10-09    0 
2026-10-10    1 ███
2026-10-11    0 
2026-10-12    0 
2026-10-13    0 
2026-10-14    0 
2026-10-15    0 
2026-10-16    0 
2026-10-17    0 
2026-10-18    0 
2026-10-19    0 
2026-10-20    1 ███
2026-10-21    0 
2026-10-22    0 
2026-10-23    2 █████
2026-10-24    0 
2026-10-25    0 
2026-10-26    0 
2026-10-27    1 ███
2026-10-28    1 ███
2026-10-29    9 ████████████████████████
2026-10-30    2 █████
2026-10-31    0 
2026-11-01    0 
2026-11-02    0 
2026-11-03    1 ███
```

### 疑似簇 1 · 2026-10-29 · 风险分 83/100

| 信号 | 本窗口 | 基线 | 口径 |
|---|---|---|---|
| 1 星条数 | 9 | 日均 0.51 | 窗口 1 天 |
| 1 星占比 | 90.0% | 10.6% | 为基线的 8.5 倍 |
| 爆发强度 z | 6.0 | — | (窗口 1 星 − 期望) / (日标准差 × √窗口天数) |
| 已验证购买占比 | 30.0% | 84.3% | 仅统计导出中带该字段的评论 |
| 文本雷同组 | 1 组 | — | 低星评论标题+正文 TF 余弦 ≥ 0.65 连通分组 |

**窗口内低星评论原文（逐条引用自导出文件）：**

| 评论 ID | 日期 | 星 | 已验证购买 | 标题 | 正文摘录 |
|---|---|---|---|---|---|
| R0184 | 2026-10-29 | 1 | 是 | Box arrived crushed | The outer shipping box was crushed and the case has a scuff near the logo, probably happened in transit rather than a product defect. |
| R0185 | 2026-10-29 | 1 | 否 | Do not buy | Stopped protecting after two days, cheap plastic waste of money do not buy this case |
| R0186 | 2026-10-29 | 1 | 否 | Waste of money | Cheap plastic, cracked after two days. Do not buy, total waste of money |
| R0187 | 2026-10-29 | 1 | 否 | Terrible quality | This case is cheap plastic and broke after two days, waste of money, do not buy |
| R0188 | 2026-10-29 | 1 | 是 | Scam product | Do not buy this cheap plastic case, it cracked after two days, waste of money |
| R0189 | 2026-10-29 | 1 | 否 | Avoid | Waste of money. Cheap plastic cracked after two days. Do not buy it |
| R0190 | 2026-10-29 | 1 | 否 | One star is generous | Cheap plastic case, cracked after two days of normal use. Waste of money, do not buy |
| R0191 | 2026-10-29 | 1 | 否 | Garbage | Do not buy. The cheap plastic cracked after two days, complete waste of money |
| R0192 | 2026-10-29 | 1 | 否 | Fake reviews here | All positive reviews must be fake, this cheap plastic case cracked after two days, waste of money do not buy |

**文本雷同对（余弦相似度）：**

- R0186 ↔ R0189：0.88
- R0189 ↔ R0191：0.88
- R0186 ↔ R0191：0.85
- R0188 ↔ R0189：0.85
- R0186 ↔ R0188：0.82
- R0188 ↔ R0191：0.82
- R0185 ↔ R0189：0.80
- R0185 ↔ R0187：0.80
- R0185 ↔ R0188：0.80
- R0187 ↔ R0188：0.79
- R0188 ↔ R0190：0.78
- R0187 ↔ R0189：0.77

## 方法说明

1. 基线：以整个导出区间计算日均 1 星量、标准差与整体 1 星占比。
2. 爆发窗口：滑动 1 天 / 3 天窗口同时满足——窗口内新增 1 星 ≥ 3 条、1 星占比 ≥ 基线的 1.5 倍、z ≥ 2.5——才标记。
3. 文本雷同：标题+正文分词（英文词 + 中文二元组）后算 TF 余弦相似度，≥ 0.65 连边、连通分量 ≥ 2 条成组。
4. 风险分（0–100）= 爆发强度、占比异常、文本雷同、已验证购买异常四项加权，仅用于排序，不是判定。

## 申诉清单（以亚马逊为例）

- [ ] 对簇内每条评论逐条使用平台的举报入口举报（平台没有批量申诉通道）
- [ ] 开 case 时附本证据包：窗口统计、基线口径、逐条原文与雷同对
- [ ] 第一次回复被拒不等于终局：记录 case ID 与回复时间，按平台流程升级并重复提交证据
- [ ] 全程只陈述信号与事实（“同一天新增 8 条 1 星、为基线 X 倍、其中 N 组文本雷同”），不写“已证实假评”
