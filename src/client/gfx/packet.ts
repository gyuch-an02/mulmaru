// The ship that comes for the player: a whole brigantine under full sail. Keel at 0, bow towards +x, 1 unit is 1 metre.
import { clamp, lerp, step } from '../../sim/rng.ts';
import { Build, THREE, type V3 } from './shape.ts';

const L = 27, B = 3.5, D = 4.1, SEA = 1.7, HULL = '#2b3137', TRIM = '#e3d8bd', BELLY = '#7a3a2c', TEAK = '#a98a63', SPAR = '#8f6a42', DARK = '#3a2f27', SAIL = '#efe7d3', GILT = '#c79a4b', LINE = '#4a3f33';
const rail = (t: number) => D + 1.5 * Math.pow(Math.abs(t - 0.4) * 1.65, 2.2), keel = (t: number) => 2.5 * Math.pow(clamp((0.2 - t) / 0.2), 1.7) + 0.5 * Math.pow(clamp((t - 0.85) / 0.15), 2);
const wide = (t: number) => B * (t > 0.46 ? 1 - Math.pow((t - 0.46) / 0.54, 2.7) : 1 - 0.36 * Math.pow((0.46 - t) / 0.46, 2.1));
/** A point of the skin: `t` from stern to bow, `v` from keel to rail, `s` the side. The bow leans out over the water. */
const skin = (t: number, v: number, s: number, k = 1): V3 => { const bow = step(0.62, 1, t); return [(t - 0.5) * L + bow * bow * v * v * 2.1 - (1 - step(0, 0.12, t)) * v * 0.7, lerp(keel(t), rail(t), v), s * wide(t) * k * Math.pow(v, lerp(0.42, 1.15, bow))]; };
/** The share of the skin's height at which it stands `y` metres above the keel. */
const upTo = (t: number, y: number) => clamp((y - keel(t)) / (rail(t) - keel(t)));

