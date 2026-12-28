#!/usr/bin/env node
/**
 * Zero-dependency local Chrome/Chromium CDP helper for jiaf-motion.
 * Requires Node.js 22+ (built-in WebSocket & fetch) and a local Chromium-based browser.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
};

const SIZE_PRESETS = {
  '1080p': '1920x1080',
  '720p': '1280x720',
  '4k': '3840x2160',
  '16:9': '1920x1080',
  '9:16': '1080x1920',
  vertical: '1080x1920',
  '3:4': '1080x1440',
  square: '1080x1080',
};

export function parseSize(raw = '1920x1080') {
  const normalized = SIZE_PRESETS[String(raw).toLowerCase()] || String(raw);
  const match = normalized.match(/^(\d+)x(\d+)$/i);
  if (!match) {
    throw new Error(`Invalid --size value: ${raw} (expected WxH like 1920x1080 or preset like 1080p, 9:16)`);
  }
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (width < 64 || height < 64 || width > 7680 || height > 7680) {
    throw new Error(`--size out of supported range (64..7680): ${width}x${height}`);
  }
  return { width, height };
}

async function isExecutable(filePath) {
  try {
    await fs.access(filePath, process.platform === 'win32' ? fs.constants.F_OK : fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function findChrome(overrideEnv = 'MOTION_CHROME') {
  if (process.env[overrideEnv]) {
    const custom = process.env[overrideEnv];
    if (await isExecutable(custom)) return custom;
    throw new Error(`Configured ${overrideEnv} is not executable: ${custom}`);
  }

  const candidates = [];

  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    );
  } else if (process.platform === 'win32') {
    const roots = [
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    for (const root of roots) {
      candidates.push(
        path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(root, 'Chromium', 'Application', 'chrome.exe'),
        path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(root, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      );
    }
  }

  // Playwright cache fallback (macOS & Linux)
  const pwCaches = [
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
    path.join(os.homedir(), '.cache', 'ms-playwright'),
  ];
  for (const cache of pwCaches) {
    const entries = await fs.readdir(cache).catch(() => []);
    for (const entry of entries) {
      if (!entry.startsWith('chromium')) continue;
      for (const suffix of [
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-linux/chrome',
        'chrome-win/chrome.exe',
      ]) {
        candidates.push(path.join(cache, entry, suffix));
      }
    }
  }

  // PATH lookup
  const names = process.platform === 'win32'
    ? ['chrome.exe', 'chromium.exe', 'msedge.exe']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      candidates.push(path.join(dir, name));
    }
  }

  for (const candidate of candidates) {
    if (await isExecutable(candidate)) return candidate;
  }

  throw new Error(
    `BLOCKED: Local Chrome/Chromium not found. Install Chrome/Chromium or set ${overrideEnv}=/path/to/chrome`
  );
}

export async function serveTarget(target, rootOpt) {
  if (/^https?:\/\//i.test(target)) {
    return { url: target, server: null, close: async () => {} };
  }
  const filePath = await fs.realpath(path.resolve(target));
  if (!/\.html?$/i.test(filePath)) {
    throw new Error(`Local target must be an .html file: ${target}`);
  }
  const rootDir = await fs.realpath(path.resolve(rootOpt || path.dirname(filePath)));
  const isInside = (p) => p === rootDir || p.startsWith(rootDir + path.sep);
  if (!isInside(filePath)) {
    throw new Error(`HTML target is outside --root directory: ${filePath}`);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const rel = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      const full = await fs.realpath(path.resolve(rootDir, rel));
      if (!isInside(full)) {
        res.writeHead(403).end();
        return;
      }
      const stat = await fs.stat(full);
      if (!stat.isFile()) {
        res.writeHead(404).end();
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      res.end(await fs.readFile(full));
    } catch {
      res.writeHead(404).end();
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const relUrlPath = path
    .relative(rootDir, filePath)
    .split(path.sep)
    .map(encodeURIComponent)
    .join('/');

  return {
    url: `http://127.0.0.1:${port}/${relUrlPath}`,
    server,
    close: async () => new Promise((resolve) => server.close(resolve)),
  };
}

async function connectWebSocket(wsUrl) {
  if (typeof WebSocket === 'undefined') {
    throw new Error('Node.js 22+ with global WebSocket is required.');
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = (err) => reject(new Error(`CDP WebSocket error: ${err?.message || 'connection failed'}`));
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();

  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(typeof data === 'string' ? data : data.toString());
    if (msg.id) {
      const req = pending.get(msg.id);
      if (req) {
        clearTimeout(req.timer);
        pending.delete(msg.id);
        if (msg.error) req.reject(new Error(`CDP ${req.method}: ${msg.error.message}`));
        else req.resolve(msg.result);
      }
    } else if (msg.method) {
      const fns = listeners.get(msg.method) || [];
      for (const fn of fns) fn(msg.params);
    }
  };

  ws.onclose = () => {
    for (const req of pending.values()) {
      clearTimeout(req.timer);
      req.reject(new Error(`CDP connection closed during ${req.method}`));
    }
    pending.clear();
  };

  return {
    close: () => {
      try { ws.close(); } catch { /* ignore */ }
    },
    on: (method, fn) => {
      listeners.set(method, [...(listeners.get(method) || []), fn]);
    },
    send(method, params = {}, timeoutMs = 30000) {
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`CDP timeout after ${timeoutMs}ms: ${method}`));
        }, timeoutMs);
        pending.set(id, { method, resolve, reject, timer });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

