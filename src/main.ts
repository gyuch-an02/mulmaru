// The front door: loads the island, shows the title over it, and hands over to a game.
import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import './client/style.css';
import { Sound } from './client/audio.ts';
import { Game, Scene, type Settings } from './client/game.ts';
import { animal, warmUp } from './client/gfx/actors.ts';
import { KINDS } from './client/gfx/beasts.ts';
import { loadHero } from './client/gfx/hero.ts';
import { loadSurfaces } from './client/gfx/surface.ts';
import { comeLater, loadStock, stock } from './client/gfx/stock.ts';
import shapes from 'virtual:shapes';
import { loadFire } from './client/gfx/flame.ts';
import { vec } from './client/gfx/shape.ts';
import { Loading } from './client/loading.ts';
import { inkAhead } from './client/icons.ts';
import { photograph } from './client/gfx/wares.ts';
import { Stage } from './client/gfx/stage.ts';
import { builtIn, LEVELS, lower, readLevel } from './client/quality.ts';
import { title, type Choice } from './client/ui.ts';
import { install, manual, params, seedFrom } from './hook.ts';
import type { Model } from './client/mirror.ts';
import { CLEAR } from './client/films.ts';
import { figure } from './client/gfx/figure.ts';
import { POSE, TIPS } from './sim/data.ts';
import type { Look } from './sim/look.ts';
import { refusal, tell, tellWay } from './client/trouble.ts';
import { isles, keepRoom } from './net/isles.ts';
import { faultOf } from './net/room.ts';
import { desktop, playAlone, playTogether, type Link } from './net/link.ts';
import { FIELDS } from './sim/land.ts';

const kept = JSON.parse(localStorage.getItem('mulmaru.set') ?? '{}') as Partial<Settings>, settings: Settings = { vol: kept.vol ?? 0.7, mix: { music: 1, fx: 1, nature: 1, ...kept.mix }, steady: kept.steady ?? true, level: kept.level || 'low' in kept ? readLevel(kept) : 'mid', auto: kept.auto ?? true, picked: kept.picked === true, guide: kept.guide ?? true }, sound = new Sound(), stage = new Stage(document.getElementById('game') as HTMLCanvasElement), loading = document.querySelector<HTMLElement>('.loading')!, SUNSET = 18.35;
stage.steady = !!settings.steady;
const apply = () => { if (stage.steady !== !!settings.steady) { stage.steady = !!settings.steady; stage.lean = 0; } sound.vol = settings.vol; sound.mix = settings.mix; stage.setLevel(settings.level, settings.auto); localStorage.setItem('mulmaru.set', JSON.stringify(settings)); }; sound.vol = settings.vol; sound.mix = settings.mix; stage.setLevel(settings.level, settings.auto);
const save = isles().find((i) => i.seed !== undefined), seed = seedFrom(save?.seed ?? Math.floor(Math.random() * 2 ** 31)); let scene: Scene, game: Game | null = null, menu: HTMLElement | null = null, frames = 0, /** pictures since the eye came to this place */ here = 0, then = performance.now(), /** when the title came */ opened = Infinity;

