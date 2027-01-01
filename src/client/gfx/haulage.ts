// The sled of logs with what lies on it, and the bench where ammunition is made.
import { lerp } from '../../sim/rng.ts';
import { Build, rockGeo, rockShade, STUFF, THREE, vec, type V3 } from './shape.ts';
import { BARK, SKIN } from './surface.ts';

const PEELED = '#a98a62', CUT = '#cfae7c', ROPE = '#a78d5e', SLAB = '#7d6348', LEG = '#6b5340', IRON = '#4b4d50', BRASS = '#b08a3e';
/** The sled, in metres: half its gauge, where its beams lie, the tips the traces are tied to, and how high its load starts. */
export const FRAME = { half: 0.36, beams: [-1.02, -0.36, 0.3, 0.86], tip: [0.36, 0.5, 1.5] as V3, bed: 0.225 } as const;

/** Rope wound round a pole that runs along `way`. */
function bind(b: Build, at: V3, r: number, way: 'x' | 'y' | 'z', turns = 3, thick = 0.014) { for (let i = 0; i < turns; i++) { const d = (i - (turns - 1) / 2) * thick * 1.9, p: V3 = [at[0] + (way === 'x' ? d : 0), at[1] + (way === 'y' ? d : 0), at[2] + (way === 'z' ? d : 0)]; b.add(new THREE.TorusGeometry(r, thick, 6, 16), ROPE, { p, r: way === 'x' ? [0, Math.PI / 2, 0.1 * (i - 1)] : way === 'y' ? [Math.PI / 2, 0.08 * (i - 1), 0] : [0, 0.06 * (i - 1), 0], of: STUFF.rope }); } }

