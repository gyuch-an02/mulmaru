// Photographed surfaces (Poly Haven, CC0): ground, rock and bark. The colours stay the game's own; a photograph adds
// light and shade, a turn of the hue and the tilt of the surface. `tools/ui/surfaces.py` packs them.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';

const T = TSL as any, S = 512; // eslint-disable-line
/** The rows of assets/surfaces.webp. */
export const SKIN = { sand: 0, soil: 1, litter: 2, moss: 3, snow: 4, rock: 5, lichen: 6, pine: 7, broad: 8, palm: 9, damp: 10, cliff: 11 } as const;
const N = Object.keys(SKIN).length;
/** Kinds of bark as `Part.of` carries them, beyond the numbers of `STUFF`. */
export const BARK = 20;

let pack: THREE.DataArrayTexture | null = null;
/** All surfaces in one texture, plain until `loadSurfaces` has filled it. */
function sheet() {
  if (pack) return pack; const d = new Uint8Array(S * S * 4 * N); for (let i = 0; i < d.length; i += 4) { d[i] = 102; d[i + 1] = d[i + 2] = d[i + 3] = 128; }
  pack = new THREE.DataArrayTexture(d, S, S, N); pack.wrapS = pack.wrapT = THREE.RepeatWrapping; pack.magFilter = THREE.LinearFilter; pack.minFilter = THREE.LinearMipmapLinearFilter; pack.generateMipmaps = true; pack.anisotropy = 4; pack.needsUpdate = true; return pack;
}
/** Fetches the pictures and puts the four grey squares of each row into the four channels of its layer. */
export async function loadSurfaces(): Promise<void> {
  const im = await createImageBitmap(await (await fetch(new URL('../../../assets/surfaces.webp', import.meta.url))).blob(), { colorSpaceConversion: 'none' }), t = sheet(), d = t.image.data as Uint8Array, g = new OffscreenCanvas(S * 4, S).getContext('2d', { willReadFrequently: true })!;
  for (let l = 0; l < N; l++) { g.drawImage(im, 0, -l * S); const p = g.getImageData(0, 0, S * 4, S).data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 4; c++) d[((l * S + y) * S + x) * 4 + c] = p[(y * S * 4 + c * S + x) * 4]!; }
  im.close(); t.needsUpdate = true;
}
/** One look at a surface: lightness (1 is the mean), hue (above 0 redder), tilt to the right and tilt up the picture. */
export const skin = (layer: any, uv: any): any => T.texture(sheet(), uv).depth(T.int(layer)).mul(T.vec4(2.5, 1, 1, 1)).sub(T.vec4(0, 0.502, 0.502, 0.502));
/** The same surface without its grid: `k` drifts slowly over the land, and each whole number of it takes the picture from another spot, melting into the next. */
export function strewn(layer: any, uv: any, k: any): any {
  const i = k.floor().toVar(), dx = uv.dFdx().toVar(), dy = uv.dFdy().toVar(), at = (n: any) => T.texture(sheet(), uv.add(T.vec2(n.mul(12.9898).sin(), n.mul(78.233).sin()).mul(43.7))).depth(T.int(layer)).grad(dx, dy), a = at(i).toVar(), b = at(i.add(1)).toVar();
  /* the lighter grain of the two wins the seam, so it does not look like a blend */ return T.mix(a, b, T.smoothstep(0.25, 0.75, k.fract().add(b.x.sub(a.x).mul(0.6)))).mul(T.vec4(2.5, 1, 1, 1)).sub(T.vec4(0, 0.502, 0.502, 0.502));
}
/** The colour to multiply with: moss and rust alike take the blue out. */
export const hueOf = (s: any, much: any = 1): any => T.vec3(s.y, s.y.negate(), s.y.abs().mul(-0.7)).mul(much).add(1).mul(T.mix(T.float(1), s.x, much));
/** Lays a surface on a body from its sides (and from above, with `top`): the look and which way it tilts the normal. `p` in tiles. */
export function wrap(layer: any, p: any, n: any, top = true): { s: any; tilt: any } {
  const w0 = n.abs().pow(4).mul(T.vec3(1, top ? 1 : 0, 1)).add(T.vec3(1e-4, 0, 1e-4)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar(), a = skin(layer, T.vec2(p.z, p.y.negate())).toVar(), c = skin(layer, T.vec2(p.x, p.y.negate())).toVar();
  let s = a.mul(w.x).add(c.mul(w.z)), tilt = T.vec3(0, a.w, a.z).mul(w.x).add(T.vec3(c.z, c.w, 0).mul(w.z)); if (top) { const b = skin(layer, p.xz).toVar(); s = s.add(b.mul(w.y)); tilt = tilt.add(T.vec3(b.z, 0, b.w.negate()).mul(w.y)); } return { s: s.toVar(), tilt: tilt.toVar() };
}
