#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const help = `jiaf-ui 确定性浏览器 UX 预检脚本
用法：node scripts/ui-audit.mjs <页面.html|http(s)://URL> [选项]
  --root <目录>       本地静态服务器根目录（默认 HTML 父目录）
  --size <列表>       desktop,mobile（默认）；支持自定义如 800x600
  --out <目录>        输出 PNG 和 report.json（默认 ./ui-audit-out）
  --steps "动作;动作" click <CSS>; fill <CSS> <值>; wait <毫秒>; key <键>
  --audit             最多 60 次 Tab 走查、CLS，并在长页（高度 > 1.25× 视口）自动补拍 *-full.png
  --full              始终额外输出完整整页截图 <视口>-full.png（不拉伸首屏高度，上限 16000px）
  --wait <毫秒>       加载后等待（默认 400）
  --help              显示帮助
需要 Node 22+ 和本地 Chrome/Chromium；UI_AUDIT_CHROME 可指定可执行文件。
结果是可复核的规则线索，不是审美评分或完整无障碍认证。`;
function options(args) {
  const o = { size: 'desktop,mobile', out: './ui-audit-out', wait: 400 };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help') return { help: true };
    if (a === '--audit') o.audit = true;
    else if (a === '--full') o.full = true;
    else if (['--root', '--size', '--out', '--steps', '--wait'].includes(a)) {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw Error(`缺少参数：${a}`);
      o[a.slice(2)] = args[++i];
    } else if (a.startsWith('--') || o.target) throw Error(`未知参数：${a}`);
    else o.target = a;
  }
  if (!o.target) throw Error('请提供 HTML 文件或 URL；使用 --help 查看帮助');
  o.wait = Number(o.wait);
  if (!Number.isFinite(o.wait) || o.wait < 0) throw Error('--wait 必须是非负毫秒');
  o.sizes = o.size.split(',').map(name => {
    const value = { desktop: '1440x900', mobile: '390x844' }[name] || name;
    if (!/^\d+x\d+$/.test(value)) throw Error(`无效视口：${name}`);
    const [width, height] = value.split('x').map(Number);
    if (!width || !height || width > 10000 || height > 10000) throw Error('视口超出范围');
    return { name, width, height };
  });
  return o;
}
async function browserPath() {
  if (process.env.UI_AUDIT_CHROME) return process.env.UI_AUDIT_CHROME;
  const candidates = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  for (const entry of await fs.readdir(cache).catch(() => [])) {
    if (entry.startsWith('chromium')) for (const suffix of [
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-headless-shell-mac-arm64/headless_shell', 'chrome-headless-shell-mac-x64/headless_shell']) {
      candidates.push(path.join(cache, entry, suffix));
    }
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'microsoft-edge']) candidates.push(path.join(dir, name));
  }
  for (const file of candidates) if (await fs.access(file, 1).then(() => true, () => false)) return file;
  throw Error('BLOCKED：未找到本地 Chrome/Chromium；请设置 UI_AUDIT_CHROME');
}
async function serve(o) {
  if (/^https?:\/\//.test(o.target)) return { url: o.target };
  const file = await fs.realpath(path.resolve(o.target));
  if (!/\.html?$/i.test(file)) throw Error('本地目标必须为 HTML');
  const root = await fs.realpath(path.resolve(o.root || path.dirname(file)));
  const inside = p => p === root || p.startsWith(root + path.sep);
  if (!inside(file)) throw Error('HTML 不在 --root 内');
  const server = http.createServer(async (req, res) => {
    try {
      const p = await fs.realpath(path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
      if (!inside(p)) { res.writeHead(403).end(); return; }
      const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
      res.setHeader('Content-Type', mime[path.extname(p)] || 'application/octet-stream');
      res.end(await fs.readFile(p));
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, url: `http://127.0.0.1:${server.address().port}/${path.relative(root, file).split(path.sep).map(encodeURIComponent).join('/')}` };
}
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = pending.get(m.id); if (p) { clearTimeout(p.timer); pending.delete(m.id); m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result); } }
    else for (const fn of listeners.get(m.method) || []) fn(m.params);
  };
  return {
    close: () => ws.close(),
    on: (name, fn) => listeners.set(name, [...(listeners.get(name) || []), fn]),
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const n = ++id;
        const timer = setTimeout(() => { pending.delete(n); reject(Error(`CDP 超时：${method}`)); }, 15000);
        pending.set(n, { resolve, reject, timer }); ws.send(JSON.stringify({ id: n, method, params }));
      });
    }
  };
}
// Serialized into the page: keep browser checks independent of Node state.
function inspect() {
  const findings = [], skipped = new Set();
  const all = [...document.querySelectorAll('body *')];
  const label = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const add = (rule, e, detail) => findings.push({ rule, element: e ? label(e) : 'document', detail });
  const rect = e => e.getBoundingClientRect();
  const visible = e => {
    if (!rect(e).width || !rect(e).height) return false;
    for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; }
    return true;
  };
  if (document.documentElement.scrollWidth > innerWidth + 1) add('horizontalOverflow', null, `${document.documentElement.scrollWidth} > ${innerWidth}`);
  const chinese = /^zh/i.test(document.documentElement.lang) || (document.body.innerText.match(/[\u4e00-\u9fff]/g) || []).length > (document.body.innerText.match(/[a-z]/gi) || []).length;
  const rgb = v => { const m = v.match(/^rgba?\(([^)]+)\)$/); return m ? m[1].split(/[,\s/]+/).filter(Boolean).map(Number) : null; };
  const over = (a, b) => a.slice(0, 3).map((v, i) => v * (a[3] ?? 1) + b[i] * (1 - (a[3] ?? 1)));
  const lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const nativeSel = 'a[href],button,input,select,textarea,summary,label,[contenteditable="true"]';
  for (const e of all) {
    const s = getComputedStyle(e), r = rect(e), text = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
    if (+s.opacity === 0 && r.width && r.height && r.top < innerHeight && r.bottom > 0 && (text || e.matches('button,input,img')) && !e.closest('[aria-hidden="true"],[hidden]')) add('stuckInvisible', e, '首屏内容 opacity:0');
    if (!visible(e)) continue;
    const explicit = e.hasAttribute('onclick') || typeof e.onclick === 'function' || e.getAttribute('role') === 'button';
    if (e.matches('div,span') && (explicit || s.cursor === 'pointer') && e.tabIndex < 0
      && !e.closest(nativeSel + ',[inert],[aria-disabled="true"]')
      && !e.querySelector(nativeSel)
      && !e.parentElement?.closest('[role="button"],[onclick],[tabindex="0"]')
      && (explicit || !e.parentElement || getComputedStyle(e.parentElement).cursor !== 'pointer')) {
      add('nonNativeClickable', e, '不可 Tab 聚焦');
    }
    if (innerWidth <= 480 && e.matches('input,textarea,select') && parseFloat(s.fontSize) < 16) add('inputZoom', e, s.fontSize);
    if (e.matches('img') && e.complete && e.naturalWidth === 0) add('brokenMedia', e, e.getAttribute('src'));
    if (e.matches('dialog[open],[role="dialog"]')) for (const b of e.querySelectorAll('button,[role="button"],input[type="submit"]')) {
      const br = rect(b); if (visible(b) && (br.bottom > innerHeight || br.top < 0 || br.left < 0 || br.right > innerWidth)) add('dialogActions', b, '对话框操作超出视口');
    }
    if (!text || e.closest('script,style,code,pre,svg,[aria-hidden="true"]')) continue;
    const size = parseFloat(s.fontSize), leading = parseFloat(s.lineHeight);
    if (size < 11) add('smallText', e, s.fontSize);
    const range = document.createRange(); range.selectNodeContents(e);
    const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top)));
    if (lines.size > 1 && leading / size < 1.2) add('tightLeading', e, `${leading / size}`);
    const chain = []; let uncertain = false;
    for (let p = e; p; p = p.parentElement) { const ps = getComputedStyle(p); chain.unshift(ps); if (ps.backgroundImage !== 'none' || +ps.opacity !== 1 || ps.mixBlendMode !== 'normal') uncertain = true; }
    let bg = [255, 255, 255];
    for (const ps of chain) { const color = rgb(ps.backgroundColor); if (!color) uncertain = true; else bg = over(color, bg); }
    const fg = rgb(s.color);
    if (!uncertain && fg) {
      const a = lum(over(fg, bg)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const threshold = size >= 24 || (size >= 18.67 && parseInt(s.fontWeight) >= 700) ? 3 : 4.5;
      if (ratio < threshold) add('contrastLow', e, `${ratio.toFixed(2)} < ${threshold}`);
    } else skipped.add('contrast：图片/渐变/混合/透明组或不支持的色彩需人工复核');
    if (/\d/.test(text) && /kpi|metric|timer|countdown|statistic|计时|倒计时/i.test(e.id + ' ' + e.className + ' ' + e.getAttribute('data-role')) && !/tabular-nums/.test(s.fontVariantNumeric) && !/monospace/i.test(s.fontFamily)) add('tabularNums', e, '数字显示未声明等宽数字');
    if (chinese && ((e.matches('h1,h2,h3,h4,h5,h6') && /^[A-Za-z]+(?:\s+[A-Za-z]+){1,}[.!?]?$/.test(text)) || /^[A-Z][A-Za-z ,'-]+(?:\s+[A-Za-z ,'-]+){3,}[.!?]$/.test(text))) add('bilingualLeakage', e, text.slice(0, 160));
  }
  function hoverRules(rules) {
    for (const rule of rules) {
      if (rule.cssRules) hoverRules(rule.cssRules);
      if (!rule.selectorText?.includes(':hover')) continue;
      for (const sel of rule.selectorText.split(',')) {
        try { for (const e of document.querySelectorAll(sel.replaceAll(':hover', ''))) {
          if (e.matches('button,a,input,[role="button"]') && !visible(e) && (rule.style.opacity === '1' || rule.style.visibility === 'visible' || ['block', 'flex', 'inline-block'].includes(rule.style.display))) add('hoverOnly', e, sel);
        } } catch { /* Unsupported selector: no inferred finding. */ }
      }
    }
  }
  for (const sheet of document.styleSheets) { try { hoverRules(sheet.cssRules); } catch { skipped.add('hover：跨域样式表无法读取'); } }
  return { findings, skipped: [...skipped] };
}
async function key(cdp, key) {
  const codes = { Tab: 9, Enter: 13, Escape: 27, ArrowDown: 40, ArrowUp: 38, ' ': 32 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: codes[key] || 0 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: codes[key] || 0 });
}
async function run(o) {
  const executable = await browserPath();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'jiaf-ui-audit-'));
  let child, local, cdp, stderr = '', launchError;
  try {
    local = await serve(o);
    child = spawn(executable, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    child.on('error', e => { launchError = e; });
    child.stderr.on('data', b => { stderr += b; });
    let port;
    for (let i = 0; i < 100; i++) {
      port = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').then(s => s.split('\n')[0], () => null);
      if (port || launchError || child.exitCode !== null) break;
      await sleep(100);
    }
    if (!port) throw Error(`BLOCKED：浏览器启动失败 ${executable}\n${launchError || ''}\n${stderr}`);
    await fs.mkdir(o.out, { recursive: true });
    const MAX_FULL_HEIGHT = 16000;
    const report = { target: o.target, audit: !!o.audit, full: !!o.full, viewports: [], limitations: ['仅主文档；不遍历 iframe 或 shadow DOM', '语义、焦点外观与 hover 规则为确定性启发式，需人工复核', 'CLS 为本次观察窗口，不代表真实用户总体指标'] };
    for (const size of o.sizes) {
      const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json());
      cdp = await connect(target.webSocketDebuggerUrl);
      const evaluate = async expression => {
        const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw Error(r.exceptionDetails.text + ': ' + r.exceptionDetails.exception?.description);
        return r.result.value;
      };
      const errors = [];
      cdp.on('Runtime.exceptionThrown', p => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
      cdp.on('Runtime.consoleAPICalled', p => { if (p.type === 'error') errors.push(p.args.map(a => a.value ?? a.description).join(' ')); });
      await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: false });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: size.width <= 480 });
      if (o.audit) await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__uiCLS={value:0,total:0,start:0,last:0,sum:0}; new PerformanceObserver(list=>{for(const e of list.getEntries()){if(e.hadRecentInput)continue; const c=window.__uiCLS;c.total+=e.value;if(e.startTime-c.last>1000||e.startTime-c.start>5000){c.start=e.startTime;c.sum=0;}c.sum+=e.value;c.last=e.startTime;c.value=Math.max(c.value,c.sum);}}).observe({type:'layout-shift',buffered:true});` });
      const nav = await cdp.send('Page.navigate', { url: local.url });
      if (nav.errorText) throw Error(nav.errorText);
      for (let i = 0; i < 150; i++) { if (await evaluate('document.readyState === "complete"')) break; if (i === 149) throw Error('页面加载超时'); await sleep(100); }
      await sleep(o.wait);
      for (const raw of (o.steps || '').split(';').filter(s => s.trim())) {
        const [, action, arg = ''] = raw.trim().match(/^(\S+)(?:\s+([\s\S]+))?$/);
        if (action === 'wait') { if (!/^\d+$/.test(arg)) throw Error('wait 参数无效'); await sleep(+arg); }
        else if (action === 'key') await key(cdp, arg);
        else if (action === 'click' || action === 'fill') {
          const match = action === 'fill' ? arg.match(/^(\S+)\s+([\s\S]*)$/) : [null, arg];
          if (!match) throw Error('fill 使用无空格 CSS 选择器与值');
          const selector = JSON.stringify(match[1]);
          if (action === 'click') {
            const pos = await evaluate(`(()=>{const e=document.querySelector(${selector});if(!e)throw Error('选择器未匹配');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
            await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...pos, button: 'left', clickCount: 1 });
            await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...pos, button: 'left', clickCount: 1 });
          } else await evaluate(`(()=>{const e=document.querySelector(${selector});if(!e)throw Error('选择器未匹配');e.focus();e.value=${JSON.stringify(match[2])};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
        } else throw Error(`未知步骤：${action}`);
      }
      await sleep(o.wait);
      const result = await evaluate(`(${inspect})()`);
      const screenshot = `${size.name}.png`;
      const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(o.out, screenshot), Buffer.from(png.data, 'base64'));
      const metrics = await cdp.send('Page.getLayoutMetrics');
      const documentHeight = Math.ceil(metrics.contentSize?.height ?? metrics.cssContentSize?.height ?? size.height);
      let fullScreenshot = null;
      let fullScreenshotTruncated = false;
      if (o.full || (o.audit && documentHeight > size.height * 1.25)) {
        fullScreenshot = `${size.name}-full.png`;
        fullScreenshotTruncated = documentHeight > MAX_FULL_HEIGHT;
        const fullHeight = Math.max(1, Math.min(documentHeight, MAX_FULL_HEIGHT));
        const fullPng = await cdp.send('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: size.width, height: fullHeight, scale: 1 }
        });
        await fs.writeFile(path.join(o.out, fullScreenshot), Buffer.from(fullPng.data, 'base64'));
      }
      if (o.audit) {
        await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
        try {
          await evaluate(`window.__uiFocusIds=new WeakMap();window.__uiFocusNext=0`);
          const expected = await evaluate(`[...document.querySelectorAll('a[href],button,input,textarea,select,summary,[tabindex]')].filter(e=>e.tabIndex>=0&&!e.disabled&&e.getClientRects().length).length`);
          const seen = new Set(); let lost = 0;
          for (let i = 0; i < 60; i++) {
            await key(cdp, 'Tab');
            const f = await evaluate(`(()=>{const e=document.activeElement;if(!e||e===document.body)return {lost:true};if(!__uiFocusIds.has(e))__uiFocusIds.set(e,++__uiFocusNext);const s=getComputedStyle(e),r=e.getBoundingClientRect();return {id:__uiFocusIds.get(e),element:e.id?'#'+e.id:e.tagName,hidden:!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||!r.width||!r.height,ring:s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0||s.boxShadow!=='none',modal:!!e.closest('dialog[open],[aria-modal="true"]')};})()`);
            if (f.lost) { if (++lost > 1) { if (seen.size) result.findings.push({ rule: 'focusLost', element: 'document', detail: '多次 Tab 后焦点停在文档' }); break; } continue; }
            if (seen.has(f.id)) { if (!lost && !f.modal && seen.size < expected) result.findings.push({ rule: 'focusTrap', element: f.element, detail: '焦点在到达文档边界前循环（需复核）' }); break; }
            seen.add(f.id);
            if (f.hidden) result.findings.push({ rule: 'invisibleFocus', element: f.element, detail: '焦点元素不可见' });
            if (!f.ring) result.findings.push({ rule: 'noFocusRing', element: f.element, detail: '未检测到 outline 或 box-shadow；需复核自定义焦点样式' });
          }
        } finally {
          await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
        }
        result.cls = await evaluate('window.__uiCLS');
      }
      result.findings.push(...errors.map(detail => ({ rule: 'brokenMedia', element: 'runtime', detail })));
      report.viewports.push({
        ...size,
        screenshot,
        fullScreenshot,
        documentHeight,
        ...(fullScreenshotTruncated ? { fullScreenshotTruncated: true, fullScreenshotCapturedHeight: MAX_FULL_HEIGHT } : {}),
        ...result
      });
      cdp.close(); cdp = null;
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
    }
    await fs.writeFile(path.join(o.out, 'report.json'), JSON.stringify(report, null, 2));
    for (const v of report.viewports) console.log(`${v.name}：${v.findings.length} 项线索${o.audit ? `，CLS ${v.cls.value.toFixed(4)}` : ''}；${v.screenshot}${v.fullScreenshot ? `，${v.fullScreenshot}${v.fullScreenshotTruncated ? `（已截断至 ${MAX_FULL_HEIGHT}px）` : ''}` : ''}`);
    console.log(`报告：${path.resolve(o.out, 'report.json')}`);
  } finally {
    cdp?.close();
    if (child && child.exitCode === null && !launchError) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; }
    if (local?.server) await new Promise(r => local.server.close(r));
    await fs.rm(profile, { recursive: true, force: true });
  }
}
try { const o = options(process.argv.slice(2)); if (o.help) console.log(help); else await run(o); }
catch (e) { console.error(e.message); process.exitCode = 1; }
