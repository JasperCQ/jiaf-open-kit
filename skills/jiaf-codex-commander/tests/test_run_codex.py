import importlib.util
import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SKILL_DIR = Path(__file__).resolve().parent.parent
SCRIPT_PATH = SKILL_DIR / "scripts" / "run_codex.py"
SCHEMA_PATH = SKILL_DIR / "schemas" / "receipt.schema.json"

spec = importlib.util.spec_from_file_location("run_codex", SCRIPT_PATH)
assert spec and spec.loader
run_codex = importlib.util.module_from_spec(spec)
spec.loader.exec_module(run_codex)


class RunCodexTests(unittest.TestCase):
    def test_schema_is_valid_json(self) -> None:
        data = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        self.assertEqual(data["type"], "object")
        self.assertEqual(
            set(data["required"]),
            {"status", "summary", "files_changed", "verification", "open_issues"},
        )
        self.assertFalse(data["additionalProperties"])

    def test_resolve_model_precedence(self) -> None:
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(run_codex.resolve_model(None), (None, "codex-default"))
            self.assertEqual(run_codex.resolve_model("o3"), ("o3", "cli"))

        with mock.patch.dict(os.environ, {"CODEX_COMMANDER_MODEL": "env-model"}, clear=True):
            self.assertEqual(run_codex.resolve_model(None), ("env-model", "env"))
            self.assertEqual(run_codex.resolve_model("cli-model"), ("cli-model", "cli"))

    def test_ensure_no_proxy_preserves_existing_entries(self) -> None:
        env = {"NO_PROXY": "corp.internal,10.0.0.0/8", "no_proxy": "localhost"}
        run_codex.ensure_no_proxy(env)
        self.assertEqual(env["NO_PROXY"], "corp.internal,10.0.0.0/8,127.0.0.1,localhost")
        self.assertEqual(env["no_proxy"], "localhost,127.0.0.1")

    def test_build_command_omits_model_when_default(self) -> None:
        parser = run_codex.build_parser()
        args = parser.parse_args(["-C", str(SKILL_DIR), "--tier", "light", "-s", "read-only", "--ephemeral"])
        args.sandbox_explicit = True
        cmd = run_codex.build_command(
            "/usr/local/bin/codex",
            args,
            model=None,
            effort="low",
            schema_path=SCHEMA_PATH,
            receipt_path=Path("/tmp/receipt.json"),
        )
        self.assertNotIn("-m", cmd)
        self.assertIn("--ephemeral", cmd)
        self.assertIn("--output-schema", cmd)
        self.assertIn('model_reasoning_effort="low"', cmd)

    def test_build_command_resume_with_explicit_model(self) -> None:
        parser = run_codex.build_parser()
        args = parser.parse_args(["-C", str(SKILL_DIR), "--resume", "thread_123", "-s", "workspace-write"])
        args.sandbox_explicit = True
        cmd = run_codex.build_command(
            "/usr/local/bin/codex",
            args,
            model="custom-model",
            effort="high",
            schema_path=SCHEMA_PATH,
            receipt_path=Path("/tmp/receipt.json"),
        )
        self.assertEqual(cmd[:3], ["/usr/local/bin/codex", "exec", "resume"])
        self.assertIn("-m", cmd)
        self.assertIn("custom-model", cmd)
        self.assertIn('sandbox_mode="workspace-write"', cmd)
        self.assertEqual(cmd[-2:], ["thread_123", "-"])

    def test_parse_events_usage_and_errors(self) -> None:
        events = "\n".join([
            json.dumps({"type": "thread.started", "thread_id": "sess-42"}),
            json.dumps({
                "type": "turn.completed",
                "usage": {
                    "input_tokens": 1000,
                    "cached_input_tokens": 800,
                    "output_tokens": 250,
                    "reasoning_output_tokens": 100,
                },
            }),
            json.dumps({
                "type": "item.completed",
                "item": {"type": "agent_message", "text": '{"status":"DONE"}'},
            }),
        ])
        parsed = run_codex.parse_events(events, None)
        self.assertEqual(parsed["session_id"], "sess-42")
        self.assertEqual(parsed["turns"], 1)
        self.assertEqual(parsed["token_usage"]["total_tokens"], 1250)
        self.assertEqual(parsed["token_usage"]["cache_hit_rate_pct"], 80.0)
        self.assertEqual(parsed["errors"], [])

    def test_cli_check_and_dry_run_with_fake_codex(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            fake_codex = Path(tmp) / "codex"
            fake_codex.write_text("#!/bin/sh\necho 'codex-cli 0.0.0-test'\n", encoding="utf-8")
            fake_codex.chmod(fake_codex.stat().st_mode | stat.S_IXUSR)

            env = os.environ.copy()
            env["CODEX_BIN"] = str(fake_codex)
            env.pop("CODEX_COMMANDER_MODEL", None)

            check_res = subprocess.run(
                [sys.executable, str(SCRIPT_PATH), "--check"],
                capture_output=True,
                text=True,
                env=env,
                check=False,
            )
            self.assertEqual(check_res.returncode, 0, check_res.stderr)
            check_data = json.loads(check_res.stdout)
            self.assertEqual(check_data["status"], "READY")
            self.assertEqual(check_data["model"], None)
            self.assertEqual(check_data["model_source"], "codex-default")
            self.assertIn("codex-cli 0.0.0-test", check_data["codex_version"])

            dry_res = subprocess.run(
                [sys.executable, str(SCRIPT_PATH), "-C", tmp, "--tier", "deep", "--dry-run"],
                capture_output=True,
                text=True,
                env=env,
                check=False,
            )
            self.assertEqual(dry_res.returncode, 0, dry_res.stderr)
            dry_data = json.loads(dry_res.stdout)
            self.assertEqual(dry_data["status"], "DRY_RUN")
            self.assertEqual(dry_data["effort"], "high")
            self.assertNotIn("-m", dry_data["command"])


if __name__ == "__main__":
    unittest.main()
