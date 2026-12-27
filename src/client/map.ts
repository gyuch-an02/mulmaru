// The map: a parchment that fills in only where someone has been.
import { REGIONS } from '../sim/data.ts';
import { SIZE, type Land } from '../sim/land.ts';
import type { Mark } from '../sim/sim.ts';
import { clamp, hash } from '../sim/rng.ts';
import { brushed } from './icons.ts';
import { settle, type Spot, type Tag } from './labels.ts';

const RING = '<svg viewBox="0 0 100 100" fill="none" stroke="#b8402b" stroke-linecap="round"><path d="M58 7Q22 2 11 33T25 86Q58 104 84 78T79 17Q62 4 40 9" stroke-width="5.5"/><path d="M84 78Q99 48 79 17" stroke-width="3"/></svg>';
const N = 1024, M = SIZE / N, CELLS = 256, FINE = 3, INK = '#3d2c1f', TINT: Record<string, string> = { coast: '#d3bf83', palm: '#e0cb8e', marsh: '#9ea277', forest: '#96a068', ridge: '#c59c78', summit: '#dcd8cc', ice: '#d4dee0' };
export interface Dot { x: number; z: number; icon: string; name?: string; ry?: number; big?: boolean }
/** The place the story leads to, ringed in red with a note pinned beside it. */
export interface Quest { x: number; z: number; map: [string, string?] }
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];

