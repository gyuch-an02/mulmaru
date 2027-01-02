// How a player looks: body, face, hair and colours. Only a look, never a rule of play. Rules in design/gdd/people.md.
import { GROWTH } from './data.ts';
import { clamp } from './rng.ts';

/** Everything that is chosen. `tall` is in centimetres; `heavy`, `strong` and the face run from -1 to 1; colours are places in the lists below. */
export interface Look { tips: number; pants: number; boots: number; natural: boolean; weathered?: number; sex: 'm' | 'f'; tall: number; heavy: number; strong: number; skin: number; hair: string; dye: number; beard: string; eyes: number; shirt: number; legs: number; pack: number; face: Record<string, number>; /** sliders of the hair (`STRANDS`), from -1 to 1 */ strand?: Record<string, number>; /** the fringe is combed back; only on hair that has one (`GROOMED`) */ swept?: boolean }
export const TALL = { min: 150, max: 200, m: 176, f: 164 };
/** Sliders of the face by part: key, name, what it is at the low end and at the high end. */
export const FEATURES: { part: string; list: [key: string, name: string, low: string, high: string][] }[] = [
  { part: '얼굴', list: [['jaw', '턱 너비', '갸름함', '각짐'], ['narrow', '턱 끝 너비', '뾰족함', '넓음'], ['chin', '턱 길이', '짧음', '긺'], ['fat', '볼살', '홀쭉함', '통통함'], ['bones', '광대 높이', '낮음', '높음'], ['cheek', '광대 너비', '좁음', '넓음'], ['ears', '귀 크기', '작음', '큼'], ['age', '주름', '없음', '깊음']] },
  { part: '눈', list: [['eyes', '눈 크기', '작음', '큼'], ['wide', '눈 길이', '짧음', '긺'], ['apart', '눈 간격', '좁음', '넓음'], ['tilt', '눈 기울기', '처짐', '올라감'], ['corner', '눈꼬리 각도', '처짐', '올라감']] },
  { part: '눈썹', list: [['brow', '눈썹 높이', '낮음', '높음'], ['slant', '눈썹 기울기', '처짐', '올라감'], ['between', '눈썹 간격', '좁음', '넓음'], ['thick', '눈썹 두께', '얇음', '두꺼움']] },
  { part: '코', list: [['nose', '코 너비', '좁음', '넓음'], ['bridge', '코 높이', '낮음', '높음'], ['long', '코 길이', '짧음', '긺'], ['wing', '콧볼 폭', '좁음', '넓음'], ['tip', '코끝 방향', '내려감', '올라감']] },
  { part: '입', list: [['mouth', '입 너비', '좁음', '넓음'], ['lips', '입술 두께', '얇음', '도톰함'], ['upper', '윗입술', '얇음', '도톰함'], ['lower', '아랫입술', '얇음', '도톰함'], ['curl', '입꼬리', '내려감', '올라감'], ['philtrum', '인중 길이', '짧음', '긺']] },
];
/** Sliders of the hair, in the same form. Only hair laid in cards (`GROOMED`) has a fringe of its own; only hair that hangs has a length. */
export const STRANDS: [key: string, name: string, low: string, high: string][] = [['fringe', '앞머리 길이', '짧음', '긺'], ['dense', '앞머리 숱', '적음', '많음'], ['lift', '뿌리 볼륨', '차분함', '풍성함'], ['fall', '머리 길이', '짧음', '긺']];
/** Styles made by `tools/hero/groom.py`. */
export const GROOMED = ['f_ponytail', 'f_bun', 'f_twins', 'f_bob', 'f_long'];
/** The hair as it is worn, by the name of its model: a fringe combed back has a model of its own. */
export const mane = (l: Pick<Look, 'hair' | 'swept'>) => (l.swept && GROOMED.includes(l.hair) ? `${l.hair}_swept` : l.hair);
const HANGS = ['f_ponytail', 'f_twins', 'f_bob', 'f_long', 'f_hush', 'f_wave', 'f_blunt', 'm_long', 'm_wolf'];
/** The sliders that do something on this style. */
export const strandsOf = (hair: string, swept = false) => STRANDS.filter(([k]) => hair !== 'none' && (k === 'fall' ? HANGS.includes(hair) : k === 'lift' || (!swept && GROOMED.includes(hair))));
const EDGES = FEATURES.flatMap((f) => f.list.map(([k]) => k));
/** What a face is built on, from 0 to 1; only whole faces set these. */
const ROOTS = ['asian', 'african'];
/** Whole faces to start from. */
export const FACES: Record<string, number>[] = [
  { asian: 1 },
  { jaw: -0.35, chin: -0.2, eyes: 0.3, nose: -0.2, lips: 0.2, asian: 1 },
  { jaw: 0.6, chin: 0.3, bones: 0.5, age: -0.6, eyes: -0.35, tilt: 0.3, asian: 1 },
  { fat: 0.2, age: -1, eyes: 0.5, nose: -0.3, lips: 0.25, asian: 1 },
  { chin: 0.35, fat: -0.4, age: -0.7, tilt: -0.3, bridge: 0.5, long: 0.25, asian: 1 },
  { jaw: -0.6, fat: -0.6, bones: 0.7, bridge: 0.6, long: 0.35, lips: -0.4, tilt: 0.55, asian: 1 },
  { african: 1, age: -0.55, lips: 0.6, brow: 0.5, chin: -0.35, eyes: 0.45 },
  { african: 0.75, jaw: 0.8, bones: 0.6, mouth: 0.65, fat: -0.5, age: 0.35 },
  { age: -0.7, fat: 0.4, chin: -0.38, nose: 0.5, eyes: 0.4, apart: 0.55, mouth: -0.45 },
  { asian: 1, age: 0.8, fat: -0.7, tilt: -0.7, long: 0.65, brow: -0.5, chin: 0.6 },
];
/** The hairstyles of men and of women as the chooser lays them out, from those of old to short and long ones. */
export const CUTS: Record<Look['sex'], [group: string, list: string[]][]> = {
  m: [['옛 머리', ['m_sangtu', 'm_chonggak']], ['짧은 머리', ['none', 'm_buzz', 'm_sports', 'm_dandy', 'm_gail', 'm_comma', 'm_perm']], ['긴 머리', ['m_leaf', 'm_wolf', 'm_long', 'm_bun']]],
  f: [['옛 머리', ['f_daenggi', 'f_jjok', 'f_eonjun']], ['짧은 머리', ['none', 'f_pixie', 'f_blunt', 'f_bob']], ['긴 머리', ['f_hush', 'f_long', 'f_wave', 'f_ponytail', 'f_bun', 'f_twins']]],
};
const cutsOf = (sex: Look['sex']) => CUTS[sex].flatMap(([, l]) => l);
export const HAIRS = [...new Set([...cutsOf('m'), ...cutsOf('f')])];
/** What the hairstyles of versions before 0.9.59 are worn as now, on a man and on a woman. */
const BEFORE: Record<string, [string, string]> = { crop: ['m_dandy', 'f_pixie'], short01: ['m_gail', 'f_pixie'], short03: ['m_dandy', 'f_pixie'], short04: ['m_buzz', 'f_pixie'], bob01: ['m_leaf', 'f_blunt'], bob02: ['m_leaf', 'f_bob'], lob: ['m_wolf', 'f_hush'], long01: ['m_long', 'f_long'], ponytail01: ['m_bun', 'f_ponytail'], sidepony: ['m_bun', 'f_ponytail'], halfup: ['m_long', 'f_long'], braid01: ['m_chonggak', 'f_daenggi'], twins: ['m_long', 'f_twins'], afro01: ['m_perm', 'f_wave'] };
/** A style this person can wear: an old name by its new one, and nothing made for the other sex. */
const styled = (hair: unknown, sex: Look['sex'], or: string): string => { const h = typeof hair === 'string' ? (Object.hasOwn(BEFORE, hair) ? BEFORE[hair]![sex === 'f' ? 1 : 0] : hair) : or, of = cutsOf(sex); return of.includes(h) ? h : of.includes(or) ? or : sex === 'f' ? 'f_bob' : 'm_dandy'; };
export const BEARDS = ['none', 'stubble', 'short', 'lip', 'chin', 'full'];
/** Colours as the chooser shows them, and as they are multiplied into the pictures of the model. */
export const SKINS: [show: string, mul: string][] = [['#f0cdb4', '#fff6ee'], ['#e0b394', '#ffffff'], ['#cfa283', '#e6d2c4'], ['#b88a6b', '#cbb2a2'], ['#99705a', '#af9486'], ['#7b5746', '#94796c'], ['#5e4236', '#765f55'], ['#45302a', '#5c4b45']];
/** Hair as it shows; the pictures of hair are plain grey. */
export const DYES = ['#100d0b', '#1f1712', '#33261e', '#573c29', '#805836', '#b48d57', '#74301a', '#777470', '#d0ccc4'];
export const IRISES: [show: string, mul: string][] = [['#4a2f1d', '#8d6a50'], ['#24170f', '#4d2f1e'], ['#7a5a2c', '#c9a062'], ['#5d7a45', '#9db982'], ['#4f7c9a', '#8fbfe0'], ['#7f8d94', '#c3d0d6']];
export const SHIRTS: [show: string, mul: string][] = [['#e2dfd6', '#e6e2d8'], ['#525c66', '#6b7680'], ['#8c7d58', '#a3946f'], ['#5f6853', '#78806c'], ['#38485f', '#4a5f80'], ['#8a6a2c', '#b8904a'], ['#4a3a36', '#5e4c48'], ['#a9a294', '#d8d0c0']];

