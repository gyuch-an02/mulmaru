// One session on the island: turns keys into commands, snapshots into pictures and events into sound.
import { count } from '../sim/bag.ts';
import { BUILDS, CROPS, DOG, EVENTS, FIGHT, HOTBAR, ITEMS, MOBS, PROPS, REACH, PARTS, REGIONS, SECONDS_PER_HOUR, STORY, type Recipe } from '../sim/data.ts';
import { CHUNK, landOf, SIZE, type Land } from '../sim/land.ts';
import { clamp, lerp } from '../sim/rng.ts';
import { pace, unpack, World, type Command, type Event, type Mark, type Obj } from '../sim/sim.ts';
import { airTemp, daylight, seaAt, weatherAt, type Weather } from '../sim/weather.ts';
import type { Link } from '../net/link.ts';
import { missing, next, placeOf } from '../sim/story.ts';
import type { Sound } from './audio.ts';
import { clearView, HomeFilm, LampFilm, Opening, type Film } from './films.ts';
import { Ground, LOOK } from './gfx/ground.ts';
import { THREE, vec } from './gfx/shape.ts';
import { ZOOM, type Stage } from './gfx/stage.ts';
import { Things } from './gfx/things.ts';
import { Chart, type Dot, type Quest } from './map.ts';
import { Ui, type Act, type View } from './ui.ts';
import { walk } from './walk.ts';

/** The island as a picture, with or without anyone playing on it. */
export class Scene {
  land: Land; ground: Ground; things: Things; private regionI = 0; weather: Weather; /** Weather a scripted scene sets in place of the day's own. */ sky: Weather | null = null;
  constructor(readonly stage: Stage, readonly seed: number) { this.land = landOf(seed); stage.hill = (x, z) => this.land.at(x, z); this.ground = new Ground(this.land, stage); this.things = new Things(this.land, stage); this.weather = weatherAt(seed, 8); }
  draw(t: number, dt: number, hour: number, at: THREE.Vector3, ill: { hp: number; warm: number }, happy = 0, far = 0) {
    const { land, stage, ground } = this, w = (this.weather = this.sky ?? weatherAt(this.seed, hour)), h = ((hour % 24) + 24) % 24, low = Math.max(Math.exp(-(((h - 18.6) / 1.2) ** 2)), Math.exp(-(((h - 6.5) / 0.9) ** 2)) * 0.8) * (1 - w.cloud); this.regionI = REGIONS.indexOf(land.regionAt(at.x, at.z)); const L = LOOK[this.regionI]!;
    ground.gold.value = Math.max(0.15, low); stage.seeds = land.fieldAt(at.x, at.z) * (0.25 + low * 0.75) * (daylight(hour) > 0.1 ? 1 : 0.2); ground.dog.value.copy(this.things.dog.root.position);
    stage.sky(hour, w, L.light, airTemp(land, w, at.x, at.z, hour) < 0.5, L.mist, ill, dt); ground.update(at.x, at.z, stage.goal, seaAt(hour), far); this.things.update(t, dt, at.x, at.z, happy); stage.draw(t, dt, at);
  }
}

/** The subject ending a Korean word takes. */
const ga = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가');
const MOVE_MS = 100, DIGIT = /^Digit([1-9])$/, HELD = new Set(['axe', 'pick']);
export interface Settings { vol: number; low: boolean }
/** Sitting down to a fire: seconds of standing still, and how close it must be. */
/** Charging a blow or a bow: seconds to full, and how fast one walks meanwhile. */
const DRAW = { blow: 0.65, bow: 0.95, tap: 0.18, slow: 0.45 };
/** The picture for an animal someone points at, where it has one. */
const PINGED: Record<string, string> = { wolf: 'wolf', white_wolf: 'wolf', bear: 'bear', old_bear: 'bear', fox: 'fox', crab: 'crab', fire: 'fire' };
/** A roll: how long it lasts and how fast it goes. */
const ROLL = { secs: 0.42, speed: 8.2 };
const REST = { after: 5, near: 2.8 };
export class Game {
  ui: Ui; link!: Link; view: View | null = null; me = { x: 0, z: 0, ry: 0, y: 0, vx: 0, vz: 0, pose: 'idle' }; id = ''; hour = 8; marks: Mark[] = []; chart!: Chart; scene!: Scene; private seed = 0; private outfit = { tint: 0 }; private keys = new Set<string>(); private sneak = false; private mouse = { x: 0, y: 0, over: false }; private sent = 0; private lastSent = ''; private busy: { what: string; at: number; secs: number; x: number; z: number; y: number; beat: number } | null = null; private acts: Act[] = []; private target: { x: number; z: number; y: number; id?: string } | null = null; private actAt = 0; private build: { k: string; ry: number; ok: boolean; x: number; z: number } | null = null; private region = ''; private regionFor = 0; private region0 = ''; private walked = 0; private calm = 0; private t = 0; private happy = 0; private pings: { x: number; z: number; until: number; who: string; icon: string }[] = []; private downHelp = false; private thunder = 0; private beatAt = 0; private barked = 0; private drag: { x: number; turn: number; moved: boolean } | null = null; private guide: Set<string>; private stopped = false; private gaze = 0; private off: (() => void)[] = []; private charge: number | null = null; private roll = { x: 0, z: 0, until: 0, next: 0 }; private nibble = 0; private foeId = 0; private foeUntil = 0; private waves = new Map<string, number>(); private omens: { x: number; z: number; icon: string; until: number }[] = [];
  constructor(readonly stage: Stage, private sound: Sound, private settings: Settings, private saveSettings: () => void, private quit: () => void, private sceneFor: (seed: number) => Scene) {
    this.guide = new Set(JSON.parse(localStorage.getItem('mulmaru.guide') ?? '[]') as string[]);
    this.ui = new Ui({ send: (m) => this.send(m), build: (k) => { this.build = { k, ry: this.stage.turn, ok: false, x: 0, z: 0 }; }, near: (at) => this.near(at), sound: (k) => sound.play(k), hour: () => this.hour, quit: () => this.quit(), pause: (on) => this.link?.pause?.(on), settings, set: () => { this.saveSettings(); }, room: () => this.link?.room ?? '', where: () => this.link?.where ?? [] }); document.body.append(this.ui.root); this.listen();
  }
  send(m: Command) { this.link.send(m); }
  close() { this.stopped = true; this.film?.close(); this.off.forEach((f) => f()); this.link.close(); this.ui.root.remove(); }

