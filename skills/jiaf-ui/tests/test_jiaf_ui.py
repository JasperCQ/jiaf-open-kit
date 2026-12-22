import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path
from typing import Dict

SKILL_DIR = Path(__file__).resolve().parent.parent
SCRIPT_PATH = SKILL_DIR / "scripts" / "ui-audit.mjs"

PERSONAL_PATH_RE = re.compile(
    r"(?:/Users/[A-Za-z0-9._-]+/|/home/[A-Za-z0-9._-]+/|C:\\\\Users\\\\[A-Za-z0-9._-]+\\\\)"
)
PRIVATE_CASE_ID_RE = re.compile(r"\b[cC]0(?:0[2-9]|[12]\d|30)\b")
STANDALONE_AUTHOR_NAME_RE = re.compile(r"\bJasper\b")
LEGACY_SKILL_NAME_RE = re.compile(r"\bjf-ui\b", re.IGNORECASE)

ALL_TEXT_SUFFIXES = {".md", ".py", ".json", ".mjs", ".sh", ".yaml", ".yml", ".toml"}

REQUIRED_FILES = [
    "SKILL.md",
    "README.md",
    "README.zh-CN.md",
    "LICENSE",
    "scripts/ui-audit.mjs",
    "references/design.md",
    "references/exploration.md",
    "references/review.md",
    "references/ux-flow.md",
    "references/case-library.md",
    "references/daily-curation.md",
    "references/dual-host-workflow.md",
    "references/sources.md",
    "templates/case-library.md",
    "templates/case-card.md",
    "templates/style-profile.md",
    "templates/daily-history.json",
]


def parse_frontmatter(skill_md: Path) -> Dict[str, str]:
    lines = skill_md.read_text(encoding="utf-8").splitlines()
    if len(lines) < 3 or lines[0].strip() != "---":
        raise ValueError("Missing YAML frontmatter opening '---'")
    end_idx = None
    for idx in range(1, len(lines)):
        if lines[idx].strip() == "---":
            end_idx = idx
            break
    if end_idx is None:
        raise ValueError("Missing YAML frontmatter closing '---'")

    meta: Dict[str, str] = {}
    for line in lines[1:end_idx]:
        if ":" in line:
            key, val = line.split(":", 1)
            meta[key.strip()] = val.strip().strip("\"'")
    return meta


class JiafUiSkillTests(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        missing = [rel for rel in REQUIRED_FILES if not (SKILL_DIR / rel).is_file()]
        self.assertEqual(missing, [], f"Missing required skill files: {missing}")

    def test_skill_frontmatter(self) -> None:
        meta = parse_frontmatter(SKILL_DIR / "SKILL.md")
        self.assertEqual(meta.get("name"), "jiaf-ui")
        self.assertTrue(meta.get("description"), "SKILL.md description must be non-empty")

    def test_daily_history_template_is_valid_json(self) -> None:
        template_path = SKILL_DIR / "templates" / "daily-history.json"
        data = json.loads(template_path.read_text(encoding="utf-8"))
        self.assertEqual(data, {"version": 1, "known_sites": [], "batches": []})

    def test_no_hardcoded_personal_paths(self) -> None:
        offenders = []
        for path in sorted(SKILL_DIR.rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts:
                continue
            if path.suffix.lower() not in ALL_TEXT_SUFFIXES and path.name != "LICENSE":
                continue
            content = path.read_text(encoding="utf-8", errors="replace")
            match = PERSONAL_PATH_RE.search(content)
            if match:
                offenders.append(f"{path.relative_to(SKILL_DIR)}: {match.group(0)!r}")
        self.assertEqual(offenders, [], f"Hardcoded personal paths found: {offenders}")

    def test_no_leaked_private_identifiers(self) -> None:
        forbidden_literals = (
            "Documents" + "/ChatGPT",
            "AI " + "\u81ea\u5a92\u4f53",
        )
        offenders = []
        for path in sorted(SKILL_DIR.rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts or "tests" in path.parts:
                continue
            if path.suffix.lower() not in ALL_TEXT_SUFFIXES and path.name != "LICENSE":
                continue
            rel = path.relative_to(SKILL_DIR)
            content = path.read_text(encoding="utf-8", errors="replace")

            case_match = PRIVATE_CASE_ID_RE.search(content)
            if case_match:
                offenders.append(f"{rel}: leaked case id {case_match.group(0)!r}")

            author_match = STANDALONE_AUTHOR_NAME_RE.search(content)
            if author_match:
                offenders.append(f"{rel}: standalone private name {author_match.group(0)!r}")

            if rel.parts[0] not in {"LICENSE", "README.md", "README.zh-CN.md"}:
                if "jasper" in content.lower():
                    offenders.append(f"{rel}: author handle leaked inside skill payload")

            legacy_match = LEGACY_SKILL_NAME_RE.search(content)
            if legacy_match:
                offenders.append(f"{rel}: legacy name {legacy_match.group(0)!r}")

            for literal in forbidden_literals:
                if literal in content:
                    offenders.append(f"{rel}: forbidden private string {literal!r}")

        self.assertEqual(offenders, [], f"Leaked private identifiers found: {offenders}")

    def test_ui_audit_help_runs_cleanly(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("node is not installed in PATH")
        res = subprocess.run(
            [node, str(SCRIPT_PATH), "--help"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertIn("jiaf-ui", res.stdout)
        self.assertIn("--audit", res.stdout)
        self.assertIn("--full", res.stdout)

    def test_multi_screen_anchor_and_full_page_review_docs(self) -> None:
        dual_host = (SKILL_DIR / "references" / "dual-host-workflow.md").read_text(encoding="utf-8")
        self.assertIn("references/hero-anchor", dual_host)
        self.assertIn("references/mid-section-anchor", dual_host)
        self.assertIn("desktop-full.png", dual_host)
        self.assertIn("mobile-full.png", dual_host)

        review = (SKILL_DIR / "references" / "review.md").read_text(encoding="utf-8")
        self.assertIn("--full", review)
        self.assertIn("desktop-full.png", review)
        self.assertIn("mobile-full.png", review)
        self.assertIn("*-full.png", review)


if __name__ == "__main__":
    unittest.main()
