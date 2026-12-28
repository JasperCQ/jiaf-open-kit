import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path
from typing import Dict

SKILL_DIR = Path(__file__).resolve().parent.parent

PERSONAL_PATH_RE = re.compile(
    r"(?:/Users/[A-Za-z0-9._-]+/|/home/[A-Za-z0-9._-]+/|C:\\\\Users\\\\[A-Za-z0-9._-]+\\\\)"
)
STANDALONE_AUTHOR_NAME_RE = re.compile(r"\bJasper\b")
HEX_COLOR_RE = re.compile(r"#[0-9a-fA-F]{3,8}\b")

ALL_TEXT_SUFFIXES = {".md", ".py", ".json", ".mjs", ".html", ".sh", ".yaml", ".yml", ".toml"}

STYLE_CARDS = [
    "hand-drawn-sketch.md",
    "paper-collage.md",
    "pixel-retro.md",
    "diorama-stopmotion.md",
    "vector-comic.md",
    "spatial-diagram.md",
    "cinema-evidence.md",
    "living-screencast.md",
]

REQUIRED_FILES = [
    "SKILL.md",
    "README.md",
    "README.zh-CN.md",
    "LICENSE",
    "references/formats.md",
    "references/craft-physics.md",
    "references/case-library.md",
    "references/daily-curation.md",
    "references/engines.md",
    "references/review.md",
    "references/sources.md",
    "references/styles/INDEX.md",
    *[f"references/styles/{card}" for card in STYLE_CARDS],
    "scripts/_cdp.mjs",
    "scripts/motion-render.mjs",
    "scripts/motion-audit.mjs",
    "templates/motion-profile.md",
    "templates/case-library.md",
    "templates/case-card.md",
    "templates/daily-history.json",
    "tests/smoke-test.mjs",
    "tests/fixtures/slop-ppt.html",
    "tests/fixtures/spatial-canvas.html",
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


class JiafMotionSkillTests(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        missing = [rel for rel in REQUIRED_FILES if not (SKILL_DIR / rel).is_file()]
        self.assertEqual(missing, [], f"Missing required skill files: {missing}")

    def test_skill_frontmatter(self) -> None:
        meta = parse_frontmatter(SKILL_DIR / "SKILL.md")
        self.assertEqual(meta.get("name"), "jiaf-motion")
        self.assertTrue(meta.get("description"), "SKILL.md description must be non-empty")

    def test_daily_history_template_is_valid_json(self) -> None:
        template_path = SKILL_DIR / "templates" / "daily-history.json"
        data = json.loads(template_path.read_text(encoding="utf-8"))
        self.assertEqual(data, {"version": 1, "known_items": [], "batches": []})

    def test_style_cards_follow_six_module_and_length_contract(self) -> None:
        for name in STYLE_CARDS:
            card_path = SKILL_DIR / "references" / "styles" / name
            text = card_path.read_text(encoding="utf-8")
            lines = text.splitlines()
            self.assertGreaterEqual(len(lines), 40, f"{name}: too short ({len(lines)} lines, expected 40-60)")
            self.assertLessEqual(len(lines), 60, f"{name}: too long ({len(lines)} lines, expected 40-60)")
            headings = [ln for ln in lines if ln.startswith("## ")]
            self.assertEqual(len(headings), 6, f"{name}: expected exactly 6 module headings, got {len(headings)}")
            self.assertIsNone(HEX_COLOR_RE.search(text), f"{name}: must not hardcode Hex color values")

    def test_no_hardcoded_personal_paths_or_private_names(self) -> None:
        offenders = []
        for path in sorted(SKILL_DIR.rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts:
                continue
            if path.suffix.lower() not in ALL_TEXT_SUFFIXES and path.name != "LICENSE":
                continue
            rel = path.relative_to(SKILL_DIR)
            content = path.read_text(encoding="utf-8", errors="replace")

            path_match = PERSONAL_PATH_RE.search(content)
            if path_match:
                offenders.append(f"{rel}: hardcoded personal path {path_match.group(0)!r}")

            if rel.parts[0] not in {"LICENSE", "README.md", "README.zh-CN.md"} and "tests" not in rel.parts:
                if STANDALONE_AUTHOR_NAME_RE.search(content) or "jasper" in content.lower():
                    offenders.append(f"{rel}: author handle leaked inside skill payload")

        self.assertEqual(offenders, [], f"Sanitization issues found: {offenders}")

    def test_cli_help_and_usage_exit_codes(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("node is not installed in PATH")

        for script, expected in [
            (SKILL_DIR / "scripts" / "motion-render.mjs", "--poster-time"),
            (SKILL_DIR / "scripts" / "motion-audit.mjs", "--video"),
        ]:
            res_help = subprocess.run([node, str(script), "--help"], capture_output=True, text=True, check=False)
            self.assertEqual(res_help.returncode, 0, res_help.stderr)
            self.assertIn(expected, res_help.stdout)

            res_usage = subprocess.run([node, str(script)], capture_output=True, text=True, check=False)
            self.assertEqual(res_usage.returncode, 2, f"{script.name} missing-args should exit 2")


if __name__ == "__main__":
    unittest.main()
