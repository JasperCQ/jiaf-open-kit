#!/usr/bin/env node
/**
 * jiaf-motion deterministic motion audit (zero npm dependencies).
 * 1) DOM Anti-PPT gate (C1-C7, D1, P1, T1, V1-V5, O1; exempts [data-ui="captured"])
 * 2) Transition joint frame extraction & contact-sheet.png generation
 * 3) FFprobe/FFmpeg video frame-level audit (duration/fps, static dead frames >3f, tail hold >1.4s, Frame 0 cover)
 *
 * Exit codes: 0 = PASS, 1 = FAIL, 2 = usage error.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { launchBrowser, parseSize, runExternal, serveTarget } from './_cdp.mjs';

const HELP = `jiaf-motion 确定性动效体检脚本（零 npm 依赖）
用法：node scripts/motion-audit.mjs [<scene.html|http(s)://URL>] [选项]

选项：
  --video <file.mp4>      对已渲染视频运行 FFprobe/FFmpeg 帧级体检（可单独运行，也可与 HTML 联动）
  --duration <秒>         预期时长（默认取 meta 或 6）
  --fps <帧率>            预期帧率（默认取 meta 或 30）
  --size <WxH>            HTML 审计画布分辨率（默认取 meta 或 1920x1080）
  --joints <t1,t2,...>    转场交界抽帧秒数列表（默认取 meta.joints 或自动采样 6 个关键时刻）
  --out <目录>            输出 contact-sheet.png 与 audit-report.json 的目录（默认 ./motion-audit-out）
  --root <目录>           本地 HTML 静态资源根目录
  --max-dead-frames <n>   正文允许的最大连续静止死帧数（默认 3）
  --max-tail-hold <秒>    片尾允许的最大静止干晾秒数（默认 1.4）
  --wait <毫秒>           页面加载后额外等待毫秒数（默认 250）
  --json                  向 stdout 输出结构化 JSON 报告
  --help                  显示本帮助

检查覆盖：
  DOM 去 PPT 味门禁：C1 角落小标、C2 宽字距大写小标、C3 章节计数器、C4 BPM/FPS 元数据、
                     C6 页眉页脚横线、C7 眉题压大标题、D1 左标题右卡片 PPT 排版、P1 假进度条、
                     T1 逐字打字机标题、V1-V5 Vibe-coded UI 卡片、O1 文本溢出/重叠
                     （真实产品截图容器标注 [data-ui="captured"] 自动豁免）
  视频帧级体检：     时长/帧率校验、正文连续静止死帧 >3f、结尾干晾 >1.4s、Frame 0 非黑屏封面校验

退出码：0=PASS，1=FAIL，2=用法错误。`;

class UsageError extends Error {}

function parseArgs(argv) {
  const opts = {
    out: './motion-audit-out',
    maxDeadFrames: 3,
    maxTailHold: 1.4,
    wait: 250,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (a === '--json') {
      opts.json = true;
    } else if (['--video', '--duration', '--fps', '--size', '--joints', '--out', '--root', '--max-dead-frames', '--max-tail-hold', '--wait'].includes(a)) {
      const next = argv[++i];
      if (!next || next.startsWith('--')) throw new UsageError(`Missing value for ${a}`);
      const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      opts[key] = next;
    } else if (a.startsWith('--')) {
      throw new UsageError(`Unknown option: ${a}`);
    } else if (!opts.target) {
      opts.target = a;
    } else {
      throw new UsageError(`Unexpected positional argument: ${a}`);
    }
  }

  if (!opts.target && !opts.video) {
    throw new UsageError('Provide an HTML/URL target and/or --video <file>. Run with --help.');
  }

  if (opts.duration !== undefined) {
    opts.duration = Number(opts.duration);
    if (!Number.isFinite(opts.duration) || opts.duration <= 0) throw new UsageError('--duration must be > 0');
  }
  if (opts.fps !== undefined) {
    opts.fps = Number(opts.fps);
    if (!Number.isFinite(opts.fps) || opts.fps <= 0) throw new UsageError('--fps must be > 0');
  }
  if (opts.joints !== undefined) {
    opts.jointTimes = opts.joints.split(',').map((s) => {
      const n = Number(s.trim());
      if (!Number.isFinite(n) || n < 0) throw new UsageError(`Invalid --joints timestamp: ${s}`);
      return n;
    });
  }
  opts.maxDeadFrames = Number(opts.maxDeadFrames);
  opts.maxTailHold = Number(opts.maxTailHold);
  opts.wait = Number(opts.wait);
  if (!Number.isFinite(opts.maxDeadFrames) || opts.maxDeadFrames < 0) throw new UsageError('--max-dead-frames must be >= 0');
  if (!Number.isFinite(opts.maxTailHold) || opts.maxTailHold < 0) throw new UsageError('--max-tail-hold must be >= 0');
  if (!Number.isFinite(opts.wait) || opts.wait < 0) throw new UsageError('--wait must be >= 0');

  return opts;
}

/**
 * Serialized into browser page context to audit anti-PPT DOM rules at current seek time.
 * Exempts any element inside [data-ui="captured"].
 */