export async function launchBrowser(options = {}) {
  const executable = options.executablePath || (await findChrome());
  const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jiaf-motion-chrome-'));

  const args = [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--hide-scrollbars',
    '--mute-audio',
    '--force-device-scale-factor=1',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ];

  let stderr = '';
  let launchError = null;
  const child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  child.on('error', (err) => { launchError = err; });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

  let port = null;
  for (let i = 0; i < 120; i++) {
    port = await fs
      .readFile(path.join(profileDir, 'DevToolsActivePort'), 'utf8')
      .then((txt) => txt.split('\n')[0]?.trim() || null)
      .catch(() => null);
    if (port || launchError || child.exitCode !== null) break;
    await sleep(100);
  }

  if (!port) {
    if (child.exitCode === null) child.kill('SIGTERM');
    await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
    throw new Error(`BLOCKED: Failed to launch Chrome (${executable}).\n${launchError || ''}\n${stderr}`);
  }

  return {
    port,
    executable,
    async openPage({ url, html, width = 1920, height = 1080, transparent = false, waitMs = 250 }) {
      let target;
      const newUrl = `http://127.0.0.1:${port}/json/new?about:blank`;
      let res = await fetch(newUrl, { method: 'PUT' });
      if (!res.ok) res = await fetch(newUrl, { method: 'GET' });
      if (!res.ok) throw new Error(`Failed to open Chrome tab: HTTP ${res.status}`);
      target = await res.json();

      const cdp = await connectWebSocket(target.webSocketDebuggerUrl);
      const errors = [];
      cdp.on('Runtime.exceptionThrown', (p) => {
        errors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Runtime exception');
      });
      cdp.on('Runtime.consoleAPICalled', (p) => {
        if (p.type === 'error') {
          errors.push((p.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
        }
      });

      const evaluate = async (expression) => {
        const result = await cdp.send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true,
        });
        if (result.exceptionDetails) {
          const msg = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
          throw new Error(`Page evaluate failed: ${msg}`);
        }
        return result.result?.value;
      };

      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      if (transparent) {
        await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
          color: { r: 0, g: 0, b: 0, a: 0 },
        });
      }
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'window.__MOTION_HEADLESS__ = true;',
      });

      if (html !== undefined) {
        const { frameTree } = await cdp.send('Page.getFrameTree');
        await cdp.send('Page.setDocumentContent', {
          frameId: frameTree.frame.id,
          html,
        });
      } else {
        const nav = await cdp.send('Page.navigate', { url });
        if (nav.errorText) throw new Error(`Navigation failed: ${nav.errorText}`);
      }

      for (let i = 0; i < 150; i++) {
        if (await evaluate('document.readyState === "complete"')) break;
        if (i === 149) throw new Error('Page load timeout');
        await sleep(100);
      }
      await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true').catch(() => {});
      if (waitMs > 0) await sleep(waitMs);

      return {
        cdp,
        errors,
        evaluate,
        async getMeta() {
          return evaluate('window.__MOTION_META__ || null');
        },
        async seek(t) {
          const sec = Number(t);
          await evaluate(`(async () => {
            const t = ${JSON.stringify(sec)};
            if (typeof window.__seek === 'function') {
              await window.__seek(t);
            } else {
              if (window.gsap && window.gsap.globalTimeline) {
                window.gsap.globalTimeline.pause(t, false);
              }
              if (typeof document.getAnimations === 'function') {
                for (const anim of document.getAnimations()) {
                  anim.pause();
                  anim.currentTime = t * 1000;
                }
              }
            }
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          })()`);
        },
        async capturePng() {
          const { data } = await cdp.send('Page.captureScreenshot', {
            format: 'png',
            fromSurface: true,
          });
          return Buffer.from(data, 'base64');
        },
        async close() {
          cdp.close();
          await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
        },
      };
    },
    async close() {
      if (child.exitCode === null && !launchError) {
        const exited = once(child, 'exit');
        child.kill('SIGTERM');
        await Promise.race([exited, sleep(3000)]);
        if (child.exitCode === null) child.kill('SIGKILL');
      }
      await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
    },
  };
}

export async function runExternal(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...opts,
    });
    const outChunks = [];
    const errChunks = [];
    child.stdout.on('data', (c) => outChunks.push(c));
    child.stderr.on('data', (c) => errChunks.push(c));
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      resolve({
        code,
        stdout: Buffer.concat(outChunks),
        stderr: Buffer.concat(errChunks).toString('utf8'),
      });
    });
  });
}
