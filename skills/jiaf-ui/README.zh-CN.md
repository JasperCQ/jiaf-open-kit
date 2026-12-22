# jiaf-ui

[English](./README.md) | 简体中文

一个有主见的通用 UI/UX 设计与工程实现 Agent Skill，适用于网页应用、品牌落地页、SaaS 工作台、多方向视觉探索、按图还原，以及有界视觉与交互评审。

## 为什么做这个 Skill（与通用黑名单类 UI Skill 的区别）

市面上很多 UI 提示词喜欢写死一刀切黑名单（“禁止渐变、禁止紫色、禁止卡片”），结果依然千篇一律。**`jiaf-ui`** 采用另一套经实战验证的工作流：

- **大胆探索，而不是安全模板**：方向未定时，先给 8–12 个故意省略细节、有画面感的大胆意象，让你不需要先懂设计术语就能靠直觉表态，再收敛到 2–3 个同内容可视预览。
- **用户主导的个人审美库（干净空库起步）**：本仓库**不包含作者任何私有案例或个人路径**。首次使用时，Agent 会自动从 `templates/` 为你初始化干净的个人审美目录（默认 `~/.jiaf-ui/` 或项目内 `.jiaf-ui/`）。你可以随时随手丢喜欢的网站链接入库，也可按需开启可选的**「每日 3 站审美推荐」**自动化。
- **三类任务路由（单宿主开箱即用 / 双宿主可选协同）**：
  - 默认**单宿主模式**，任意单个 AI 编程 Agent 均可完整运行。
  - 若你具备双宿主环境（如 Antigravity / Gemini 负责创意探索与盲评 + Codex CLI 负责单线程工程实现，可选搭配 [`jiaf-codex-commander`](../jiaf-codex-commander/)），按**类型一（创意探索）**、**类型二（SaaS 工作台）**、**类型三（品牌落地页）**轻量交接，避免无效拉扯。
- **选定概念严格保真 + 全新上下文有界评审（最多 3 轮）**：用户选中的概念稿会成为明确的验收目标，不再被退化为“灵感参考”。视觉评审在全新上下文中进行（隔离构建过程与辩护），分轴报告**保真 / 审美 / 可用性**，自动迭代硬上限 **3 轮**。
- **视觉减法与文案共创**：视觉成形后先删掉图像已表达清楚的重复文字和干扰装饰，再标出少量关键标题与行动按钮和你一起共创微调。
- **零依赖确定性浏览器预检（`scripts/ui-audit.mjs`）**：仅用 Node.js 内置能力与 Chrome DevTools Protocol，输出桌面/移动双视口截图、60 步 Tab 键盘焦点走查、CLS、对比度、溢出与交互线索。

## 前置依赖

- **Node.js 与 npm**（用于 `npx skills add` 安装）
- 核心 UI/UX 设计方法论、模板与单宿主流程**无需任何额外依赖、商业工具或付费 API**。

## 安装方式

### 方式一：发给你的 AI Agent 自动安装（推荐）

> 请帮我运行 `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui` 安装 `jiaf-ui` Skill，确认发现成功，并在 `~/.jiaf-ui/` 尚不存在时自动从它的 `templates/` 初始化我的个人空审美库，顺便运行 `node <skill_dir>/scripts/ui-audit.mjs --help` 确认脚本可用——除非我明确要求，不要创建任何定时任务。

### 方式二：终端命令安装

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui
```

## 自然语言使用示例

- **风格探索（类型一）**：*“用 `jiaf-ui` 帮我探索个人网站的设计方向，先给 10 个大胆、有明显差异的意象，等我挑完再做预览，别急着写完整应用。”*
- **品牌落地页（类型三）**：*“用 `jiaf-ui` 设计并实现我们开发者工具的品牌官网，先锁定主视觉与设计身份，实现后做一次视觉减法，再带我共创主标题和按钮文案。”*
- **SaaS 工作台（类型二）**：*“用 `jiaf-ui` 改版账单与用量控制台——先整理 1 页精简 `DESIGN.md` 和视图/状态清单，补全真实交互状态，并在桌面与移动端验证。”*
- **确定性 UX 预检**：*“用 `jiaf-ui` 的 `ui-audit.mjs` 检查 `./dist/index.html`（`--size desktop,mobile --audit`），顺便按核心表单流程走查，按用户损失排出前 3 个问题。”*
- **个人审美库与每日推荐**：*“用 `jiaf-ui` 实际打开看看 `https://example.com`，帮我收进个人审美库——我喜欢它的字体层级和排版，但不喜欢这个配色。”* / *“帮我配置 `jiaf-ui` 的可选每日 3 站审美推荐。”*

## 安装与可选运行能力的区别

安装本 Skill 只会把设计规范、干净模板和 `scripts/ui-audit.mjs` 放入你的本地 Skill 目录。以下扩展能力按需依赖本地环境：

| 能力 | 所需条件 | 说明 |
| :--- | :--- | :--- |
| 核心 UI/UX 方法论与个人模板 | 无 | 单宿主开箱即用，不依赖外部服务 |
| 确定性浏览器预检（`scripts/ui-audit.mjs`） | **Node.js 22+** 与本机 **Chrome/Chromium**（或设置 `UI_AUDIT_CHROME`） | 零 npm 依赖；提供可复核规则线索，不等同于完整无障碍认证或审美打分 |
| 实时网页看图与每日 3 站审美推荐 | 宿主具备任意浏览器自动化工具 | 默认关闭（Opt-In），仅在用户明确同意后配置定时任务 |
| 双宿主协同（创意/盲评 + 工程执行） | 可选搭配第二个执行宿主（如 [`jiaf-codex-commander`](../jiaf-codex-commander/)） | 可选项；默认单宿主模式即可走通全流程 |

> 浏览器登录态、定时任务开关、是否调用付费生图/视频服务以及对外发布，均始终由你亲自把关。

## 目录结构

```text
jiaf-ui/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                           # 核心路由、首次引导与评审协议
├── references/
│   ├── case-library.md                # 用户参与维护的视觉案例库方法
│   ├── daily-curation.md              # 可选每日 3 站审美推荐与宿主定时配置指南
│   ├── design.md                      # 从产品任务到保真实现与文案共创
│   ├── dual-host-workflow.md          # 三类任务路由与可选双宿主协同规范
│   ├── exploration.md                 # 意象发散到代表性预览收敛
│   ├── review.md                      # 按风险验证、确定性预检与 3 轮 A/B 盲评
│   ├── sources.md                     # 公开灵感来源与独立边界说明
│   └── ux-flow.md                     # 非审美操作流走查清单
├── scripts/
│   └── ui-audit.mjs                   # 零依赖 Node 22+ / CDP 浏览器 UX 预检脚本
├── templates/
│   ├── case-card.md                   # 单站案例卡标准模板
│   ├── case-library.md                # 干净空白案例索引模板
│   ├── daily-history.json             # 干净空白去重历史模板
│   └── style-profile.md               # 三层个人品味档案模板
└── tests/
    └── test_jiaf_ui.py                # 本地单元测试（不调用模型与网络）
```

## 本地自检与开源协议

运行本地单元测试（Python 3.9+，零第三方依赖，不消耗模型额度、不访问网络）：

```bash
python3 -m unittest discover -s skills/jiaf-ui/tests
```

采用 [MIT License](./LICENSE) 开源。
