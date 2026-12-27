#!/usr/bin/env node
// play.mjs - plays the game in a hidden Chrome: presses keys, takes pictures, reports errors.
// Needs Node 22+ and Chrome or Edge. No npm packages.
const HELP = `
Usage: node tools/play.mjs <url | page.html | folder> [options] <step> ...

A page or folder on disk is served on 127.0.0.1 for the run; it may end in ?a=1.
For the dev server, pass its URL.
Unlike page-shot.sh this runs in real time on the GPU and can act between pictures.

Steps, run in order (keys are KeyboardEvent.code names: KeyW, Space, ShiftLeft, ArrowUp, Digit1):
  wait:MS                  let the game run
  until:JS                 wait until the expression is true (10 s at most)
  tap:KEY                  press and let go
  hold:KEY[+KEY]:MS        hold keys together, then let go
  down:KEY / up:KEY        hold across other steps, for example to take a picture mid-run
  type:TEXT                type text into the focused field
  move:X,Y / click:X,Y     mouse (right:X,Y for the right button)
  drag:X,Y,X2,Y2           drag with the left button
  wheel:X,Y,DELTA          scroll; a positive DELTA scrolls down
  eval:JS                  run JavaScript in the page and print the result
  fps[:MS]                 measure frame times (default 2000 ms)
  shot:NAME                save NAME.png and print its path

Options:
  --out DIR        where pictures go (default .scratch/shots, ignored by git)
  --size WxH       default 1280x720
  --ready JS       wait for this before the first step (default: the page has loaded)
  --timeout SEC    stop the whole run after this long (default 120)

Exit codes: 0 fine; 1 the page had errors (uncaught, console.error, failed loads);
            2 bad usage; 3 a step failed, the browser failed or the run timed out.

Example:
  node tools/play.mjs http://localhost:5173 wait:1000 shot:start hold:KeyW+ShiftLeft:800 shot:ran fps
`;
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const usage = (why) => { console.error(`play: ${why} (try --help)`); process.exit(2); };

// ---- keys -------------------------------------------------------------------------------------
const NAMED = {
  Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9],
  Backspace: ['Backspace', 8], Delete: ['Delete', 46],
  ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40],
  ShiftLeft: ['Shift', 16], ShiftRight: ['Shift', 16], ControlLeft: ['Control', 17], ControlRight: ['Control', 17],
  AltLeft: ['Alt', 18], AltRight: ['Alt', 18],
};
const MODIFIER = { Alt: 1, Control: 2, Shift: 8 };
function keyOf(code) {
  let m;
  if (NAMED[code]) return NAMED[code];
  if ((m = /^Key([A-Z])$/.exec(code))) return [m[1].toLowerCase(), m[1].charCodeAt(0)];
  if ((m = /^Digit(\d)$/.exec(code))) return [m[1], 48 + Number(m[1])];
  if ((m = /^F([1-9]|1[0-2])$/.exec(code))) return [code, 111 + Number(m[1])];
  return null;
}

// ---- arguments: everything is checked before a browser starts ---------------------------------
const opt = { out: '.scratch/shots', size: '1280x720', ready: "document.readyState === 'complete'", timeout: '120' };
const positional = [];
const argv = process.argv.slice(2);
if (!argv.length || argv.includes('--help') || argv.includes('-h')) { console.log(HELP); process.exit(argv.length ? 0 : 2); }
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) { positional.push(argv[i]); continue; }
  const name = argv[i].slice(2);
  if (!Object.hasOwn(opt, name)) usage(`unknown option --${name}`);
  if (++i >= argv.length) usage(`--${name} needs a value`);
  opt[name] = argv[i];
}
const [target, ...rawSteps] = positional;
if (!target) usage('no page given');
const size = /^(\d+)x(\d+)$/.exec(opt.size)?.slice(1).map(Number) ?? usage('--size is WxH');
if (!(Number(opt.timeout) > 0)) usage('--timeout is a number of seconds');

const nums = (s, n) => { const v = s.split(',').map(Number); return v.length === n && v.every(Number.isFinite) && s ? v : null; };
const ms = (s) => (/^\d+$/.test(s) ? Number(s) : null);
const PARSE = {
  wait: ms, until: (s) => s || null, eval: (s) => s || null, type: (s) => s || null,
  tap: (s) => (keyOf(s) ? s : null), down: (s) => (keyOf(s) ? s : null), up: (s) => (keyOf(s) ? s : null),
  hold: (s) => { const [k, t] = s.split(':'); const keys = k.split('+'); return keys.every(keyOf) && ms(t ?? '') !== null ? { keys, ms: Number(t) } : null; },
  move: (s) => nums(s, 2), click: (s) => nums(s, 2), right: (s) => nums(s, 2), drag: (s) => nums(s, 4), wheel: (s) => nums(s, 3),
  fps: (s) => ms(s || '2000'),
  shot: (s) => (/^[\w.-]+$/.test(s) ? s.replace(/\.png$/, '') : null),
};
const steps = rawSteps.map((raw) => {
  const at = raw.indexOf(':');
  const verb = at < 0 ? raw : raw.slice(0, at);
  if (!Object.hasOwn(PARSE, verb)) usage(`unknown step "${raw}"`);
  const arg = PARSE[verb](at < 0 ? '' : raw.slice(at + 1));
  if (arg === null) usage(`bad value in step "${raw}"`);
  return { raw, verb, arg };
});

