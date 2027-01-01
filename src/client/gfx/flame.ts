// Fire, made the way games make it: a fluid burned once in 3D (tools/fire/burn.py), photographed into a sheet of pictures, and the
// pictures played on a few cards that turn to the eye, each gliding into the next along the way the flame moves. Coals lie under it, sparks fly over it.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, noise, rockGeo, T } from './shape.ts';

/** The sheet `tools/fire/pack.py` lays out: pictures across and down, pixels of one, metres it shows, pictures a second, and how far (in widths or heights of a picture) a full step of the lower sheet moves. */
const SHEET = { n: 8, w: 112, h: 168, wide: 0.9, tall: 1.35, fps: 24, moves: 0.25 };
/** An open wood fire at scale 1: its cards (sideways, toward the eye, size, where in the loop it starts; a minus sign mirrors it), the sparks and how high they rise. */
export const FLAME = { cards: [[0.03, -0.16, 1.3, 0.02], [-0.15, 0.02, 1.02, -0.37], [0.16, 0.16, 0.86, 0.71]], foot: 0, sparks: 14, rise: 1.9, /** light from the coolest edge to the heart, already bent for the film the game is shown on */ glow: [[0.2, 0.022, 0], [0.55, 0.07, 0], [1.05, 0.24, 0.01], [1.8, 0.8, 0.07], [3.8, 2.3, 0.35]], /** how much they hide of what is behind */ thick: 0.86, /** how much colour fire gets back after the film has paled it */ rich: 0.5 } as const;

const flat = new Uint8Array(4); let film: THREE.Texture | null = null;
/** The sheet, without any flame until `loadFire` has fetched it. */
const sheet = () => { if (!film) { film = new THREE.DataTexture(flat, 1, 1); film.needsUpdate = true; } return film; };
/** Fetches the pictures of the fire. */
export async function loadFire(): Promise<void> { const im = await createImageBitmap(await (await fetch(new URL('../../../assets/fire.webp', import.meta.url))).blob(), { colorSpaceConversion: 'none' }), g = new OffscreenCanvas(im.width, im.height).getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, t = sheet(); t.dispose(); t.image = { data: new Uint8Array(d.buffer), width: im.width, height: im.height } as never; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; im.close(); }

/** Numbers of its own for each tongue, always the same. */
const lot = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** A square for each of `n` small things, with four numbers of its own. */
function squares(n: number, f: (i: number) => number[]): THREE.InstancedBufferGeometry { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); g.setAttribute('position', q.attributes.position!); g.setAttribute('uv', q.attributes.uv!); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => f(i)).flat()), 4)); g.instanceCount = n; return g; }
/** Where a corner of such a square stands: upright, turned to the eye, and leaning to it when seen from above. */
function upright(foot: any, across: any, up: any, near: any = T.float(0)): any { const at = T.modelWorldMatrix.mul(T.vec4(foot, 1)).xyz, size = T.modelWorldMatrix.mul(T.vec4(0, 1, 0, 0)).xyz.length(), to = T.normalize(G.eye.sub(at)), side = T.cross(T.vec3(0, 1, 0), to).normalize(), rise = T.mix(T.vec3(0, 1, 0), T.cross(to, side), 0.45).normalize(); return T.cameraProjectionMatrix.mul(T.cameraViewMatrix).mul(T.vec4(at.add(to.mul(T.vec3(1, 0, 1)).mul(near).mul(size)).add(side.mul(across).mul(size)).add(rise.mul(up).mul(size)), 1)); }

