// The land as seen: painted ground, water, and everything that grows, streamed around the player.
import { TILLED } from '../../sim/data.ts';
import { LEVELS, type LevelId } from '../quality.ts';
import { AVENUE, BUILDS, DEEP, PROPS } from '../../sim/data.ts';
import { deepAt, LEVELS as MINE_LEVELS } from '../../sim/deep.ts';
import { anchorage } from '../../sim/story.ts';
import { CHUNK, PAD, POOL, SIZE, type Bend, type Lake, type Land, type PropAt } from '../../sim/land.ts';
import { clamp, hash, lerp, rng, step } from '../../sim/rng.ts';
import { inSeason } from '../../sim/weather.ts';
import { MODELS } from './models.ts';
import { basin } from './works.ts';
import { Prints, TRACK } from './prints.ts';
import { Crowd, fanSheet, foliage, G, paint, painted, setSnow, T, THREE, vec, type Copy, cells, fractal, noise } from './shape.ts';
import { hueOf, strewn, SKIN, wrap } from './surface.ts';
import { spline, type Stage } from './stage.ts';

interface Look { sand: string; grass: string; soil: string; rock: string; water: string; murk: number; thick: number; snow: number; light: string; mist: number }
/** Colours of each region, in REGIONS order. */
export const LOOK: Look[] = [
  { sand: '#8c8272', grass: '#666845', soil: '#7d6d55', rock: '#7f7a70', water: '#46747a', murk: 0.42, thick: 0.75, snow: 0.06, light: '#fffcf6', mist: 0 },
  { sand: '#c2b79f', grass: '#707748', soil: '#a08d6b', rock: '#968c7b', water: '#4f938f', murk: 0.3, thick: 0.45, snow: 0, light: '#fffdf4', mist: 0 },
  { sand: '#5f5644', grass: '#525b3a', soil: '#4b4133', rock: '#767566', water: '#5c7f5c', murk: 1, thick: 0.9, snow: 0, light: '#eefaf0', mist: 1 },
  { sand: '#8f8776', grass: '#4d5644', soil: '#4b463b', rock: '#74746e', water: '#4f7a78', murk: 0.45, thick: 0.62, snow: 0.06, light: '#f4f8f8', mist: 0.42 },
  { sand: '#857c70', grass: '#716b50', soil: '#6d655b', rock: '#686560', water: '#4a7478', murk: 0.35, thick: 0.35, snow: 0.06, light: '#fff3e4', mist: 0 },
  { sand: '#a19e97', grass: '#6c735c', soil: '#7a736a', rock: '#7b7e86', water: '#5c8c9c', murk: 0.3, thick: 0.12, snow: 0.95, light: '#f1f7ff', mist: 0 },
  { sand: '#c8d2dc', grass: '#b9c7c4', soil: '#aebac4', rock: '#959fb0', water: '#6796a6', murk: 0.25, thick: 0, snow: 1, light: '#f3f2ff', mist: 0.1 },
  { sand: '#a89f8c', grass: '#6d7350', soil: '#8f846e', rock: '#77746c', water: '#4c8486', murk: 0.32, thick: 0.4, snow: 0, light: '#fffcf4', mist: 0 },
  { sand: '#a8987a', grass: '#7d7a45', soil: '#84704f', rock: '#827c70', water: '#4a7f80', murk: 0.36, thick: 0.95, snow: 0.03, light: '#fff8e6', mist: 0 },
];
/** A tree going down: milliseconds falling, lying and sinking away, and how far it tips. */
/** Reeds: how many of the places are filled, how tall they stand, and the room in metres they leave around what can be picked up. */
const FIELD = { thick: 0.72, tall: 0.85, clear: 1.5, reed: 0.9, seen: 70 };
export const FALL = { down: 1200, lie: 900, sink: 900, angle: 1.5 };
const TN = SIZE / 8, TREES = new Set(['pine', 'birch', 'apple', 'persimmon', 'ginkgo', 'palm', 'mangrove', 'dead']);

/** Long storm waves as [height, x, z, speed]; the ship rides the same ones the sea is drawn with. */
const SWELL: [number, number, number, number][] = [[1, 0.085, 0.03, 1.05], [0.7, -0.035, 0.12, 1.3], [0.32, 0.16, 0.1, 1.9]];
/** Height of a wave one metre tall at a spot. */
export const swellAt = (x: number, z: number, t: number) => SWELL.reduce((h, [a, i, j, v]) => h + Math.sin(x * i + z * j + t * v) * a, 0);

