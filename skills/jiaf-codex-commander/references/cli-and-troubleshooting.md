# CLI Reference & Troubleshooting

## Environment Variables

| Variable | Purpose |
| :--- | :--- |
| `CODEX_BIN` | Explicit path to the `codex` executable (takes highest precedence over `PATH` and fallbacks). |
| `CODEX_COMMANDER_MODEL` | Optional default model ID to pass to Codex CLI (`-m`). Overridden by `--model`. When unset, Codex CLI's own configured default model is used. |
| `XDG_CACHE_HOME` | Overrides default run-artifact base directory (`$XDG_CACHE_HOME/jiaf-codex-commander/runs/<run_id>`). |

## Useful `run_codex.py` Flags

| Flag | Description |
| :--- | :--- |
| `--check` | Zero-cost local readiness check (`python3` version, `codex --version`, schema file). Does not call any LLM. |
| `--dry-run` | Prints the exact resolved `codex exec` command and configuration without executing it. |
| `-C, --cwd <dir>` | Target workspace directory passed to Codex. |
| `--tier <light\|standard\|deep>` | Maps to reasoning effort `low` / `medium` / `high` (default: `standard`). |
| `-m, --model <id>` | Explicitly specify a Codex model ID for this run. |
| `--effort <level>` | Override reasoning effort directly (e.g. `low`, `medium`, `high`, `xhigh`). |
| `-s, --sandbox <mode>` | `read-only` (default), `workspace-write`, or `danger-full-access` (requires user approval). |
| `--ephemeral` | Skip saving session history on disk (for one-off read-only runs; cannot combine with `--resume`). |
| `--resume <session_id>` | Continue an existing Codex thread to preserve prompt cache during rework rounds. |
| `--add-dir <dir>` | Grant Codex write access to an additional directory (repeatable). |
| `-i, --image <path>` | Attach a local reference image to the prompt (repeatable). |
| `--no-schema` | Disable `schemas/receipt.schema.json` and capture free-form text in `receipt.md`. |
| `--out-dir <dir>` | Custom directory for `brief.md`, `receipt.json`, `events.jsonl`, and `stderr.log`. |
| `--timeout <sec>` | Execution timeout in seconds (default: `1800`). |

## Binary Discovery Order

1. `CODEX_BIN` environment variable (fails fast if set to a non-executable path).
2. `codex` on `PATH` (standard `npm i -g @openai/codex`, Homebrew, Linux, WSL, Windows).
3. `~/.local/bin/codex`.
4. macOS ChatGPT desktop app bundled Codex CLI fallback paths.

## Common Issues

### 1. `Codex CLI executable not found`
- Confirm `codex --version` works in your shell.
- If installed in a non-standard directory, export `CODEX_BIN=/path/to/codex`.

### 2. Model not found / 400 error
- Run without `--model` (and clear `CODEX_COMMANDER_MODEL`) so Codex CLI uses your own configured default model from `~/.codex/config.toml`.
- Verify available models directly in your local Codex CLI setup.

### 3. Authentication or quota errors
- Sign in directly in your terminal via `codex login` (or configure your provider credentials locally).
- Never paste API keys into chat or commit them to a repository.

### 4. Localhost proxy interference
- `run_codex.py` automatically appends `127.0.0.1` and `localhost` to `NO_PROXY` / `no_proxy` while preserving any existing entries.

### 5. Host agent sandbox blocks running `codex`
- Because `codex` needs network access to your model provider and local config access (`~/.codex`), sandboxed host agents will ask you to approve running `run_codex.py` outside the sandbox. Approve only when the command and target workspace look right.
