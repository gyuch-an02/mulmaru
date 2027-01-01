// The mouths of the beasts that bite: the skin is cut along the lips, the lower part hung on a jaw, and lips, gums, palate, tongue and teeth are set inside.
import type { BoneDef } from './flesh.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Where a mouth runs, in metres of the body it was measured on: height of the lips at the tip of the muzzle and at the corner, the hinge of the jaw, and its teeth. */
interface Mouth { /** height of the head's joint there, for bodies of another size */ of: number; tip: [y: number, z: number]; corner: [y: number, z: number]; hinge: [y: number, z: number]; /** how long the upper canine is and how thick */ fang: [long: number, r: number]; /** half the width of the row of front teeth */ row: number; /** how far the lips hang between the tip and the corner, and how much deeper the lower jaw is than it was sculpted */ sag: number; deep: number }
const WOLF: Mouth = { of: 0.874, tip: [0.776, 0.79], corner: [0.782, 0.652], hinge: [0.8, 0.56], fang: [0.031, 0.0056], row: 0.012, sag: 0.019, deep: 1.1 }, BEAR: Mouth = { of: 1.078, tip: [0.93, 1.194], corner: [0.915, 0.97], hinge: [0.935, 0.86], fang: [0.034, 0.0082], row: 0.019, sag: 0.013, deep: 1.3 };
export const MOUTHS: Record<string, Mouth> = { wolf: WOLF, white_wolf: WOLF, bear: BEAR, old_bear: BEAR, tiger: { of: 1.016, tip: [0.888, 1.126], corner: [0.878, 0.95], hinge: [0.905, 0.85], fang: [0.052, 0.0092], row: 0.021, sag: 0.012, deep: 1.12 } };

const step = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
type Geo = THREE.BufferGeometry;
/** Pulls `n` corners of `g` from the head to the jaw by `share`. */
const weigh = (I: number[], W: number[], i: number, head: number, jaw: number, k: number) => {
  if (!k) return; let b = -1, free = 0; for (let j = 0; j < 4; j++) { if (I[i * 4 + j] === head && W[i * 4 + j]! > 0) b = j; if (W[i * 4 + j]! < W[i * 4 + free]!) free = j; }
  if (b < 0) return; if (k > 0.999) { I[i * 4 + b] = jaw; return; } if (free === b) return; const w = W[i * 4 + b]!; W[i * 4 + b] = w * (1 - k); I[i * 4 + free] = jaw; W[i * 4 + free] = w * k;
};
const list = (g: Geo, n: string): number[] => { const a = g.attributes[n]!, o: number[] = []; for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) o.push(a.getComponent(i, j)); return o; };

