// The models of the island, kept ready. They are still built from code, but once, when the game is packed (`vite.config.ts`),
// and written into a few files; the page reads a shape out of it when its first copy comes into sight. Without the file, as under
// `npm run dev`, or for a shape that is not in it, the model is built here and now.
import { unzlibSync, zlibSync } from 'three/addons/libs/fflate.module.js';
import { DEEPS } from '../../sim/deep.ts';
import { BUILDS, CROPS, PROPS } from '../../sim/data.ts';
import { BATH_MODELS } from './bath.ts';
import { FARM_MODELS } from './farm.ts';
import './isle-things.ts';
import { MODELS } from './models.ts';
import { modelOf } from './raised.ts';
import { THREE, weld } from './shape.ts';
import { broke } from '../trouble.ts';
import { TIDE_MODELS } from './tideland.ts';
import { VILLAGE_MODELS } from './village.ts';
import { LEADS } from './ways.ts';
import { corners, long, Q, ROWS, sign, sizeOf, type Corners, type Entry } from './unpack.ts';
import { WORKSHOP } from './works.ts';
import { YARD } from './yard.ts';

/** What is left standing where a tree was cut, when it is no plain stump. */
export const STUMPS: Record<string, string> = { bamboo: 'bamboo_stump' };
/** All that grows or lies on the land by itself. */
export const GROWING: string[] = [...Object.keys(PROPS), 'stump', 'clawed', ...Object.values(STUMPS), ...Object.keys(PROPS).flatMap((k) => MODELS[k]!.dress?.k ?? [])];
/** What covers the ground. */
export const COVER = ['grass', 'reeds', 'sedge', 'flower', 'fallen', 'lily', 'fern', 'floe'];
/** All that people, the sea and the old times have put there. */
export const STANDING: string[] = ['crate', 'barrel', 'suitcase', 'cupboard', 'toolbox', 'hiker', 'driftwood', 'net', 'bottle', 'sailcloth', 'petals', 'well_rocks', 'well_ferns', 'well_blooms', 'drywall', 'shell', 'clam', 'clam_up', 'octo', 'bundle', 'lost', ...new Set([...Object.keys(BUILDS), ...Object.keys(LEADS)]), 'hut_roof', 'burrow_roof', /* whatever else is picked is drawn with one of these surfaces, so nothing is built during play */ 'leanto__sail-0-0', 'hut_roof__sail-log-plank-0-0', 'hearth', 'hides', 'hung_fish', 'hung_meat', 'stranded', 'sled_rope', 'sled_logs1', 'sled_logs2', 'sled_logs3', 'sled_logs4', 'sled_logs5', 'sled_logs6', 'sled_sacks1', 'sled_sacks2', 'sled_sacks3', 'pen_feed', 'pen_water', 'pen_eggs', 'pen_dung', 'rainwater', 'cabin', 'cabin_roof', 'stove', 'cot', 'wreck', 'icewreck', 'tower', 'mine', 'camp', 'bones', 'cave', 'cave_roof', 'crag0', 'crag1', 'crag2', ...DEEPS.map((d) => `floor_${d.id}`), ...Object.keys(WORKSHOP).filter((k) => k !== 'rotor'), ...Object.keys(VILLAGE_MODELS), ...Object.keys(YARD), ...Object.keys(BATH_MODELS), ...Object.keys(TIDE_MODELS), ...Object.keys(FARM_MODELS), 'spire', 'spire_ice', 'gravel', 'crack', 'crack_lit', 'pool', 'mound', 'arrow', 'iron_arrow', 'boat', 'ferry', 'meteor', 'struck', 'vent', 'vent_bare', 'whale', 'resort', 'resort_rooms', 'resort_roof', 'resort_rain', 'resort_palm', 'sheet', 'sign', 'lens', 'oil', 'packet', 'onggi1_in', 'onggi2_in', 'onggi3_in', 'onggi1_open', 'onggi2_open', 'onggi3_open', 'hung_meju_r', 'hung_gal_r', 'hung_nuruk_r', 'hung_goguma', 'hung_seaweed', 'hung_gim_r', 'hung_jogi_s', 'hive_torn', 'hung_haesam', 'tewak_some', 'tewak_full', ...Object.keys(MODELS).filter((k) => k.startsWith('reef_')), 'paddy_water', ...Object.keys(CROPS).flatMap((k) => [0, 1, 2, 3].map((i) => `${k}_${i}`))];

