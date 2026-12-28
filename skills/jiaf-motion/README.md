# jiaf-motion

English | [简体中文](./README.zh-CN.md)

An opinionated, **engine-agnostic AI motion graphics Agent Skill** that eliminates flat "solid-background popping-text PPT slides" by combining quantitative motion physics, 4 spatial camera grammars, 8 visual world style families, a user-curated personal motion taste library, and zero-dependency Chrome CDP + FFmpeg rendering & auditing scripts.

Sister skill to [`jiaf-ui`](../jiaf-ui/) inside `JasperCQ/jiaf-open-kit`.

## Why This Exists

Most AI-generated motion clips fail for one structural reason: they think in **2D PowerPoint slides** (static backdrop → clear screen → pop centered bullets → repeat) dressed up with generic "Page Chrome" (corner badges, `02 / SPEAK` counters, fake progress bars, frosted glass cards, and dead static holds).

**`jiaf-motion`** fixes the structure instead of slapping on ad-hoc patches:

- **Spatial Camera as a First-Class Citizen**: Even 5–30s talking-head inserts default to continuous space (**Infinite Canvas Camera**, **2.5D Depth Stage / Collage**, **Continuity / Object Morph**, or **3D Camera World**) rather than slide-flipping.
- **Quantitative Craft Physics Built In (`references/craft-physics.md`)**: Distilled from 4,288 real professional motion arcs—10–12f entry, 13–14f exit, 58% deceleration on landing / 37% acceleration on exit, 6:1 translate-vs-fade ratio, 96% momentum hard cuts, never scaling from 0, 6f CTA beats, visual leading speech by 0.2s, single hue per act, and 10 anti-Page Chrome redlines.
- **Format × Style & Space Decoupling**: 6 narrative formats (`references/formats.md`) cleanly decoupled from 8 visual world families (`references/styles/INDEX.md` + 8 compact 40–60 line style cards loaded on demand). When direction is open, your Agent renders **3 contrasting real-code styleframes** (`--still`) so you choose visually before committing to a full timeline.
- **User-Curated Personal Motion Taste Library (`~/.jiaf-motion/`)**: Ships with clean empty starters (`templates/`)—zero private cases or hardcoded paths. Drop favorite videos/links anytime for contiguous-frame deconstruction, or optionally opt in to **Daily 3-Motion Curation** (2 practical creator packages + 1 pro motion design; OFF by default).
- **Engine-Agnostic (Plan A) + Zero-npm-Dependency Scripts**: Works seamlessly with **Remotion** and **HyperFrames** projects, and ships its own zero-npm-dependency deterministic pipeline:
  - `scripts/motion-render.mjs`: Chrome CDP + FFmpeg renderer driving `window.__seek(t)` (and GSAP global timelines) with Frame 0 poster baking (`--poster-time`), alpha channel export (`--alpha prores|webm`), and styleframe still extraction (`--still`).
  - `scripts/motion-audit.mjs`: Deterministic anti-PPT DOM gate (`C1–C7`, `D1`, `P1`, `T1`, `V1–V5`, `O1` with `[data-ui="captured"]` exemption), transition joint contact sheet (`contact-sheet.png`), and FFmpeg frame-level video audit (duration/fps, static dead frames `> 3f`, trailing hold `> 1.4s`, Frame 0 non-black cover check).

## Prerequisites

- **Node.js & npm** (for `npx skills add`)
- **Node.js 22+**, local **Chrome / Chromium** (or `MOTION_CHROME`), and **FFmpeg / FFprobe** in `PATH` (for running `scripts/motion-render.mjs` and `scripts/motion-audit.mjs`)
- Core motion methodology, style cards, and templates require **zero third-party npm packages or paid APIs**.

## Installation

### Option 1: Copyable Agent Request (Recommended)

> Please install `jiaf-motion` using `npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion`, verify discovery, initialize my personal motion taste directory (`~/.jiaf-motion/`) from its `templates/` if it does not exist yet, and run `node <skill_dir>/scripts/motion-render.mjs --help` and `node <skill_dir>/scripts/motion-audit.mjs --help` to confirm my local Chrome/FFmpeg tooling is ready—without creating any scheduled tasks unless I ask.

### Option 2: Direct CLI Command

```bash
npx skills add JasperCQ/jiaf-open-kit --skill jiaf-motion
```

## Example Prompts

