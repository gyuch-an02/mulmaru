// The ground of the village isle: grey mud with pools on it, the pale way of shells across, the red stain under the
// glasswort, and in the village its trodden lanes and the flagstones about the well. Painted into the ground itself.
import type { Land } from '../../sim/land.ts';
import { hash, step } from '../../sim/rng.ts';
import { inVillage, offRoad, reddens, VILLAGE, yardAt } from '../../sim/village.ts';
import { cells, fractal, G, noise, T, THREE } from './shape.ts';

/** Points a side of the two maps, metres the near one covers, and metres round the flat that the far one takes in. */
const MAP = { far: 512, near: 256, yard: 128, rim: 60 };
const texture = (d: Uint8Array, n: number) => { const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

/** Flagstones in a square that meets itself on every side: how far each spot is from the nearest joint, and how light its stone is. */
function flags(): THREE.DataTexture {
  const n = 256, G = 7, d = new Uint8Array(n * n * 4), at = (i: number, j: number) => { const h = hash(77, (i + G) % G, (j + G) % G); return [i + 0.5 + ((h & 1023) / 1023 - 0.5) * 0.72, j + 0.5 + (((h >>> 10) & 1023) / 1023 - 0.5) * 0.72, ((h >>> 20) & 255) / 255] as const; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n * G, y = j / n * G, cx = Math.floor(x), cy = Math.floor(y), near: [number, number, number, number][] = []; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const [u, v, k] = at(cx + a, cy + b); near.push([Math.hypot(u - x, v - y), u, v, k]); } near.sort((a, b) => a[0] - b[0]); const [, u, v, k] = near[0]!; /* metres to the line halfway to each neighbour */ let e = 9; for (const q of near.slice(1, 7)) { const l = Math.hypot(q[1] - u, q[2] - v); e = Math.min(e, ((q[1] - u) * ((u + q[1]) / 2 - x) + (q[2] - v) * ((v + q[2]) / 2 - y)) / l); } d.set([Math.min(255, e * 600), k * 255, 0, 255], (j * n + i) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Where mud, shells and glasswort lie, and where feet went. */
function maps(land: Land) {
  const v = land.village!, o = v.isle, xs = [o.x - o.r, o.x + o.r, ...v.road.map((p) => p[0])], zs = [o.z - o.r, o.z + o.r, ...v.road.map((p) => p[1])], x0 = (Math.min(...xs) + Math.max(...xs)) / 2, z0 = (Math.min(...zs) + Math.max(...zs)) / 2, span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) + (VILLAGE.flat.out + MAP.rim) * 2, N = MAP.far, far = new Uint8Array(N * N * 4), W = VILLAGE.road.wide;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + ((i + 0.5) / N - 0.5) * span, z = z0 + ((j + 0.5) / N - 0.5) * span, y = land.at(x, z); if (y < -4 || y > 2.2) continue; const q = offRoad(v, x, z), r = Math.hypot(x - o.x, z - o.z), near = Math.max(step(o.r + VILLAGE.flat.out + 50, o.r + VILLAGE.flat.out, r), step(90, 50, q)); if (!near) continue; far.set([near * step(1.15, 0.45, y) * 255, step(W + 1.6, W - 1.4, q) * 255, reddens(land, v, x, z) * 255, 255], (j * N + i) * 4); }
  const n = MAP.near, near = new Uint8Array(n * n * 4), c = Math.cos(v.ry), s = Math.sin(v.ry), mx = v.x - 40 * s, mz = v.z - 40 * c; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = mx + ((i + 0.5) / n - 0.5) * MAP.yard, z = mz + ((j + 0.5) / n - 0.5) * MAP.yard, p = inVillage(v, x, z); if (Math.abs(p.x) > 55 || p.z > 4) continue; const f = yardAt(v, x, z); near.set([f.worn * 255, f.paved * 255, 0, 255], (j * n + i) * 4); }
  return { far: texture(far, N), near: texture(near, n), x0, z0, span, mx, mz, flags: flags() };
}