// ---- a page on disk is served, since module scripts and fetch do not work from file:// ---------
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};
let server;
async function urlFor(given) {
  if (/^https?:\/\//.test(given)) return given;
  const [t, query] = given.split(/\?(.*)/s);
  if (!existsSync(t)) usage(`no such page: ${t}`);
  const isDir = statSync(t).isDirectory();
  const root = resolve(isDir ? t : dirname(t));
  server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path === '/favicon.ico') return res.writeHead(204).end();
      const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
      if (!file.startsWith(root + sep)) return res.writeHead(403).end();
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return `http://127.0.0.1:${server.address().port}/${isDir ? '' : encodeURIComponent(basename(t))}${query ? `?${query}` : ''}`;
}

// ---- the browser -------------------------------------------------------------------------------
function findBrowser() {
  const win = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const found = [
    process.env.PAGE_SHOT_BROWSER,
    ...win.map((d) => join(d, 'Google/Chrome/Application/chrome.exe')),
    ...win.map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error('no Chrome or Edge found; set PAGE_SHOT_BROWSER to one');
  return found;
}

let chrome, profile, ws;
let nextId = 0;
const pending = new Map();
const listeners = [];
function send(method, params = {}, sessionId) {
  const id = ++nextId;
  return new Promise((ok, fail) => {
    pending.set(id, { ok, fail, method });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

async function launch() {
  // Its own profile: the person's Chrome, tabs and sign-ins are never touched.
  profile = mkdtempSync(join(tmpdir(), 'play-'));
  chrome = spawn(findBrowser(), [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${size.join(',')}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--ignore-gpu-blocklist', '--force-color-profile=srgb', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, fail) => {
    let log = '';
    chrome.stderr.on('data', (d) => { log += d; const m = /listening on (ws:\S+)/.exec(log); if (m) ok(m[1]); });
    chrome.once('error', fail);
    chrome.once('exit', (c) => fail(new Error(`the browser stopped at launch (${c}): ${log.slice(-400)}`)));
  });
  ws = new WebSocket(address);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error('no connection to the browser')); });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.forEach((f) => f(m));
    const p = pending.get(m.id);
    pending.delete(m.id);
    m.error ? p.fail(new Error(`${p.method}: ${m.error.message}`)) : p.ok(m.result);
  };
  ws.onclose = () => { for (const p of pending.values()) p.fail(new Error('the browser closed')); pending.clear(); };
}

async function close() {
  server?.close();
  server?.closeAllConnections();
  if (chrome && chrome.exitCode === null) {
    const gone = new Promise((ok) => chrome.once('exit', ok));
    if (ws?.readyState === 1) send('Browser.close').catch(() => {});
    await Promise.race([gone, sleep(3000)]);
    if (chrome.exitCode === null) { chrome.kill(); await Promise.race([gone, sleep(2000)]); }
  }
  // Windows can hold the profile's files for a moment after the browser exits.
  if (profile) try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { console.log(`note      could not remove ${profile}`); }
}

// ---- the run -----------------------------------------------------------------------------------
let errors = 0;
const report = (kind, text) => console.log(`${kind.padEnd(9)} ${String(text).slice(0, 1500)}`);
const problem = (kind, text) => { errors++; report(kind, text); };

