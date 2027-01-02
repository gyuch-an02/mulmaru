// Camera, light, sky, weather in the air, and the finishing pass with the cloud that covers unexplored land.
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { SIGHT } from '../../sim/data.ts';
import { SIZE } from '../../sim/land.ts';
import { clamp, lerp, step } from '../../sim/rng.ts';
import { daylight, foliageAt, winter, type Weather } from '../../sim/weather.ts';
import { LEVELS, Pacer, type LevelId } from '../quality.ts';
import { Reasons } from '../trouble.ts';
import { G, T, THREE, vec, fractal, noise } from './shape.ts';
import { ablaze, FLAME } from './flame.ts';

const LENS = 28;
export const ZOOM = { min: 2.8, max: 150, start: 28 };
/** The lowest and highest the player can tip the view, in degrees above level. */
const LEAN = { low: 5, top: 78 }, /** how far above level the eye may look once it is as low as it goes, in degrees */ GAZE = 48;
const CELLS = SIZE / SIGHT.cell;
/** Ground mist: how high the layer stands and how far the view is followed through it, in metres; steps along the way; how thick. */
const MIST = { height: 8, reach: 45, steps: 5, thick: 0.24 };
/** Looking down the sights: how far the air and shadows are laid out, in metres; the lens, wide and with a steady aim; the nearest thing it shows. */
export const SIGHTS = { zoom: 11, lens: 52, steady: 40, near: 0.06 };
/** Focus: where the softness starts and is full, in camera distances past the player; its radius as a share of the picture's height; samples. */
const FOCUS = { from: 0.1, to: 0.8, size: 0.0085, taps: 18 };

/** Heaped clouds: the light of the pale ones in the sun and on their far side, and of the dark ones that bring rain on their rims and bellies; how much of the sky behind they hide; and how much of it stays open on a fair day and on a cloudy one. */
const HEAPS = { white: [2.4, 2.65, 3.15], grey: [0.62, 0.78, 1.08], rim: [0.185, 0.198, 0.214], belly: [0.034, 0.038, 0.043], thick: 0.95, open: 0.16, dull: -0.12 } as const;
/** A fair day: how much farther one sees before the haze, how much of the haze and of the mist near the ground is left, and of the softness far off; and the cloud at which it begins and is full. */
const FAIR = { reach: 2.6, haze: 0.6, mist: 0.25, soft: 0.3, cloud: [0.5, 0.2] as const, /* the sky overhead and at its foot, how far the day's own colours go over to them, how much richer all colours are, and how much more light the sky sheds */ zenith: '#1f62b4', foot: '#8cc2f0', blue: 0.95, vivid: 0.26, fill: 1.18 };

/** How far a picture drawn small is sharpened: 0 is the most, 2 not at all. */
const SHARPEN = 0.5;

/** Reads a texture smoothly through a cubic B-spline, the same curve the land uses for its height. */
export function spline(tex: THREE.Texture, at: any, n: number): any {
  const p = at.mul(n).sub(0.5), i = p.floor(), f = p.sub(i), g = f.oneMinus(), w0 = g.mul(g).mul(g).div(6), w1 = f.mul(f).mul(f.mul(3).sub(6)).add(4).div(6), w3 = f.mul(f).mul(f).div(6), w2 = T.vec2(1).sub(w0).sub(w1).sub(w3), s0 = w0.add(w1), s1 = w2.add(w3), a = i.sub(0.5).add(w1.div(s0)).div(n), b = i.add(1.5).add(w3.div(s1)).div(n), t = T.texture(tex);
  return T.mix(T.mix(t.sample(b), t.sample(T.vec2(a.x, b.y)), s0.x), T.mix(t.sample(T.vec2(b.x, a.y)), t.sample(a), s0.x), s0.y);
}

/** What the stage gives to draw a page of the journal from: see `Frame` in charcoal.ts. */
export interface Shot { w: number; h: number; rgb: Uint8Array; far: Float32Array; who: Float32Array; soil: Float32Array; tan: number; tall: number }
/** Size of that picture, and the layers that people and animals, and the soil and the water, also lie on. */
const SHOT = { w: 960, h: 540, who: 2, soil: 3 };

/** How much is seen under the rock without a light. */
const GLOOM = 0.55;
/** Light through the day: a low warm sun over cool, greyed air. The evening keeps its gold. */
/** How wide the eye stands open, how much of that sunlit snow takes away, and how fast it follows. */
const EYE = { open: 1.5, narrow: 0.36, pace: 3 };
/** The night sky: for each size of star the cells across, its width, its light and its share of the cells; how the Milky Way lies, how narrow and how bright it is; the cosine of the moon's half width. */
const NIGHT = { stars: [[22, 0.0024, 2.6, 0.26], [60, 0.0015, 1.3, 0.3], [130, 0.0011, 0.7, 0.3]], band: [0.72, 0.48, 0.5] as [number, number, number], narrow: 11, river: 0.13, moon: 0.9998 } as { stars: [number, number, number, number][]; band: [number, number, number]; narrow: number; river: number; moon: number };
const KEYS: [hour: number, sun: string, power: number, sky: string, ground: string, fill: number, haze: string][] = [
  [0, '#8fa8e0', 0.95, '#48608f', '#2a3346', 1.05, '#1b2636'], [4.8, '#8fa8e0', 0.85, '#566f9c', '#2d3647', 1.05, '#293647'], [6.2, '#ffc096', 3.4, '#93a4bd', '#5d5550', 1.2, '#c4b0a2'], [8, '#ffdcb4', 4.2, '#9bb0c6', '#55503f', 1.75, '#a3b0ba'], [12.5, '#ffe6c6', 4.6, '#a3b6c9', '#5a5543', 1.9, '#a8b4bc'], [16.5, '#ffd5a2', 4.5, '#9fb3c8', '#584f3f', 1.75, '#abb2b4'], [18.7, '#ffb878', 4.4, '#a4abc4', '#7a6555', 1.8, '#dcb08a'], [19.5, '#ff9468', 2.3, '#8088b0', '#51495f', 1.3, '#a87a80'], [20.3, '#a9a6e0', 0.85, '#56648f', '#2c2d40', 0.85, '#3b3e54'], [24, '#8fa8e0', 0.95, '#48608f', '#2a3346', 1.05, '#1b2636'],
];

