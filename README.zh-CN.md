# jiaf-open-kit

[English](./README.md) | 简体中文

[JasperCQ](https://github.com/JasperCQ) 维护的公开开源合集，收录干净、开箱即用的 **Agent Skills** 与 AI 工作流小工具。

`skills/` 下的每个 Skill 均支持通过 `npx skills add` 独立安装，并默认采用**由 Agent 引导的首次使用体验**——无需手动拷贝目录、无需改写本机绝对路径、无需手写 JSON。

---

## 收录清单

### Agent Skills（`skills/`）

| Skill | 能力简介 | 详细说明 |
| :--- | :--- | :--- |
| [`jiaf-codex-commander`](./skills/jiaf-codex-commander/) | 让任意交互式宿主 Agent（Google Antigravity、Claude Code、Cursor 等）作为**指挥官（Commander）**，通过轻量 CLI 协议调度本地 **Codex CLI** 执行复杂工程任务。内置难度分档、严格 5 字段 JSON 回执、Token 与缓存命中统计、基于会话续接的最多 2 轮自动返工，以及 4 条审批红线。 | [中文](./skills/jiaf-codex-commander/README.zh-CN.md) · [EN](./skills/jiaf-codex-commander/README.md) |

### 独立开源项目（`projects/`）

后续非 Skill 形态的独立开源工具与代码项目将陆续沉淀在 [`projects/`](./projects/) 目录下。

---

## 快速开始：安装 `jiaf-codex-commander`

### 前置依赖

- **Node.js 与 npm**（用于执行 `npx skills add` 安装）
- **Python 3.9+**（仅使用标准库，零第三方依赖）
- **本地 Codex CLI**：已在本机安装并完成登录鉴权（终端可正常运行 `codex --version`）

### 方式一：复制给你的 AI Agent 一键安装（推荐）

直接把下面这段话发给你的宿主 Agent（如 Antigravity、Claude Code 等）：

> 请帮我运行 `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander` 安装 `jiaf-codex-commander` Skill，确认它已被正确发现，然后执行零成本的本地环境检查（`run_codex.py --check`）验证我本机的 Codex CLI 是否就绪——不要发起任何收费调用或修改项目文件。

### 方式二：手动终端安装

仅安装 `jiaf-codex-commander`：

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander
```

或查看并选择安装本仓库中的全部 Skill：

```bash
npx skills add JasperCQ/jiaf-open-kit
```

---

## 自然语言使用示例

安装完成后，直接用自然语言跟宿主 Agent 对话即可，无需记忆底层命令参数：

- *“用 `jiaf-codex-commander` 把 `/api/orders` 的分页逻辑交给 Codex 实现，自己复核 diff 和单元测试后再给我总结。”*
- *“派 Codex 只读评审一下我当前分支的改动，整理一份简洁的指挥官验收报告。”*
- *“让 Codex 重构 `src/import/` 下的 CSV 导入模块并补齐测试，如果有测试失败先自动打回修好再向我汇报。”*

首次使用时，宿主 Agent 会自动定位已安装的 Skill、运行零成本的 `--check` 探活检查，并在临时/缓存目录自动管理任务书与回执文件，全程无需手动拼装命令行。

---

## 安装成功 ≠ 服务就绪（边界说明）

执行 `npx skills add` 仅会把工作流指令、JSON Schema 与本地调度脚本安装到你的机器上。实际让 Codex 干活还单独依赖：

- **账号、鉴权与额度**：你需要在本机完成 Codex CLI 登录（`codex login`）或配置自有模型 Provider，相关调用按你自己的账号套餐、限流与配额计费。
- **默认模型策略**：开源版刻意**不写死任何内测或特定版本号模型**。默认直接沿用你本地 Codex CLI 配置的默认模型，仅按 `--tier` 切换推理强度（`low` / `medium` / `high`）；如需指定模型，可随时通过 `--model <id>` 或环境变量 `CODEX_COMMANDER_MODEL` 覆盖。
- **终端执行权限**：宿主 Agent 需要获得执行本地 `python3` 与 `codex` 的权限（受沙箱保护的宿主会弹出授权确认）。
- **人工审批边界**：账号登录、凭据授权、业务/内容拍板，以及任何付费生成或外部写入操作始终由你自己把关。切勿在聊天或代码仓库中粘贴 API Key 或敏感凭据。

---

## 仓库结构

```text
jiaf-open-kit/
├── LICENSE                                  # MIT 开源协议
├── README.md                                # 英文总览
├── README.zh-CN.md                          # 中文总览（本文件）
├── CONTRIBUTING.md
├── SECURITY.md
├── skills/
│   └── jiaf-codex-commander/
│       ├── README.md                        # Skill 英文文档
│       ├── README.zh-CN.md                  # Skill 中文文档
│       ├── SKILL.md                         # 核心指挥官调度规范
│       ├── schemas/receipt.schema.json      # 严格 5 字段 JSON 回执 Schema
│       ├── scripts/run_codex.py             # 零依赖本地确定性调度脚本
│       ├── references/cli-and-troubleshooting.md
│       └── tests/test_run_codex.py
└── projects/                                # 后续独立开源项目目录
```

---

## 参与贡献与开源协议

- 欢迎提交 Issue 与 Pull Request，请先阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [SECURITY.md](./SECURITY.md)。
- 本仓库采用 [MIT License](./LICENSE) 开源。