/** The flame on each card. `stamp` leaves only its place in the depth, not its colour. */
function flameMat(stamp: boolean) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: stamp, side: THREE.DoubleSide }), own = T.attribute('own', 'vec4'), N = SHEET.n * SHEET.n, all = T.vec2(SHEET.n * SHEET.w, SHEET.n * SHEET.h * 1.25), eye = G.eye.sub(T.modelWorldMatrix.mul(T.vec4(0, 0, 0, 1)).xyz), side = T.cross(T.vec3(0, 1, 0), T.normalize(eye)).normalize();
  m.vertexNode = upright(T.vec3(0, 0, 0), T.positionGeometry.x.mul(SHEET.wide).mul(own.z).add(own.x), T.positionGeometry.y.add(0.5).mul(SHEET.tall).mul(own.z).add(FLAME.foot), own.y);
  const turn = T.sign(own.w), at = G.time.mul(SHEET.fps).mul(own.z.oneMinus().mul(0.5).add(1)).add(own.w.abs().mul(N)).mod(N), i0 = at.floor().toVar(), i1 = i0.add(1).mod(N).toVar(), k = at.fract().toVar(), y = T.uv().y, p = T.vec2(T.uv().x.sub(0.5).sub(T.varying(side.x).mul(G.wind).mul(0.16).mul(y.mul(y))).mul(turn).add(0.5), y).toVar();
  /* pixel of picture `i` that lies at `q` (up is up), a little in from its edge, in the upper sheet or the lower */ const spot = (i: any, q: any, small: number) => { const w = SHEET.w / small, h = SHEET.h / small; return T.vec2(i.mod(SHEET.n).mul(w).add(q.x.mul(w).clamp(0.5, w - 0.5)), i.div(SHEET.n).floor().mul(h).add(q.y.oneMinus().mul(h).clamp(0.5, h - 0.5)).add(small > 1 ? SHEET.n * SHEET.h : 0)).div(all); };
  const way = (i: any) => T.texture(sheet(), spot(i, p, 4)).level(0).xy.sub(0.502).mul(2 * SHEET.moves), a0 = T.texture(sheet(), spot(i0, p.sub(way(i0).mul(k)), 1)).level(0), a1 = T.texture(sheet(), spot(i1, p.add(way(i1).mul(k.oneMinus())), 1)).level(0), pic = T.mix(a0, a1, k).toVar(), a = T.smoothstep(0.03, 0.6, pic.r).toVar(), heat = pic.r.pow(1.4).mul(0.85).add(pic.g.sub(0.5).mul(0.9)).add(0.08).clamp(0, 1).mul(4).toVar();
  m.colorNode = FLAME.glow.slice(1).reduce((c: any, g, i) => T.mix(c, T.vec3(...g), T.smoothstep(i, i + 1, heat)), T.vec3(...FLAME.glow[0])); m.opacityNode = a.mul(FLAME.thick);
  if (stamp) { m.colorWrite = false; m.alphaTest = 0.62; } return m;
}
/** Sparks that fly up, sway and go out. */
function sparkMat() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), own = T.attribute('own', 'vec4'), k = T.fract(G.time.mul(own.z.mul(0.35).add(0.3)).add(own.w)), turn = T.floor(G.time.mul(own.z.mul(0.35).add(0.3)).add(own.w)), sway = T.vec3(noise(T.vec3(own.w.mul(31).add(turn.mul(0.37)), k.mul(1.6), 0.3)), 0, noise(T.vec3(own.w.mul(17).add(turn.mul(0.61)), k.mul(1.6), 2.3))).mul(k).mul(0.9), flies = T.fract(own.w.mul(7.7).add(turn.mul(0.618))).lessThan(0.55).toFloat(); m.vertexNode = upright(T.vec3(own.x, 0.15, own.y).add(sway).add(T.vec3(k.mul(k).mul(G.wind).mul(0.8), k.mul(FLAME.rise), 0)), T.positionGeometry.x.mul(0.011).mul(flies), T.positionGeometry.y.mul(0.02).mul(flies)); m.colorNode = T.color('#ff7a1c').mul(T.mix(T.float(5), T.float(1.2), k)); m.opacityNode = T.smoothstep(1, 0.2, T.uv().sub(0.5).length().mul(2)).mul(T.smoothstep(1, 0.55, k)).mul(T.smoothstep(0, 0.06, k)); return m; }
/** Coals under the flames: black crusts, and red light that wanders in the cracks. */
function coalMat() { const m = new THREE.MeshBasicNodeMaterial(), p = T.positionGeometry, glow = T.smoothstep(-0.6, 0.4, noise(p.mul(11)).add(noise(T.vec3(p.x.mul(4), p.z.mul(4), G.time.mul(0.35))).mul(0.7))).mul(T.smoothstep(0.46, 0.2, p.xz.length())); m.colorNode = T.mix(T.color('#120c0a'), T.mix(T.vec3(0.45, 0.05, 0), T.vec3(1.5, 0.45, 0.03), glow), glow); return m; }

function coals(): THREE.BufferGeometry { return mergeGeometries(Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = 0.36 * Math.sqrt((i + 0.5) / 16), k = 0.05 + lot(i, 7) * 0.035; return rockGeo(300 + i, 0.8, 7, 1).scale(k, k, k).translate(Math.cos(a) * r, 0.03 + (0.36 - r) * 0.16, Math.sin(a) * r); })); }

/** How far a colour of the finished picture is flame: bright, and with next to no blue in it. */
export const ablaze = (c: any): any => T.smoothstep(0.3, 0.7, c.r).mul(T.smoothstep(0.24, 0.09, c.b.div(c.r.max(0.01))));

let made: { cards: THREE.BufferGeometry; sparks: THREE.BufferGeometry; coals: THREE.BufferGeometry; fire: THREE.Material; stamp: THREE.Material; spark: THREE.Material; coal: THREE.Material } | null = null;
/** A burning fire. `bare` is flame alone, for what burns without wood under it. */
export function flames(bare = false): THREE.Group {
  const q = (made ??= { cards: squares(FLAME.cards.length, (i) => [...FLAME.cards[i]!]), sparks: squares(FLAME.sparks, (i) => [(lot(i, 3) - 0.5) * 0.35, (lot(i, 4) - 0.5) * 0.35, lot(i, 5), lot(i, 6)]), coals: coals(), fire: flameMat(false), stamp: flameMat(true), spark: sparkMat(), coal: coalMat() }), g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = order; g.add(o); };
  /* the flames mark their place once they are drawn, so that the haze and the softness of what lies behind are not laid over them */
  put(q.cards, q.fire, 4); put(q.cards, q.stamp, 4.5); if (!bare) { put(q.coals, q.coal, 0); put(q.sparks, q.spark, 5.5); } return g;
}
