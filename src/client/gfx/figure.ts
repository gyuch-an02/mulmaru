// A person as they are dressed and look now, photographed standing, or the head alone, for the pages of the book and the choosing of a look.
import { Person } from './actors.ts';
import type { Outfit } from './hero.ts';
import { G, THREE } from './shape.ts';


function light(scene: THREE.Scene) { const key = new THREE.DirectionalLight('#f7f3f6', 1.7), rim = new THREE.DirectionalLight('#ece8e6', 0.9); key.position.set(-0.7, 2.6, 6); rim.position.set(5, 1.5, 2); /* from behind it left a dark stripe down the cheek seen from the side */ scene.add(key, rim, new THREE.HemisphereLight('#e8e8ec', '#d8cfca', 2.9)); }
/** The room the whole figure is photographed in. It is kept: three.js forgets the shaders of what is thrown away, and building them again stood the game still for a second at every change of clothes. */
let room: { p: Person; scene: THREE.Scene } | null = null, chair: { p: Person; scene: THREE.Scene } | null = null;
/** `ahead` builds the shaders of a picture beforehand without holding up the game. `half` is half the height of a picture of the head, in metres, `size` how many points across (whole times 64, or the picture is read askew); above 128 it is meant to be turned and its body is kept. Takes the picture and gives it as an address an image can show. */
export function figure(...a: Parameters<typeof shoot>): Promise<string> { const next = queue.then(() => shoot(...a)); queue = next.catch(() => {}); return next; }
/** One picture at a time: they share the room. */
let queue: Promise<unknown> = Promise.resolve();
async function shoot(renderer: THREE.WebGPURenderer, o: Outfit, head = false, turn = 0.3, half = 0.21, ahead?: (picture: () => void) => Promise<void>, size = 128): Promise<string> {
  const W = head ? size : 448, H = head ? size : 896, large = head && size > 128;
  const kept = head ? large && chair : room, scene = kept ? kept.scene : new THREE.Scene(), p = kept ? kept.p : new Person(); p.breeze = 0; p.dress(o); for (let i = 0; i < 40; i++) p.update(i / 30, 1 / 30, { speed: 0, pose: 'idle', busy: '' }); if (head) p.still(); p.root.rotation.y = turn; if (!kept) { scene.add(p.root); light(scene); } if (!head) room = { p, scene }; else if (large) chair = { p, scene };
  const mid = p.headAt() + (half < 0.2 ? 0.075 : 0.1), /* as near as the pictures the faces were made from (found by laying the head over all five of them): from farther off, skull and ears look a tenth too wide for the eyes */ far = large ? 0.9 : 8, cam = large ? new THREE.PerspectiveCamera(2 * Math.atan(half / far) * 180 / Math.PI, 1, 0.1, 20) : head ? new THREE.OrthographicCamera(-half, half, mid + half, mid - half, 0.1, 20) : new THREE.OrthographicCamera(-0.52, 0.52, 1.98, -0.1, 0.1, 20), rt = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, samples: head && !large ? 0 : 4 }); cam.position.z = far; if (large) cam.position.y = mid;
  const picture = () => { const old = renderer.getClearColor(new THREE.Color() as never) as unknown as THREE.Color, alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); G.room.value = 1; renderer.render(scene, cam); G.room.value = 0; renderer.setRenderTarget(null); renderer.setClearColor(old, alpha); }; if (ahead) await ahead(picture); picture();
  const raw = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H) as unknown as Uint16Array, out = new ImageData(W, H), un = THREE.DataUtils.fromHalfFloat; // WebGL reads from the bottom left. WebGPU already begins on the top row.
  const flip = (renderer.backend as unknown as { isWebGLBackend?: boolean }).isWebGLBackend;
  for (let q = 0; q < W * H * 4; q += 4) {
    const row = Math.floor(q / (4 * W));
    const dest = flip ? q + (H - 1 - 2 * row) * 4 * W : q;
    const a = Math.min(1, un(raw[q + 3]!)); if (a < 0.01) continue; for (let c = 0; c < 3; c++) { const v = un(raw[q + c]!) / a; out.data[dest + c] = 255 * Math.pow(Math.min(1, Math.max(0, v / (1 + v * 0.16))), 1 / 2.2); } out.data[dest + 3] = a * 255; }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d')!.putImageData(out, 0, 0); rt.dispose(); if (head && !large) p.shed(); /* toDataURL packs the picture while the game waits, a quarter of a second */ const blob = await new Promise<Blob | null>((done) => { cv.toBlob(done, 'image/webp', 0.92); }); return blob ? URL.createObjectURL(blob) : '';
}