  // ---- scripted scenes --------------------------------------------------------------------------
  /** Whether a new game begins with the storm. */
  opens = true; private film: Film | null = null; private after: (() => void) | null = null;
  /** Plays a scene over the world, which waits meanwhile when one plays alone. */
  private film_(f: Film, after?: () => void) { this.film?.close(); if (!this.film) this.before = this.stage.turnGoal; this.film = f; this.after = after ?? null; this.keys.clear(); this.charge = null; this.gaze = 0; this.stage.pitch = 0; this.ui.toggle(false); this.chart.hide(); this.ui.root.classList.add('filmed'); this.link.pause?.(true); }
  private before = 0;
  private cut() { this.stage.turn = this.stage.turnGoal = this.before; this.film!.close(); this.film = null; this.stage.goal = ZOOM.start; this.stage.pitch = 0; this.ui.root.classList.toggle('filmed', !!this.grave); this.link.pause?.(false); this.after?.(); }
  /** Where the player lies, kept on screen until they choose to get up. */
  private grave: { x: number; z: number; y: number; ry: number; t: number; dog: boolean; turn: number; pitch: number; was: number; by: { x: number; z: number; ry: number } } | null = null;
  private fell(cause: string) {
    const m = this.me, v = this.view!, land = this.scene.land, g = v.dog, dog = g.friend === this.id && Math.hypot(g.x - m.x, g.z - m.z) < 40, y = this.scene.things.stand(m.x, m.z, 1.25), at = clearView(this.scene, { x: m.x, y: y + 0.6, z: m.z }, dog ? m.ry + 0.6 : this.stage.turn, dog ? 8 : 40, dog ? 17 : 46); this.build = null; this.charge = null; this.gaze = 0; this.keys.clear(); this.ui.menu(false); this.ui.closePage(); this.chart.hide(); this.ui.root.classList.add('filmed'); { /* She lies on the side the eye looks from. */ const s = Math.sin(at.turn - m.ry) < 0 ? -1 : 1; this.grave = { x: m.x, z: m.z, y, ry: m.ry, t: 0, dog, ...at, was: this.stage.turnGoal, by: { x: m.x + Math.cos(m.ry) * 0.85 * s, z: m.z - Math.sin(m.ry) * 0.85 * s, ry: m.ry + 2.6 } }; }
    this.ui.down({ cause, day: v.day, place: land.regionAt(m.x, m.z).name, dog, help: this.downHelp }, () => this.send({ c: 'giveup' }));
  }
  /** Back on one's feet, here or at the camp. */
  private left: Obj[] = [];
  private rise() { this.stage.turn = this.stage.turnGoal = this.grave?.was ?? this.stage.turn; this.grave = null; for (const o of this.left) this.scene.things.objs.set(o.id, o); this.left = []; this.scene.things.dirty = true; this.scene.ground.bed.value = 0; this.ui.up(); this.ui.root.classList.remove('filmed'); this.link.pause?.(false); this.stage.goal = ZOOM.start; this.stage.pitch = 0; this.stage.quick = true; const m = this.view!.me; this.me.x = m.x; this.me.z = m.z; this.me.vx = this.me.vz = 0; this.me.y = this.scene.things.stand(m.x, m.z, 1.25); }
  /** The fallen seen from above and drawing away, or from close by with the dog beside them. */
  private mourn(dt: number) {
    const g = this.grave!, { stage, sound } = this, { things } = this.scene, h = things.hero, k = 1 - Math.exp(-(g.t += dt) / 1.6); h.root.position.set(g.x, g.y, g.z); h.root.rotation.y = g.ry; h.update(this.t, dt, { speed: 0, pose: 'down', busy: '', wade: 0, floor: things.under, warm: false, mood: { cold: 0, tired: 0, hurt: 0 } });
    this.scene.ground.bed.value = k; if (g.dog) { const s = things.dog.root.position, dx = g.by.x - s.x, dz = g.by.z - s.z, d = Math.hypot(dx, dz), near = d < 0.25; /* The sprite trails its target by about a ninth of a second's walk. */ things.dogTo(near ? g.by.x : s.x + dx / d * DOG.run / 9, near ? g.by.z : s.z + dz / d * DOG.run / 9, near ? g.by.ry : Math.atan2(dx, dz), near ? 'lie' : 'run'); stage.pitch = lerp(stage.rest(stage.zoom), g.pitch, k); stage.goal = 7.5; stage.turnGoal = g.turn; } else { stage.pitch = lerp(stage.rest(stage.zoom), g.pitch, k); stage.goal = 28 + Math.min(g.t, 40) * 0.7; stage.turnGoal = g.turn + g.t * 0.01; }
    this.scene.draw(this.t, dt, this.hour, h.root.position, { hp: 100, warm: 100 }, 0, 120); sound.air({ shore: 0.2, wind: 0.5, rain: this.scene.weather.rain, day: daylight(this.hour), fire: 0, region: this.region, under: false, fog: 0 }, this.t);
  }
  /** What the map points to now. */
  private quest(): Quest | null { const v = this.view!, land = this.scene.land, here = [...this.scene.things.objs.values()].some((o) => o.k === 'tale' && o.v === 'ship'), b = next(v.tale, here); if (!b) return null; const p = b.id === 'dog' ? v.dog : placeOf(land, b); return { x: p.x, z: p.z, map: b.map }; }
  private page(id: string) { const b = STORY.find((q) => q.id === id)!; this.sound.play('page'); this.ui.page(b.page!, id === 'ship' ? [['집으로 돌아간다', () => this.sail('leave')], ['섬에 남는다', () => this.sail('stay')]] : []); }
  private sail(how: string) { const o = [...this.scene.things.objs.values()].find((q) => q.k === 'tale' && q.v === 'ship'); if (o) this.send({ c: 'obj', id: o.id, how }); }

