// How a player looks: body, face, hair and colours. Only a look, never a rule of play. Rules in design/gdd/people.md.
import { GROWTH } from './data.ts';
import { clamp } from './rng.ts';

/** Everything that is chosen. `tall` is in centimetres; `heavy`, `strong` and the face run from -1 to 1; colours are places in the lists below. */
export interface Look { tips: number; pants: number; boots: number; natural: boolean; weathered?: number; sex: 'm' | 'f'; tall: number; heavy: number; strong: number; skin: number; hair: string; dye: number; beard: string; eyes: number; shirt: number; legs: number; pack: number; face: Record<string, number> }
export const TALL = { min: 150, max: 200, m: 176, f: 164 };
/** Sliders of the face by part: key, name, what it is at the low end and at the high end. */
export const FEATURES: { part: string; list: [key: string, name: string, low: string, high: string][] }[] = [
  { part: '얼굴', list: [['jaw', '턱 너비', '갸름함', '각짐'], ['chin', '턱 끝', '짧음', '긺'], ['fat', '볼살', '홀쭉함', '통통함'], ['bones', '광대', '낮음', '높음'], ['age', '주름', '없음', '깊음']] },
  { part: '눈', list: [['eyes', '크기', '작음', '큼'], ['tilt', '눈매 기울기', '처짐', '올라감'], ['apart', '사이', '좁음', '넓음'], ['brow', '눈썹 높이', '낮음', '높음']] },
  { part: '코', list: [['nose', '너비', '좁음', '넓음'], ['bridge', '콧대', '낮음', '높음'], ['long', '길이', '짧음', '긺']] },
  { part: '입', list: [['mouth', '너비', '좁음', '넓음'], ['lips', '두께', '얇음', '도톰함']] },
];
const EDGES = FEATURES.flatMap((f) => f.list.map(([k]) => k));
/** What a face is built on, from 0 to 1; only whole faces set these. */
const ROOTS = ['asian', 'african'];
/** Whole faces to start from. */
export const FACES: Record<string, number>[] = [
  {},
  { asian: 1, age: -0.6, jaw: -0.42, fat: -0.24, tilt: 0.25, lips: 0.3, bridge: 0.3 },
  { asian: 0.9, jaw: 0.85, bones: 0.75, eyes: -0.45, chin: 0.4, brow: -0.45, tilt: 0.55 },
  { asian: 0.65, age: -1, jaw: -0.75, eyes: 0.95, lips: 0.5, nose: -0.55, fat: -0.12, chin: -0.2 },
  { age: -0.8, jaw: 0.4, bridge: 0.65, brow: 0.65, tilt: -0.55, mouth: 0.5 },
  { jaw: -0.8, fat: -0.75, bones: 0.8, bridge: 0.7, long: 0.45, lips: -0.4, tilt: 0.65 },
  { african: 1, age: -0.55, lips: 0.6, brow: 0.5, chin: -0.35, eyes: 0.45 },
  { african: 0.75, jaw: 0.8, bones: 0.6, mouth: 0.65, fat: -0.5, age: 0.35 },
  { fat: 0.24, chin: -0.38, nose: 0.65, eyes: 0.4, apart: 0.55, mouth: -0.45 },
  { age: 1, fat: -0.7, tilt: -0.7, long: 0.65, brow: -0.5, chin: 0.6 },
];
export const HAIRS = ['crop', 'short01', 'short03', 'short04', 'bob01', 'bob02', 'long01', 'ponytail01', 'braid01', 'afro01', 'twins', 'halfup', 'sidepony', 'lob', 'none'], BEARDS = ['none', 'stubble', 'short', 'lip', 'chin', 'full'];
/** Colours as the chooser shows them, and as they are multiplied into the pictures of the model. */
export const SKINS: [show: string, mul: string][] = [['#f0cdb4', '#fff6ee'], ['#e0b394', '#ffffff'], ['#cfa283', '#e6d2c4'], ['#b88a6b', '#cbb2a2'], ['#99705a', '#af9486'], ['#7b5746', '#94796c'], ['#5e4236', '#765f55'], ['#45302a', '#5c4b45']];
/** Hair as it shows; the pictures of hair are plain grey. */
export const DYES = ['#100d0b', '#1f1712', '#33261e', '#573c29', '#805836', '#b48d57', '#74301a', '#777470', '#d0ccc4'];
export const IRISES: [show: string, mul: string][] = [['#4a2f1d', '#8d6a50'], ['#24170f', '#4a3a30'], ['#7a5a2c', '#c9a062'], ['#5d7a45', '#9db982'], ['#4f7c9a', '#8fbfe0'], ['#7f8d94', '#c3d0d6']];
export const SHIRTS: [show: string, mul: string][] = [['#e2dfd6', '#e6e2d8'], ['#525c66', '#6b7680'], ['#8c7d58', '#a3946f'], ['#5f6853', '#78806c'], ['#38485f', '#4a5f80'], ['#8a6a2c', '#b8904a'], ['#4a3a36', '#5e4c48'], ['#a9a294', '#d8d0c0']];

