// The scripted scenes: the storm and the waking, the lamp coming back, the voyage home. Rules in design/gdd/story.md.
import type { Look } from '../sim/look.ts';
import { FILM } from '../sim/data.ts';
import { CELLS, SIZE } from '../sim/land.ts';
import { clamp, lerp, step } from '../sim/rng.ts';
import { anchorage, landing } from '../sim/story.ts';
import type { Weather } from '../sim/weather.ts';
import type { Sound } from './audio.ts';
import type { Scene } from './game.ts';
import { swellAt } from './gfx/ground.ts';
import { MODELS } from './gfx/models.ts';
import { Crowd, G, painted, THREE, vec } from './gfx/shape.ts';
import { $ } from './ui.ts';

const soft = (a: number, b: number, t: number) => step(a, b, t), STORM: Weather = { ...({ kind: 'storm', cloud: 1, rain: 1, fog: 0.1, wind: 1 } as Weather) }, WELL = { hp: 100, warm: 100 };

/** The weather of scenes that are to be seen well. */
export const CLEAR: Weather = { ...({ kind: 'clear', cloud: 0.18, rain: 0, fog: 0, wind: 0.25 } as Weather) };

/** Two dark lids over the picture: 0 shut, 1 wide open. */
export class Lids { el = $('<div class="lids"></div>'); set(open: number) { const k = clamp(open), e = this.el; e.style.setProperty('--o', String(k)); e.classList.toggle('hide', k >= 1); } }

/** A direction to look from, near `turn`, where no ground stands before the lens; and how steep it must be there. */
export function clearView(scene: Scene, at: { x: number; y: number; z: number }, turn: number, far: number, pitch: number): { turn: number; pitch: number } {
  let best = { turn, pitch: 90 }; for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) { let up = -90; for (let i = 1; i <= 10; i++) { const r = far * i / 10; up = Math.max(up, Math.atan2(scene.land.at(at.x + Math.sin(turn + d) * r, at.z + Math.cos(turn + d) * r) + 0.6 - at.y, r) * 57.3); } const need = Math.max(pitch, up + 5); if (need < best.pitch - 0.5) best = { turn: turn + d, pitch: need }; if (need <= pitch) break; } return best;
}

/** One scene that plays over the world. `frame` answers true when it is over. */
export abstract class Film {
  protected el = $('<div class="reel"><div class="shade"></div><p class="say"></p></div>'); protected lids = new Lids(); protected t = 0; private frames = 0; private cues = new Set<string>(); over = false;
  constructor(protected scene: Scene, protected sound: Sound, readonly skips = true) { this.el.prepend(this.lids.el); if (skips) { const b = $('<button class="skip"><kbd>Space</kbd> 건너뛰기</button>'); b.addEventListener('click', () => this.skip()); this.el.append(b); } document.body.append(this.el); this.black(1); this.lids.set(1); this.scene.stage.quick = true; }
  /** Jumps to the end. */
  skip() { this.over = true; }
  close() { this.el.remove(); }
  /** `now` is the clock the sea moves by. */
  frame(now: number, dt: number): boolean { /* The first pictures of a new place take long to draw; the story waits for them behind the black. */ if (++this.frames > 4) this.t += Math.min(dt, 0.05); this.play(now, dt); return this.over; }
  protected abstract play(now: number, dt: number): void;
  protected black(k: number) { (this.el.children[1] as HTMLElement).style.opacity = String(clamp(k)); }
  protected say(text: string, k: number) { const e = this.el.children[2] as HTMLElement; if (e.textContent !== text) e.textContent = text; e.style.opacity = String(clamp(k)); }
  /** True once, when the scene reaches this moment. */
  protected cue(at: number) { if (this.t < at || this.cues.has(String(at))) return false; this.cues.add(String(at)); return true; }
  protected look(zoom: number, pitch: number, turn: number, x: number, y: number, z: number) { this.scene.stage.aim(zoom, pitch, turn, vec(x, y, z)); }
}

/** A ship on the swell. The one that brought the player here comes in the two halves it breaks into. */
class Vessel {
  private halves: Crowd[]; constructor(private scene: Scene, parts = ['ship_f', 'ship_a'], tint = 1.9) { this.halves = parts.map((k) => new Crowd(MODELS[k]!.make(5).geo(), painted(MODELS[k]!.mat), 1, scene.stage.scene)); this.halves.forEach((h) => { h.set([{ x: 0, y: 0, z: 0, ry: 0, s: 1, tint }]); h.mesh.rotation.order = 'YZX'; }); }
  /** Rides the swell at a spot; `apart` 0 whole to 1 broken and sinking. */
  ride(now: number, x: number, z: number, ry: number, swell: number, apart = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), h = (d: number, w = 0) => swellAt(x + d * c + w * s, z - d * s + w * c, now) * swell, sea = G.sea.value;
    this.halves.forEach((q, i) => { const k = i ? -1 : 1, m = q.mesh, pitch = Math.atan2(h(8) - h(-8), 16), roll = Math.atan2(h(0, 3) - h(0, -3), 6), gone = apart * apart; m.position.set(x + k * c * apart * 5.5, sea - FILM.draught + h(k * 4) * 0.7 - gone * (i ? 4.2 : 3), z - k * s * apart * 5.5); m.rotation.set(-roll * 0.8 + Math.sin(now * 0.9) * 0.07 * swell + gone * (i ? 0.75 : -0.35), ry + k * apart * 0.25, pitch * 0.9 + k * gone * 0.55); });
  }
  gone() { this.halves.forEach((h) => { this.scene.stage.scene.remove(h.mesh); h.mesh.geometry.dispose(); }); }
}

