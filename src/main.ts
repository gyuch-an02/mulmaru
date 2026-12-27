// The front door: loads the island, shows the title over it, and hands over to a game.
import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import './client/style.css';
import { Sound } from './client/audio.ts';
import { Game, Scene, type Settings } from './client/game.ts';
import { animal, warmUp } from './client/gfx/actors.ts';
import { KINDS } from './client/gfx/beasts.ts';
import { loadHero } from './client/gfx/hero.ts';
import { vec } from './client/gfx/shape.ts';
import { photograph } from './client/gfx/wares.ts';
import { Stage } from './client/gfx/stage.ts';
import { title, type Choice } from './client/ui.ts';
import { install, manual, params, seedFrom } from './hook.ts';
import { playAlone, playTogether, savedGame, type Link } from './net/link.ts';
import { FIELDS } from './sim/land.ts';

const settings: Settings = { vol: 0.7, low: false, ...(JSON.parse(localStorage.getItem('mulmaru.set') ?? '{}') as Partial<Settings>) }, sound = new Sound(), stage = new Stage(document.getElementById('game') as HTMLCanvasElement), loading = document.querySelector<HTMLElement>('.loading')!, SUNSET = 18.35;
const apply = () => { sound.vol = settings.vol; if (stage.low !== settings.low) { stage.low = settings.low; stage.resize(); } localStorage.setItem('mulmaru.set', JSON.stringify(settings)); }; sound.vol = settings.vol; stage.low = settings.low;
const save = savedGame(), seed = seedFrom(save?.seed ?? Math.floor(Math.random() * 2 ** 31)); let scene: Scene, game: Game | null = null, menu: HTMLElement | null = null, frames = 0, then = performance.now();

const sceneFor = (s: number, lay: number) => { if (scene.seed !== s || scene.land.lay !== lay) { stage.clear(); scene = new Scene(stage, s, lay); } return scene; };
const quit = (why = '') => { game?.close(); if (why) sessionStorage.setItem('mulmaru.why', why); location.href = location.pathname; };
function begin(c: Choice) {
  sound.wake(); const g = new Game(stage, sound, settings, apply, () => quit(), sceneFor); g.opens = params.has('film') || (!manual && !params.has('scene')); let link: Link; const hear: typeof g.hear = (e) => { if (e.e === 'refused') { quit(String(e.why)); return; } g.hear(e); if (e.e === 'hello' && !game) { game = g; menu?.remove(); menu = null; } };
  const early: Parameters<typeof hear>[0][] = []; let ready = false; const gate: typeof hear = (e) => { if (ready) hear(e); else early.push(e); };
  link = c.how === 'load' ? playAlone(null, gate) : c.how === 'new' ? playAlone(c.diff, gate, seedFrom(save ? Math.floor(Math.random() * 2 ** 31) : seed)) : playTogether(c.how === 'join' ? { code: c.code, at: c.at } : { diff: c.diff }, c.name, gate); g.link = link; ready = true; early.forEach(hear);
}
// Behind the title the dog sits in the reeds at sunset, waiting.
const [fx, fz] = FIELDS[0]!, wait = vec(fx, 0, fz); function idle(t: number, dt: number) { const { land, things } = scene; wait.y = land.at(fx, fz); things.hero.root.visible = false; things.dogTo(fx, fz, 2.75 + Math.sin(t * 0.1) * 0.3, 'sit'); stage.goal = 11; stage.pitch = 5.5; stage.turnGoal = 2.1 + Math.sin(t * 0.05) * 0.12; scene.draw(t, dt, SUNSET, vec(fx + 1.1, wait.y + 0.55, fz + 1.9), { hp: 100, warm: 100 }, 0.5, 200); }
/** The first pictures are up: the loading screen goes and the title comes. */
function open() { loading.style.opacity = '0'; setTimeout(() => loading.remove(), 1300); const why = sessionStorage.getItem('mulmaru.why') ?? ''; sessionStorage.removeItem('mulmaru.why'); const pick = params.get('scene'); if (pick) begin({ how: 'new', diff: pick }); else { menu = title(save, begin, location.protocol !== 'file:', why); document.body.append(menu); } }
function frame(now: number, dt: number) { if (game) { game.frame(dt); } else idle(now, dt); if (++frames === 3) open(); }

const bodies = warmUp((p) => loading.style.setProperty('--p', String(p * 0.6))); await stage.start(); await Promise.all([bodies, loadHero()]); scene = new Scene(stage, seed, save?.lay); await photograph(stage.renderer); loading.style.setProperty('--p', '0.75'); if (!manual) { const beasts = KINDS.map((k) => animal(k)); beasts.forEach((b) => stage.scene.add(b.root)); scene.things.hero.dress({ tint: 0, body: '', head: '' }); await stage.warm(vec(-43, 2, 725)); beasts.forEach((b) => stage.scene.remove(b.root)); } stage.reveal(Array(65536).keys(), true); loading.style.setProperty('--p', '0.8');
install({ get scene() { return game ? 'play' : 'title'; }, get state() { return game?.state ?? null; }, press: (c: string) => game?.press(c), hold: (c: string, on: boolean) => game?.hold(c, on), step: (n = 1, draw = true) => { stage.blind = true; for (let i = 0; i < n; i++) { if (i === n - 1) stage.blind = !draw; frame(performance.now() / 1000, 1 / 60); } stage.blind = false; }, get frames() { return frames; }, get world() { return (game?.link as { world?: unknown } | undefined)?.world; }, get stage() { return stage; }, get game() { return game; } } as never);
if (!manual) stage.renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.1, (now - then) / 1000); then = now; frame(now / 1000, dt); });