const keyOf = (name: string, seed: number, far: boolean | 0 | 1) => `${name}:${seed}${far ? ':far' : ''}`;
const made = (name: string, seed: number, far: boolean) => { const m = far ? MODELS[name]! : modelOf(name); return weld((far ? m.far! : m.make)(seed).geo()); };

/** Every shape that an island asks for, each once. */
function asked(): [string, number, boolean][] {
  const all = new Map<string, [string, number, boolean]>(), ask = (k: string, seed: number, far = false) => all.set(keyOf(k, seed, far), [k, seed, far]), kinds = (k: string) => [...Array(MODELS[k]!.n ?? 1).keys()];
  for (const k of COVER) for (const i of kinds(k)) ask(k, i * 13 + 3); for (const k of GROWING) for (const i of kinds(k)) { ask(k, i * 17 + 5); if (MODELS[k]!.far) ask(k, i * 17 + 5, true); } for (const k of [...STANDING, 'cabin_glow', 'farmhouse_glow']) ask(k, 7); return [...all.values()];
}
const up4 = (n: number) => (n + 3) & ~3;
const fold = (x: number, y: number, z: number): [number, number] => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1, a = x / l, b = y / l; return z < 0 ? [(1 - Math.abs(b)) * sign(a), (1 - Math.abs(a)) * sign(b)] : [a, b]; };
/** Each row of numbers as steps from one to the next, low bytes before high ones: that is a quarter of the size once it is zipped. */
function steps(v: Uint16Array, out: Uint8Array, at: number) { let was = 0; for (let i = 0; i < v.length; i++) { const d = ((v[i]! - was) << 16) >> 16, z = ((d << 1) ^ (d >> 31)) & 0xffff; was = v[i]!; out[at + i] = z & 255; out[at + v.length + i] = z >> 8; } }

/** Writes the shapes down: the length of the list, the list, then the rows of each shape and its triangles. */
export function pack(list = asked()): Uint8Array<ArrayBuffer> {
  const half = THREE.DataUtils.toHalfFloat, entries: Entry[] = [], parts: Uint8Array[] = [];
  for (const [name, seed, far] of list) {
    const g = made(name, seed, far), at = (k: string) => g.attributes[k]!.array as Float32Array, p = at('position'), d = at('normal'), c = at('tone'), u = at('uv'), n = p.length / 3, idx = g.index!.array; g.computeBoundingBox(); const lo = g.boundingBox!.min.toArray(), wide = g.boundingBox!.max.toArray().map((v, i) => v - lo[i]! || 1);
    const kinds = (v: Float32Array) => { const m = new Map<number, number>(); for (const x of v) if (!m.has(x)) m.set(x, m.size); if (m.size > Q) throw new Error(`${name} has too many kinds`); return m; }, stuffs = kinds(Float32Array.from({ length: n }, (_, i) => c[i * 4 + 3]!)), cards = kinds(u), rows = Array.from({ length: ROWS }, () => new Uint16Array(n));
    for (let i = 0; i < n; i++) { const [x, y] = fold(d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!); [0, 1, 2].forEach((k) => { rows[k]![i] = Math.round((p[i * 3 + k]! - lo[k]!) / wide[k]! * Q); rows[5 + k]![i] = half(c[i * 4 + k]!); }); rows[3]![i] = Math.round(x * 32767); rows[4]![i] = Math.round(y * 32767); rows[8]![i] = stuffs.get(c[i * 4 + 3]!)!; rows[9]![i] = cards.get(u[i * 2]!)!; rows[10]![i] = cards.get(u[i * 2 + 1]!)!; }
    const e: Entry = [name, seed, far ? 1 : 0, n, idx.length, [...lo, ...wide], [...stuffs.keys()], [...cards.keys()], 0], b = new Uint8Array(sizeOf(e)); rows.forEach((v, k) => steps(v, b, k * n * 2)); for (let k = 0; k < long(n); k++) steps(Uint16Array.from(idx, (v) => (v >> (16 * k)) & Q), b, (ROWS * n + k * idx.length) * 2); const z = zlibSync(b, { level: 9 }); e[8] = z.length; entries.push(e); parts.push(z);
  }
  const head = new TextEncoder().encode(JSON.stringify(entries)), start = up4(4 + head.length), all = new Uint8Array(start + parts.reduce((s, b) => s + b.length, 0)); new Uint32Array(all.buffer, 0, 1)[0] = head.length; all.set(head, 4); let o = start; for (const b of parts) { all.set(b, o); o += b.length; } return all;
}

