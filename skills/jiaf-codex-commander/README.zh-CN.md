# jiaf-codex-commander

[English](./README.md) | 简体中文

一个轻量级 Agent Skill：让你的交互式宿主 Agent（如 **Google Antigravity**、**Claude Code**、**Cursor** 等）担任**指挥官（Commander）**，把复杂的代码实现、批量脚本与独立评审稳定派发给本机 **Codex CLI** 执行，同时保持主会话上下文干净。

## 核心机制

- **隔离过程噪音，不污染主会话上下文**：繁琐的读代码、试错与中间日志全部留在后台 `codex exec` 进程中，结束后只返回结构化的 5 字段 JSON 回执。
- **无需常驻重型 MCP**：仅依赖一个零第三方依赖的 Python 3.9+ 封装脚本（`scripts/run_codex.py`），直接驱动官方 `codex exec` / `codex exec resume`。
- **四项闭环保障**：
  1. **按难度分档**（`light` / `standard` / `deep`）：只按需调节推理强度，不写死特定内测模型，避免浪费额度或模型名失效。
  2. **严格 JSON 回执与 Token 统计**：默认开启 `--output-schema`，强制输出 `status`、`summary`、`files_changed`、`verification`、`open_issues`，并自动统计 Token 与缓存命中率。
  3. **最多 2 轮自动返工**：指挥官独立核查 diff/测试；未通过时优先沿原 `session_id` 续接返工（保留提示词缓存），最多 2 轮防止死循环。
  4. **4 条审批红线**：遇到收费/计量调用、对外写入与发布、高危不可逆操作（`git push`、批量删除、未经要求的 `git commit`）或核心业务/方向拍板，必须停下向你请示。

## 前置依赖

- **Node.js 与 npm**（用于 `npx skills add` 安装）
- **Python 3.9+**（仅用标准库，零外部依赖）
- **本地 Codex CLI**：已安装并完成登录鉴权（本机终端可运行 `codex --version`）

## 安装方式

### 方式一：发给你的 AI Agent 自动安装（推荐）

> 请帮我运行 `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander` 安装 `jiaf-codex-commander` Skill，确认发现成功，并运行零成本检查 `run_codex.py --check` 确认我本地的 Codex CLI 可用——不要发起任何收费或修改文件的操作。

### 方式二：终端命令安装

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander
```

## 自然语言使用示例

- *“用 `jiaf-codex-commander` 给 `src/http_client.py` 补上重试退避逻辑和单元测试，验收 diff 和测试通过后向我汇报。”*
- *“让 Codex 只读评审我当前分支的代码改动，给我一份简洁的指挥官总结。”*
- *“用 `deep` 档派 Codex 重构构建脚本并跑通检查，不要执行 git commit。”*

## 安装与运行就绪的区别

安装本 Skill 只会把工作流规范、JSON Schema 和本地脚本放入你的 Skill 目录。真正执行任务还单独依赖：

- **本地账号与额度**：你需要在终端完成 `codex login` 或配置自有模型 Provider，额度与费用按你自己的账号计划计算。
- **默认模型**：默认直接沿用你本地 Codex CLI 配置的模型；仅在你显式传入 `--model <id>` 或设置环境变量 `CODEX_COMMANDER_MODEL` 时覆盖。
- **终端权限授权**：受沙箱限制的宿主会在执行 `codex` 前征求你的同意。
- **人工把关**：账号登录、凭据授权、业务拍板及所有付费/外写动作均由你亲自决定，切勿把密钥发进聊天或提交到仓库。

## 目录结构

```text
jiaf-codex-commander/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                             # 核心指挥官调度规范
├── schemas/
│   └── receipt.schema.json              # 严格 5 字段 JSON 回执 Schema
├── scripts/
│   └── run_codex.py                     # 零依赖本地确定性调度脚本
├── references/
│   └── cli-and-troubleshooting.md       # 进阶参数、环境变量与排障指南
└── tests/
    └── test_run_codex.py                # 本地单元测试（不消耗模型额度）
```

## 进阶文档、自测与协议

- 参数列表、环境变量与排障指南：[references/cli-and-troubleshooting.md](./references/cli-and-troubleshooting.md)
- 运行本地单元测试（零外部依赖、不消耗模型额度）：
  ```bash
  python3 -m unittest discover -s skills/jiaf-codex-commander/tests
  ```
- 采用 [MIT License](./LICENSE) 开源。