export const TIPS = ['transparent', ...DYES];
export const FABRIC = ['#ffffff', '#cf9f70', '#969877', '#7996bc', '#786684', '#9e5353', '#54555d', '#373137'];
/** Trousers and packs: the first of each is the cloth as it is. */
export const TROUSERS: [show: string, mul: string][] = [['#75705c', '#ffffff'], ['#4f565e', '#a3b4cf'], ['#5a4636', '#c79f86'], ['#46503c', '#97b083'], ['#33322f', '#77757a'], ['#9a8864', '#ffe6b4']];
export const PACKS: [show: string, mul: string][] = [['#5c5c3c', '#ffffff'], ['#6d4a30', '#ffb690'], ['#44505c', '#a6b6e6'], ['#7a3f30', '#ff9080'], ['#3a3833', '#8c8896']];

const base = (o: Partial<Look>): Look => ({ tips: 0, pants: 3, boots: 0, natural: true, sex: 'm', tall: TALL.m, heavy: 0, strong: 0, skin: 1, hair: 'm_dandy', dye: 2, beard: 'short', eyes: 1, shirt: 0, legs: 0, pack: 0, face: {}, ...o });
/** Looks for those who chose none, by seat: the first is the survivor of the story. */
export const SEATS: Look[] = [base({ dye: 1, beard: 'none', face: FACES[0]! }), base({ sex: 'f', tall: 165, skin: 0, dye: 1, hair: 'f_bob', beard: 'none', shirt: 1, face: FACES[0]! }), base({ skin: 0, dye: 3, shirt: 2, hair: 'm_gail', beard: 'stubble', face: FACES[4]! }), base({ skin: 4, dye: 1, shirt: 3, hair: 'm_buzz', face: FACES[7]! })];
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(clamp(v, lo, hi) * 100) / 100 : or);
/** Makes a look from the outside safe: numbers inside their range and only what exists. What is missing comes from the seat. */
export function looks(raw: unknown, seat = 0): Look {
  const d = SEATS[seat % SEATS.length]!; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...d, face: { ...d.face } }; const q = raw as Record<string, unknown>, one = (v: unknown, of: string[], or: string) => (typeof v === 'string' && of.includes(v) ? v : or), at = (v: unknown, of: unknown[], or: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < of.length ? (v as number) : or);
  const f = (q.face && typeof q.face === 'object' ? q.face : {}) as Record<string, unknown>, face: Record<string, number> = {}; for (const k of [...EDGES, ...ROOTS]) if (Object.hasOwn(f, k)) { const v = num(f[k], ROOTS.includes(k) ? 0 : -1, 1, 0); if (v || k === 'asian') face[k] = v; }
  const s = (q.strand && typeof q.strand === 'object' ? q.strand : {}) as Record<string, unknown>, strand: Record<string, number> = {}; for (const [k] of STRANDS) if (Object.hasOwn(s, k)) { const v = num(s[k], -1, 1, 0); if (v) strand[k] = v; }
  if (!Object.hasOwn(s, 'dense') && Object.hasOwn(s, 'sheer')) { const v = num((num(s.sheer, -1, 1, 1) - 1) / 2, -1, 0, 0); if (v) strand.dense = v; } // saved when what is the middle now was the thick end: who chose then looks the same
  const sex = q.sex === 'f' ? 'f' : q.sex === 'm' ? 'm' : d.sex; return { tips: at(q.tips, TIPS, 0), pants: at(q.pants, FABRIC, d.pants), boots: at(q.boots, FABRIC, 0), natural: q.natural !== false, sex, tall: Math.round(num(q.tall, TALL.min, TALL.max, TALL[sex])), heavy: num(q.heavy, -1, 1, 0), strong: num(q.strong, -1, 1, 0), skin: at(q.skin, SKINS, d.skin), hair: styled(q.hair, sex, d.hair), dye: at(q.dye, DYES, d.dye), beard: one(q.beard, BEARDS, d.beard), eyes: at(q.eyes, IRISES, d.eyes), shirt: at(q.shirt, SHIRTS, d.shirt), legs: at(q.legs, TROUSERS, d.legs), pack: at(q.pack, PACKS, d.pack), face, ...(Object.keys(strand).length ? { strand } : {}), ...(q.swept === true ? { swept: true } : {}) };
}
/** Anybody at all. `rand` gives numbers from 0 to 1. */
export function anyone(rand: () => number): Look {
  const pick = (n: number) => Math.floor(rand() * n), soft = () => (rand() + rand() - 1) * 0.8, sex = rand() < 0.5 ? 'm' : 'f', whole = FACES[pick(FACES.length)]!, face: Record<string, number> = { ...whole }, dark = (whole.african ?? 0) > 0.3; for (const k of EDGES) face[k] = (face[k] ?? 0) + soft() * 0.6;
  return looks({ sex, tall: TALL[sex] + Math.round(soft() * 16), heavy: soft(), strong: soft(), skin: dark ? 4 + pick(4) : pick(5), hair: (h => h[pick(h.length)]!)(cutsOf(sex).filter((h) => h !== 'none')), dye: dark ? pick(2) : pick(DYES.length), beard: sex === 'f' ? 'none' : BEARDS[pick(BEARDS.length)], eyes: dark ? pick(2) : pick(IRISES.length), shirt: pick(SHIRTS.length), legs: pick(TROUSERS.length), pack: pick(PACKS.length), face, strand: Object.fromEntries(STRANDS.map(([k]) => [k, soft() * 0.7])), swept: rand() < 0.3 });
}
/** How far a face slider takes its sculpted shape at its end, where the whole way would fold the skin. */
const REACH: Record<string, number> = { chin: 0.6, african: 0.3 };
/** The same towards the low end: a nose or a mouth made small in every way at once would cave in. */
const LOW: Record<string, number> = { chin: 0.45, nose: 0.55, bridge: 0.5, long: 0.5, mouth: 0.6, lips: 0.7, fat: 0.6, jaw: 0.7 };
/** How far each sculpted shape of the model is taken for a look. The skin is painted for the fitted face (`asian`), so every face starts from that one: on any other, mouth and nostrils lie beside their picture. */
export function shapesOf(l: Look): Record<string, number> {
  const up = (v: number) => Math.max(0, v); const thick = l.strand?.dense ?? 0; return { ...l.strand, /* the model was made with the thin fringe in the middle: the user chose its thick end as the usual one */ sheer: 1 + thick * (thick < 0 ? 2 : 1), flat: up(-(l.strand?.lift ?? 0)), grow: up(l.strand?.fall ?? 0), ...Object.fromEntries(Object.entries(l.face).map(([k, v]) => [k, v * ((v < 0 ? LOW : REACH)[k] ?? 1)])), asian: 1, female: l.sex === 'f' ? 1 : 0, smile: 0.8 + (l.face.curl ?? 0) * (l.face.curl! < 0 ? 1.3 : 0.9), lid: (l as any).lid ?? 0, gaze: (l as any).gaze ?? 0, asian_f: l.sex === 'f' ? 1 : 0, heavy: up(l.heavy), thin: up(-l.heavy), strong: up(l.strong), weak: up(-l.strong), young: 0, age: 0, tilt: 0, eyeSlope: l.face.tilt ?? 0 };
}