/** A sheet through a grid of points, its face turned over with `flip`. */
function sheet(nx: number, ny: number, at: (u: number, v: number) => V3, flip = false): THREE.BufferGeometry {
  const P: number[] = [], I: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push(...at(i / nx, j / ny));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (flip) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** The whole ship. */
export function packet(seed: number): Build {
  const b = new Build(seed);
  const rope = (p: V3, q: V3, r = 0.022) => b.limb([p, q], r, r, LINE, { seg: 1, sides: 4 });
  // The skin, plank by plank: red below the water, black above it with a pale band along the ports.
  for (const s of [-1, 1]) {
    const plank = (lo: (t: number) => number, hi: (t: number) => number, col: string, k = 1) => b.add(sheet(48, 2, (u, v) => skin(u, lerp(lo(u), hi(u), v), s, k), s < 0), col, { vary: 0.07 });
    for (let i = 0; i < 4; i++) plank((t) => upTo(t, SEA) * i / 4, (t) => upTo(t, SEA) * (i + 1) / 4, BELLY); plank((t) => upTo(t, SEA), (t) => upTo(t, SEA + 0.14), TRIM, 1.004);
    const from = (t: number) => upTo(t, SEA + 0.14); for (let i = 0; i < 9; i++) plank((t) => lerp(from(t), 1, i / 9), (t) => lerp(from(t), 1, (i + 1) / 9), i === 5 ? TRIM : HULL);
    b.add(sheet(48, 1, (u, v) => skin(u, upTo(u, rail(u) - 0.95 * (1 - v)), s, 0.95), s > 0), TRIM, { vary: 0.02 });
    b.limb([...Array(17)].map((_, i) => { const p = skin(i / 16 * 0.985, 1, s, 0.98); p[1] += 0.05; return p; }), 0.12, 0.12, SPAR, { sides: 6, seg: 60 });
    b.limb([...Array(17)].map((_, i) => skin(i / 16 * 0.985, 0.72, s, 1.02)), 0.05, 0.05, GILT, { sides: 5, seg: 60 });
    for (let i = 0; i < 7; i++) { const p = skin(0.2 + i * 0.09, 0.71, s, 1.0); b.box(0.5, 0.36, 0.12, DARK, { p: [p[0], lerp(p[1], skin(0.2 + i * 0.09, 0.6, s)[1], 0.6), p[2]], round: 0.03 }); }
  }
  // Deck, stern with its lit windows, and the stem.
  for (let i = 0; i < 16; i++) { b.add(sheet(30, 1, (u, v) => { const t = 0.01 + u * 0.965, p = skin(t, upTo(t, rail(t) - 0.9), 1, 0.96); return [p[0], p[1], p[2] * ((i + v) / 8 - 1)]; }, true), TEAK, { vary: 0.09 }); }
  b.add(sheet(12, 10, (u, v) => { const q = skin(0, v, 1); return [q[0], q[1], q[2] * (u * 2 - 1)]; }, true), HULL, { vary: 0 }); const back = skin(0, 0.74, 1); for (const z of [-1.35, -0.45, 0.45, 1.35]) { b.box(0.1, 0.66, 0.68, GILT, { p: [back[0] - 0.02, back[1], z], round: 0.02 }); b.box(0.12, 0.5, 0.52, '#ffd98a', { p: [back[0] - 0.04, back[1], z], round: 0.02, vary: 0, shade: () => 1.5 }); }
  b.box(0.14, 0.1, wide(0) * 1.9, GILT, { p: [skin(0, 0.93, 1)[0], skin(0, 0.93, 1)[1], 0], round: 0.03 }); b.box(0.14, 0.16, wide(0) * 1.96, SPAR, { p: [skin(0, 1, 1)[0], rail(0) + 0.03, 0], round: 0.03 });
  b.limb([0, 0.3, 0.6, 1].map((v) => { const p = skin(1, v, 1); return [p[0] + 0.03, p[1], 0] as V3; }), 0.15, 0.13, DARK, { sides: 6, seg: 14 }); b.limb([0.1, 0.4, 0.7, 0.97].map((t) => [(t - 0.5) * L, keel(t) + 0.02, 0] as V3), 0.16, 0.16, BELLY, { sides: 5, seg: 24 });
  b.box(1.1, 2.3, 0.14, DARK, { p: [-L * 0.5 + 0.35, 1.5, 0], round: 0.04 });
  // What stands on the deck: the cabin aft, a hatch, the galley, the wheel, a boat on its chocks.
  const deck = (x: number) => rail(x / L + 0.5) - 0.9, house = (x: number, l: number, w: number, h: number) => { const y = deck(x); b.box(l, h, w, TRIM, { p: [x, y + h / 2, 0], round: 0.04 }); b.box(l + 0.35, 0.12, w + 0.35, SPAR, { p: [x, y + h + 0.05, 0], round: 0.04 }); for (const s of [-1, 1]) for (let i = 0; i < Math.floor(l / 0.95); i++) b.box(0.42, 0.42, 0.06, '#ffd98a', { p: [x - l / 2 + 0.55 + i * 0.95, y + h * 0.58, s * w / 2], round: 0.02, vary: 0, shade: () => 1.4 }); };
  house(-8.4, 4.2, 3.1, 1.75); house(3.1, 2.4, 2.1, 1.5); b.box(1.9, 0.4, 1.7, SPAR, { p: [0.3, deck(0.3) + 0.2, 0], round: 0.05 }); for (let i = 0; i < 4; i++) b.box(0.08, 0.05, 1.6, DARK, { p: [-0.3 + i * 0.4, deck(0) + 0.42, 0], round: 0.01 });
  b.add(new THREE.TorusGeometry(0.5, 0.05, 6, 22), SPAR, { p: [-11.3, deck(-11.3) + 1, 0], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; b.limb([[-11.3, deck(-11.3) + 1 - Math.sin(a) * 0.68, -Math.cos(a) * 0.68], [-11.3, deck(-11.3) + 1 + Math.sin(a) * 0.68, Math.cos(a) * 0.68]], 0.025, 0.025, SPAR, { seg: 1, sides: 5 }); } b.box(0.3, 1, 0.3, SPAR, { p: [-11.05, deck(-11) + 0.5, 0], round: 0.04 });
  for (const s of [-1, 1]) { const x = skin(0.01, 1, s, 0.8); b.limb([x, [x[0], x[1] + 0.8, x[2]]], 0.05, 0.04, DARK, { seg: 1, sides: 5 }); b.add(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 8), '#ffd98a', { p: [x[0], x[1] + 1, x[2]], vary: 0, shade: () => 1.6 }); b.add(new THREE.ConeGeometry(0.26, 0.2, 8), DARK, { p: [x[0], x[1] + 1.3, x[2]] }); }
  // Sails: panels sewn side by side, fuller in the middle than at the edges.
  const seams = (k: number) => /* light comes through the cloth */ 1.22 + 0.05 * Math.cos(k * 6.283), cloth = (g: THREE.BufferGeometry, by: (x: number, y: number, z: number) => number) => b.add(g, SAIL, { vary: 0.02, shade: (x, y, z) => seams(by(x, y, z)) });
  const square = (x: number, y: number, h: number, top: number, foot: number) => {
    cloth(sheet(20, 12, (u, v) => { const c = u * 2 - 1, half = lerp(top, foot, v); return [x + 0.25 + h * 0.36 * (1 - c * c * 0.75) * Math.sin(lerp(0, 2.55, v)), y - h * v + 0.32 * h * 0.3 * (1 - c * c) * v * v, c * half]; }), (_, __, z) => z / 0.62);
    b.limb([[x + 0.22, y + 0.06, -top - 0.35], [x + 0.22, y + 0.06, 0], [x + 0.22, y + 0.06, top + 0.35]], 0.09, 0.09, SPAR, { seg: 8, sides: 7 });
  };
  const three = (p: V3, q: V3, c: V3, belly: number) => cloth(sheet(12, 14, (u, v) => { /* from the head down to the foot between tack and clew */ const at = (i: 0 | 1 | 2) => lerp(p[i], lerp(q[i], c[i], u), v); return [at(0), at(1) - 0.35 * v * v * Math.sin(u * Math.PI), at(2) + belly * Math.sin(u * Math.PI) * Math.sin(v * 2.6)]; }), (_, y) => y / 0.7);
  const fore = 5.4, main = -3.6, FT = 20.5, MT = 21.5;
  for (const [x, top] of [[fore, FT], [main, MT]] as const) {
    b.limb([[x, 1, 0], [x - 0.25, top * 0.56, 0]], 0.24, 0.18, SPAR, { seg: 3, sides: 9 }); b.limb([[x - 0.05, top * 0.5, 0], [x - 0.35, top, 0]], 0.14, 0.05, SPAR, { seg: 3, sides: 8 }); b.box(0.9, 0.1, 1.7, DARK, { p: [x - 0.2, top * 0.53, 0], round: 0.03 }); b.ball(0.12, GILT, { p: [x - 0.35, top + 0.06, 0] });
    for (const s of [-1, 1]) { const foot = [-1.5, -0.75, 0, 0.75].map((d): V3 => { const p = skin((x + d) / L + 0.5, 1, s, 1); return [x + d, p[1] + 0.1, p[2]]; }), head: V3 = [x - 0.22, top * 0.54, s * 0.12]; for (const f of foot) rope(f, head, 0.026); for (let i = 1; i < 16; i++) { const k = i / 17, p = foot[0]!, q = foot[3]!, on = (f: V3): V3 => [lerp(f[0], head[0], k), lerp(f[1], head[1], k), lerp(f[2], head[2], k)]; rope(on(p), on(q), 0.014); } rope([x - 0.2, top * 0.54, s * 0.85], [x - 0.33, top * 0.92, 0]); }
  }
  square(fore, 9.9, 4.3, 4.2, 4.5); square(fore - 0.08, 13.7, 3.5, 3.6, 4.1); square(fore - 0.16, 16.9, 2.9, 2.8, 3.5); square(fore - 0.24, 19.4, 2.2, 2, 2.7);
  // The mainsail hangs between its gaff and boom, with a topsail above; then the stays with their jibs.
  const boom: [V3, V3] = [[main - 0.3, 6.5, 0], [main - 9.6, 7.3, 0]], gaff: [V3, V3] = [[main - 0.35, 13.2, 0], [main - 6.9, 16.1, 0]]; for (const [p, q] of [boom, gaff]) b.limb([p, q], 0.12, 0.07, SPAR, { seg: 3, sides: 7 });
  cloth(sheet(16, 14, (u, v) => { const x0 = lerp(gaff[0][0], boom[0][0], v), x1 = lerp(gaff[1][0], boom[1][0], v); return [lerp(x0, x1, u), lerp(lerp(gaff[0][1], gaff[1][1], u), lerp(boom[0][1], boom[1][1], u) + 0.1, v), 0.85 * Math.sin(u * 2.7) * Math.sin(0.35 + v * 2.4)]; }), (x) => x / 0.75);
  three([main - 0.45, 20.6, 0], [main - 0.45, 13.6, 0], [main - 6.5, 16.2, 0], 0.4);
  const tip: V3 = [L * 0.5 + 8.2, rail(1) + 2.6, 0], stem: V3 = [L * 0.5 + 1.2, rail(1) - 0.2, 0]; b.limb([[L * 0.5 - 1.6, rail(1) - 0.9, 0], stem, tip], 0.2, 0.07, SPAR, { seg: 8, sides: 8 }); rope([L * 0.5 + 1.2, 1.9, 0], tip, 0.03);
  const jib = (y: number, k: number, clew: V3, belly: number) => { const foot: V3 = [lerp(stem[0], tip[0], k), lerp(stem[1], tip[1], k), 0], head: V3 = [fore - 0.1, y, 0]; rope(foot, head, 0.026); const on = (q: number): V3 => [lerp(foot[0], head[0], q), lerp(foot[1], head[1], q), 0]; three(on(0.93), on(0.05), clew, belly); };
  jib(12.4, 0.12, [7.6, 6.4, 0.5], 0.5); jib(15.8, 0.52, [9.6, 7.1, 0.55], 0.6); jib(18.8, 0.96, [12.4, 8.1, 0.6], 0.6); rope([fore - 0.3, FT, 0], [main - 0.2, MT * 0.55, 0]); rope([fore - 0.3, FT * 0.9, 0], [main - 0.33, MT * 0.95, 0]);
  // A long pennant from the main truck and a flag at the gaff.
  const wave = (g: THREE.BufferGeometry, col: string, x0: number, y: number) => b.add(g, col, { vary: 0, w: (x) => clamp((x0 - x) / 2) * 0.06, shade: (x) => 1 + 0.12 * Math.sin((x + y) * 3) });
  wave(sheet(16, 2, (u, v) => [main - 0.35 - u * 3.4, MT - 0.05 - (v - 0.5) * 0.5 * (1 - u) - 0.25 * u, 0.22 * Math.sin(u * 7)]), '#b5392d', main, MT); wave(sheet(14, 5, (u, v) => [gaff[1][0] - 0.1 - u * 1.9, gaff[1][1] - 0.1 - v * 1.15 - 0.2 * u, 0.16 * Math.sin(u * 6)]), '#b5392d', gaff[1][0], 16);
  return b;
}