/** The face of a lake: only the squares of its grid that hold water, so none of it hangs past the bank. */
function sheet(l: Lake): THREE.BufferGeometry {
  const { x, z, n, wet } = l.pool!, pos: number[] = [], idx: number[] = []; for (let k = 0; k < n * n; k++) pos.push(x + (k % n) * POOL - l.x, 0, z + Math.floor(k / n) * POOL - l.z);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i; if (wet[k] || wet[k + 1] || wet[k + n] || wet[k + n + 1]) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * n * 2), 2)); g.setIndex(idx); return g;
}
/** The skin of a stream: a strip across its bed, cut fine along its length so it can fall. `run` holds metres across, metres along, and how much it is falling. */
function ribbon(r: Bend[], land: Land): THREE.BufferGeometry {
  const pos: number[] = [], run: number[] = [], idx: number[] = [], W = 6, CUT = 6; let along = 0;
  const sea = r.findIndex((p) => p.y < 0.02); if (sea > 1) r = r.slice(0, sea + 1);
  for (let i = 0; i < r.length - 1; i++) for (let c = 0; c < CUT || (i === r.length - 2 && c === CUT); c++) {
    const p = r[i]!, q = r[i + 1]!, t = c / CUT, drop = p.y - q.y, k = drop > 0.6 ? step(0.25, 0.8, t) : t, wide = lerp(p.w, q.w, t), x = lerp(p.x, q.x, t), z = lerp(p.z, q.z, t), dx = lerp(p.dx, q.dx, t), dz = lerp(p.dz, q.dz, t), l = Math.hypot(dx, dz) || 1, y = lerp(p.y, q.y, k), foam = Math.max(clamp(drop / 2.2) * step(0.1, 0.35, t), clamp(((r[i - 1]?.y ?? p.y) - p.y) / 2.2) * (1 - t));
    const lip = clamp((q.y - (r[i + 2]?.y ?? q.y)) / 2.2) * step(0.2, 0.9, t), w = wide * lerp(1.45, 0.92, step(0.02, 0.4, Math.max(foam, lip))), hug = clamp(foam * 3); /* Falling water clings to the rock it falls over. */ for (let a = 0; a <= W; a++) { const o = (a / W * 2 - 1) * w, vx = x - dz / l * o, vz = z + dx / l * o, face = lerp(y, Math.max(q.y, land.at(vx, vz) + 0.32 - 0.34 * (o / w) ** 2), hug); /* Its edge always meets the ground, also where the bank is lower than the water. */ pos.push(vx, a % W ? face : Math.min(face, land.at(vx, vz) - 0.04), vz); run.push(o, along + t * Math.hypot(q.x - p.x, q.z - p.z), foam); }
    const n = pos.length / 3 / (W + 1) - 1; if (n) for (let a = 0; a < W; a++) { const v = (n - 1) * (W + 1) + a, u = v + W + 1; idx.push(v, v + 1, u, u, v + 1, u + 1); } if (c === CUT - 1) along += Math.hypot(q.x - p.x, q.z - p.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('run', new THREE.Float32BufferAttribute(run, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Metres one square of photographed ground and of cliff covers, and how strongly its bumps tilt the ground and the snow. */
const GRAIN = { ground: 2.6, cliff: 7, deep: 1.5, snow: 0.55 };
/** Milliseconds a frame may spend on land and grass coming into reach, and metres of a leap after which there is no time to wait. */
const CHORE = { ms: 2.5, leap: 25 };
/** Goes on with a long piece of work until it is done or the time is up. */
const goOn = <R>(work: Generator<void, R>, ms = Infinity): IteratorResult<void, R> => { const end = performance.now() + ms; let s = work.next(); while (!s.done && performance.now() < end) s = work.next(); return s; };

export class Ground {
  /** The footprints pressed into it. */ prints = new Prints();
  titleTrees = false;
  private chunks = new Map<string, { mesh: THREE.Mesh; props: PropAt[] }>(); private crowds = new Map<string, Crowd[]>(); private grass: Crowd[]; private reeds: Crowd[]; private flowers: Crowd[]; private ferns: Crowd[]; private floes: Crowd[]; private mat: THREE.Material; private sea: THREE.Mesh; private at = vec(1e9, 0, 0); private zoomAt = 0; private level: LevelId = 'high'; dirty = true; gone = new Set<string>(); shaking = new Map<string, number>(); private falling = new Map<string, number>(); private near = T.uniform(60); private reedFar = T.uniform(60); dog = T.uniform(new THREE.Vector3(0, -99, 0)); private lakes: THREE.Mesh[] = []; /** The water in the mine, which sinks as it is let out. */ private pool!: THREE.Mesh;
  constructor(readonly land: Land, private stage: Stage) {
    const n = Math.round(Math.sqrt(land.h.length)), tex = (d: Uint8Array | Uint16Array, w: number, f: THREE.PixelFormat, t: THREE.TextureDataType) => { const x = new THREE.DataTexture(d as never, w, w, f, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }, height = tex(Uint16Array.from(land.h, (v) => THREE.DataUtils.toHalfFloat(v)), n, THREE.RedFormat, THREE.HalfFloatType);
    const maps = ['sand', 'grass', 'soil', 'rock', 'water'].map(() => new Uint8Array(TN * TN * 4)), cols = LOOK.map((l) => [l.sand, l.grass, l.soil, l.rock, l.water].map((c) => new THREE.Color(c))), extra = [(l: Look) => l.mist, (l: Look) => l.thick, (l: Look) => l.snow, () => 0, (l: Look) => l.murk];
    // Region colours, eight metres to a texel, stored as square roots so dark tones keep their steps.
    for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { const x = ((i + 0.5) / TN - 0.5) * SIZE, z = ((j + 0.5) / TN - 0.5) * SIZE, w = land.mix(x, z), o = (j * TN + i) * 4; for (let m = 0; m < 5; m++) { let r = 0, g = 0, b = 0, a = 0; w.forEach((k, q) => { if (k < 0.004) return; const c = cols[q]![m]!; r += c.r * k; g += c.g * k; b += c.b * k; a += extra[m]!(LOOK[q]!) * k; }); if (m === 3) a = land.fieldAt(x, z); maps[m]!.set([Math.sqrt(r) * 255, Math.sqrt(g) * 255, Math.sqrt(b) * 255, clamp(a) * 255], o); } }
    const M = maps.map((d) => tex(d, TN, THREE.RGBAFormat, THREE.UnsignedByteType)), uvOf = (p: any) => p.xz.div(SIZE).add(0.5), read = (k: number, p: any) => { const v = T.texture(M[k], uvOf(p)); return T.vec4(v.rgb.mul(v.rgb), v.a); };
    setSnow((p) => { const v = this.lying(read(2, p).a); return T.smoothstep(0.25, 0.75, v.add(p.y.sub(40).div(120).max(0).mul(v))); });
    const bed = (p: any) => spline(height, p.xz.add(SIZE / 2).div(4).add(0.5).div(n), n).r;
    this.mat = this.groundMat(read); const grassMat = this.bladeMat(read, this.near, 0.5), reedMat = this.bladeMat(read, this.reedFar, 1);
    const make = (k: string, max: number, mat: THREE.Material = painted(MODELS[k]!.mat), cast = false) => [...Array(MODELS[k]!.n ?? 1)].map((_, i) => new Crowd(MODELS[k]!.make(i * 13 + 3).geo(), mat, max, stage.scene, cast));
    this.grass = make('grass', 7000, grassMat); this.reeds = make('reeds', 6500, reedMat, true); this.flowers = make('flower', 500); this.ferns = make('fern', 700); this.floes = make('floe', 160);
    for (const k of [...Object.keys(PROPS), 'stump']) { const m = MODELS[k]!, { skin: mat, veil } = m.mat?.leaf ? foliage(m.mat) : { skin: painted(m.mat), veil: undefined }, big = TREES.has(k); this.crowds.set(k, [...Array(m.n ?? 1)].flatMap((_, i) => { const a = new Crowd(m.make(i * 17 + 5).geo(), mat, big ? 700 : 260, stage.scene, m.cast ?? true, veil); return m.far ? [a, new Crowd(m.far(i * 17 + 5).geo(), mat, 1800, stage.scene, true, veil)] : [a]; })); }
    const water = this.waterMat(bed, read, false); this.sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI / 2), water); this.sea.frustumCulled = false; this.sea.receiveShadow = true; this.sea.renderOrder = 1; stage.scene.add(this.sea);
    const lakeMat = this.waterMat(bed, read, true), ice = new THREE.MeshStandardNodeMaterial({ roughness: 0.22 }), p = T.positionWorld, crack = T.smoothstep(0.07, 0.0, cells(T.vec3(p.x.mul(0.25), p.z.mul(0.25), 0)).sub(0.62).abs()); ice.colorNode = T.mix(T.color('#a9d3e6'), T.color('#f2f9fd'), noise(p.mul(0.3)).mul(0.5).add(0.5).mul(0.6).add(crack.mul(0.5)));
    for (const l of land.lakes) { const m = new THREE.Mesh(sheet(l), l.ice ? ice : lakeMat); m.position.set(l.x, l.y, l.z); m.receiveShadow = true; m.renderOrder = 1; stage.scene.add(m); this.lakes.push(m); }
    { const d = MINE_LEVELS.find((q) => q.low)!; this.pool = new THREE.Mesh(basin(d), this.waterMat(() => T.attribute('bed', 'float'), () => T.vec4(0.03, 0.055, 0.06, 0.55), true)); this.pool.position.set(d.x, DEEP.floor, d.z); this.pool.visible = false; this.pool.receiveShadow = true; this.pool.renderOrder = 1; stage.scene.add(this.pool); }
    if (land.rivers.length) { const flow = this.waterMat(bed, read, true, true); for (const r of land.rivers) { const m = new THREE.Mesh(ribbon(r, land), flow); m.receiveShadow = true; m.renderOrder = 1; stage.scene.add(m); } }
  }

  /** Snow on the ground by region, with what winter adds wherever it can freeze. */
  private lying(a: any) { return a.max(T.smoothstep(0.01, 0.05, a).mul(G.snow).mul(0.82)).toVar(); }
  private groundMat(read: (k: number, p: any) => any) {
    const m = new THREE.MeshStandardNodeMaterial(), p = T.positionWorld, y = p.y, up = T.normalWorldGeometry.y, big = fractal(p.mul(0.045), 2).toVar(), mid = noise(p.mul(0.33)).toVar(), fine = fractal(p.mul(T.vec3(2.6, 1, 2.6)), 2).toVar(), warp = p.add(T.vec3(mid, 0, big).mul(7));
    const sand = read(0, warp), grass = read(1, warp), soil = read(2, warp), rock = read(3, warp), field = rock.a;
    const lush = T.smoothstep(0.34, 0.62, grass.a.add(big.mul(0.42)).add(mid.mul(0.14))).toVar(); let c = T.mix(soil.rgb, grass.rgb.mul(big.mul(0.28).add(mid.mul(0.1)).add(0.98)), lush); c = T.mix(c, T.color('#a8905c'), field.mul(0.8));
    const beach = T.smoothstep(2.75, 1.75, y.add(mid.mul(0.45)).add(big.mul(0.5))).toVar(); c = T.mix(c, T.mix(sand.rgb.mul(mid.mul(0.12).add(1.02)), soil.rgb.mul(0.85), T.smoothstep(0.02, 0.42, fractal(p.mul(T.vec3(0.13, 0.13, 0.21)), 3)).mul(0.72)).mul(noise(p.mul(T.vec3(7, 1, 7))).mul(0.09).add(noise(p.mul(T.vec3(1.1, 1, 1.7))).mul(0.1)).add(0.98)), beach); const steep = T.smoothstep(0.86, 0.74, up.add(mid.mul(0.05))).toVar(), strata = noise(T.vec3(p.x.mul(0.12), y.mul(0.85).add(mid.mul(0.5)), p.z.mul(0.12))); c = T.mix(c, rock.rgb.mul(strata.mul(0.24).add(1)), steep);
    const snow = this.lying(soil.a), white = T.smoothstep(0.12, 0.42, snow.add(y.sub(45).div(140).max(0).mul(snow)).add(big.mul(0.12)).sub(0.22)).mul(T.smoothstep(0.62, 0.8, up.add(mid.mul(0.07)))).mul(T.smoothstep(0.5, 1.6, y)).toVar(); c = T.mix(c, T.mix(T.color('#dfe9f4'), T.color('#f8fbfe'), mid.mul(0.5).add(0.5)), white);
    // Photographed surfaces over those colours, laid in the same order as the colours are.
    const at = p.xz.div(GRAIN.ground), drift = big.mul(5).add(mid.mul(3)).add(40).toVar(), lay = (k: number, size = 1) => strewn(k, at.mul(size), drift), green = T.mix(lay(SKIN.moss).mul(T.vec4(1, 0.55, 1, 1)), lay(SKIN.litter, 0.9), T.smoothstep(-0.2, 0.25, big.add(mid.mul(0.5)))); let look = T.mix(lay(SKIN.soil), green, lush); look = T.mix(look, lay(SKIN.sand), beach); look = T.mix(look, lay(SKIN.snow, 0.7), white);
    /* The layers of a cliff rise and fall, and from afar larger ones take over, or the same rows would be seen again and again. */ const fanTile = (q: any) => T.texture(fanSheet()[1], q); const bent = p.add(T.vec3(mid, big.mul(3), mid)).div(GRAIN.cliff), near = wrap(SKIN.cliff, bent, T.normalWorldGeometry, false), wide = wrap(SKIN.cliff, bent.mul(0.23), T.normalWorldGeometry, false), away = T.smoothstep(0.01, 0.06, p.fwidth().length()).mul(0.65).add(0.2), wall = { s: T.mix(near.s, wide.s, away), tilt: T.mix(near.tilt, wide.tilt, away) }, bare = steep.mul(white.oneMinus()).toVar(), seen = T.mix(look, wall.s.mul(T.vec4(1, 0.3, 1, 1)), bare).toVar(), tilt = T.mix(T.vec3(look.z, 0, look.w.negate()), wall.tilt, bare).mul(T.mix(T.float(GRAIN.deep), T.float(GRAIN.snow), white)); c = c.mul(hueOf(seen, T.mix(T.float(1), T.float(0.35), white)));
    if (this.land.avenue) { /* in autumn the ginkgos lay their leaves over the road between them */
      const A = this.land.avenue, q = p.xz.sub(T.vec2(A.x, A.z)), t = q.x.mul(A.dx).add(q.y.mul(A.dz)), o = q.x.mul(A.dz).sub(q.y.mul(A.dx)).abs(), near = T.smoothstep(AVENUE.long / 2 + 5, AVENUE.long / 2 - 3, t.abs()).mul(T.smoothstep(AVENUE.side + 5, AVENUE.side - 1, o)).toVar(), a = fanTile(p.xz.div(1.45)), b = fanTile(T.vec2(p.x.mul(0.8).sub(p.z.mul(0.6)), p.x.mul(0.6).add(p.z.mul(0.8))).div(1.13).add(0.37)), top = T.step(0.42, a.a), leaf = T.mix(b.r, a.r, top), some = T.step(0.42, a.a.max(b.a)), thick = near.mul(G.lie).mul(1.5).add(mid.mul(0.55)).add(big.mul(0.3)).sub(0.28), on = T.smoothstep(0, 0.35, thick).mul(T.mix(some, T.float(1), T.smoothstep(0.5, 1.1, thick).mul(0.35))).mul(near.mul(G.lie).greaterThan(0.01).select(1, 0)).toVar();
      c = T.mix(c, T.color('#e2ae06').mul(leaf.mul(1.3).add(0.1)).mul(mid.mul(0.12).add(1)), on.mul(0.94)); }
    c = c.mul(fine.mul(0.075).add(1)); const wet = T.smoothstep(G.sea.add(0.55), G.sea.add(0.08), y.add(mid.mul(0.12))).toVar(); c = c.mul(T.mix(T.float(1), T.float(0.66), wet.max(G.wet.mul(0.6).mul(white.oneMinus()))));
    // Feet press it down: earth and wet sand darken in the print, snow turns blue in the shade of its walls and stands up around it.
    const foot = this.prints.read(p), takes = T.smoothstep(0.76, 0.88, up).mul(T.smoothstep(0.2, 0.08, p.fwidth().length())).toVar(), trod = foot.press.mul(takes).toVar(), heap = foot.rim.mul(takes); c = c.mul(T.mix(trod.mul(0.42).oneMinus().add(heap.mul(0.1)), T.float(1), white)); c = T.mix(c, c.mul(T.vec3(0.5, 0.62, 0.82)), trod.mul(white)).mul(heap.mul(white).mul(0.05).add(1));
    m.colorNode = c; m.roughnessNode = T.mix(T.float(0.95), T.float(0.42), wet.max(G.wet.mul(0.45))); const lift = T.vec3(foot.slope.x, 0, foot.slope.y).mul(T.mix(T.float(TRACK.deep[0]), T.float(TRACK.deep[1]), white)).mul(takes); m.normalNode = T.bumpMap(mid.mul(0.1).add(strata.mul(T.smoothstep(0.86, 0.7, up)).mul(0.5)), 1).add(T.cameraViewMatrix.mul(T.vec4(tilt.sub(lift), 0)).xyz).normalize(); return m;
  }
  /** Blades take the colour of the ground they grow from, lean with the wind and part around whoever walks through. */
  private bladeMat(read: (k: number, p: any) => any, far: any, tall: number) {
    const m = paint(MODELS.grass!.mat), a = T.attribute('ia', 'vec4'), b = T.attribute('ib', 'vec4'), g = T.positionGeometry, root = a.xyz, d = root.xz.sub(G.hero.xz).length(), size = a.w.mul(T.smoothstep(far, far.mul(0.78), d)), h = g.y.mul(size).toVar();
    const gust = noise(T.vec3(root.x.mul(0.055).sub(G.time.mul(0.75)), root.z.mul(0.055), G.time.mul(0.12))).mul(0.8).add(0.45).toVar(), flutter = T.sin(G.time.mul(3.1).add(root.x.mul(1.3)).add(root.z)).mul(0.07), bend = h.mul(h).mul(tall === 1 ? 0.62 : 1.3); let off = T.vec3(gust.add(flutter), 0, gust.mul(0.25).add(flutter)).mul(G.wind.add(0.15)).mul(bend);
    const part = (q: any, r: any) => { const v = root.xz.sub(q.xz), l = v.length().max(0.05), k = T.smoothstep(r, this.bed.mul(2.2).add(0.15), l).mul(T.smoothstep(3, 1, root.y.sub(q.y).abs())); return T.vec3(v.x.div(l), this.bed.mul(-0.6).sub(0.42), v.y.div(l)).mul(k).mul(h).mul(0.85); }; off = off.add(part(G.hero, this.bed.mul(3.4).add(2))).add(part(this.dog, this.bed.mul(0.7).add(1.9)));
    m.positionNode = T.vec3(g.x.mul(b.x).add(g.z.mul(b.y)), g.y, g.z.mul(b.x).sub(g.x.mul(b.y))).mul(size).add(root).add(off); const t = T.attribute('tone', 'vec4'), tip = T.smoothstep(0.1, tall === 1 ? 1.7 : 0.5, g.y).toVarying('vTip'), here = read(1, T.positionWorld), base = tall === 1 ? T.mix(T.color('#b59a55'), T.color('#f7e2a8'), tip) : T.mix(here.rgb, T.color('#b39c60'), read(3, T.positionWorld).a.mul(0.8)).mul(tip.mul(0.85).add(0.62)); const shine = gust.toVarying('vGust');
    const frost = T.smoothstep(0.2, 0.7, this.lying(read(2, T.positionWorld).a)).mul(tip.mul(0.35).add(0.3)); m.colorNode = T.mix(base, T.color('#dfe7ee'), frost).mul(t.rgb.toVarying('vT')).mul(b.z.toVarying('vI')).mul(shine.mul(tall === 1 ? 0.2 : 0.1).add(0.95)); m.normalNode = T.transformNormalToView(T.vec3(0, 1, 0)); m.roughnessNode = T.float(0.8);
    // Low sun shines through the heads.
    if (tall === 1) m.emissiveNode = T.color('#ffd27a').mul(tip.mul(tip)).mul(t.r.toVarying('vT2')).mul(this.gold).mul(0.95).mul(shine.mul(0.5).add(0.7)); return m;
  }
  gold = T.uniform(0); /** Things lying about, which the reeds leave room for. */ litter: () => Iterable<{ id: number; k: string; x: number; z: number }> = () => []; /** Called when the ground was made level for a house, or let go. */ levelled: () => void = () => {}; private houses = ''; stale = false;

  private waterMat(bed: (p: any) => any, read: (k: number, p: any) => any, lake: boolean, runs = false) {
    const p = T.positionWorld, t = G.time, /* A stream carries its ripples along: across it, and down it with the current. */ run = runs ? T.attribute('run', 'vec3') : null, q = run ? T.vec2(run.x.mul(1.6), run.y.mul(0.55).sub(t.mul(1.1))) : p.xz, m = new THREE.MeshStandardNodeMaterial({ transparent: true }), chop = G.wind.mul(lake ? 0.35 : 0.9).add(lake ? 0.12 : 0.3), wave = (v: any) => noise(T.vec3(v.x.mul(0.28), v.y.mul(0.42), t.mul(0.3))).mul(0.42).add(noise(T.vec3(v.x.mul(0.95).add(5), v.y.mul(1.2), t.mul(0.55))).mul(0.13)).add(noise(T.vec3(v.x.mul(3), v.y.mul(3.6), t.mul(0.9))).mul(0.028));
    const e = 0.08, h0 = wave(q).toVar(), N = T.vec3(h0.sub(wave(q.add(T.vec2(e, 0)))).div(e).mul(chop), 1, h0.sub(wave(q.add(T.vec2(0, e)))).div(e).mul(chop)).add(lake ? T.vec3(0) : SWELL.reduce((n: any, [a, x, z, v]) => { const c = T.cos(p.x.mul(x).add(p.z.mul(z)).add(t.mul(v))).mul(-a); return n.add(T.vec3(c.mul(x), 0, c.mul(z))); }, T.vec3(0)).mul(this.swell)).normalize().toVar(), depth = p.y.sub(bed(p)).max(0).toVar(), tint = read(4, p), behind = T.viewportSharedTexture(T.screenUV.add(N.xz.mul(0.03).mul(T.smoothstep(0, 1.2, depth)))).rgb;
    const clear = T.mix(T.float(0.3), T.float(1.5), tint.a), through = T.vec3(1.6, 0.55, 0.5).mul(depth.mul(clear).negate()).exp().toVar(), deep = T.mix(T.color('#17343f'), T.color('#2c4a3c'), T.smoothstep(0.5, 1, tint.a)), body = T.mix(tint.rgb, deep, T.smoothstep(0.3, 7, depth)).mul(through.g.oneMinus());
    const wob = noise(T.vec3(q.x.mul(0.22), q.y.mul(0.22), t.mul(0.12))), lace = T.smoothstep(0.3, 0.75, cells(T.vec3(q.x.mul(0.75).add(wob), q.y.mul(0.75), t.mul(0.18)))).toVar(), roll = T.fract(depth.mul(0.85).add(t.mul(0.11)).add(wob.mul(0.42))), crest = T.smoothstep(0.76, 0.95, roll).mul(T.smoothstep(1, 0.96, roll)), shore = T.smoothstep(1.7, 0.1, depth);
    let f = T.smoothstep(lake ? 0.05 : 0.13, 0, depth.add(wob.mul(0.05))).mul(lake ? 0.35 : 0.9); if (!lake) { f = f.add(crest.mul(shore).mul(lace.mul(0.75).add(0.3))); f = f.add(T.smoothstep(0.24, 0.5, noise(T.vec3(q.x.mul(0.13), q.y.mul(0.3), t.mul(0.25)))).mul(lace).mul(T.smoothstep(0.65, 0.98, G.wind)).mul(0.8)); } if (run) { const streak = noise(T.vec3(run.x.mul(2.6), run.y.mul(0.5).sub(t.mul(2.6)), t.mul(0.4))).mul(0.6).add(noise(T.vec3(run.x.mul(7), run.y.mul(1.2).sub(t.mul(4.2)), 3)).mul(0.4)).toVar(); f = f.mul(0.6).add(T.smoothstep(0.42, 0.7, streak).mul(0.22)).add(T.smoothstep(-0.35, 0.4, streak).mul(0.85).mul(run.z)).add(T.smoothstep(0.3, 0.05, depth).mul(T.smoothstep(0.1, 0.5, streak)).mul(0.25)); } f = f.clamp(0, 1).toVar();
    const V = G.eye.sub(p).normalize(), fres = N.dot(V).max(0).oneMinus().pow(3).mul(0.62).add(0.03); m.normalNode = T.transformNormalToView(N); m.roughnessNode = T.mix(T.float(0.22), T.float(0.9), f); m.colorNode = T.mix(body, T.color('#fdfefd'), f); m.emissiveNode = behind.mul(through).add(this.skyTint.mul(fres)).mul(f.mul(0.92).oneMinus());
    if (!lake) m.positionNode = T.positionLocal.add(T.vec3(0, SWELL.reduce((h: any, [a, x, z, v]) => h.add(T.sin(p.x.mul(x).add(p.z.mul(z)).add(t.mul(v))).mul(a)), T.float(0)).mul(this.swell).add(T.sin(p.x.mul(0.2).add(t.mul(0.8))).mul(0.6).add(T.sin(p.z.mul(0.27).sub(t))).mul(0.035)), 0)); return m;
  }
  /** Height of the storm waves in a scripted scene, in metres; 0 in play. */
  swell = T.uniform(0);
  /** How far the grass is pressed down where someone lies, 0 to 1. */
  bed = T.uniform(0);
  skyTint = T.uniform(new THREE.Color('#b9c6cf'));

  private raising: { key: string; work: ReturnType<Ground['raise']> } | null = null; private sowing: Generator<void, void> | null = null;
  private chunk(cx: number, cz: number) { return goOn(this.raise(cx, cz)).value as Exclude<ReturnType<ReturnType<Ground['raise']>['next']>['value'], void>; }
  private *raise(cx: number, cz: number) {
    const S = 32, V = S + 1, P = new Float32Array(V * V * 3), N = new Float32Array(V * V * 3), I: number[] = [], d = CHUNK / S, H = new Float32Array((V + 2) * (V + 2)); for (let j = -1; j <= V; j++) { for (let i = -1; i <= V; i++) H[(j + 1) * (V + 2) + i + 1] = this.land.at(cx * CHUNK + i * d, cz * CHUNK + j * d) - /* a sloping floor is drawn finer than this, so the coarse one keeps under it */ (deepAt(cx * CHUNK + i * d, cz * CHUNK + j * d)?.low ? 1.2 : 0); yield; } const props = this.land.props(cx, cz).map((p) => (this.land.padAt(p.x, p.z) < PAD.rim ? { ...p, y: this.land.at(p.x, p.z) } : p)); yield;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = (j * V + i) * 3, q = (j + 1) * (V + 2) + i + 1, dx = H[q - 1]! - H[q + 1]!, dz = H[q - V - 2]! - H[q + V + 2]!, l = Math.hypot(dx, 2 * d, dz); P[k] = i * d; P[k + 1] = H[q]!; P[k + 2] = j * d; N[k] = dx / l; N[k + 1] = 2 * d / l; N[k + 2] = dz / l; if (i < S && j < S) { const a = j * V + i; I.push(a, a + V, a + 1, a + 1, a + V, a + V + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, this.mat); mesh.position.set(cx * CHUNK, 0, cz * CHUNK); mesh.receiveShadow = true; mesh.castShadow = true; this.stage.scene.add(mesh); return { mesh, props };
  }
  /** Loads what is near, drops what is far. Builds everything at once the first time and underfoot, the rest a little in each frame. */
  /** The plants that do not show in this season. */
  off = new Set<string>();
  /** Brings out and takes away the plants of each season. */
  season(hour: number) { for (const k in PROPS) { const out = !inSeason(k, hour); if (out !== this.off.has(k)) { if (out) this.off.add(k); else this.off.delete(k); this.dirty = true; } } }
  update(x: number, z: number, zoom: number, sea: number, far = 0) {
    this.settle();
    const R = Math.max(far, clamp(zoom * 1.25 + 45, 85, 215)), first = !this.chunks.has(`${Math.floor(x / CHUNK)}_${Math.floor(z / CHUNK)}`), c0 = Math.floor(x / CHUNK), d0 = Math.floor(z / CHUNK), n = Math.ceil(R / CHUNK) + 1; let made = 0; const want: [number, number, number][] = [];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const cx = c0 + i, cz = d0 + j, d = Math.hypot(Math.max(0, Math.abs((cx + 0.5) * CHUNK - x) - 32), Math.max(0, Math.abs((cz + 0.5) * CHUNK - z) - 32)); if (d < R && !this.chunks.has(`${cx}_${cz}`)) want.push([d, cx, cz]); } want.sort((a, b) => a[0] - b[0]); for (const [d, cx, cz] of want) { const key = `${cx}_${cz}`; if (first || d < CHORE.leap) { if (this.raising?.key === key) this.raising = null; this.chunks.set(key, this.chunk(cx, cz)); made++; continue; } this.raising ??= { key, work: this.raise(cx, cz) }; const s = goOn(this.raising.work, CHORE.ms); if (s.done) { this.chunks.set(this.raising.key, s.value); this.raising = null; made++; } break; } if (made) this.dirty = true;
    for (const [k, c] of this.chunks) if (Math.hypot(c.mesh.position.x + 32 - x, c.mesh.position.z + 32 - z) > R + 150) { this.stage.scene.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.delete(k); }
    this.pool.visible = !!deepAt(x, z)?.low; this.pool.position.y = DEEP.floor - this.land.flood; this.sea.position.set(Math.round(x / 10) * 10, sea, Math.round(z / 10) * 10); G.sea.value = sea; if (this.shaking.size || this.falling.size) this.dirty = true;
    const moved = Math.hypot(this.at.x - x, this.at.z - z) > 5 || Math.abs(Math.log(zoom / (this.zoomAt || 1))) > 0.12 || this.level !== this.stage.level; this.level = this.stage.level; if (moved || this.dirty) this.plant(x, z, zoom); const leap = Math.hypot(this.at.x - x, this.at.z - z) > CHORE.leap; if (leap || ((moved || this.stale) && !this.sowing)) { this.at.set(x, 0, z); this.zoomAt = zoom; this.stale = false; this.sowing = this.sow(x, z, zoom); } if (this.sowing && goOn(this.sowing, leap ? Infinity : CHORE.ms).done) this.sowing = null; this.dirty = false;
  }
  /** Lays the ground anew where a house came or went. */
  private settle() { const homes = [...this.litter()].filter((o) => BUILDS[o.k]?.roof), key = homes.map((o) => `${o.x},${o.z},${o.k}`).join(' '); if (key === this.houses) return; const spots = `${key} ${this.houses}`.split(' ').filter(Boolean).map((s) => s.split(',').map(Number)); this.houses = key; this.raising = null; this.land.level(homes); for (const [k, c] of this.chunks) { const [cx, cz] = k.split('_').map(Number) as [number, number]; if (!spots.some(([x, z]) => Math.hypot(x! - clamp(x!, cx * CHUNK, (cx + 1) * CHUNK), z! - clamp(z!, cz * CHUNK, (cz + 1) * CHUNK)) < PAD.rim + 2)) continue; this.stage.scene.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.set(k, this.chunk(cx, cz)); } this.dirty = this.stale = true; this.levelled(); }
  /** A felled tree tips over away from this spot, lies a moment and is gone. */
  topple(id: string, at: { x: number; z: number }, from: { x: number; z: number }) { const d = Math.hypot(at.x - from.x, at.z - from.z) || 1; G.fell.value.set((at.x - from.x) / d, (at.z - from.z) / d); this.falling.set(id, performance.now()); }
  private plant(x: number, z: number, zoom: number) {
    const R = clamp(zoom * 1.25 + 45, 85, 215), nearR = zoom > 80 ? 0 : this.stage.level === 'low' ? 32 : this.stage.level === 'mid' ? 45 : 62, lists = new Map<string, Copy[][]>(); for (const [k, c] of this.crowds) lists.set(k, c.map(() => [])); const now = performance.now(); for (const [k, t] of this.shaking) if (now > t) this.shaking.delete(k); for (const [k, t] of this.falling) if (now - t > FALL.down + FALL.lie + FALL.sink) this.falling.delete(k);
    for (const c of this.chunks.values()) for (const p of c.props) { const d = Math.hypot(p.x - x, p.z - z); if (d > R || this.off.has(p.kind)) continue; if (!PROPS[p.kind]!.r && d > Math.max(60, R * 0.6)) continue; const cut = this.gone.has(p.id), fell = cut ? this.falling.get(p.id) : undefined; if (fell !== undefined) { const e = now - fell, n = MODELS[p.kind]!, i = hash(1, p.x * 10, p.z * 10) % (n.n ?? 1); lists.get(p.kind)![n.far ? i * 2 : i]!.push({ x: p.x, y: p.y - 0.05 - Math.max(0, (e - FALL.down - FALL.lie) / FALL.sink) * 2.2, z: p.z, ry: p.ry, s: p.s, tint: 0.9 + ((p.ry * 7) % 1) * 0.2, shake: 2 + FALL.angle * Math.min(1, e / FALL.down) ** 2.6 }); } const kind = cut ? (TREES.has(p.kind) ? 'stump' : '') : this.titleTrees && d < 15 && p.kind === 'pine' ? 'birch' : p.kind; if (!kind) continue; const L = lists.get(kind)!, far = MODELS[kind]!.far, v = MODELS[kind]!.n ?? 1, i = hash(1, p.x * 10, p.z * 10) % v; (far ? L[i * 2 + (d > nearR ? 1 : 0)]! : L[i]!).push({ x: p.x, y: p.y - 0.05, z: p.z, ry: p.ry, s: p.s, tint: 0.9 + ((p.ry * 7) % 1) * 0.2, shake: this.shaking.has(p.id) ? 1 : 0 }); }
    for (const [k, c] of this.crowds) c.forEach((q, i) => q.set(lists.get(k)![i]!));
  }
  // Grass, reeds, flowers and drifting ice stand on a fixed jittered grid, so they stay put as the player moves.
  /** The land and the water, and the grasses on it, for a drawing of the place. */
  parts() { return { soil: [...[...this.chunks.values()].map((c) => c.mesh), this.sea, ...this.lakes] as THREE.Object3D[], grass: [this.grass, this.reeds, this.flowers, this.ferns].flat().map((c) => c.mesh as THREE.Object3D) }; }
  private *sow(x: number, z: number, zoom: number): Generator<void, void> {
    const { land } = this, deep = deepAt(x, z), spread = function* (R: number, gap: number, salt: number, f: (x: number, z: number, r: () => number) => void): Generator<void, void> { for (let j = Math.floor((z - R) / gap); j <= (z + R) / gap; j++, yield) for (let i = Math.floor((x - R) / gap); i <= (x + R) / gap; i++) { const h = hash(salt, i, j), a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, px = (i + a) * gap, pz = (j + b) * gap; if (!deep && Math.hypot(px - x, pz - z) < R) f(px, pz, rng(h)); } }, two = () => [[], []] as Copy[][], g = two(), r = two(), fl = two(), fe = two(), ic: Copy[][] = [[], [], []];
    const R = clamp(zoom * 0.95, 24, 62), wide = LEVELS[this.level].grass, gap = clamp(zoom / 46, 0.62, 1.35) * wide, Rr = clamp(zoom * 1.15 + 8, 42, 120), rg = clamp(zoom / 48, 0.6, 2.2) * wide; const clear = (a: number, b: number) => land.places.some((p) => p.kind !== 'wreck' && Math.hypot(p.x - a, p.z - b) < 4.2) || land.padAt(a, b) < 3.4 || land.roadAt(a, b) < 3.1;
    // What can be picked up lies in a trodden patch, or nobody would find it.
    const bare = new Set<string>(), cell = (v: number) => Math.round(v * 2), tread = (a: number, b: number, m: number) => { for (let i = -m; i <= m; i += 0.5) for (let j = -m; j <= m; j += 0.5) if (i * i + j * j <= m * m) bare.add(`${cell(a + i)}_${cell(b + j)}`); }, trod = (a: number, b: number) => bare.has(`${cell(a)}_${cell(b)}`);
    for (const p of land.propsNear(x, z, Math.min(Rr, FIELD.seen))) if (!PROPS[p.kind]!.r && !this.gone.has(p.id) && !this.off.has(p.kind)) tread(p.x, p.z, p.kind === 'reed' ? FIELD.reed : FIELD.clear); for (const o of this.litter()) if (Math.hypot(o.x - x, o.z - z) < Rr) tread(o.x, o.z, o.k === 'leanto' ? 1.7 : o.k === 'burrow' || o.k === 'jangdok' || TILLED.has(o.k) ? 1.6 : FIELD.clear); const under = [...this.litter()].filter((o) => (o.k === 'leanto' || o.k === 'jangdok' || TILLED.has(o.k)) && Math.hypot(o.x - x, o.z - z) < R);
    yield; yield* spread(R, gap, 3, (a, b, q) => { const y = land.at(a, b); if (y < 1.75) return; const L = LOOK[land.region[land.cell(a, b)]!]!, k = q(), tuft = 0.5 + 0.5 * Math.sin(a * 0.31 + Math.sin(b * 0.23) * 2) * Math.sin(b * 0.37 + Math.sin(a * 0.19) * 2); if (k > L.thick * 1.25 * lerp(0.35, 1, step(0.25, 0.6, tuft)) * (0.05 * step(1.75, 1.95, y) + 0.95 * step(2.05, 3.2, y)) || land.slope(a, b) > 0.7 || clear(a, b) || under.some((o) => Math.hypot(o.x - a, o.z - b) < 1.5)) return; if (land.lakeAt(a, b, 0.4)) return; g[k > 0.35 ? 1 : 0]!.push({ x: a, y: y - 0.03, z: b, ry: q() * 6.28, s: (0.75 + q() * 0.6) * (gap / 0.62) ** 0.4, tint: 0.72 + q() * 0.42 }); if (q() < 0.022 && L.snow < 0.3 && L.mist < 0.5) fl[q() < 0.5 ? 0 : 1]!.push({ x: a, y, z: b, ry: q() * 6, s: 0.9 + q() * 0.6 }); if (L === LOOK[3] && q() < 0.045) fe[q() < 0.5 ? 0 : 1]!.push({ x: a, y, z: b, ry: q() * 6, s: 0.8 + q() * 0.6 }); });
    yield* spread(Rr, rg, 5, (a, b, q) => { const k = land.fieldAt(a, b); if (q() > k * Math.min(1.35, FIELD.thick * (rg / 0.6) ** 0.7) || k < 0.12 || trod(a, b) || land.lakeAt(a, b, 0.6) || clear(a, b)) return; r[q() < 0.5 ? 0 : 1]!.push({ x: a, y: land.at(a, b) - 0.05, z: b, ry: q() * 6.28, s: (0.5 + q() * 0.3) * FIELD.tall * lerp(0.6, 1, k) * (rg / 0.6) ** 0.25, tint: 0.88 + q() * 0.24 }); });
    /* no ice where the ship lies and sails */ const port = anchorage(land), px = Math.sin(port.out), pz = Math.cos(port.out);
    if (z < -300) yield* spread(110, 9, 8, (a, b, q) => { const y = land.at(a, b); if (Math.abs((a - port.x) * pz - (b - port.z) * px) < 17 && (a - port.x) * px + (b - port.z) * pz > -17) return; if (y > -0.7 || y < -9 || land.regionAt(a, b).id !== 'ice' || q() > 0.55) return; ic[Math.floor(q() * 3)]!.push({ x: a, y: 0.05, z: b, ry: q() * 6.28, s: 1 + q() * 2.4 }); });
    this.near.value = R; this.reedFar.value = Rr; this.grass.forEach((c, i) => c.set(g[i]!)); yield; this.reeds.forEach((c, i) => c.set(r[i]!)); yield; this.flowers.forEach((c, i) => c.set(fl[i]!)); this.ferns.forEach((c, i) => c.set(fe[i]!)); this.floes.forEach((c, i) => c.set(ic[i]!));
  }
}
