// Cuts the cries of animals out of the recordings and packs them into one sound file with a table of where each lies.
// First `python tools/ui/hush.py <folder> croc 5.6 6.6 wolf2 10.5 12` takes the wind and water out of two of them.
//   node tools/ui/voices.mjs <folder with the recordings>        -> assets/voices.webm, src/client/voices.ts
//   node tools/ui/voices.mjs <folder with those of cats> cats    -> assets/cats.webm, src/client/cats.ts, a file of its own
// Where the recordings came from is in assets/provenance.yaml.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { chromium } from '@playwright/test';
/** For each voice: the recording, from and to in seconds, how fast it is played (a slower one sounds larger), and what is kept below and above, Hz. */
const BEASTS = {
  cluck: [['hen1', 0, 1], ['hen1', 1.08, 2.4], ['hen1', 2.45, 3.3]],
  bleat: [['goat1', 0, 1.3], ['goat2', 0, 1.1], ['goat3', 0, 1.3], ['goat4', 0, 1.6]],
  bark: [['dog1', 0, 0.75], ['dog1', 2.3, 3.2], ['dog1', 7.8, 8.8], ['dog1', 11.5, 12.6]],
  yip: [['dogcry', 1.02, 1.75], ['dogcry', 1.75, 2.5]],
  growl: [['doggrowl', 21.66, 22.88, 0.62], ['doggrowl', 21.66, 22.5, 0.7], ['doggrowl', 21.95, 22.88, 0.56]],
  bear: [['bear', 0.1, 1.55, 0.72], ['bear', 2.95, 4.1, 0.72], ['bear', 4.4, 6, 0.72]],
  boar: [['pig1', 0.5, 1.4, 0.85], ['pig1', 1.6, 2.4, 0.85], ['pig2', 1.9, 3.3, 0.85]],
  croc: [['croc_hush', 3.55, 5.2, 1, 900], ['croc_hush', 7.1, 8.6, 1, 900]],
  howl: [['wolf1', 0.15, 7.5], ['wolf2_hush', 0.3, 9.5, 1, 1800], ['wolf2_hush', 16, 25.5, 1, 1800]],
  deer: [['deer1', 0.1, 2.3], ['deer1', 2.3, 4.2], ['deer1', 6.5, 9]],
  whinny: [['horse0284', 0, 1.6], ['horse0460', 0.3, 1.75], ['horse1541', 0, 1.1], ['horse1542', 0, 1.5]],
  nicker: [['horse1212', 0, 1.5], ['horse1213', 0, 1.85], ['horse1215', 0, 1.7]],
  snort: [['horse0285', 0, 0.8], ['horse0286', 0.1, 0.9], ['horse0287', 0, 0.6], ['horse1543', 0, 0.7]],
  hoof: [6.7, 23.19, 20.17, 32.66, 13.35, 30.65].map((t) => ['horse1854', t - 0.03, t + 0.19]),
  gallop: [[5.14, 5.41], [5.72, 5.98], [6.32, 6.57], [6.92, 7.15]].map(([a, z]) => ['horse1851', a, z]),
  gull: [['gull', 9.8, 12.6], ['gull', 14.6, 17.4], ['gull', 32.6, 35.6]],
  frog: [['frog', 2.2, 3.6], ['frog', 5.3, 7], ['frog', 12.7, 14.6]],
};
/** A purr is cut where the cat turns its breath, so that one piece goes on into the next. */
const CATS = {
  meow: [['cat_mewfood', 0.52, 1.12, 1, 9000, 250], ['cat_softmew', 1.33, 1.85, 1, 9000, 250], ['cat_mewpurr', 0, 1, 1, 9000, 200], ['cat_mewpurr2', 0.22, 1.5, 1, 9000, 200]],
  mew: [['cat_mewfood', 0.52, 1.12, 1.4, 9000, 350], ['cat_softmew', 1.33, 1.85, 1.35, 9000, 350], ['cat_mewpurr', 0, 0.8, 1.5, 9000, 300]],
  purr: [['cat_purractive_loop', 0, 2.75], ['cat_purractive_loop', 2.75, 5.6], ['cat_purractive_loop', 5.6, 8.31], ['cat_purrsleepy_loop', 0, 2.82], ['cat_purrsleepy_loop', 2.82, 5.65]],
};
const cats = process.argv[3] === 'cats', CUTS = cats ? CATS : BEASTS, name = cats ? 'cats' : 'voices';
const from = process.argv[2], files = Object.fromEntries(readdirSync(from).filter((f) => /\.(ogg|mp3|wav)$/.test(f)).map((f) => [f.replace(/\.\w+$/, ''), readFileSync(`${from}/${f}`).toString('base64')])), used = new Set(Object.values(CUTS).flat().map((c) => c[0]));
const b = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
const out = await p.evaluate(async ([CUTS, files]) => {
  const R = 48000, raw = {}, bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer; for (const [k, s] of Object.entries(files)) raw[k] = await new OfflineAudioContext(1, 1, R).decodeAudioData(bytes(s));
  const parts = [], table = {}, report = []; let end = 0.2;
  for (const [voice, cuts] of Object.entries(CUTS)) for (const [k, a, z, rate = 1, low = 9000, high = 60] of cuts) {
    const secs = Math.min(z, raw[k].duration) - a, c = new OfflineAudioContext(1, Math.ceil((secs / rate) * R), R), s = c.createBufferSource(), l = c.createBiquadFilter(), h = c.createBiquadFilter(); s.buffer = raw[k]; s.playbackRate.value = rate; l.type = 'lowpass'; l.frequency.value = low; h.type = 'highpass'; h.frequency.value = high; s.connect(l).connect(h).connect(c.destination); s.start(0, a, secs);
    let d = (await c.startRendering()).getChannelData(0); const W = R / 100, e = Array.from({ length: Math.floor(d.length / W) }, (_, i) => Math.sqrt(d.subarray(i * W, i * W + W).reduce((q, v) => q + v * v, 0) / W)), top = Math.max(...e), loud = e.map((v) => v > top * 0.06), i = Math.max(0, loud.indexOf(true) - 1), j = Math.min(e.length, loud.lastIndexOf(true) + 4); d = d.slice(i * W, j * W);
    /* as loud as the others where it sounds, and never over the top */ const on = e.filter((v) => v > top * 0.3), rms = Math.sqrt(on.reduce((q, v) => q + v * v, 0) / on.length), g = Math.min(0.2 / rms, 0.9 / d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)); for (let n = 0; n < d.length; n++) d[n] *= g * Math.min(1, n / (low < 9000 ? 9600 : 240), (d.length - n) / (low < 9000 ? 24000 : 2880));
    const still = [...e].sort((x, y) => x - y)[Math.floor(e.length * 0.1)]; report.push(`${voice} ${k} ${(d.length / R).toFixed(2)}s hush ${(20 * Math.log10(still / top + 1e-6)).toFixed(0)}dB level ${(rms * g).toFixed(2)}`); parts.push([end, d]); (table[voice] ??= []).push([end, d.length / R]); end += d.length / R + 0.15;
  }
  const ac = new AudioContext({ sampleRate: R }), all = ac.createBuffer(1, Math.ceil((end + 0.2) * R), R); for (const [at, d] of parts) all.copyToChannel(d, 0, Math.round(at * R));
  const to = ac.createMediaStreamDestination(), src = ac.createBufferSource(), rec = new MediaRecorder(to.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 72000 }), got = []; to.channelCount = 1; src.buffer = all; src.connect(to); rec.ondataavailable = (q) => got.push(q.data); rec.start(); src.start(ac.currentTime + 0.3); await new Promise((ok) => (src.onended = ok)); await new Promise((ok) => { rec.onstop = ok; rec.stop(); });
  /* where the recorder began is told by the first cry */ const buf = await new Blob(got).arrayBuffer(), back = (await new OfflineAudioContext(1, 1, R).decodeAudioData(buf.slice(0))).getChannelData(0), want = parts[0][1], L = Math.min(want.length, R / 2); let best = -1, off = 0; for (const step of [8, 1]) { const lo = step === 8 ? 0 : off - 8, hi = step === 8 ? R * 2 : off + 8; for (let q = Math.max(0, lo); q < hi; q += step) { let s = 0; for (let n = 0; n < L; n += step === 8 ? 5 : 1) s += want[n] * (back[q + n] ?? 0); if (step === 1 && q === Math.max(0, lo)) best = -1; if (s > best) { best = s; off = q; } } }
  const shift = off / R - 0.2; for (const l of Object.values(table)) for (const c of l) { c[0] = +(c[0] + shift).toFixed(3); c[1] = +c[1].toFixed(3); } let t = ''; const u = new Uint8Array(buf); for (let n = 0; n < u.length; n += 32768) t += String.fromCharCode(...u.subarray(n, n + 32768)); return { table, report, shift, file: btoa(t) };
}, [CUTS, Object.fromEntries(Object.entries(files).filter(([k]) => used.has(k)))]);
await b.close(); const bin = Buffer.from(out.file, 'base64'); writeFileSync(`assets/${name}.webm`, bin);
writeFileSync(`src/client/${name}.ts`, `// Made by tools/ui/voices.mjs: where each cry lies in assets/${name}.webm, from which second and for how long.\nexport const ${name.toUpperCase()}: Record<string, [at: number, secs: number][]> = {\n${Object.entries(out.table).map(([k, l]) => `  ${k}: ${JSON.stringify(l)},`).join('\n')}\n};\n`);
console.log(out.report.join('\n'), `\nshift ${out.shift.toFixed(3)}s, ${(bin.length / 1024).toFixed(0)} KB`);
