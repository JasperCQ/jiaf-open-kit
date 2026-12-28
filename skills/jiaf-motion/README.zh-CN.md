# jiaf-motion

[English](./README.md) | 简体中文

一个有主见、**引擎无关的 AI 动效与空间视频制作 Agent Skill**：用「专业定量物理底座 + 4 种空间运镜语法 + 8 大视觉世界风格卡 + 用户主导的个人动效审美库 + 零依赖确定性渲染与体检双脚本」，彻底根治“固定底色清屏弹字 PPT”问题。

与同仓 [`jiaf-ui`](../jiaf-ui/) 组成姊妹开源套件（`JasperCQ/jiaf-open-kit`）。

## 为什么做这个 Skill

普通 AI 生成的动效或口播插片之所以“一眼 PPT 味”，根因不是缺动画，而是底层沿用了 **2D 幻灯片思维**（纯平底色 → 清屏 → 居中弹字 → 再清屏），再堆满廉价的“网页壳子（Page Chrome）”：角落小标、`02 / SPEAK` 章节计数器、假进度条、千篇一律的毛玻璃卡片与长时间静止死帧。

**`jiaf-motion`** 从结构与工程门禁两层彻底解决：

- **空间运镜是一等公民**：哪怕 5–30 秒的口播插片，也默认采用连续空间叙事（**无限画布运镜 / 2.5D 景深拼贴舞台 / 对象连续变形 / 3D 机位穿梭**），拒绝静态清屏翻页。
- **出厂自带专业定量物理底座（`references/craft-physics.md`）**：基于 4,288 条专业真实动作规律——10–12 帧入场 / 13–14 帧退场、落地 58% 减速 / 离场 37% 加速、位移 vs 淡入 6:1、96% 动势硬切、绝不从 0 缩放、CTA 6 帧、视觉领先口播 0.2s、单幕一色与 10 条反 Page Chrome 红线，跨风格开箱即用。
- **「用途」与「风格与空间」彻底解耦**：6 类叙事用途（`references/formats.md`）自由搭配 8 大热门视觉世界家族（`references/styles/INDEX.md` + 8 份 40–60 行按需加载风格契约卡）。方向未定时，先用 `--still` **真代码渲染 3 张反差明显的风格关键帧**，直觉拍板后再动工。
- **用户主导的个人动效审美库（`~/.jiaf-motion/`）**：本仓库**零作者私有案例与硬编码路径**，首次使用自动从 `templates/` 初始化空库。随时丢入喜欢的视频做连续帧拆片入库，也可按需开启可选的**「每日 3 动效投喂」**（2 条实战 UP 主包装 + 1 条专业动效设计，默认关闭）。
- **引擎无关（方案 A）+ 零 npm 依赖双脚本**：无缝指导 **Remotion** / **HyperFrames** 既有项目，也自带轻量零依赖默认管线：
  - `scripts/motion-render.mjs`：Chrome CDP + FFmpeg 逐帧确定性渲染，支持 `window.__seek(t)`（兼容 GSAP）、`--poster-time` 烘焙 Frame 0 封面帧、`--alpha prores|webm` 输出透明通道（供剪映 / Screen Studio 叠加）及 `--still` 出风格静帧。
  - `scripts/motion-audit.mjs`：DOM 去 PPT 味门禁（`C1–C7`、`D1`、`P1`、`T1`、`V1–V5`、`O1`，支持 `[data-ui="captured"]` 豁免真实产品截图）+ 转场交界帧联系表 `contact-sheet.png` + FFmpeg 视频帧级体检（时长/帧率、连续静止死帧 `>3` 帧告警、结尾干晾 `>1.4s` 告警、Frame 0 非黑屏封面校验）。

## 前置依赖

- **Node.js 与 npm**（用于 `npx skills add` 安装）
- **Node.js 22+**、本机 **Chrome / Chromium**（可用 `MOTION_CHROME` 指定路径）以及系统 `PATH` 中的 **FFmpeg / FFprobe**（用于运行渲染与体检脚本）
- 核心方法论、风格卡与个人模板**零第三方 npm 依赖、无需付费 API**。

## 安装方式

### 方式一：发给你的 AI Agent 自动安装（推荐）

> 请帮我运行 `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion` 安装 `jiaf-motion` Skill，确认发现成功，在 `~/.jiaf-motion/` 尚不存在时自动从 `templates/` 初始化我的个人动效空审美库，并运行 `node <skill_dir>/scripts/motion-render.mjs --help` 与 `node <skill_dir>/scripts/motion-audit.mjs --help` 确认本机 Chrome 与 FFmpeg 工具链可用——除非我明确要求，不要创建任何定时任务。

