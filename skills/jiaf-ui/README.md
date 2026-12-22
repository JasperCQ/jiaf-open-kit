# jiaf-ui

English | [简体中文](./README.zh-CN.md)

An opinionated UI/UX design & engineering Agent Skill for web apps, brand landing pages, SaaS workbenches, multi-direction exploration, reference reproduction, and bounded visual/UX reviews.

## Why This Exists (and How It Differs from Generic UI Skills)

Most UI prompts rely on one-size-fits-all style blacklists ("never use gradients, never use purple, never use cards") and still produce generic, forgettable layouts. **`jiaf-ui`** takes a different approach:

- **Opinionated exploration, not safe templates**: Starts with 8–12 intentionally low-detail, bold creative directions so you can react intuitively—even without design jargon—before narrowing to 2–3 comparable previews.
- **User-curated personal taste library (clean empty starter)**: Ships with zero private author cases or hardcoded paths. On first run, your Agent initializes a clean personal taste directory (`~/.jiaf-ui/` or project-local `.jiaf-ui/`) from `templates/` where you can drop favorite URLs anytime—or optionally opt in to a **Daily 3-Site Aesthetic Curation** workflow.
- **Three-route workflow (Single-Host default, optional Dual-Host)**:
  - Works out of the box with any single AI coding agent.
  - Optionally splits work across a creative/review host (e.g., Antigravity / Gemini) and a single-thread engineering worker (e.g., Codex CLI via [`jiaf-codex-commander`](../jiaf-codex-commander/)) across **Type 1 (Creative Exploration)**, **Type 2 (SaaS Workbench)**, and **Type 3 (Brand Landing Page)**—requiring at least **2 section-level anchors** (hero + below-the-fold mid-section) on multi-screen landing pages so lower sections match hero craft.
- **Locked-concept fidelity & bounded A/B blind review**: Approved concepts remain enforceable targets rather than loose "inspiration." Visual reviews run in a fresh context without builder history or excuses, inspect both above-the-fold and full-page screenshots on multi-screen pages, report **Fidelity / Aesthetics / Usability** separately, and hard-cap automatic iterations at **3 rounds**.
- **Visual subtraction & copywriting co-editing**: Trims redundant text and competing decoration once the visual structure clicks, then walks through key headlines and CTAs with you.
- **Zero-dependency deterministic browser audit (`scripts/ui-audit.mjs`)**: Captures desktop/mobile viewport and full-page screenshots (`--full`, plus automatic `*-full.png` on tall pages in `--audit` without stretching `100vh`/`100svh` heroes), keyboard focus traversal, layout shift (CLS), contrast, overflow, and interactive clues using only Node.js built-ins + Chrome DevTools Protocol.

## Prerequisites

- **Node.js & npm** (for `npx skills add`)
- Core design methodology, templates, and Single-Host workflow require **no additional runtime, paid APIs, or third-party packages**.

## Installation

### Option 1: Copyable Agent Request (Recommended)

> Please install `jiaf-ui` using `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui`, verify discovery, initialize my personal taste directory (`~/.jiaf-ui/`) from its templates if it does not exist yet, and confirm `node <skill_dir>/scripts/ui-audit.mjs --help` works—without creating any scheduled tasks unless I ask.

### Option 2: Direct CLI Command

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-ui
```

## Example Prompts

- **Creative exploration (Type 1)**: *"Use `jiaf-ui` to explore visual directions for my personal portfolio—give me 10 bold, distinct concepts first before building anything."*
- **Brand landing page (Type 3)**: *"Use `jiaf-ui` to design and build a brand landing page for our developer tool, lock the hero visual first, run visual subtraction, and co-edit the main headlines with me."*
- **SaaS workbench (Type 2)**: *"Use `jiaf-ui` to redesign our billing & usage dashboard—define the minimal `DESIGN.md` and state checklist first, keep real interactive flows, and verify desktop + mobile."*
- **Deterministic UX audit**: *"Run `jiaf-ui`'s `ui-audit.mjs` on `./dist/index.html` with `--size desktop,mobile --audit`, walk through the core form flow, and rank the top 3 usability issues by user impact."*
- **Personal taste library & optional daily curation**: *"Use `jiaf-ui` to inspect `https://example.com` visually and add it to my taste library—I love the typography hierarchy, not the color scheme."* / *"Set up `jiaf-ui`'s optional Daily 3-Site Curation for me."*

## Installation vs. Optional Runtime Capabilities

Installing `jiaf-ui` only adds workflow instructions, clean starter templates, and `scripts/ui-audit.mjs` to your local skill directory. Optional capabilities depend on your local environment:

| Capability | Requirement | Notes |
| :--- | :--- | :--- |
| Core UI/UX design methodology & templates | None | Works immediately in any single host agent |
| Deterministic browser preflight (`scripts/ui-audit.mjs`) | **Node.js 22+** & local **Chrome/Chromium** (or `UI_AUDIT_CHROME`) | Zero npm dependencies; heuristic clues, not a full WCAG certification or aesthetic score |
| Live site inspection & Daily 3-Site Curation | Any browser automation tool available to your host | Opt-in only; never auto-enabled without your consent |
| Dual-Host collaboration (Creative/Review + Engineering) | Optional second worker such as [`jiaf-codex-commander`](../jiaf-codex-commander/) | Optional; Single-Host mode is the default |

> You stay in control of all browser logins, scheduled automations, paid media generation (if you choose to use external ImageGen/video services), and external publishing decisions.

## Directory Layout

```text
jiaf-ui/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                           # Core routing, onboarding & review protocol
├── references/
│   ├── case-library.md                # User-curated taste library methodology
│   ├── daily-curation.md              # Optional Daily 3-Site Curation & host setup
│   ├── design.md                      # From product task to locked implementation
│   ├── dual-host-workflow.md          # Three-route matrix & optional Dual-Host handoff
│   ├── exploration.md                 # Divergent imagery -> convergent previews
│   ├── review.md                      # Risk-based checks & fresh-context 3-round A/B review
│   ├── sources.md                     # Public inspirations & boundaries
│   └── ux-flow.md                     # Non-aesthetic task-flow walkthrough checklist
├── scripts/
│   └── ui-audit.mjs                   # Zero-dependency Node 22+ / CDP browser audit
├── templates/
│   ├── case-card.md                   # Reusable single-site case card template
│   ├── case-library.md                # Clean empty case index starter
│   ├── daily-history.json             # Clean empty dedup history starter
│   └── style-profile.md               # 3-tier personal taste profile starter
└── tests/
    └── test_jiaf_ui.py                # Local unit tests (no LLM or network calls)
```

## Local Verification & License

Run the local unit test suite (Python 3.9+, zero external dependencies, no LLM or network calls):

```bash
python3 -m unittest discover -s skills/jiaf-ui/tests
```

Licensed under the [MIT License](./LICENSE).