export class Chart {
  el = document.createElement('div'); private view = document.createElement('canvas'); private pins = document.createElement('div'); private art: HTMLCanvasElement | null = null; private zoom = 3.6; private x = 0; private z = 0; private seen: Uint8Array; private veil = document.createElement('canvas'); open = false; onMark: (x: number, z: number) => void = () => {};
  constructor(private land: Land, seen: Uint8Array) {
    this.seen = seen; setTimeout(() => this.ahead(3), 2000); this.el.className = 'chart hide'; this.view.width = this.view.height = N; this.pins.className = 'pins'; this.el.append(this.view, this.pins); let drag: { x: number; y: number; moved: boolean } | null = null;
    this.el.addEventListener('wheel', (e) => { e.preventDefault(); const r = this.view.getBoundingClientRect(), k = SIZE / this.zoom, mx = this.x + ((e.clientX - r.left) / r.width - 0.5) * k, mz = this.z + ((e.clientY - r.top) / r.height - 0.5) * k, z = clamp(this.zoom * (e.deltaY < 0 ? 1.25 : 0.8), 1, 8); this.x = mx - ((e.clientX - r.left) / r.width - 0.5) * SIZE / z; this.z = mz - ((e.clientY - r.top) / r.height - 0.5) * SIZE / z; this.zoom = z; this.draw(); }, { passive: false });
    this.el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; this.el.setPointerCapture(e.pointerId); }); this.el.addEventListener('pointermove', (e) => { if (!drag) return; const r = this.view.getBoundingClientRect(), k = SIZE / this.zoom / r.width; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true; if (!drag.moved) return; this.x -= (e.clientX - drag.x) * k; this.z -= (e.clientY - drag.y) * k; drag.x = e.clientX; drag.y = e.clientY; this.draw(); });
    this.el.addEventListener('pointerup', (e) => { if (drag && !drag.moved) { const r = this.view.getBoundingClientRect(), k = SIZE / this.zoom; const x = this.x + ((e.clientX - r.left) / r.width - 0.5) * k, z = this.z + ((e.clientY - r.top) / r.height - 0.5) * k; if (Math.abs(x) < SIZE / 2 && Math.abs(z) < SIZE / 2) this.onMark(x, z); } drag = null; });
  }
  // The whole island drawn once in ink and wash; the veil decides what shows. The wash is painted small, the brushwork over it large, so lines stay crisp up close.
  private *paint(): Generator<void, HTMLCanvasElement> {
    const small = document.createElement('canvas'); small.width = small.height = N; const s = small.getContext('2d')!, d = s.createImageData(N, N), { land } = this, H = new Float32Array(N * N), tints = REGIONS.map((r) => rgb(TINT[r.id]!)), sea = rgb('#b3c4b6'), deep = rgb('#93afa9'), pool = '#8fb0ad', back = (i: number) => (i + 0.5) * M - SIZE / 2; for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) H[j * N + i] = land.at(back(i), back(j)); if (j % 4 === 0) yield; }
    const lines: Record<string, Path2D> = {}, stroke = (k: string) => (lines[k] ??= new Path2D()), LEVELS = [-2.6, -1.1, 0, 14, 28, 42, 56, 70, 84, 98, 112, 126, 140], R = 3;
    for (let j = 0; j < N; j++) { if (j % 4 === 0) yield; for (let i = 0; i < N; i++) {
      const k = j * N + i, y = H[k]!, grain = ((hash(i >> 1, j >> 1) & 255) / 255 - 0.5) * 7; let q: number[]; if (y < 0) { const t = clamp(-y / 14); q = sea.map((v, n) => v + (deep[n]! - v) * t); } else { q = [0, 0, 0]; land.mix(back(i), back(j)).forEach((v, n) => { if (v > 0.01) for (let m = 0; m < 3; m++) q[m] = q[m]! + tints[n]![m]! * v; }); const l = Math.max(0, i - R), r = Math.min(N - 1, i + R), u = Math.max(0, j - R), b = Math.min(N - 1, j + R), sh = clamp((H[j * N + l]! - H[j * N + r]! + H[u * N + i]! - H[b * N + i]!) * 0.022, -0.3, 0.28); q = q.map((v, n) => v * (1 - sh * (n === 2 ? 0.62 : 0.78))); } d.data.set([q[0]! + grain, q[1]! + grain, q[2]! + grain * 0.8, 255], k * 4);
      // Where the ground crosses a level between four neighbours, a short piece of line; the shore swells and thins like a brush.
      if (i === N - 1 || j === N - 1) continue; const e = H[k + 1]!, f = H[k + N + 1]!, g = H[k + N]!, lo = Math.min(y, e, f, g), hi = Math.max(y, e, f, g); for (const v of LEVELS) { if (v <= lo || v > hi) continue; const at: number[] = [], cut = (a: number, c: number, x0: number, z0: number, x1: number, z1: number) => { if (a < v !== c < v) { const t = (v - a) / (c - a); at.push((i + 0.5 + x0 + (x1 - x0) * t) * FINE, (j + 0.5 + z0 + (z1 - z0) * t) * FINE); } }; cut(y, e, 0, 0, 1, 0); cut(e, f, 1, 0, 1, 1); cut(f, g, 1, 1, 0, 1); cut(g, y, 0, 1, 0, 0); const p = stroke(v ? v < 0 ? 'wave' : 'rise' : `shore${Math.round(1.5 + 1.5 * Math.sin(i * 0.09 + Math.sin(j * 0.07) * 2))}`); for (let n = 0; n + 3 < at.length; n += 4) { p.moveTo(at[n]!, at[n + 1]!); p.lineTo(at[n + 2]!, at[n + 3]!); } }
    } }
    s.putImageData(d, 0, 0); const c = document.createElement('canvas'); c.width = c.height = N * FINE; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, N * FINE, N * FINE); g.lineCap = g.lineJoin = 'round'; for (const [k, p] of Object.entries(lines)) { const shore = k.startsWith('shore'); g.strokeStyle = shore ? INK : k === 'wave' ? '#5d7c7a80' : '#4a362630'; g.lineWidth = shore ? 3 + Number(k.slice(5)) * 1.3 : 2; g.stroke(p); yield; }
    const at = (v: number) => ((v + SIZE / 2) / M) * FINE; g.strokeStyle = INK; g.lineWidth = 4; for (const l of land.lakes) { g.beginPath(); g.ellipse(at(l.x), at(l.z), l.r / M * 0.94 * FINE, l.r / M * 0.88 * FINE, 0, 0, 7); g.fillStyle = l.ice ? '#dfe9ea' : pool; g.fill(); g.stroke(); }
    // Trees, tufts and peaks in a few strokes of the brush, from the back row to the front, so nearer ones cover farther ones.
    const STEP = 15, line = (w: number, ...v: number[]) => { g.lineWidth = w; g.beginPath(); g.moveTo(v[0]!, v[1]!); for (let n = 2; n < v.length; n += 2) g.lineTo(v[n]!, v[n + 1]!); g.stroke(); };
    for (let j = 0; j < SIZE / STEP; j++) { yield; for (let i = 0; i < SIZE / STEP; i++) {
      const h = hash(i * 7 + 3, j * 13 + 5), x = (i + ((h & 255) / 255) * 0.8) * STEP - SIZE / 2, z = (j + (((h >>> 8) & 255) / 255) * 0.5) * STEP - SIZE / 2, pick = (h >>> 16) & 63, y = land.at(x, z); if (y < 2.5 || land.lakeAt(x, z, 9)) continue; const id = land.regionAt(x, z).id, a = at(x), b = at(z), s = 11 + (h >>> 26) % 7;
      if (land.fieldAt(x, z) > 0.4) { g.strokeStyle = '#a0722a'; for (const o of [-4, 0, 4]) line(2.4, a + o * 0.6, b, a + o * 1.5, b - s); }
      else if (id === 'forest' && pick < 34) { g.fillStyle = '#6d7b48'; g.strokeStyle = '#3d3a24'; g.beginPath(); g.moveTo(a - s * 0.55, b); g.lineTo(a, b - s * 1.7); g.lineTo(a + s * 0.55, b); g.closePath(); g.fill(); line(1.8, a - s * 0.55, b, a, b - s * 1.7); line(3.6, a, b - s * 1.7, a + s * 0.55, b); }
      else if ((id === 'summit' || id === 'ridge') && pick < 5) { const t = s * 1.7; g.strokeStyle = INK; g.fillStyle = id === 'summit' ? '#e9e6dc' : '#cfa985'; g.beginPath(); g.moveTo(a - t, b); g.lineTo(a, b - t * 1.5); g.lineTo(a + t, b); g.closePath(); g.fill(); line(2.4, a - t, b, a - t * 0.4, b - t * 0.75, a, b - t * 1.5); line(5.2, a, b - t * 1.5, a + t * 0.35, b - t * 0.85, a + t, b); line(2.6, a + t * 0.05, b - t * 1.1, a + t * 0.2, b - t * 0.55); }
      else if (id === 'marsh' && pick < 14) { g.strokeStyle = '#4d5138'; line(2.6, a - s, b, a + s, b); for (const o of [-5, 0, 5]) line(2.4, a + o, b - 3, a + o * 1.5, b - s); }
      else if (id === 'palm' && pick < 9) { g.strokeStyle = '#5d4a2c'; line(3.2, a, b, a + 3, b - s * 1.5); for (const o of [-1.1, -0.6, 0.6, 1.1]) line(2.6, a + 3, b - s * 1.5, a + 3 + o * s * 0.5, b - s * 1.8, a + 3 + o * s, b - s * 1.25); }
    } }
    return c;
  }
  // Painting takes about a second, so it is done a little at a time from the start; opening the map early finishes the rest.
  private work = this.paint(); private ahead(ms: number) { const end = performance.now() + ms; while (!this.art && performance.now() < end) { const r = this.work.next(); if (r.done) this.art = r.value; } if (!this.art) setTimeout(() => this.ahead(ms), 30); }
  /** Shows the map centred on a spot, with these things on it. */
  show(x: number, z: number, dots: Dot[], marks: Mark[], quest: Quest | null) { this.open = true; this.el.classList.remove('hide'); this.ahead(Infinity); this.x = x; this.z = z; /* Opens wide enough to hold both the player and the ring. */ if (quest) { this.x = (x + quest.x) / 2; this.z = (z + quest.z) / 2; this.zoom = clamp(SIZE * 0.62 / Math.max(Math.abs(x - quest.x), Math.abs(z - quest.z), 1), 1, 3.6); } const v = this.veil; v.width = v.height = CELLS; const g = v.getContext('2d')!, d = g.createImageData(CELLS, CELLS); for (let i = 0; i < CELLS * CELLS; i++) if (this.seen[i]) d.data[i * 4 + 3] = 255; g.putImageData(d, 0, 0); this.name(); this.put(dots, marks, quest); }
  // Each region's name sits in the middle of the part that has been walked.
  private names: [string, number, number][] = [];
  private name() { const sum = new Map<string, [number, number, number]>(), w = SIZE / CELLS; this.seen.forEach((v, i) => { if (!v) return; const x = (i % CELLS + 0.5) * w - SIZE / 2, z = (((i / CELLS) | 0) + 0.5) * w - SIZE / 2; if (this.land.at(x, z) < 0) return; const n = this.land.regionAt(x, z).name, q = sum.get(n) ?? [0, 0, 0]; sum.set(n, [q[0] + x, q[1] + z, q[2] + 1]); }); this.names = [...sum].filter(([, q]) => q[2] > 60).sort((a, b) => b[1][2] - a[1][2]).map(([n, q]) => [n, q[0] / q[2], q[1] / q[2]]); }
  hide() { this.open = false; this.el.classList.add('hide'); }
  private list: { el: HTMLElement; x: number; z: number; tag?: HTMLElement; w: number; h: number; region?: boolean }[] = [];
  /** Puts these things and marks on the open map. */
  put(dots: Dot[], marks: Mark[], quest: Quest | null) {
    const tag = (text: string, cls: string) => { const e = document.createElement('span'); e.className = cls; e.textContent = text; this.pins.append(e); return e; }; this.pins.replaceChildren(); this.list = this.names.map(([n, x, z]) => { const el = tag(n, 'region'); return { el, x, z, tag: el, w: 0, h: 0, region: true }; });
    for (const p of [...marks.map((m): Dot => ({ x: m.x, z: m.z, icon: m.k })), ...dots]) { const el = document.createElement('div'); el.className = `pin${p.big ? ' me' : ''}`; el.innerHTML = brushed(p.big ? 'me' : p.icon); if (p.big) el.style.rotate = `${180 - (p.ry ?? 0) * 57.3}deg`; this.pins.append(el); this.list.push({ el, x: p.x, z: p.z, tag: p.name ? tag(p.name, 'name') : undefined, w: 0, h: 0 }); }
    this.quest = quest; if (quest) { this.ring.innerHTML = RING; this.memo.replaceChildren(...quest.map.map((t) => { const p = document.createElement('p'); p.textContent = t!; return p; })); this.pins.append(this.ring, this.memo); }
    for (const q of this.list) if (q.tag) { q.w = q.tag.offsetWidth; q.h = q.tag.offsetHeight; } this.draw();
  }
  private quest: Quest | null = null; private ring = Object.assign(document.createElement('div'), { className: 'ringed' }); private memo = Object.assign(document.createElement('div'), { className: 'memo' });
  private place() {
    const k = this.zoom / SIZE, side = this.pins.clientWidth, size = side * clamp(0.036 + this.zoom * 0.0065, 0, 0.064), spots: Spot[] = [], tags: Tag[] = [], named: HTMLElement[] = []; this.pins.style.setProperty('--pin', `${size}px`);
    for (const q of this.list) { const x = ((q.x - this.x) * k + 0.5) * side, y = ((q.z - this.z) * k + 0.5) * side, out = x < size * 0.4 || y < size * 0.4 || x > side - size * 0.4 || y > side - size * 0.4; if (!q.region) { q.el.style.display = out ? 'none' : ''; q.el.style.left = `${x}px`; q.el.style.top = `${y}px`; } else if (out) q.el.style.display = 'none'; if (out) { if (q.tag) q.tag.style.display = 'none'; continue; } const spot = { x, y, r: size / 2 }; if (!q.region) spots.push(spot); if (q.tag) { tags.push(q.region ? { w: q.w, h: q.h, at: spot } : { w: q.w, h: q.h, of: spot }); named.push(q.tag); } }
    if (this.quest) {
      const { ring, memo } = this, x = ((this.quest.x - this.x) * k + 0.5) * side, y = ((this.quest.z - this.z) * k + 0.5) * side, r = Math.max(size, 30), w = memo.offsetWidth, h = memo.offsetHeight, out = x < 0 || y < 0 || x > side || y > side; ring.style.display = out ? 'none' : ''; ring.style.cssText += `;left:${x}px;top:${y}px;width:${r * 2}px;height:${r * 2}px`;
      // The note goes to the side with more room and stays on the sheet; names keep clear of it.
      const left = x > side / 2, px = clamp(x + (left ? -r - 14 - w / 2 : r + 14 + w / 2), w / 2 + 10, side - w / 2 - 10), py = clamp(y + (y > side / 2 ? -r * 0.9 : r * 0.9), h / 2 + 10, side - h / 2 - 10); memo.style.left = `${px}px`; memo.style.top = `${py}px`; for (let i = 0, n = Math.ceil(w / h); i < n; i++) spots.push({ x: px - w / 2 + (i + 0.5) * w / n, y: py, r: h / 2 });
    }
    settle(tags, spots, side).forEach((p, i) => { const e = named[i]!; e.style.display = p ? '' : 'none'; if (p) { e.style.left = `${p.x}px`; e.style.top = `${p.y}px`; } });
  }
  private draw() { const h = SIZE / 2 * (1 - 1 / this.zoom); this.x = clamp(this.x, -h, h); this.z = clamp(this.z, -h, h); const g = this.view.getContext('2d')!, w = N / this.zoom, sx = (this.x + SIZE / 2) / M - w / 2, sy = (this.z + SIZE / 2) / M - w / 2, q = CELLS / N; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.filter = `blur(${Math.round(1.6 * this.zoom)}px)`; g.drawImage(this.veil, sx * q, sy * q, w * q, w * q, 0, 0, N, N); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.drawImage(this.art!, sx * FINE, sy * FINE, w * FINE, w * FINE, 0, 0, N, N); this.place(); }
}