const sceneFor = (s: number, lay: number) => { if (scene.seed !== s || scene.land.lay !== lay) { stage.clear(); scene = new Scene(stage, s, lay); } return scene; };
const quit = (why = '') => { game?.close(); if (why) sessionStorage.setItem('mulmaru.why', why); location.href = location.pathname; };
function begin(c: Choice) {
  stage.remind();
  sound.wake(); const g = new Game(stage, sound, settings, apply, () => quit(), sceneFor); g.opens = params.has('film') || (!manual && !params.has('scene')); let link: Link; const hear: typeof g.hear = (e) => { if (e.e === 'refused') { quit(String(e.why)); return; } g.hear(e); if (e.e === 'room') keepRoom(String(e.code)); if (e.e === 'hello' && !game) { game = g; here = 0; stock.later = false; menu?.remove(); menu = null; } };
  const early: Parameters<typeof hear>[0][] = []; let ready = false; const gate: typeof hear = (e) => { if (ready) hear(e); else early.push(e); };
  if (c.how === 'load') try { link = playAlone({ key: c.key }, gate); } catch (e) { console.error('the island could not be opened', e); quit('broken'); return; }
  else link = c.how === 'new' ? playAlone({ diff: c.diff, seed: seedFrom(save ? Math.floor(Math.random() * 2 ** 31) : seed), made: c.made }, gate) : playTogether(c.how === 'join' ? { code: c.code, at: c.at, last: c.last } : { diff: c.diff }, c.name, gate, c.made); g.link = link; ready = true; early.forEach(hear);
}
// Behind the title the dog sits in the reeds at sunset, waiting.
const [fx, fz] = FIELDS[0]!, wait = vec(fx, 0, fz); function idle(t: number, dt: number) { const { land, things } = scene; wait.y = land.at(fx, fz); things.hero.root.visible = false; things.dogTo(fx, fz, 2.75 + Math.sin(t * 0.1) * 0.3, 'sit'); stage.goal = 11; stage.pitch = 5.5; stage.turnGoal = 2.1 + (stage.steady ? 0 : Math.sin(t * 0.05) * 0.12); scene.draw(t, dt, SUNSET, vec(fx + 1.1, wait.y + 0.55, fz + 1.9), { hp: 100, warm: 100 }, 0.5, 200); }
/** The person being made stands on the morning beach, beside the choices. */
let posing: { look: Look; turn: number; head: boolean } | null = null, nearness = 0;
const model: Model = { show(look, turn, head) { if (!posing) { stage.quick = true; scene.sky = CLEAR; nearness = head ? 1 : 0; } posing = { look, turn, head }; /* the grass lies flat, so nothing hides the person */ scene.ground.bed.value = 1.35; }, hide() { posing = null; scene.ground.bed.value = 0; stage.quick = true; scene.sky = null; }, shot: (look, close, turn) => figure(stage.renderer, { tint: 0, body: '', head: '', look }, true, turn ?? (close ? 0.2 : 0.35), close ? 0.145 : 0.21) };
function pose(t: number, dt: number, p: NonNullable<typeof posing>) {
  const { things, land } = scene, s = land.start, hero = things.hero, y = things.stand(s.x, s.z, 1.25), at = hero.root.position.set(s.x, y, s.z); hero.root.visible = true; hero.dress({ tint: 0, body: '', head: '', look: p.look }); hero.hold(''); hero.root.rotation.y = POSE.turn + p.turn; hero.update(t, dt, { speed: 0, pose: 'idle', busy: '', wade: 0, floor: things.under, warm: false, mood: { cold: 0, tired: 0, hurt: 0 } }); if (p.head) hero.still(); things.dogTo(s.x + Math.cos(POSE.turn) * -0.95 - 0.5, s.z - 0.7, POSE.turn, 'sit');
  nearness += ((p.head ? 1 : 0) - nearness) * Math.min(1, dt * 6); const k = nearness * nearness * (3 - 2 * nearness), far = POSE.whole + (POSE.head - POSE.whole) * k, up = POSE.middle + (hero.headAt() + 0.04 - POSE.middle) * k, aside = Math.tan(stage.camera.fov * Math.PI / 360) * stage.camera.aspect * far * POSE.aside; stage.aim(far, POSE.pitch, POSE.turn, vec(at.x + Math.cos(POSE.turn) * aside, y + up, at.z - Math.sin(POSE.turn) * aside)); scene.draw(t, dt, POSE.hour, at, { hp: 100, warm: 100 }, 0, 200);
}
/** The first pictures are up: the loading screen goes and the title comes. */
function open() { /* what is left to paint goes on in a hurry, then the picture melts into the view it shows */ const film = loading.querySelector('video')!, left = manual || film.paused || film.ended ? 0 : film.duration - film.currentTime, melt = () => { loading.classList.add('ready'); setTimeout(() => loading.remove(), 1600); }; if (left > 0) { film.playbackRate = Math.min(8, Math.max(1, left / 1.4)); film.onended = melt; setTimeout(melt, 1900); } else melt(); const why = sessionStorage.getItem('mulmaru.why') ?? ''; sessionStorage.removeItem('mulmaru.why'); const pick = params.get('scene'); if (pick) begin({ how: 'new', diff: pick }); else { menu = title(begin, location.protocol !== 'file:', why, model); document.body.append(menu); /* the painted name moves onto the real one, so the two never show side by side */ const at = menu.querySelector('h1')?.getBoundingClientRect(); if (at) for (const h of loading.querySelectorAll('h1')) Object.assign(h.style, { left: `${at.left}px`, top: `${at.top + at.height / 2}px` }); } }
let breeze = 0;
window.addEventListener('pointerdown', () => { sound.wake(); if (!game) sound.play('click'); }, true);
window.addEventListener('keydown', e => { if (!e.repeat) sound.wake(); }, true);
/** A fault of the page during play is told like one of the rules; before play the loading screen tells of it. */
const stumbled = (e: unknown) => game?.hear({ e: 'trouble', k: 'rule', why: faultOf(e) });
window.addEventListener('error', e => { /* a notice of the browser, not a fault */ if (!/^ResizeObserver/.test(e.message)) stumbled(e.error ?? e.message); }); window.addEventListener('unhandledrejection', e => stumbled(e.reason));
function frame(now: number, dt: number) {
  if (!game && now >= breeze) {
    breeze = now + 0.25;
    sound.air({ shore: posing ? 0.9 : 0.55, wind: 0.42, rain: 0, day: 0.75, fire: 0, region: 'field', under: false, fog: 0 }, now);
  }
  const titleTrees = !game && !posing;
  if (scene.ground.titleTrees !== titleTrees) { scene.ground.titleTrees = titleTrees; scene.ground.stale = true; }
  if (game) { game.frame(dt); } else if (posing) pose(now, dt, posing); else idle(now, dt); if (++frames === 3) { opened = performance.now(); open(); } if (++here === 4 && !manual) comeLater(); }

