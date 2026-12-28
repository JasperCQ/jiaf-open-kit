# jiaf-open-kit

[English](./README.md) | 简体中文

[JasperCQ](https://github.com/JasperCQ) 维护的公开开源合集，用来统一沉淀 **Agent Skills** 与独立的 AI 工作流开源项目。

本仓库采用**一项目一独立文件夹**结构：每个 Skill / 项目都在自己的目录下维护完整的使用文档、协议与测试。具体前置条件、引导话术与用法示例请直接点击下方对应目录查看。

## Skills（`skills/`）

| Skill | 一句话简介 | 详细文档 | 安装命令 |
| :--- | :--- | :--- | :--- |
| [`jiaf-codex-commander`](./skills/jiaf-codex-commander/) | 让任意交互式宿主 Agent（如 Antigravity、Claude Code 等）以轻量 CLI 协议调度本地 Codex CLI：难度分档、严格 5 字段 JSON 回执、Token 统计、最多 2 轮自动返工、4 条审批红线。 | [中文](./skills/jiaf-codex-commander/README.zh-CN.md) · [EN](./skills/jiaf-codex-commander/README.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander` |
| [`jiaf-ui`](./skills/jiaf-ui/) | 有主见的 UI/UX 设计与实现工作流：大胆探索、用户主导的干净个人审美库、单/双宿主三类路由、全新上下文 3 轮有界盲评，以及零依赖浏览器 UX 预检脚本（`ui-audit.mjs`）。 | [中文](./skills/jiaf-ui/README.zh-CN.md) · [EN](./skills/jiaf-ui/README.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui` |
| [`jiaf-motion`](./skills/jiaf-motion/) | 引擎无关的 AI 动效与空间视频制作工作流：内置专业定量物理底座、4 种空间运镜语法、8 大视觉世界风格卡、用户主导的个人动效审美库，以及零 npm 依赖的确定性渲染与去 PPT 味体检双脚本（`motion-render.mjs`、`motion-audit.mjs`）。 | [中文](./skills/jiaf-motion/README.zh-CN.md) · [EN](./skills/jiaf-motion/README.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion` |

## 独立项目（`projects/`）

后续非 Skill 形态的独立开源工具与代码项目将统一放在 [`projects/`](./projects/) 目录下，各自成独立文件夹。

## 仓库结构约定

```text
jiaf-open-kit/
├── LICENSE                 # 仓库级 MIT 开源协议
├── README.md               # 英文目录导航
├── README.zh-CN.md         # 中文目录导航（本文件）
├── scripts/
│   └── verify_repo.py      # 统一扫描校验所有子 Skill 的结构与单元测试
├── skills/
│   └── <skill-name>/       # 完全自洽的 Skill 独立目录（含 README、SKILL.md、LICENSE、脚本与测试）
└── projects/
    └── <project-name>/     # 独立开源项目目录
```

### 安装方式

`skills/` 下的每个 Skill 均支持按需单独安装（需本机具备 Node.js 与 npm）：

```bash
npx skills add JasperCQ/jiaf-open-kit --skill <skill-name>
```

查看本仓库当前收录的全部 Skill：

```bash
npx skills add JasperCQ/jiaf-open-kit --list
```

> 每个 Skill 依赖的本地 CLI、账号鉴权与权限边界各不相同，运行前请先阅读对应子目录的 README。

## 仓库统一自检

不调用任何外部模型、零第三方依赖（Python 3.9+），一条命令校验全部子 Skill 的目录规范与单元测试：

```bash
python3 scripts/verify_repo.py
```

## 参与贡献与开源协议

- 贡献与安全说明见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [SECURITY.md](./SECURITY.md)。
- 采用 [MIT License](./LICENSE) 开源。
