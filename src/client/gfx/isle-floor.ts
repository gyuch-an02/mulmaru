// What lies on the ground of the camellia isle: dry bamboo leaves under the grove, whole camellias that dropped in the
// valley, and the bare earth of the old path. Painted into the ground itself, so a wood of it costs two pictures.
import { CAMELLIA, camelliaFall, camelliaFloor, camelliaPlants } from '../../sim/camellia-isle.ts';
import type { Isle } from '../../sim/data.ts';
import type { Land } from '../../sim/land.ts';
import { rng, step } from '../../sim/rng.ts';
import { noise, T, THREE } from './shape.ts';

/** Metres across of the two pictures and of the map that says where they lie, and its points a side. */
const SPAN = { straw: 1.7, bloom: 1.5, map: 320 }, N = 256;
/** How much of the camellias' fall lies there now, 0 to 1. */
const fallen = T.uniform(0);
/** Sets what of it the season shows. */
export const floorSeason = (hour: number) => { fallen.value = camelliaFall(hour); };

/** Draws a picture that meets itself on every side. `f` is given each place to draw at, near an edge more than once. */
function tile(size: number, clear: string, n: number, far: number, seed: number, f: (g: CanvasRenderingContext2D, r: () => number, i: number) => () => void): THREE.DataTexture {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!, r = rng(seed);
  for (let i = 0; i < n; i++) { const x = r() * size, y = r() * size, draw = f(g, r, i); for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { if (x + dx < -far || x + dx > size + far || y + dy < -far || y + dy > size + far) continue; g.save(); g.translate(x + dx, y + dy); draw(); g.restore(); } }
  // Clear pixels take the colour of what lies there, so that from afar no dark rim is mixed in. They go to the card as
  // plain numbers: a canvas keeps colours multiplied by their alpha, and put back into it a clear brown comes out as pure yellow or red.
  const d = g.getImageData(0, 0, size, size).data, k = new THREE.Color(clear).convertLinearToSRGB(), rim = [k.r * 255, k.g * 255, k.b * 255, 0]; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! < 8) d.set(rim, i);
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), size, size); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
let sheets: { straw: THREE.DataTexture; bloom: THREE.DataTexture } | null = null;
function pictures() {
  if (sheets) return sheets;
  const px = 1024, straw = tile(px, '#96826a', 1150, 90, 61, (g, r, i) => {
    /* long, narrow and pointed, curled a little, the older ones greyer and lower down */
    const a = r() * 6.28, l = (0.09 + r() * 0.08) / SPAN.straw * px, w = (0.0065 + r() * 0.004) / SPAN.straw * px, bend = (r() - 0.5) * l * 0.16, up = i / 1150, v = 0.5 + up * 0.5 + (r() - 0.5) * 0.16, old = r(), R = (old < 0.25 ? 168 : 202) * v, G = (old < 0.25 ? 150 : 168) * v, B = (old < 0.25 ? 126 : 124) * v;
    return () => { g.rotate(a); const leaf = (dy: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(-l / 2, dy); g.quadraticCurveTo(-l * 0.1, bend - w * 1.5 + dy, l / 2, dy); g.quadraticCurveTo(-l * 0.1, bend + w * 1.5 + dy, -l / 2, dy); g.fill(); }; leaf(w * 0.5, 'rgba(40,28,16,.45)'); leaf(0, `rgb(${R | 0},${G | 0},${B | 0})`); g.strokeStyle = `rgba(${R * 1.18 | 0},${G * 1.18 | 0},${B * 1.15 | 0},.8)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(-l * 0.1, bend, l / 2, 0); g.stroke(); };
  });
  const bloom = tile(px, '#a01a22', 175, 60, 67, (g, r) => {
    /* a whole flower: five or six broad petals, and the yellow stamens in the middle; some lie on their face */
    const a = r() * 6.28, R = (0.03 + r() * 0.01) / SPAN.bloom * px, n = r() < 0.5 ? 5 : 6, flat = 0.72 + r() * 0.28, v = 0.78 + r() * 0.24, face = r() > 0.16, notch = [...Array(n)].map(() => 0.9 + r() * 0.16);
    return () => {
      g.rotate(a); g.scale(1, flat); g.fillStyle = 'rgba(25,12,8,.5)'; g.beginPath(); g.ellipse(R * 0.12, R * 0.2, R * 1.04, R * 1.02, 0, 0, 6.3); g.fill();
      for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 6.283); const f = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.05); f.addColorStop(0, `rgb(${120 * v | 0},${10 * v | 0},${18 * v | 0})`); f.addColorStop(0.6, `rgb(${194 * v | 0},${20 * v | 0},${30 * v | 0})`); f.addColorStop(1, `rgb(${222 * v | 0},${40 * v | 0},${44 * v | 0})`); g.fillStyle = f; g.strokeStyle = `rgba(${92 * v | 0},6,14,.75)`; g.lineWidth = R * 0.06; const L = R * notch[i]!; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.35, -L * 0.72, L * 0.98, -L * 0.6, L * 0.94, -L * 0.04); g.bezierCurveTo(L * 0.98, L * 0.6, L * 0.35, L * 0.72, 0, 0); g.fill(); g.stroke(); g.restore(); }
      if (face) { g.fillStyle = '#c98a1c'; g.beginPath(); g.arc(0, 0, R * 0.33, 0, 6.3); g.fill(); for (let i = 0; i < 16; i++) { const q = i * 2.4, d = R * 0.3 * Math.sqrt((i + 0.5) / 16); g.fillStyle = i % 3 ? '#f2c53a' : '#fbe38a'; g.beginPath(); g.arc(Math.cos(q) * d, Math.sin(q) * d, R * 0.062, 0, 6.3); g.fill(); } } else { g.fillStyle = '#6d7a3a'; g.beginPath(); g.arc(0, 0, R * 0.2, 0, 6.3); g.fill(); }
    };
  });
  return (sheets = { straw, bloom });
}
/** Metres from a camellia's stem within which its flowers drop, and the share of them that lies strewn between the trees. */
const CROWN = 3.6, STRAY = 0.24;
/** Where it lies on this isle: leaves, flowers, the worn path, and the brown litter of the valley's wood. Flowers lie thick around each stem. */
function map(o: Isle, land: Land): THREE.DataTexture {
  const d = new Uint8Array(N * N * 4), m = SPAN.map / N, heaps = new Float32Array(N * N), reach = Math.ceil(CROWN / m);
  for (const t of camelliaPlants(land.seed, o, (x, z) => land.at(x, z))) { if (t.kind !== CAMELLIA.kinds.valley) continue; const i = ((t.x - o.x) / SPAN.map + 0.5) * N - 0.5, j = ((t.z - o.z) / SPAN.map + 0.5) * N - 0.5; for (let b = Math.floor(j) - reach; b <= j + reach + 1; b++) for (let a = Math.floor(i) - reach; a <= i + reach + 1; a++) if (a >= 0 && b >= 0 && a < N && b < N) heaps[b * N + a] = Math.max(heaps[b * N + a]!, step(CROWN * t.s, CROWN * 0.35, Math.hypot(a - i, b - j) * m)); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const f = camelliaFloor(o, o.x + ((i + 0.5) / N - 0.5) * SPAN.map, o.z + ((j + 0.5) / N - 0.5) * SPAN.map); d.set([f.leaves * 255, f.flowers * Math.max(STRAY, heaps[j * N + i]!) * 255, f.worn * 255, f.flowers * 255], (j * N + i) * 4); }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Lays it over the colour `c` of the ground at `p`. `mid` is the ground's own slow noise, and `dry` is 0 on the beach and on bare rock. */
export function isleFloor(o: Isle, land: Land, c: any, p: any, mid: any, dry: any): any {
  const { straw, bloom } = pictures(), q = p.xz.sub(T.vec2(o.x, o.z)), uv = q.div(SPAN.map).add(0.5), here = T.texture(map(o, land), uv.clamp(0, 1)), turned = T.vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8)));
  const inside = T.step(q.abs().x.max(q.abs().y), SPAN.map / 2).mul(dry).toVar(), worn = here.b.mul(inside).toVar(), patch = noise(p.mul(0.9)).toVar();
  const earth = T.color('#6f5a41').mul(patch.mul(0.12).add(noise(p.mul(7)).mul(0.12)).add(1)); c = T.mix(c, earth, worn.mul(0.85).max(here.a.mul(inside).mul(here.g.mul(0.5).add(0.5)).mul(mid.mul(0.5).add(1)).clamp(0, 0.8)));
  // Two layers, the one turned against the other, so that no square is seen again. Fewer lie where feet went.
  const a = T.texture(straw, q.div(SPAN.straw)), b = T.texture(straw, turned.div(SPAN.straw * 0.83).add(0.37)), thick = here.r.mul(inside).mul(1.5).add(patch.mul(0.35)).add(mid.mul(0.25)).sub(0.25).sub(worn.mul(1.5)).toVar(), leaves = T.smoothstep(0, 0.45, thick).mul(T.step(0.004, here.r.mul(inside))), over = T.step(0.45, a.a);
  c = T.mix(c, earth.mul(0.8), leaves.mul(0.9)); c = T.mix(c, T.mix(b.rgb, a.rgb, over), leaves.mul(a.a.max(b.a)).mul(0.95));
  const f = T.texture(bloom, q.div(SPAN.bloom)), h = T.texture(bloom, turned.div(SPAN.bloom * 1.21).add(0.61)), lot = here.g.mul(inside).mul(fallen).mul(worn.mul(0.8).oneMinus()).toVar(), heap = patch.mul(0.9).add(mid.mul(0.5)), one = f.a.mul(T.smoothstep(0.35, 0.6, lot.add(heap.mul(0.5)))), two = h.a.mul(T.smoothstep(0.15, 0.4, lot.add(heap.mul(0.35)).sub(0.1)));
  const some = T.step(0.01, lot); c = T.mix(c, h.rgb, two.mul(some)); return T.mix(c, f.rgb, one.mul(some));
}
