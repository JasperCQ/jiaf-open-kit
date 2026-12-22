# 方法来源与采纳边界

本 Skill 独立编写，不依赖第三方 UI 脚本，也不采纳一刀切的样式黑名单。以下记录核心方法论的公开灵感来源及 `jiaf-ui` 的适配边界：

- **Oil UI**（<https://github.com/oil-oil/oil-ui>）：启发了“产品任务 → 设计决策 → 实现 → 视觉与交互证据反馈”的闭环结构。`jiaf-ui` 独立编写，不依赖 Oil UI 脚本，不采用其主观样式禁令清单。
- **Anshu Chimala**, *How to turn your AI into a world-class designer*, Lenny's Newsletter（<https://www.lennysnewsletter.com/p/how-to-turn-your-ai-into-a-world>）：参考了公开可见部分的核心启发——大胆发散后再收敛、引导用户建立个人审美判断、用视觉基准做独立评审、让高质量主视觉承担叙事，以及先丰富后减法。来源文章属于经验性工作流分享，不构成普遍成立的实验证明；本 Skill 中针对“AI 味”的可观察缺陷拆解属于 `jiaf-ui` 自身的适配。
- **Sakana AI**, *String Seed of Thought*（<https://pub.sakana.ai/ssot/>）：启发了打破输出趋同的随机种子发散思路。需区分原始论文中的模型内字符串种子与外部脚本/shell 生成随机种子的工程改编；随机种子仅作可选发散辅助，不保证审美优劣或复现唯一性。

## `jiaf-ui` 的独立工程与流程设计

- **三类任务路由与双宿主协同**（`dual-host-workflow.md`）：单宿主默认开箱即用；可选区分类型一（创意探索）、类型二（SaaS 工作台）与类型三（品牌落地页）的轻量交接与跨模型盲评。
- **锁定概念保真 + 有界 3 轮 A/B 盲评**（`review.md`）：同时提供已选视觉目标与固定条件的前后版本，隔离实现过程与历史分数；保真、审美与可用性三轴分报告，硬上限 3 轮防止死循环。
- **零门槛个人审美库与可选每日 3 站积累**（`case-library.md`、`daily-curation.md`）：由 Agent 自动从干净模板初始化用户自有库，严格区分“用户亲眼认可”与“AI 形式推断”，且每日自动化坚持 Opt-In 原则。
- **非审美操作流清单与零依赖预检脚本**（`ux-flow.md`、`scripts/ui-audit.mjs`）：以终点、原路、必要决定、诚实状态、失败恢复与按损失排序为核心；`ui-audit.mjs` 仅基于 Node.js 内置 API 与 Chrome DevTools Protocol 独立编写，零 npm 依赖。