/** Two peeled trunks for runners, bent up before, and four beams lashed across them. Forward is +z. */
export function sled(seed: number): Build {
  const b = new Build(seed); for (const s of [-1, 1]) { const x = s * FRAME.half; b.limb([[x, 0.075, -1.32], [x, 0.07, -0.5], [x, 0.07, 0.5], [x, 0.1, 0.98], [x, 0.24, 1.3], [x, 0.53, 1.52]], 0.078, 0.052, PEELED, { sides: 12, seg: 30, end: CUT, of: STUFF.log }); bind(b, [x, 0.44, 1.465], 0.062, 'y', 2); }
  for (const z of FRAME.beams) { b.limb([[-0.52, 0.17, z], [0, 0.178, z + 0.012], [0.52, 0.17, z - 0.01]], 0.052, 0.047, PEELED, { sides: 10, seg: 6, end: CUT, of: STUFF.log, vary: 0.1 }); /* crossed over the joint, each way */ for (const s of [-1, 1]) for (const a of [-1, 1]) for (const d of [0, 1]) b.add(new THREE.TorusGeometry(0.098, 0.013, 6, 18), ROPE, { p: [s * FRAME.half, 0.125, z + a * d * 0.022], r: [0, a * 0.72, 0], s: [1, 1, 1], of: STUFF.rope }); }
  return b;
}
/** Where each log lies: three, then two in the hollows, then one. */
const PILE: [x: number, y: number][] = [[-0.215, 0], [0.215, 0], [0, 0], [-0.108, 1], [0.108, 1], [0, 2]], FAT = 0.105;
/** The height of the pile with this many logs. */
export const pileTop = (n: number) => (n ? FRAME.bed + FAT * 2 + (n > 5 ? 2 : n > 3 ? 1 : 0) * 0.184 : FRAME.bed);
/** Logs on the sled, roped down to its own beams. */
export function sledLogs(seed: number, n: number): Build {
  const b = new Build(seed), r = b.r; for (const [x, row] of PILE.slice(0, n)) { const z = (r() - 0.5) * 0.16 - 0.08, y = FRAME.bed + FAT + row * 0.184, L = 1 + r() * 0.05; b.limb([[x, y, z - L], [x + (r() - 0.5) * 0.012, y, z], [x, y, z + L]], FAT, FAT * 0.9, '#6b5341', { sides: 13, seg: 8, end: CUT, w: -0.02, of: BARK + SKIN.pine }); }
  /* over the top and down to the ends of a beam on either side */ const top = pileTop(n) + 0.012, wide = n > 1 ? 0.335 : 0.12; for (const z of [FRAME.beams[1]! - 0.3, FRAME.beams[2]! + 0.2]) { const beam = z < 0 ? FRAME.beams[0]! : FRAME.beams[3]!; for (const d of [0, 0.03]) { const over: V3[] = n > 5 ? [[-0.2, top - 0.15, z + d], [-0.07, top, z + d], [0.07, top, z + d], [0.2, top - 0.15, z + d]] : n > 3 ? [[-0.2, top - 0.05, z + d], [-0.1, top, z + d], [0.1, top, z + d], [0.2, top - 0.05, z + d]] : [[-wide * 0.7, top - 0.005, z + d], [0, top, z + d], [wide * 0.7, top - 0.005, z + d]]; b.limb([[-0.46, 0.18, lerp(z, beam, 0.55) + d], [-wide - 0.01, FRAME.bed + FAT, z + d], ...over, [wide + 0.01, FRAME.bed + FAT, z + d], [0.46, 0.18, lerp(z, beam, 0.55) + d]], 0.013, 0.013, ROPE, { sides: 6, seg: 40, of: STUFF.rope }); } for (const s of [-1, 1]) bind(b, [s * 0.465, 0.172, beam], 0.056, 'x', 3); }
  return b;
}
/** Whatever else is on it, in sacks of straw matting tied at the neck. */
export function sledSacks(seed: number, n: number): Build {
  const b = new Build(seed), at: V3[] = [[0, 0, -0.62], [0.02, 0, 0.52], [-0.02, 0, -0.04]]; for (const [x, , z] of at.slice(0, n)) { const s = 0.27 + b.r() * 0.03, turn = b.r() * 6, prof = [[0, 0], [0.72, 0.02], [1, 0.28], [1.02, 0.56], [0.84, 0.86], [0.5, 1.06], [0.17, 1.2], [0.15, 1.27], [0.24, 1.42], [0.2, 1.46], [0, 1.4]].map(([R, y]) => new THREE.Vector2(R! * s, y! * s)); b.add(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(34), 26), '#b39c66', { p: [x, FRAME.bed - 0.01, z], r: [0, turn, 0], s: [1.14, 1, 0.94], of: STUFF.fibre, shade: (px, y, pz) => 0.84 + 0.09 * Math.sin(Math.atan2(pz, px) * 22 + y * 60) * Math.sin(y * 95) + /* folds run into the neck */ 0.2 * Math.max(0, (y - 0.85) / 0.4) * Math.sin(Math.atan2(pz, px) * 11) }); bind(b, [x, FRAME.bed + 1.22 * s, z], 0.185 * s, 'y', 2, 0.013); }
  return b;
}
/** The traces when nobody draws it: dropped over the front and along the ground. */
export function sledRope(seed: number): Build { const b = new Build(seed), [x, y, z] = FRAME.tip; for (const s of [-1, 1]) b.limb([[s * x, y - 0.05, z], [s * x * 0.95, 0.16, z + 0.13], [s * x * 0.7, 0.02, z + 0.3], [s * 0.05, 0.018, z + 0.62 + s * 0.05], [-s * 0.16, 0.022, z + 0.42], [0, 0.03, z + 0.24]], 0.013, 0.013, ROPE, { sides: 6, seg: 34, of: STUFF.rope }); return b; }

