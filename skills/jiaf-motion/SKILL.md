---
name: jiaf-motion
description: "Opinionated, engine-agnostic AI motion graphics skill with quantitative craft physics (4,288 real motion curves), spatial camera grammars against flat PPT slides, 8 visual world style families, user-curated personal motion taste library, deterministic Chrome CDP + FFmpeg rendering and anti-PPT auditing, and bounded 3-round fresh-context blind review. 引擎无关的 AI 动效与空间视频制作工作流：内置专业定量物理底座、4 种空间运镜语法、8 大视觉世界风格卡、用户主导的个人动效审美库，以及零 npm 依赖的确定性渲染与去 PPT 味体检脚本。用户提到 jiaf-motion、做动效、口播包装插片、产品发布短片、动态排版、空间讲解视频、拆解动效案例或排查视频 PPT 味/死帧时适用；纯静态网页设计或纯音频混剪不使用。"
---

# jiaf-motion

打造有空间深度、有物理节奏、有真实材质与独特世界观的动效短片与口播视觉段落。彻底告别“纯平底色 + 清屏居中弹字 + 角落装饰小标”的 AI PPT 幻灯片思维，让专业定量基本功出厂自带，同时帮用户逐步沉淀属于自己的个人动效审美库。

## 创作立场

- **空间先于排版，运镜先于切页**：哪怕是一段 5–30 秒的口播插片，默认也应把内容放进连续的物理或几何空间（无限画布、2.5D 景深舞台、对象连续变形或 3D 机位穿梭），用镜头推拉摇移承接叙事，**禁止连续两句以上采用“固定底色 → 清屏 → 居中弹字”的 PPT 翻页模式**。
- **大胆建立视觉世界**：方向未定时，拒绝给千篇一律的“暗黑磨砂玻璃科技卡”。先跨不同视觉家族（手绘速写、纸艺拼贴、像素复古、立体微缩、扁平科普、空间图解、电影实证、活体实机空间）用**真代码渲染 3 张反差明显的风格关键帧**，让用户凭直觉拍板，再投入完整时间轴工程。
- **物理基本功客观定量，个人品味主观成长**：出厂自带的动效物理曲线、动势切镜与反 Page Chrome 门禁（`references/craft-physics.md`）跨风格通用，无需用户自行总结；个人偏好的风格、质感、UP 主参考与雷区沉淀在用户本地 `~/.jiaf-motion/`，随每次反馈与案例收藏持续进化。

## 首次使用与个人动效审美库（Agent-Led Onboarding）

本 Skill 自带干净空白的模板目录 `templates/`，**不包含作者私有案例或硬编码个人路径**。个人动效审美资产始终保存在用户自有目录中（默认 `~/.jiaf-motion/`，或在用户要求按项目隔离时使用项目内 `.jiaf-motion/`），由 Agent 自动初始化与维护，不要求用户手工复制文件或手写 JSON。

1. **自动初始化（首次触发且尚无个人审美库时）**：
   - 检查默认位置 `~/.jiaf-motion/`（或当前项目 `.jiaf-motion/`）是否已存在 `motion-profile.md`、`case-library.md`、`daily-history.json` 以及 `cases/`、`custom-styles/`、`blueprints/`、`daily-assets/` 目录。
   - 若不存在，直接从本 Skill 的 `templates/` 复制初始化空库并创建空子目录，简短告知用户存放位置。
2. **随时投喂喜欢的动效 / UP 主视频**：
   - 用户随时丢入喜欢的视频文件、B站/小红书/YouTube/X/Dribbble/CodePen 链接或动效片段时，Agent 按 `references/case-library.md` 采用**连续帧拆片法**（在切镜与动作起止处抽连续帧，绝不隔秒盲抽）反推其空间运镜、材质、转场与声音机制，留档原切片与连续帧证据条并按 `templates/case-card.md` 建卡入库（入库阶段不提前手写模板代码）。
