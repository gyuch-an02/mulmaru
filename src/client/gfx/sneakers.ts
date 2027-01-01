// The shoes one comes ashore in: low sneakers with a thick rubber sole, a toe guard, a heel counter, a tongue and laces.
// They stand where the sculpted boots stand, as long and as wide. What is stitched on what is painted by the place on the shoe.
import { smooth, welded } from './hero.ts';
import { G, T, THREE } from './shape.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** From heel 0 to toe 1: half the width in widths of the shoe, the top of the sole, how the sole lifts at the toe and the crest of the upper, in metres. */
const round = (u: number) => (u < 0.17 ? (1 - (1 - u / 0.17) ** 2.3) ** (1 / 2.3) : u > 0.7 ? Math.max(0, 1 - ((u - 0.7) / 0.3) ** 2.35) ** (1 / 2.35) : 1);
const wide = (u: number) => (0.37 + 0.13 * ease(0.34, 0.72, u)) * round(u), sole = (u: number) => 0.034 - 0.008 * ease(0.2, 0.7, u) + lift(u), lift = (u: number) => 0.011 * clamp((u - 0.74) / 0.26) ** 2;
const CREST: [number, number][] = [[0, 0.082], [0.1, 0.118], [0.34, 0.12], [0.46, 0.1], [0.6, 0.083], [0.74, 0.069], [0.86, 0.06], [1, 0.05]];
const crest = (u: number) => { const i = Math.max(1, CREST.findIndex((q) => q[0] >= u)), [a, x] = CREST[i - 1]!, [b, y] = CREST[i]!, k = (u - a) / (b - a); return x + (y - x) * k; };
/** The laces cross over the tongue between these places. */
const LACED = { from: 0.5, to: 0.71, rows: 5, half: 0.2 };

/** A pair for these feet. `boots` is the sculpted pair as this body wears it; `bones` are the numbers of the left and right foot. */
export function sneakers(boots: THREE.BufferGeometry, bones: [left: number, right: number]): THREE.BufferGeometry {
  const B = boots.attributes.position!.array, P: number[] = [], A: number[] = [], J: number[] = [], I: number[] = [];
  for (const s of [-1, 1]) {
    const b = [9, -9, 9, -9]; for (let i = 0; i < B.length; i += 3) if (B[i]! * s > 0.01 && B[i + 1]! < 0.11) { b[0] = Math.min(b[0]!, B[i]! * s); b[1] = Math.max(b[1]!, B[i]! * s); b[2] = Math.min(b[2]!, B[i + 2]!); b[3] = Math.max(b[3]!, B[i + 2]!); }
    const [x0, x1, z0, z1] = b as [number, number, number, number], W = (x1 - x0) * 0.96, mid = (u: number) => (x0 + x1) / 2 - W * 0.07 * ease(0.55, 1, u) + W * 0.03 * ease(0.3, 0, u), bone = bones[s < 0 ? 1 : 0];
    /** `kind`: 0 upper, 1 sole, 2 lace. `v` is the way over the shoe from the inner edge 0 to the outer 1, or the height on the sole. */
    const put = (x: number, y: number, z: number, u: number, v: number, kind: number) => { P.push(x * s, y, z); A.push(u, v, kind); J.push(bone, 0, 0, 0); return P.length / 3 - 1; };
    const quad = (a: number, c: number, d: number, e: number) => (s > 0 ? I.push(a, c, d, a, d, e) : I.push(a, d, c, a, e, d)), z = (u: number) => z0 + (z1 - z0) * u;
    const over = (u: number, v: number, out = 0): [number, number, number] => { const a = v * Math.PI, w = wide(u) * W * 0.94 + out, low = sole(u) - 0.004, c = Math.cos(a), h = (crest(u) - low) * round(u) ** (u > 0.5 ? 0.58 : 0.3) + out, n = Math.sin(a), lace = ease(LACED.from - 0.03, LACED.from, u) * ease(LACED.to + 0.03, LACED.to, u) * ease(LACED.half - 0.06, LACED.half - 0.085, Math.abs(v - 0.5)); return [mid(u) - Math.sign(c) * Math.abs(c) ** 0.8 * w, low + Math.abs(n) ** 0.72 * (h - (out ? 0 : 0.0035 * lace)), z(u)]; };
    const U = 56, V = 36, along = (i: number, n: number) => { const t = i / n; return 0.55 * t + 0.45 * (1 - Math.cos(Math.PI * t)) / 2; };
    const up = P.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = along(i, U), v = j / V; put(...over(u, v), u, v, 0); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = up + i * (V + 1) + j; quad(a, a + V + 1, a + V + 2, a + 1); }
    // The sole goes round the outline: under the foot, out to the edge, up the side, and in under the upper.
    const ring: [out: number, v: number][] = [[-0.03, 0], [-0.004, 0], [0.001, 0.08], [0.003, 0.4], [0.0025, 0.62], [0.001, 0.66], [0.0025, 0.7], [0.002, 0.93], [-0.001, 1], [-0.009, 1]], N = 88, so = P.length / 3;
    for (let i = 0; i < N; i++) { const t = (i / N) * 2, side = t < 1 ? 1 : -1, u = along(t < 1 ? t : 2 - t, 1), e = 1e-3, dz = (z1 - z0) * e * 2, lo = clamp(u - e), hi = clamp(u + e), dw = (wide(hi) - wide(lo)) * W, l = Math.hypot(dw, dz) || 1, nx = u < 0.003 || u > 0.997 ? 0 : dz / l, nz = u < 0.003 ? -1 : u > 0.997 ? 1 : -dw / l; for (const [out, v] of ring) put(mid(u) + side * (wide(u) * W + out * nx), lift(u) + v * (sole(u) - lift(u)), z(u) + out * nz, u, v, 1); }
    const R = ring.length; for (let i = 0; i < N; i++) for (let j = 0; j < R - 1; j++) { const a = so + i * R + j, c = so + ((i + 1) % N) * R + j; quad(a, a + 1, c + 1, c); }
    for (let i = 1; i < N / 2; i++) { const a = so + i * R, c = so + (i + 1) * R, d = so + (N - i) * R, e = so + ((N - i - 1 + N) % N) * R; quad(a, c, e, d); }
    // Laces, flat cords laid across and over one another.
    const cord = (at: (t: number) => [number, number, number], n = 10) => { const from = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), q = at(Math.min(1, t + 0.02)), o = at(Math.max(0, t - 0.02)), dx = q[0] - o[0], dz = q[2] - o[2], l = Math.hypot(dx, dz) || 1; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, w = Math.cos(a) * 0.0036; put(p[0] - (dz / l) * w, p[1] + Math.sin(a) * 0.0017, p[2] + (dx / l) * w, t, k / 6, 2); } } for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const a = from + i * 6 + k, c = from + i * 6 + ((k + 1) % 6); quad(a, a + 6, c + 6, c); } };
    for (let r = 0; r < LACED.rows; r++) { const step = (LACED.to - LACED.from) / (LACED.rows - 1), u = LACED.to - r * step, h = LACED.half * 0.82; if (r === 0) cord((t) => over(u, 0.5 - h + 2 * h * t, 0.0008)); else for (const q of [1, -1]) cord((t) => over(u + step * (1 - t), 0.5 + q * (h - 2 * h * t), 0.0008 + (q > 0 ? 0.0022 : 0) * Math.sin(Math.PI * t))); }
  }
  const g = new THREE.BufferGeometry(), n = P.length / 3, at = new Float32Array(P), w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(I); const weld = welded(g), S = smooth(at, I, weld), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) N[i * 3 + c] = S[weld[i]! * 3 + c]!;
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('shoe', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); g.userData.own = true; return g;
}

