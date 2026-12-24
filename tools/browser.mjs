// Drives the real game in a private headless Chrome, for screenshots and scripted play tests (tools/shot.mjs is the
// command line). Every call to openGame() starts its own web server on a free port and its own browser with a throwaway
// profile, so several can run at once without touching each other, the dev server or anybody's real browser.
import { createServer } from 'node:http'; import { spawn } from 'node:child_process';
import { readFile, mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'; import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, extname, normalize, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.zip': 'application/zip', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.map': 'application/json' };
const CHROMES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'];
export const chromePath = () => CHROMES.find(p => p && existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

function serve(root, only) {
  const s = createServer(async (q, a) => {
    const p = normalize(decodeURIComponent(q.url.split('?')[0])), f = join(root, p === '/' ? 'index.html' : p);
    if (only && p.startsWith('/packs/')) { // the hall holds just this machine, packed on the spot from machines/<id>
      const { packBytes } = await import('./zip.mjs'), z = p === '/packs/index.json' ? JSON.stringify({ format: 'pachinko-pack/1', machines: [{ id: only, file: only + '.pachi.zip' }] }) : packBytes(only);
      a.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }).end(z); return;
    }
    if (!f.startsWith(normalize(root))) { a.writeHead(403).end(); return; }
    try { const b = await readFile(f); a.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { a.writeHead(404).end(); }
  });
  return new Promise(r => s.listen(0, '127.0.0.1', () => r(s)));
}

// opts: root (folder to serve), only (fill the hall with this one machine, straight from machines/<id>), width, height, dpr,
// seed (repeatable Math.random), pace (let the game draw fewer pixels when it is slow, as it does for players; otherwise never, so that pictures can be compared)
export async function openGame(opts = {}) {
  const chrome = chromePath(); if (!chrome) throw new Error('No Chrome found. Install Google Chrome, or set CHROME=/path/to/chrome.');
  const root = resolve(opts.root || ROOT); if (!existsSync(join(root, 'dist/main.js'))) throw new Error(`${root}/dist/main.js is missing: run npm run build first.`);
  const { width = 1280, height = 860, dpr = 1 } = opts, server = await serve(root, opts.only), url = `http://127.0.0.1:${server.address().port}/${opts.pace ? '' : '?sharp'}`;
  const prof = await mkdtemp(join(tmpdir(), 'pachi-chrome-'));
  const proc = spawn(chrome, ['--headless=new', '--use-angle=metal', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  const errors = []; let ws, closed = false;
  const close = async () => { if (closed) return; closed = true; for (const s of signals) process.off(s, stop); try { ws?.close(); } catch {} proc.kill('SIGKILL'); server.closeAllConnections?.(); server.close(); await sleep(150); await rm(prof, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); };
  const stop = () => { proc.kill('SIGKILL'); process.exit(130); }, signals = ['SIGINT', 'SIGTERM', 'SIGHUP']; for (const s of signals) process.once(s, stop); process.once('exit', () => proc.kill('SIGKILL'));
  try {
    const portFile = join(prof, 'DevToolsActivePort'); for (let i = 0; i < 600 && !existsSync(portFile); i++) await sleep(100);
    if (!existsSync(portFile)) throw new Error('Chrome did not start within 60 s');
    const [port, path] = (await readFile(portFile, 'utf8')).trim().split('\n');
    ws = new WebSocket(`ws://127.0.0.1:${port}${path}`); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot reach Chrome')); });
    let id = 0; const wait = new Map(); let session;
    const send = (method, params = {}, sid = session) => new Promise((r, j) => { const n = ++id; wait.set(n, { r, j, method }); ws.send(JSON.stringify({ id: n, method, params, ...(sid ? { sessionId: sid } : {}) })); });
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (d.error) w.j(new Error(`${w.method}: ${d.error.message}`)); else w.r(d.result); return; }
      if (d.method === 'Runtime.exceptionThrown') { const e = d.params.exceptionDetails; errors.push('exception: ' + (e.exception?.description || e.text)); }
      else if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) errors.push(d.params.type + ': ' + d.params.args.map(a => a.value ?? a.description ?? '').join(' '));
      else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.source}: ${d.params.entry.text} ${d.params.entry.url || ''}`);
    };
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
    if (opts.seed) await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ let s = ${opts.seed >>> 0 || 1}; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }` });
    const js = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value;
    };
    await send('Page.navigate', { url }); const t0 = Date.now();
    while (!(await js('!!window.__p').catch(() => false))) { if (Date.now() - t0 > 180000) throw new Error('the game did not finish loading in 3 minutes: ' + errors.join(' | ')); if (errors.some(e => /^exception|^Uncaught|Error:/.test(e))) { await sleep(300); if (!(await js('!!window.__p').catch(() => false))) { await close(); throw new Error('the game stopped while loading: ' + errors.join(' | ')); } } await sleep(100); }
    const KEYS = { ' ': 'Space', Escape: 'Escape', Enter: 'Enter', Tab: 'Tab', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp' };
    const keyEvent = (type, key) => send('Input.dispatchKeyEvent', { type, key, code: KEYS[key] || 'Key' + key.toUpperCase(), ...(type === 'keyDown' && key.length === 1 ? { text: key } : {}) });
    return {
      url, errors, js, send, close, width, height,
      sleep, // real time
      async key(key, holdMs = 30) { await keyEvent('keyDown', key); await sleep(holdMs); await keyEvent('keyUp', key); },
      keyDown: k => keyEvent('keyDown', k), keyUp: k => keyEvent('keyUp', k),
      async mouse(type, x, y) { const t = { down: 'mousePressed', up: 'mouseReleased', move: 'mouseMoved' }[type]; await send('Input.dispatchMouseEvent', { type: t, x, y, button: type === 'move' ? 'none' : 'left', clickCount: type === 'move' ? 0 : 1 }); },
      async click(x, y) { await this.mouse('move', x, y); await this.mouse('down', x, y); await sleep(40); await this.mouse('up', x, y); },
      // sit down at the first machine of a kind (no fly-in); then `advance` runs game time
      async sit(model) { const ok = await js(`(() => { if (__p.mode === 'play') __p.overview(); __p.advance(3); const r = __p.parlor.machines.find(m => m.modelId === ${JSON.stringify(model)}); if (!r) return false; __p.enterPlay(r); document.body.classList.remove('flying'); return true; })()`); if (!ok) throw new Error(`no machine "${model}" in the hall`); await sleep(450); },
      advance: (s, draw = true) => js(`__p.advance(${s}, ${draw})`),
      // clip = [x, y, w, h] in CSS pixels
      async shot(file, clip) { const r = await send('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') ? { quality: 88 } : {}), ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3], scale: 1 } } : {}) }); await mkdir(dirname(resolve(file)), { recursive: true }); await writeFile(file, Buffer.from(r.data, 'base64')); return file; },
    };
  } catch (e) { await close(); throw e; }
}
