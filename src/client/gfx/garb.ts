// The clothes sewn on the island, as hero.ts wears them: which pieces go with what, and the cloth, straw and fur they are drawn with.
// tools/hero/garments.py cuts them. A corner says what it is of by the tens of its v, and how far it lies round and down the cloth in metres.
import { ITEMS } from '../../sim/data.ts';
import { base, BREWS } from '../../sim/mix.ts';
import { WOVEN } from './loom.ts';
import { bumped, G, madeOf as grained, noise, STUFF, T, THREE } from './shape.ts';

/** What is worn where; `Outfit` in hero.ts has more. */
interface Worn { body: string; head: string; feet?: string; legs?: string; hands?: string; under?: string }
export const GARB = new Set(['durumagi', 'durumagi_fur', 'jeogori', 'baeja', 'baji', 'tosi', 'palm_hat', 'fur_hat', 'dorongi', 'jipsin', 'seolpi']);
const ROBES = new Set(['coat', 'raincoat', 'fur_coat', 'white_cloak']), partsOf = (k?: string) => (k ? BREWS[k]?.parts : undefined);
/** Sleeves for the wrists leave the hand bare; what has a palm sewn on is a glove. */
export const sleeve = (k?: string) => !!k && base(k) in { wraps: 1, mitts: 1 } && (partsOf(k)?.[1] ?? '0') === '0' && ['cloth', 'fur'].includes(partsOf(k)?.[0] ?? '');
const furTrim = (k: string) => { const q = partsOf(k); return !!q && (q[0] === 'fur' || q[0] === 'white_pelt' || q[1] === 'fur'); };
/** The pieces of the island's make that are on. */
export function garb(o: Worn): Set<string> {
  const on = new Set<string>(), body = base(o.body), under = base(o.under ?? ''), feet = base(o.feet ?? ''), robe = ROBES.has(body);
  if (robe) on.add('durumagi'); if (robe && furTrim(o.body)) on.add('durumagi_fur'); if (body === 'dorongi') on.add('dorongi');
  if (!robe && body !== 'scale_vest') { if (under === 'sweater') on.add('jeogori'); if (under === 'hide_vest') on.add('baeja'); }
  if (base(o.legs ?? '') === 'hide_trousers' && partsOf(o.legs)?.[0] !== 'scale') on.add('baji'); if (sleeve(o.hands)) on.add('tosi');
  if (feet === 'jipsin' || (feet === 'seolpi' && partsOf(o.feet)?.[0] === 'fibre')) on.add('jipsin'); if (feet === 'seolpi') on.add('seolpi');
  const hat = base(o.head); if (hat === 'palm_hat' || hat === 'fur_hat') on.add(hat); return on;
}

/** Summer jackets end below the elbow with the sleeve turned up once: metres past the elbow along the forearm, and how wide the turn is. */
const SHORT = { elbow: [0.235, 1.114, -0.023], along: [0.128, -0.973, 0.188], ends: 0.095, turn: 0.045 } as const, THIN = new Set(['sambe', 'mosi']);
/** Whether what is worn leaves the forearms bare. */
export const short = (o: Worn) => garb(o).has('jeogori') && THIN.has(partsOf(o.under)?.[0] ?? '');
/** How far a spot of the body as it was cut lies past the elbow, metres; 0 on all that is not a forearm. The side of the jacket beside it faces the arm, the sleeve faces away from it. */
export const past = (p: any, n: any): any => { const q = T.vec3(p.x.abs(), p.y, p.z).sub(T.vec3(...SHORT.elbow)).toVar(), go = q.dot(T.vec3(...SHORT.along)).toVar(), out = q.sub(T.vec3(...SHORT.along).mul(go)).toVar(); const r = out.length().toVar(); return go.mul(T.step(r, 0.1)).mul(T.step(r, 0.04).max(T.step(r.mul(-0.4), out.dot(T.vec3(n.x.mul(p.x.sign()), n.y, n.z))))); };
/** Where the short sleeve ends. */
export const SLEEVE = SHORT.ends;