/** Lays it over the colour `c` of the ground at `p`, which rises by `up`. Gives the colour, and how much water stands on it, 0 to 1. */
export function villageFloor(land: Land, c: any, p: any, up: any, mid: any, white: any): { c: any; pool: any } {
  const M = maps(land), uv = p.xz.sub(T.vec2(M.x0, M.z0)).div(M.span).add(0.5), inside = (u: any) => T.step(u.sub(0.5).abs().x.max(u.sub(0.5).abs().y), 0.498), here = T.texture(M.far, uv.clamp(0, 1)).mul(inside(uv)).toVar(), yv = p.xz.sub(T.vec2(M.mx, M.mz)).div(MAP.yard).add(0.5), yard = T.texture(M.near, yv.clamp(0, 1)).mul(inside(yv)).mul(white.oneMinus()).toVar();
  const fine = noise(p.mul(T.vec3(5.5, 1, 5.5))).toVar(), slow = noise(p.mul(T.vec3(0.16, 0, 0.16))).toVar(), mud = here.r.toVar(), edge = mid.mul(0.46).add(fine.mul(0.16)), road = T.smoothstep(0.42, 0.62, here.g.add(edge)).mul(T.step(0.02, here.g)).toVar(), flat = T.smoothstep(0.965, 0.992, up).toVar();
  // Mud: grey, darker and furrowed on the banks of a gully, and wet wherever it lies level.
  const rill = T.smoothstep(0.075, 0.03, noise(p.mul(T.vec3(0.075, 0, 0.075)).add(mid.mul(0.05)).add(30)).abs().add(fine.mul(0.02))), pool = T.smoothstep(0.16, 0.25, slow.add(fine.mul(0.08)).add(mid.mul(0.4))).max(rill.mul(0.9)).mul(flat).mul(mud).mul(road.oneMinus()).mul(here.b.mul(1.6).oneMinus().clamp(0, 1)).toVar(), bank = T.smoothstep(0.985, 0.9, up), clay = T.mix(T.color('#6b645a'), T.color('#3e3932'), bank).mul(fine.mul(0.16).add(slow.mul(0.16)).add(noise(p.mul(T.vec3(1.2, 7, 1.2))).mul(bank).mul(0.5)).add(1));
  c = T.mix(c, clay, mud.mul(0.94)); c = T.mix(c, T.color('#6d3038').mul(fine.mul(0.3).add(1)), T.smoothstep(0.02, 0.45, here.b.add(fine.mul(0.12))).mul(T.step(0.01, here.b)).mul(0.62)); /* it shows the sky the more the flatter one looks at it */ const low = T.cameraPosition.sub(p).normalize().y.clamp(0, 1).oneMinus().pow(1.8); c = T.mix(c, T.mix(T.color('#4a4b47'), T.color('#8f9795').mul(G.night.mul(0.9).oneMinus()), low), pool.mul(0.68));
  // The way: crushed shells, white flakes among grey grit, thinning out to both sides.
  const grit = cells(p.mul(T.vec3(9, 3, 9))).toVar(), flake = T.smoothstep(0.34, 0.2, grit), stray = T.smoothstep(0.2, 0.05, cells(p.mul(T.vec3(3.1, 1, 3.1)).add(7))).mul(T.smoothstep(0, 0.4, here.g)).mul(road.oneMinus()); c = T.mix(c, T.mix(T.color('#a19683'), T.color('#ded6c4'), flake.mul(0.8)).mul(fractal(p.mul(T.vec3(2, 1, 2)), 2).mul(0.16).add(1)), road.mul(0.92)); c = T.mix(c, T.color('#d5ccb9'), stray.mul(0.8));
  // The village: bare earth where feet went, and flags with grass in their joints.
  const worn = T.smoothstep(0.35, 0.75, yard.r.sub(0.08).add(mid.mul(0.42)).add(fine.mul(0.34))).mul(T.step(0.02, yard.r)), stone = T.texture(M.flags, p.xz.add(T.vec2(fine, slow).mul(0.05)).div(4.6)).toVar(), paved = T.smoothstep(0.4, 0.6, yard.g.add(mid.mul(0.45)).add(fine.mul(0.2))).mul(T.step(0.02, yard.g)), slab = T.smoothstep(0.1, 0.22, stone.r.add(fine.mul(0.07)).add(mid.mul(0.05)));
  c = T.mix(c, T.color('#7c6b52').mul(fine.mul(0.2).add(1)), worn.mul(0.68)); c = T.mix(c, T.mix(T.color('#5d5a3c'), T.color('#857d6d').mul(stone.g.mul(0.34).add(0.82)).mul(fine.mul(0.16).add(1)), slab), paved.mul(0.93));
  return { c, pool: pool.mul(white.oneMinus()) };
}