  // ---- hearing the world ------------------------------------------------------------------------
  /** Takes one event from the link. */
  hear = (e: Event) => {
    const { ui, sound } = this, far = (x: unknown, z: unknown, r = 60) => clamp(Math.hypot(Number(x) - this.me.x, Number(z) - this.me.z) / r);
    if (e.e === 'hello') return this.hello(e); if (!this.scene) return; const { things, ground } = this.scene;
    switch (e.e) {
      case 'view': return this.see(e as unknown as View);
      case 'obj': { const o = e.o as Obj; /* The bag left behind waits until the eye has left the fallen. */ if (this.grave && o.v === 'lost') { this.left.push(o); return; } const was = things.objs.get(o.id); if (o.lit && was && !was.lit) sound.play('ignite', far(o.x, o.z)); things.objs.set(o.id, o); things.dirty = true; if (ui.box?.id === o.id && o.bag) ui.box.bag = o.bag; return; }
      case 'gone': things.objs.delete(Number(e.id)); things.dirty = true; if (ui.box?.id === e.id) { ui.box = null; ui.toggle(false); } return;
      case 'cut': { const id = String(e.id), at = this.scene.land.prop(id.replace(/h$/, '')); ground.gone.add(id); ground.dirty = true; if (at && !id.endsWith('h') && PROPS[at.kind]!.tool?.kind === 'axe') { sound.play('fall', far(at.x, at.z)); this.stage.shake = Math.max(this.stage.shake, 0.3 * (1 - far(at.x, at.z, 25))); } return; }
      case 'grow': ground.gone.delete(String(e.id)); ground.dirty = true; return;
      case 'seen': this.stage.reveal(e.cells as number[]); return;
      case 'marks': this.marks = e.marks as Mark[]; if (this.chart.open) this.chart.put(this.dots(), this.marks, this.quest()); return;
      case 'busy': if (e.what === 'eat') this.done('eat'); if (e.secs) { const p = this.target ?? this.me; this.busy = { what: String(e.what), at: this.t, secs: Number(e.secs), x: p.x, z: p.z, y: this.target?.y ?? 1.2, beat: 0 }; if (!['eat', 'drink', 'treat', 'read', 'make'].includes(String(e.what)) && this.target) this.me.ry = Math.atan2(p.x - this.me.x, p.z - this.me.z); } else this.busy = null; return;
      case 'no': ui.queue.length = 0; ui.no(String(e.why), e.k as string | undefined); sound.play('no'); this.busy = null; return;
      case 'got': ui.got(e.items as [string, number][]); sound.play('got'); return;
      case 'snd': sound.play(String(e.k)); return;
      case 'broke': ui.say(String(e.k), `${ITEMS[String(e.k)]!.name} ${e.k === 'torch' ? '다 탔어요' : '부서졌어요'}`, true); sound.play('no'); return;
      case 'open': { const o = things.objs.get(Number(e.id)); if (o?.bag) ui.showBox(o.id, o.bag); sound.play('wood'); return; }
      case 'sleep': if (e.on) { ui.toggle(false); this.done('sleep'); this.me.pose = 'sleep'; } return;
      case 'hurt': ui.hurt(String(e.k)); things.hero.flinch = 1; return;
      case 'cured': ui.cured(String(e.k)); sound.play('done'); return;
      case 'put': if (this.grave) return; this.me.x = Number(e.x); this.me.z = Number(e.z); this.me.vx = this.me.vz = 0; return;
      case 'down': if (e.id === this.id) { this.downHelp = !!e.help; this.fell(String(e.cause)); sound.play('down'); } else ui.say('help', `${this.nameOf(e.id)}님이 쓰러졌어요`, true); return;
      case 'up': if (e.id === this.id) { this.rise(); sound.play('done'); } return;
      case 'back': this.link.pause?.(true); ui.back(e.lost as [string, number][], () => this.rise()); return;
      case 'over': if (e.id === this.id) ui.over(); return;
      case 'tale': { this.taleShown(); const b = STORY.find((q) => q.id === e.id); if (b?.part) { ui.proud('tower', `${PARTS[b.part]}${(PARTS[b.part]!.charCodeAt(PARTS[b.part]!.length - 1) - 0xac00) % 28 ? '을' : '를'} 찾았다`, '지도에 다음에 갈 곳이 그려졌어요'); sound.play('friend'); } else if (e.by && e.by !== this.id && b?.page && b.id !== 'north') ui.say('letter', `${this.nameOf(e.by)}님이 쪽지를 찾았어요. 지도를 봐요`); return; }
      case 'page': this.page(String(e.id)); return;
      case 'lamp': { const n = this.scene.land.places.find((q) => q.id === 'north')!; if (this.link.solo || Math.hypot(n.x - this.me.x, n.z - this.me.z) < 150) this.film_(new LampFilm(this.scene, sound, () => this.hour), () => this.page('north')); else { things.beamAt = 1; ui.say('tower', '북쪽 등대에 불이 켜졌어요'); sound.play('friend'); } return; }
      case 'ship': this.taleShown(); ui.say('ferry', '등대 아래 바닷가에 배가 왔어요'); sound.play('horn', far(e.x, e.z, 700) * 0.6); return;
      case 'stay': this.taleShown(); ui.say('ferry', '배가 돌아갔어요. 10일 뒤에 다시 와요'); sound.play('horn', 0.3); return;
      case 'leave': if (e.id === this.id) { for (const o of [...things.objs.values()]) if (o.k === 'tale' && o.v === 'ship') things.objs.delete(o.id); things.dirty = true; this.film_(new HomeFilm(this.scene, sound, Number(e.days), () => this.quit())); } else ui.say('ferry', `${this.nameOf(e.id)}님이 배를 타고 떠났어요`); return;
      case 'bite': if (e.id === this.id) { this.stage.shake = 1; sound.play('bite'); } else { const p = things.posOf(String(e.id)); if (p) sound.play('bite', far(p.x, p.z)); } return;
      case 'swing': if (e.id !== this.id) { things.swingOf(String(e.id)); const p = things.posOf(String(e.id)); if (p) sound.play(e.bow ? 'bow' : 'swing', far(p.x, p.z)); } else sound.play(e.bow ? 'bow' : 'swing'); if (e.bow) things.shoot(Number(e.x), Number(e.z), Number(e.ry), Number(e.far)); return;
      case 'struck': sound.play(e.crit ? 'crit' : 'struck', far(e.x, e.z)); things.strike(Number(e.x), Number(e.z)); if (e.by === this.id) { this.foeId = Number(e.id); this.foeUntil = this.t + 7; if (e.crit) this.stage.shake = Math.max(this.stage.shake, 0.35); } return;
      case 'ready': this.foeId = Number(e.id); this.foeUntil = this.t + 7; sound.play(['wolf', 'bear', 'white_wolf', 'old_bear', 'boar'].includes(String(e.by)) ? 'growl' : 'swing'); return;
      case 'roll': if (e.id !== this.id) { things.rollOf(String(e.id)); const p = things.posOf(String(e.id)); if (p) sound.play('grass', far(p.x, p.z)); } return;
      case 'dodged': sound.play('swing'); this.stage.shake = Math.max(this.stage.shake, 0.15); return;
      case 'blood': things.bleed(Number(e.x), Number(e.z), this.t); return;
      case 'slain': ui.say('claw', `${MOBS[String(e.k)]!.name} 쓰러졌어요`); sound.play('friend'); return;
      case 'event': ui.happening(String(e.k)); this.omens.push({ x: Number(e.x), z: Number(e.z), icon: EVENTS[String(e.k)]!.icon, until: this.hour + 18 }); if (e.k === 'meteor') { things.meteor(Number(e.x), Number(e.z)); setTimeout(() => { this.stage.zap(); sound.play('thunder', far(e.x, e.z, 400) * 0.8); this.stage.shake = Math.max(this.stage.shake, 0.5 * (1 - far(e.x, e.z, 200))); }, 2400); } else sound.play(EVENTS[String(e.k)]!.bad ? 'howl' : 'bell', EVENTS[String(e.k)]!.bad ? 0.4 : 0); return;
      case 'trader': if (e.on) { ui.say('ferry', '뱃사공이 바닷가에 배를 댔어요'); sound.play('horn', far(e.x, e.z, 700) * 0.6); } else { if (ui.trade && !ui.trade.friend) ui.toggle(false); ui.say('ferry', '뱃사공이 떠났어요'); } return;
      case 'stall': ui.stall(e as unknown as Parameters<Ui['stall']>[0]); return;
      case 'swap': ui.swapping(e as unknown as Parameters<Ui['swapping']>[0]); return;
      case 'asked': ui.say('swap', `${this.nameOf(e.id)}님이 물건을 바꾸고 싶어 해요. 다가가서 G`); sound.play('bell'); return;
      case 'skill': ui.skill(String(e.k) as never, Number(e.l)); sound.play('done'); return;
      case 'deed': ui.deed(String(e.k)); sound.play('friend'); return;
      case 'fine': ui.fine(String(e.k), Number(e.q)); sound.play('friend'); return;
      case 'buff': ui.buff(String(e.k)); return;
      case 'letter': ui.say('letter', '편지에 묻힌 곳이 그려져 있어요. 지도를 봐요'); this.omens.push({ x: Number(e.x), z: Number(e.z), icon: 'treasure', until: 1e9 }); sound.play('page'); return;
      case 'dug': sound.play('wood', far(e.x, e.z)); this.omens = this.omens.filter((o) => Math.hypot(o.x - Number(e.x), o.z - Number(e.z)) > 3); return;
      case 'season': ui.say(e.k === 'winter' ? 'snow' : 'sun', e.k === 'winter' ? '바람이 매서워졌어요. 겨울이 와요' : '눈이 녹기 시작해요', e.k === 'winter'); return;
      case 'smoke': ui.say('signal', '연기가 피어올라요. 배가 곧 올 거예요'); return;
      case 'stole': ui.say('fox', `여우가 ${ITEMS[String(e.k)]!.name} 물고 달아나요`, true); sound.play('yip', far(e.x, e.z)); return;
      case 'nibbled': ui.say('scarecrow', '무언가 밭을 뜯어 먹었어요. 허수아비가 있으면 좋겠어요', true); return;
      case 'hurry': if (this.busy) { const b = this.busy, done = clamp((this.t - b.at) / b.secs); b.secs = Number(e.secs) / Math.max(0.05, 1 - done); b.at = this.t - b.secs * done; } return;
      case 'nibble': this.nibble = this.t + Number(e.secs); sound.play('splash', 0.35); this.stage.shake = Math.max(this.stage.shake, 0.08); return;
      case 'caught': sound.play('splash', 0.2); this.nibble = 0; return;
      case 'wave': this.waves.set(String(e.id), this.t + 2.4); things.waveOf(String(e.id)); return;
      case 'bark': sound.play('bark', far(e.x, e.z, 90)); if (this.t - this.barked > 25) ui.say('dog', `${this.view?.dog.friend ? '보리' : '개'}가 무언가를 보고 짖어요`, true); this.barked = this.t; return;
      case 'friend': this.happy = 12; if (e.id === this.id) this.gaze = this.t + 11; sound.play('friend'); this.done('dog'); ui.say('dog', '목줄에 보리라고 적혀 있어요. 보리가 따라와요'); return;
      case 'happy': this.happy = 6; sound.play('yip'); return;
      case 'found': sound.play('yip', far(e.x, e.z)); ui.say('dog', '보리가 무언가를 파냈어요'); return;
      case 'dogstay': ui.say('dog', e.on ? '보리가 여기서 기다려요' : '보리가 따라와요'); return;
      case 'whistle': sound.play('whistle'); return;
      case 'ping': this.pings.push({ x: Number(e.x), z: Number(e.z), until: this.t + 8, who: e.id === this.id ? '' : this.nameOf(e.id), icon: PINGED[String(e.k)] ?? (MOBS[String(e.k)] ? (MOBS[String(e.k)]!.hurt ? 'danger' : 'meat') : String(e.k ?? '')) }); sound.play('click'); return;
      case 'say': ui.line(String(e.name), String(e.text)); sound.play('click'); return;
      case 'came': if (!this.link.solo && e.id !== this.id) ui.line(String(e.name), '님이 왔어요'); return;
      case 'left': ui.line(String(e.name), '님이 떠났어요'); return;
      case 'room': ui.lineLost(false); if (!this.told) { this.told = true; ui.say('person', `방 코드 ${e.code}`); } return;
      case 'line': ui.lineLost(true); return;
      case 'refused': this.quit(); return;
    }
  };
  private told = false; private taleShown() { if (this.chart.open) setTimeout(() => this.chart.put(this.dots(), this.marks, this.quest()), 150); }
  private nameOf(id: unknown) { return this.view?.pl.find((p) => p.id === id)?.name ?? '친구'; }
  private hello(e: Event) {
    const h = e as unknown as ReturnType<World['hello']>; this.id = h.id; this.seed = h.seed; this.hour = h.hour; this.outfit.tint = h.tint; h.known.forEach((k) => this.ui.known.add(k)); this.marks = h.marks; const s = (this.scene = this.sceneFor(h.seed)); /* A line lost and found again takes the farewell screen with it. */ if (this.grave) { this.grave = null; this.left = []; s.ground.bed.value = 0; this.ui.up(); this.ui.root.classList.remove('filmed'); } s.things.objs = new Map(h.objs.map((o) => [o.id, o])); s.things.dirty = true; s.ground.gone = new Set(h.gone); s.ground.dirty = true; this.stage.cover.fill(0); this.stage.forget(); const seen = unpack(h.seen), cells: number[] = []; seen.forEach((v, i) => { if (v) cells.push(i); }); this.stage.reveal(cells, true); this.stage.goal = ZOOM.start; this.stage.pitch = 0; this.stage.turnGoal = this.stage.turn = Math.PI / 2; this.view = null;
    this.chart?.el.remove(); this.chart = new Chart(s.land, this.stage.cover); this.chart.onMark = (x, z) => { this.send({ c: 'mark', x, z, k: 'x' }); this.sound.play('click'); }; this.ui.root.append(this.chart.el); s.things.hero.root.visible = s.things.dog.root.visible = true; s.things.beamAt = h.tale.lit ? 1 : 0; if (h.hour < 7.6 && h.born === h.hour) { this.guide.clear(); localStorage.removeItem('mulmaru.guide'); if (this.opens) this.film_(new Opening(s, this.sound, { turn: Math.PI / 2, zoom: ZOOM.start, hour: h.hour }), () => { this.stage.cover.fill(0); this.stage.forget(); this.stage.reveal(cells, true); }); }
  }
  private see(v: View) {
    const m = v.me, first = !this.view; this.view = v; if (this.grave) { if (m.down) this.ui.downTick(m.down, this.downHelp); return; } if (first || Math.hypot(m.x - this.me.x, m.z - this.me.z) > 9 || m.asleep || m.down) { this.me.x = m.x; this.me.z = m.z; if (first) this.me.y = this.scene.things.stand(m.x, m.z, 1.25); } if (Math.abs(this.hour - v.hour) > 0.02) this.hour = v.hour; if (this.busy && !m.busy && this.t - this.busy.at > 0.25) { const was = this.busy; this.busy = null; if (['make', 'cook', 'build'].includes(was.what)) this.sound.play('done'); if (was.what === 'fish') this.nibble = 0; }
    if (!m.busy && !this.busy) this.ui.nextCraft(); const { things } = this.scene; things.people(v.pl); things.herd(v.mobs); things.ferryman(v.trader); things.dogTo(v.dog.x, v.dog.z, v.dog.ry, v.dog.mode); this.ui.update(v, { sky: { clear: 'sun', cloud: 'cloud', rain: 'rain', storm: 'storm', fog: 'fog' }[this.scene.weather.kind], night: daylight(this.hour) < 0.4 }); this.lead();
  }

