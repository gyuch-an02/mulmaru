// Everything placed on the land: ruins, buildings, crates, fires, and the people and animals moving among them.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { base } from '../../sim/mix.ts';
import type { Look } from '../../sim/look.ts';
import { crack, type Solid } from '../../sim/walk.ts';
import { deepAt, DEEPS, wayOut, type Deep } from '../../sim/deep.ts';
import { cragsOf, lid } from './cavern.ts';
import { FINDS, BEDS, BUILDS, CROPS, DEEP, FIGHT, FILM, FIRE, ITEMS, MOBS, STORY, TOGETHER, WATER } from '../../sim/data.ts';
import { CABIN, CAVE, type Land } from '../../sim/land.ts';
import { clamp } from '../../sim/rng.ts';
import { TICK_MS } from '../../net/room.ts';
import { lies, type Obj } from '../../sim/sim.ts';
import { animal, dish, gull, Person, trunk, type Actor } from './actors.ts';
import { pooled } from './models.ts';
import { modelOf, roofOf } from './raised.ts';
import { HEARTH, looks, partsOf, worth } from '../../sim/sites.ts';
import { Jolt, SWING, type Feel } from '../blow.ts';
import { Build, Crowd, G, painted, T, THREE, vec, type Copy, fractal, noise } from './shape.ts';
import type { Stage } from './stage.ts';
import { FALL } from './ground.ts';

export interface Seen { x: number; z: number; ry: number; pose: string; aim?: boolean; dry?: boolean; busy: string; held: string; /** what is chosen in the belt, which a tool at work replaces for a while */ own?: string; body: string; head: string; tint: number; look: Look; /** what the hands are on */ holds?: string }
interface Moving { a: Actor; /** the kind of beast */ k?: string; x: number; z: number; ry: number; tx: number; tz: number; try: number; pose: string; busy: string; speed: number; seen: number; hp: number; burn?: boolean; /** the last place heard of, and the even pace that gets there by the next word */ gx?: number; gz?: number; vx?: number; vz?: number; holds?: string; /** a blow of the player's own that it just took */ jolt?: Jolt; /** arrows drawn in it */ shafts?: THREE.Object3D[]; /** it fell to that blow */ fell?: boolean }
const LIGHTS = 5, BLAZES = 8, tmp = vec(0, 0, 0);

/** Soft flames: noise climbing three crossed cards. */
function flameMat() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), u = T.uv(), t = G.time, n = fractal(T.vec3(u.x.mul(2.4).add(T.positionWorld.x), u.y.mul(1.7).sub(t.mul(1.7)), t.mul(0.5)), 2), a = T.smoothstep(0.46, 0.08, u.x.sub(0.5).add(n.mul(0.3).mul(u.y)).abs().div(T.float(1.02).sub(u.y).max(0.02).pow(0.62))).mul(T.smoothstep(1, 0.4, u.y.add(n.mul(0.5)))).mul(T.smoothstep(0, 0.1, u.y)); m.colorNode = T.mix(T.color('#ff5a14'), T.color('#ffd98a'), T.smoothstep(0.3, 0.95, a.add(T.float(0.35).sub(u.y.mul(0.45))))).mul(2.6); m.opacityNode = a; return m; }
function smokeMat(day = '#d9d2c6', night = '#59606e', thick = 0.2) { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, /* the sheets turn to the eye with their backs */ side: THREE.DoubleSide }), o = T.attribute('off', 'vec2'), k = T.fract(G.time.mul(0.13).add(o.x)), base = T.modelWorldMatrix.mul(T.vec4(0, 0, 0, 1)).xyz, side = T.cross(T.normalize(G.eye.sub(base)), T.vec3(0, 1, 0)).normalize(), up = T.cross(side, T.normalize(G.eye.sub(base))).normalize(), s = k.mul(1.5).add(0.35); m.vertexNode = T.cameraProjectionMatrix.mul(T.cameraViewMatrix).mul(T.vec4(base.add(T.vec3(k.mul(k).mul(2.6).mul(G.wind).add(T.sin(k.mul(7).add(o.y.mul(9))).mul(0.18)), k.mul(4.6).add(0.9), 0)).add(side.mul(T.positionGeometry.x.mul(s))).add(up.mul(T.positionGeometry.y.mul(s))), 1)); const r = T.uv().sub(0.5).length().mul(2), n = noise(T.vec3(T.uv().mul(3), G.time.mul(0.3).add(o.y.mul(20)))); m.colorNode = T.mix(T.color(day), T.color(night), G.night); m.opacityNode = T.smoothstep(1, 0.1, r.add(n.mul(0.4))).mul(T.sin(k.mul(3.14))).mul(thick); return m; }

/** Firelight behind a window: it flickers and carries in the dark. */
function glowMat() { const m = new THREE.MeshBasicNodeMaterial(), a = T.attribute('ia', 'vec4'), b = T.attribute('ib', 'vec4'), g = T.positionGeometry; m.positionNode = T.vec3(g.x.mul(b.x).add(g.z.mul(b.y)), g.y, g.z.mul(b.x).sub(g.x.mul(b.y))).mul(a.w).add(a.xyz); m.colorNode = T.color('#ff9a3f').mul(T.attribute('tone', 'vec4').r).mul(T.mix(T.float(1.5), T.float(2.6), G.night)).mul(T.sin(G.time.mul(9)).mul(T.sin(G.time.mul(5.3))).mul(0.08).add(1)); return m; }
/** Chimney top and doorstep of a cabin, in its own axes. */
const CHIMNEY = { x: CABIN.w * 0.55, y: 3.1, z: -CABIN.d * 0.45 }, STEP = { y: 1.5, z: CABIN.d + 0.7 };

const ARROW = new THREE.CylinderGeometry(0.014, 0.014, 0.8, 5).rotateX(Math.PI / 2);
/** An arrow in a body: the shaft from the skin out and three feathers at its end, flying towards +z. */
const SHAFT = mergeGeometries([new THREE.CylinderGeometry(0.013, 0.013, 0.62, 5).rotateX(Math.PI / 2).translate(0, 0, -0.26), ...[0, 2.1, 4.2].map((a) => new THREE.BoxGeometry(0.004, 0.07, 0.17).translate(0, 0.035, -0.47).rotateZ(a))])!;
/** What flies off a body that is shot: drops of blood and tufts, how many, how fast and how long; `most` arrows are drawn in one body. */
const HIT = { drops: 13, tufts: 7, speed: 3.4, life: 0.55, mist: 0.5, crit: 1.5, most: 6, hum: 0.5, feels: 700 };
const SHAFT_MAT = new THREE.MeshStandardMaterial({ color: '#b39a78', roughness: 0.9 });
const PEBBLE = new THREE.DodecahedronGeometry(0.07);
const FLASH = new THREE.ConeGeometry(0.13, 0.7, 7).rotateX(-Math.PI / 2).translate(0, 0, 0.2), STREAK = new THREE.CylinderGeometry(0.012, 0.012, 1, 4).rotateX(Math.PI / 2).translate(0, 0, 0.5);
/** A soft round puff, dark at no edge. */
const puff = () => { const n = 32, d = new Uint8Array(n * n * 4).fill(255); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 16; d[i * 4 + 3] = 255 * clamp(1 - r) ** 1.6; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
let soft: THREE.DataTexture | null = null;
/** Two prints of a foot in the dust: toes ahead. */
const print = () => { const b = new Build(2), dab = (r: number, x: number, z: number, l = 1) => b.add(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2), '#2e251c', { p: [x, 0, z], s: [1, 1, l], vary: 0 }); for (const s of [-1, 1]) { const z = s * 0.3; dab(0.1, s * 0.13, z, 1.15); for (const q of [-1, 0, 1]) dab(0.042, s * 0.13 + q * 0.075, z + 0.16 - Math.abs(q) * 0.03, 1.3); } return b.geo(); };
/** Tracks last this many seconds, and one is left every so many metres. */
const TRACK = { lasts: 110, step: 0.95, most: 260 };
const blot = () => new Build(3).add(new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), '#5a1512', { s: [1, 1, 0.7], vary: 0 }).add(new THREE.CircleGeometry(0.4, 9).rotateX(-Math.PI / 2), '#5a1512', { p: [1.2, 0, 0.5], vary: 0 }).geo();