export const TIPS = ['transparent', ...DYES];
export const FABRIC = ['#ffffff', '#cf9f70', '#969877', '#7996bc', '#786684', '#9e5353', '#54555d', '#373137'];
/** Trousers and packs: the first of each is the cloth as it is. */
export const TROUSERS: [show: string, mul: string][] = [['#75705c', '#ffffff'], ['#4f565e', '#a3b4cf'], ['#5a4636', '#c79f86'], ['#46503c', '#97b083'], ['#33322f', '#77757a'], ['#9a8864', '#ffe6b4']];
export const PACKS: [show: string, mul: string][] = [['#5c5c3c', '#ffffff'], ['#6d4a30', '#ffb690'], ['#44505c', '#a6b6e6'], ['#7a3f30', '#ff9080'], ['#3a3833', '#8c8896']];

const base = (o: Partial<Look>): Look => ({ tips: 0, pants: 3, boots: 0, natural: true, sex: 'm', tall: TALL.m, heavy: 0, strong: 0, skin: 1, hair: 'crop', dye: 2, beard: 'short', eyes: 0, shirt: 0, legs: 0, pack: 0, face: {}, ...o });
/** Looks for those who chose none, by seat: the first is the survivor of the story. */
export const SEATS: Look[] = [base({}), base({ sex: 'f', tall: 165, skin: 0, dye: 1, hair: 'bob02', beard: 'none', shirt: 1, face: FACES[1]! }), base({ skin: 0, dye: 3, shirt: 2, hair: 'short01', beard: 'stubble', face: FACES[4]! }), base({ skin: 4, dye: 1, shirt: 3, hair: 'short04', face: FACES[7]! })];
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(clamp(v, lo, hi) * 100) / 100 : or);
/** Makes a look from the outside safe: numbers inside their range and only what exists. What is missing comes from the seat. */
export function looks(raw: unknown, seat = 0): Look {
  const d = SEATS[seat % SEATS.length]!; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...d, face: { ...d.face } }; const q = raw as Record<string, unknown>, one = (v: unknown, of: string[], or: string) => (typeof v === 'string' && of.includes(v) ? v : or), at = (v: unknown, of: unknown[], or: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < of.length ? (v as number) : or);
  const f = (q.face && typeof q.face === 'object' ? q.face : {}) as Record<string, unknown>, face: Record<string, number> = {}; for (const k of [...EDGES, ...ROOTS]) if (Object.hasOwn(f, k)) { const v = num(f[k], ROOTS.includes(k) ? 0 : -1, 1, 0); if (v) face[k] = v; }
  const sex = q.sex === 'f' ? 'f' : q.sex === 'm' ? 'm' : d.sex; return { tips: at(q.tips, TIPS, 0), pants: at(q.pants, FABRIC, d.pants), boots: at(q.boots, FABRIC, 0), natural: q.natural !== false, sex, tall: Math.round(num(q.tall, TALL.min, TALL.max, TALL[sex])), heavy: num(q.heavy, -1, 1, 0), strong: num(q.strong, -1, 1, 0), skin: at(q.skin, SKINS, d.skin), hair: one(q.hair, HAIRS, d.hair), dye: at(q.dye, DYES, d.dye), beard: one(q.beard, BEARDS, d.beard), eyes: at(q.eyes, IRISES, d.eyes), shirt: at(q.shirt, SHIRTS, d.shirt), legs: at(q.legs, TROUSERS, d.legs), pack: at(q.pack, PACKS, d.pack), face };
}
/** Anybody at all. `rand` gives numbers from 0 to 1. */
export function anyone(rand: () => number): Look {
  const pick = (n: number) => Math.floor(rand() * n), soft = () => (rand() + rand() - 1) * 0.8, sex = rand() < 0.5 ? 'm' : 'f', whole = FACES[pick(FACES.length)]!, face: Record<string, number> = { ...whole }, dark = (whole.african ?? 0) > 0.3; for (const k of EDGES) face[k] = (face[k] ?? 0) + soft() * 0.6;
  return looks({ sex, tall: TALL[sex] + Math.round(soft() * 16), heavy: soft(), strong: soft(), skin: dark ? 4 + pick(4) : pick(5), hair: HAIRS[sex === 'f' ? 4 + pick(6) : [0, 1, 2, 3, 9, 10][pick(6)]!], dye: dark ? pick(2) : pick(DYES.length), beard: sex === 'f' ? 'none' : BEARDS[pick(BEARDS.length)], eyes: dark ? pick(2) : pick(IRISES.length), shirt: pick(SHIRTS.length), legs: pick(TROUSERS.length), pack: pick(PACKS.length), face });
}
/** How far a face slider takes its sculpted shape at its end, where the whole way would fold the skin. */
const REACH: Record<string, number> = { chin: 0.6 };
/** The same towards the low end: a nose or a mouth made small in every way at once would cave in. */
const LOW: Record<string, number> = { chin: 0.45, nose: 0.55, bridge: 0.5, long: 0.5, mouth: 0.6, lips: 0.7, fat: 0.6, jaw: 0.7 };
/** How far each sculpted shape of the model is taken for a look. */
export function shapesOf(l: Look): Record<string, number> {
  const up = (v: number) => Math.max(0, v); return { ...Object.fromEntries(Object.entries(l.face).map(([k, v]) => [k, ROOTS.includes(k) ? v : v * ((v < 0 ? LOW : REACH)[k] ?? 1)])), female: l.sex === 'f' ? 1 : 0, heavy: up(l.heavy), thin: up(-l.heavy), strong: up(l.strong), weak: up(-l.strong), young: 0, age: 0, tilt: 0, eyeSlope: l.face.tilt ?? 0 };
}