const places = new Map<string, [Entry, Uint8Array<ArrayBuffer>]>(), ready = new Map<string, THREE.BufferGeometry>();
/** Into how many files the shapes go: an update fetches only those in which something changed. */
const FILES = 16;
/** The shapes as so many files, each shape always in the same one. */
export const packs = () => { const all: [string, number, boolean][][] = Array.from({ length: FILES }, () => []); for (const e of asked()) all[[...keyOf(...e)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) % FILES]!.push(e); return all.map((l) => pack(l)); };
/** Opens a file that `pack` wrote. */
export function unpack(b: ArrayBuffer) { const n = new Uint32Array(b, 0, 1)[0]!; let o = up4(4 + n); for (const e of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Entry[]) { places.set(keyOf(e[0], e[1], e[2]), [e, new Uint8Array(b, o, e[8])]); o += e[8]; } }
/** Shapes that were not in the file and had to be built during the game. */
export const missed: string[] = [];
/** Whether shapes may come a moment later, unpacked beside the game and not in its way. The first pictures of a place, and those taken step by step, need them at once. */
export const stock = { later: false };
const waiting = new Map<string, Promise<THREE.BufferGeometry>>();
/** The shape of a model, the same one for all who ask. */
export function model(name: string, seed: number, far = false): THREE.BufferGeometry | Promise<THREE.BufferGeometry> {
  const key = keyOf(name, seed, far), had = ready.get(key) ?? waiting.get(key); if (had) return had; const at = places.get(key), keep = (g: THREE.BufferGeometry) => { ready.set(key, g); waiting.delete(key); return g; }; if (!at) { missed.push(key); if (places.size) console.warn(`no packed shape for ${key}`); return keep(made(name, seed, far)); }
  const [e, z] = at; if (!stock.later) return keep(shaped(corners(e, unzlibSync(z)))); const soon = aside(e, z).then((c) => keep(shaped(c))); waiting.set(key, soon); return soon;
}
/** A shape out of its numbers. */
const shaped = (c: Corners) => { const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', c.p, 3], ['normal', c.d, 3], ['tone', c.c, 4], ['uv', c.u, 2]] as const) g.setAttribute(k, new THREE.BufferAttribute(v, s)); return g.setIndex(new THREE.BufferAttribute(c.idx, 1)); };
/** Unpacks beside the game: a large shape takes longer than a picture may. */
let helper: Worker | null = null, asks = 0, lost = false; const told = new Map<number, (c: Corners | null) => void>();
/** From now on shapes come a moment later; the helper is called ahead, for it takes a while to wake. */
export function comeLater() { if (lost) return; stock.later = true; if (!helper) { helper = new Worker(new URL('./unpack-aside.ts', import.meta.url), { type: 'module' }); helper.onmessage = (m: MessageEvent<[number, Corners]>) => { told.get(m.data[0])?.(m.data[1]); told.delete(m.data[0]); }; helper.onerror = () => { lost = true; stock.later = false; for (const f of told.values()) f(null); told.clear(); }; } }
function aside(e: Entry, z: Uint8Array): Promise<Corners> {
  return new Promise((ok) => { const n = asks++; told.set(n, (c) => ok(c ?? corners(e, unzlibSync(z)))); /* its own copy: a part of a file would be sent as the whole file */ const own = z.slice(); helper!.postMessage([n, e, own], [own.buffer as ArrayBuffer]); });
}
/** Fetches the files the game was packed with. Without one, every model is built when it is asked for. */
export async function loadStock(urls: string[]): Promise<void> {
  await Promise.all(urls.map(async (url) => { try { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); unpack(await r.arrayBuffer()); } catch (e) { broke('stock', e); } }));
}
