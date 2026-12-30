// What lives in the tidal flat, and the holes it leaves in the mud. Rules in design/gdd/tidal-flats.md.
import { lerp, step } from '../../sim/rng.ts';
import { Build, STUFF, THREE, type V3 } from './shape.ts';

const TAU = Math.PI * 2;
/** A razor clam `l` long about `p`: one long smooth shell, honey above and pale below its slanting line. Roasted, its two halves stand ajar over white meat. */
export function razor(b: Build, p: V3, l: number, r: V3 = [0, 0, 0], roast = false): Build {
  const one = new Build(3), w = l * 0.09, tube = (wide: number, open = 1) => { const g = new THREE.CylinderGeometry(w, w, l, 14, 12, false), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / l; P.setXYZ(i, P.getX(i) * wide + Math.sin((y + 0.5) * Math.PI) * w * 0.22, P.getY(i), P.getZ(i) * 0.5 * open); } g.computeVertexNormals(); return g; };
  const line = (x: number, y: number) => y / l + (x / w) * 0.16, col = roast ? '#c08a4a' : '#a98a4a', shade = (x: number, y: number) => lerp(1.55, 0.95, step(0.12, 0, line(x, y)));
  if (roast) { for (const s of [-1, 1]) one.add(tube(1, 0.45), col, { p: [0, 0, s * w * 0.62], r: [s * 0.07, 0, 0], shade, vary: 0, of: STUFF.shell }); one.limb([[0, -l * 0.44, 0], [w * 0.22, 0, 0], [0, l * 0.44, 0]], w * 0.6, w * 0.55, '#f4e8d0', { sides: 12, seg: 10, end: '#f4e8d0' }); }
  else { one.add(tube(1), col, { shade, vary: 0, of: STUFF.shell }); for (const s of [-1, 1]) one.add(new THREE.CylinderGeometry(w * 1.02, w * 1.02, l * 0.018, 24), '#f0e6cf', { p: [0, s * l * 0.497, 0], s: [1, 1, 0.52], vary: 0 }); }
  return b.whole(one.geo().rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]).translate(...p));
}
/** A small octopus of the flats lying as it was laid down: a soft bag, two eyes, and eight long arms with their suckers. */
export function octopus(roast = false): Build {
  const b = new Build(5), skin = roast ? '#8f3c35' : '#a8948a', dark = roast ? '#6e2a27' : '#86736a', cup = roast ? '#d9a08f' : '#d8c9ba';
  b.ball(0.3, skin, { p: [-0.12, 0.27, -0.3], s: [0.92, 0.84, 1.3], r: [0.2, 0.3, 0], shade: (x, y, z) => 0.86 + 0.12 * Math.sin(x * 31) * Math.sin(z * 27 + y * 19) }).ball(0.2, skin, { p: [0, 0.24, 0.06], s: [1.05, 0.85, 1] });
  for (const s of [-1, 1]) b.ball(0.062, dark, { p: [s * 0.15, 0.36, 0.1] }).ball(0.04, '#e6c878', { p: [s * 0.18, 0.375, 0.125] }).box(0.052, 0.012, 0.02, '#17120f', { p: [s * 0.198, 0.38, 0.155], r: [0, s * 0.7, 0], round: 0.004 });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU * 0.86 + 0.44 - Math.PI / 2 + Math.PI * 0.5, curl = i % 2 ? 1 : -1, l = 0.62 + (i % 3) * 0.12, pts: V3[] = Array.from({ length: 9 }, (_, j) => { const t = j / 8, d = 0.12 + l * (roast ? t * (1 - t * 0.45) : t) , q = a + curl * (roast ? 2.1 : 1.05) * t * t; return [Math.sin(q) * d, 0.17 * (1 - t) ** 2 + 0.045 + 0.02 * Math.sin(t * 9 + i), Math.cos(q) * d + 0.08]; });
    b.limb(pts, 0.078, 0.014, skin, { sides: 10, seg: 26, end: skin }); for (let j = 1; j < 8; j++) for (const s of [-1, 1]) { const p = pts[j]!, n = pts[j - 1]!, u = Math.atan2(p[0] - n[0], p[2] - n[2]), k = 0.066 * (1 - j / 9); b.ball(0.021 * (1 - j / 11), cup, { p: [p[0] + Math.cos(u) * s * k, p[1] - 0.012, p[2] - Math.sin(u) * s * k], s: [1, 0.7, 1] }); } }
  return b;
}
/** Wet mud heaped round a hole: `r` wide and `h` high, with the pellets that were thrown out of it. */
const heap = (seed: number, r: number, h: number, hole: number, long = 1) => {
  const b = new Build(seed), P: [number, number][] = [[hole * 0.5, -0.05], [hole, h * 0.55], [hole * 1.25, h], [hole * 1.9, h * 0.9], [r * 0.62, h * 0.42], [r * 0.85, h * 0.12], [r, -0.03]];
  b.add(new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 26), '#a89a86', { s: [long, 1, 1], shade: (x, y, z) => (y < h * 0.5 && Math.hypot(x, z) < hole * 1.2 ? 0.3 : 0.92 + 0.13 * Math.sin(x * 41 + seed) * Math.sin(z * 37)) }).add(new THREE.CircleGeometry(hole * 0.98, 18).rotateX(-Math.PI / 2), '#2a221c', { p: [0, h * 0.5, 0], s: [long, 1, 1] });
  for (let i = 0; i < 16; i++) { const a = b.r() * TAU, d = r * (0.55 + b.r() * 0.75); b.ball(0.012 + b.r() * 0.018, i % 3 ? '#b0a28e' : '#8f8270', { p: [Math.cos(a) * d * long, 0.012, Math.sin(a) * d], s: [1.2, 0.7, 1] }); } return b;
};
/** The keyhole of a razor clam. */
export const clamHole = (seed: number) => heap(seed, 0.15, 0.03, 0.032, 1.5);
/** The same with the clam standing out of it, driven up by salt. */
export const clamUp = (seed: number) => { const b = clamHole(seed); razor(b, [0, 0.15, 0], 0.36, [0.1, 0.5, 0.08]); for (let i = 0; i < 12; i++) b.ball(0.008, '#f4f1ea', { p: [Math.cos(i * 2.4) * 0.05 * Math.sqrt(i), 0.045, Math.sin(i * 2.4) * 0.04 * Math.sqrt(i)] }); return b; };
/** Where an octopus sits: a high wet heap with a wide mouth. */
export const octoHole = (seed: number) => heap(seed, 0.34, 0.12, 0.075);
