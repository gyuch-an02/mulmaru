// The rod: waiting for a bite, answering it, and the struggle on the line until the fish lies on the bank.
import { count, make, take } from './bag.ts';
import { FISH, FISHING, ITEMS, KNOW, SHOAL } from './data.ts';
import { hooked, noted } from './dex.ts';
import { shoalAt } from './events.ts';
import type { Player, World } from './sim.ts';
import { deed, knows, level, luck, practise } from './skills.ts';

/** What hangs on somebody's hook. `far`: 1 out in the water, 0 on the bank. `pull`: how taut the line is, it breaks at 1. `side`: where a fish runs, seen by who holds the rod: 1 to the right. */
export interface Line { k: string; n: number; cm?: number; power: number; far: number; pull: number; side: -1 | 0 | 1; next: number; slack: number; on: boolean; lean: -1 | 0 | 1 }
const F = FISHING.fight, lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One step of the struggle. Tells how it ended: on the bank, a broken line, a hook shaken off, or not yet. `skill` 0 to 1 softens the pull. */
export function wrestle(l: Line, dt: number, rand: () => number, skill = 0): 'landed' | 'snap' | 'slip' | null {
  /* it tires */ l.power = Math.max(Math.min(l.power, F.spent), l.power - F.tires * dt);
  if (FISH[l.k] && (l.next -= dt) <= 0) { l.side = l.side ? 0 : rand() < 0.5 ? -1 : 1; const [a, b] = l.side ? F.runs : F.rests; l.next = lerp(a, b, rand()) * (l.side ? 0.7 + l.power * 0.6 : 1.35 - l.power * 0.7); }
  const runs = l.side !== 0, held = runs && l.lean === -l.side, wrong = runs && l.lean === l.side, soft = 1 - skill * F.skill, hard = (0.6 + l.power) * soft;
  if (l.on) { l.far -= dt / (F.reel[0] + F.reel[1] * l.power) * (runs ? (held ? 0.55 : 0.1) : 1); l.pull += dt * hard * (runs ? (held ? F.taut.held : F.taut.run) : F.taut.calm) * (wrong ? 1.4 : 1); }
  else { l.pull += dt * (runs && !held ? F.taut.drag * hard * (wrong ? 1.4 : 1) : -F.eases); l.far += dt * (runs ? F.flees * l.power * (held ? 0.3 : 1) : 0.015); }
  l.pull = Math.max(0, l.pull); l.slack = l.pull < F.loose ? l.slack + dt : 0;
  return l.pull >= 1 ? 'snap' : l.far <= 0 ? 'landed' : FISH[l.k] && (l.slack > F.shakes || l.far > F.out) ? 'slip' : null;
}
/** How hard a fish of this length pulls, 0 to 1. */
export function strength(k: string, cm: number) { const f = FISH[k]!, [a, b] = f.cm, t = (cm - a) / Math.max(1, b - a); return f.big ? lerp(0.6, 1, t) : lerp(0.12, 0.5, t); }

/** Answers a bite. Too early it scares the fish; in time something hangs on the hook, and only its weight tells what. */
export function reel(w: World, p: Player) {
  if (p.busy?.what !== 'fish') return; const t = w.tool(p, 'rod'), on = p.nibble > w.clock; p.busy = null; p.nibble = 0; w.emit(p.id, { e: 'busy', what: '', secs: 0 }); if (!on || !t) return w.no(p, 'early');
  const lure = ITEMS[t.k]!.tool!.lure ?? 1, l = luck(p, w.diff) + level(p, 'fish') * 0.03, bait = count(p.bag, 'bait') > 0; w.wearDown(p, t); take(p.bag, 'bait', 1);
  /* in a shoal there is no room for rubbish, small ones hang on every hook of the line, and great ones hunt them */ const shoal = shoalAt(w, p.x, p.z), list = FISHING.of.filter(([k]) => !shoal || k === 'fish' || FISHING.rare.includes(k)).map(([k, share, a, b]) => [k, share * (FISHING.rare.includes(k) ? (1 + l * 8) * lure : k !== 'fish' && bait ? FISHING.clean : 1), a, b] as const); let q = w.rand() * list.reduce((s, o) => s + o[1], 0); const [k, , a, b] = list.find((o) => (q -= o[1]) <= 0) ?? list[0]!, f = k === 'fish' ? hooked(w, p, l * 8, lure * (shoal ? SHOAL.big : 1)) : null;
  const many = f && shoal && !FISH[f.k]!.big ? 1 + Math.floor(w.rand() * SHOAL.many * 0.999) : 1;
  p.line = { k: f?.k ?? k, n: f ? many : Math.floor(lerp(a, b + 1, w.rand() * 0.999)), ...(f ? { cm: f.cm } : {}), power: f ? strength(f.k, f.cm) + (many - 1) * 0.08 : FISHING.junk, far: 1, pull: 0.3, side: 0, next: lerp(...F.rests, w.rand()), slack: 0, /* the key that answered the bite is still down; the page says so if not, however late */ on: true, lean: 0 };
  w.start(p, 'reeling', F.most, () => lose(w, p, 'slip'), true, undefined, t.k); told(w, p);
}
const told = (w: World, p: Player) => { const l = p.line!; w.emit(p.id, { e: 'tug', far: l.far, pull: l.pull, side: l.side }); };
function lose(w: World, p: Player, why: 'snap' | 'slip') { p.line = undefined; if (p.busy?.what === 'reeling') p.busy = null; w.emit(p.id, { e: 'busy', what: '', secs: 0 }); practise(w, p, 'fish', 1); w.no(p, why); }
/** Holds the reel or lets the line run, and leans the rod to a side. */
export function pull(p: Player, on: boolean, lean: number) { if (p.line) { p.line.on = on; p.line.lean = Math.sign(lean) as Line['lean'] || 0; } }
/** The struggle of everybody with something on the hook. */
export function angle(w: World, p: Player, dt: number) {
  const l = p.line; if (!l) return; if (p.busy?.what !== 'reeling') { p.line = undefined; return; }
  const end = wrestle(l, dt, () => w.rand(), Math.min(1, level(p, 'fish') / 5 * 0.7 + (knows(p, 'patient') ? KNOW.patient * 0.4 : 0))); if (!end) return told(w, p); if (end !== 'landed') return lose(w, p, end);
  p.line = undefined; p.busy = null; w.emit(p.id, { e: 'busy', what: '', secs: 0 }); const s = make(l.k, l.n, w.hour); if (s.d) s.d = 0.4; if (l.cm) { deed(w, p, 'fish'); w.tally(p, 'fish', l.n); }
  practise(w, p, 'fish', l.cm ? 3 + Math.round(l.power * 3) : 1); w.emit(p.id, { e: 'caught', k: l.k, ...(l.cm ? { cm: l.cm, top: noted(w, p, l.k, l.cm, l.n) } : { junk: !FISHING.rare.includes(l.k) }) }); w.give(p, [s]);
}