### 方式二：终端命令安装

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion
```

## 自然语言使用示例

- **口播空间插片（路由 2）**：*“用 `jiaf-motion` 给这段口播逐字稿做一条 12 秒 16:9 空间讲解插片，采用「纸艺拼贴 / 2.5D 景深舞台」风格，先锁 1 页 `MOTION-BRIEF.md`，跑通 `motion-audit.mjs` 后导出 MP4 预览和透明通道 ProRes 4444 叠加素材。”*
- **方向未定的发布短片探索（路由 3）**：*“用 `jiaf-motion` 策划一条 20 秒开发者工具发布短片——先跨 3 个视觉家族用 `--still` 真代码渲染 3 张风格关键帧让我挑，再进入完整时间轴。”*
- **局部 4 步快修（路由 1）**：*“用 `jiaf-motion` 对 `./scene.html` 做局部微调：只把 2.0s–3.5s 的推镜放慢 20%，修掉 3.2s 的标签重叠，不要动其他镜头和总时长，改完局部复检并重渲。”*
- **体检已有动效源码或成品视频**：*“用 `jiaf-motion` 的 `motion-audit.mjs` 检查 `./scene.html` 和 `--video ./output.mp4`，生成 `contact-sheet.png` 联系表，列出所有 PPT 味规则命中项、死帧和 Frame 0 问题。”*
- **案例拆片与每日 3 动效**：*“用 `jiaf-motion` 对这条动效参考视频做连续帧拆解，沉淀到我的 `~/.jiaf-motion/` 审美库。”* / *“帮我开启 `jiaf-motion` 的可选每日 3 动效投喂。”*

## 安装与运行能力边界

安装本 Skill 仅会把规范文档、风格卡、干净模板与零依赖脚本写入你的本地 Skill 目录：

| 能力 | 所需条件 | 说明 |
| :--- | :--- | :--- |
| 核心方法论、6 用途、8 风格卡、`MOTION-BRIEF.md` | 无 | 任意单宿主即刻可用，兼容原生 HTML、Remotion 与 HyperFrames |
| 确定性渲染（`scripts/motion-render.mjs`） | **Node.js 22+**、本机 **Chrome/Chromium**（`MOTION_CHROME`）、**FFmpeg** | 零 npm 依赖；支持 MP4、Frame 0 封面烘焙、透明通道与 `--still` 静帧 |
| 确定性体检（`scripts/motion-audit.mjs`） | **Node.js 22+**、本机 **Chrome/Chromium**、**FFmpeg / FFprobe** | 退出码：`0` 通过、`1` 未通过、`2` 参数错误；属于客观门禁线索，不替代最终人眼审美 |
| 参考视频拆片与每日 3 动效投喂 | 宿主浏览器工具 + 本机 FFmpeg | 默认关闭（Opt-In），绝不未经同意创建定时任务或触发付费调用 |

## 目录结构

```text
jiaf-motion/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                           # 总控路由、首次引导、MOTION-BRIEF 与验收边界
├── references/
│   ├── formats.md                     # 6 类解耦用途结构与真实素材清单
│   ├── craft-physics.md               # 出厂定量物理底座（4,288 动作规律）与 10 条反 PPT 红线
│   ├── case-library.md                # ~/.jiaf-motion/ 4 步注入链路与连续帧拆片法
│   ├── daily-curation.md              # 可选「每日 3 动效投喂」（默认关闭）
│   ├── engines.md                     # 方案 A：零依赖 __seek(t) + Remotion / HyperFrames 兼容
│   ├── review.md                      # 双脚本确定性体检 + 交界联系表 + 全新上下文三轴盲评
│   ├── sources.md                     # 开源项目灵感致谢与独立编写边界声明
│   └── styles/
│       ├── INDEX.md                   # 8 大视觉世界 + 4 种空间运镜 + 1 页 MOTION-BRIEF 模板
│       ├── hand-drawn-sketch.md       # 1. 手绘涂鸦 / 速写板书
│       ├── paper-collage.md           # 2. 纸艺拼贴 / 纪实调查
│       ├── pixel-retro.md             # 3. 像素 / 复古游戏 / CRT
│       ├── diorama-stopmotion.md      # 4. 立体微缩 / 定格手作 / 3D 世界
│       ├── vector-comic.md            # 5. 扁平矢量科普 / 漫画波普
│       ├── spatial-diagram.md         # 6. 空间图解 / 地图与动态模拟
│       ├── cinema-evidence.md         # 7. 电影宽银幕 / 仪器实证 / 实验材质
│       └── living-screencast.md       # 8. 活体实机空间（科技/产品专用）
├── scripts/
│   ├── _cdp.mjs                       # 零依赖本机 Chrome/Chromium CDP 轻封装
│   ├── motion-render.mjs              # 确定性逐帧渲染器（MP4 / 封面烘焙 / 透明通道 / 静帧）
│   └── motion-audit.mjs               # DOM 去 PPT 味门禁 + 交界联系表 + FFmpeg 视频帧级体检
├── templates/                         # 首次初始化复制到 ~/.jiaf-motion/ 的干净空白模板
│   ├── motion-profile.md
│   ├── case-library.md
│   ├── case-card.md
│   └── daily-history.json
└── tests/
    ├── smoke-test.mjs                 # 离线端到端自测（体检 + 渲染 + 视频校验）
    ├── test_jiaf_motion.py            # 仓库自检单元测试（目录结构、脱敏与规范检查）
    └── fixtures/
        ├── slop-ppt.html              # 反面 PPT 味夹具（预期 FAIL）
        └── spatial-canvas.html        # 6 秒 2.5D 空间运镜夹具（预期 PASS）
```

## 本地验证与开源协议

运行快速结构与脱敏单元测试（Python 3.9+，零依赖）：

```bash
python3 -m unittest discover -s skills/jiaf-motion/tests
```

运行完整离线端到端渲染与体检自测（需 Node 22+、Chrome/Chromium、FFmpeg）：

```bash
node skills/jiaf-motion/tests/smoke-test.mjs
```

采用 [MIT License](./LICENSE) 开源。
