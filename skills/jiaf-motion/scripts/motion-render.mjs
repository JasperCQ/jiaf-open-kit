#!/usr/bin/env node
/**
 * jiaf-motion deterministic renderer (zero npm dependencies).
 * Drives HTML/CSS/SVG/Canvas/Three.js/GSAP via window.__seek(t) in headless Chrome
 * and pipes exact PNG frames into FFmpeg (MP4 / ProRes 4444 alpha / WebM VP9 alpha / stills).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { launchBrowser, parseSize, serveTarget } from './_cdp.mjs';

const HELP = `jiaf-motion 确定性动效渲染器（零 npm 依赖）
用法：node scripts/motion-render.mjs <scene.html|http(s)://URL> [选项]

选项：
  --out <路径>            输出视频路径（.mp4/.mov/.webm）或静帧目录（配合 --still）
  --fps <帧率>            帧率（默认取 window.__MOTION_META__.fps 或 30）
  --duration <秒>         总时长秒数（默认取 window.__MOTION_META__.duration 或 6）
  --size <WxH>            画布分辨率（默认取 meta 或 1920x1080；支持 1080p/720p/9:16/3:4/square）
  --poster-time <秒>      将指定时刻画面烘焙为 Frame 0 封面帧（保持总帧数与时长不变）
  --alpha <prores|webm>   输出透明通道叠加视频（ProRes 4444 .mov 或 WebM VP9 .webm）
  --still <t1,t2,...>     仅渲染指定秒数的 PNG 静帧（用于 3 方向风格帧探索，不调用 FFmpeg）
  --root <目录>           本地静态资源根目录（默认 HTML 所在目录）
  --wait <毫秒>           页面加载后额外等待毫秒数（默认 250）
  --crf <数值>            H.264 质量 CRF（默认 18，越小画质越高）
  --json                  以机器可读 JSON 输出渲染回执
  --help                  显示本帮助

环境要求：Node.js 22+、本地 Chrome/Chromium（可用 MOTION_CHROME 指定路径）、系统 ffmpeg。
退出码：0=成功，1=运行错误，2=参数错误。`;

class UsageError extends Error {}

function parseArgs(argv) {
  const opts = {
    wait: 250,
    crf: 18,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (a === '--json') {
      opts.json = true;
    } else if (['--out', '--fps', '--duration', '--size', '--poster-time', '--alpha', '--still', '--root', '--wait', '--crf'].includes(a)) {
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

  if (!opts.target) throw new UsageError('Missing HTML file or URL target. Run with --help.');

  if (opts.fps !== undefined) {
    opts.fps = Number(opts.fps);
    if (!Number.isFinite(opts.fps) || opts.fps <= 0 || opts.fps > 120) {
      throw new UsageError('--fps must be between 1 and 120');
    }
  }
  if (opts.duration !== undefined) {
    opts.duration = Number(opts.duration);
    if (!Number.isFinite(opts.duration) || opts.duration <= 0 || opts.duration > 600) {
      throw new UsageError('--duration must be > 0 and <= 600 seconds');
    }
  }
  if (opts.posterTime !== undefined) {
    opts.posterTime = Number(opts.posterTime);
    if (!Number.isFinite(opts.posterTime) || opts.posterTime < 0) {
      throw new UsageError('--poster-time must be a non-negative number');
    }
  }
  if (opts.alpha !== undefined) {
    const mode = opts.alpha.toLowerCase();
    if (!['prores', 'webm'].includes(mode)) {
      throw new UsageError('--alpha must be "prores" or "webm"');
    }
    opts.alpha = mode;
  }
  if (opts.still !== undefined) {
    opts.stillTimes = opts.still.split(',').map((s) => {
      const n = Number(s.trim());
      if (!Number.isFinite(n) || n < 0) throw new UsageError(`Invalid --still timestamp: ${s}`);
      return n;
    });
    if (!opts.stillTimes.length) throw new UsageError('--still requires at least one timestamp');
  }
  opts.wait = Number(opts.wait);
  opts.crf = Number(opts.crf);
  if (!Number.isFinite(opts.wait) || opts.wait < 0) throw new UsageError('--wait must be >= 0');
  if (!Number.isFinite(opts.crf) || opts.crf < 0 || opts.crf > 51) throw new UsageError('--crf must be 0..51');

  return opts;
}

function buildFfmpegArgs({ fps, alpha, crf, outPath }) {
  const base = [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(fps),
    '-i', 'pipe:0',
  ];
  if (alpha === 'prores') {
    return [
      ...base,
      '-c:v', 'prores_ks',
      '-profile:v', '4444',
      '-pix_fmt', 'yuva444p10le',
      '-vendor', 'apl0',
      outPath,
    ];
  }
  if (alpha === 'webm') {
    return [
      ...base,
      '-c:v', 'libvpx-vp9',
      '-pix_fmt', 'yuva420p',
      '-b:v', '0',
      '-crf', '24',
      '-auto-alt-ref', '0',
      outPath,
    ];
  }
  return [
    ...base,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-crf', String(crf),
    '-preset', 'medium',
    '-movflags', '+faststart',
    outPath,
  ];
}

async function run(opts) {
  const startMs = Date.now();
  const served = await serveTarget(opts.target, opts.root);
  const browser = await launchBrowser();

  let page = null;
  try {
    const initialSize = opts.size ? parseSize(opts.size) : { width: 1920, height: 1080 };
    page = await browser.openPage({
      url: served.url,
      width: initialSize.width,
      height: initialSize.height,
      transparent: Boolean(opts.alpha),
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

    const fps = opts.fps ?? Number(meta.fps) ?? 30;
    const duration = opts.duration ?? Number(meta.duration) ?? 6;

    // Mode 1: Still frames only (styleframe exploration)
    if (opts.stillTimes) {
      const outDir = path.resolve(opts.out || './motion-stills');
      await fs.mkdir(outDir, { recursive: true });
      const files = [];
      for (let idx = 0; idx < opts.stillTimes.length; idx++) {
        const t = opts.stillTimes[idx];
        await page.seek(t);
        const png = await page.capturePng();
        const name = `still-${String(idx + 1).padStart(2, '0')}-${t.toFixed(2)}s.png`;
        const filePath = path.join(outDir, name);
        await fs.writeFile(filePath, png);
        files.push({ time: t, path: filePath });
      }
      const receipt = {
        mode: 'still',
        target: opts.target,
        size: `${finalSize.width}x${finalSize.height}`,
        files,
        elapsedMs: Date.now() - startMs,
        pageErrors: page.errors,
      };
      if (opts.json) console.log(JSON.stringify(receipt, null, 2));
      else {
        console.log(`Rendered ${files.length} still(s) (${receipt.size}) in ${receipt.elapsedMs}ms:`);
        for (const f of files) console.log(`  t=${f.time.toFixed(2)}s -> ${f.path}`);
      }
      return;
    }

    // Mode 2: Deterministic video rendering via FFmpeg image2pipe
    const defaultExt = opts.alpha === 'prores' ? '.mov' : opts.alpha === 'webm' ? '.webm' : '.mp4';
    const outPath = path.resolve(opts.out || `./motion-out${defaultExt}`);
    await fs.mkdir(path.dirname(outPath), { recursive: true });

    const totalFrames = Math.max(1, Math.round(duration * fps));
    const posterTime = opts.posterTime !== undefined ? Math.min(opts.posterTime, duration) : null;

    const ffmpegArgs = buildFfmpegArgs({
      fps,
      alpha: opts.alpha,
      crf: opts.crf,
      outPath,
    });

    const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffmpegErr = '';
    let spawnErr = null;
    ffmpeg.on('error', (err) => { spawnErr = err; });
    ffmpeg.stderr.on('data', (chunk) => { ffmpegErr += chunk.toString(); });

    const exitPromise = once(ffmpeg, 'close');

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (spawnErr) throw new Error(`Failed to start ffmpeg: ${spawnErr.message}`);
      const t = frameIdx === 0 && posterTime !== null ? posterTime : frameIdx / fps;
      await page.seek(t);
      const png = await page.capturePng();
      if (!ffmpeg.stdin.write(png)) {
        await once(ffmpeg.stdin, 'drain');
      }
    }

    ffmpeg.stdin.end();
    const [exitCode] = await exitPromise;
    if (spawnErr) throw new Error(`Failed to run ffmpeg: ${spawnErr.message}`);
    if (exitCode !== 0) {
      throw new Error(`ffmpeg exited with code ${exitCode}:\n${ffmpegErr}`);
    }

    const stat = await fs.stat(outPath);
    const receipt = {
      mode: 'video',
      target: opts.target,
      out: outPath,
      size: `${finalSize.width}x${finalSize.height}`,
      fps,
      duration,
      frames: totalFrames,
      posterTime,
      alpha: opts.alpha || null,
      bytes: stat.size,
      elapsedMs: Date.now() - startMs,
      pageErrors: page.errors,
    };

    if (opts.json) {
      console.log(JSON.stringify(receipt, null, 2));
    } else {
      console.log(
        `Rendered ${receipt.frames} frames (${receipt.size} @ ${receipt.fps}fps, ${receipt.duration}s${posterTime !== null ? `, Frame 0 baked @ ${posterTime}s` : ''}${receipt.alpha ? `, alpha=${receipt.alpha}` : ''}) in ${(receipt.elapsedMs / 1000).toFixed(2)}s -> ${receipt.out} (${(receipt.bytes / 1024).toFixed(1)} KB)`
      );
      if (page.errors.length) {
        console.warn(`Page runtime warnings/errors (${page.errors.length}): ${page.errors.join(' | ')}`);
      }
    }
  } finally {
    await page?.close();
    await browser.close();
    await served.close();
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