/** The bench for ammunition: a thick slab on lashed legs. From one end to the other the embers, the mould, the cases, the scales, and as far from the embers as the slab goes the jar of powder. */
export function loader(seed: number): Build {
  const b = new Build(seed), r = b.r, top = 0.86, wood = { of: STUFF.plank }, log = { of: STUFF.log, end: '#a98a64', sides: 11 };
  for (const x of [-0.74, 0.74]) for (const z of [-0.25, 0.25]) { b.limb([[x * 1.04, -0.05, z * 1.1], [x, 0.4, z], [x * 0.98, 0.8, z]], 0.088, 0.078, LEG, log); bind(b, [x * 1.01, 0.27, z * 1.03], 0.093, 'y', 4); b.box(0.05, 0.05, 0.035, '#8c7150', { p: [x, 0.62, z + Math.sign(z) * 0.085], ...wood }); }
  for (const z of [-0.25, 0.25]) b.box(1.5, 0.085, 0.06, LEG, { p: [0, 0.27, z], ...wood }); for (const x of [-0.74, 0.74]) b.box(0.06, 0.085, 0.5, LEG, { p: [x, 0.36, 0], ...wood }); for (const s of [-1, 1]) b.limb([[s * 0.72, 0.5, 0.25], [s * 0.46, 0.79, 0.25]], 0.03, 0.03, LEG, { ...log, seg: 2 });
  /* two slabs with the edge of the tree left on */ for (const [z, d] of [[-0.19, 0.37], [0.185, 0.38]] as const) b.box(1.94, 0.115, d, SLAB, { p: [(r() - 0.5) * 0.03, top - 0.058, z], round: 0.03, vary: 0.07, ...wood });
  b.box(1.78, 0.34, 0.05, '#75593f', { p: [0, top + 0.16, -0.36], r: [-0.05, 0, 0], round: 0.014, ...wood }); for (const x of [-0.6, 0.6]) b.box(0.07, 0.5, 0.045, LEG, { p: [x, top + 0.06, -0.405], r: [-0.05, 0, 0], ...wood });
  // Embers in a ring of stones, and the ladle that stands in them.
  const fx = -0.71; b.add(new THREE.CylinderGeometry(0.17, 0.18, 0.03, 16), '#4a4037', { p: [fx, top + 0.014, 0] }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.2; b.add(rockGeo(60 + i, 0.8, 8, 2), i % 2 ? '#8d8983' : '#7d7a75', { p: [fx + Math.cos(a) * 0.165, top + 0.05, Math.sin(a) * 0.165], s: 0.058 + r() * 0.014, shade: rockShade }); } for (let i = 0; i < 15; i++) { const a = i * 2.4, d = 0.028 * Math.sqrt(i); b.add(rockGeo(80 + i, 0.8, 7, 1), i % 3 ? '#f0672a' : '#2b2522', { p: [fx + Math.cos(a) * d, top + 0.045 + (i % 2) * 0.012, Math.sin(a) * d], s: 0.026, vary: 0.25 }); }
  b.add(new THREE.LatheGeometry([[0, 0], [0.045, 0.006], [0.068, 0.035], [0.072, 0.07], [0.063, 0.068], [0.056, 0.036], [0, 0.022]].map(([x, y]) => new THREE.Vector2(x!, y!)), 20), IRON, { p: [fx, top + 0.07, 0], of: STUFF.iron }); b.limb([[fx + 0.066, top + 0.13, 0.01], [fx + 0.2, top + 0.175, 0.04], [fx + 0.34, top + 0.18, 0.075]], 0.011, 0.009, IRON, { sides: 7, of: STUFF.iron }); b.add(new THREE.TorusGeometry(0.02, 0.007, 6, 12), IRON, { p: [fx + 0.36, top + 0.18, 0.08], r: [Math.PI / 2, 0, 0], of: STUFF.iron });
  // The mould lies open: small round hollows, one row to each half, and wooden grips.
  const mx = -0.25; for (const s of [-1, 1]) { const turn = new THREE.Matrix4().makeTranslation(mx, top, 0.07).multiply(new THREE.Matrix4().makeRotationY(0.12)), on = (x: number, y: number, z: number) => turn.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)); b.box(0.1, 0.05, 0.2, '#5a5c5e', { m: on(s * 0.06, 0.027, 0), round: 0.006, of: STUFF.iron }); for (let i = 0; i < 4; i++) { const z = -0.07 + i * 0.046; b.add(new THREE.CircleGeometry(0.0165, 16).rotateX(-Math.PI / 2), '#1b1a19', { m: on(s * 0.06, 0.0528, z), vary: 0 }).add(new THREE.TorusGeometry(0.0175, 0.0028, 6, 18).rotateX(Math.PI / 2), '#8f9193', { m: on(s * 0.06, 0.053, z), vary: 0, of: STUFF.iron }); } const a = vec(s * 0.06, 0.03, 0.1).applyMatrix4(turn), c = vec(s * 0.085, 0.032, 0.235).applyMatrix4(turn); b.limb([[a.x, a.y, a.z], [c.x, c.y, c.z]], 0.014, 0.019, '#9a7248', { sides: 9, seg: 4, of: STUFF.stick }); b.ball(0.019, '#9a7248', { p: [c.x, c.y, c.z], of: STUFF.stick }); } for (const z of [-0.06, 0.05]) b.limb([[mx - 0.012, top + 0.045, 0.07 + z], [mx + 0.012, top + 0.045, 0.07 + z]], 0.012, 0.012, IRON, { sides: 8, seg: 1, of: STUFF.iron });
  // Cases stand in a drilled block.
  const cx = 0.11; b.box(0.3, 0.075, 0.17, '#8a6a47', { p: [cx, top + 0.038, 0.04], round: 0.01, ...wood }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { if (i === 4 && j === 2) continue; b.add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.085, 12, 1, true), BRASS, { p: [cx - 0.11 + i * 0.055, top + 0.1, 0.04 - 0.05 + j * 0.05], of: STUFF.iron, vary: 0.1 }).add(new THREE.CircleGeometry(0.0165, 12).rotateX(-Math.PI / 2), '#3a2c18', { p: [cx - 0.11 + i * 0.055, top + 0.138, 0.04 - 0.05 + j * 0.05], vary: 0 }); }
  // A pair of scales.
  const sx = 0.455; b.box(0.13, 0.03, 0.1, '#6d5238', { p: [sx, top + 0.016, -0.06], round: 0.006, ...wood }); b.limb([[sx, top + 0.03, -0.06], [sx, top + 0.3, -0.06]], 0.011, 0.008, IRON, { sides: 8, seg: 4, of: STUFF.iron }); b.ball(0.015, IRON, { p: [sx, top + 0.31, -0.06], of: STUFF.iron }); b.limb([[sx - 0.15, top + 0.262, -0.06], [sx, top + 0.285, -0.06], [sx + 0.15, top + 0.274, -0.06]], 0.006, 0.006, IRON, { sides: 6, of: STUFF.iron });
  for (const [s, y] of [[-1, 0.262], [1, 0.274]] as const) { const px = sx + s * 0.15, py = top + y - 0.175; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.limb([[px, top + y, -0.06], [px + Math.cos(a) * 0.052, py + 0.012, -0.06 + Math.sin(a) * 0.052]], 0.0024, 0.0024, '#8a7440', { sides: 4, seg: 1 }); } b.add(new THREE.LatheGeometry([[0, 0], [0.035, 0.004], [0.056, 0.016], [0.052, 0.018], [0.034, 0.008], [0, 0.005]].map(([x, q]) => new THREE.Vector2(x!, q!)), 20), BRASS, { p: [px, py, -0.06], of: STUFF.iron }); }
  // The glazed jar with its lid on.
  b.add(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0], [0.072, 0], [0.108, 0.08], [0.112, 0.145], [0.08, 0.212], [0.07, 0.226]].map(([x, y]) => new THREE.Vector2(x!, y!))).getPoints(26), 26), '#4a2c1d', { p: [0.8, top, 0.05], shade: (_, y) => 0.8 + y * 1.6 }); b.add(new THREE.LatheGeometry([[0.086, 0], [0.09, 0.012], [0.05, 0.034], [0.016, 0.042], [0.02, 0.06], [0, 0.064]].map(([x, y]) => new THREE.Vector2(x!, y!)), 26), '#54331f', { p: [0.8, top + 0.222, 0.05] });
  return b;
}