/** Always derive from the saved original. No extra growth after rejoining. */
const NEXT: Record<Look['sex'], Record<string, string>> = {
  m: { none: 'm_buzz', m_buzz: 'm_sports', m_sports: 'm_dandy', m_dandy: 'm_leaf', m_gail: 'm_leaf', m_comma: 'm_leaf', m_perm: 'm_wolf', m_leaf: 'm_wolf', m_wolf: 'm_long' },
  f: { none: 'f_pixie', f_pixie: 'f_bob', f_blunt: 'f_bob', f_bob: 'f_hush', f_hush: 'f_long' },
};
/** How much hair each style takes, from none to long: one can only be cut or tied into what the hair is long enough for. */
const LONG: Record<string, number> = { none: 0, m_buzz: 1, m_sports: 2, m_dandy: 3, m_gail: 3, m_comma: 3, m_perm: 3, m_leaf: 4, m_wolf: 4, f_pixie: 3, f_blunt: 4, f_bob: 4, f_hush: 5 };
export const trims = (l: Look): string[] => cutsOf(l.sex).filter((h) => h !== l.hair && (LONG[h] ?? 6) <= (LONG[l.hair] ?? 6));
/** `cut`: the style the hair was last cut into and the hours since; it grows on from there. `shaven`: hours since the beard was last cut, if ever; it grows anew from there. */
export function islandLook(look: Look, hours: number, shaven?: number, cut?: { hair: string; hours: number }): Look {
  const base = shaven === undefined && !cut ? look : { ...look, ...(shaven === undefined ? {} : { beard: 'none' }), ...(cut ? { hair: styled(cut.hair, look.sex, look.hair) } : {}) };
  if (!base.natural || !Number.isFinite(hours) || hours < 24) return base;
  const days = Math.floor(hours / 24);
  let { hair, beard } = base;
  for (let i = 0; i < Math.min(6, Math.floor((cut ? cut.hours / 24 : days) / GROWTH.hairDays)); i++) hair = NEXT[base.sex][hair] ?? hair;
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
