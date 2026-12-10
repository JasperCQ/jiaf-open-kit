#!/usr/bin/env python3
"""Verify repository structure, skill metadata, sanitization, and unit tests.

Runs locally with Python 3.9+ standard library only (zero external deps, no LLM calls).
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
SKILLS_DIR = REPO_ROOT / "skills"

REQUIRED_SKILL_FILES = ("SKILL.md", "README.md", "LICENSE")
PERSONAL_PATH_RE = re.compile(r"(?:/Users/[A-Za-z0-9._-]+/|/home/[A-Za-z0-9._-]+/|C:\\\\Users\\\\[A-Za-z0-9._-]+\\\\)")
TEXT_SUFFIXES = {".md", ".py", ".json", ".sh", ".yaml", ".yml", ".toml"}


def parse_frontmatter(skill_md: Path) -> Dict[str, str]:
    text = skill_md.read_text(encoding="utf-8")
    lines = text.splitlines()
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


def verify_skill(skill_dir: Path) -> Tuple[List[str], int]:
    errors: List[str] = []
    tests_run = 0

    for rel in REQUIRED_SKILL_FILES:
        if not (skill_dir / rel).is_file():
            errors.append(f"{skill_dir.name}: missing required file {rel}")

    skill_md = skill_dir / "SKILL.md"
    if skill_md.is_file():
        try:
            meta = parse_frontmatter(skill_md)
            if meta.get("name") != skill_dir.name:
                errors.append(
                    f"{skill_dir.name}: SKILL.md frontmatter name={meta.get('name')!r} != dir name {skill_dir.name!r}"
                )
            if not meta.get("description"):
                errors.append(f"{skill_dir.name}: SKILL.md frontmatter missing description")
        except ValueError as exc:
            errors.append(f"{skill_dir.name}: {exc}")

    schemas_dir = skill_dir / "schemas"
    if schemas_dir.is_dir():
        for schema_file in sorted(schemas_dir.glob("*.json")):
            try:
                json.loads(schema_file.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                errors.append(f"{skill_dir.name}: invalid JSON in {schema_file.name}: {exc}")

    for path in sorted(skill_dir.rglob("*")):
        if not path.is_file() or "__pycache__" in path.parts:
            continue
        if path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        content = path.read_text(encoding="utf-8", errors="replace")
        match = PERSONAL_PATH_RE.search(content)
        if match:
            rel_path = path.relative_to(REPO_ROOT)
            errors.append(f"{rel_path}: hardcoded personal path detected ({match.group(0)!r})")

    tests_dir = skill_dir / "tests"
    if tests_dir.is_dir() and any(tests_dir.glob("test_*.py")):
        tests_run += 1
        res = subprocess.run(
            [sys.executable, "-m", "unittest", "discover", "-s", str(tests_dir)],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode != 0:
            errors.append(
                f"{skill_dir.name}: unit tests failed:\n{res.stdout}\n{res.stderr}".strip()
            )

    return errors, tests_run


def main() -> int:
    if not SKILLS_DIR.is_dir():
        print("ERROR: skills/ directory not found", file=sys.stderr)
        return 1

    skill_dirs = sorted(p for p in SKILLS_DIR.iterdir() if p.is_dir() and not p.name.startswith("."))
    if not skill_dirs:
        print("ERROR: no skills found under skills/", file=sys.stderr)
        return 1

    all_errors: List[str] = []
    total_suites = 0
    for skill_dir in skill_dirs:
        errs, suites = verify_skill(skill_dir)
        all_errors.extend(errs)
        total_suites += suites
        status = "OK" if not errs else "FAIL"
        print(f"[{status}] skills/{skill_dir.name}")

    if all_errors:
        print("\nVerification failed:", file=sys.stderr)
        for err in all_errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"\nVerified {len(skill_dirs)} skill(s) and {total_suites} test suite(s) with 0 errors.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
