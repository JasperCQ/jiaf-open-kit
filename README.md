# jiaf-open-kit

English | [简体中文](./README.zh-CN.md)

A public collection of clean, practical **Agent Skills** and open-source AI workflow tools by [JasperCQ](https://github.com/JasperCQ).

Every Skill in `skills/` is independently installable via `npx skills add` and designed for **Agent-led first use**—no manual folder copying, hardcoded personal paths, or handwritten JSON required.

---

## Catalog

### Agent Skills (`skills/`)

| Skill | What It Does | Docs |
| :--- | :--- | :--- |
| [`jiaf-codex-commander`](./skills/jiaf-codex-commander/) | Turns any interactive AI host agent (Google Antigravity, Claude Code, Cursor, etc.) into a **Commander** that dispatches complex engineering tasks to your local **Codex CLI** with effort tiering, strict JSON receipts, token accounting, bounded 2-round session-resume rework, and 4 approval redlines. | [EN](./skills/jiaf-codex-commander/README.md) · [中文](./skills/jiaf-codex-commander/README.zh-CN.md) |

### Standalone Projects (`projects/`)

Future non-Skill open-source tools and apps will live under [`projects/`](./projects/).

---

## Quick Start: Install `jiaf-codex-commander`

### Prerequisites

- **Node.js & npm** (required for `npx skills add`)
- **Python 3.9+** (standard library only; zero third-party packages)
- **Local Codex CLI** installed and signed in on your machine (so `codex --version` works under your own account/provider)

### Option 1: Copyable Agent Request (Recommended)

Paste this directly into your AI coding agent (Antigravity, Claude Code, etc.):

> Please install the `jiaf-codex-commander` skill from `JasperCQ/jiaf-open-kit` using `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander`, verify that the skill is discovered, and run its zero-cost readiness check (`run_codex.py --check`) to confirm my local Codex CLI is available—without running any paid or mutating tasks.

### Option 2: CLI Command

Install the specific skill:

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander
```

Or browse and install from the full repository catalog:

```bash
npx skills add JasperCQ/jiaf-open-kit
```

---

## Natural-Language Usage Examples

Once installed, talk to your host agent naturally—no CLI flags to memorize:

- *"Use `jiaf-codex-commander` to implement cursor pagination for `/api/orders`, independently verify the diff and unit tests, and summarize the result."*
- *"Delegate a read-only second-opinion code review of my current branch to Codex and give me the Commander Summary."*
- *"Have Codex refactor the CSV importer in `src/import/` with tests, and fix any failing test automatically before reporting back."*

On first use, your host agent locates the installed Skill, runs a zero-cost local readiness check (`--check`), creates structured brief/receipt files automatically in a scratch or cache directory, and runs the Commander → Worker verification loop for you.

---

## Installation vs. Service Readiness

Installing a Skill from this repository only places workflow instructions, JSON schemas, and lightweight local scripts on your machine. Running actual tasks with Codex separately requires:

- **Accounts, Credentials & Quotas**: An authenticated local Codex CLI (`codex login`) or configured model provider, billed against your own plan, quotas, and rate limits.
- **Default Model Policy**: `jiaf-codex-commander` intentionally **does not hardcode a proprietary or preview model ID**. By default it uses your local Codex CLI default model and only adjusts reasoning effort (`low` / `medium` / `high`). You can override the model anytime via `--model <id>` or `CODEX_COMMANDER_MODEL`.
- **Terminal Permissions**: Your host agent must be permitted to execute Python and your local `codex` binary (sandboxed hosts may prompt you for approval).
- **Your Control**: You always own login, credential authorization, business/content sign-offs, and approval for any paid runs or external writes. Never paste API keys or secrets into chat or commit them to a repository.

---

## Repository Layout

```text
jiaf-open-kit/
├── LICENSE                                  # MIT License
├── README.md                                # English overview (this file)
├── README.zh-CN.md                          # Chinese overview
├── CONTRIBUTING.md
├── SECURITY.md
├── skills/
│   └── jiaf-codex-commander/
│       ├── README.md                        # Skill guide (EN)
│       ├── README.zh-CN.md                  # Skill guide (中文)
│       ├── SKILL.md                         # Core Commander protocol
│       ├── schemas/receipt.schema.json      # Strict 5-field JSON receipt schema
│       ├── scripts/run_codex.py             # Zero-dependency deterministic runner
│       ├── references/cli-and-troubleshooting.md
│       └── tests/test_run_codex.py
└── projects/                                # Future standalone open-source projects
```

---

## Contributing & License

- Contributions are welcome—see [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md).
- Released under the [MIT License](./LICENSE).