  // ---- the first day ----------------------------------------------------------------------------
  private done(k: string) { if (!this.guide.has(k)) { this.guide.add(k); localStorage.setItem('mulmaru.guide', JSON.stringify([...this.guide])); } }
  /** One quiet suggestion at a time; each goes away once it has been done. */
  private lead() {
    const v = this.view!, b = v.me.bag, has = (k: string) => count(b, k) > 0, steps: [string, string, string, boolean][] = [['sticks', 'stick', '<kbd>W A S D</kbd>로 걷고 <kbd>E</kbd>로 나뭇가지와 돌, 갈대를 거둬요', count(b, 'stick') >= 3 && count(b, 'stone') >= 2], ['axe', 'axe', '<kbd>C</kbd>를 열어 갈대로 밧줄을 꼬고 돌도끼를 만들어요', b.some((s) => s && ITEMS[s.k]!.tool?.kind === 'axe')], ['eat', 'food', '배가 고프면 <kbd>Tab</kbd>을 열고 먹을 것을 눌러요', b.every((s) => !s || !ITEMS[s.k]!.eat?.food)], ['map', 'flag', '<kbd>M</kbd>으로 지도를 펴고 붉은 동그라미를 찾아봐요', false], ['dog', 'dog', '갈대밭에 누군가 앉아 있어요. 먹을 것을 나눠 볼까요?', !!v.dog.friend], ['drill', 'drill', '불피우개를 만들고, <kbd>B</kbd>에서 모닥불 자리를 잡아요', v.me.fire || b.some((s) => s && ITEMS[s.k]!.tool?.kind === 'fire') && [...this.scene.things.objs.values()].some((o) => o.k === 'fire' && o.by)], ['fire', 'fire', '해가 지기 전에 불을 붙여요. 마른 갈대가 불씨가 돼요', v.me.fire], ['water', 'water', '물가에서 물병을 채우고 불 옆에서 끓여요', has('water')], ['sleep', 'leanto', '움막을 짓고 밤을 넘겨요', false]];
    for (const [k, , , ok] of steps) if (ok) this.done(k); const m = this.me, foe = !this.guide.has('roll') && v.mobs.some((q) => MOBS[q[1]]!.hurt && q[5] !== 'idle' && Math.hypot(q[2] - m.x, q[3] - m.z) < 12), cold = v.day >= 5 && v.day <= 7 && (ITEMS[v.me.wear.body?.k ?? '']?.wear?.warm ?? 0) < 9;
    const s: [string, string, string, boolean] | undefined = v.me.down ? undefined : foe ? ['roll', 'danger', '<kbd>Space</kbd>로 구르고, 왼쪽 클릭을 길게 눌러 세게 쳐요', false] : v.day <= 3 ? steps.find(([k]) => !this.guide.has(k)) : cold ? ['cold', 'snow', '곧 겨울이에요. 모피 옷을 짓고 먹을 것을 말려 둬요', false] : undefined; this.ui.hint(s ? s[1] : null, s?.[2]);
  }