- **Talking-head spatial insert (Route 2)**: *"Use `jiaf-motion` to build a 12-second 16:9 spatial explainer insert for this talking-head paragraph—use the Paper Collage / 2.5D depth stage world, lock `MOTION-BRIEF.md` first, run `motion-audit.mjs`, and render both an MP4 preview and a transparent ProRes 4444 overlay."*
- **Open-direction full clip exploration (Route 3)**: *"Use `jiaf-motion` to design a 20-second launch teaser for our developer tool. Pick 3 contrasting visual worlds and render 3 real-code styleframes with `--still` first before building the full timeline."*
- **Targeted local polish (Route 1)**: *"Use `jiaf-motion` for a targeted 4-step tweak on `./scene.html`: slow the camera zoom between 2.0s and 3.5s and fix the label overlap at 3.2s without touching other beats, then re-audit that window."*
- **Audit an existing HTML scene or MP4**: *"Run `jiaf-motion`'s `motion-audit.mjs` on `./scene.html` and `--video ./output.mp4`, inspect `contact-sheet.png`, and report any Page Chrome violations, dead frames, or Frame 0 issues."*
- **Deconstruct a favorite reference / optional daily curation**: *"Use `jiaf-motion` to deconstruct this motion clip via contiguous frames and save a case card into `~/.jiaf-motion/`."* / *"Enable `jiaf-motion`'s optional Daily 3-Motion Curation for me."*

## Installation vs. Runtime Capabilities

Installing `jiaf-motion` only copies workflow docs, style cards, clean templates, and zero-dependency scripts into your local skill folder.

| Capability | Requirement | Notes |
| :--- | :--- | :--- |
| Methodology, 6 formats, 8 style cards, `MOTION-BRIEF.md` | None | Works immediately with any single host agent and any engine (HTML, Remotion, HyperFrames) |
| Deterministic rendering (`scripts/motion-render.mjs`) | **Node.js 22+**, local **Chrome/Chromium** (`MOTION_CHROME`), **FFmpeg** | Zero npm deps; supports MP4, Frame 0 poster baking, alpha ProRes/WebM, and `--still` PNGs |
| Deterministic auditing (`scripts/motion-audit.mjs`) | **Node.js 22+**, local **Chrome/Chromium**, **FFmpeg / FFprobe** | Exit codes: `0` PASS, `1` FAIL, `2` usage error; heuristic & pixel-diff gate, not a substitute for human taste |
| Reference video scraping & Daily 3-Motion Curation | Host browser tool + local FFmpeg (for video frame extraction) | Opt-in only; never creates schedules or triggers paid media calls without explicit approval |

## Directory Layout

```text
jiaf-motion/
├── LICENSE
├── README.md
├── README.zh-CN.md
├── SKILL.md                           # Master router, onboarding, MOTION-BRIEF & boundaries
├── references/
│   ├── formats.md                     # 6 decoupled narrative formats & asset checklists
│   ├── craft-physics.md               # Quantitative physics (4,288 arcs) & 10 anti-PPT redlines
│   ├── case-library.md                # ~/.jiaf-motion/ 4-step injection & contiguous-frame method
│   ├── daily-curation.md              # Optional Daily 3-Motion Curation (opt-in)
│   ├── engines.md                     # Plan A: zero-dep __seek(t) + Remotion / HyperFrames
│   ├── review.md                      # Dual-script audit + contact sheet + 3-round blind review
│   ├── sources.md                     # Open-source acknowledgements & boundaries
│   └── styles/
│       ├── INDEX.md                   # 8 visual worlds + 4 spatial cameras + MOTION-BRIEF template
│       ├── hand-drawn-sketch.md       # 1. Hand-Drawn Sketch / Chalkboard
│       ├── paper-collage.md           # 2. Paper Collage / Documentary Investigation
│       ├── pixel-retro.md             # 3. Pixel / Retro Game / CRT
│       ├── diorama-stopmotion.md      # 4. Diorama / Stop-Motion / 3D Worlds
│       ├── vector-comic.md            # 5. Flat Vector Explainer / Comic Pop
│       ├── spatial-diagram.md         # 6. Spatial Diagram / Map & Dynamic Simulation
│       ├── cinema-evidence.md         # 7. Widescreen Cinema / Instrument Evidence / Shader
│       └── living-screencast.md       # 8. Living Screencast Space (Tech & Product)
├── scripts/
│   ├── _cdp.mjs                       # Zero-dep local Chrome/Chromium CDP helper
│   ├── motion-render.mjs              # Deterministic frame-stepped renderer (MP4 / alpha / stills)
│   └── motion-audit.mjs               # Anti-PPT DOM gate + joint contact sheet + FFmpeg video audit
├── templates/                         # Clean empty starters copied to ~/.jiaf-motion/ on first run
│   ├── motion-profile.md
│   ├── case-library.md
│   ├── case-card.md
│   └── daily-history.json
└── tests/
    ├── smoke-test.mjs                 # End-to-end offline audit + render + video check
    ├── test_jiaf_motion.py            # Fast repo-verifier unit tests (structure & hygiene)
    └── fixtures/
        ├── slop-ppt.html              # Anti-pattern fixture (expected FAIL)
        └── spatial-canvas.html        # 6s 2.5D spatial canvas fixture (expected PASS)
```

## Local Verification & License

Run the fast metadata/hygiene unit tests (Python 3.9+, zero deps):

```bash
python3 -m unittest discover -s skills/jiaf-motion/tests
```

Run the full offline end-to-end render + audit smoke test (requires Node 22+, Chrome/Chromium, FFmpeg):

```bash
node skills/jiaf-motion/tests/smoke-test.mjs
```

Licensed under the [MIT License](./LICENSE).