/** Always derive from the saved original. No extra growth after rejoining. */
const NEXT: Record<string, string> = {
  none: 'short04', short04: 'short01', short01: 'short03', short03: 'bob01',
  crop: 'bob01', bob01: 'bob02', bob02: 'long01',
};
/** How much hair each style takes, from none to long: one can only be cut or tied into what the hair is long enough for. */
const LONG: Record<string, number> = { none: 0, short04: 1, short01: 2, short03: 3, crop: 3, afro01: 3, bob01: 4, bob02: 5, lob: 5 };
export const trims = (hair: string): string[] => HAIRS.filter((h) => h !== hair && (LONG[h] ?? 6) <= (LONG[hair] ?? 6));
/** `cut`: the style the hair was last cut into and the hours since; it grows on from there. `shaven`: hours since the beard was last cut, if ever; it grows anew from there. */
export function islandLook(look: Look, hours: number, shaven?: number, cut?: { hair: string; hours: number }): Look {
  const base = shaven === undefined && !cut ? look : { ...look, ...(shaven === undefined ? {} : { beard: 'none' }), ...(cut ? { hair: cut.hair } : {}) };
  if (!base.natural || !Number.isFinite(hours) || hours < 24) return base;
  const days = Math.floor(hours / 24);
  let { hair, beard } = base;
  for (let i = 0; i < Math.min(6, Math.floor((cut ? cut.hours / 24 : days) / GROWTH.hairDays)); i++) hair = NEXT[hair] ?? hair;
  if (base.sex === 'm') {
    const [stubble, short, full] = GROWTH.beardDays, days = Math.floor((shaven ?? hours) / 24);
    if (days >= stubble && beard === 'none') beard = 'stubble';
    if (days >= short && beard === 'stubble') beard = 'short';
    if (days >= full) beard = 'full';
  }
  const weathered = Math.min(GROWTH.stages, Math.floor(days / GROWTH.weatherDays));
  if (!weathered && beard === base.beard && hair === base.hair) return base;
  return { ...base, hair, beard, weathered };
}