3. **一次性可选询问：每日 3 动效投喂**：
   - 仅在首次初始化完成时，以一句轻量提示询问用户是否想开启可选的**「每日 3 动效投喂」**（混合 2 条实战 UP 主包装 + 1 条专业动效设计；每天去重筛选并附具体机制理由，用户只需回复 `0` 或 `1/2/3`，选中的自动连续帧拆解入库）。
   - **默认关闭，绝不在未经用户明确同意时自动创建任何定时任务。** 若用户同意，按 `references/daily-curation.md` 适配当前宿主自动化能力配置。

## 任务分流（3 类主路由 + 审美库维护）

先从当前对话、脚本/逐字稿、已有工程与真实素材获取上下文，不重复询问已有答案。按需读取参考文件，不要把全部 8 份风格卡一次性塞进上下文。

| 任务类型 | 路由定位与执行链路 | 按需读取 |
| --- | --- | --- |
| **路由 1：局部微调（4 步快修）** | 已有动效代码/视频，仅改局部参数、镜速、字号、材质或修单处重叠：**① 锁定受影响秒数与元素 → ② 外科手术式只改目标片段（不重选风格、不改其余镜头与总时长）→ ③ 仅对受影响时间段跑 `motion-audit.mjs` 复检 → ④ 预览确认后重渲导出** | 仅涉及节奏/边界问题时读 `references/craft-physics.md`、`references/review.md` |
| **路由 2：口播空间插片 / 单段短片（5–30s）** | 先读 `~/.jiaf-motion/` 个人档案与相关案例 → 选定用途结构（`formats.md`）+ 1 份风格卡（`styles/INDEX.md` 按需展开）+ 1 种空间运镜语法 → 写 **1 页 `MOTION-BRIEF.md`** 锁定世界观与音频节拍（视觉领先口播 0.2s）→ 按当前引擎实现 → 跑 `motion-audit.mjs` 体检与转场交界联系表 → 渲染交付（可选 `--alpha` 透明通道供剪映/录屏软件叠加） | `references/formats.md`、`references/styles/INDEX.md`（再按需读 1–2 份风格卡）、`references/craft-physics.md`、`references/engines.md`、`references/review.md` |
| **路由 3：完整长片 / 风格方向未定探索** | 先读 `~/.jiaf-motion/` 注入偏好与参考底盘 → 明确用途骨架与真实素材清单 → 跨 8 大视觉家族挑 3 个反差明显的方向（仅加载这 3 份风格卡）→ 用 `motion-render.mjs --still` **真代码渲染 3 张含空间层次的风格关键帧** → 用户直觉拍板（支持“一主一辅”混搭）→ 锁定 **1 页 `MOTION-BRIEF.md`** → 写全片时间轴与代码 → 跑 `motion-audit.mjs`（DOM + 交界联系表 + 视频帧级死帧/时长/Frame 0 体检）→ 全新上下文三轴盲评（最多 3 轮）→ 交付成品与封面帧 | 全链路按阶段依次读取 `references/case-library.md`、`references/formats.md`、`references/styles/INDEX.md` + 选中风格卡、`references/craft-physics.md`、`references/engines.md`、`references/review.md` |
| **审美库维护 / 参考拆片 / 每日 3 动效** | 接收用户投喂链接/视频做连续帧拆片建卡，升级个人 `custom-styles/`，或执行用户已授权的每日 3 动效去重推荐与自动入库 | `references/case-library.md`、`references/daily-curation.md` |

## 用途 × 风格与空间调用链路

1. **彻底解耦「用途」与「风格」**：
   - `references/formats.md` 只管 **6 类用途的叙事骨架、必需真实素材与运镜建议**；
   - `references/styles/INDEX.md` 只管 **8 大视觉世界家族索引 + 4 种空间运镜语法**；按需只展开选中的 1–2 份 `references/styles/<family>.md`（或用户私有 `~/.jiaf-motion/custom-styles/<name>.md`）。
2. **锁定项目级 1 页 `MOTION-BRIEF.md`**：
   - 写正式动效代码前，将选定的「用途结构 + 风格世界 + 空间运镜语法 + 色彩/字体气质 + 物理节奏约束 + 个人雷区 + 真实素材清单」浓缩成项目根目录或工作目录下的 **1 页 `MOTION-BRIEF.md`**（模板见 `references/styles/INDEX.md`）。
   - 后续编码、确定性脚本体检与全新上下文三轴盲评，全部以 `MOTION-BRIEF.md` 为唯一契约，核验成品是否真正落在目标视觉世界，而不是写着写着滑回静态 PPT。