/** Metres: how far off placed things are drawn, and how far the player walks before that is worked out anew. */
const SHOWN = 240, REDRAW = 20;
export class Things {
  private gulls = [...Array(7)].map(gull); private flock = { x: 1e9, z: 0 };
  private crowds = new Map<string, Crowd>(); objs = new Map<number, Obj>(); dirty = true; hero = new Person(); private friends = new Map<string, Moving & { a: Person }>(); private mobs = new Map<number, Moving>(); private lying = new Map<number, { a: Actor; up: number; /** a trunk shows once its tree is down */ from: number }>(); /** What is being carried now, by number, with how many hands. */ private loads = new Map<number, number>(); dog = animal('dog'); private dogAt: Moving; private flames: THREE.Group[] = []; /** smoke by itself: of wood that smoulders, and of sulphur */ private plumes: { m: THREE.Mesh; of: 'wood' | 'sulfur' }[] = []; /** flames that go along with something: beasts alight, arrows */ private blazes: THREE.Group[] = []; private lamps: THREE.PointLight[] = []; ghost: { k: string; mesh: THREE.Mesh; ok: any } | null = null; private inside = false; private beam: THREE.Mesh; private beamI = T.uniform(0); private glow: THREE.Mesh;
  /** The hour of the island, told by the game. */
  hour = 0;
  /** How bright the keeper's lamp burns: 0 dark, 1 lit. */
  beamAt = 0;
  constructor(private land: Land, private stage: Stage) {
    const { scene } = stage; for (const k of ['crate', 'barrel', 'suitcase', 'cupboard', 'toolbox', 'hiker', 'driftwood', 'net', 'bottle', 'sailcloth', 'bundle', 'lost', ...Object.keys(BUILDS), 'hut_roof', /* whatever else is picked is drawn with one of these surfaces, so nothing is built during play */ 'leanto__sail-0-0', 'hut_roof__sail-log-plank-0-0', 'hearth', 'hides', 'rainwater', 'cabin', 'cabin_roof', 'stove', 'cot', 'wreck', 'icewreck', 'tower', 'mine', 'camp', 'bones', 'cave', 'cave_roof', 'crag0', 'crag1', 'crag2', ...DEEPS.map((d) => `floor_${d.id}`), 'spire', 'spire_ice', 'gravel', 'crack', 'crack_lit', 'pool', 'mound', 'arrow', 'iron_arrow', 'boat', 'ferry', 'meteor', 'struck', 'vent', 'vent_bare', 'whale', 'sheet', 'lens', 'oil', 'ship_f', 'ship_a', ...Object.keys(CROPS).flatMap((k) => [0, 1, 2, 3].map((i) => `${k}_${i}`))]) this.crowd(k, k === 'driftwood' ? 160 : /^(crag|spire|gravel)/.test(k) ? 420 : 90); this.crowds.set('cabin_glow', new Crowd(modelOf('cabin_glow').make(7).geo(), glowMat(), 12, scene));
    const fm = flameMat(), sm = smokeMat(), plane = new THREE.PlaneGeometry(0.95, 1.45).translate(0, 0.72, 0), sg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); sg.setIndex(q.index); sg.setAttribute('position', q.attributes.position!); sg.setAttribute('uv', q.attributes.uv!); sg.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array([...Array(9)].flatMap((_, i) => [i / 9, (i * 0.37) % 1])), 2)); sg.instanceCount = 9;
    for (let i = 0; i < LIGHTS; i++) { const g = new THREE.Group(); for (let j = 0; j < 3; j++) { const f = new THREE.Mesh(plane, fm); f.rotation.y = j * Math.PI / 3; f.renderOrder = 4; g.add(f); } const s = new THREE.Mesh(sg, sm); s.frustumCulled = false; s.renderOrder = 5; g.add(s); g.visible = false; scene.add(g); this.flames.push(g); }
    const thick = smokeMat('#ddd08a', '#6f6a48', 0.42), reek = smokeMat('#6d6863', '#3b3d42', 0.34); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(sg, i ? thick : reek); m.frustumCulled = m.visible = false; m.renderOrder = 5; scene.add(m); this.plumes.push({ m, of: i ? 'sulfur' : 'wood' }); }
    for (let i = 0; i < BLAZES; i++) { const g = new THREE.Group(); for (let j = 0; j < 3; j++) { const f = new THREE.Mesh(plane, fm); f.rotation.y = j * Math.PI / 3; f.renderOrder = 4; g.add(f); } g.visible = false; scene.add(g); this.blazes.push(g); }
    for (let i = 0; i < LIGHTS + 1; i++) { const l = new THREE.PointLight('#ffa35c', 0, 17, 1.35); scene.add(l); this.lamps.push(l); } scene.add(this.hero.root, this.dog.root, ...this.gulls.map((g) => g.root), this.dark); this.dark.frustumCulled = this.dark.visible = false; this.dogAt = { a: this.dog, x: 0, z: 0, ry: 0, tx: 0, tz: 0, try: 0, pose: 'sit', busy: '', speed: 0, seen: 0, hp: 1 };
    const bm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), along = T.positionGeometry.z.div(60); bm.colorNode = T.color('#ffe2a8').mul(0.75); bm.opacityNode = along.oneMinus().max(0).pow(2.2).mul(T.normalView.z.abs().pow(2.4)).mul(this.beamI).mul(0.5); this.beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 0.7, 60, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, 30), bm); this.beam.frustumCulled = false; const gm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), face = T.normalView.z.abs(); gm.colorNode = T.color('#ffd98c').mul(3); gm.opacityNode = face.pow(3).mul(this.beamI); this.glow = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14), gm); scene.add(this.beam, this.glow); /* stains and tracks lie ready, so the first one is not a hitch */ this.stains(0); this.trail(0);
  }
  // ponytail: a look once built stays for the visit; drop the unused ones if people rebuild hundreds of times.
  private crowd(name: string, max = 40) { const m = modelOf(name); this.crowds.set(name, new Crowd(m.make(7).geo(), painted(m.mat), max, this.stage.scene)); }
  /** What only the page places: the trader and the boat drawn up behind. */
  get berth(): Solid[] { const q = this.seller; if (!q) return []; const x = q.x - Math.sin(q.ry) * q.sea, z = q.z - Math.cos(q.ry) * q.sea, a = q.ry + 1.25, c = Math.cos(a) * 1.5, s = Math.sin(a) * 1.5; return [[x + c, z - s, x - c, z + s, 0.8], [q.x, q.z, q.x, q.z, 0.28]]; }

  /** Darkness over the rock of the deep cave the player is in. */
  private dark = new THREE.Mesh(lid(DEEPS[0]!), new THREE.MeshBasicMaterial({ color: '#000' })); private under_: Deep | null = null;
  private darken(d: Deep | null) { if (d !== this.under_ && d) { this.dark.geometry.dispose(); this.dark.geometry = lid(d); this.dark.position.set(d.x, DEEP.floor, d.z); } this.under_ = d; this.dark.visible = !!d; }
  /** Where the player stood when things were last laid out: only what is near that spot is drawn. */
  private laid = { x: 1e9, z: 1e9 };
  private layout(hx: number, hz: number) {
    const L = new Map<string, Copy[]>(), put = (k: string, o: { x: number; z: number; ry: number }, dy = 0, s = 1, lift = 0, tint = 1) => { if (!L.has(k)) L.set(k, []); L.get(k)!.push({ x: o.x, z: o.z, ry: o.ry, y: this.land.at(o.x, o.z) + dy + lift, s, tint }); }, near = (o: { x: number; z: number }) => Math.hypot(o.x - hx, o.z - hz) < SHOWN, live = new Set<number>(), lain = new Map<string, number>();
    for (const p of this.land.places) if (near(p)) { put(p.kind, p, p.kind === 'wreck' ? -0.75 : p.kind === 'icewreck' ? -1.1 : -0.02); if (p.kind === 'cabin' && !this.within(p, hx, hz, CABIN.w + 0.25, CABIN.d + 0.35)) { put('cabin_roof', p); if ([...this.objs.values()].some((o) => o.k === 'stove' && o.lit && Math.hypot(o.x - p.x, o.z - p.z) < 3)) put('cabin_glow', p); } if (p.kind === 'cave' && !this.within(p, hx, hz, CAVE.w + 0.3, CAVE.d + 0.4)) put('cave_roof', p); }
    const deep = deepAt(hx, hz); this.darken(deep); if (deep) { put(`floor_${deep.id}`, { x: deep.x, z: deep.z, ry: 0 }, 0.02); const o = wayOut(deep); put('crack_lit', { x: o.x - Math.sin(o.ry) * 0.45, z: o.z - Math.cos(o.ry) * 0.45, ry: o.ry }); for (const c of cragsOf(deep)) if (Math.hypot(c.x - hx, c.z - hz) < 60) put(c.k, c, c.y, c.s, 0, c.tint); } else for (const d of DEEPS) { const c = crack(this.land, d.id); if (c && near(c)) put('crack', c); }
    if (this.seller) { const q = this.seller, off = q.sea; put('ferry', { x: q.x - Math.sin(q.ry) * off, z: q.z - Math.cos(q.ry) * off, ry: q.ry + 1.25 }, Math.max(-0.08, G.sea.value - this.land.at(q.x - Math.sin(q.ry) * off, q.z - Math.cos(q.ry) * off) - 0.3)); }
    for (const o of this.objs.values()) { if (!near(o)) continue; const indoor = this.land.places.some((p) => p.kind === 'cabin' && Math.hypot(p.x - o.x, p.z - o.z) < 3.3) || (o.k !== 'hut' && [...this.objs.values()].some((h) => h.k === 'hut' && Math.hypot(h.x - o.x, h.z - o.z) < 2.6)), up = indoor ? 0.11 : 0;
      if (o.k === 'cache' || o.k === 'wash') put(o.v!, o, o.k === 'wash' && this.land.at(o.x, o.z) < 0 ? -this.land.at(o.x, o.z) - 0.1 : 0, 1, up); else if (o.k === 'pack') put(o.v!, o, 0, 1, up); else if (o.k === 'tale') { if (o.v === 'ship') { const a = Math.atan2(o.x, o.z), far = { x: o.x + Math.sin(a) * FILM.anchor, z: o.z + Math.cos(a) * FILM.anchor, ry: a + 1.9 }; for (const k of ['ship_f', 'ship_a']) put(k, far, -this.land.at(far.x, far.z) - FILM.draught); put('boat', { x: o.x, z: o.z, ry: a + 1.3 }, Math.max(0, -this.land.at(o.x, o.z) - 0.1)); } else if (o.v !== 'north') put(STORY.find((b) => b.id === o.v)?.part === 'lens' ? 'lens' : o.v === 'bones' ? 'oil' : 'sheet', o, 0, 1, up); } else if (o.k === 'shot') put(base(o.v!), o, 0.02); else if (o.k === 'plot') { const dry = o.dry ? 1.35 : 0.8; put('plot', o, 0, 1, up, dry); if (o.v) put(`${o.v}_${(o.n ?? 0) >= 1 ? 3 : Math.floor((o.n ?? 0) * 3)}`, o, 0.02, 1, up, o.dry ? 1.12 : 1); } else if (o.k === 'corpse' || o.k === 'trunk') { live.add(o.id); if (!this.lying.has(o.id)) { const wood = o.k === 'trunk', a = wood ? trunk() : animal(o.v!); a.root.rotation.set(0, o.ry, wood ? 0 : 1.45, 'YXZ'); a.root.position.set(o.x, this.land.floor(o.x, o.z) + 0.16, o.z); this.stage.scene.add(a.root); a.update(0, 1, { speed: 0, pose: 'x', busy: '' }); this.lying.set(o.id, { a, up: 0, from: wood && this.settled ? performance.now() + FALL.down + FALL.lie * 0.6 : 0 }); } } else if (FINDS[o.k]) { const k = o.k === 'vent' && !o.n ? 'vent_bare' : o.k, i = lain.get(k) ?? 0; lain.set(k, i + 1); this.lay(k, i, o, FINDS[o.k]!.r + 0.5); } else if (this.crowds.has(o.k)) { const trial = this.trial?.id === o.id ? this.trial : null, of = trial?.of ?? o.of; put(o.home ? `hearth__${partsOf(this.objs.get(o.home) ?? { k: 'hut' })[HEARTH.seat]!.replace(/^0$/, 'stone')}` : looks(o.k, of), o, o.k === 'trap' ? 0.1 : 0, 1, up); if (o.k === 'hut' && (trial?.roof || !this.within(o, hx, hz, 2.45, 2.1))) put(roofOf({ k: o.k, of }), o); if (o.k === 'rack' && o.hold) put('hides', o); if (o.k === 'catcher' && (o.n ?? 0) >= 1) { const { y, r } = pooled(o.n! / worth(o.k, o.of).holds); put('rainwater', o, y, r, up); } } }
    for (const [k, l] of this.lain) l.slice(lain.get(k) ?? 0).forEach((c) => c.set([])); this.settled = true; for (const [id, { a }] of this.lying) if (!live.has(id)) { this.stage.scene.remove(a.root); this.lying.delete(id); } for (const k of L.keys()) if (k.includes('__') && !this.crowds.has(k)) this.crowd(k); for (const [k, c] of this.crowds) c.set(L.get(k) ?? []);
  }
  /** Large finds lie along the slope they are on, so each is drawn by itself: turned about its own place. */
  private lain = new Map<string, Crowd[]>();
  private lay(kind: string, i: number, o: { x: number; z: number; ry: number }, r: number) {
    let l = this.lain.get(kind); if (!l) this.lain.set(kind, (l = [])); const from = this.crowds.get(kind)!.mesh, c = (l[i] ??= new Crowd(from.geometry, from.material as THREE.Material, 1, this.stage.scene)), m = c.mesh, { x, z } = o, at = (a: number, b: number) => this.land.at(x + a, z + b), y = (at(r, 0) + at(-r, 0) + at(0, r) + at(0, -r)) / 4;
    c.set([{ x, z, y, ry: o.ry, s: 1 }]); m.quaternion.setFromUnitVectors(vec(0, 1, 0), vec((at(-r, 0) - at(r, 0)) / (2 * r), 1, (at(0, -r) - at(0, r)) / (2 * r)).normalize()); m.position.copy(vec(x, y, z).sub(vec(x, y, z).applyQuaternion(m.quaternion)));
  }
  private settled = false;
  /** What people carry between them: number, place, way it points, how many hands. */
  haul(list: readonly (readonly [number, number, number, number, number])[]) { this.loads.clear(); for (const [id, x, z, ry, n] of list) { this.loads.set(id, n); const o = this.objs.get(id); if (o) { o.x = x; o.z = z; o.ry = ry; } } }
  /** Things too heavy for a pack follow the hands on them: one end up when dragged, off the ground between two. */
  private bear(dt: number) {
    const now = performance.now(); for (const [id, l] of this.lying) {
      const o = this.objs.get(id)!, p = l.a.root.position, r = l.a.root.rotation, n = this.loads.get(id) ?? 0, wood = o.k === 'trunk', k = Math.min(1, dt * 9); l.a.root.visible = now >= l.from; if (!n && l.up < 0.001 && Math.hypot(o.x - p.x, o.z - p.z) < 0.002) { if (!wood) continue; }
      if (Math.hypot(o.x - p.x, o.z - p.z) > 8) { p.x = o.x; p.z = o.z; } p.x += (o.x - p.x) * k; p.z += (o.z - p.z) * k; if (wood && Math.cos(o.ry - r.y) < -0.7) r.y += Math.PI; /* the other end is taken up: the wood itself lies still */ r.y += (((o.ry - r.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k; l.up += ((n > 1 ? 1 : n ? 0.45 : 0) - l.up) * Math.min(1, dt * 7);
      if (!wood) { p.y = this.land.floor(p.x, p.z) + 0.16 + l.up * TOGETHER.load.lift * 0.85; continue; } const s = Math.sin(r.y) * 1.25, c = Math.cos(r.y) * 1.25, f = this.land.floor(p.x + s, p.z + c) + 0.17 + (n > 1 ? l.up * TOGETHER.load.lift : l.up / 0.45 * 0.5), b = this.land.floor(p.x - s, p.z - c) + 0.13 + (n > 1 ? l.up * TOGETHER.load.lift : 0); p.y = (f + b) / 2; r.x = -Math.atan2(f - b, 2.5);
    }
  }
  private seller: { x: number; z: number; ry: number; sea: number; a: Person } | null = null;
  /** The ferryman on the shore with his boat behind him, or nobody. */
  ferryman(t: { x: number; z: number; ry: number } | null) {
    if (!t === !this.seller) return; this.dirty = true; if (!t) { this.stage.scene.remove(this.seller!.a.root); this.seller = null; return; } let sea = 6, way = t.ry; /* The boat is drawn up on the sand towards the water, whichever way the shore bends. */ find: for (let d = 3; d < 26; d += 0.5) for (let q = 0; q < 24; q++) { const a = t.ry + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * Math.PI / 12; if (this.land.depth(t.x - Math.sin(a) * d, t.z - Math.cos(a) * d, G.sea.value) > 0.14) { sea = d; way = a; break find; } }
    const a = new Person(); a.dress({ tint: 3, body: 'raincoat', head: 'palm_hat' }); a.hold('lantern'); this.stage.scene.add(a.root); a.root.position.set(t.x, this.land.floor(t.x, t.z), t.z); a.root.rotation.y = t.ry; this.seller = { x: t.x, z: t.z, ry: way, sea: Math.min(sea + 1, 5), a };
  }
  private flying: { m: THREE.Mesh; x: number; z: number; y: number; dx: number; dz: number; left: number; far: number; rise: number; stone?: boolean; flame?: boolean }[] = []; private marks: { x: number; z: number; at: number; s: number }[] = []; private falling: { m: THREE.Mesh; x: number; z: number; y: number; t: number } | null = null; private stain: Crowd | null = null;
  /** An arrow in the air, as the simulation flies it. */
  shoot(x: number, z: number, ry: number, far: number, rise = 0, flame = false) { const m = new THREE.Mesh(ARROW, new THREE.MeshStandardMaterial({ color: '#8a745a' })); m.rotation.order = 'YXZ'; m.rotation.set(0, ry, 0); this.stage.scene.add(m); this.flying.push({ m, x, z, rise, y: this.floor(x, z) + 1.35, dx: Math.sin(ry), dz: Math.cos(ry), left: far, far, flame }); }
  /** A round from the rifle: a flash at the muzzle, a puff of smoke and a streak that is gone at once. */
  fire(x: number, z: number, ry: number, far: number, rise = 0) {
    const s = Math.sin(ry), c = Math.cos(ry), y = this.floor(x, z) + 1.42, add = (g: THREE.BufferGeometry, col: string, glow: number, life: number, o: number) => { const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(glow), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }), m = new THREE.Mesh(g, mat); m.rotation.set(-Math.atan(rise), ry, 0, 'YXZ'); m.position.set(x + s * 1.1, y + rise * 1.1, z + c * 1.1); this.stage.scene.add(m); this.puffs.push({ m, mat, t: 0, life, o, rise: 0 }); return m; };
    add(FLASH, '#ffd28a', 5, 0.07, 1); add(STREAK, '#ffe9c0', 2.5, 0.09, 0.8).scale.z = far * 0.6; soft ??= puff(); for (let i = 0; i < 6; i++) { const mat = new THREE.SpriteMaterial({ map: soft, color: '#d8d2c6', transparent: true, depthWrite: false }), m = new THREE.Sprite(mat); m.position.set(x + s * (1.2 + i * 0.2) + (Math.random() - 0.5) * 0.15, y + rise * (1.2 + i * 0.2) + (Math.random() - 0.5) * 0.12, z + c * (1.2 + i * 0.2)); m.scale.setScalar(0.35 + i * 0.09); this.stage.scene.add(m); this.puffs.push({ m, mat, t: 0, life: 0.8 + i * 0.18, o: 0.34, rise: 0.35 }); }
  }
  private puffs: { m: THREE.Object3D; mat: THREE.Material; t: number; life: number; o: number; rise: number; /** flies and falls */ v?: THREE.Vector3 }[] = [];
  /** Arrows that stand in a body and still hum. */
  private shafts: { m: THREE.Object3D; t: number }[] = [];
  /** A shot meets a body, flying along `ry`: blood and hair burst from the spot, and an arrow stays in the skin and goes along with it. */
  pierce(id: number, k: string, x: number, z: number, ry: number, crit: boolean) {
    const mob = this.mobs.get(id), size = mob ? MOBS[mob.k!]!.size : 1, dir = vec(Math.sin(ry), 0, Math.cos(ry)), at = vec(mob?.a.root.position.x ?? x, (mob?.a.root.position.y ?? this.floor(x, z)) + size * 0.72, mob?.a.root.position.z ?? z), stone = k === 'stone';
    if (mob) {
      mob.a.root.updateWorldMatrix(true, true); let skin: THREE.SkinnedMesh | null = null;
      mob.a.root.traverse((o) => { if (!skin && (o as THREE.SkinnedMesh).isSkinnedMesh) skin = o as THREE.SkinnedMesh; }); const body = skin as THREE.SkinnedMesh | null;
      if (body) { /* the first skin the arrow meets, told from some hundred points of it: asking every triangle took 30 ms */ const count = body.geometry.attributes.position!.count, step = Math.max(1, Math.floor(count / HIT.feels)), v = vec(0, 0, 0); let front = Infinity; for (let i = 0; i < count; i += step) { body.localToWorld(body.getVertexPosition(i, v)).sub(at); const along = v.dot(dir); if (along < front && Math.hypot(v.x - dir.x * along, v.y, v.z - dir.z * along) < size * 0.14) front = along; } at.addScaledVector(dir, front < Infinity ? front : -size * 0.3);
        if (!stone && k !== 'round') { const near = body.skeleton.bones.map((b) => [b, b.getWorldPosition(vec(0, 0, 0)).distanceTo(at)] as const).sort((a, b) => a[1] - b[1])[0]![0], m = new THREE.Mesh(SHAFT, SHAFT_MAT); m.castShadow = true; m.rotation.set(0.12, ry, 0, 'YXZ'); m.position.copy(at).addScaledVector(dir, 0.04); this.stage.scene.add(m); near.attach(m); const mine = (mob.shafts ??= []); mine.push(m); if (mine.length > HIT.most) mine.shift()!.removeFromParent(); this.shafts.push({ m, t: 0 }); } }
    }
    soft ??= puff(); const much = crit ? HIT.crit : 1, fly = (col: string, s: number, life: number, o: number, v?: THREE.Vector3) => { const mat = new THREE.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false }), m = new THREE.Sprite(mat); m.position.copy(at); m.scale.setScalar(s); this.stage.scene.add(m); this.puffs.push({ m, mat, t: 0, life, o, rise: v ? 0 : 0.25, v }); };
    const out = (back: number) => dir.clone().multiplyScalar(back * (0.4 + Math.random())).add(vec((Math.random() - 0.5) * 1.5, 0.5 + Math.random() * 0.8, (Math.random() - 0.5) * 1.5)).multiplyScalar(HIT.speed * (0.5 + Math.random() * 0.6));
    fly('#cfc4b2', 0.55 * size, 0.28, 0.75); if (!stone) for (let i = 0; i < 2; i++) fly('#6d0f0c', HIT.mist * size * much, 0.45, 0.7);
    if (!stone) for (let i = 0; i < HIT.drops * much; i++) fly('#5a0806', 0.07 + Math.random() * 0.09, HIT.life * (0.7 + Math.random() * 0.6), 1, out(-0.8)); for (let i = 0; i < HIT.tufts; i++) fly('#8d7a62', 0.08 + Math.random() * 0.08, HIT.life * 1.3, 0.8, out(-0.5).multiplyScalar(0.6));
  }
  /** The rifle kicks a friend's shoulder. */
  kickOf(id: string) { const f = this.friends.get(id); if (f) f.a.kick = 1; }
  /** A stone thrown from the hand. */
  hurl(x: number, z: number, ry: number, far: number) { this.shoot(x, z, ry, far); const f = this.flying[this.flying.length - 1]!; f.m.geometry = PEBBLE; f.stone = true; }
  /** An animal the player hit stands still until the weapon arrives. */
  brace(id: number, secs: number) { const m = this.mobs.get(id); if (m) { const lag = m.jolt?.lag ?? 0; (m.jolt = new Jolt(secs)).lag = lag; } }
  /** It dies of the blow that is on its way: true if its body must wait for that. */
  falls(x: number, z: number) { const m = [...this.mobs.values()].find((q) => q.jolt?.still && !q.fell && Math.hypot(q.tx - x, q.tz - z) < 2); if (m) m.fell = true; return !!m; }
  /** Those that fell and have stood long enough are gone; true when none is left standing. */
  clear() { let none = true; for (const [id, m] of this.mobs) if (m.fell) { if (m.jolt!.still) none = false; else { this.stage.scene.remove(m.a.root); this.mobs.delete(id); } } return none; }
  /** The weapon met it, coming from there. */
  jolt(id: number, x: number, z: number, f: (size: number, gone: boolean) => Feel) { const m = this.mobs.get(id), q = f(m ? MOBS[m.k!]!.size : 1, !m || !!m.fell); if (m?.fell) m.pose = 'hurt'; if (m) (m.jolt ??= new Jolt(0)).land(q, Math.atan2(m.x - x, m.z - z)); return q; }
  /** An arrow stops where it struck. */
  strike(x: number, z: number) { const f = this.flying.find((q) => Math.hypot(q.x - x, q.z - z) < 5); if (f) f.left = 0; }
  /** A stain on the ground that dries away. */
  bleed(x: number, z: number, now: number) { this.marks.push({ x, z, at: now, s: 0.12 + Math.random() * 0.16 }); if (this.marks.length > 80) this.marks.shift(); this.stains(now); }
  private stains(now: number) { this.stain ??= new Crowd(blot(), painted({ snow: 0, rough: 0.4, grain: 0 }), 80, this.stage.scene, false); this.marks = this.marks.filter((q) => now - q.at < 150); this.stain.set(this.marks.map((q) => ({ x: q.x, z: q.z, y: this.floor(q.x, q.z) + 0.03, ry: q.at * 7, s: q.s * clamp((150 - now + q.at) / 30) }))); }
  private steps: { x: number; z: number; ry: number; at: number; s: number; k: number }[] = []; private track: Crowd | null = null; private last = new Map<number, { x: number; z: number }>(); /** How much longer tracks can be read, for a practised eye. */ reads = 1;
  /** Beasts leave tracks behind them on dry ground. */
  private trail(now: number) {
    for (const [id, m] of this.mobs) { const q = this.last.get(id), d = q ? Math.hypot(m.x - q.x, m.z - q.z) : 9, size = MOBS[m.k!]!.size; if (d < TRACK.step) continue; this.last.set(id, { x: m.x, z: m.z }); if (d > 6 || this.land.at(m.x, m.z) < 0.15) continue; this.steps.push({ x: m.x, z: m.z, ry: m.ry, at: now, s: size, k: 1 }); }
    for (const id of this.last.keys()) if (!this.mobs.has(id)) this.last.delete(id); const life = TRACK.lasts * this.reads; this.steps = this.steps.filter((q) => now - q.at < life).slice(-TRACK.most); this.track ??= new Crowd(print(), painted({ snow: 0, rough: 1, grain: 0 }), TRACK.most, this.stage.scene, false); this.track.set(this.steps.map((q) => ({ x: q.x, z: q.z, y: this.floor(q.x, q.z) + 0.025, ry: q.ry, s: q.s * clamp((life - now + q.at) / 12) })));
  }
  private pots = new Map<string, THREE.Object3D>();
  /** What cooks on the fires: raw until it is done, against the stones of a campfire or along the shelf of a stove. */
  private cooking() {
    const live = new Set<string>(); for (const o of this.objs.values()) o.pans?.forEach((q, i) => {
      const from = q.raw[0]?.[0], k = q.s?.k ?? (q.at === undefined && from && ITEMS[from]!.eat && q.raw.length === 1 ? from : q.k), id = `${o.id}.${i}.${k}`; live.add(id); if (this.pots.has(id)) return; const m = dish(k) as THREE.Mesh, a = i * 2.1 + 0.5, stove = o.k === 'stove', dx = stove ? (i - 1) * 0.42 : Math.sin(a) * 0.52, dz = stove ? 0.3 : Math.cos(a) * 0.52, c = Math.cos(o.ry), s = Math.sin(o.ry);
      m.geometry.computeBoundingBox(); m.position.set(o.x + dx * c + dz * s, this.floor(o.x, o.z) + (stove ? 1.15 : 0.2) + m.geometry.boundingBox!.max.y, o.z - dx * s + dz * c); m.rotation.y = a; this.stage.scene.add(m); this.pots.set(id, m);
    }); for (const [id, m] of this.pots) if (!live.has(id)) { this.stage.scene.remove(m); this.pots.delete(id); }
  }
  /** A light falls out of the sky onto a spot. */
  meteor(x: number, z: number) { const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c4').multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 34, 10, 1, true).translate(0, 17, 0), mat); m.rotation.z = 0.6; m.frustumCulled = false; this.stage.scene.add(m); this.falling = { m, x, z, y: this.land.at(x, z), t: 0 }; }
  private flights(t: number, dt: number) {
    for (const q of [...this.puffs]) { q.t += dt; const k = q.t / q.life; if (k >= 1) { this.stage.scene.remove(q.m); q.mat.dispose(); this.puffs.splice(this.puffs.indexOf(q), 1); continue; } q.mat.opacity = q.o * (1 - k); if (q.v) { q.v.y -= 9.8 * dt; q.m.position.addScaledVector(q.v, dt); } if (q.rise) { q.m.position.y += dt * q.rise; q.m.scale.multiplyScalar(1 + dt * 1.6); } }
    for (const f of [...this.flying]) { const d = Math.min(f.left, FIGHT.arrow.speed * dt); f.left -= d; f.x += f.dx * d; f.z += f.dz * d; const k = 1 - f.left / f.far, g = this.floor(f.x, f.z), y = f.y + (f.far - f.left) * f.rise + Math.sin(k * Math.PI) * f.far * 0.02 - k * k * 1.1 + (f.stone ? Math.sin(k * Math.PI) * 0.9 : 0); f.m.position.set(f.x, Math.max(g + 0.1, y), f.z); f.m.rotation.x = k * 0.2 - Math.atan(f.rise); if (f.left <= 0.01) { this.stage.scene.remove(f.m); this.flying.splice(this.flying.indexOf(f), 1); } }
    for (const q of [...this.shafts]) { q.t += dt; const k = q.t / HIT.hum; if (k >= 1) this.shafts.splice(this.shafts.indexOf(q), 1); q.m.rotateX(Math.cos(q.t * 70) * 0.05 * Math.max(0, 1 - k)); }
    if (t - this.trod > 0.5) { this.trod = t; this.trail(t); }
    if (this.marks.length && t - this.dried > 2) { this.dried = t; this.stains(t); } const q = this.falling; if (q) { q.t += dt; const k = q.t / 2.4, h = Math.max(0, 1 - k) * 190; q.m.position.set(q.x - h * 0.68, q.y + h, q.z); (q.m.material as THREE.MeshBasicMaterial).opacity = k > 1 ? 1 - (k - 1) * 2 : clamp(k * 3); if (k > 1.5) { this.stage.scene.remove(q.m); this.falling = null; } }
    if (this.seller) this.seller.a.update(t, dt, { speed: 0, pose: 'idle', busy: '', wade: 0, floor: this.under });
  }
  private dried = 0; private trod = 0;
  private within(p: { x: number; z: number; ry: number }, x: number, z: number, w: number, d: number) { const c = Math.cos(p.ry), s = Math.sin(p.ry), dx = x - p.x, dz = z - p.z; return Math.abs(dx * c - dz * s) < w && Math.abs(dx * s + dz * c) < d; }
  /** The shelter somebody is about to change, shown as it would become; with its roof on while that is what is picked. */
  private trial: { id: number; of: string[]; roof: boolean } | null = null; try(t: { id: number; of: string[]; roof: boolean } | null) { if (JSON.stringify(t) !== JSON.stringify(this.trial)) { this.trial = t; this.dirty = true; } }
  /** True when the player stands under a cabin or hut roof, which is then lifted away. */
  roofed(x: number, z: number) { return !!deepAt(x, z) || this.land.places.some((p) => p.kind === 'cabin' && this.within(p, x, z, CABIN.w + 0.25, CABIN.d + 0.35)) || this.land.places.some((p) => p.kind === 'cave' && this.within(p, x, z, CAVE.w + 0.3, CAVE.d + 0.4)) || [...this.objs.values()].some((o) => o.k === 'hut' && this.within(o, x, z, 2.45, 2.1)); }
  /** Height of the floor for feet: boards inside a house, else the ground. */
  floor(x: number, z: number) { return this.land.floor(x, z) + (this.roofed(x, z) ? 0.1 : 0); }

  /** Height at which something stands, or floats once the water is deeper than `floats`. */
  stand(x: number, z: number, floats: number, sink = 0.2) { const y = this.floor(x, z), d = this.land.depth(x, z, G.sea.value); return d > floats ? this.land.at(x, z) + d - sink : y; }

  /** Shows a building where it would stand. */
  preview(k: string | null, x = 0, z = 0, ry = 0, ok = true) { if (this.ghost && this.ghost.k !== k) { this.stage.scene.remove(this.ghost.mesh); this.ghost = null; } if (!k) return; if (!this.ghost) { const good = T.uniform(1), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.colorNode = T.mix(T.color('#e0533a'), T.color('#f7edcf'), good).mul(T.normalWorld.y.mul(0.25).add(0.75)); m.opacityNode = T.float(0.55); const mesh = new THREE.Mesh(modelOf(k).make(7).geo(), m); mesh.renderOrder = 7; this.stage.scene.add(mesh); this.ghost = { k, mesh, ok: good }; } this.ghost.mesh.position.set(x, this.land.at(x, z) + 0.02, z); this.ghost.mesh.rotation.y = ry; this.ghost.ok.value = ok ? 1 : 0; }

  people(list: (Seen & { id: string })[]) { const live = new Set<string>(); for (const p of list) { live.add(p.id); let f = this.friends.get(p.id); if (!f) { f = { a: new Person(), x: p.x, z: p.z, ry: p.ry, tx: p.x, tz: p.z, try: p.ry, pose: '', busy: '', speed: 0, seen: 0, hp: 1 }; this.stage.scene.add(f.a.root); this.friends.set(p.id, f); } f.a.dress(p); f.a.hold(p.held, p.own); f.tx = p.x; f.tz = p.z; f.try = p.ry; f.pose = p.pose; f.a.draw = p.aim ? 0.8 : 0; f.a.dry = !!p.dry; f.busy = p.busy; f.holds = p.holds; } for (const [id, f] of this.friends) if (!live.has(id)) { this.stage.scene.remove(f.a.root); this.friends.delete(id); } }
  herd(list: readonly (readonly [number, string, number, number, number, string, number, boolean])[]) { const live = new Set<number>(); for (const [id, k, x, z, ry, mode, hp, burn] of list) { live.add(id); let m = this.mobs.get(id); if (!m) { m = { a: animal(k), k, x, z, ry, tx: x, tz: z, try: ry, pose: '', busy: '', speed: 0, seen: 0, hp: 1 }; this.stage.scene.add(m.a.root); this.mobs.set(id, m); } m.tx = x; m.tz = z; m.try = ry; m.pose = mode; m.hp = hp; m.burn = burn; } for (const [id, m] of this.mobs) if (!live.has(id) && /* one that fell to the player's blow stands until the weapon has met it */ !m.jolt?.still) { this.stage.scene.remove(m.a.root); this.mobs.delete(id); } }
  dogTo(x: number, z: number, ry: number, mode: string) { const d = this.dogAt; if (Math.hypot(d.x - x, d.z - z) > 20) { d.x = x; d.z = z; } d.tx = x; d.tz = z; d.try = ry; d.pose = mode; }
  /** Gulls wheel over the nearest shore by day and leave when it storms. */
  private wheel(t: number, dt: number, hx: number, hz: number) {
    let best: { x: number; z: number } | null = null, d = 150; for (const p of this.land.shore) { const q = Math.hypot(p.x - hx, p.z - hz); if (q < d) { d = q; best = p; } } const out = G.night.value > 0.55 || G.wind.value > 0.85 || !best; if (best) { const k = this.flock.x > 1e8 ? 1 : Math.min(1, dt * 0.25); this.flock.x += (best.x - this.flock.x) * k; this.flock.z += (best.z - this.flock.z) * k; }
    this.gulls.forEach((g, i) => { g.root.visible = !out; if (out) return; const r = 11 + i * 3.1, a = t * (0.3 + (i % 3) * 0.05) * (i % 2 ? 1 : -1) + i * 1.9, s = i % 2 ? 1 : -1, y = 6.5 + (i % 4) * 1.7 + Math.sin(t * 0.4 + i * 2) * 1.6, glide = clamp(Math.sin(t * 0.55 + i * 1.7) * 2 + 0.6), f = Math.sin(t * 8.5 + i * 2) * (1 - glide); g.root.position.set(this.flock.x + Math.cos(a) * r * 1.35, y, this.flock.z + Math.sin(a) * r); g.root.rotation.set(-Math.cos(t * 0.4 + i * 2) * 0.12, Math.atan2(-Math.sin(a) * 1.35 * s, Math.cos(a) * s), -s * 0.34, 'YXZ'); g.wings.forEach((w, k) => { const q = k ? -1 : 1; w.rotation.z = q * (0.16 + f * 0.6); w.children[0]!.rotation.z = q * (-0.3 + Math.sin(t * 8.5 + i * 2 - 0.9) * (1 - glide) * 0.55); }); });
  }
  swingOf(id: string, bow = false) { const f = this.friends.get(id); if (f) f.a.swing = bow ? 1 : 1 - SWING.from; }
  /** A friend rolls or waves. */
  rollOf(id: string) { const f = this.friends.get(id); if (f) f.a.rolling = 1; }
  callOf(id: string) { const f = this.friends.get(id); if (f) f.a.calling = 1; }
  waveOf(id: string) { const f = this.friends.get(id); if (f) f.a.waving = 1; }
  /** Where an animal is drawn now. */
  mobAt(id: number) { return this.mobs.get(id) ?? null; }
  /** Everyone near a spot who belongs in a drawing of it: where they stand, and their bodies. */
  company(x: number, z: number, r: number) { const near = (o: THREE.Object3D) => o.visible && Math.hypot(o.position.x - x, o.position.z - z) < r; return { at: [this.dog, ...[...this.friends.values()].map((f) => f.a)].map((a) => a.root).filter(near), all: [this.hero, this.dog, ...[...this.friends.values()].map((f) => f.a), ...[...this.lying.values()].map((l) => l.a)].map((a) => a.root) }; }
  posOf(id: string) { return this.friends.get(id) ?? null; }
  private glide(m: Moving, t: number, dt: number) { const ox = m.x, oz = m.z, gap = 1.25 * TICK_MS / 1000; if (m.gx !== m.tx || m.gz !== m.tz) { m.gx = m.tx; m.gz = m.tz; m.vx = (m.tx - m.x) / gap; m.vz = (m.tz - m.z) / gap; } const step = Math.hypot(m.vx!, m.vz!) * dt, left = Math.hypot(m.tx - m.x, m.tz - m.z); if (step >= left) { m.x = m.tx; m.z = m.tz; } else { m.x += m.vx! * dt; m.z += m.vz! * dt; } const turn = ((m.try - m.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.ry += turn * Math.min(1, dt * 10); const v = Math.hypot(m.x - ox, m.z - oz) / Math.max(dt, 1e-3); m.speed += (v - m.speed) * Math.min(1, dt * 7); const f = m.a instanceof Person, y = f ? this.stand(m.x, m.z, 1.25) + (m.pose === 'sleep' ? this.bedAt(m.x, m.z) : 0) : this.stand(m.x, m.z, 0.42, 0.42), wade = this.land.depth(m.x, m.z, G.sea.value), p = m.a.root.position; p.set(m.x, m.seen ? p.y + (y - p.y) * Math.min(1, dt * 12) : y, m.z); m.seen = 1; m.a.root.rotation.y = m.ry; const id = f && m.pose === 'down' ? [...this.friends].find(([, q]) => q === m)?.[0] : undefined; m.a.update(t, dt, { speed: m.speed, pose: m.pose, busy: m.busy, wade, floor: this.under, ...(f && { warm: m.pose === 'sit' && [...this.objs.values()].some((o) => o.lit && Math.hypot(o.x - m.x, o.z - m.z) < 3.2), haul: this.hands(m.holds ?? ''), back: !!m.holds && (m.x - ox) * Math.sin(m.ry) + (m.z - oz) * Math.cos(m.ry) < 0, hauled: !!id && (this.mine === id || [...this.friends.values()].some((q) => q.holds === id)) }) }); }
  /** What the player's own hands are on. */
  mine = '';
  /** How a load is held. */
  hands(what: string): '' | 'drag' | 'bear' { return !what ? '' : (this.loads.get(Number(what.slice(1))) ?? 1) > 1 ? 'bear' : 'drag'; }
  /** How high the bed is under someone asleep here. */
  bedAt(x: number, z: number) { for (const o of this.objs.values()) if (BEDS[o.k] && Math.hypot(o.x - x, o.z - z) < 3) for (const s of lies(o)) if (Math.hypot(s.x - x, s.z - z) < 0.3) return s.y; return 0; }
  /** Ground height for planting feet. */
  readonly under = (x: number, z: number) => this.floor(x, z);

  update(t: number, dt: number, hx: number, hz: number, happy: number) {
    const inside = this.roofed(hx, hz); if (inside !== this.inside) { this.inside = inside; this.dirty = true; } G.indoors.value += ((inside ? 1 : 0) - G.indoors.value) * Math.min(1, dt * 6); if (this.dirty || deepAt(hx, hz) !== this.under_ || Math.hypot(hx - this.laid.x, hz - this.laid.z) > REDRAW) { this.layout(hx, hz); this.cooking(); this.dirty = false; this.laid = { x: hx, z: hz }; } this.bear(dt); for (const f of this.friends.values()) this.glide(f, t, dt); for (const m of this.mobs.values()) { const j = m.jolt; if (!j) { this.glide(m, t, dt); continue; } const waits = j.waits > 0, still = j.still, [x, z] = j.step(dt); if (waits) continue; this.glide(m, t - j.lag, still ? 0 : dt); m.a.root.position.x += x; m.a.root.position.z += z; } this.dog.wag = clamp(happy + (this.dogAt.pose === 'run' ? 0.5 : 0)); this.glide(this.dogAt, t, dt); this.wheel(t, dt, hx, hz); this.flights(t, dt);
    const lit = [...this.objs.values()].filter((o) => o.lit).map((o) => ({ o, d: Math.hypot(o.x - hx, o.z - hz) })).sort((a, b) => a.d - b.d).slice(0, LIGHTS), flick = (i: number) => 0.9 + 0.1 * Math.sin(t * 11 + i) * Math.sin(t * 7.3 + i * 2); for (let i = 0; i < LIGHTS; i++) { const f = this.flames[i]!, l = this.lamps[i]!, q = lit[i]; f.visible = !!q && q.d < 130; if (!q || !f.visible) { l.intensity = 0; continue; } const y = this.floor(q.o.x, q.o.z), size = 0.62 + 0.5 * clamp((q.o.fuel ?? 1) / (FIRE.max * 0.4)), stove = q.o.k === 'stove', home = stove && !inside ? this.land.places.find((p) => p.kind === 'cabin' && Math.hypot(p.x - q.o.x, p.z - q.o.z) < 3) : undefined; f.position.set(q.o.x, y + (stove ? 0.2 : 0.1), q.o.z); f.scale.setScalar(stove ? size * 0.5 : size); l.position.set(q.o.x, y + 1.05, q.o.z); l.intensity = (7 + 11 * G.night.value) * size * flick(i);
      // From outside, the fire shows as light on the doorstep and smoke from the chimney.
      const smoke = f.children[3]!; smoke.position.set(0, 0, 0); if (home) { const c = Math.cos(home.ry), s = Math.sin(home.ry), k = f.scale.x; smoke.position.set((home.x + CHIMNEY.x * c + CHIMNEY.z * s - q.o.x) / k, CHIMNEY.y / k, (home.z - CHIMNEY.x * s + CHIMNEY.z * c - q.o.z) / k); l.position.set(home.x + STEP.z * s, y + STEP.y, home.z + STEP.z * c); l.intensity = (16 + 22 * G.night.value) * flick(i); } }
    const lamp = this.lamps[LIGHTS]!; if (this.hero.lamp(tmp)) { lamp.position.copy(tmp); lamp.intensity = (8 + 34 * G.night.value) * flick(9); } else { const f = [...this.friends.values()].find((q) => q.a.lamp(tmp)); lamp.intensity = f ? 30 * flick(9) : 0; if (f) lamp.position.copy(tmp); }
    // Smoke by itself, nearest first, then flames that go along with what burns.
    for (const of of ['wood', 'sulfur'] as const) { const at: { x: number; z: number; y: number }[] = [...this.objs.values()].filter((o) => (of === 'wood' ? o.k === 'struck' : o.k === 'vent' || (o.lit && (o.fume ?? 0) > this.hour))).map((o) => ({ x: o.x, z: o.z, y: this.floor(o.x, o.z) + (o.k === 'struck' ? 0.9 : o.k === 'vent' ? -0.8 : -0.2) })), pool = this.plumes.filter((q) => q.of === of); if (of === 'sulfur') for (const a of [this.hero, ...[...this.friends.values()].map((f) => f.a)]) if (ITEMS[a.glow]?.tool?.fume && a.lamp(tmp)) at.push({ x: tmp.x, z: tmp.z, y: tmp.y - 1.3 }); at.sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz)); pool.forEach(({ m }, i) => { const q = at[i]; m.visible = !!q && Math.hypot(q.x - hx, q.z - hz) < 130; if (q) m.position.set(q.x, q.y, q.z); }); }
    let n = 0; const burn = (x: number, y: number, z: number, s: number) => { const g = this.blazes[n++]; if (g) { g.visible = true; g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 1.7; } }; for (const f of this.flying) if (f.flame) burn(f.x + f.dx * 0.4, f.m.position.y - 0.08, f.z + f.dz * 0.4, 0.42); for (const m of this.mobs.values()) if (m.burn) { const s = MOBS[m.k!]!.size, y = m.a.root.position.y; for (const [d, h, k] of [[-0.35, 0.5, 0.62], [0.1, 0.62, 0.78], [0.5, 0.55, 0.5]] as const) burn(m.x + Math.sin(m.ry) * d * s, y + h * s, m.z + Math.cos(m.ry) * d * s, k * s); } for (let i = n; i < BLAZES; i++) this.blazes[i]!.visible = false;
    // Only the north lamp can burn, and only once someone has lit it.
    const light = this.land.places.find((p) => p.id === 'north')!; this.beamI.value = this.beamAt * Math.max(0.35, G.night.value); this.beam.position.set(light.x, light.y + 16.4, light.z); this.glow.position.copy(this.beam.position); this.beam.rotation.y = t * 0.35; this.beam.visible = this.glow.visible = this.beamAt > 0.01 && Math.hypot(light.x - hx, light.z - hz) < 420;
  }
}
