# jiaf-open-kit

English | [简体中文](./README.zh-CN.md)

A public collection of open-source **Agent Skills** and AI workflow projects by [JasperCQ](https://github.com/JasperCQ).

Each skill or project lives in its own self-contained folder with independent documentation, license, and tests. Open any folder below for prerequisites, usage examples, and configuration details.

## Skills (`skills/`)

| Skill | Summary | Docs | Install |
| :--- | :--- | :--- | :--- |
| [`jiaf-codex-commander`](./skills/jiaf-codex-commander/) | Orchestrate local Codex CLI as an execution worker from any interactive host agent, with effort tiering, strict JSON receipts, token accounting, bounded 2-round rework, and 4 approval redlines. | [EN](./skills/jiaf-codex-commander/README.md) · [中文](./skills/jiaf-codex-commander/README.zh-CN.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-codex-commander` |
| [`jiaf-ui`](./skills/jiaf-ui/) | Opinionated UI/UX design & engineering workflow with bold exploration, user-curated personal taste library, Single/Dual-Host three-route handoffs, bounded 3-round A/B blind review, and zero-dependency browser audit (`ui-audit.mjs`). | [EN](./skills/jiaf-ui/README.md) · [中文](./skills/jiaf-ui/README.zh-CN.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui` |
| [`jiaf-motion`](./skills/jiaf-motion/) | Engine-agnostic AI motion graphics workflow with quantitative craft physics, 4 spatial camera grammars against flat PPT slides, 8 visual world style cards, user-curated personal motion taste library, and zero-dependency Chrome CDP + FFmpeg render/audit scripts (`motion-render.mjs`, `motion-audit.mjs`). | [EN](./skills/jiaf-motion/README.md) · [中文](./skills/jiaf-motion/README.zh-CN.md) | `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion` |

## Projects (`projects/`)

Standalone open-source tools and non-skill projects live under [`projects/`](./projects/).

## How This Repository Is Organized

```text
jiaf-open-kit/
├── LICENSE                 # Repository-wide MIT License
├── README.md               # Collection index (English)
├── README.zh-CN.md         # Collection index (Chinese)
├── scripts/
│   └── verify_repo.py      # Validates all skills and runs their unit tests
├── skills/
│   └── <skill-name>/       # Self-contained Agent Skill (README, SKILL.md, LICENSE, scripts, tests)
└── projects/
    └── <project-name>/     # Standalone open-source projects
```

### Installing Skills

Any skill under `skills/` can be installed individually (requires Node.js & npm):

```bash
npx skills add JasperCQ/jiaf-open-kit --skill <skill-name>
```

Or list all available skills in this repository:

```bash
npx skills add JasperCQ/jiaf-open-kit --list
```

> Each skill has its own external runtime, account, and permission requirements—see the individual skill's README before running live tasks.

## Verification & Maintenance

Run structure checks, sanitization checks, and all skill unit tests locally (Python 3.9+, zero third-party deps, no model calls):

```bash
python3 scripts/verify_repo.py
```

## Contributing & License

- See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md).
- Licensed under the [MIT License](./LICENSE).
