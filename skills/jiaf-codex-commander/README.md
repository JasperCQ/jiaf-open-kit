# jiaf-codex-commander

English | [简体中文](./README.zh-CN.md)

An Agent Skill that turns your interactive host agent (such as **Google Antigravity**, **Claude Code**, or **Cursor**) into a **Commander** that delegates complex engineering work to your local **Codex CLI** without flooding your main conversation context.

## Why This Exists

- **Keep your main chat context clean**: Heavy code exploration, trial-and-error edits, and intermediate logs stay inside the background `codex exec` worker; only a compact 5-field JSON receipt returns to your Commander.
- **No heavy MCP daemon needed**: Uses a single zero-dependency Python 3.9+ wrapper (`scripts/run_codex.py`) over standard `codex exec` and `codex exec resume`.
- **Reliable engineering loop**:
  1. **Effort tiering** (`light` / `standard` / `deep`) adjusts reasoning effort without hardcoding a preview model.
  2. **Strict JSON receipts** (`--output-schema`) enforce `status`, `summary`, `files_changed`, `verification`, and `open_issues`, plus token & cache-hit accounting.
  3. **Bounded 2-round rework**: When independent verification fails, the Commander resumes the same `session_id` (preserving prompt cache) up to 2 times, then escalates cleanly.
  4. **4 approval redlines**: Blocks paid/metered runs, external writes/publishing, irreversible operations (`git push`, bulk deletes, unrequested `git commit`), and subjective business/product sign-offs unless explicitly approved.

## Prerequisites

- **Node.js & npm** (for `npx skills add`)
- **Python 3.9+** (standard library only)
- **Local Codex CLI** installed and authenticated on your machine (`codex --version` works)

## Installation

### Option 1: Copyable Agent Request (Recommended)

> Please install `jiaf-codex-commander` using `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander`, verify discovery, and run `run_codex.py --check` to confirm my local Codex CLI is ready without running any paid or mutating tasks.

### Option 2: Direct CLI Command

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander
```

## Example Prompts

- *"Use `jiaf-codex-commander` to add retry backoff to `src/http_client.py` with unit tests, verify the diff and tests, and summarize the result."*
- *"Have Codex run a read-only code review on my current branch and give me the Commander Summary."*
- *"Delegate migrating the build script to Codex at `deep` tier, inspect the output, and stop before any git commit."*

## Installation vs. Service Readiness

Installing this Skill only installs local workflow instructions, a JSON schema, and `scripts/run_codex.py`. Actual execution still depends on:

- Your own local **Codex CLI account, credentials, plan limits, and billing/quotas** (`codex login`).
- **Default model**: uses your local Codex CLI default model unless you pass `--model <id>` or set `CODEX_COMMANDER_MODEL`.
- **Host terminal approval**: sandboxed agents will ask your permission before executing `codex`.
- **Your sign-off**: you handle login, credentials, content/business decisions, and any paid or external-write approvals.

## Directory Layout

```text
jiaf-codex-commander/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                             # Core Commander protocol
├── schemas/
│   └── receipt.schema.json              # Strict 5-field JSON receipt schema
├── scripts/
│   └── run_codex.py                     # Zero-dependency deterministic runner
├── references/
│   └── cli-and-troubleshooting.md       # Advanced flags, env vars & troubleshooting
└── tests/
    └── test_run_codex.py                # Local unit tests (no LLM calls)
```

## Advanced Reference, Tests & License

- Flags, environment variables, and troubleshooting: [references/cli-and-troubleshooting.md](./references/cli-and-troubleshooting.md)
- Run local unit tests (zero external deps, no LLM calls):
  ```bash
  python3 -m unittest discover -s skills/jiaf-codex-commander/tests
  ```
- Licensed under the [MIT License](./LICENSE).