const made = new Map<string, THREE.Material>();
/** What they are painted with: cloth in the chosen colour under suede of a darker one, pale rubber, white laces. `wear` from 0 to 3 muddies them. */
export function sneakerMat(colour: string, wear: number): THREE.Material {
  const key = `${colour}|${wear}`, had = made.get(key); if (had) return had; const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, side: THREE.DoubleSide });
  const q = T.attribute('shoe', 'vec3'), u = q.x, side = q.y.sub(0.5).abs(), kind = q.z, p = T.positionGeometry, rgb = (c: string | THREE.Color) => T.uniform(new THREE.Color(c)), base = new THREE.Color(colour), suede = base.clone().lerp(new THREE.Color('#4b5058'), 0.5), on = (a: any, b: any, x: any) => T.smoothstep(a, b, x);
  const weave = T.sin(p.z.mul(1900)).mul(T.sin(p.x.add(p.y).mul(1900))).mul(0.06).add(0.94), low = side.sub(0.5).negate(); /* 0 at the sole, 0.5 on the crest */
  /* how far inside each sewn piece a place lies: the guard round the toe, the counter of the heel, the stay of the laces, a band along the side */
  const toe = u.sub(0.8).add(low.sub(0.5).mul(low.sub(0.5)).mul(0.5)).sub(low.mul(0.08)), rand = T.float(0.105).sub(low).mul(0.5).add(on(0.55, 0.8, u).mul(0.02)).sub(on(0.3, 0.55, u).oneMinus().mul(0.06)), heel = T.float(0.2).sub(u).add(low.mul(0.1)), stay = T.min(T.float(0.072).sub(side.sub(0.18).abs()).mul(0.5), T.min(u.sub(LACED.from - 0.1), T.float(LACED.to + 0.035).sub(u)));
  const piece = T.max(T.max(toe, rand), T.max(heel, stay)), sewn = on(-0.001, 0.001, piece), edge = on(0.001, 0.005, piece.abs()).oneMinus(), stitch = on(0.0014, 0.0028, piece.sub(0.0095).abs()).oneMinus().mul(on(-0.2, 0.2, T.sin(u.mul(260).add(q.y.mul(190)))));
  const tongue = on(0.115, 0.125, side).oneMinus().mul(on(LACED.from - 0.05, LACED.from - 0.04, u)).mul(on(LACED.to + 0.005, LACED.to + 0.012, u).oneMinus());
  let upper: any = T.mix(rgb(colour).mul(weave).mul(0.92), rgb(suede), sewn); upper = T.mix(upper, rgb(base.clone().multiplyScalar(0.72)).mul(weave), tongue); upper = upper.mul(edge.mul(0.42).oneMinus()); upper = T.mix(upper, rgb('#d8d3c4'), stitch.mul(sewn).mul(0.55));
  const v = q.y, ribs = on(0.35, 0.6, T.sin(u.mul(210)).abs()), rubber = T.mix(rgb('#4a4138').mul(ribs.mul(0.35).add(0.65)), rgb('#d9d3c3'), on(0.2, 0.23, v)).mul(on(0.015, 0.045, v.sub(0.66).abs()).mul(0.45).add(0.55)), lace = rgb('#e6e1d4').mul(T.sin(u.mul(60)).mul(0.07).add(0.93));
  let c: any = T.mix(T.mix(upper, rubber, on(0.4, 0.6, kind)), lace, on(1.4, 1.6, kind)); if (wear) c = T.mix(c, c.mul(T.vec3(0.62, 0.47, 0.3)), on(0.11, 0, p.y).mul(0.4).add(0.35).mul(wear / 3)); else c = c.mul(T.vec3(0.95, 0.93, 0.9));
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); made.set(key, m); return m;
}
