// Turns numbered pictures (0000.jpg ...) into a small film for the page, with the encoder of the Chrome that is installed.
// VP8, because the graphics card here refused the VP9 of the same encoder and the film stood still.
// Usage: node tools/ui/film.mjs FRAMES_DIR out.webm [frames a second] [bits a second]
import { chromium } from '@playwright/test'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [dir, out, fps = '30', rate = '2600000'] = process.argv.slice(2), files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort();
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.route('https://film.test/**', (r) => { const n = new URL(r.request().url()).pathname.slice(1); return n ? r.fulfill({ body: readFileSync(`${dir}/${n}`), contentType: 'image/jpeg' }) : r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }); }); await p.goto('https://film.test/');
const got = await p.evaluate(async ({ files, fps, rate }) => {
  const parts = [], pic = async (f) => createImageBitmap(await (await fetch(f)).blob()), first = await pic(files[0]), { width, height } = first; let bad = null;
  const e = new VideoEncoder({ output: (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); parts.push({ at: c.timestamp / 1000, key: c.type === 'key', d }); }, error: (x) => { bad = x; } }); e.configure({ codec: 'vp8', width, height, bitrate: rate, framerate: fps, latencyMode: 'quality', bitrateMode: 'variable' });
  for (let i = 0; i < files.length; i++) { const im = i ? await pic(files[i]) : first, v = new VideoFrame(im, { timestamp: Math.round(i * 1e6 / fps) }); e.encode(v, { keyFrame: i === 0 }); v.close(); im.close(); while (e.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5)); if (bad) throw bad; } await e.flush();
  return { width, height, parts: parts.map((q) => ({ at: q.at, key: q.key, d: btoa(Array.from(q.d, (c) => String.fromCharCode(c)).join('')) })) };
}, { files, fps: Number(fps), rate: Number(rate) }); await b.close();
// The least of a WebM file: a header, one video track, one cluster.
const size = (n) => { const o = Buffer.alloc(8); o.writeBigUInt64BE(BigInt(n)); o[0] = 1; return o; }, el = (id, ...c) => { const d = Buffer.concat(c.map((q) => (typeof q === 'string' ? Buffer.from(q) : q))); return Buffer.concat([Buffer.from(id, 'hex'), size(d.length), d]); }, int = (n) => { const o = Buffer.alloc(4); o.writeUInt32BE(n); return o; }, real = (n) => { const o = Buffer.alloc(8); o.writeDoubleBE(n); return o; };
const blocks = got.parts.map((q) => { const h = Buffer.from([0x81, 0, 0, q.key ? 0x80 : 0]); h.writeInt16BE(Math.round(q.at), 1); return el('a3', h, Buffer.from(q.d, 'base64')); });
const file = Buffer.concat([el('1a45dfa3', el('4286', int(1)), el('42f7', int(1)), el('42f2', int(4)), el('42f3', int(8)), el('4282', 'webm'), el('4287', int(4)), el('4285', int(2))), el('18538067', el('1549a966', el('2ad7b1', int(1000000)), el('4489', real(files.length * 1000 / Number(fps))), el('4d80', 'film.mjs'), el('5741', 'film.mjs')), el('1654ae6b', el('ae', el('d7', int(1)), el('73c5', int(1)), el('83', int(1)), el('86', 'V_VP8'), el('e0', el('b0', int(got.width)), el('ba', int(got.height))))), el('1f43b675', el('e7', int(0)), ...blocks))]);
writeFileSync(out, file); console.log(out, files.length, 'pictures', (file.length / 1e6).toFixed(2), 'MB');