/** Cuts the mouth of a body and gives back its inside, on the same bones. The new joint is called `jaw`. */
export function openMouth(kind: string, skin: Geo, fur: Geo | null, defs: BoneDef[]): Geo {
  const m = MOUTHS[kind]!, head = defs.findIndex((d) => d.name === 'head'), S = defs[head]!.at[1] / m.of, [ty, tz] = m.tip.map((v) => v * S) as [number, number], [cy, cz] = m.corner.map((v) => v * S) as [number, number], [hy, hz] = m.hinge.map((v) => v * S) as [number, number], jaw = defs.length; defs.push({ name: 'jaw', at: [0, hy, hz], up: 'head' });
  const line = (z: number) => cy + (ty - cy) * (z - cz) / (tz - cz) - m.sag * S * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - cz) / (tz - cz))) ** 0.85), under = (y: number, z: number) => line(z) - y;
  /* Before the corner a point is above the lips or below them; behind it the cheek stretches, the more the nearer. */
  /* Towards the corner the lips part less and less, as a round web of skin. */ const part = (z: number) => Math.sqrt(1 - (1 - Math.min(1, Math.max(0, (z - cz) / (0.05 * S)))) ** 2);
  const share = (y: number, z: number) => { const soft = Math.max(0, cz - z) * 0.9 + 0.022 * S; if (z >= cz) return lerp(step(under(y, z), -soft, soft), under(y, z) > 0 ? 1 : 0, part(z)); return step(under(y, z), -soft, soft) * step(z, hz - 0.02 * S, cz); };

  const U = list(skin, 'uv'), N = list(skin, 'normal'), I = list(skin, 'skinIndex'), W = list(skin, 'skinWeight'), ix = skin.index!, out: number[] = [], n0 = skin.attributes.position!.count, lip: number[] = [], /** how far forward of the corner, 0 to 1: a wolf's fur hides the black of its lips there */ front: number[] = [];
  /* The sculpted muzzle was made shut, with hardly a jaw beneath the lips: it gets its depth. */ for (const g of fur ? [skin, fur] : [skin]) { const p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), d = under(p.getY(i), z); if (d > 0 && z > hz) p.setY(i, p.getY(i) - Math.min(d, 0.05 * S) * (m.deep - 1) * step(z, hz, cz + 0.02 * S)); } }
  const P = list(skin, 'position');
  /* Whiskers are bodies of their own and are never cut. */ const up = Array.from({ length: n0 }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, met = new Map<string, number>(), size = new Map<number, number>(); for (let i = 0; i < n0; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j]! * 2e4)).join(), q = met.get(k); if (q === undefined) met.set(k, i); else up[find(i)] = find(q); } for (let t = 0; t < ix.count; t += 3) { const a = find(ix.getX(t)); up[find(ix.getX(t + 1))] = a; up[find(ix.getX(t + 2))] = find(a); }
  for (let i = 0; i < n0; i++) size.set(find(i), (size.get(find(i)) ?? 0) + 1); const body = [...size].sort((a, b) => b[1] - a[1])[0]![0];
  /* A whisker goes whole with its root, the end nearest the middle. */ const root = new Map<number, number>(); for (let i = 0; i < n0; i++) { const c = find(i), q = root.get(c); if (c !== body && (q === undefined || Math.abs(P[i * 3]!) < Math.abs(P[q * 3]!))) root.set(c, i); }
  for (let i = 0; i < n0; i++) { const q = root.get(find(i)) ?? i, y = P[q * 3 + 1]!, z = P[q * 3 + 2]!; weigh(I, W, i, head, jaw, share(y, z)); front.push(step(z, cz, cz + 0.07 * S)); lip.push(q === i && z > cz - 0.01 * S && z > hz ? Math.abs(under(y, z)) + Math.max(0, cz - z) : 9); }
  /** where an edge meets the line of the lips, from a to b, or null */
  const cross = (a: number, b: number) => { if (find(a) !== body) return null; const fa = under(P[a * 3 + 1]!, P[a * 3 + 2]!), fb = under(P[b * 3 + 1]!, P[b * 3 + 2]!); if (fa > 0 === fb > 0) return null; const k = fa / (fa - fb), z = lerp(P[a * 3 + 2]!, P[b * 3 + 2]!, k); return z > cz ? k : null; };
  const spot = (a: number, b: number, k: number) => [0, 1, 2].map((j) => lerp(P[a * 3 + j]!, P[b * 3 + j]!, k)) as V3, name = (p: V3) => p.map((v) => Math.round(v * 2e4)).join(), tips = new Set<string>(), rim = new Map<string, V3>(), made = new Map<string, number>();
  const tri = (t: number) => [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)] as const, cuts = (t: number) => { const v = tri(t); return [0, 1, 2].filter((e) => cross(v[e]!, v[(e + 1) % 3]!) !== null); };
  for (let t = 0; t < ix.count; t += 3) { const c = cuts(t); if (c.length === 1) { const v = tri(t), a = v[c[0]!]!, b = v[(c[0]! + 1) % 3]!; tips.add(name(spot(a, b, cross(a, b)!))); } }
  /** The corner on the lips between a and b, `low` for the one that goes with the jaw. */
  const corner = (a: number, b: number, low: boolean) => {
    if (a > b) [a, b] = [b, a]; const k = cross(a, b)!, p = spot(a, b, k), at = name(p), tip = tips.has(at), key = `${a},${b},${tip ? '' : low}`, had = made.get(key); if (had !== undefined) return had; const i = P.length / 3; made.set(key, i); rim.set(at, p);
    P.push(...p); for (const j of [0, 1]) U.push(lerp(U[a * 2 + j]!, U[b * 2 + j]!, k)); const n = new THREE.Vector3(...[0, 1, 2].map((j) => lerp(N[a * 3 + j]!, N[b * 3 + j]!, k)) as V3).normalize(); N.push(n.x, n.y, n.z); I.push(head, jaw, 0, 0); const w = tip ? 0.5 : lerp(0.5, +low, part(p[2])); W.push(1 - w, w, 0, 0); lip.push(0); front.push(step(p[2], cz, cz + 0.07 * S)); return i;
  };
  for (let t = 0; t < ix.count; t += 3) {
    const v = tri(t), c = cuts(t); if (!c.length) { out.push(...v); continue; }
    if (c.length === 1) { const e = c[0]!, a = v[e]!, b = v[(e + 1) % 3]!, o = v[(e + 2) % 3]!, q = corner(a, b, false); out.push(a, q, o, q, b, o); continue; }
    const s = [0, 1, 2].find((i) => c.includes(i) && c.includes((i + 2) % 3))!, a = v[s]!, b = v[(s + 1) % 3]!, d = v[(s + 2) % 3]!, low = under(P[a * 3 + 1]!, P[a * 3 + 2]!) > 0; out.push(a, corner(a, b, low), corner(a, d, low)); const p = corner(a, b, !low), q = corner(a, d, !low); out.push(p, b, d, p, d, q);
  }
  const put = (n: string, a: number[], size: number, kindOf: any = Float32Array) => skin.setAttribute(n, new THREE.BufferAttribute(new kindOf(a), size)); put('position', P, 3); put('uv', U, 2); put('normal', N, 3); put('skinIndex', I, 4, Uint16Array); put('skinWeight', W, 4); put('lip', lip, 1); put('front', front, 1); skin.setIndex(out);

  if (fur) { // A tuft goes whole with the side it grows on.
    const p = fur.attributes.position!, fi = list(fur, 'skinIndex'), fw = list(fur, 'skinWeight'), up = Array.from({ length: p.count }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, q = fur.index; for (let t = 0; t < (q?.count ?? p.count); t += 3) { const [a, b, c] = [0, 1, 2].map((j) => find(q ? q.getX(t + j) : t + j)) as V3; up[a] = up[b] = c; }
    const sum = new Map<number, [number, number]>(); for (let i = 0; i < p.count; i++) { const r = find(i), s = sum.get(r) ?? [0, 0]; s[0] += share(p.getY(i), p.getZ(i)); s[1]++; sum.set(r, s); } for (let i = 0; i < p.count; i++) { const s = sum.get(find(i))!, k = s[0] / s[1]; if (p.getZ(i) > hz - 0.05) weigh(fi, fw, i, head, jaw, p.getZ(i) > cz ? Math.round(k) : k); }
    fur.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(fi), 4)); fur.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(fw), 4));
  }
  return inside([...rim.values()], m, S, { line, cz, hz, head, jaw, share, part });
}