function inspectMotionDom() {
  const findings = [];
  const W = window.innerWidth;
  const H = window.innerHeight;

  const isExempt = (el) => Boolean(el.closest('[data-ui="captured"]'));
  const elLabel = (el) => {
    if (!el) return 'document';
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
      : '';
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  };
  const directText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  const fullText = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const parseRgba = (str) => {
    const m = String(str || '').match(/^rgba?\(([^)]+)\)$/i);
    if (!m) return null;
    const nums = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return nums.length >= 3 ? [nums[0], nums[1], nums[2], nums[3] ?? 1] : null;
  };
  const isVisibleOnStage = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) return false;
    if (r.right <= 0 || r.left >= W || r.bottom <= 0 || r.top >= H) return false;
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) <= 0.05) {
        return false;
      }
    }
    return true;
  };
  const add = (rule, el, detail, severity = 'error') => {
    findings.push({ rule, severity, element: elLabel(el), detail });
  };

  const all = [...document.querySelectorAll('body *')].filter(
    (el) => !el.closest('script,style,noscript,defs') && !isExempt(el) && isVisibleOnStage(el)
  );

  // Track visible text nodes for overlap / eyebrow checks
  const textEntries = [];
  const headlineCandidates = [];

  for (const el of all) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const dt = directText(el);
    const ft = fullText(el);
    const fontSize = parseFloat(s.fontSize) || 0;
    const letterSpacing = s.letterSpacing === 'normal' ? 0 : parseFloat(s.letterSpacing) || 0;
    const radius = parseFloat(s.borderTopLeftRadius) || 0;
    const bg = parseRgba(s.backgroundColor);
    const borderTop = parseFloat(s.borderTopWidth) || 0;
    const borderBottom = parseFloat(s.borderBottomWidth) || 0;
    const borderLeft = parseFloat(s.borderLeftWidth) || 0;
    const borderRight = parseFloat(s.borderRightWidth) || 0;
    const hasBorder = (borderTop > 0 && parseRgba(s.borderTopColor)?.[3] > 0.05)
      || (borderBottom > 0 && parseRgba(s.borderBottomColor)?.[3] > 0.05)
      || (borderLeft > 0 && parseRgba(s.borderLeftColor)?.[3] > 0.05)
      || (borderRight > 0 && parseRgba(s.borderRightColor)?.[3] > 0.05);

    // Record leaf-ish text entries
    if (dt && !el.closest('svg')) {
      textEntries.push({ el, r, s, fontSize, text: dt, full: ft });
      if (fontSize >= 38) {
        headlineCandidates.push({ el, r, fontSize, text: ft });
      }
    }

    // C1: Corner small badge / HUD label
    const nearTop = r.top >= -4 && r.top <= H * 0.095;
    const nearBottom = r.bottom <= H + 4 && r.bottom >= H * 0.905;
    const nearLeft = r.left >= -4 && r.left <= W * 0.10;
    const nearRight = r.right <= W + 4 && r.right >= W * 0.90;
    if ((nearTop || nearBottom) && (nearLeft || nearRight) && r.width <= 320 && r.height <= 64 && ft.length >= 2 && ft.length <= 40) {
      const hasCornerStyle = s.position === 'fixed' || s.position === 'absolute' || fontSize <= 18;
      if (hasCornerStyle && dt) {
        add('C1', el, `Corner small badge/label detected ("${ft.slice(0, 32)}")`);
      }
    }

    // C2: Tracked-out uppercase micro-caps label
    if (dt && fontSize > 0 && fontSize <= 20) {
      const ratio = letterSpacing / fontSize;
      const isCaps = s.textTransform === 'uppercase' || (/^[A-Z0-9\s/·•—–_-]{4,}$/.test(dt) && /[A-Z]{2}/.test(dt));
      if (isCaps && (ratio >= 0.14 || letterSpacing >= 2.2)) {
        add('C2', el, `Wide-tracked uppercase micro-label (font=${fontSize.toFixed(1)}px, tracking=${letterSpacing.toFixed(1)}px, "${dt.slice(0, 36)}")`);
      }
    }

    // C3: Section counter ("02 / SPEAK", "01/04", "CHAPTER 02", "SLIDE 03")
    if (dt) {
      if (
        /^\s*0?\d{1,2}\s*[\/|·•—–-]\s*(?:0?\d{1,2}|[A-Z][A-Z0-9 _-]{1,18}|[\u4e00-\u9fff]{1,6})\s*$/.test(dt)
        || /^\s*(?:SECTION|CHAPTER|PART|SLIDE|ACT)\s*0?\d{1,2}\b/i.test(dt)
      ) {
        add('C3', el, `Slide section counter detected ("${dt.slice(0, 36)}")`);
      }
    }

    // C4: Fake BPM / FPS / REC / Timecode metadata
    if (dt && /\b(?:\d{2,3}\s*BPM|\d{2,3}\s*FPS|ISO\s*\d{3,4}|\d{2}:\d{2}:\d{2}(?:[:.]\d{2})?)\b/i.test(dt) || /\bREC\s*[●•◉]/i.test(dt)) {
      add('C4', el, `Decorative technical metadata detected ("${dt.slice(0, 40)}")`);
    }

    // C6: Header / Footer horizontal hairline rule
    const isThinWideLine = r.width >= W * 0.55 && r.height <= 3 && (bg?.[3] > 0.05 || borderTop > 0 || borderBottom > 0 || el.tagName === 'HR');
    const isEdgeBarWithRule = r.width >= W * 0.7 && (
      (r.top <= H * 0.16 && borderBottom >= 1 && borderBottom <= 3 && parseRgba(s.borderBottomColor)?.[3] > 0.05)
      || (r.bottom >= H * 0.84 && borderTop >= 1 && borderTop <= 3 && parseRgba(s.borderTopColor)?.[3] > 0.05)
    );
    if ((isThinWideLine && (r.top <= H * 0.18 || r.bottom >= H * 0.82)) || isEdgeBarWithRule) {
      add('C6', el, `Header/footer horizontal hairline rule (${Math.round(r.width)}x${Math.round(r.height)}px at y=${Math.round(r.top)})`);
    }

    // P1: Fake progress bar
    const isExplicitProgress = el.tagName === 'PROGRESS' || el.getAttribute('role') === 'progressbar' || /progress/i.test(`${el.id} ${el.className}`);
    const isEdgeStrip = r.height >= 2 && r.height <= 14 && r.width >= W * 0.18 && (r.top <= H * 0.12 || r.bottom >= H * 0.88);
    if ((isExplicitProgress && r.width >= 80 && r.height <= 24) || (isEdgeStrip && el.children.length === 1 && el.children[0].getBoundingClientRect().width < r.width * 0.98 && el.children[0].getBoundingClientRect().height <= 14)) {
      add('P1', el, `Fake progress bar detected (${Math.round(r.width)}x${Math.round(r.height)}px)`);
    }

    // T1: Typewriter headline indicator (explicit blinking caret/cursor or data-typewriter)
    if (
      el.hasAttribute('data-typewriter')
      || /typewriter|typing-cursor|blink-caret/i.test(`${el.id} ${el.className}`)
      || (dt && /^[|▌▎_]$/.test(dt) && el.parentElement && parseFloat(getComputedStyle(el.parentElement).fontSize) >= 32)
    ) {
      add('T1', el, `Typewriter headline/caret indicator detected`);
    }

    // V1: Glowing pill badge
    const isPill = radius >= 16 && r.height >= 18 && r.height <= 52 && r.width >= 50 && r.width <= 360 && ft.length > 0 && ft.length <= 42;
    const hasGlow = s.boxShadow !== 'none' && /rgba?\([^)]+\)\s*0px\s*0px|0px\s*0px\s*\d+px/i.test(s.boxShadow);
    const hasDotChild = Boolean(el.querySelector('[class*="dot"], [class*="pulse"], [class*="status"]'));
    if (isPill && (hasGlow || hasDotChild) && (bg?.[3] > 0.05 || hasBorder)) {
      add('V1', el, `Vibe-coded glowing/status pill badge ("${ft.slice(0, 32)}")`);
    }

    // V2: Glassmorphic frosted card
    const bf = s.backdropFilter || s.webkitBackdropFilter || '';
    if (/blur\(/i.test(bf) && r.width >= 160 && r.height >= 80 && hasBorder) {
      add('V2', el, `Glassmorphic frosted UI card (${Math.round(r.width)}x${Math.round(r.height)}px, ${bf})`);
    }

    // V3: Gradient display text
    const bgClip = s.backgroundClip || s.webkitBackgroundClip || '';
    if (dt && bgClip.includes('text') && /gradient\(/i.test(s.backgroundImage || '')) {
      add('V3', el, `Gradient-clipped display text ("${dt.slice(0, 36)}")`);
    }

    // V5: Fake macOS traffic-light window chrome
    if (el.children.length >= 3 && el.children.length <= 5 && r.height <= 48) {
      const dots = [...el.children].slice(0, 3).map((c) => {
        const cr = c.getBoundingClientRect();
        const cs = getComputedStyle(c);
        return { w: cr.width, h: cr.height, rad: parseFloat(cs.borderTopLeftRadius) || 0, bg: parseRgba(cs.backgroundColor) };
      });
      const threeSmallCircles = dots.every((d) => d.w >= 7 && d.w <= 20 && Math.abs(d.w - d.h) <= 2 && d.rad >= d.w * 0.4 && d.bg && d.bg[3] > 0.7);
      if (threeSmallCircles) {
        const isRed = dots[0].bg[0] > 200 && dots[0].bg[1] < 130;
        const isYellow = dots[1].bg[0] > 200 && dots[1].bg[1] > 150 && dots[1].bg[2] < 100;
        const isGreen = dots[2].bg[1] > 150 && dots[2].bg[0] < 110;
        if (isRed && isYellow && isGreen) {
          add('V5', el, `Fake macOS traffic-light window chrome detected`);
        }
      }
    }

    // O1 (Overflow): element clips its own text via overflow:hidden
    if (dt && (s.overflowX === 'hidden' || s.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 0) {
      add('O1', el, `Horizontal text overflow clipped (scrollWidth=${el.scrollWidth} > clientWidth=${el.clientWidth})`);
    }
    if (dt && (s.overflowY === 'hidden' || s.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 0) {
      add('O1', el, `Vertical text overflow clipped (scrollHeight=${el.scrollHeight} > clientHeight=${el.clientHeight})`);
    }
  }

  // C7: Eyebrow stacked directly above large display headline
  for (const h of headlineCandidates) {
    for (const t of textEntries) {
      if (t.el === h.el || h.el.contains(t.el) || t.el.contains(h.el)) continue;
      if (t.fontSize > 22 || t.fontSize >= h.fontSize * 0.5) continue;
      const gap = h.r.top - t.r.bottom;
      const xOverlap = Math.min(h.r.right, t.r.right) - Math.max(h.r.left, t.r.left);
      if (gap >= -4 && gap <= 42 && xOverlap > 20 && t.text.length <= 42) {
        add('C7', t.el, `Eyebrow ("${t.text.slice(0, 28)}") stacked ${Math.round(gap)}px over large headline ("${h.text.slice(0, 28)}")`);
        break;
      }
    }
  }

  // D1: Left-title + right-card/device PPT split layout
  const leftHeadlines = headlineCandidates.filter((h) => h.r.left < W * 0.42 && h.r.right < W * 0.58);
  if (leftHeadlines.length > 0) {
    const rightCards = all.filter((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const bg = parseRgba(s.backgroundColor);
      const rad = parseFloat(s.borderTopLeftRadius) || 0;
      const hasBox = (bg && bg[3] > 0.15) || parseFloat(s.borderTopWidth) > 0;
      const isFlat = s.transform === 'none' || !/matrix3d|rotate/i.test(s.transform);
      return hasBox && isFlat && rad >= 8 && r.left >= W * 0.44 && r.width >= W * 0.28 && r.width <= W * 0.54 && r.height >= H * 0.30 && r.height <= H * 0.85;
    });
    if (rightCards.length > 0) {
      add('D1', rightCards[0], `Left-title + right-card static PPT split layout detected`);
    }
  }

  // V4: Uniform stacked/row KPI stat card grid (3+ uniform boxed sibling cards with big number + caption)
  const checkedParents = new Set();
  for (const el of all) {
    const parent = el.parentElement;
    if (!parent || checkedParents.has(parent)) continue;
    checkedParents.add(parent);
    const kids = [...parent.children].filter((c) => !isExempt(c) && isVisibleOnStage(c));
    if (kids.length < 3) continue;
    const statCards = kids.filter((c) => {
      const cr = c.getBoundingClientRect();
      const cs = getComputedStyle(c);
      const bg = parseRgba(cs.backgroundColor);
      const hasBox = (bg && bg[3] > 0.1) || parseFloat(cs.borderTopWidth) > 0;
      const txt = fullText(c);
      return hasBox && cr.width >= 130 && cr.width <= W * 0.42 && cr.height >= 64 && cr.height <= H * 0.45 && /\d+[%xX+kKmM]?/.test(txt) && txt.length <= 80;
    });
    if (statCards.length >= 3) {
      const widths = statCards.map((c) => c.getBoundingClientRect().width);
      const spread = (Math.max(...widths) - Math.min(...widths)) / Math.max(1, Math.min(...widths));
      if (spread < 0.25) {
        add('V4', parent, `Uniform ${statCards.length}-card KPI/stat grid detected`);
      }
    }
  }

  // O1 (Overlap): two independent visible text boxes overlapping significantly
  for (let i = 0; i < textEntries.length; i++) {
    const a = textEntries[i];
    for (let j = i + 1; j < textEntries.length; j++) {
      const b = textEntries[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // Avoid rotated-ancestor AABB false positives for sibling/same-plane non-transformed elements
      if (
        a.el.offsetParent
        && a.el.offsetParent === b.el.offsetParent
        && a.s.transform === 'none'
        && b.s.transform === 'none'
      ) {
        const aL = a.el.offsetLeft;
        const aT = a.el.offsetTop;
        const aR = aL + a.el.offsetWidth;
        const aB = aT + a.el.offsetHeight;
        const bL = b.el.offsetLeft;
        const bT = b.el.offsetTop;
        const bR = bL + b.el.offsetWidth;
        const bB = bT + b.el.offsetHeight;
        const localOW = Math.min(aR, bR) - Math.max(aL, bL);
        const localOH = Math.min(aB, bB) - Math.max(aT, bT);
        if (localOW <= 4 || localOH <= 4) continue;
      }
      const ow = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const oh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ow <= 6 || oh <= 6) continue;
      const area = ow * oh;
      const minArea = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
      if (minArea > 0 && area / minArea > 0.18) {
        add('O1', a.el, `Text overlap between "${a.text.slice(0, 24)}" and "${b.text.slice(0, 24)}"`);
      }
    }
  }

  // Return headline texts snapshot so outer loop can also catch animated char-by-char T1 typewriter
  const headlineTexts = headlineCandidates.map((h) => ({
    key: elLabel(h.el),
    text: h.text,
  }));

  return { findings, headlineTexts };
}

async function buildContactSheet(browser, frames, outPath) {
  const cols = frames.length <= 4 ? 2 : 3;
  const thumbW = 560;
  const thumbH = 315;
  const gap = 20;
  const pad = 28;
  const labelH = 32;
  const rows = Math.ceil(frames.length / cols);
  const sheetW = pad * 2 + cols * thumbW + (cols - 1) * gap;
  const sheetH = pad * 2 + 44 + rows * (thumbH + labelH) + (rows - 1) * gap;

  const cardsHtml = frames
    .map((f, i) => {
      const b64 = f.png.toString('base64');
      return `<div class="cell">
        <div class="frame-wrap"><img src="data:image/png;base64,${b64}" /></div>
        <div class="meta"><span>#${i + 1} · t=${f.time.toFixed(2)}s</span><span>f=${f.frame}</span></div>
      </div>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #141416; color: #ececf0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: ${pad}px; width: ${sheetW}px; height: ${sheetH}px; overflow: hidden; }
  header { height: 32px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; font-size: 14px; color: #a1a1aa; }
  header strong { color: #f4f4f5; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, ${thumbW}px); gap: ${gap}px; }
  .cell { background: #1e1e22; border: 1px solid #2e2e34; border-radius: 6px; overflow: hidden; }
  .frame-wrap { width: ${thumbW}px; height: ${thumbH}px; background: #000; display: flex; align-items: center; justify-content: center; }
  .frame-wrap img { max-width: 100%; max-height: 100%; display: block; }
  .meta { height: ${labelH}px; padding: 0 12px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-family: ui-monospace, SFMono-Regular, monospace; color: #d4d4d8; }
</style></head>
<body>
  <header><strong>jiaf-motion · Transition Joint Contact Sheet</strong><span>${frames.length} sampled frames</span></header>
  <div class="grid">${cardsHtml}</div>
</body></html>`;

  const sheetPage = await browser.openPage({
    html,
    width: sheetW,
    height: sheetH,
    waitMs: 120,
  });
  try {
    const png = await sheetPage.capturePng();
    await fs.writeFile(outPath, png);
  } finally {
    await sheetPage.close();
  }
}

async function auditVideo(videoPath, opts) {
  const absPath = path.resolve(videoPath);
  const findings = [];

  // 1) ffprobe metadata
  const probeRes = await runExternal('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,r_frame_rate,avg_frame_rate,nb_frames,duration',
    '-show_entries', 'format=duration',
    '-of', 'json',
    absPath,
  ]);
  if (probeRes.code !== 0) {
    throw new Error(`ffprobe failed on ${absPath}:\n${probeRes.stderr}`);
  }
  const probe = JSON.parse(probeRes.stdout.toString('utf8'));
  const stream = probe.streams?.[0];
  if (!stream) throw new Error(`No video stream found in ${absPath}`);

  const parseRate = (r) => {
    if (!r) return 0;
    const [n, d] = String(r).split('/').map(Number);
    return d ? n / d : Number(r) || 0;
  };
  const measuredFps = parseRate(stream.avg_frame_rate) || parseRate(stream.r_frame_rate);
  const measuredDuration = Number(probe.format?.duration || stream.duration || 0);

  if (opts.expectedDuration !== undefined && Math.abs(measuredDuration - opts.expectedDuration) > 0.18) {
    findings.push({
      rule: 'VIDEO_DURATION',
      severity: 'error',
      element: path.basename(absPath),
      detail: `Duration mismatch: measured ${measuredDuration.toFixed(2)}s vs expected ${opts.expectedDuration.toFixed(2)}s`,
    });
  }
  if (opts.expectedFps !== undefined && Math.abs(measuredFps - opts.expectedFps) > 0.5) {
    findings.push({
      rule: 'VIDEO_FPS',
      severity: 'error',
      element: path.basename(absPath),
      detail: `FPS mismatch: measured ${measuredFps.toFixed(2)} vs expected ${opts.expectedFps}`,
    });
  }

  // 2) Extract 160x90 grayscale raw frames via ffmpeg for fast deterministic pixel-diff analysis
  const sampleW = 160;
  const sampleH = 90;
  const frameBytes = sampleW * sampleH;
  const rawRes = await runExternal('ffmpeg', [
    '-v', 'error',
    '-i', absPath,
    '-vf', `scale=${sampleW}:${sampleH},format=gray`,
    '-f', 'rawvideo',
    'pipe:1',
  ]);
  if (rawRes.code !== 0) {
    throw new Error(`ffmpeg frame decode failed:\n${rawRes.stderr}`);
  }

  const buf = rawRes.stdout;
  const frameCount = Math.floor(buf.length / frameBytes);
  if (frameCount < 2) {
    throw new Error(`Video has fewer than 2 decodable frames (${frameCount})`);
  }

  // Frame 0 non-black & non-flat cover check
  let sum0 = 0;
  for (let i = 0; i < frameBytes; i++) sum0 += buf[i];
  const mean0 = sum0 / frameBytes;
  let var0 = 0;
  for (let i = 0; i < frameBytes; i++) {
    const d = buf[i] - mean0;
    var0 += d * d;
  }
  const std0 = Math.sqrt(var0 / frameBytes);

  if (mean0 < 8 || std0 < 3.5) {
    findings.push({
      rule: 'FRAME0_BLANK',
      severity: 'error',
      element: 'frame-0',
      detail: `Frame 0 cover appears blank/black/flat (meanLuma=${mean0.toFixed(1)}, stdDev=${std0.toFixed(1)})`,
    });
  }

  // Consecutive frame pixel diff
  const isStaticPair = [];
  for (let f = 1; f < frameCount; f++) {
    const prevOff = (f - 1) * frameBytes;
    const currOff = f * frameBytes;
    let absDiffSum = 0;
    let changed = 0;
    for (let i = 0; i < frameBytes; i++) {
      const diff = Math.abs(buf[currOff + i] - buf[prevOff + i]);
      absDiffSum += diff;
      if (diff >= 4) changed++;
    }
    const mad = absDiffSum / frameBytes;
    const changedRatio = changed / frameBytes;
    isStaticPair.push(mad < 0.25 && changedRatio < 0.002);
  }

  // Trailing static hold
  let tailStaticPairs = 0;
  for (let i = isStaticPair.length - 1; i >= 0; i--) {
    if (isStaticPair[i]) tailStaticPairs++;
    else break;
  }
  const tailStaticFrames = tailStaticPairs > 0 ? tailStaticPairs + 1 : 0;
  const tailHoldSec = measuredFps > 0 ? tailStaticPairs / measuredFps : 0;

  if (tailHoldSec > opts.maxTailHold) {
    findings.push({
      rule: 'TAIL_HOLD',
      severity: 'error',
      element: 'tail',
      detail: `Trailing static hold ${tailHoldSec.toFixed(2)}s (${tailStaticFrames} frames) exceeds ${opts.maxTailHold}s limit`,
    });
  }

  // Body consecutive static dead frames (> maxDeadFrames)
  const bodyEnd = isStaticPair.length - tailStaticPairs;
  const deadRuns = [];
  let maxBodyStaticFrames = 0;
  let runStart = -1;
  for (let i = 0; i <= bodyEnd; i++) {
    const staticHere = i < bodyEnd && isStaticPair[i];
    if (staticHere && runStart === -1) {
      runStart = i;
    } else if (!staticHere && runStart !== -1) {
      const pairs = i - runStart;
      const staticFrames = pairs + 1;
      if (staticFrames > maxBodyStaticFrames) maxBodyStaticFrames = staticFrames;
      if (staticFrames > opts.maxDeadFrames) {
        deadRuns.push({
          startFrame: runStart,
          endFrame: i,
          frames: staticFrames,
          startSec: Number((runStart / (measuredFps || 30)).toFixed(2)),
          endSec: Number((i / (measuredFps || 30)).toFixed(2)),
        });
      }
      runStart = -1;
    }
  }

  if (deadRuns.length > 0) {
    const sample = deadRuns
      .slice(0, 3)
      .map((r) => `f${r.startFrame}-${r.endFrame} (${r.frames}f @ ${r.startSec}s-${r.endSec}s)`)
      .join(', ');
    findings.push({
      rule: 'DEAD_FRAMES',
      severity: 'error',
      element: path.basename(absPath),
      detail: `${deadRuns.length} body static dead-frame run(s) > ${opts.maxDeadFrames}f: ${sample}`,
    });
  }

  return {
    metrics: {
      path: absPath,
      width: Number(stream.width),
      height: Number(stream.height),
      fps: Number(measuredFps.toFixed(3)),
      duration: Number(measuredDuration.toFixed(3)),
      frames: frameCount,
      frame0MeanLuma: Number(mean0.toFixed(2)),
      frame0StdDev: Number(std0.toFixed(2)),
      maxBodyStaticFrames,
      deadRunCount: deadRuns.length,
      deadRuns,
      tailStaticFrames,
      tailHoldSec: Number(tailHoldSec.toFixed(3)),
    },
    findings,
  };
}

async function run(opts) {
  const outDir = path.resolve(opts.out);
  await fs.mkdir(outDir, { recursive: true });

  const report = {
    status: 'PASS',
    target: opts.target || null,
    video: opts.video ? path.resolve(opts.video) : null,
    dom: null,
    contactSheet: null,
    videoAudit: null,
    findings: [],
  };

  let duration = opts.duration;
  let fps = opts.fps;

  // 1) HTML DOM gate + Transition Joint Contact Sheet
  if (opts.target) {
    const served = await serveTarget(opts.target, opts.root);
    const browser = await launchBrowser();
    let page = null;
    try {
      const initialSize = opts.size ? parseSize(opts.size) : { width: 1920, height: 1080 };
      page = await browser.openPage({
        url: served.url,
        width: initialSize.width,
        height: initialSize.height,
        waitMs: opts.wait,
      });

      const meta = (await page.getMeta()) || {};
      const finalSize = opts.size
        ? parseSize(opts.size)
        : {
            width: Number(meta.width) || 1920,
            height: Number(meta.height) || 1080,
          };
      if (finalSize.width !== initialSize.width || finalSize.height !== initialSize.height) {
        await page.cdp.send('Emulation.setDeviceMetricsOverride', {
          width: finalSize.width,
          height: finalSize.height,
          deviceScaleFactor: 1,
          mobile: false,
        });
      }

      duration = opts.duration ?? Number(meta.duration) ?? 6;
      fps = opts.fps ?? Number(meta.fps) ?? 30;

      const joints = opts.jointTimes?.length
        ? opts.jointTimes
        : Array.isArray(meta.joints) && meta.joints.length
          ? meta.joints.map(Number)
          : [0.05, 0.22, 0.40, 0.58, 0.76, 0.94].map((p) => Number((p * duration).toFixed(2)));

      const dedup = new Map();
      const capturedFrames = [];
      let prevHeadlines = null;

      for (const t of joints) {
        await page.seek(t);
        const res = await page.evaluate(`(${inspectMotionDom})()`);
        for (const f of res.findings) {
          const key = `${f.rule}::${f.element}`;
          if (!dedup.has(key)) {
            dedup.set(key, { ...f, timestamps: [t] });
          } else {
            dedup.get(key).timestamps.push(t);
          }
        }
        // Dynamic T1 typewriter detection: compare headline growth across short step (+0.15s)
        if (prevHeadlines) {
          for (const h of res.headlineTexts) {
            const prev = prevHeadlines.get(h.key);
            if (prev && h.text.startsWith(prev) && h.text.length > prev.length && h.text.length - prev.length <= 6) {
              const key = `T1::${h.key}`;
              if (!dedup.has(key)) {
                dedup.set(key, {
                  rule: 'T1',
                  severity: 'error',
                  element: h.key,
                  detail: `Incremental typewriter headline detected ("${prev}" -> "${h.text}")`,
                  timestamps: [t],
                });
              }
            }
          }
        }
        prevHeadlines = new Map(res.headlineTexts.map((h) => [h.key, h.text]));

        const png = await page.capturePng();
        capturedFrames.push({
          time: t,
          frame: Math.round(t * fps),
          png,
        });
      }

      // Also probe t+0.15s after first joint specifically to catch char-by-char typewriter headlines
      const probeT0 = joints[0] ?? 0.2;
      const probeT1 = Math.min(duration, probeT0 + 0.15);
      if (probeT1 > probeT0) {
        await page.seek(probeT0);
        const s0 = await page.evaluate(`(${inspectMotionDom})()`);
        await page.seek(probeT1);
        const s1 = await page.evaluate(`(${inspectMotionDom})()`);
        const map0 = new Map(s0.headlineTexts.map((h) => [h.key, h.text]));
        for (const h of s1.headlineTexts) {
          const prev = map0.get(h.key);
          if (prev && prev.length >= 2 && h.text.startsWith(prev) && h.text.length > prev.length && h.text.length - prev.length <= 5) {
            const key = `T1::${h.key}`;
            if (!dedup.has(key)) {
              dedup.set(key, {
                rule: 'T1',
                severity: 'error',
                element: h.key,
                detail: `Character-by-character typewriter headline detected ("${prev}" -> "${h.text}")`,
                timestamps: [probeT0, probeT1],
              });
            }
          }
        }
      }

      if (page.errors.length) {
        dedup.set('RUNTIME::page', {
          rule: 'RUNTIME',
          severity: 'error',
          element: 'runtime',
          detail: page.errors.join(' | '),
          timestamps: [],
        });
      }

      const sheetPath = path.join(outDir, 'contact-sheet.png');
      await buildContactSheet(browser, capturedFrames, sheetPath);
      report.contactSheet = sheetPath;

      const domFindings = [...dedup.values()];
      report.dom = {
        size: `${finalSize.width}x${finalSize.height}`,
        sampledTimestamps: joints,
        findingCount: domFindings.length,
        rulesHit: [...new Set(domFindings.map((f) => f.rule))].sort(),
      };
      report.findings.push(...domFindings);
    } finally {
      await page?.close();
      await browser.close();
      await served.close();
    }
  }

  // 2) Video frame-level audit via FFprobe + FFmpeg
  if (opts.video) {
    const vres = await auditVideo(opts.video, {
      expectedDuration: opts.duration,
      expectedFps: opts.fps,
      maxDeadFrames: opts.maxDeadFrames,
      maxTailHold: opts.maxTailHold,
    });
    report.videoAudit = vres.metrics;
    report.findings.push(...vres.findings);
  }

  const errors = report.findings.filter((f) => f.severity !== 'warn');
  report.status = errors.length === 0 ? 'PASS' : 'FAIL';

  const reportPath = path.join(outDir, 'audit-report.json');
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== jiaf-motion audit: ${report.status} ===`);
    if (report.dom) {
      console.log(
        `DOM gate (${report.dom.size}, joints=[${report.dom.sampledTimestamps.join(', ')}]): ${report.dom.findingCount} finding(s)${report.dom.rulesHit.length ? ` [${report.dom.rulesHit.join(', ')}]` : ''}`
      );
    }
    if (report.contactSheet) {
      console.log(`Contact sheet: ${report.contactSheet}`);
    }
    if (report.videoAudit) {
      const v = report.videoAudit;
      console.log(
        `Video (${v.width}x${v.height} @ ${v.fps}fps, ${v.duration}s, ${v.frames}f): Frame0 luma=${v.frame0MeanLuma}/std=${v.frame0StdDev}, maxBodyStatic=${v.maxBodyStaticFrames}f, tailHold=${v.tailHoldSec}s`
      );
    }
    if (report.findings.length) {
      console.log('Findings:');
      for (const f of report.findings) {
        const ts = f.timestamps?.length ? ` @t=${f.timestamps.join(',')}` : '';
        console.log(`  - [${f.rule}] ${f.element}${ts}: ${f.detail}`);
      }
    }
    console.log(`Report: ${reportPath}`);
  }

  if (report.status !== 'PASS') {
    process.exitCode = 1;
  }
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
  } else {
    await run(opts);
  }
} catch (err) {
  if (err instanceof UsageError) {
    console.error(`Usage error: ${err.message}`);
    process.exitCode = 2;
  } else {
    console.error(err?.message || String(err));
    process.exitCode = 1;
  }
}