  // ---- hands ------------------------------------------------------------------------------------
  private near(at: Recipe['at']) { const v = this.view; if (!at || !v) return true; const r = 3.6; return [...this.scene.things.objs.values()].some((o) => (at === 'fire' ? (o.k === 'fire' || o.k === 'stove') && o.lit : o.k === at) && Math.hypot(o.x - v.me.x, o.z - v.me.z) < r); }
  private held() { const m = this.view!.me; return m.bag[m.sel] ?? null; }
  private has(kind: string) { return this.view!.me.bag.some((s) => s && ITEMS[s.k]!.tool?.kind === kind); }
  /** What is in reach, nearest and most in front first, with what can be done to it. */
  private look(): { x: number; z: number; y: number; id?: string; acts: Act[] } | null {
    if (this.stage.pitch) return null; const v = this.view!, m = this.me, { land, things, ground } = this.scene, bag = v.me.bag, held = this.held()?.k ?? '', hk = ITEMS[held]?.tool?.kind ?? '', act = (key: string, ic: string, text: string, c: Command | (() => void), dim = false): Act => ({ key, icon: ic, text, dim, run: typeof c === 'function' ? c : () => this.send(c) }), score = (x: number, z: number, r = 0) => { const d = Math.hypot(x - m.x, z - m.z) - r, a = Math.cos(Math.atan2(x - m.x, z - m.z) - m.ry); return d > REACH - 0.3 ? 99 : d - a * 0.9; }; let best: ReturnType<Game['look']> = null, bs = 50; const offer = (s: number, x: number, z: number, y: number, acts: Act[], id?: string) => { if (acts.length && s < bs) { bs = s; best = { x, z, y, acts, id }; } };
    for (const p of v.pl) { if (p.down) offer(score(p.x, p.z) - 5, p.x, p.z, 0.8, [act('E', 'help', '일으키기', { c: 'help', id: p.id })]); else if (!p.over && !best) offer(score(p.x, p.z) + 0.6, p.x, p.z, 1.6, [act('G', 'swap', '바꾸기', { c: 'swapwith', how: 'ask', id: p.id })]); }
    if (v.trader) offer(score(v.trader.x, v.trader.z) - 1, v.trader.x, v.trader.z, 1.7, [act('E', 'swap', '거래하기', { c: 'stall' })]);
    for (const o of things.objs.values()) { if (Math.abs(o.x - m.x) > 5 || Math.abs(o.z - m.z) > 5) continue; const s = score(o.x, o.z, o.v === 'ship' ? 1.5 : BUILDS[o.k]?.r ?? 0); if (s > 50) continue; const A: Act[] = [], how = (h: string, extra = {}): Command => ({ c: 'obj', id: o.id, how: h, ...extra }), n = Math.floor(o.n ?? 0); let y = 1;
      if (o.k === 'fire' || o.k === 'stove') { y = 1.5; const burn = bag.findIndex((q, i) => q && i === v.me.sel && ITEMS[q.k]!.fuel) , fuel = burn >= 0 ? burn : bag.findIndex((q) => q && (q.k === 'stick' || q.k === 'log')); if (!o.lit && o.fuel) A.push(act('E', 'fire', '불 붙이기', how('light'), !this.has('fire'))); if (o.lit) A.push(act('E', 'soup', '굽고 끓이기', () => this.ui.toggle(true, 'food'))); A.push(act('F', fuel >= 0 ? bag[fuel]!.k : 'log', '땔감 넣기', how('fuel', fuel >= 0 ? { i: fuel } : {}), fuel < 0)); if (n) A.push(act('G', 'charcoal', '숯 꺼내기', how('take'))); else if (o.lit && land.climate(m.x, m.z).temp < -2 && count(bag, 'bottle')) A.push(act('G', 'water_d', '눈 녹이기', { c: 'fill' })); }
      else if (o.k === 'cot' || BUILDS[o.k]?.bed) A.push(act('E', 'sleep', '자기', how('sleep'))); else if (o.k === 'box' || o.k === 'cache') A.push(act('E', 'open', '열기', how('open'))); else if (o.k === 'pack') A.push(act('E', o.v === 'lost' ? 'lost' : 'bag', '챙기기', how('open'))); else if (o.k === 'wash') { y = 0.7; A.push(act('E', o.v!, '거두기', how('open'))); } else if (o.k === 'corpse') A.push(act('E', this.has('knife') ? 'knife' : 'hand', '손질하기', how('open'))); else if (o.k === 'catcher') A.push(act('E', 'water', n ? '물 받기' : '비를 기다려요', how('take'), !n || !count(bag, 'bottle'))); else if (o.k === 'rack') A.push(o.hold ? act('E', o.hold === 'hide' ? 'leather' : 'jerky', this.hour < o.due! ? `${Math.ceil(o.due! - this.hour)}시간 더` : '걷기', how('take'), this.hour < o.due!) : act('E', 'hide', '널기', how('hang'), !['hide', 'meat', 'fish'].some((k) => count(bag, k)))); else if (o.k === 'snare' || o.k === 'trap') { y = 0.6; A.push(act('E', o.hold ? (o.k === 'snare' ? 'meat' : 'fish') : o.k, o.hold ? '거두기' : '아직 비었어요', how('take'), !o.hold)); } else if (o.k === 'still' || o.k === 'pool') { y = 0.7; A.push(act('E', 'water', n ? '물 받기' : o.k === 'still' ? '해가 물을 모으는 중이에요' : '물방울이 고이는 중이에요', how('take'), !n || !count(bag, 'bottle'))); }
      else if (o.k === 'plot') { y = 0.7; const c = o.v ? CROPS[o.v] : undefined, seeds = Object.entries(CROPS).filter(([, q]) => count(bag, q.seed)); if (!c) { if (seeds.length) seeds.slice(0, 2).forEach(([k, q], i) => A.push(act('EF'[i]!, q.seed, `${q.name} 심기`, how('sow', { k })))); else A.push(act('E', 'seed_b', '씨앗이 필요해요', how('sow'), true)); } else if ((o.n ?? 0) >= 1) A.push(act('E', c.gives[0]![0], '거두기', how('reap'))); else A.push(act('E', count(bag, 'water_d') || !count(bag, 'water') ? 'water_d' : 'water', o.dry ? '물 주기. 흙이 말랐어요' : '물 주기', how('water'), !count(bag, 'water_d') && !count(bag, 'water'))); if (!o.rich && count(bag, 'compost')) A.push(act(A.some((a) => a.key === 'F') ? 'G' : 'F', 'compost', '거름 주기', how('feed'))); }
      else if (o.k === 'tale') { const b = STORY.find((q) => q.id === o.v)!, need = missing(v.tale); if (b.id === 'ship') A.push(act('E', 'ferry', '배에 다가가기', () => this.page('ship'))); else if (b.id === 'north') A.push(v.tale.lit ? act('E', 'letter', '일지 읽기', how('take')) : act('E', 'tower', need.length ? `${need.map((k) => PARTS[k]).join(', ')}${ga(PARTS[need[need.length - 1]!]!)} 있어야 켤 수 있어요` : '등대 켜기', how('take'), !!need.length)); else A.push(act('E', b.part ? 'hand' : 'letter', b.part ? `${PARTS[b.part]} 챙기기` : '쪽지 읽기', how('take'))); }
      else if (o.k === 'mound') { y = 0.9; A.push(act('E', this.has('dig') ? 'shovel' : 'hand', this.has('dig') ? '파내기' : '손으로 파내기', how('dig'))); } else if (o.k === 'shot') { y = 0.6; A.push(act('E', o.v!, '줍기', how('take'))); }
      else if (o.k === 'signal') A.push(act('E', 'signal', '봉화 올리기', how('light'), !this.has('fire') || !count(bag, 'resin')));
      else if (o.k === 'bench' || o.k === 'kiln') A.push(act('E', o.k, '만들기', () => this.ui.toggle(true, o.k === 'kiln' ? 'basic' : 'tool')));
      if (BUILDS[o.k] && hk === 'axe' && o.k !== 'spikes') A.push(act('G', 'x', '허물기', how('break'))); offer(s + (o.k === 'pack' || o.k === 'wash' || o.k === 'corpse' ? -0.4 : o.k === 'tale' ? -2.8 : 0), o.x, o.z, y, A); }
    for (const p of land.propsNear(m.x, m.z, REACH + 1)) { if (ground.gone.has(p.id)) continue; const d = PROPS[p.kind]!, s = score(p.x, p.z, d.r); if (s > 50) continue; const A: Act[] = [], picked = !!d.tool && ground.gone.has(`${p.id}h`); if (d.hand && !picked) A.push(act('E', d.hand.gives[0]![0], d.tool ? '줍기' : '거두기', { c: 'prop', id: p.id })); if (d.tool) { const ok = this.has(d.tool.kind); if (ok || !A.length) A.push(act(A.length ? 'F' : 'E', d.tool.kind, d.tool.kind === 'axe' ? '베기' : '캐기', { c: 'prop', id: p.id, tool: true }, !ok)); } offer(s, p.x, p.z, d.r ? 1.3 : 0.7, A, p.id); }
    const g = v.dog; { const s = score(g.x, g.z); if (s < 50 && (!g.friend || (!best && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((k) => this.keys.has(k))))) { const food = bag.some((q) => q && DOG.likes[q.k]), hungry = g.full < 0.6; if (!g.friend) offer(s - 2, g.x, g.z, 0.95, [act('E', food ? 'meat_c' : 'meat', '나눠 주기', { c: 'dog', how: 'feed' }, !food)]); else offer(s, g.x, g.z, 1.5, [act('E', 'dog', '쓰다듬기', { c: 'dog', how: 'pet' }), ...(food && hungry ? [act('F', 'meat_c', '나눠 주기', { c: 'dog', how: 'feed' })] : []), act('G', g.stay ? 'hand' : 'house', g.stay ? '같이 가기' : '기다리기', { c: 'dog', how: 'stay' })]); } }
    const fishing = hk === 'rod' && [2, 4, 6].some((r) => land.depth(m.x + Math.sin(m.ry) * r, m.z + Math.cos(m.ry) * r, seaAt(this.hour)) > 0.4); if (fishing) offer(best ? bs - 0.01 : 0, m.x + Math.sin(m.ry) * 2, m.z + Math.cos(m.ry) * 2, 0.6, [act('E', 'fish', count(bag, 'bait') ? '미끼 달고 낚시하기' : '낚시하기', { c: 'fish' })]);
    if (!best && count(bag, 'bottle') && [1.5, 3].some((r) => land.depth(m.x + Math.sin(m.ry) * r, m.z + Math.cos(m.ry) * r, seaAt(this.hour)) > 0.15) && !land.lakeAt(m.x, m.z, 4)) offer(1, m.x + Math.sin(m.ry) * 1.4, m.z + Math.cos(m.ry) * 1.4, 0.5, [act('E', 'water_s', '바닷물 뜨기', { c: 'fill' })]);
    const l = land.lakeAt(m.x, m.z, 2.4); if (l && !l.ice && !best) { const a = Math.atan2(l.x - m.x, l.z - m.z); offer(1, m.x + Math.sin(a) * 1.4, m.z + Math.cos(a) * 1.4, 0.4, [act('E', 'thirst', '마시기', { c: 'sip' }), act('F', count(bag, 'bottle') ? 'water_d' : 'bottle', '물병 채우기', { c: 'fill' }, !count(bag, 'bottle'))]); }
    return best;
  }
  private perform(key: string) { const a = this.acts.find((q) => q.key === key); if (!a || this.busy || this.view!.me.busy) return; if (this.t - this.actAt < 0.22) return; this.actAt = this.t; a.run(); }
  /** The point on the ground under the mouse. */
  private point(): { x: number; z: number } | null { const c = this.stage.camera, d = vec((this.mouse.x / innerWidth) * 2 - 1, 1 - (this.mouse.y / innerHeight) * 2, 0.5).unproject(c).sub(c.position).normalize(), p = c.position.clone(); let s = Math.max(1, this.stage.zoom * 0.4); p.addScaledVector(d, s); for (let i = 0; i < 260; i++) { const h = p.y - Math.max(this.scene.land.at(p.x, p.z), seaAt(this.hour)); if (h < 0.05) return { x: p.x, z: p.z }; s = clamp(h * 0.5, 0.05, 4); p.addScaledVector(d, s); } return null; }
  /** A press on the ground: works at what is there, or begins a blow. */
  private strike() { const v = this.view!, m = this.me, at = this.point(); if (this.nibble > this.t || this.busy?.what === 'fish') { this.send({ c: 'reel' }); return; } if (!at || v.me.busy || v.me.asleep) return; const t = this.target, hk = this.kind(), foe = v.mobs.some((q) => Math.hypot(q[2] - m.x, q[3] - m.z) < (hk === 'bow' ? 40 : 6)); if (!foe && t && this.acts.length && Math.hypot(t.x - at.x, t.z - at.z) < 2.6) { this.perform(HELD.has(hk) && this.acts.some((a) => a.key === 'F' && a.icon === hk) ? 'F' : 'E'); return; } this.charge = this.t; }
  private kind() { return ITEMS[this.held()?.k ?? '']?.tool?.kind ?? ''; }
  /** How far a held blow is drawn, 0 to 1. */
  private drawn() { return this.charge === null ? 0 : clamp((this.t - this.charge - DRAW.tap) / (this.kind() === 'bow' ? DRAW.bow : DRAW.blow)); }
  /** Lets go of what was held back. */
  private loose() { if (this.charge === null) return; const hold = this.drawn(), at = this.point(), m = this.me, v = this.view!; this.charge = null; if (v.me.down || v.me.asleep || v.me.busy) return; if (at) m.ry = Math.atan2(at.x - m.x, at.z - m.z); const hero = this.scene.things.hero; if (this.kind() !== 'bow') hero.swing = 1; this.send({ c: 'move', x: m.x, z: m.z, ry: m.ry, pose: m.pose }); this.send({ c: 'hit', ry: m.ry, hold }); }
  /** A quick roll the way one is going, or facing. */
  private dodge() { const m = this.me, v = this.view!; if (this.t < this.roll.next || v.me.busy === 'help') return; this.done('roll'); if (v.me.breath < FIGHT.roll / FIGHT.breath || v.me.wounds.sprain > 0) { this.ui.no('breath'); this.sound.play('no'); return; } this.charge = null; const s = Math.hypot(m.vx, m.vz), a = s > 0.6 ? Math.atan2(m.vx, m.vz) : m.ry; this.roll = { x: Math.sin(a), z: Math.cos(a), until: this.t + ROLL.secs, next: this.t + FIGHT.rollGap }; m.ry = a; this.busy = null; this.scene.things.hero.rolling = 1; this.send({ c: 'roll' }); this.sound.play('swing'); this.sound.play('grass'); }

