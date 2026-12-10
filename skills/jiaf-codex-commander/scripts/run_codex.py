#!/usr/bin/env python3
"""Minimal deterministic wrapper for local `codex exec` and `codex exec resume`.

Compatible with Python 3.9+ (standard library only).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import signal
import subprocess
import sys
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

TIERS: Dict[str, Dict[str, str]] = {
    "light": {"effort": "low"},
    "standard": {"effort": "medium"},
    "deep": {"effort": "high"},
}

MACOS_CODEX_FALLBACKS = (
    Path("/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"),
    Path("/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex"),
    Path.home() / "Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex",
    Path.home() / "Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex",
)


def is_executable_file(path: Path) -> bool:
    return path.is_file() and os.access(str(path), os.X_OK)


def find_codex_bin() -> str:
    env_bin = os.environ.get("CODEX_BIN", "").strip()
    if env_bin:
        p = Path(env_bin).expanduser()
        if is_executable_file(p):
            return str(p)
        raise RuntimeError(f"CODEX_BIN is not executable: {env_bin}")

    which_bin = shutil.which("codex")
    if which_bin and os.access(which_bin, os.X_OK):
        return which_bin

    local_bin = Path.home() / ".local" / "bin" / "codex"
    if is_executable_file(local_bin):
        return str(local_bin)

    for candidate in MACOS_CODEX_FALLBACKS:
        if is_executable_file(candidate):
            return str(candidate)

    raise RuntimeError(
        "Codex CLI executable not found. Install Codex CLI on PATH or set CODEX_BIN."
    )


def resolve_model(cli_model: Optional[str]) -> Tuple[Optional[str], str]:
    if cli_model and cli_model.strip():
        return cli_model.strip(), "cli"
    env_model = os.environ.get("CODEX_COMMANDER_MODEL", "").strip()
    if env_model:
        return env_model, "env"
    return None, "codex-default"


def ensure_no_proxy(env: Dict[str, str]) -> None:
    required = ("127.0.0.1", "localhost")
    for key in ("NO_PROXY", "no_proxy"):
        existing = [item.strip() for item in env.get(key, "").split(",") if item.strip()]
        existing_lower = {item.lower() for item in existing}
        for host in required:
            if host not in existing_lower:
                existing.append(host)
                existing_lower.add(host)
        env[key] = ",".join(existing)


def default_cache_dir(run_id: str) -> Path:
    xdg_cache = os.environ.get("XDG_CACHE_HOME", "").strip()
    base = Path(xdg_cache).expanduser() if xdg_cache else (Path.home() / ".cache")
    return base / "jiaf-codex-commander" / "runs" / run_id


def read_prompt(args: argparse.Namespace) -> str:
    if args.prompt is not None:
        return args.prompt
    if args.prompt_file is not None:
        return Path(args.prompt_file).expanduser().read_text(encoding="utf-8")
    if not sys.stdin.isatty():
        text = sys.stdin.read()
        if text.strip():
            return text
    raise RuntimeError("Provide --prompt, --prompt-file, or stdin prompt text.")


def build_command(
    codex_bin: str,
    args: argparse.Namespace,
    model: Optional[str],
    effort: str,
    schema_path: Optional[Path],
    receipt_path: Path,
) -> List[str]:
    cmd: List[str] = [codex_bin, "exec"]

    if args.resume:
        for extra_dir in args.add_dir or []:
            cmd.extend(["--add-dir", str(Path(extra_dir).expanduser().resolve())])
        cmd.append("resume")
        if model:
            cmd.extend(["-m", model])
        cmd.extend(["-c", f"model_reasoning_effort={json.dumps(effort)}"])
        if args.sandbox_explicit:
            cmd.extend(["-c", f"sandbox_mode={json.dumps(args.sandbox)}"])
        for img in args.image or []:
            cmd.extend(["-i", str(Path(img).expanduser().resolve())])
        if schema_path is not None:
            cmd.extend(["--output-schema", str(schema_path)])
        cmd.extend(["--skip-git-repo-check", "--json", "-o", str(receipt_path), args.resume, "-"])
        return cmd

    cmd.extend([
        "-C", str(Path(args.cwd).expanduser().resolve()),
        "-s", args.sandbox,
    ])
    if model:
        cmd.extend(["-m", model])
    cmd.extend(["-c", f"model_reasoning_effort={json.dumps(effort)}"])
    for extra_dir in args.add_dir or []:
        cmd.extend(["--add-dir", str(Path(extra_dir).expanduser().resolve())])
    for img in args.image or []:
        cmd.extend(["-i", str(Path(img).expanduser().resolve())])
    if args.ephemeral:
        cmd.append("--ephemeral")
    if schema_path is not None:
        cmd.extend(["--output-schema", str(schema_path)])
    cmd.extend(["--skip-git-repo-check", "--json", "-o", str(receipt_path), "-"])
    return cmd


def parse_events(raw_stdout: str, previous_session: Optional[str]) -> Dict[str, Any]:
    session_id = previous_session
    agent_messages: List[str] = []
    errors: List[str] = []
    input_tokens = 0
    cached_input_tokens = 0
    output_tokens = 0
    reasoning_output_tokens = 0
    turns = 0

    for line in raw_stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(ev, dict):
            continue

        ev_type = ev.get("type")
        if ev_type == "thread.started" and ev.get("thread_id"):
            session_id = str(ev["thread_id"])
        elif ev_type == "turn.completed":
            turns += 1
            usage = ev.get("usage") or {}
            if isinstance(usage, dict):
                input_tokens += int(usage.get("input_tokens") or 0)
                cached_input_tokens += int(usage.get("cached_input_tokens") or 0)
                output_tokens += int(usage.get("output_tokens") or 0)
                reasoning_output_tokens += int(usage.get("reasoning_output_tokens") or 0)
        elif ev_type == "item.completed":
            item = ev.get("item") or {}
            if isinstance(item, dict) and item.get("type") == "agent_message" and item.get("text"):
                agent_messages.append(str(item["text"]))
        elif ev_type in ("turn.failed", "error"):
            err = ev.get("error") or ev.get("message")
            if isinstance(err, dict):
                err = err.get("message") or json.dumps(err, ensure_ascii=False)
            if err:
                errors.append(str(err))

    total_tokens = input_tokens + output_tokens
    cache_hit_rate = round((cached_input_tokens / input_tokens) * 100, 1) if input_tokens > 0 else 0.0
    return {
        "session_id": session_id,
        "turns": turns,
        "last_agent_message": agent_messages[-1] if agent_messages else "",
        "errors": errors,
        "token_usage": {
            "input_tokens": input_tokens,
            "cached_input_tokens": cached_input_tokens,
            "output_tokens": output_tokens,
            "reasoning_output_tokens": reasoning_output_tokens,
            "total_tokens": total_tokens,
            "cache_hit_rate_pct": cache_hit_rate,
        },
    }


def load_receipt(receipt_path: Path, fallback_text: str, schema_enabled: bool) -> Any:
    text = ""
    if receipt_path.is_file():
        text = receipt_path.read_text(encoding="utf-8", errors="replace").strip()
    if not text:
        text = fallback_text.strip()
    if not text:
        return None
    if schema_enabled:
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return {"raw_text": text}
    return text


def terminate_proc(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    if os.name == "nt":
        try:
            proc.terminate()
            proc.wait(timeout=3)
            return
        except (ProcessLookupError, subprocess.TimeoutExpired, OSError):
            pass
        try:
            proc.kill()
        except (ProcessLookupError, OSError):
            pass
        return

    try:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=3)
        return
    except (ProcessLookupError, subprocess.TimeoutExpired, OSError):
        pass
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, OSError):
        pass


def run_check(schema_path: Path, cli_model: Optional[str]) -> int:
    model, model_source = resolve_model(cli_model)
    payload: Dict[str, Any] = {
        "status": "READY",
        "python_version": sys.version.split()[0],
        "schema_path": str(schema_path),
        "schema_exists": schema_path.is_file(),
        "model": model,
        "model_source": model_source,
        "codex_bin": None,
        "codex_version": None,
        "error": None,
    }
    if not payload["schema_exists"]:
        payload["status"] = "NOT_READY"
        payload["error"] = f"Schema not found: {schema_path}"
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 1

    try:
        codex_bin = find_codex_bin()
        payload["codex_bin"] = codex_bin
        res = subprocess.run(
            [codex_bin, "--version"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        version_text = (res.stdout or res.stderr or "").strip()
        payload["codex_version"] = version_text or None
        if res.returncode != 0:
            payload["status"] = "NOT_READY"
            payload["error"] = f"`codex --version` exited with code {res.returncode}"
    except Exception as exc:
        payload["status"] = "NOT_READY"
        payload["error"] = str(exc)

    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0 if payload["status"] == "READY" else 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Deterministic local Codex CLI runner for jiaf-codex-commander"
    )
    parser.add_argument("-C", "--cwd", default=os.getcwd(), help="Working directory for Codex")
    parser.add_argument("--tier", choices=tuple(TIERS.keys()), default="standard", help="Reasoning effort tier preset")
    parser.add_argument("-m", "--model", help="Override model ID (default: CODEX_COMMANDER_MODEL or Codex CLI default)")
    parser.add_argument("--effort", help="Override reasoning effort (e.g. low, medium, high, xhigh)")
    parser.add_argument(
        "-s",
        "--sandbox",
        choices=("read-only", "workspace-write", "danger-full-access"),
        default=None,
        help="Sandbox mode (default: read-only)",
    )
    parser.add_argument("--ephemeral", action="store_true", help="Do not persist session history on disk")
    parser.add_argument("--resume", metavar="SESSION_ID", help="Resume an existing Codex session ID")
    parser.add_argument("--add-dir", action="append", help="Extra writable directory")
    parser.add_argument("-i", "--image", action="append", help="Reference image path")
    parser.add_argument("--prompt", help="Prompt string")
    parser.add_argument("--prompt-file", help="Read prompt from file")
    parser.add_argument("--no-schema", action="store_true", help="Disable default receipt JSON Schema")
    parser.add_argument("--out-dir", help="Directory for run artifacts")
    parser.add_argument("--timeout", type=int, default=1800, help="Timeout in seconds (default: 1800)")
    parser.add_argument("--dry-run", action="store_true", help="Print resolved command and exit")
    parser.add_argument("--check", action="store_true", help="Verify local Codex CLI and schema readiness without calling any model")
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    default_schema = Path(__file__).resolve().parent.parent / "schemas" / "receipt.schema.json"

    if args.check:
        return run_check(default_schema, args.model)

    args.sandbox_explicit = args.sandbox is not None
    args.sandbox = args.sandbox or "read-only"

    if args.resume and args.ephemeral:
        print(json.dumps({"status": "ERROR", "error": "--ephemeral cannot be combined with --resume"}, ensure_ascii=False))
        return 2

    cwd = Path(args.cwd).expanduser().resolve()
    if not cwd.is_dir():
        print(json.dumps({"status": "ERROR", "error": f"Working directory does not exist: {cwd}"}, ensure_ascii=False))
        return 2

    tier_cfg = TIERS[args.tier]
    model, model_source = resolve_model(args.model)
    effort = (args.effort or tier_cfg["effort"]).strip()

    schema_path: Optional[Path] = None if args.no_schema else default_schema
    if schema_path is not None and not schema_path.is_file():
        print(json.dumps({"status": "ERROR", "error": f"Schema not found: {schema_path}"}, ensure_ascii=False))
        return 2

    try:
        codex_bin = find_codex_bin()
    except RuntimeError as exc:
        print(json.dumps({"status": "ERROR", "error": str(exc)}, ensure_ascii=False))
        return 2

    run_id = f"{dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S')}-{uuid.uuid4().hex[:8]}"
    out_dir = Path(args.out_dir).expanduser().resolve() if args.out_dir else default_cache_dir(run_id)

    receipt_path = out_dir / "receipt.json" if schema_path else out_dir / "receipt.md"
    events_path = out_dir / "events.jsonl"
    stderr_path = out_dir / "stderr.log"
    brief_path = out_dir / "brief.md"

    cmd = build_command(codex_bin, args, model, effort, schema_path, receipt_path)

    if args.dry_run:
        print(json.dumps({
            "status": "DRY_RUN",
            "codex_bin": codex_bin,
            "cwd": str(cwd),
            "tier": args.tier,
            "model": model,
            "model_source": model_source,
            "effort": effort,
            "sandbox": args.sandbox,
            "ephemeral": args.ephemeral,
            "resume": args.resume,
            "schema": str(schema_path) if schema_path else None,
            "command": cmd,
        }, ensure_ascii=False, indent=2))
        return 0

    try:
        prompt = read_prompt(args)
    except RuntimeError as exc:
        print(json.dumps({"status": "ERROR", "error": str(exc)}, ensure_ascii=False))
        return 2

    out_dir.mkdir(parents=True, exist_ok=True)
    brief_path.write_text(prompt, encoding="utf-8")

    env = os.environ.copy()
    ensure_no_proxy(env)

    t0 = time.monotonic()
    raw_out = ""
    raw_err = ""
    exit_code = 1

    popen_kwargs: Dict[str, Any] = {
        "cwd": str(cwd),
        "stdin": subprocess.PIPE,
        "stdout": subprocess.PIPE,
        "stderr": subprocess.PIPE,
        "text": True,
        "encoding": "utf-8",
        "errors": "replace",
        "env": env,
    }
    if os.name != "nt":
        popen_kwargs["start_new_session"] = True

    proc = subprocess.Popen(cmd, **popen_kwargs)
    try:
        raw_out, raw_err = proc.communicate(input=prompt, timeout=args.timeout)
        exit_code = proc.returncode
    except subprocess.TimeoutExpired:
        terminate_proc(proc)
        raw_out, raw_err = proc.communicate()
        exit_code = 124
        raw_err = f"{raw_err}\nTimeout expired after {args.timeout}s".strip()

    elapsed_sec = round(time.monotonic() - t0, 3)
    raw_out = raw_out or ""
    raw_err = raw_err or ""
    events_path.write_text(raw_out, encoding="utf-8")
    stderr_path.write_text(raw_err, encoding="utf-8")

    parsed = parse_events(raw_out, args.resume)
    receipt = load_receipt(receipt_path, parsed["last_agent_message"], schema_path is not None)

    err_msg: Optional[str] = None
    if parsed["errors"]:
        err_msg = " | ".join(parsed["errors"])
    elif exit_code != 0:
        err_msg = raw_err.strip()[-1000:] or f"Codex exited with code {exit_code}"

    status = "COMPLETED" if exit_code == 0 and not parsed["errors"] and receipt is not None else "FAILED"
    payload = {
        "status": status,
        "exit_code": exit_code,
        "session_id": parsed["session_id"],
        "tier": args.tier,
        "model": model,
        "model_source": model_source,
        "effort": effort,
        "sandbox": args.sandbox,
        "ephemeral": args.ephemeral,
        "codex_bin": codex_bin,
        "elapsed_sec": elapsed_sec,
        "turns": parsed["turns"],
        "token_usage": parsed["token_usage"],
        "receipt": receipt,
        "artifacts": {
            "out_dir": str(out_dir),
            "brief": str(brief_path),
            "receipt": str(receipt_path),
            "events": str(events_path),
            "stderr": str(stderr_path),
        },
        "error": err_msg,
    }
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0 if status == "COMPLETED" else (exit_code if 0 < exit_code < 256 else 1)


if __name__ == "__main__":
    sys.exit(main())