/** What of three.js's backend is reached into. */
interface Maker { isWebGPUBackend?: boolean; gl?: WebGL2RenderingContext; draw?: unknown; createRenderPipeline?: unknown; pipelineUtils?: { createRenderPipeline?: unknown }; get(o: unknown): { pipeline?: unknown; error?: boolean; programGPU?: WebGLProgram; sound?: boolean }; device?: GPUDevice }
interface Drawn { pipeline: unknown; material: THREE.Material & { id: number } }
/** ms without one more shader after which the start goes on without the rest. */
const PATIENCE = 120_000; /** Things whose shaders are planned between two looks at the page. */ const FEW = 8;
/** Who is told how getting ready goes: the shaders are planned and now built, so many of them are done, and the first picture is drawn. */
export interface Told { wait(): Promise<void>; count(n: number, of: number): void; draw(): Promise<void> }
export class Stage {
  /** True while a check steps the game without drawing it. */ blind = false;
  renderer: THREE.WebGPURenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(LENS, 1, 1, 900); sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  zoom = ZOOM.start; goal = ZOOM.start; turn = 0; turnGoal = 0; focus = vec(0, 0, 0); cover: Uint8Array; private coverNow: Float32Array; private coverTex: THREE.DataTexture; private coverMoving = false;
  /** The finishing pass at full size, and the one that sharpens a smaller picture up to it. */ private pipe!: THREE.RenderPipeline; private pipeUp!: THREE.RenderPipeline; private pass: any; private resize3d: (k: number) => void = () => {}; /** Size of the 3D picture against the screen. */ private size = 0; level: LevelId = 'high'; auto = true; pacer = new Pacer(1); private haze = T.uniform(new THREE.Color()); private hazeFrom = T.uniform(90); private hazeTo = T.uniform(260); private hazeMax = T.uniform(0.5); private mist = T.uniform(0); private grade = T.uniform(new THREE.Color('#fff')); private sat = T.uniform(1.06); private cloudLit = T.uniform(1); private danger = T.uniform(0); private cold = T.uniform(0); private rains: THREE.Mesh; private snows: THREE.Mesh; private motes: THREE.Mesh; private moteI = T.uniform(0); /** Drifting seeds in the low light, 0 to 1. */ seeds = 0; private rainI = T.uniform(0); private snowI = T.uniform(0); private box = T.uniform(40); private flash = 0; private shaft = T.uniform(0); private shaftDir = T.uniform(new THREE.Vector2(-1, 0.4)); private shaftTint = T.uniform(new THREE.Color()); private tint = new THREE.Color('#fff'); shake = 0; /** Degrees above the horizon for a scene seen from low down; 0 leaves it to the zoom. */ pitch = 0; private tilt = 42; private zen = T.uniform(new THREE.Color()); private sunAt = T.uniform(new THREE.Vector3(0, 0.1, -1)); private glare = T.uniform(0); private lowCam = T.uniform(0); private zoomU = T.uniform(28);
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.08; this.sun.shadow.radius = 2.5; Object.assign(this.sun.shadow.camera, { near: 1, far: 420 }); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.cover = new Uint8Array(CELLS * CELLS); this.coverNow = new Float32Array(CELLS * CELLS); this.coverTex = new THREE.DataTexture(new Uint8Array(CELLS * CELLS), CELLS, CELLS, THREE.RedFormat); this.coverTex.magFilter = this.coverTex.minFilter = THREE.LinearFilter; this.coverTex.needsUpdate = true;
    this.rains = this.drops(2600, 0.022, 1.1, vec(-2.5, -26, 1), '#cfe0ee', this.rainI.mul(0.42), 0); this.snows = this.drops(3200, 0.1, 0.1, vec(-1.6, -2.6, 0.7), '#ffffff', this.snowI.mul(0.9), 0.6); this.motes = this.drops(700, 0.085, 0.085, vec(-1.1, 0.05, 0.25), '#ffe9b0', this.moteI.mul(0.85), 0.9); this.scene.children.forEach((o) => this.own.add(o));
  }
  /** Called once for each picture in which the card newly refused something: which materials, and why. */ onRefused: (names: string[], why: string) => void = () => {}; private refused = new Map<number, string>(); private reasons = new Reasons(); private newly = false;
  /** Notes what three.js says of a shader that failed, by the number of its material. */
  private listen() { THREE.setConsoleFunction((type, message, ...more) => { console[type](message, ...more); if (type !== 'error') return; const id = this.reasons.hear(`${message} ${more.join(' ')}`); /* the fault itself comes after the part was found missing: tell it anew */ if (id !== undefined && (this.refused.has(id) || (id < 0 && this.refused.size))) this.newly = true; }); }
  /** Tells what was refused in the last picture. */
  private tellRefused() { this.newly = false; this.onRefused([...this.refused.values()], this.reasons.why([...this.refused.keys()])); }
  /** Tells once more what the card refused: a box closed in the title is no reason to enter an island without its ground in silence. */
  remind() { if (this.refused.size) this.newly = true; }
  /** What the graphics card says of itself. */
  get card(): { vendor?: string; architecture?: string } | undefined { const b = this.renderer.backend as unknown as { device?: { adapterInfo?: { vendor?: string; architecture?: string } }; gl?: WebGL2RenderingContext }; if (!b.gl) return b.device?.adapterInfo; /* WebGL gives one line such as `ANGLE (Intel, Intel(R) Graphics, OpenGL 4.6)` */ const x = b.gl.getExtension('WEBGL_debug_renderer_info'), name = x ? String(b.gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; return { vendor: /^ANGLE \(([^,]+)/.exec(name)?.[1] ?? name, architecture: name }; }
  /** Called when the graphics card has stopped and nothing is drawn any more. */
  onLost: (why: string) => void = (why) => { this.gone = why; }; /** Why the card stopped before anybody listened. */ gone = '';
  async start() { this.listen(); const told = this.renderer.onDeviceLost; this.renderer.onDeviceLost = (i) => { told.call(this.renderer, i); this.onLost(i.message); }; await this.renderer.init();
    /* what has no shader yet is left out, for to draw it is an error; one that the card refused is told */ const b = this.renderer.backend as unknown as Maker, draw = b.draw as (o: Drawn, i: unknown) => void, gl = b.gl;
    b.draw = (o: Drawn, i: unknown) => { const q = b.get(o.pipeline); if (q.error || (gl && q.programGPU && !(q.sound ??= !!gl.getProgramParameter(q.programGPU, gl.LINK_STATUS)))) { const { id, name, type } = o.material; if (!this.refused.has(id)) { this.refused.set(id, name || type); this.newly = true; } return; } if (gl || q.pipeline) draw.call(b, o, i); };
    this.grain(); this.resize(); addEventListener('resize', () => this.resize()); this.finish(); }
  /** The height of the land, so the view can climb over a hill that stands before the player. */
  hill: ((x: number, z: number) => number) | null = null;
  /** Degrees the eye must rise for the ground not to hide the player. */
  private clearOf(): number { if (!this.hill || this.pitch) return 0; const f = this.focus, n = 16, far = Math.min(this.zoom, 70); let up = 0; for (let i = 1; i <= n; i++) { const d = (far * i) / n; up = Math.max(up, Math.atan2(this.hill(f.x + Math.sin(this.turn) * d, f.z + Math.cos(this.turn) * d) + 0.7 - f.y, d)); } return up > 0.1 ? Math.min(74, up * 57.3 + 7) : 0; }
  resize() { this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); this.renderer.setSize(innerWidth, innerHeight); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }

  private grain() { const l = LEVELS[this.level]; this.sun.shadow.mapSize.set(l.shadow, l.shadow); this.pacer = new Pacer(l.least / l.scale); }
  /** Draws finer or coarser from now on; with `auto` the 3D picture shrinks by itself while the card cannot keep up. */
  setLevel(level: LevelId, auto: boolean) { this.auto = auto; if (level === this.level) { if (!auto) this.pacer.scale = 1; return; } const ao = LEVELS[level].ao !== LEVELS[this.level].ao; this.level = level; if (!this.pipe) return; this.grain(); if (ao) { this.pipe.dispose(); this.pipeUp.dispose(); this.finish(); } }

  /** Covers everything again, for another island. */
  forget() { this.cover.fill(0); this.coverNow.fill(0); (this.coverTex.image.data as Uint8Array).fill(0); this.coverTex.needsUpdate = true; }
  private own = new Set<THREE.Object3D>();
  /** Takes the island away and keeps the sky. */
  clear() { for (const o of [...this.scene.children]) if (!this.own.has(o)) this.scene.remove(o); }
  /** Goes through a picture without drawing it, and has the graphics card build its shaders side by side; what is to be waited for goes into `wait`. three.js's own compileAsync waits for each in turn and skips shadows. */
  private plan(picture: () => void, wait: Promise<void>[]) {
    const b = this.renderer.backend as unknown as Maker, u = b.isWebGPUBackend ? b.pipelineUtils! : b, draw = b.draw, own = Object.hasOwn(b, 'draw'), make = u.createRenderPipeline as (o: unknown, wait: Promise<void>[]) => void;
    u.createRenderPipeline = (o: unknown) => make.call(u, o, wait); b.draw = () => {}; try { picture(); } finally { delete u.createRenderPipeline; if (own) b.draw = draw; else delete b.draw; }
  }
  /** Waits for shaders. A card that answers no more must not hold the start for ever: what is not ready then is left out of the picture until it is. */
  private async built(wait: Promise<void>[], count?: Told['count']) {
    let n = 0, last = performance.now(), over = false; count?.(0, wait.length); const all = Promise.all(wait.map((w) => w.then(() => { last = performance.now(); count?.(++n, wait.length); }))).then(() => { over = true; });
    while (!over && performance.now() - last < PATIENCE) { let t = 0; await Promise.race([all, new Promise((r) => { t = window.setTimeout(r, 1000); })]); clearTimeout(t); } if (!over) this.onRefused([...Array<string>(wait.length - n)].map(() => 'late'), `${PATIENCE / 1000}초 동안 준비되지 않은 셰이더: ${wait.length}개 가운데 ${wait.length - n}개`);
  }
  /** Has all shaders of a picture ready before it is drawn. */
  async ahead(picture: () => void) { const wait: Promise<void>[] = []; this.plan(picture, wait); await this.built(wait); }
  /** Draws one of everything behind the loading picture, so nothing has to be prepared during play. All of it at once is heavy, and Windows stops a card that is busy for two seconds, so the picture is small, one is waited for before the next, and with `calm` nothing is drawn. */
  async warm(eye: THREE.Vector3, told?: Told, calm = false) { const undo: (() => void)[] = []; this.scene.traverse((o) => { const v = o.visible, m = o as THREE.Mesh, g = m.geometry as THREE.InstancedBufferGeometry | undefined; if (o.userData.idle) return; if (g?.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); } o.visible = true; /* also what lies out of sight, or its shader would be built when it is first seen */ const c = o.frustumCulled; o.frustumCulled = false; undo.push(() => { o.visible = v; o.frustumCulled = c; }); }); const at = (k: number) => () => { /* three.js draws the scene once in each of its frames, so a new one is begun by hand */ (this.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); this.pacer.scale = k; this.draw(0, 0.016, eye); }, smaller = at(0.95), whole = at(1); /* and a page of the journal, which has its own camera */ const page = () => { void this.sketch([eye.x + 5, eye.y + 3, eye.z + 4], [eye.x, eye.y, eye.z], [], [], [], 0); }; this.renderer.setPixelRatio(1); this.renderer.setSize(320, 180, false); const wait: Promise<void>[] = [], all: [THREE.Object3D, number][] = []; /* a few things at a time, or the page would stand still for ten seconds and more */ this.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) all.push([o, o.layers.mask]); }); for (const [o] of all) o.layers.mask = 0; for (let i = 0; i < all.length; i += FEW) { const few = all.slice(i, i + FEW); for (const [o, m] of few) o.layers.mask = m; this.plan(smaller, wait); for (const [o] of few) o.layers.mask = 0; told?.count(Math.min(i + FEW, all.length), all.length); await new Promise((r) => setTimeout(r, 0)); }
    for (const [o, m] of all) o.layers.mask = m; this.plan(() => { whole(); page(); }, wait); await told?.wait(); await this.built(wait, told?.count); await told?.draw(); if (!calm) for (const f of [smaller, whole, page]) { f(); await (this.renderer.backend as unknown as Maker).device?.queue.onSubmittedWorkDone(); } this.grain(); this.resize(); undo.reverse().forEach((f) => f()); }
  /** Marks cells as explored; the cloud then drifts off them. `at once` for a loaded game. */
  reveal(cells: Iterable<number>, atOnce = false) { for (const c of cells) { this.cover[c] = 1; if (atOnce) this.coverNow[c] = 1; } this.coverMoving = true; }
  private drops(n: number, w: number, l: number, v: THREE.Vector3, tint: string, alpha: any, drift: number): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); g.setAttribute('position', q.attributes.position!); g.setAttribute('uv', q.attributes.uv!); g.instanceCount = n; const off = new Float32Array(n * 4); for (let i = 0; i < off.length; i++) off[i] = Math.random(); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
    const o = T.attribute('off', 'vec4'), B = T.vec3(this.box, this.box.mul(0.6), this.box), base = G.hero.add(T.vec3(0, this.box.mul(0.22), 0)), vel = T.vec3(v.x, v.y, v.z), c = T.fract(o.xyz.add(vel.mul(G.time).div(B)).sub(base.div(B))).sub(0.5).mul(B).add(base), wob = T.vec3(T.sin(G.time.add(o.w.mul(40))), 0, T.cos(G.time.mul(0.8).add(o.w.mul(60)))).mul(drift), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const side = T.cross(T.normalize(G.eye.sub(G.hero)), T.vec3(0, 1, 0)).normalize(), long = l > w ? T.vec3(...v.clone().normalize().toArray()) : T.cross(side, T.normalize(G.eye.sub(G.hero))), k = this.box.div(40).mul(o.w.mul(0.7).add(0.65)); m.positionNode = c.add(wob).add(side.mul(T.positionGeometry.x.mul(w).mul(k))).add(long.mul(T.positionGeometry.y.mul(l).mul(l > w ? 1 : k))); m.colorNode = T.color(tint).mul(this.cloudLit); const r = T.uv().sub(0.5).length().mul(2); m.opacityNode = (l > w ? T.smoothstep(0, 0.4, T.uv().y) : T.smoothstep(1, 0.4, r)).mul(alpha); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; this.scene.add(mesh); return mesh;
  }

  /** How clear the night sky is, 0 to 1, where the moon stands, and the slow turn of the stars. */
  private stars = T.uniform(0); private moonAt = T.uniform(vec(0, 1, 0)); private wheel = T.uniform(new THREE.Matrix3());
  /** The light of the night sky along a view: stars of three sizes, the Milky Way and the moon. */
  private heavens = T.Fn(([ray]: any) => {
    const out = T.vec3(0).toVar();
    T.If(this.stars.greaterThan(0.01).and(ray.y.greaterThan(0)), () => {
      const r = this.wheel.mul(ray).toVar(), hash = (p: any) => T.fract(T.sin(T.vec3(p.dot(T.vec3(127.1, 311.7, 74.7)), p.dot(T.vec3(269.5, 183.3, 246.1)), p.dot(T.vec3(113.5, 271.9, 124.6)))).mul(43758.5453));
      const off = r.dot(T.vec3(...NIGHT.band)), belt = off.mul(off).mul(-NIGHT.narrow).exp().toVar(), dust = fractal(r.mul(4.3), 5).toVar(), river = belt.mul(T.smoothstep(-0.55, 0.75, dust)).toVar();
      /* A star sits in its own cell of a grid; only those close to the sphere count, so none is cut off at a wall. */
      for (const [cells, size, light, share] of NIGHT.stars) { const c = T.floor(r.mul(cells)).toVar(), h = hash(c).toVar(), q = c.add(0.5).add(h.sub(0.5).mul(0.4)).div(cells).toVar(), h2 = hash(c.add(17.3)).toVar(), d = r.sub(q.normalize()).length(), on = q.length().sub(1).abs().lessThan(0.3 / cells).and(h2.x.lessThan(river.mul(0.62).add(share))); const glow = T.smoothstep(size, 0, d).pow(1.6).mul(h2.y.pow(3).mul(0.85).add(0.15)).mul(T.sin(G.time.mul(h2.z.mul(2.4).add(1)).add(h.x.mul(40))).mul(0.22).add(0.78)); out.addAssign(T.mix(T.vec3(1, 0.8, 0.6), T.vec3(0.68, 0.82, 1.1), h.z).mul(glow).mul(light).mul(on.toFloat())); }
      out.addAssign(T.mix(T.color('#4a5f94'), T.color('#9d9bb0'), T.smoothstep(0.35, 1, river)).mul(river).mul(NIGHT.river));
      const m = ray.dot(this.moonAt).toVar(), face = T.smoothstep(NIGHT.moon, NIGHT.moon + 0.00003, m); out.assign(T.mix(out, T.vec3(1, 0.97, 0.88).mul(noise(ray.mul(75)).mul(0.5).add(0.85)), face)); out.addAssign(T.vec3(0.55, 0.65, 0.85).mul(m.max(0).pow(900).mul(0.3).add(m.max(0).pow(60).mul(0.03))).mul(face.oneMinus()));
      out.mulAssign(this.stars.mul(T.smoothstep(0.015, 0.2, ray.y)));
    });
    return out;
  });

  private finish() {
    this.pipe = new THREE.RenderPipeline(this.renderer); this.pipeUp = new THREE.RenderPipeline(this.renderer); const shade = LEVELS[this.level].ao, sp = (this.pass ??= T.pass(this.scene, this.camera)), col = sp.getTextureNode(), dep = sp.getTextureNode('depth'), occ: any = ao(dep, null as never, this.camera); occ.radius.value = 0.9; occ.thickness.value = 1.2; occ.distanceExponent.value = 1.3; 
    const uv = T.screenUV, inv = T.uniform(this.camera.projectionMatrixInverse), wm = T.uniform(this.camera.matrixWorld), world = wm.mul(T.vec4(T.getViewPosition(uv, dep.sample(uv).r, inv), 1)).xyz.toVar(), ray = world.sub(G.eye).normalize().toVar();
    const air = dep.sample(uv).r.greaterThanEqual(0.99999).toVar(), toSun = ray.dot(this.sunAt).max(0).toVar(), wisp = fractal(T.vec3(ray.x.div(ray.y.abs().add(0.16)).mul(1.1).add(G.time.mul(0.006)), ray.z.div(ray.y.abs().add(0.16)).mul(3.2), 4), 4), veil = T.smoothstep(0.1, 0.6, wisp).mul(T.smoothstep(0.01, 0.12, ray.y)).toVar(), blue = T.mix(this.haze, this.zen, T.smoothstep(0, 0.26, ray.y)).add(this.shaftTint.mul(toSun.pow(7).mul(0.34).add(toSun.pow(60).mul(0.6)).add(T.smoothstep(0.9989, 0.9993, toSun).mul(2.6))).mul(this.glare)), /* thin cloud takes the hue of the air; on a fair day heaps of it stand before the blue, white on the side of the sun and a soft grey on the other. Reckoned only where there is such a sky. */
      heaps = T.Fn(() => { const o = T.vec4(0).toVar(); T.If(air.and(this.heap.x.greaterThan(0)).and(ray.y.greaterThan(0)), () => {
        const q = ray.xz.div(ray.y.add(0.2)).toVar(), puff = (p: any, n: number) => fractal(T.vec3(p.x.mul(1.25).add(G.time.mul(0.006)), p.y.mul(1.7), G.time.mul(0.004).add(4)), n), /* what brings rain comes up from where the wind blows */ dark = T.smoothstep(0, 0.75, this.heap.z.mul(2).sub(ray.xz.normalize().dot(this.brewFrom).mul(-0.5).add(0.5).mul(0.8))).toVar();
        const thick = puff(q, 6).add(noise(T.vec3(q.x.mul(0.4), q.y.mul(0.4), 9)).mul(0.35)).toVar(), d = thick.sub(this.heap.y).toVar(), lee = puff(q.add(this.sunAt.xz.normalize().mul(0.13)), 3).sub(puff(q, 3)), lit = T.smoothstep(0.34, -0.2, lee.add(d.mul(0.28))), pale = T.mix(T.vec3(...HEAPS.grey), T.vec3(...HEAPS.white), lit).mul(this.heap.w), deep = T.mix(T.vec3(...HEAPS.rim), T.vec3(...HEAPS.belly), T.smoothstep(-0.75, 0.5, thick.add(lee.mul(0.6))));
        o.assign(T.vec4(T.mix(pale.add(this.shaftTint.mul(toSun.pow(8)).mul(0.6).mul(this.glare)), deep, dark.sqrt()).mul(this.cloudLit), /* dark cloud closes the sky, down to a pale strip over the sea */ T.mix(T.smoothstep(0, 0.3, d).mul(T.smoothstep(0.015, 0.14, ray.y)), T.smoothstep(0, 0.16, ray.y.add(thick.mul(0.05).mul(T.smoothstep(0, 0.05, ray.y)))), dark).mul(this.heap.x).mul(HEAPS.thick))); }); return o; })().toVar(),
      skyC = T.mix(blue.add(T.mix(this.haze, this.shaftTint, toSun.pow(3).mul(this.glare)).mul(veil.mul(0.3))), T.mix(blue, heaps.xyz, heaps.w), this.heap.x);
    let c = shade ? col.sample(uv).rgb.mul(T.mix(T.float(1), occ.getTextureNode().sample(uv).r, /* no shade falls on fire */ ablaze(col.sample(uv).rgb).oneMinus().mul(0.8))) : col.sample(uv).rgb;
    // Mist lies in a shallow layer and drifts in banks: a few steps through it along the view, clear around the player.
    const base = G.hero.y.sub(2.5), top0 = base.add(MIST.height), run = top0.sub(world.y).div(ray.y.negate().max(0.04)).clamp(0, MIST.reach).min(world.sub(G.eye).length()).toVar(), jit = T.rand(uv.add(T.fract(G.time))) as any; let bank: any = T.float(0);
    for (let i = 0; i < MIST.steps; i++) { const p = world.sub(ray.mul(run.mul(jit.add(i).div(MIST.steps)))), wind = G.time.mul(0.035); bank = bank.add(T.smoothstep(0.3, 0.72, noise(T.vec3(p.x.mul(0.03).add(wind), p.y.mul(0.09), p.z.mul(0.03).sub(wind.mul(0.4)))).mul(0.75).add(noise(T.vec3(p.x.mul(0.11).add(wind.mul(2)), p.y.mul(0.2), p.z.mul(0.11))).mul(0.25))).mul(top0.sub(p.y).div(MIST.height).clamp(0, 1)).mul(T.smoothstep(4, 34, p.xz.sub(G.hero.xz).length()))); }
    const low = bank.div(MIST.steps).mul(run).mul(this.mist).mul(MIST.thick).negate().exp().oneMinus(); c = T.mix(c, T.mix(this.haze, this.shaftTint.mul(1.05), toSun.pow(5).mul(this.glare).mul(0.6)), T.smoothstep(this.hazeFrom, this.hazeTo, world.sub(G.eye).length().sub(G.hero.sub(G.eye).length())).mul(this.hazeMax).add(low).clamp(0, 0.985)); const hung = col.rgb.sub(this.haze).sub(0.02).max(0).toVar(); /* Light hanging in the air (a beam, a falling star) is what the first picture has over the bare background. */ c = T.mix(c, skyC.add(T.mix(hung, /* before a blue sky grey smoke leaves only its red and turns purple: what is faint goes without its hue */ T.mix(T.vec3(T.luminance(hung)), hung, T.smoothstep(0.15, 0.6, hung.r)), this.fairU)), air.toFloat());
    // The unexplored: a bank of paper-coloured cloud seen on a plane above the ground, so nothing under it shows through.
    const at = world.xz.div(SIZE).add(0.5), top = G.eye.add(ray.mul(G.eye.y.sub(G.hero.y.add(5)).div(ray.y.negate().max(0.05)))), q = T.vec3(top.x.mul(0.021).add(G.time.mul(0.012)), G.time.mul(0.02), top.z.mul(0.021)), n = fractal(q, 4).toVar(), n2 = noise(q.mul(4.6)), seen = spline(this.coverTex, at, CELLS).r.toVar(), open = T.smoothstep(0.3, 0.72, seen.add(n.mul(0.22)).add(n2.mul(0.05))).max(air.toFloat()).max(this.deepU).toVar();
    const edge = T.smoothstep(0.0, 0.5, open).mul(T.smoothstep(1, 0.5, open)), puff = n.mul(0.5).add(n2.mul(0.14)).add(0.52).clamp(0, 1), cloud = T.mix(T.color('#7f8587'), T.color('#c3c7c4'), puff).mul(edge.mul(0.12).add(0.94)).mul(this.cloudLit); c = T.mix(T.mix(cloud, T.mix(this.haze, this.shaftTint, toSun.pow(5).mul(this.glare).mul(0.6)), this.lowCam), c, open);
    // Low sun: a warm veil from its side of the picture, broken into slow shafts.
    const su = uv.sub(0.5).mul(T.vec2(1.6, -1)), along = su.dot(this.shaftDir), across = su.dot(T.vec2(this.shaftDir.y.negate(), this.shaftDir.x)), beam = noise(T.vec3(across.mul(3.4).add(along.mul(0.35)), G.time.mul(0.05), 2)).mul(0.6).add(noise(T.vec3(across.mul(9), G.time.mul(0.08), 8)).mul(0.3)).add(0.55).max(0); c = c.add(this.shaftTint.mul(T.smoothstep(-0.35, 1.1, along)).mul(beam).mul(this.shaft));
    const glow: any = bloom(col, 0.28, 0.5, 1.15); c = c.add(glow.rgb.mul(open)); const l = T.luminance(c); c = T.mix(T.vec3(l), c, this.sat).max(0).mul(this.grade).mul(T.mix(T.color('#c9d8f4'), T.color('#ffedd2'), T.smoothstep(0.02, 0.6, l))); c = c.div(0.18).pow(1.13).mul(0.18);
    const d = uv.sub(0.5).mul(T.vec2(1, 1.1)).length(), v = T.smoothstep(0.42, 0.95, d); c = c.mul(v.mul(0.5).oneMinus()); c = T.mix(c, T.vec3(0.35, 0.02, 0.01), T.smoothstep(0.3, 0.75, d).mul(this.danger)); const rime = noise(T.vec3(uv.x.mul(22), uv.y.mul(14), 3)).mul(0.12); c = T.mix(c, T.vec3(0.75, 0.88, 1), T.smoothstep(0.42, 0.78, d.add(rime)).mul(this.cold));
    // Focus: sharp around the player, softer with distance and for what hangs right in front of the lens. Each pixel carries its own blur in alpha.
    const past = world.sub(G.eye).length().sub(G.hero.sub(G.eye).length()), soft = T.max(T.smoothstep(this.zoomU.mul(FOCUS.from).add(4), this.zoomU.mul(FOCUS.to).add(14), past).mul(/* clouds keep their shape */ T.max(this.fairU, T.select(air, this.heap.x, 0)).mul(1 - FAIR.soft).oneMinus()), T.smoothstep(0.5, 0.85, past.negate().div(G.hero.sub(G.eye).length())).mul(0.8)).mul(this.sightsU.oneMinus()), sharp: any = T.convertToTexture(T.vec4(c, soft));
    const mine = sharp.sample(uv), size = T.vec2(T.screenSize.y.div(T.screenSize.x), 1).mul(mine.a).mul(FOCUS.size), spin = jit.mul(6.283); let sum: any = mine.rgb, n0: any = T.float(1);
    for (let i = 0; i < FOCUS.taps; i++) { const g = spin.mul(0.35).add(i * 2.39996), q = sharp.sample(uv.add(T.vec2(T.cos(g), T.sin(g)).mul(Math.sqrt((i + 0.5) / FOCUS.taps)).mul(size))), k = T.smoothstep(0, 0.25, q.a.sub(mine.a.mul(0.5)).add(0.05)); sum = sum.add(q.rgb.min(6).mul(k)); n0 = n0.add(k); }
    c = sum.div(n0); /* the stars go on after the blur, or they would swim in it */ c = c.add((this.heavens as any)(ray).mul(air.toFloat()));
    /* the film turns fire to pale pink: it gets its colour back */ const shown: any = T.renderOutput(T.vec4(c, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).toVar(), flat: any = T.convertToTexture(T.vec4(T.mix(T.vec3(T.luminance(shown.rgb)), shown.rgb, ablaze(c).mul(FLAME.rich).add(1)).clamp(0, 1), 1)), smooth: any = fxaa(flat), small: any = T.rtt(smooth), grain = (T.rand(uv.add(T.fract(G.time))) as any).sub(0.5).mul(0.02);
    this.pipe.outputColorTransform = this.pipeUp.outputColorTransform = false; this.pipe.outputNode = T.vec4(smooth.rgb.add(grain), 1); this.pipeUp.outputNode = T.vec4((fsr1(small, SHARPEN) as any).rgb.add(grain), 1);
    this.size = 0; this.resize3d = (k) => { for (const n of [sp, sharp, flat, small]) n.setResolutionScale(k); glow.setResolutionScale(k / 2); occ.resolutionScale = k / 2; };
  }

  /** How far the view has gone from above to the eyes behind the sights, 0 to 1, and where those eyes are. */
  sights = 0; eye = { at: vec(0, 0, 0), yaw: 0, pitch: 0, lens: SIGHTS.lens }; private sightsU = T.uniform(0); private fairU = T.uniform(0); /** heaped clouds: whether there are any, how much sky they leave open, how far the dark ones have come, the light on the pale ones */ private heap = T.uniform(new THREE.Vector4(0, 0.16, 0, 1)); private brewFrom = T.uniform(new THREE.Vector2(0, 1)); private look = new THREE.Quaternion(); private tip = new THREE.Euler(0, 0, 0, 'YXZ');
  zap(much = 1) { this.flash = Math.max(this.flash, much); }
  /** Weather takes hold at once in the next picture instead of drifting in. */
  quick = false;
  /** The angle the eye rests at for a zoom. */
  /** How far the player has tipped the view from where it rests at this distance, in degrees: below 0 looks towards the sky. */
  steady = false;
  lean = 0;
  private baseTilt(z: number) { return this.steady ? 37 : this.rest(z); }
  /** Tips the view, no lower than the grass and no higher than straight above. */
  leanTo(to: number) { const r = this.baseTilt(this.goal); this.lean = Math.min(LEAN.top, Math.max(LEAN.low - GAZE, r + to)) - r; }
  private gaze = 0;
  rest(zoom: number) { return zoom < 12 ? lerp(9, 24, step(ZOOM.min, 12, zoom)) : lerp(24, 50, step(20, ZOOM.max, zoom)); }
  /** Puts the eye exactly here, for a scripted scene. */
  aim(zoom: number, pitch: number, turn: number, at: THREE.Vector3) { this.zoom = this.goal = zoom; this.pitch = this.tilt = pitch; this.turn = this.turnGoal = turn; this.focus.copy(at); this.fixed = true; }
  private fixed = false;
  /** Under the rock, where no daylight comes: the colour of what little glimmers there. */ deep = ''; private deepU = T.uniform(0);
  private gloom() { this.deepU.value = this.deep ? 1 : 0; if (!this.deep) return; this.sun.intensity = 0; this.hemi.color.set(this.deep); this.hemi.groundColor.set(this.deep).multiplyScalar(0.5); this.hemi.intensity = GLOOM; this.haze.value.set('#000'); this.zen.value.set('#000'); this.hazeMax.value = this.mist.value = this.shaft.value = this.glare.value = this.stars.value = 0; this.rains.visible = this.snows.visible = this.motes.visible = false; G.night.value = 1; G.snow.value = 0; }
  /** How white with snow the land around is, 0 to 1. */ white = 0;
  /** Sets the light of this hour, weather and region. */
  sky(hour: number, w: Weather, tint: string, freezing: boolean, marsh: number, ill: { hp: number; warm: number }, dt: number, damp = { wet: clamp(w.rain * 1.4), pools: w.rain, brew: clamp(w.rain * 1.5) }, /** the side from which dark clouds come, as a facing */ from_ = 0) {
    /* dark clouds take the light away before the rain is there */ w = { ...w, cloud: Math.max(w.cloud, damp.brew * 0.92) }; const gloom = 1 - damp.brew * 0.5;
    /* Behind the sights the air and the shadows are those of a near, low eye. */ const zoom = lerp(this.zoom, SIGHTS.zoom, this.sights), tilt = lerp(this.tilt, 4, this.sights), turn = this.sights > 0.5 ? this.eye.yaw + Math.PI : this.turn;
    if (this.quick) { dt = 1.25; this.quick = false; }
    const h = ((hour % 24) + 24) % 24; let i = 0; while (KEYS[i + 1]![0] < h) i++; const A = KEYS[i]!, B = KEYS[i + 1]!, t = (h - A[0]) / (B[0] - A[0]), mixc = (a: string, b: string) => new THREE.Color(a).lerp(new THREE.Color(b), t), day = daylight(hour), k = 1 - w.cloud * 0.72; this.flash = Math.max(0, this.flash - dt * 3.2);
    const arc = day > 0.02 ? clamp((h - 5.6) / 14.4, 0.06, 0.94) : ((h + 4) % 24) / 9.6, a = clamp(arc, 0.06, 0.94) * Math.PI, from = vec(Math.cos(a) * 0.95, Math.sin(a) * 0.46 + 0.24, 0.62).normalize(); this.sun.color.copy(mixc(A[1], B[1])).lerp(new THREE.Color('#dfe6ee'), w.cloud * 0.6); this.sun.intensity = lerp(A[2], B[2], t) * k + this.flash * 5;
    const grey = new THREE.Color('#aebccb').multiplyScalar((0.35 + day * 0.65) * gloom); this.hemi.color.copy(mixc(A[3], B[3])).lerp(grey, w.cloud * 0.5); this.hemi.groundColor.copy(mixc(A[4], B[4])); this.hemi.intensity = lerp(A[5], B[5], t) * (1 + w.cloud * 0.18) * (1 + (1 - day) * 0.5) + this.flash * 2;
    const low = Math.max(Math.exp(-(((h - 18.6) / 1.1) ** 2)), Math.exp(-(((h - 6.5) / 0.9) ** 2)) * 0.8); this.shaft.value = low * (1 - w.cloud) * (1 - w.rain) * 0.4; this.shaftTint.value.set('#ffb066'); { const yaw = Math.atan2(from.x, from.z) - turn; this.shaftDir.value.set(Math.sin(yaw), 0.42).normalize(); }
    const reach = clamp(zoom * 0.95, 26, 125), px = (reach * 2) / this.sun.shadow.mapSize.x, s = this.sun.shadow.camera; s.left = -reach; s.right = reach; s.top = reach; s.bottom = -reach; s.updateProjectionMatrix();
    const f = this.focus.clone().addScaledVector(vec(-Math.sin(turn), 0, -Math.cos(turn)), reach * 0.22), sunAt = vec(from.x, lerp(0.42, 0.05, low), -Math.abs(from.z) * (h > 12 ? -1 : 1)).normalize(), right = vec(0, 1, 0).cross(from).normalize(), up = from.clone().cross(right), snap = (v: number) => Math.round(v / px) * px, u = snap(f.dot(right)), v = snap(f.dot(up)), o = right.multiplyScalar(u).add(up.multiplyScalar(v)).add(from.clone().multiplyScalar(f.dot(from))); this.sun.target.position.copy(o); this.sun.position.copy(o).addScaledVector(from, 200);
    this.haze.value.copy(mixc(A[6], B[6])).lerp(grey, w.cloud * 0.55); const fog = Math.max(w.fog, marsh * 0.35); this.hazeFrom.value = lerp(0, -6, fog); this.hazeTo.value = lerp(zoom * 0.75 + 26, 46, Math.max(fog, w.rain * 0.4)); this.hazeMax.value = lerp(0.74, 0.92, fog); this.zen.value.copy(mixc(A[3], B[3])).lerp(grey, w.cloud * 0.7).multiplyScalar(lerp(lerp(0.13, 0.35, w.cloud), 0.8, day)); this.glare.value = day * (1 - w.cloud); this.sunAt.value.copy(sunAt); this.stars.value = step(0.5, 0, day) * step(0.6, 0.15, w.cloud) * (1 - w.rain) * (1 - w.fog); this.moonAt.value.copy(from); this.wheel.value.setFromMatrix4(new THREE.Matrix4().makeRotationAxis(vec(0.25, 0.6, -0.76).normalize(), hour * Math.PI / 12)); { const lowCam = step(22, 12, tilt); this.lowCam.value = lowCam; this.hazeFrom.value = lerp(this.hazeFrom.value, 34, lowCam); this.hazeTo.value = lerp(this.hazeTo.value, 210, lowCam); this.hazeMax.value = lerp(this.hazeMax.value, 1, lowCam); } this.zoomU.value = zoom; const dawn = Math.exp(-(((h - 6.4) / 1.5) ** 2)); this.mist.value = Math.max(0.12 + low * 0.14 + dawn * 0.3, marsh * 0.42, w.fog * 0.5); { /* On a fair day the air is clear; fog, rain, dusk and the breath of the marsh keep theirs. */ const fair = (this.fairU.value = step(FAIR.cloud[0], FAIR.cloud[1], w.cloud) * step(0.15, 0, fog) * (1 - clamp(w.rain * 4)) * day * (1 - Math.min(1, (low + dawn) * 3))); this.hazeFrom.value = lerp(this.hazeFrom.value, this.hazeFrom.value + 20, fair); this.hazeTo.value *= lerp(1, FAIR.reach, fair); this.hazeMax.value *= lerp(1, FAIR.haze, fair); this.mist.value *= lerp(1, FAIR.mist, fair); this.zen.value.lerp(new THREE.Color(FAIR.zenith), fair * FAIR.blue); this.haze.value.lerp(new THREE.Color(FAIR.foot), fair * FAIR.blue); this.hemi.intensity *= lerp(1, FAIR.fill, fair); }
    this.heap.value.set(Math.max(this.fairU.value, damp.brew > 0 ? step(0, 0.15, damp.brew) : 0, day * step(0.3, 0.7, w.cloud) * (1 - clamp(w.fog * 2))), lerp(HEAPS.open, HEAPS.dull, w.cloud), damp.brew, lerp(1, 0.34, w.cloud)); this.brewFrom.value.set(Math.sin(from_), Math.cos(from_)); this.haze.value.multiplyScalar(gloom); this.zen.value.multiplyScalar(gloom); this.tint.lerp(new THREE.Color(tint), Math.min(1, dt * 0.8)); this.grade.value.copy(this.tint); this.sat.value = lerp(1.1, 0.88, w.cloud) + low * 0.45 * (1 - w.cloud) + this.fairU.value * FAIR.vivid; this.cloudLit.value = 0.16 + day * 0.84; this.scene.background = this.haze.value;
    { const q = foliageAt(hour); G.turned.value = q.turned; G.fallen.value = q.gone; G.lie.value = q.lie; } G.snow.value = Math.min(1, Math.max(0, (winter(hour) - 0.12) / 0.5)); const snow = freezing ? 1 : 0, near = (n: any, to: number) => { n.value += (to - n.value) * Math.min(1, dt); }; near(this.rainI, w.rain * (1 - snow)); near(this.snowI, w.rain * snow); this.rains.visible = this.rainI.value > 0.02; this.snows.visible = this.snowI.value > 0.02; this.box.value = clamp(zoom * 1.1, 26, 110); near(this.moteI, this.seeds * (1 - w.rain)); this.motes.visible = this.moteI.value > 0.02; near(this.danger, ill.hp < 30 ? (1 - ill.hp / 30) * 0.55 : 0); near(this.cold, ill.warm < 25 ? (1 - ill.warm / 25) * 0.7 : 0); near(G.wet, snow ? 0 : damp.wet); near(G.pools, snow ? 0 : damp.pools); near(G.rain, w.rain * (1 - snow)); (G.sky.value as THREE.Color).copy(this.hemi.color).lerp(this.haze.value, 0.6).multiplyScalar(this.hemi.intensity * 0.5); near(G.wind, 0.22 + w.wind * 0.75); G.night.value = 1 - day; { /* sunlit snow fills the picture with light: the eye narrows, less so under a roof */ const to = EYE.open * (1 - EYE.narrow * this.white * day * Math.sin(a) * (1 - w.cloud * 0.7) * (1 - G.indoors.value * 0.5)), r = this.renderer; r.toneMappingExposure += (to - r.toneMappingExposure) * Math.min(1, dt * EYE.pace); } this.gloom();
  }
  private sketcher?: { cam: THREE.PerspectiveCamera; views: THREE.RenderTarget[]; quads: [THREE.QuadMesh, THREE.RenderTarget][] };
  /** Takes the view from `eye` towards `to` beside the game's own picture, without the air, the grass and the marks of play. `who` are people and animals. Nothing is built anew for it, so play goes on. */
  async sketch(eye: [number, number, number], to: [number, number, number], who: THREE.Object3D[], soil: THREE.Object3D[], hide: THREE.Object3D[], tall: number): Promise<Shot> {
    const r = this.renderer, { w, h } = SHOT, k = (this.sketcher ??= (() => {
      const cam = new THREE.PerspectiveCamera(LENS, w / h, 0.3, 900), views = [0, 1, 2].map(() => { const v = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType }); v.depthTexture = new THREE.DepthTexture(w, h); return v; }), uv = T.uv(), far = (v: THREE.RenderTarget) => { const d = T.texture(v.depthTexture!, uv).r; return T.select(d.greaterThanEqual(0.999999), T.float(0), T.perspectiveDepthToViewZ(d, T.float(cam.near), T.float(cam.far)).negate()); };
      const quad = (node: any, type: THREE.TextureDataType): [THREE.QuadMesh, THREE.RenderTarget] => { const m = new THREE.NodeMaterial(); m.fragmentNode = node; m.depthTest = m.depthWrite = false; return [new THREE.QuadMesh(m), new THREE.RenderTarget(w, h, { type, depthBuffer: false })]; };
      return { cam, views, quads: [quad(T.renderOutput(T.vec4(T.texture(views[0]!.texture, uv).rgb, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace), THREE.UnsignedByteType), quad(T.vec4(far(views[0]!), far(views[1]!), far(views[2]!), 1), THREE.FloatType)] };
    })());
    k.cam.position.set(...eye); k.cam.lookAt(...to); k.cam.updateMatrixWorld(); who.forEach((o) => o.traverse((q) => q.layers.enable(SHOT.who))); soil.forEach((o) => o.layers.enable(SHOT.soil)); this.scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
    const off = [...hide, this.rains, this.snows, this.motes].filter((o) => o.visible); this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (o.visible && m && !Array.isArray(m) && !m.depthTest) off.push(o); }); off.forEach((o) => { o.visible = false; });
    const was = { eye: G.eye.value.clone(), film: G.film.value }, target = r.getRenderTarget(), shade = this.sun.shadow.autoUpdate; G.eye.value.copy(k.cam.position); G.film.value = 1; this.sun.shadow.autoUpdate = false;
    try { [0, SHOT.who, SHOT.soil].forEach((layer, i) => { k.cam.layers.set(layer); r.setRenderTarget(k.views[i]!); r.render(this.scene, k.cam); }); for (const [q, t] of k.quads) { r.setRenderTarget(t); q.render(r); } }
    finally { r.setRenderTarget(target); this.sun.shadow.autoUpdate = shade; G.eye.value.copy(was.eye); G.film.value = was.film; off.forEach((o) => { o.visible = true; }); }
    const [rgb, z] = await Promise.all(k.quads.map(([, t]) => r.readRenderTargetPixelsAsync(t, 0, 0, w, h))) as unknown as [Uint8Array, Float32Array], n = w * h, flip = (r.backend as unknown as { isWebGLBackend?: boolean }).isWebGLBackend, row = (i: number) => (flip ? (h - 1 - ((i / w) | 0)) * w + (i % w) : i), part = (c: number) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = z[row(i) * 4 + c]!; return o; }, col = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const j = row(i) * 4; col[i * 4] = rgb[j]!; col[i * 4 + 1] = rgb[j + 1]!; col[i * 4 + 2] = rgb[j + 2]!; }
    return { w, h, rgb: col, far: part(0), who: part(1), soil: part(2), tan: Math.tan(LENS * Math.PI / 360), tall };
  }
  /** Frames the player and draws. */
  draw(time: number, dt: number, hero: THREE.Vector3) {
    if (this.newly) this.tellRefused();
    if (this.coverMoving) { const d = this.coverTex.image.data as Uint8Array; this.coverMoving = false; for (let i = 0; i < this.cover.length; i++) if (this.cover[i] && this.coverNow[i]! < 1) { this.coverNow[i] = Math.min(1, this.coverNow[i]! + dt * 0.9); d[i] = this.coverNow[i]! * 255; if (this.coverNow[i]! < 1) this.coverMoving = true; } else if (this.coverNow[i] === 1) d[i] = 255; this.coverTex.needsUpdate = true; }
    this.zoom += (this.goal - this.zoom) * Math.min(1, dt * 7); const dt2 = this.turnGoal - this.turn; this.turn += this.steady && !this.pitch ? clamp(dt2 * (1 - Math.exp(-dt * 12)), -dt * 2.1, dt * 2.1) : dt2 * Math.min(1, dt * 8); if (this.fixed) this.fixed = false; else { const oldY = this.focus.y;
      this.focus.lerp(vec(hero.x, hero.y + lerp(1.35, 1, step(3, 9, this.zoom)), hero.z), Math.min(1, dt * 9));
      if (this.steady && !this.pitch && Math.abs(oldY - this.focus.y) < 1.5) this.focus.y = lerp(oldY, this.focus.y, 0.52); if (this.focus.distanceTo(hero) > 25) this.focus.copy(hero); }
    const aim = Math.max(this.pitch || Math.min(LEAN.top, Math.max(LEAN.low, this.baseTilt(this.zoom) + this.lean)), this.deep && !this.pitch ? 52 : 0, this.clearOf()), e = (this.tilt += (aim - this.tilt) * Math.min(1, dt * (this.steady && !this.pitch ? 5 : aim > this.tilt ? 3 : 1.6))) * Math.PI / 180, c = this.camera, j = this.steady ? 0 : this.shake; this.shake = Math.max(0, j - dt * 2.4); c.position.set(this.focus.x + Math.sin(this.turn) * Math.cos(e) * this.zoom, this.focus.y + Math.sin(e) * this.zoom, this.focus.z + Math.cos(this.turn) * Math.cos(e) * this.zoom); c.lookAt(this.focus); { /* tipped below the grass the eye stays where it is and looks up at the sky */ const up = this.pitch || this.deep ? 0 : Math.min(GAZE, Math.max(0, LEAN.low - this.baseTilt(this.zoom) - this.lean)); this.gaze += (up - this.gaze) * Math.min(1, dt * 4); if (this.gaze > 0.01) c.rotateX(this.gaze * Math.PI / 180); } const near = this.sights; this.sightsU.value = near; if (near > 0) { c.position.lerp(this.eye.at, near); c.quaternion.slerp(this.look.setFromEuler(this.tip.set(this.eye.pitch, this.eye.yaw + Math.PI, 0)), near); } c.fov = lerp(LENS, this.eye.lens, near); if (j > 0) { const by = j * lerp(0.5, 0.06, near); c.position.x += (Math.random() - 0.5) * by; c.position.y += (Math.random() - 0.5) * by; } c.near = lerp(Math.max(0.35, this.zoom * 0.08), SIGHTS.near, step(0.5, 0.95, near)); c.far = lerp(this.zoom * 3 + 220, 420, near); c.updateProjectionMatrix(); c.updateMatrixWorld();
    G.film.value = this.pitch || near > 0.3 ? 1 : 0; G.time.value = time; G.eye.value.copy(c.position); /* The place kept clear of grass lies just ahead of the eyes. */ G.hero.value.set(hero.x + Math.sin(this.eye.yaw) * 0.8 * near, hero.y + 1, hero.z + Math.cos(this.eye.yaw) * 0.8 * near); const k = LEVELS[this.level].scale * (this.auto ? this.pacer.scale : 1); if (k !== this.size) { this.size = k; this.resize3d(k); } if (!this.blind) (k < 1 ? this.pipeUp : this.pipe).render();
  }
}
