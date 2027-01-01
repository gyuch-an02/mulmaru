// Sky, tide and air temperature as pure functions of the seed and the hour.
import { BREW, DAMP, DEEP, MINE, PROPS, SEASON, TIDE } from './data.ts';
import { deepAt } from './deep.ts';
import type { Land } from './land.ts';
import { clamp, hash, lerp, rng, step } from './rng.ts';

export type Sky = 'clear' | 'cloud' | 'rain' | 'storm' | 'fog';
export interface Weather { kind: Sky; cloud: number; rain: number; fog: number; wind: number; chill: number }
const LOOK: Record<Sky, Omit<Weather, 'kind'>> = { clear: { cloud: 0.12, rain: 0, fog: 0, wind: 0.25, chill: 0 }, cloud: { cloud: 0.75, rain: 0, fog: 0.05, wind: 0.4, chill: -2 }, rain: { cloud: 0.95, rain: 0.6, fog: 0.15, wind: 0.5, chill: -4 }, storm: { cloud: 1, rain: 1, fog: 0.2, wind: 1, chill: -7 }, fog: { cloud: 0.6, rain: 0, fog: 1, wind: 0.08, chill: -2 } };
export const SPELL = 6;
/** The day has a mood and each quarter of it draws from that mood, so days differ from one another. */
export function skyOf(seed: number, spell: number): Sky {
  const day = Math.floor(spell / 4), d = rng(hash(seed, day, 11))(), q = rng(hash(seed, spell, 12))();
  // The first evening is always clear: a golden sunset is how the island says hello.
  if (day === 0) return 'clear';
  if (d < 0.4) return q < 0.72 ? 'clear' : q < 0.94 ? 'cloud' : 'fog';
  if (d < 0.6) return q < 0.6 ? 'cloud' : q < 0.8 ? 'fog' : 'clear';
  if (d < 0.86) return q < 0.5 ? 'rain' : q < 0.85 ? 'cloud' : 'fog';
  return day < 2 ? 'rain' : q < 0.55 ? 'storm' : q < 0.85 ? 'rain' : 'cloud';
}
export function weatherAt(seed: number, hour: number): Weather {
  const s = Math.floor(hour / SPELL), k = step(SPELL - 1.2, SPELL, hour - s * SPELL), a = skyOf(seed, s), b = skyOf(seed, s + 1), A = LOOK[a], B = LOOK[b], m = (f: keyof typeof A) => lerp(A[f], B[f], k);
  return { kind: k > 0.5 ? b : a, cloud: m('cloud'), rain: m('rain'), fog: m('fog'), wind: m('wind'), chill: m('chill') };
}
/** How wet the land lies after the sky of the last day, and how far its hollows are filled, both 0 to 1. The same for all who share an island. */
export function dampAt(seed: number, hour: number, sky: (hour: number) => Weather = (h) => weatherAt(seed, h)): { wet: number; pools: number } {
  let wet = 0, pools = 0; const first = Math.ceil((hour - DAMP.back) / DAMP.step) * DAMP.step;
  for (let h = first; h < hour; h += DAMP.step) { const dt = Math.min(DAMP.step, hour - h), w = sky(h), airs = DAMP.least + (1 - DAMP.least) * (daylight(h) * (1 - w.cloud * 0.6) + w.wind) / 2, go = w.rain > 0.02 ? 0 : airs; wet = clamp(wet + (w.rain * DAMP.soak - go * DAMP.dry) * dt); pools = clamp(pools + (w.rain * DAMP.fill - go * DAMP.drain) * dt); }
  return { wet, pools };
}
/** How far dark clouds have gathered, 0 to 1: they come up in the hours before rain and stand over the land while it falls, darker for a storm. Cloud that brings no rain is not among them, so the sky can be read. */
export function brewAt(seed: number, hour: number, sky: (hour: number) => Weather = (h) => weatherAt(seed, h)): number {
  let much = 0; for (let l = 0; l <= BREW.lead; l += BREW.step) { const r = sky(hour + l).rain; much = Math.max(much, step(0, 0.3, r) * (0.55 + 0.45 * r) * Math.sqrt(1 - l / BREW.lead)); } return much;
}
/** Where the wind blows to, as an angle like a facing. It turns slowly, and faster in a storm's days. */
export const windTo = (seed: number, hour: number) => (hash(seed, 31) % 628) / 100 + Math.sin(hour / 9 + seed) * 1.1 + Math.sin(hour / 23 + seed * 2) * 1.7;
/** Hours since the lowest water of the great tide nearest to this hour, less than 0 before it. It falls on the low water nearest to noon. */
export function greatTide(hour: number): number { const G = TIDE.great, n = Math.max(0, Math.round((hour - G.first) / G.every)), noon = G.first + n * G.every; return hour - (Math.round(noon / TIDE.period - 0.75) + 0.75) * TIDE.period; }
/** Height of the sea in metres. */
export function seaAt(hour: number): number { const G = TIDE.great, s = Math.sin((hour / TIDE.period) * Math.PI * 2), big = 1 - step(G.full, G.fades, Math.abs(greatTide(hour))); return s * lerp(TIDE.height, s < 0 ? G.low : G.high, big); }
/** Whether the sea is coming in, and the hours until it turns. */
export function tideTurn(hour: number): { rising: boolean; left: number } { const at = (((hour / TIDE.period) % 1) + 1) % 1, rising = at < 0.25 || at >= 0.75; return { rising, left: (((rising ? 1.25 : 0.75) - at) % 1) * TIDE.period }; }
export const tideIndex = (hour: number) => Math.floor(hour / TIDE.period - 0.25);
/** 0 at night, 1 in full day, with about an hour of dusk. */
export const daylight = (hour: number) => { const h = ((hour % 24) + 24) % 24; return step(5.2, 7, h) * (1 - step(18.6, 20.4, h)); };
/** How deep in winter the island is, 0 to 1. */
const height = (hour: number) => Math.cos((hour / 24 / SEASON.year) * Math.PI * 2);
export const winter = (hour: number) => Math.max(0, (height(hour) - SEASON.mild) / (1 - SEASON.mild)) * (hour < SEASON.year * 12 ? SEASON.first : 1);
/** How high the summer stands, 0 to 1. */
export const summer = (hour: number) => Math.max(0, (-height(hour) - SEASON.high) / (1 - SEASON.high));
/** What the year does to trees that shed: how far the leaves have turned, how many are gone, and how thick they lie below. */
export function foliageAt(hour: number): { turned: number; gone: number; lie: number } {
  const { k, left } = seasonAt(hour), long = (SEASON.year - 2 * (SEASON.year - winterFrom())) / 3, t = 1 - left / long, w = winter(hour);
  return k === 'autumn' ? { turned: step(0, 0.3, t), gone: step(0.45, 1, t) * 0.97, lie: step(0.12, 0.6, t) } : k === 'winter' ? { turned: 1, gone: 1, lie: 1 - step(0, 0.3, w) } : { turned: 0, gone: k === 'spring' ? 1 - step(0, 0.3, t) : 0, lie: 0 };
}
/** The day of the year on which the first cold comes. */
export const winterFrom = () => SEASON.year * (1 - Math.acos(SEASON.mild) / (Math.PI * 2));
/** The four seasons: winter as long as its cold lasts, and the rest of the year in three even parts. `left` is the days until the next. */
export function seasonAt(hour: number): { k: 'spring' | 'summer' | 'autumn' | 'winter'; left: number } {
  const Y = SEASON.year, day = (((hour / 24) % Y) + Y) % Y, from = winterFrom(), thaw = Y - from, third = (from - thaw) / 3; if (day >= from || day < thaw) return { k: 'winter', left: (day < thaw ? 0 : Y) + thaw - day };
  const on = day - thaw, i = Math.min(2, Math.floor(on / third)); return { k: (['spring', 'summer', 'autumn'] as const)[i]!, left: (i + 1) * third - on };
}
/** Whether this kind of plant shows above the ground now. */
export const inSeason = (kind: string, hour: number) => { const s = PROPS[kind]?.season; return !s || s.includes(seasonAt(hour).k); };
/** What a plant bears now and at no other time of the year, if it does. */
export const bearing = (kind: string, hour: number) => { const b = PROPS[kind]?.hand?.bears, s = seasonAt(hour); return b && s.k === b.in && s.left <= (b.last ?? Infinity) ? b : undefined; };
export function airTemp(land: Land, w: Weather, x: number, z: number, hour: number): number {
  const deep = deepAt(x, z); if (deep) return DEEP.air[deep.id] ?? MINE.air[deep.id]!; const c = land.climate(x, z), h = hour % 24, sun = Math.cos(((h - 14.5) / 24) * Math.PI * 2); return c.temp + sun * c.swing + w.chill - winter(hour) * SEASON.cold + summer(hour) * SEASON.heat - clamp((land.at(x, z) - 30) / 100) * 6;
}
/** The hours the sun comes up and goes down; the light in `stage.ts` follows the same arc. */
export const SUN = { up: 5.6, down: 20 };
/** Where the sun, or at night the moon, is on its way: `at` from 0 to 1, and the hours `left` until it sets. */
export function sunAt(hour: number): { day: boolean; at: number; left: number } { const h = ((hour % 24) + 24) % 24, day = h >= SUN.up && h < SUN.down, long = day ? SUN.down - SUN.up : 24 - SUN.down + SUN.up, gone = day ? h - SUN.up : (h - SUN.down + 24) % 24; return { day, at: gone / long, left: long - gone }; }
