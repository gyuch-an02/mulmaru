// The quick wheel: held open with Tab over the running game, it lays what is in the pack out by use.
// The mouse picks a wedge, going further out picks among the things in it, and letting go uses or draws that one.
import { ITEMS, type Item } from '../sim/data.ts';
import { inside, type Bag } from '../sim/bag.ts';
import { clamp } from '../sim/rng.ts';
import { effects, soundness } from './book.ts';
import { brushed, icon, thing } from './icons.ts';

const WEDGES: [string, string, string][] = [['arms', 'spear', '무기'], ['tool', 'axe', '도구'], ['fire', 'fire', '불'], ['food', 'food', '먹을 것'], ['drink', 'thirst', '마실 것'], ['care', 'bandage', '치료']];
/** Radii: the dead middle, the ring from and to, where the things of a wedge begin, and where they lie; the angle between two of them; the most of them. */
const R = { still: 34, from: 62, to: 128, out: 142, things: 176, step: 21, most: 5, all: 216 };
const rad = (deg: number) => (deg - 90) * Math.PI / 180, at = (deg: number, r: number) => `${(Math.cos(rad(deg)) * r).toFixed(1)} ${(Math.sin(rad(deg)) * r).toFixed(1)}`;

/** The wedge a thing belongs to, or none for what is only material, clothing or paper. */
export function wedgeOf(it: Item): string { const k = it.tool?.kind; return it.cures ? 'care' : it.eat ? ((it.eat.water ?? 0) > (it.eat.food ?? 0) ? 'drink' : 'food') : k === 'fire' || k === 'light' ? 'fire' : k === 'bow' || k === 'gun' || k === 'spear' || k === 'club' ? 'arms' : k ? 'tool' : ''; }
/** What letting the wheel go over a thing does with it. */
export const doing = (it: Item) => it.cures ? '치료하기' : it.eat ? (wedgeOf(it) === 'drink' ? '마시기' : '먹기') : '손에 들기';
/** The slots of the pack in each wedge, one for each kind, the first being what one would most likely want. */
export function sortWheel(bag: Bag, hour: number): Record<string, number[]> {
  const out: Record<string, number[]> = Object.fromEntries(WEDGES.map(([k]) => [k, []])), rank = (i: number) => { const s = bag[i]!, it = inside(s); return it.eat ? (s.t !== undefined && s.t < hour ? 9 : (it.eat.sick ?? 0) * 4 + soundness(s, hour)) : it.tool ? -(it.tool.kind === 'light' ? 9 : 0) - it.tool.power - it.tool.hurt / 100 : 0; };
  bag.forEach((s, i) => { const l = s && out[wedgeOf(inside(s))]; if (l) l.push(i); }); for (const l of Object.values(out)) { l.sort((a, b) => rank(a) - rank(b)); const seen = new Set<string>(); l.splice(0, l.length, ...l.filter((i) => !seen.has(bag[i]!.k) && !!seen.add(bag[i]!.k)).slice(0, R.most)); } return out;
}

/** The wheel on the screen. */
export class Wheel {
  el = document.createElement('div'); open = false; private x = 0; private y = 0; private s = 1; private bag: Bag = []; private by: Record<string, number[]> = {}; private wedge = -1; private n = 0; private key = '';
  constructor() { this.el.className = 'wheel hide'; }
  /** Opens round the mouse, as near as the edges of the screen allow. */
  show(bag: Bag, hour: number, x: number, y: number) { this.s = clamp(innerHeight / 680, 0.9, 1.7); const m = R.all * this.s; this.x = clamp(x, m, innerWidth - m); this.y = clamp(y, m, innerHeight - m); this.bag = bag.map((s) => s && { ...s }); this.by = sortWheel(bag, hour); this.wedge = -1; this.key = ''; this.open = true; this.el.classList.remove('hide'); this.point(this.x, this.y); }
  /** The mouse has moved. */
  point(x: number, y: number) {
    if (!this.open) return; const dx = (x - this.x) / this.s, dy = (y - this.y) / this.s, d = Math.hypot(dx, dy), deg = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360, span = 360 / WEDGES.length;
    if (d < R.still) this.wedge = -1; else { const held = this.wedge >= 0 && d > R.out && this.list.length > 1; if (!held) { this.wedge = Math.round(deg / span) % WEDGES.length; this.n = 0; } else { const off = ((deg - this.wedge * span + 540) % 360) - 180, k = this.list.length; if (Math.abs(off) > ((k - 1) / 2 + 1) * R.step && Math.abs(off) > span / 2) { this.wedge = Math.round(deg / span) % WEDGES.length; this.n = 0; } else this.n = clamp(Math.round(off / R.step + (k - 1) / 2), 0, k - 1); } }
    this.draw();
  }
  private get list() { return this.by[WEDGES[this.wedge]?.[0] ?? ''] ?? []; }
  /** Closes it and tells which slot was pointed at, or -1; the pack may have changed since, so the kind comes along. */
  shut(): { i: number; k: string } { const i = this.open ? this.list[this.n] ?? -1 : -1; this.open = false; this.el.classList.add('hide'); return { i, k: this.bag[i]?.k ?? '' }; }
  private draw() {
    const key = `${this.wedge}|${this.n}`; if (key === this.key) return; this.key = key; const span = 360 / WEDGES.length, i = this.list[this.n], s = i === undefined ? null : this.bag[i], /* a vessel stands for the water in it */ it = s && inside(s), w = WEDGES[this.wedge], k = this.list.length;
    const wedges = WEDGES.map(([id], j) => { const a = j * span - span / 2 + 1.2, b = (j + 1) * span - span / 2 - 1.2; return `<path class="${j === this.wedge ? 'on' : ''} ${this.by[id]!.length ? '' : 'none'}" d="M${at(a, R.from)}A${R.from} ${R.from} 0 0 1 ${at(b, R.from)}L${at(b, R.to)}A${R.to} ${R.to} 0 0 0 ${at(a, R.to)}Z"/>`; }).join('');
    const put = (deg: number, r: number) => `left:${(Math.cos(rad(deg)) * r).toFixed(1)}px;top:${(Math.sin(rad(deg)) * r).toFixed(1)}px`, act = it ? doing(it) : '';
    this.el.innerHTML = `<div style="left:${this.x}px;top:${this.y}px;transform:scale(${this.s})"><svg viewBox="-220 -220 440 440"><circle r="${R.from - 3}"/>${wedges}</svg>${WEDGES.map(([id, ic], j) => `<span class="sign ${j === this.wedge ? 'on' : ''} ${this.by[id]!.length ? '' : 'none'}" style="${put(j * span, (R.from + R.to) / 2)}">${brushed(ic)}</span>`).join('')}
      ${k ? this.list.map((q, j) => `<span class="ware ${j === this.n ? 'on' : ''}" style="${put(this.wedge * span + (j - (k - 1) / 2) * R.step, R.things)}">${thing(this.bag[q]!.k)}${this.bag[q]!.n > 1 ? `<b>${this.bag[q]!.n}</b>` : ''}</span>`).join('') : ''}
      <p>${it ? `<b>${ITEMS[s!.k]!.name}</b><span>${act}</span><span>${effects(it).slice(0, 2).map(([ic, v]) => `${icon(ic)}${v}`).join(' ')}</span>` : w ? `<b>${w[2]}</b><span>없음</span>` : ''}</p></div>`;
  }
}