const LIP = '#17100f', GUM = '#532a2b', ROOF = '#75504a', DEEP = '#120405', TONGUE = '#9c6a6c', TOOTH = ['#8d7347', '#d0bf97', '#e2d8ba'] as const;
const hue = (h: string) => new THREE.Color(h);
/** Lips that roll in, gums, a ribbed roof, a floor, a tongue and the teeth. */
function inside(rim: V3[], m: Mouth, S: number, o: { line: (z: number) => number; cz: number; hz: number; head: number; jaw: number; share: (y: number, z: number) => number; part: (z: number) => number }): Geo {
  const { line, cz, hz, head, jaw } = o, P: number[] = [], C: number[] = [], I: number[] = [], W: number[] = [], out: number[] = [];
  const dot = (x: number, y: number, z: number, c: THREE.Color, k: number) => { P.push(x, y, z); C.push(c.r, c.g, c.b); I.push(head, jaw, 0, 0); W.push(1 - k, k, 0, 0); return P.length / 3 - 1; };
  const grid = (rows: number[][], flip: boolean) => { for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[0]!.length - 1; j++) { const a = rows[i]![j]!, b = rows[i]![j + 1]!, c = rows[i + 1]![j]!, d = rows[i + 1]![j + 1]!; if (flip) out.push(a, c, b, b, c, d); else out.push(a, b, c, b, d, c); } };
  /* The lips from one corner round the tip to the other: half a width for each turn about a point between the corners, the same on both sides. */
  const Z0 = cz - 0.002 * S, turn = (p: V3) => Math.atan2(Math.abs(p[0]), p[2] - Z0), pts = rim.map((p) => [turn(p), Math.hypot(p[0], p[2] - Z0)] as const).sort((a, b) => a[0] - b[0]);
  const far = (a: number) => { let s = 0, w = 0; for (const [t, r] of pts) { const k = Math.exp(-(((t - a) / 0.05) ** 2)); s += k * r; w += k; } if (w > 1e-3) return s / w; return pts.reduce((x, y) => (Math.abs(y[0] - a) < Math.abs(x[0] - a) ? y : x))[1]; };
  const ANG = 30, edge: V3[] = [], wide = pts[pts.length - 1]![0]; for (let i = 0; i <= ANG; i++) { const q = i / ANG * 2 - 1, a = Math.sign(q) * Math.min(wide, Math.abs(q) ** 0.6 * wide), r = far(Math.abs(a)); edge.push([Math.sin(a) * r, 0, Z0 + Math.cos(a) * r]); }
  const cx = Math.abs(edge[0]![0]), back = 7, throat = hz + 0.01 * S; for (let i = 1; i <= back; i++) { const k = i / back, z = lerp(cz, throat, k), x = cx * lerp(1, 0.35, k * k) * 0.9; edge.unshift([-x, 0, z]); edge.push([x, 0, z]); }
  const D = [0, 0.05, 0.12, 0.2, 0.27, 0.36, 0.5, 0.68, 0.85, 1], front = Math.max(...edge.map((e) => e[2]));
  for (const low of [false, true]) {
    const s = low ? -1 : 1, rows = edge.map(([x, , z]) => { const mid = Math.min(z, front - 0.03 * S), y0 = line(z), in_ = step(z, throat, cz), k0 = z > cz ? lerp(0.5, +low, o.part(z)) : o.share(y0, z);
      return D.map((v) => { const X = x * (1 - v), Z = lerp(z, mid, v), arch = (low ? step(v, 0.27, 1) : 1 - (1 - Math.min(1, Math.max(0, (v - 0.27) / 0.6))) ** 2) * (low ? m.row * 1.05 : 0.022) * S * in_, roll = (v < 0.2 ? -Math.sin(v / 0.2 * Math.PI) * 0.0062 : Math.sin(Math.min(1, (v - 0.2) / 0.16) * Math.PI) * -0.002) * S * in_, dark = 1 - step(z, throat, cz + 0.04 * S);
        const web = 0.25 * (1 - step(z, cz, cz + 0.06 * S)), c = hue(LIP).lerp(hue(GUM), step(v, 0.17 + web, 0.3 + web)).lerp(hue(ROOF), step(v, 0.34 + web, 0.65)); if (!low) c.multiplyScalar(1 - 0.22 * step(v, 0.3, 0.5) * (0.5 + 0.5 * Math.sin(Z / S * 520))); c.lerp(hue(DEEP), dark * step(v, -0.2, 0.4)); return dot(X, y0 + s * (arch + roll), Z, c, lerp(k0, +low, step(v, 0, 0.35))); }); });
    grid(rows, low);
  }
  /* The tongue: slack between the teeth, hollow along its middle, its rim turned up and its tip hanging a little. */
  /* half the width between the lips at z */ const half = (z: number) => { let x = 0; for (let i = 1; i < edge.length; i++) { const a = edge[i - 1]!, b = edge[i]!; if (a[2] > z !== b[2] > z) x = Math.max(x, Math.abs(lerp(a[0], b[0], (z - a[2]) / (b[2] - a[2])))); } return x; }, zt = front - 0.034 * S, zb = hz + 0.03 * S, L: number[][] = [], grain = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return q - Math.floor(q); };
  for (let i = 0; i <= 30; i++) { const k = i / 30, z = lerp(zb, zt, k), w = Math.min(half(z) || cx, cx) * lerp(0.45, 0.56, step(k, 0.2, 0.6)) * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (k - 0.72) / 0.28) ** 2.2));
    L.push(Array.from({ length: 17 }, (_, j) => { const u = j / 8 - 1, a = Math.abs(u), c = hue(TONGUE).multiplyScalar(lerp(0.1, 1, step(k, 0.1, 0.7)) * (0.93 + 0.12 * grain(i, j)) * (1 - 0.16 * Math.max(0, 1 - a * 7)) * (1 - 0.35 * step(a, 0.8, 1))); return dot(u * w, line(z) + (-0.5 * m.row + 0.1 * m.row * step(a, 0, 0.5) - 0.4 * m.row * Math.max(0, (a - 0.6) / 0.4) ** 2 + 0.55 * m.row * Math.sin(k * Math.PI * 0.85) - 0.3 * m.row * step(k, 0.75, 1)) * S, z, c, 1); })); }
  grid(L, true);
  /** A tooth from its root to its point, bent back by `bend`, wider along the row by `flat`. */
  const tooth = (x: number, z: number, low: boolean, long: number, r: number, bend: number, flat = 1, sunk = 0.25) => {
    const s = low ? 1 : -1, n = 6, y0 = line(z) - s * long * sunk, rows: number[][] = []; for (let i = 0; i <= n; i++) { const k = i / n, q = r * (1 - k ** 1.7 * 0.93) * (1 + 0.15 * Math.sin(k * 3)), c = hue(TOOTH[0]).lerp(hue(TOOTH[1]), step(k, 0.2, 0.5)).lerp(hue(TOOTH[2]), step(k, 0.6, 1)); if (k < sunk + 0.08) c.lerp(hue(GUM), 0.75); rows.push(Array.from({ length: 9 }, (_, j) => { const a = j / 8 * Math.PI * 2; return dot(x + Math.cos(a) * q, y0 + s * k * long * (1 + sunk), z - bend * k * k * long + Math.sin(a) * q * flat, c, +low); })); } grid(rows, low);
  };
  /** A cheek tooth: a wedge along the row, its crest rising to one point a little before the middle. */
  const blade = (x: number, z: number, low: boolean, high: number, len: number) => { const s = low ? 1 : -1, y0 = line(z) - s * 0.004 * S, rows: number[][] = [], ends = lerp(0.45, 1, step(z, cz, front - 0.03 * S));
    for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, a = Math.abs(u - 0.12) / (u > 0.12 ? 0.88 : 1.12), h = high * Math.max(0.42 * (1 - a ** 5), 1 - 1.25 * a ** 0.9) + 0.003 * S, t = len * 0.27 * Math.sqrt(Math.max(0.01, 1 - u ** 4));
      rows.push([[-1, 0], [-0.95, 0.35], [-0.55, 0.75], [-0.14, 1], [0.14, 1], [0.55, 0.75], [0.95, 0.35], [1, 0]].map(([w, v]) => dot(x + w! * t, y0 + s * h * v!, z + u * len * 0.5, hue(GUM).lerp(hue(TOOTH[0]), step(v!, 0, 0.35)).lerp(hue(TOOTH[1]), step(v!, 0.25, 0.8)).multiplyScalar(ends * (1 - 0.35 * step(Math.abs(u), 0.75, 1))), +low))); }
    grid(rows, low); };
  const inset = 0.74, [fl, fr] = m.fang.map((v) => v * S) as [number, number], at = (z: number) => half(z) * inset, zf = front - m.row * 1.5 * S;
  for (const s of [1, -1]) {
    tooth(s * Math.max(m.row * 1.25 * S, at(zf) * 0.86), zf - fr * 0.6, false, fl, fr, 0.34, 1.3); tooth(s * Math.max(m.row * 1.1 * S, at(zf) * 0.7), zf + fr * 1.1, true, fl * 0.84, fr * 0.95, 0.34, 1.25, 0.08);
    for (let i = 0; i < 3; i++) { const x = m.row * S * (i * 0.33 + 0.16), z = front - (0.006 + i * i * 0.0016) * S; tooth(s * x, z, false, (0.0085 + i * 0.0018) * S, m.row * 0.155 * S, 0.1, 0.8, 0.4); tooth(s * x * 0.85, z - 0.009 * S, true, 0.0085 * S, m.row * 0.13 * S, 0.05, 0.8, 0.4); }
    /* Cheek teeth stand edge to edge, blades with one broad point; the lip above covers most of them. */
    const z0 = zf - fr * 2.6, z1 = cz + 0.02 * S, size = [0.6, 0.8, 1, 1.35, 0.9], all = size.reduce((a, b) => a + b); let run = 0; for (const q of size) { const len = (z0 - z1) * q / all, z = z0 - (run + q / 2) / all * (z0 - z1); run += q; blade(s * at(z), z, false, (fl * 0.16 + len * 0.3) * q ** 0.4, len * 1.06); blade(s * at(z) * 0.88, z + len * 0.3, true, (fl * 0.16 + len * 0.3) * q ** 0.4, len * 1.06); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(out); g.computeVertexNormals(); return g;
}
/** Wet flesh and teeth in the colours of the body they were made for. */
export const wet = (): THREE.Material => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, vertexColors: true, side: THREE.DoubleSide }), c = T.attribute('color', 'vec3'); m.emissiveNode = c.mul(T.mix(T.float(0.1), T.float(0.02), G.night)); return m; };