async function run() {
  const url = await urlFor(target);
  await launch();
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);

  let loadFailed = '';
  const requests = new Map();
  listeners.push(({ method, params: p, sessionId: s }) => {
    if (s !== sessionId) return;
    if (method === 'Runtime.consoleAPICalled') {
      const text = p.args.map((a) => a.value ?? a.description ?? a.type).join(' ');
      p.type === 'error' || p.type === 'assert' ? problem('ERROR', text) : report(p.type, text);
    } else if (method === 'Runtime.exceptionThrown') {
      problem('UNCAUGHT', p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    } else if (method === 'Log.entryAdded' && p.entry.level === 'error' && p.entry.source !== 'network') {
      problem('ERROR', p.entry.text);
    } else if (method === 'Network.requestWillBeSent') requests.set(p.requestId, p.request.url);
    else if (method === 'Network.responseReceived' && p.response.status >= 400) problem('FAILED', `${p.response.status} ${p.response.url}`);
    else if (method === 'Network.loadingFailed' && !p.canceled) problem('FAILED', `${p.errorText} ${requests.get(p.requestId) ?? ''}`);
    else if (method === 'Inspector.targetCrashed') { loadFailed = 'the page crashed'; problem('CRASHED', url); }
  });
  await Promise.all(['Page', 'Runtime', 'Log', 'Network', 'Inspector'].map((d) => page(`${d}.enable`)));
  await page('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
  await page('Emulation.setFocusEmulationEnabled', { enabled: true });

  const evaluate = async (expression) => {
    const r = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (js, limit) => {
    for (const end = Date.now() + limit; ;) {
      if (loadFailed) throw new Error(loadFailed);
      if (await evaluate(`!!(${js})`)) return;
      if (Date.now() > end) throw new Error(`not true after ${limit / 1000} s: ${js}`);
      await sleep(50);
    }
  };

  let modifiers = 0;
  const key = async (code, isDown) => {
    const [k, vk] = keyOf(code);
    const bit = MODIFIER[k] ?? 0;
    modifiers = isDown ? modifiers | bit : modifiers & ~bit;
    const shown = k.length === 1 && modifiers & 8 ? k.toUpperCase() : k;
    const text = isDown && !(modifiers & 3) ? (k.length === 1 ? shown : k === 'Enter' ? '\r' : undefined) : undefined;
    await page('Input.dispatchKeyEvent', { type: isDown ? (text ? 'keyDown' : 'rawKeyDown') : 'keyUp', code, key: shown, windowsVirtualKeyCode: vk, modifiers, text });
  };
  const mouse = (type, x, y, extra = {}) => page('Input.dispatchMouseEvent', { type, x, y, modifiers, ...extra });
  const click = async (x, y, button) => {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, { button, clickCount: 1 });
    await sleep(60);
    await mouse('mouseReleased', x, y, { button, clickCount: 1 });
  };

  const DO = {
    wait: (t) => sleep(t),
    until: (js) => until(js, 10000),
    // Held for a few frames, so a game that reads its keys once a frame sees the tap.
    tap: async (c) => { await key(c, true); await sleep(80); await key(c, false); },
    down: (c) => key(c, true),
    up: (c) => key(c, false),
    hold: async ({ keys, ms: t }) => { for (const c of keys) await key(c, true); await sleep(t); for (const c of keys.toReversed()) await key(c, false); },
    type: (text) => page('Input.insertText', { text }),
    move: ([x, y]) => mouse('mouseMoved', x, y),
    click: ([x, y]) => click(x, y, 'left'),
    right: ([x, y]) => click(x, y, 'right'),
    drag: async ([x, y, x2, y2]) => {
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
      for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', x + ((x2 - x) * i) / 12, y + ((y2 - y) * i) / 12, { button: 'left', buttons: 1 }); await sleep(16); }
      await mouse('mouseReleased', x2, y2, { button: 'left', clickCount: 1 });
    },
    wheel: ([x, y, deltaY]) => mouse('mouseWheel', x, y, { deltaX: 0, deltaY }),
    eval: async (js) => report('eval', JSON.stringify(await evaluate(js)) ?? 'undefined'),
    fps: async (t) => {
      const f = await evaluate(`new Promise((ok) => { const d = []; let last; const end = performance.now() + ${t};
        const tick = (now) => { if (last !== undefined) d.push(now - last); last = now;
          if (now < end || !d.length) return requestAnimationFrame(tick);
          d.sort((a, b) => a - b); ok({ avg: d.reduce((a, b) => a + b) / d.length, p99: d[Math.floor(d.length * 0.99)], max: d.at(-1) }); };
        requestAnimationFrame(tick); })`);
      report('fps', `${(1000 / f.avg).toFixed(1)} average; frame ms: ${f.avg.toFixed(1)} average, ${f.p99.toFixed(1)} p99, ${f.max.toFixed(1)} worst (capped at the display rate)`);
    },
    shot: async (name) => {
      const { data } = await page('Page.captureScreenshot', { format: 'png' });
      mkdirSync(opt.out, { recursive: true });
      const file = resolve(opt.out, `${name}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      report('shot', file);
    },
  };

  const nav = await page('Page.navigate', { url });
  if (nav.errorText) throw new Error(`${nav.errorText}: ${url} (is the dev server running?)`);
  await until(`location.href !== 'about:blank' && (${opt.ready})`, 30000);
  for (const { raw, verb, arg } of steps) {
    if (loadFailed) throw new Error(loadFailed);
    try { await DO[verb](arg); } catch (e) { throw new Error(`step "${raw}": ${e.message}`); }
  }
  await sleep(50); // the last console lines arrive after the step that caused them
}

let code = 0;
const late = sleep(Number(opt.timeout) * 1000, null, { ref: false }).then(() => { throw new Error(`timed out after ${opt.timeout} s`); });
const stopped = new Promise((_, fail) => process.once('SIGINT', () => fail(new Error('interrupted'))));
try {
  await Promise.race([run(), late, stopped]);
} catch (e) {
  report('STOPPED', e.message);
  code = 3;
}
await close();
report('errors', errors);
process.exit(code || (errors ? 1 : 0));