const bar = new Loading(loading); loading.querySelector('p')!.textContent = TIPS[Math.floor(Math.random() * TIPS.length)]!;
/** A start that did not come to its end, or whose graphics card stopped, is made again with less at once. */
const AGAIN = 'mulmaru.again', tried = sessionStorage.getItem(AGAIN) !== null, calm = tried || !!bar.stuck;
stage.onRefused = (names, why) => tell('refused', refusal(names, why));
async function ready() {
/* Building the island holds this thread for seconds. A film that already plays goes on by itself, one that has not begun would wait. */
if (!manual) { const film = loading.querySelector('video')!; await Promise.race([new Promise((r) => { if (film.currentTime > 0) r(0); film.addEventListener('timeupdate', r, { once: true }); film.play().catch(r); }), new Promise((r) => setTimeout(r, 1500))]); }
await bar.begin('files'); const bodies = warmUp(); await stage.start(); if (stage.gone) throw new Error(stage.gone); if (!settings.picked && settings.level === 'mid' && (builtIn(stage.card) || tried)) { settings.level = 'low'; apply(); } /* for the log of the app */ console.info(`start: card ${JSON.stringify([stage.card?.vendor, stage.card?.architecture, stage.level])}`); await Promise.all([bodies, loadHero(), loadSurfaces(), loadFire(), loadStock(shapes)]); await bar.begin('island'); scene = new Scene(stage, seed, save?.lay); await bar.begin('things'); await photograph(stage.renderer); inkAhead(); if (!manual) { await bar.begin('plan'); const beasts = KINDS.map((k) => animal(k)); beasts.forEach((b) => stage.scene.add(b.root)); scene.things.hero.dress({ tint: 0, body: '', head: '' }); scene.things.hero.hold('bow'); await stage.warm(vec(-43, 2, 725), { wait: () => bar.begin('shaders'), count: (n, of) => bar.count(n, of), draw: () => bar.begin('light') }, calm); bar.done(); beasts.forEach((b) => stage.scene.remove(b.root)); scene.things.hero.hold(''); } stage.reveal(stage.cover.keys(), true);
}
try { await Promise.race([ready(), new Promise<never>((_, no) => { stage.onLost = (why) => { stage.gone = why; no(new Error(`graphics card stopped. ${why}`)); }; })]); const before = sessionStorage.getItem(AGAIN); sessionStorage.removeItem(AGAIN); stage.onLost = () => quit('card'); if (before) tell('lost', { told: '켜는 동안 그래픽카드가 한 번 멈춰 다시 시작했습니다', why: before, help: '자주 그러면 그래픽 드라이버를 최신으로 바꿔 주십시오' }); void tellWay(); }
catch (e) { console.error('the start failed', e); if (!tried && stage.gone) { sessionStorage.setItem(AGAIN, stage.gone); location.reload(); } else { const way = await desktop?.another?.(String(e)); if (way === 'again') bar.another(); else bar.failed(e instanceof Error ? e.message : String(e), () => { sessionStorage.removeItem(AGAIN); if (desktop?.again) desktop.again(); else location.reload(); }, way === 'none'); } throw e; }
install({ get scene() { return game ? 'play' : 'title'; }, get state() { return game?.state ?? null; }, press: (c: string) => game?.press(c), hold: (c: string, on: boolean) => game?.hold(c, on), step: (n = 1, draw = true) => { stage.blind = true; for (let i = 0; i < n; i++) { if (i === n - 1) stage.blind = !draw; frame(performance.now() / 1000, 1 / 60); } stage.blind = false; }, get frames() { return frames; }, get world() { return (game?.link as { world?: unknown } | undefined)?.world; }, get stage() { return stage; }, get game() { return game; } } as never);
if (!manual) stage.renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.1, (now - then) / 1000); then = now; /* the first seconds are busy with loading and say nothing about the card */ if (stage.auto && !document.hidden && (frames > 240 || now - opened > 8000)) { stage.pacer.push(dt); /* what the player chose by hand stays */ if (stage.pacer.beaten && !settings.picked && settings.level !== 'low') { settings.level = lower(settings.level); apply(); game?.ui.say('sun', `화면이 느려 화질을 '${LEVELS[settings.level].name}'으로 낮췄습니다`); } } frame(now / 1000, dt); });
