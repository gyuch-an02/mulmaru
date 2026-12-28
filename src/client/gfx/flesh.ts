// Bodies grown around bones: rounded cones are blended into one smooth skin, turned into triangles and bound to
// the bones they came from. People and animals are both made this way, so they share one clean, modelled look.
import { lerp } from '../../sim/rng.ts';
import { bumped, G, grainOf, madeOf, noise, THREE, T, vec, type V3 } from './shape.ts';

/** A cone from a to b with round ends. `k` is how softly it melts into its neighbours; `flat` squashes it across x, y, z. */
export interface Cone { a: V3; b: V3; ra: number; rb: number; col: string; bone: number; k?: number; flat?: V3; /** keeps a sharp border and wins the colour */ over?: boolean; /** what covers it: 0 bare skin or hide, 1 cloth, 2 hair */ wear?: number; /** carves a hollow instead of adding */ cut?: boolean }
export interface BoneDef { name: string; at: V3; up?: string }

const dist = (c: Cone, x: number, y: number, z: number) => {
  let [ax, ay, az] = c.a, [bx, by, bz] = c.b, fx = 1, fy = 1, fz = 1; if (c.flat) { [fx, fy, fz] = c.flat; const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; x = mx + (x - mx) / fx; y = my + (y - my) / fy; z = mz + (z - mz) / fz; ax = mx + (ax - mx) / fx; bx = mx + (bx - mx) / fx; ay = my + (ay - my) / fy; by = my + (by - my) / fy; az = mz + (az - mz) / fz; bz = mz + (bz - mz) / fz; }
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz, t = l > 1e-9 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l)) : 0; const ox = x - ax - dx * t, oy = y - ay - dy * t, oz = z - az - dz * t, q = Math.sqrt(ox * ox + oy * oy + oz * oz), d = q - lerp(c.ra, c.rb, t);
  // A squashed cone: divide by the slope of the field, so far points are not taken for near ones.
  return c.flat && q > 1e-6 ? d * q / Math.sqrt((ox / fx) ** 2 + (oy / fy) ** 2 + (oz / fz) ** 2) : d;
};
/** The zero surface of a sampled field, one vertex to a cell. */
export function surface(F: Float32Array, n: V3, o: V3, cell: number): { P: number[]; I: number[] } {
  const [nx, ny, nz] = n, id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  const P: number[] = [], I: number[] = [], at = new Map<number, number>();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0, x = 0, y = 0, z = 0; const v = (a: number, b: number, c: number) => F[id(i + a, j + b, k + c)]!; let any = 0, all = 1; for (let c = 0; c < 8; c++) { if (v(c & 1, (c >> 1) & 1, c >> 2) < 0) any = 1; else all = 0; } if (!any || all) continue;
    for (const [a, b, c, d, e, f] of EDGES) { const p = v(a, b, c), q = v(d, e, f); if (p < 0 !== q < 0) { const t = p / (p - q); x += lerp(a, d, t); y += lerp(b, e, t); z += lerp(c, f, t); m++; } } at.set(id(i, j, k), P.length / 3); P.push(o[0] + (i + x / m) * cell, o[1] + (j + y / m) * cell, o[2] + (k + z / m) * cell); }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { const [p, q, r, s] = [at.get(a)!, at.get(b)!, at.get(c)!, at.get(d)!]; if (flip) I.push(p, r, q, p, s, r); else I.push(p, q, r, p, r, s); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[id(i, j, k)]! < 0; if (s !== F[id(i + 1, j, k)]! < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !s); if (s !== F[id(i, j + 1, k)]! < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !s); if (s !== F[id(i, j, k + 1)]! < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !s); }
  return { P, I };
}
/** Turns cones into a skinned geometry with `cell` metres between samples. */
export function grow(cones: Cone[], cell: number): THREE.BufferGeometry {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of cones) for (let i = 0; i < 3; i++) { const f = c.flat ? Math.max(1, c.flat[i]!) : 1; lo[i] = Math.min(lo[i]!, c.a[i]! - c.ra * f, c.b[i]! - c.rb * f); hi[i] = Math.max(hi[i]!, c.a[i]! + c.ra * f, c.b[i]! + c.rb * f); }
  const o = lo.map((v) => v - cell * 2) as V3, n = hi.map((v, i) => Math.ceil((v - lo[i]!) / cell) + 5) as V3, [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(1e3), id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  // Each cone only touches the samples near it.
  for (const c of cones) { const k0 = c.k ?? 0.05, pad = k0 + cell, r = Math.max(c.ra, c.rb), a: number[] = [], b: number[] = []; for (let i = 0; i < 3; i++) { const f = c.flat ? Math.max(1, c.flat[i]!) : 1; a[i] = Math.max(0, Math.floor((Math.min(c.a[i]!, c.b[i]!) - r * f - pad - o[i]!) / cell)); b[i] = Math.min(n[i]! - 1, Math.ceil((Math.max(c.a[i]!, c.b[i]!) + r * f + pad - o[i]!) / cell)); }
    for (let k = a[2]!; k <= b[2]!; k++) for (let j = a[1]!; j <= b[1]!; j++) for (let i = a[0]!; i <= b[0]!; i++) { const g = dist(c, o[0] + i * cell, o[1] + j * cell, o[2] + k * cell), q = id(i, j, k), s = c.cut ? -1 : 1, d = g, e = F[q]! * s, h = Math.max(0, k0 - Math.abs(d - e)) / Math.max(1e-6, k0); F[q] = s * (Math.min(d, e) - h * h * k0 * 0.25); } }
  const { P, I } = surface(F, n, o, cell);
  const cnt = P.length / 3, tone = new Float32Array(cnt * 4), si = new Uint16Array(cnt * 4), sw = new Float32Array(cnt * 4), cols = cones.map((c) => new THREE.Color(c.col)), es = new Float32Array(cones.length), mid = cones.map((c) => c.a.map((v, i) => (v + c.b[i]!) / 2) as V3), far = cones.map((c) => Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1], c.a[2] - c.b[2]) / 2 * Math.max(1, ...(c.flat ?? [1])) + Math.max(c.ra, c.rb) * Math.max(1, ...(c.flat ?? [1])) + 0.12);
  for (let i = 0; i < cnt; i++) { const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!; let best = 1e9; const near = new Map<number, number>(); cones.forEach((c, q) => { es[q] = 1e9; const o = mid[q]!; if (c.cut || (x - o[0]) ** 2 + (y - o[1]) ** 2 + (z - o[2]) ** 2 > far[q]! ** 2) return; const d = dist(c, x, y, z), e = d - (c.over ? cell * 0.9 : 0); best = Math.min(best, e); es[q] = e; near.set(c.bone, Math.min(near.get(c.bone) ?? 1e9, d)); }); const top = [...near].sort((a, b) => a[1] - b[1]).slice(0, 4), m = top[0]![1]; let sum = 0; const w = top.map(([, d]) => { const e = Math.exp(-(d - m) / 0.022); sum += e; return e; }); top.forEach(([b], q) => { si[i * 4 + q] = b; sw[i * 4 + q] = w[q]! / sum; }); 
    // Colours meet over about half a cell instead of stepping from corner to corner.
    let cr = 0, cg = 0, cb = 0, cw = 0, ct = 0; cones.forEach((c, q) => { if (es[q]! > best + cell * 1.4) return; const e = Math.exp((best - es[q]!) / (cell * 0.3)); const k = cols[q]!; cr += k.r * e; cg += k.g * e; cb += k.b * e; cw += (c.wear ?? 0) * e; ct += e; }); tone.set([cr / ct, cg / ct, cb / ct, cw / ct], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tone', new THREE.BufferAttribute(tone, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const EDGES: [number, number, number, number, number, number][] = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const c = a | b; EDGES.push([a & 1, (a >> 1) & 1, a >> 2, c & 1, (c >> 1) & 1, c >> 2]); }

/** Skin, cloth with folds and weave, and hair in strands, told apart by the fourth part of the vertex colour. */
export function skinMat(rough = 0.78, /** its corners say what it is made of */ made = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), tone = T.attribute('tone', 'vec4'), kind = tone.w.toVarying('vWear'), g = T.positionGeometry.toVarying('vRest'), P = T.positionWorld, near = T.smoothstep(0.02, 0.004, P.fwidth().length()), cloth = T.smoothstep(0.5, 0.9, kind).mul(T.smoothstep(1.6, 1.3, kind)), hair = T.smoothstep(1.4, 1.8, kind);
  const fold = noise(g.mul(T.vec3(8, 4.5, 8)).add(noise(g.mul(5)).mul(0.8))).abs().oneMinus().pow(3), weave = noise(g.mul(190)).mul(near), strand = noise(g.mul(T.vec3(95, 14, 95))), h = fold.mul(0.016).add(weave.mul(0.00022)).mul(cloth).add(strand.mul(0.0022).mul(hair)).add(noise(g.mul(75)).mul(0.0004).mul(near));
  m.normalNode = T.transformNormalToView(bumped(P, T.normalWorldGeometry, h)).normalize(); m.colorNode = tone.rgb.toVarying('vSkin').mul(fold.mul(cloth).mul(0.28).add(T.mix(T.float(1), T.float(0.88), cloth))).mul(noise(g.mul(6)).mul(0.09).add(weave.mul(0.12)).add(strand.mul(hair).mul(0.75)).add(1)); m.emissiveNode = tone.rgb.toVarying('vSkinE').mul(T.mix(T.float(0.16), T.float(0.03), G.night)); m.roughnessNode = T.mix(T.mix(T.float(rough * 0.8), T.float(0.94), cloth), T.float(0.8), hair);
  if (made) { const card = T.attribute('uv', 'vec2').toVarying('vMade'), s = madeOf(g.mul(T.modelScale), T.normalGeometry, card.x.negate().sub(1), grainOf(card)); m.normalNode = T.transformNormalToView(bumped(P, T.normalWorldGeometry, h.add(s.h))).normalize(); m.colorNode = (m.colorNode as any).mul(T.mix(T.vec3(1), s.c, s.on)); m.emissiveNode = (m.emissiveNode as any).mul(T.mix(T.vec3(1), s.c, s.on)); m.roughnessNode = T.mix(m.roughnessNode as any, s.r, s.on); }
  return m;
}
/** Painted meshes as one loose geometry with the picture's colours on its corners. `keep` picks triangles by their first corner. */
export function tinted(list: [geo: THREE.BufferGeometry, map: THREE.Texture, tint: string, keep?: (corner: number) => boolean][]): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], c = new THREE.Color(), cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true })!; for (const [g, map, tint, keep] of list) {
    const im = map.image as ImageBitmap, k = new THREE.Color(tint), { position: p, normal: n, uv } = g.attributes as Record<string, THREE.BufferAttribute>, I = g.index!; cv.width = im.width; cv.height = im.height; ctx.drawImage(im, 0, 0); const px = ctx.getImageData(0, 0, im.width, im.height).data;
    for (let f = 0; f < I.count; f += 3) { if (keep && !keep(I.getX(f))) continue; for (let q = 0; q < 3; q++) { const i = I.getX(f + q), at = (Math.min(im.height - 1, Math.max(0, uv!.getY(i) * im.height | 0)) * im.width + Math.min(im.width - 1, Math.max(0, uv!.getX(i) * im.width | 0))) * 4; P.push(p!.getX(i), p!.getY(i), p!.getZ(i)); N.push(n!.getX(i), n!.getY(i), n!.getZ(i)); c.setRGB(px[at]! / 255, px[at + 1]! / 255, px[at + 2]! / 255, THREE.SRGBColorSpace).multiply(k); C.push(c.r, c.g, c.b, 0); } } }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('tone', new THREE.Float32BufferAttribute(C, 4)); return out;
}

export interface Rig { root: THREE.Group; bones: Record<string, THREE.Bone>; mesh: THREE.SkinnedMesh; rest: Record<string, THREE.Vector3> }
/** A posable copy of a grown body. */
export function rig(geo: THREE.BufferGeometry, defs: BoneDef[], mat: THREE.Material): Rig {
  const bones: Record<string, THREE.Bone> = {}, rest: Record<string, THREE.Vector3> = {}, list = defs.map((d) => { const b = (bones[d.name] = new THREE.Bone()); b.name = d.name; return b; }); defs.forEach((d, i) => { const b = list[i]!, up = defs.find((q) => q.name === d.up); b.position.copy(vec(...d.at)); if (up) { b.position.sub(vec(...up.at)); bones[up.name]!.add(b); } rest[d.name] = b.position.clone(); });
  const mesh = new THREE.SkinnedMesh(geo, mat), root = new THREE.Group(); mesh.add(list[0]!); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); return { root, bones, mesh, rest };
}
