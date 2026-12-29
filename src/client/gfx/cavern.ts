// The rock round the rooms of a deep cave: boulders along every wall, and darkness laid over all behind them.
import { DEEP } from '../../sim/data.ts';
import { rock, wayOut, type Deep } from '../../sim/deep.ts';
import { hash } from '../../sim/rng.ts';
import { THREE } from './shape.ts';

export interface Crag { k: string; x: number; z: number; ry: number; y: number; s: number; tint: number }
/** Metres of map round a deep that the dark covers: further than the eye can stand back. */
const WIDE = 420, GAP = 1, CELL = 0.5, LID = 2.2;
const crags = new Map<Deep, Crag[]>();
/** The boulders of the walls: a row at the foot and a higher one leaning over it. */
export function cragsOf(d: Deep): Crag[] {
  let l = crags.get(d); if (l) return l; l = []; const n = DEEP.half / GAP, out = wayOut(d), gap = { x: out.x - Math.sin(out.ry) * 0.7, z: out.z - Math.cos(out.ry) * 0.7 };
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const h = hash(d.x, d.z, i, j), a = (h & 255) / 255, b = ((h >>> 8) & 255) / 255, c = ((h >>> 16) & 255) / 255, x = d.x + (i + a * 0.7) * GAP, z = d.z + (j + b * 0.7) * GAP, m = rock(d, x, z), at = { x, z, ry: c * 6.283, y: -0.02 };
    /* What lies and grows on the floor: small things anywhere, spires only where nobody can walk anyway. */ if (m < -0.4) { if (h % 5 === 0) l.push({ k: 'gravel', ...at, s: 0.7 + a * 0.6, tint: 0.8 + b * 0.2 }); continue; } if (!d.of && m < 0.75 && m > 0.15 && h % 3 === 0 && Math.hypot(x - gap.x, z - gap.z) > 1.4) { l.push({ k: d.id === 'icecave' ? 'spire_ice' : 'spire', ...at, s: 0.65 + b * 0.75, tint: 0.85 + a * 0.2 }); continue; }
    if (m < 0.75 || m > 2.6 || Math.hypot(x - gap.x, z - gap.z) < 1) continue; const up = m > 1.45;
    l.push({ k: `crag${h % 3}`, x, z, ry: c * 6.283, y: up ? 0.75 + a * 0.5 : -0.15, s: (up ? 1.1 : 0.85) + c * 0.35, tint: up ? 0.62 + b * 0.16 : 0.88 + b * 0.2 });
  }
  d.pillars.forEach(([x, z, r], i) => { for (let n = 0; n < 3; n++) l!.push({ k: `crag${(i + n) % 3}`, x: d.x + x, z: d.z + z, ry: i * 2.1 + n * 1.7, y: n * 0.95 - 0.1, s: r * (1.12 - n * 0.16), tint: 0.98 - n * 0.12 }); });
  crags.set(d, l); return l;
}
/** The dark over the rock, open above the rooms. */
export function lid(d: Deep): THREE.BufferGeometry {
  const P: number[] = [], quad = (x0: number, z0: number, x1: number, z1: number) => P.push(x0, LID, z0, x0, LID, z1, x1, LID, z1, x0, LID, z0, x1, LID, z1, x1, LID, z0), h = DEEP.half; quad(-WIDE, -WIDE, WIDE, -h); quad(-WIDE, h, WIDE, WIDE); quad(-WIDE, -h, -h, h); quad(h, -h, WIDE, h);
  for (let z = -h; z < h; z += CELL) { let from: number | null = null; for (let x = -h; x <= h; x += CELL) { const shut = x < h && rock(d, d.x + x + CELL / 2, d.z + z + CELL / 2) > 1.9; if (shut && from === null) from = x; else if (!shut && from !== null) { quad(from, z, x, z + CELL); from = null; } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
}