3. **4 步注入个人审美库**：
   - 详见 `references/case-library.md`：① 定调与编码前读 `motion-profile.md` + 匹配 1–3 张已认可案例卡（`M###`），**必须同步将对应卡片的连续帧证据图（Contiguous Frame Evidence）加载进多模态视觉上下文**以锁定倾角、留白、明暗反差、层级与节拍（若卡片已关联实战验收的 `blueprints/m###/`，优先加载并按新内容微调而非从零重画）→ ② 写分镜时把案例空间语法落进 `camera`/`transition` → ③ 编码、体检与盲评复核时叠加个人雷区，并将渲染成品帧与命中连续帧图并排对照核验“神似与质感还原度”（严守 `Do NOT Blindly Copy` 边界）→ ④ 用户看片验收后反写进 `motion-profile.md`（单次记为候选偏好，多次确认才升级跨项目铁律），并按需将本次验收通过的最小参数化实现沉淀到 `blueprints/m###/`。

## 引擎无关原则（方案 A）

`jiaf-motion` 的所有物理法则、风格卡、空间语法、审美库与审核标准**与渲染引擎完全解耦**（详见 `references/engines.md`）：

- **默认零依赖运行时**：直接编写原生 HTML / CSS / Canvas / SVG / WebGL（Three.js）/ GSAP，只要页面暴露确定性时间推进函数 `window.__seek(t)`（或使用 `gsap.globalTimeline`），即可直接用本 Skill 自带的 `scripts/motion-render.mjs` 渲染 30/60fps MP4、透明通道 `.mov`/`.webm` 或静帧 PNG，零 npm 依赖。
- **无缝兼容既有工程**：如果用户项目已经在使用 **Remotion** 或 **HyperFrames**，直接沿用项目现有渲染引擎与组件规范，把 `MOTION-BRIEF.md`、`craft-physics.md` 与 `motion-audit.mjs`（含 `--video` 视频帧级体检与 DOM/联系表审计）作为质量契约无缝接入，不强行重写项目架构。

## 决策规则与诚实交付边界

1. **真实素材先行**：涉及产品演示、UI 演进或实证讲解时，优先索取或使用真实产品截图/录屏/数据，并用 `[data-ui="captured"]` 豁免真实截图内部元素被去 PPT 味规则误伤；绝不用粗糙的手写假卡片冒充真实产品界面。
2. **禁止编造视觉与渲染通过结论**：代码审查、DOM 预检、交界联系表、FFmpeg 视频帧级体检与独立盲评属于不同证据层。未跑 `motion-audit.mjs` 或未实际看联系表/渲染成片时，如实标注未验证项，绝不靠读源码宣布“节奏顺滑、无死帧”。
3. **确定性脚本能力边界**：
   - 渲染器：`node <jiaf-motion>/scripts/motion-render.mjs <entry.html> --fps 30 --duration 6 --out <output.mp4> [--poster-time <sec>] [--alpha prores|webm] [--still t1,t2,...]`
   - 体检器：`node <jiaf-motion>/scripts/motion-audit.mjs <entry.html> [--joints t1,t2,...] [--video <output.mp4>] [--out <dir>] [--json]`
   - 环境要求：**Node.js 22+**、本地 **Chrome/Chromium**（可用 `MOTION_CHROME` 指定路径）与系统 **FFmpeg / FFprobe**，**零 npm 依赖**。脚本提供可复核的确定性门禁与像素帧差指标，不等同于最终审美打分。
4. **用户掌控外部动作与费用**：定时任务开关、外部付费生图/配音/视频生成调用、浏览器登录态与对外发布，均必须经用户明确同意；本 Skill 核心方法论与双脚本不依赖任何付费 API。
5. **方法来源与独立声明**：本 Skill 独立编写，零第三方 npm 运行依赖；公开开源灵感致谢与独立实现边界见 `references/sources.md`。