/** The night the ship broke, then the first morning. */
export class Opening extends Film {
  private ship = new Vessel(this.scene); private at: { x: number; z: number; out: number }; private drift: Crowd[]; private wake: { x: number; z: number; turn: number }; private hour = FILM.storm;
  constructor(scene: Scene, sound: Sound, private to: { turn: number; zoom: number; hour: number; look: Look }) {
    super(scene, sound); const s = scene.land.start, out = Math.atan2(s.x, s.z), R = Math.min(SIZE / 2 - 20, Math.hypot(s.x, s.z) + 210); this.at = { x: Math.sin(out) * R, z: Math.cos(out) * R, out }; this.drift = ['crate', 'barrel'].map((k) => new Crowd(MODELS[k]!.make(7).geo(), painted(MODELS[k]!.mat), 4, scene.stage.scene));
    const w = scene.land.places.find((p) => p.id === 'wreck')!, a = Math.atan2(s.x - w.x, s.z - w.z) - 0.42; this.wake = { x: (s.x + w.x) / 2 + Math.sin(a + Math.PI / 2) * 7, z: (s.z + w.z) / 2 + Math.cos(a + Math.PI / 2) * 7, turn: a }; scene.stage.reveal(Array(CELLS * CELLS).keys(), true); scene.things.hero.root.visible = false; scene.stage.quick = true;
  }
  protected play(now: number, dt: number) { if (this.t < FILM.sinks) this.storm(now, dt); else this.morning(now, dt); }
  private storm(now: number, dt: number) {
    const { t, scene, sound, at } = this, { stage, ground } = scene, apart = soft(FILM.breaks, FILM.sinks + 3, t); scene.sky = STORM; ground.swell.value = FILM.swell; this.ship.ride(now, at.x, at.z, at.out + 1.55, FILM.swell, apart);
    this.drift.forEach((c, i) => c.set(apart > 0.03 ? [0, 1, 2].map((j) => { const a = i * 1.7 + j * 2.3, r = 3 + apart * (8 + j * 4), x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; return { x, z, y: swellAt(x, z, now) * FILM.swell - 0.35, ry: a + now * 0.2, s: 1, tint: 1 }; }) : []));
    for (const [when, loud] of FILM.bolts) if (this.cue(when)) { stage.zap(); sound.play('thunder', loud); } if (this.cue(FILM.breaks)) { stage.shake = 1.6; sound.play('fall'); sound.play('thunder', 0.1); sound.play('crit'); } if (this.cue(FILM.breaks + 1.1)) { sound.play('splash'); sound.play('fall', 0.2); }
    const k = soft(0, FILM.sinks, t); this.look(lerp(62, 44, k), lerp(9, 6.5, k), at.out + 1.1 - t * 0.022, at.x, 3.2 - apart * 1.6, at.z); this.black(Math.max(1 - (t - 0.3) / 1.8, (t - FILM.sinks + 1.3) / 1.1)); this.say(FILM.line, soft(3.4, 4.6, t) * (1 - soft(8.4, 9.4, t))); sound.air({ shore: 1, wind: 1, rain: 1, day: 0, fire: 0, region: 'sea', under: false, fog: 0 }, now); scene.draw(now, dt, this.hour, vec(at.x, 2, at.z), WELL, 0, 60);
  }
  private morning(now: number, dt: number) {
    if (this.cue(FILM.sinks)) { this.ship.gone(); this.drift.forEach((c) => c.set([])); this.scene.ground.swell.value = 0; this.scene.sky = CLEAR; this.scene.stage.quick = true; }
    const { scene, sound, wake } = this, t = this.t - FILM.sinks, { land, things, stage } = scene, s = land.start, rise = soft(FILM.up, FILM.up + 3.4, t), hero = things.hero, y = things.stand(s.x, s.z, 1.25); if (this.cue(FILM.sinks + 1.4)) sound.play('gull', 0.3); if (this.cue(FILM.sinks + 4.6)) sound.play('gull');
    hero.root.visible = true; hero.dress({ tint: 0, body: 'shirt', head: '', look: this.to.look }); hero.hold(''); hero.root.position.set(s.x, y, s.z); hero.root.rotation.y = lerp(wake.turn + 2.6, 0, rise); hero.update(now, dt, { speed: 0, pose: t < FILM.up + 0.9 ? 'down' : 'idle', busy: '', wade: 0, floor: things.under, warm: false, mood: { cold: 0.6, tired: 0.8, hurt: 0 } });
    // Heavy eyes: a slit, dark again, then the whole beach.
    this.black(0); this.lids.set(0.34 * soft(1.6, 2.8, t) * (1 - soft(3.1, 3.6, t)) + 0.55 * soft(4.1, 5, t) * (1 - 0.7 * soft(5.3, 5.6, t) * (1 - soft(5.7, 6.1, t))) + 0.5 * soft(6.2, 8, t)); this.say('', 0);
    const turn = wake.turn + (((this.to.turn - wake.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * rise; this.look(lerp(12, this.to.zoom, rise), lerp(13, stage.rest(this.to.zoom), rise), turn, lerp(wake.x, s.x, rise), lerp(land.at(wake.x, wake.z) + 1.4, y + 1, rise), lerp(wake.z, s.z, rise)); sound.air({ shore: 1, wind: 0.2, rain: 0, day: 1, fire: 0, region: 'coast', under: false, fog: 0 }, now); scene.draw(now, dt, lerp(FILM.dawn, this.to.hour, rise), hero.root.position, WELL, 0, 200); if (rise >= 1) this.over = true;
  }
  override close() { super.close(); this.ship.gone(); this.drift.forEach((c) => this.scene.stage.scene.remove(c.mesh)); this.scene.ground.swell.value = 0; this.scene.sky = null; this.scene.stage.pitch = 0; this.scene.stage.quick = true; this.scene.things.hero.root.visible = true; }
}

/** The lamp of the north lighthouse burns again. */
export class LampFilm extends Film {
  private view: { turn: number; pitch: number }; private n; constructor(scene: Scene, sound: Sound, private hour: () => number) { super(scene, sound); this.n = scene.land.places.find((p) => p.id === 'north')!; const at = landing(scene.land); this.view = clearView(scene, { x: this.n.x, y: this.n.y + 7, z: this.n.z }, Math.atan2(this.n.x - at.x, this.n.z - at.z) + 0.6, 46, 6); scene.things.beamAt = 0; }
  protected play(now: number, dt: number) { const { t, n, scene, sound } = this, on = soft(2.6, 4.2, t); if (this.cue(2.6)) { sound.play('ignite'); sound.play('friend'); } scene.things.beamAt = on; this.black(Math.max(1 - t / 0.9, (t - 9.2) / 0.8)); this.look(lerp(34, 48, soft(0, 10, t)), lerp(this.view.pitch, this.view.pitch + 4, soft(0, 10, t)), this.view.turn + t * 0.03, n.x, n.y + lerp(13, 10, soft(2, 9, t)), n.z); this.say('북쪽 등대가 다시 켜졌습니다', soft(4.6, 5.6, t) * (1 - soft(8.4, 9.2, t))); /* Walls between the eye and the player open up, so the scene is centred well beside the tower. */ scene.draw(now, dt, this.hour(), vec(n.x + Math.cos(this.view.turn) * 26, n.y, n.z - Math.sin(this.view.turn) * 26), WELL, 0, 200); if (t > 10) this.over = true; }
  override close() { super.close(); this.scene.things.beamAt = 1; this.scene.stage.pitch = 0; }
}

/** The ship sails home with the keeper, the player and the dog. */
export class HomeFilm extends Film {
  private ship = new Vessel(this.scene, ['packet'], 1); private a: ReturnType<typeof anchorage>;
  constructor(scene: Scene, sound: Sound, days: number, bye: () => void) { super(scene, sound, false); this.a = anchorage(scene.land); scene.things.hero.root.visible = scene.things.dog.root.visible = false; scene.stage.reveal(Array(CELLS * CELLS).keys(), true); scene.stage.quick = true; const e = $(`<div class="fate"><div><h1>${days}일 만의 귀향</h1><p>보리와 함께 집으로 돌아갑니다</p></div><div class="go"><p>이어 하기를 누르면 섬에서 계속 지낼 수 있습니다</p><button>처음으로</button></div></div>`); e.querySelector('button')!.addEventListener('click', bye); this.el.append(e); setTimeout(() => e.classList.add('on'), 6500); }
  protected play(now: number, dt: number) { const { t, a, scene, sound } = this, out = a.out, d = 14 + Math.min(t, 60) * 0.9, x = a.x + Math.sin(out) * d, z = a.z + Math.cos(out) * d; if (this.cue(1)) sound.play('horn', 0.2); scene.sky = CLEAR; scene.ground.swell.value = 0.16; this.ship.ride(now, x, z, out - Math.PI / 2 + 0.25, 0.16); this.black(1 - t / 2); this.look(lerp(62, 76, soft(0, 30, t)), 7, out + 0.62 + t * 0.004, x, 9.5, z); sound.air({ shore: 1, wind: 0.3, rain: 0, day: 1, fire: 0, region: 'sea', under: false, fog: 0 }, now); scene.draw(now, dt, FILM.home, vec(x, 2, z), WELL, 0, 230); }
  override close() { super.close(); this.ship.gone(); this.scene.sky = null; }
}