const LIGHT_FUR = '#c4a679', WHITE = '#e6d9bd', CORD = '#b59a63', WOOD = '#6b4f35';
const ROBE: Record<string, string> = { cloth: '#c3a87a', leather: '#7d5638', sail: '#a98c55', fur: '#8c6a48', white_pelt: '#dccfb2' }, SHIRT: Record<string, string> = { cloth: '#cbb48a', gal: '#7c4e34', ...WOVEN }, VEST: Record<string, string> = { leather: '#6e4629', fur: '#7d6248' };
const LEGS: Record<string, string> = { leather: '#8d6641', cloth: '#a88f66', gal: '#70462f', ...WOVEN, sail: '#a68c5c', fur: '#7d6248' }, CAP: Record<string, string> = { leather: '#5c4130', cloth: '#3a4258', fibre: '#8d7b4a' }, SUN: Record<string, string> = { fibre: '#c9a868', cloth: '#a5a294', leather: '#8f6440' }, WRIST: Record<string, string> = { cloth: '#50535c', fur: '#6b4d33' };
/** Colours of one piece: cloth, bands and ribbons, linen, fur, cord; the number of its surface; whether it is quilted. */
export interface Dye { cols: [string, string, string, string, string]; kind: number; quilt: boolean }
export function dyeOf(part: string, o: Worn): Dye {
  const of = (k?: string) => partsOf(k)?.[0] ?? '', dark = (c: string, f: number) => `#${new THREE.Color(c).multiplyScalar(f).getHexString()}`, waxed = (k: string, c: string) => (['resin', 'fat'].includes(partsOf(k)?.at(-1) ?? '') ? dark(c, 0.78) : c);
  const make = (main: string, kind: number, more: Partial<{ band: string; fur: string; cord: string; quilt: boolean }> = {}): Dye => ({ cols: [main, more.band ?? dark(main, 0.55), WHITE, more.fur ?? LIGHT_FUR, more.cord ?? CORD], kind, quilt: !!more.quilt });
  switch (part) {
    case 'durumagi': case 'durumagi_fur': { const m = of(o.body); return make(waxed(o.body, ROBE[m]!), STUFF[m]!, { quilt: m === 'cloth', fur: m === 'white_pelt' ? '#ecdcbc' : m === 'fur' ? '#a88f70' : LIGHT_FUR }); }
    case 'jeogori': { const m = of(o.under); return make(SHIRT[m]!, 1, { quilt: partsOf(o.under)?.[1] !== '0' }); }
    case 'baeja': { const m = of(o.under); return make(VEST[m]!, STUFF[m]!, { quilt: partsOf(o.under)?.[1] !== '0', band: '#3f2c20' }); }
    case 'baji': { const m = of(o.legs); return make(LEGS[m]!, STUFF[m] ?? 1, { quilt: m === 'cloth' }); }
    case 'tosi': { const m = of(o.hands); return make(WRIST[m]!, m === 'fur' ? 3 : 1, { quilt: m === 'cloth' }); }
    case 'fur_hat': { const q = partsOf(o.head)!; return make(waxed(o.head, CAP[q[0]!]!), STUFF[q[0]!]!, { fur: q[1] === 'white_pelt' ? '#ecdcbc' : '#a48a6a', band: '#7a2f28' }); }
    case 'palm_hat': { const m = of(o.head); return make(waxed(o.head, SUN[m]!), m === 'fibre' ? 0 : STUFF[m]!, { band: '#6b5236', cord: '#8d7345' }); }
    case 'dorongi': return make(waxed(o.body, '#b89a5a'), 0, { cord: waxed(o.body, '#b89a5a') });
    case 'seolpi': return make(WOOD, 5, { band: WOOD, cord: '#a48c5c' });
    default: return make('#c4a868', 0, { cord: '#c4a868' });
  }
}
const WEAVES = new Set<string>(Object.values(WOVEN)), mats = new Map<string, THREE.Material>();
/** The material of one piece in these colours. `patch` is what is sewn on the knees. */
export function garbMat(part: string, o: Worn, wear: number, patch?: string): THREE.Material {
  const d = dyeOf(part, o), kind = d.kind, key = `${part}|${kind}|${d.cols}|${d.quilt}|${wear}|${patch}`, had = mats.get(key); if (had) return had;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), at = T.uv(), u = at.x.toVar(), v = at.y.oneMinus().toVar(), tens = v.div(10).floor().toVar(), w = v.sub(tens.mul(10)).sub(5).toVar(), is = (k: number) => T.step(k - 0.5, tens).mul(T.step(tens, k + 0.5)); m.shadowSide = THREE.BackSide;
  const p = T.positionGeometry.toVarying('vCut'), n = T.normalGeometry.toVarying('vCutN'), rnd = (x: any) => T.sin(x.mul(127.1).add(3.7)).mul(4375.85).fract(), cols = d.cols.map((c) => T.uniform(new THREE.Color(c))), seen = (pitch: number, x: any) => T.smoothstep(pitch * 0.6, pitch * 0.2, x.fwidth());
  const fold = noise(p.mul(T.vec3(9, 3.2, 9))).mul(0.16).add(noise(p.mul(31)).mul(WEAVES.has(d.cols[0]) ? 0.03 : 0.1)).add(1); let c: any = cols[0]!.mul(fold), h: any = T.float(0);
  const thin = WEAVES.has(d.cols[0]); if (kind && !thin) { const fine = kind === 1 ? 3.5 : 1 /* home-spun cotton, not matting */, s = grained(p.mul(fine), n, kind, T.vec3(0, 1, 0)); c = c.mul(s.c); h = s.h.div(fine).mul(is(0)); m.roughnessNode = s.r; }
  if (d.quilt) { /* cotton between two cloths, sewn through in close upright lines */
    const g = u.div(0.024).fract().sub(0.5).abs().mul(2), near = seen(0.024, u), seam = T.smoothstep(0.7, 1, g).mul(near), pucker = T.sin(w.mul(700)).mul(0.5).add(0.5); c = c.mul(seam.mul(pucker.mul(0.22).add(0.3)).oneMinus()); h = h.add(g.mul(g).oneMinus().mul(0.0034).mul(near).mul(is(0))).add(pucker.mul(seam).mul(0.0006).mul(is(0)));
  }
  if (thin) { /* thread by thread, some thicker than others */ const a = noise(T.vec3(u.mul(520), v.mul(11), 1)).mul(seen(0.004, u)), b = noise(T.vec3(u.mul(11), v.mul(520), 7)).mul(seen(0.004, v)); c = c.mul(a.add(b).mul(0.24).add(1)); h = h.add(a.add(b).mul(0.00015)); }
  if (part === 'jeogori' && short(o)) { const q = past(T.positionGeometry, T.normalGeometry), band = T.smoothstep(SHORT.ends - SHORT.turn - 0.004, SHORT.ends - SHORT.turn + 0.002, q); m.maskNode = q.lessThan(SHORT.ends); m.positionNode = T.positionLocal.add(T.normalLocal.mul(band.mul(0.0055))); c = c.mul(T.smoothstep(0.007, 0, q.sub(SHORT.ends - SHORT.turn).abs()).mul(0.5).oneMinus()).mul(band.mul(0.06).add(1)); }
  if (part === 'palm_hat' && !kind) { const ray = u.mul(132), strip = rnd(ray.floor()), edge = T.smoothstep(0.6, 1, ray.fract().sub(0.5).abs().mul(2)).mul(T.smoothstep(0.7, 0.2, ray.fwidth())), ring = T.smoothstep(0.72, 1, w.mul(58).add(ray.floor().mod(2).mul(0.5)).fract().sub(0.5).abs().mul(2)).mul(seen(0.017, w)); c = c.mul(strip.mul(0.34).add(0.8)).mul(edge.mul(0.42).add(ring.mul(0.24)).oneMinus()); h = h.sub(edge.mul(0.0012)); }
  const hair = noise(p.mul(T.vec3(330, 130, 330))).mul(0.55).add(noise(p.mul(70)).mul(0.35)), twist = T.sin(w.mul(520).add(u.mul(900))).mul(0.5).add(0.5), near = seen(0.012, w);
  c = T.mix(c, cols[1]!.mul(fold), is(1)); c = T.mix(c, cols[2]!.mul(fold), is(2)); c = T.mix(c, cols[3]!.mul(hair.add(0.92)), is(3)); c = T.mix(c, cols[4]!.mul(twist.mul(0.55).mul(near).add(0.62)), is(4)); h = h.add(hair.mul(0.004).mul(is(3))).add(twist.mul(0.0012).mul(near).mul(is(4)));
  if (part === 'dorongi') { /* each blade is a bunch of straws, dark where the next tier covers it and frayed at its end */
    const blade = u.floor(), on = is(5), straw = u.fract().mul(5), one = rnd(straw.floor().add(blade.mul(7.3))), gap = T.smoothstep(0.55, 1, straw.fract().sub(0.5).abs().mul(2)), long = w.clamp(0, 1); c = T.mix(c, cols[0]!.mul(rnd(blade.add(0.5)).mul(0.3).add(one.mul(0.36)).add(0.66)).mul(T.smoothstep(-0.1, 0.6, long).mul(0.62).add(0.38)).mul(gap.mul(0.45).oneMinus()), on); m.maskNode = on.lessThan(0.5).or(long.lessThan(one.mul(0.5).add(0.52)));
  }
  if (patch) { const x = T.positionGeometry.x.abs().sub(0.115).div(0.066), y = T.positionGeometry.y.sub(0.51).div(0.09), q = x.mul(x).mul(x).mul(x).add(y.mul(y).mul(y).mul(y)), on = T.smoothstep(0.85, 1, q).oneMinus().mul(T.smoothstep(0.1, 0.3, T.normalGeometry.z)); c = T.mix(c, T.uniform(new THREE.Color(patch)).mul(T.smoothstep(0.5, 0.85, q).mul(0.55).oneMinus()), on); }
  if (part !== 'dorongi' && part !== 'palm_hat') c = T.select(T.frontFacing, c, c.mul(0.22)); /* the inside of a sleeve is dark: no shadow falls there of itself */
  if (wear) c = T.mix(c, c.mul(T.vec3(0.62, 0.47, 0.3)), T.smoothstep(0.1, 0.9, noise(p.mul(14)).mul(0.5).add(0.6).sub(p.y.mul(0.4))).mul(wear / 4));
  m.normalNode = bumped(T.positionView, T.normalView, h); m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); mats.set(key, m); return m;
}
/** What to wear to see one thing alone. */
export function only(k: string): Worn { const w: Worn = { body: '', head: '' }, slot = ITEMS[k]?.wear?.slot; if (slot && slot !== 'back') w[slot] = k; return w; }
/** The surface the picture of a piece is drawn with. */
export const PICTURED: Record<string, number> = { palm_hat: 11, dorongi: 11, jipsin: 10, seolpi: 5 };