  // ---- keys and mouse ---------------------------------------------------------------------------
  private listen() {
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { addEventListener(k, f, o); this.off.push(() => removeEventListener(k, f, o)); };
    on('keydown', (e) => { if (this.ui.typing || (e.target as HTMLElement).tagName === 'INPUT') return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code) || (e.ctrlKey && e.code === 'KeyD')) e.preventDefault(); if (e.ctrlKey || e.metaKey || e.altKey) return; this.sound.wake(); if (!e.repeat) this.press(e.code); });
    on('keyup', (e) => { this.keys.delete(e.code); }); on('blur', () => { this.keys.clear(); this.charge = null; }); on('wheel', (e) => { if (this.ui.busy || this.chart?.open) return; this.stage.goal = clamp(this.stage.goal * Math.exp(Math.sign(e.deltaY) * 0.13), ZOOM.min, ZOOM.max); }, { passive: true });
    on('pointermove', (e) => { this.mouse = { x: e.clientX, y: e.clientY, over: true }; if (this.drag) { if (Math.abs(e.clientX - this.drag.x) > 5) this.drag.moved = true; if (this.drag.moved) this.stage.turnGoal = this.drag.turn - (e.clientX - this.drag.x) * 0.006; } });
    on('pointerdown', (e) => { this.sound.wake(); this.mouse = { x: e.clientX, y: e.clientY, over: true }; if ((e.target as HTMLElement).id !== 'game' || !this.view) return; if (this.view.me.asleep) { this.send({ c: 'wake' }); return; } if (e.button === 2 || e.button === 1) { this.drag = { x: e.clientX, turn: this.stage.turnGoal, moved: false }; return; } if (this.ui.bagOpen) { this.ui.toggle(false); return; } if (this.build) { this.stand(); return; } this.strike(); });
    on('pointerup', (e) => { if (e.button === 0) this.loose(); const d = this.drag; this.drag = null; if (d && !d.moved && this.view && !this.ui.busy) { if (this.build) this.build = null; else if (this.charge !== null) this.charge = null; else if (this.held()) this.send({ c: 'use', i: this.view.me.sel }); } }); on('contextmenu', (e) => e.preventDefault());
  }
  private stand() { const b = this.build!; if (!b.ok) { this.ui.no('place'); this.sound.play('no'); return; } this.target = { x: b.x, z: b.z, y: 1.4 }; this.me.ry = Math.atan2(b.x - this.me.x, b.z - this.me.z); this.send({ c: 'build', k: b.k, x: b.x, z: b.z, ry: b.ry }); this.build = null; }
  /** One key going down. */
  press(code: string) {
    const v = this.view, { ui } = this; if (this.film) { if (this.film.skips && ['Space', 'Escape', 'Enter', 'KeyE'].includes(code)) this.film.skip(); return; } if (!v) return; if (this.grave) { if (['Space', 'Enter', 'KeyE'].includes(code) && this.grave.t > 1.5) ui.rouse(); return; } if (ui.reading) { if (['Space', 'Escape', 'Enter', 'KeyE'].includes(code)) ui.closePage(); return; } this.keys.add(code); if (v.me.asleep) { if (code !== 'ShiftLeft') this.send({ c: 'wake' }); return; } if (v.me.down || v.me.over) return; if (code === 'Escape') { if (this.build) this.build = null; else if (ui.bagOpen) ui.toggle(false); else if (this.chart.open) this.showMap(false); else ui.menu(!ui.menuOpen); return; } if (ui.menuOpen) return;
    if (code === 'Tab') { if (this.chart.open) this.showMap(false); ui.toggle(!ui.bagOpen); return; } if (code === 'KeyC' || code === 'KeyB') { if (this.chart.open) this.showMap(false); if (ui.bagOpen) ui.toggle(false); else ui.toggle(true, code === 'KeyB' ? 'build' : 'tool'); return; } if (code === 'KeyM') { ui.toggle(false); this.showMap(!this.chart.open); return; } if (code === 'KeyF' && ui.box) { ui.takeAll(); return; } if (code === 'KeyE' && ui.bagOpen) { ui.toggle(false); return; }
    const d = DIGIT.exec(code); if (d && Number(d[1]) <= HOTBAR) { const i = Number(d[1]) - 1, it = ITEMS[v.me.bag[i]?.k ?? '']; if (v.me.sel === i && it && (it.eat || it.cures)) this.send({ c: 'use', i }); else this.send({ c: 'sel', i }); this.sound.play('click'); return; }
    if (code === 'KeyQ' || code === 'KeyR') { const s = code === 'KeyQ' ? 1 : -1; if (this.build) this.build.ry += s * Math.PI / 8; else this.stage.turnGoal = Math.round((this.stage.turnGoal + s * Math.PI / 4) / (Math.PI / 4)) * (Math.PI / 4); return; } if (code === 'KeyX') { this.sneak = !this.sneak; return; } if (code === 'KeyH') { this.send({ c: 'dog', how: 'call' }); return; } if (code === 'KeyV') { const p = this.point(); if (p) { const mob = v.mobs.find((q) => Math.hypot(q[2] - p.x, q[3] - p.z) < 4), o = [...this.scene.things.objs.values()].find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2.5); this.send({ c: 'ping', ...p, k: mob?.[1] ?? o?.v ?? o?.k ?? '' }); } return; } if (code === 'Enter' && !this.link.solo) { ui.chat(true); this.keys.clear(); return; } if (code === 'Space') { if (!ui.bagOpen && !this.chart.open) this.dodge(); return; } if (code === 'KeyT') { this.send({ c: 'wave' }); return; }
    if (code === 'KeyE' && this.busy?.what === 'fish') { this.send({ c: 'reel' }); return; }
    if (code === 'KeyE' || code === 'KeyF' || code === 'KeyG') this.perform(code[3]!);
  }
  hold(code: string, on: boolean) { if (on) this.press(code); else this.keys.delete(code); }
  private dots(): Dot[] { const v = this.view!, seen = (x: number, z: number) => !!this.stage.cover[Math.floor((z + SIZE / 2) / 8) * 256 + Math.floor((x + SIZE / 2) / 8)], out: Dot[] = []; for (const p of this.scene.land.places) if (seen(p.x, p.z)) out.push({ x: p.x, z: p.z, icon: p.kind, name: p.name }); for (const o of this.scene.things.objs.values()) if (o.k === 'hut' || o.k === 'leanto') out.push({ x: o.x, z: o.z, icon: 'house' }); else if (o.k === 'pack' && o.v === 'lost') out.push({ x: o.x, z: o.z, icon: 'lost' }); for (const o of this.omens) if (o.until > this.hour) out.push({ x: o.x, z: o.z, icon: o.icon }); if (v.trader) out.push({ x: v.trader.x, z: v.trader.z, icon: 'ferry', name: '뱃사공' }); if (v.dog.friend) out.push({ x: v.dog.x, z: v.dog.z, icon: 'dog' }); for (const p of v.pl) out.push({ x: p.x, z: p.z, icon: p.down ? 'help' : 'person', name: p.name }); out.push({ x: this.me.x, z: this.me.z, ry: this.me.ry, icon: '', big: true }); return out; }
  private showMap(on: boolean) { this.sound.play('page'); if (on) { this.done('map'); this.chart.show(this.me.x, this.me.z, this.dots(), this.marks, this.quest()); } else this.chart.hide(); }

  // ---- every frame ------------------------------------------------------------------------------
  private spot = vec(0, 0, 0);
  private screen(x: number, y: number, z: number): [number, number, boolean] { const p = this.spot.set(x, y, z).project(this.stage.camera), behind = p.z > 1; return [(p.x * (behind ? -1 : 1) * 0.5 + 0.5) * innerWidth, (0.5 - p.y * (behind ? -1 : 1) * 0.5) * innerHeight, behind || Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.94]; }
  frame(dt: number) {
    if (this.stopped || !this.scene) return; if (this.film) { this.t += dt; if (this.film.frame(this.t, dt)) this.cut(); return; } const v = this.view; if (!v) return; this.t += dt; if (this.grave) return this.mourn(dt); const { me, ui, stage, sound } = this, { land, things, ground } = this.scene, m = v.me, sea = seaAt(this.hour), t = this.t; if (!ui.menuOpen || !this.link.solo) this.hour += (dt / SECONDS_PER_HOUR) * v.rate; this.happy = Math.max(0, this.happy - dt);
    // Feet
    const free = !m.asleep && !m.down && !m.over && !ui.menuOpen && !ui.typing && !ui.reading && !this.chart.open, key = (...k: string[]) => (free && k.some((q) => this.keys.has(q)) ? 1 : 0), ix = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'), iy = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'), l = Math.hypot(ix, iy), dep = land.depth(me.x, me.z, sea), wantRun = !!key('ShiftLeft', 'ShiftRight') && !this.sneak, a = stage.turn; let speed = l ? pace({ bag: m.bag, body: m.body, wounds: m.wounds, wear: m.wear, deeds: m.deeds }, wantRun && this.charge === null, dep) * (this.sneak || this.charge !== null ? DRAW.slow : 1) : 0;
    const tx = l ? (Math.cos(a) * ix - Math.sin(a) * iy) / l * speed : 0, tz = l ? (-Math.sin(a) * ix - Math.cos(a) * iy) / l * speed : 0, k = Math.min(1, dt * 11); me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k; const rolling = t < this.roll.until; if (rolling) { me.vx = this.roll.x * ROLL.speed; me.vz = this.roll.z * ROLL.speed; } if (l && !rolling && this.busy && !['eat', 'drink', 'swing'].includes(this.busy.what) && t - this.busy.at > 0.15) { this.send({ c: 'stop' }); this.busy = null; ui.queue.length = 0; }
    if (Math.hypot(me.vx, me.vz) > 0.02) { const to = walk(land, things.objs.values(), ground.gone, me, me.vx * dt, me.vz * dt, dep > 1); speed = Math.hypot(to.x - me.x, to.z - me.z) / Math.max(dt, 1e-4); me.x = to.x; me.z = to.z; if (l && !rolling && this.charge === null) { const turn = ((Math.atan2(tx, tz) - me.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; me.ry += turn * Math.min(1, dt * 12); } } else speed = 0; if (this.charge !== null) { const at = this.point(); if (at) me.ry = Math.atan2(at.x - me.x, at.z - me.z); if (m.busy || m.down) this.charge = null; }
    me.pose = m.down || m.over ? 'down' : m.asleep ? 'sleep' : rolling ? 'roll' : speed < 0.15 ? (this.sneak ? 'sneak' : 'idle') : this.sneak ? 'sneak' : wantRun && speed > 4 ? 'run' : 'walk'; this.sent += dt * 1000; const say = `${me.x.toFixed(2)},${me.z.toFixed(2)},${me.ry.toFixed(1)},${me.pose}`; if (this.sent > MOVE_MS && say !== this.lastSent && !m.asleep && !m.down) { this.sent = 0; this.lastSent = say; this.send({ c: 'move', x: me.x, z: me.z, ry: me.ry, pose: me.pose }); }
    const y = things.stand(me.x, me.z, 1.25); me.y += (y - me.y) * Math.min(1, dt * 14); const hero = things.hero; hero.dress({ tint: this.outfit.tint, body: m.wear.body?.k ?? '', head: m.wear.head?.k ?? '' }); hero.hold(this.held()?.k ?? ''); hero.root.position.set(me.x, me.y, me.z); hero.root.rotation.y = me.ry;
    // Left alone beside a fire, the survivor sits down to it.
    this.calm = speed < 0.1 && !this.busy && me.pose === 'idle' && !hero.swing && dep < 0.1 ? this.calm + dt : 0; const fire = this.calm > REST.after ? [...things.objs.values()].find((o) => o.lit && Math.hypot(o.x - me.x, o.z - me.z) < REST.near) : undefined; if (fire) { const turn = ((Math.atan2(fire.x - me.x, fire.z - me.z) - me.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; me.ry += turn * Math.min(1, dt * 3); }
    hero.draw = this.charge !== null ? 0.001 + this.drawn() : 0; hero.update(t, dt, { speed, pose: me.pose, busy: this.busy?.what ?? '', wade: dep, floor: things.under, warm: !!fire, mood: { cold: clamp((38 - m.body.warm) / 30), tired: clamp((30 - m.body.rest) / 28), hurt: m.wounds.sprain > 0 ? 1 : clamp((32 - m.body.hp) / 30) } }); this.steps(speed, dt, dep);
    // Hands
    this.target = null; this.acts = []; if (this.build) this.plan(); else things.preview(null); if (this.nibble > t && this.busy) { this.target = { x: me.x + Math.sin(me.ry) * 2, z: me.z + Math.cos(me.ry) * 2, y: 1.2 }; this.acts = [{ key: 'E', icon: 'fish', text: '당겨요!', run: () => this.send({ c: 'reel' }) }]; } else if (free && !ui.bagOpen && !this.build && !this.busy && !m.busy && this.charge === null) { const q = this.look(); if (q) { this.target = q; this.acts = q.acts; if (this.keys.has('KeyE') && t - this.actAt > 0.35 && q.id && !q.acts[0]!.dim) this.perform('E'); } }
    // Picture: when the dog makes a friend the eye sinks to the grass for a while, until the player moves on
    if (this.gaze) { const on = this.gaze > t && !l; stage.pitch = on ? 11 : 0; if (on) stage.goal = 13; else { this.gaze = 0; stage.goal = ZOOM.start; } }
    const danger = m.down ? { hp: 5, warm: 100 } : { hp: m.body.hp, warm: m.body.warm }; this.scene.draw(t, dt, this.hour, hero.root.position, danger, this.happy / 4, stage.pitch ? 200 : 0);
    // Words that float over the world
    if (this.target && this.acts.length) { const [x, sy] = this.screen(this.target.x, land.floor(this.target.x, this.target.z) + this.target.y, this.target.z); ui.offer(this.acts, clamp(x + 16, 10, innerWidth - 170), clamp(sy - 20, 60, innerHeight - 190)); } else ui.offer([], 0, 0);
    if (this.busy && this.busy.secs > 0.7 && !m.asleep && this.busy.what !== 'fish') { const b = this.busy, own = b.x === me.x && b.z === me.z, [x, sy] = this.screen(own ? me.x : b.x, (own ? me.y + 2.2 : land.floor(b.x, b.z) + b.y), own ? me.z : b.z); ui.progress(clamp((t - b.at) / b.secs), x, sy); this.work(b, t); } else if (this.drawn() > 0) { const [x, sy] = this.screen(me.x, me.y + 2.2, me.z); ui.progress(this.drawn(), x, sy); } else ui.progress(null, 0, 0);
    { const [x, sy] = this.screen(me.x, me.y + 1.5, me.z); ui.breath(m.breath, x - 40, sy); const lord = v.mobs.find((q) => MOBS[q[1]]?.lord && Math.hypot(q[2] - me.x, q[3] - me.z) < 45), f = lord ?? (this.foeUntil > t ? v.mobs.find((q) => q[0] === this.foeId) : undefined); ui.foe(f ? f[1] : null, f?.[6]); }
    ui.needle.set(this.stage.turn); const live = new Set<string>(); for (const p of v.pl) { live.add(p.id); const at = things.posOf(p.id) ?? p, [x, sy, off] = this.screen(at.x, land.floor(at.x, at.z) + 2.3, at.z); ui.tag(p.id, p.name, clamp(x, 40, innerWidth - 40), clamp(sy, 40, innerHeight - 110), p.down > 0, off, (this.waves.get(p.id) ?? 0) > t ? 'hand' : p.hp < 35 && !p.down ? 'bleed' : ''); } this.pings = this.pings.filter((p) => p.until > t); this.pings.forEach((p, i) => { const id = `ping${i}`; live.add(id); const [x, sy, off] = this.screen(p.x, land.floor(p.x, p.z) + 0.6, p.z); ui.tag(id, `▼ ${p.who}`, clamp(x, 40, innerWidth - 40), clamp(sy, 40, innerHeight - 110), false, off, p.icon); }); ui.untag(live); if (this.chart.open && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) this.chart.put(this.dots(), this.marks, this.quest());
    // A region names itself once you have stood in it a moment.
    const g = land.regionAt(me.x, me.z); if (g.id !== this.region) { this.region = g.id; this.regionFor = 0; } this.regionFor += dt; if (this.regionFor > 1.2 && this.region0 !== g.id) { this.region0 = g.id; ui.region(g.name); sound.play('place'); }
    this.hearAir(dt, sea);
  }
  private plan() { const b = this.build!, m = this.me, p = this.point(); if (p) { const d = Math.hypot(p.x - m.x, p.z - m.z), r = clamp(d, 1.2, 6.5) / Math.max(d, 0.01); b.x = m.x + (p.x - m.x) * r; b.z = m.z + (p.z - m.z) * r; } b.ok = World.prototype.canBuild.call({ land: this.scene.land, objs: this.scene.things.objs, gone: this.scene.ground.gone } as unknown as World, b.k, b.x, b.z); this.scene.things.preview(b.k, b.x, b.z, b.ry, b.ok); }
  private work(b: NonNullable<Game['busy']>, t: number) { const n = Math.floor((t - b.at) / 0.97 + 0.35); if (n <= b.beat) return; b.beat = n; const s: Record<string, string> = { chop: 'chop', mine: 'mine', dig: 'grass', sow: 'grass', pour: 'water', read: 'page', pick: 'pick', eat: 'eat', drink: 'drink', fill: 'water', skin: 'pick', pet: 'pet', fish: '' }; const k = s[b.what] ?? 'work'; if (k) this.sound.play(k); if (b.what === 'chop' || b.what === 'mine' || b.what === 'pick') { const { land, ground } = this.scene, at = land.propsNear(b.x, b.z, 0.3)[0]; if (at) ground.shaking.set(at.id, performance.now() + 260); if (b.what !== 'pick') this.stage.shake = Math.max(this.stage.shake, 0.1); } }
  private steps(speed: number, dt: number, dep: number) { const n = this.scene.things.hero.steps; if (n === this.walked || speed < 0.3) return; this.walked = n; const { land, things } = this.scene, { x, z } = this.me, y = land.at(x, z), id = land.regionAt(x, z).id; this.sound.play(dep > 0.12 ? 'water' : things.roofed(x, z) ? 'board' : land.fieldAt(x, z) > 0.35 ? 'reeds' : y < 2.3 ? 'sand' : id === 'summit' || id === 'ice' ? 'snow' : id === 'ridge' ? 'rock' : 'grass', this.sneak ? 0.6 : 0.15); }
  private hearAir(dt: number, sea: number) {
    const { land, things, weather: w } = this.scene, { x, z } = this.me, v = this.view!; let shore = 0; for (let i = 0; i < 8; i++) for (const r of [12, 30, 55]) if (land.at(x + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r) < sea) shore = Math.max(shore, 1 - r / 75); let fire = 0; for (const o of things.objs.values()) if (o.lit) fire = Math.max(fire, 1 - Math.hypot(o.x - x, o.z - z) / 12); this.sound.air({ shore, wind: w.wind * land.climate(x, z).wind, rain: w.rain, day: daylight(this.hour), fire, region: this.region, under: v.me.roof, fog: w.fog }, this.t);
    if (w.kind === 'storm' && (this.thunder -= dt) < 0) { this.thunder = 9 + Math.random() * 22; this.stage.zap(); setTimeout(() => this.sound.play('thunder', Math.random() * 0.5), 400 + Math.random() * 2200); }
    if (v.me.body.hp < 25 && !v.me.down && (this.beatAt -= dt) < 0) { this.beatAt = 1.1; this.sound.play('beat'); }
    if (Math.random() < dt / 9) { const m = v.mobs.find((q) => q[1] === 'wolf'); if (m) { const d = Math.hypot(m[2] - x, m[3] - z); this.sound.play(d < 30 ? 'growl' : daylight(this.hour) < 0.5 ? 'howl' : '', clamp(d / 180, 0, 0.8)); } }
  }
  /** What a check may read. */
  get state() { const v = this.view; return v && { ...v.me, x: this.me.x, z: this.me.z, day: v.day, hour: this.hour, dog: v.dog, mobs: v.mobs.length, acts: this.acts.map((a) => a.key + a.text), at: this.target, busyNow: this.busy?.what ?? '', build: this.build, cell: [Math.floor(this.me.x / CHUNK), Math.floor(this.me.z / CHUNK)], names: Object.keys(MOBS).length, turn: lerp(0, this.stage.turn, 1) }; }
}
