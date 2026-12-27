// The player as they are dressed now, photographed standing for the pages of the book.
import { Person } from './actors.ts';
import type { Outfit } from './hero.ts';
import { THREE } from './shape.ts';

const W = 448, H = 896;
/** Takes the picture and gives it as an address an image can show. */
export async function figure(renderer: THREE.WebGPURenderer, o: Outfit): Promise<string> {
  const scene = new THREE.Scene(), p = new Person(); p.dress(o); for (let i = 0; i < 40; i++) p.update(i / 30, 1 / 30, { speed: 0, pose: 'idle', busy: '' }); p.root.rotation.y = 0.3; scene.add(p.root);
  const key = new THREE.DirectionalLight('#ffe6c8', 3.6), rim = new THREE.DirectionalLight('#a9bdd2', 3.2); key.position.set(-3, 4, 5); rim.position.set(4, 3, -4); scene.add(key, rim, new THREE.HemisphereLight('#c6d0da', '#4a4038', 1.1));
  const cam = new THREE.OrthographicCamera(-0.52, 0.52, 1.98, -0.1, 0.1, 20), rt = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), old = renderer.getClearColor(new THREE.Color() as never) as unknown as THREE.Color, alpha = renderer.getClearAlpha(); cam.position.z = 8;
  renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.setClearColor(old, alpha);
  const raw = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H) as unknown as Uint16Array, out = new ImageData(W, H), un = THREE.DataUtils.fromHalfFloat; for (let q = 0; q < W * H * 4; q += 4) { const a = Math.min(1, un(raw[q + 3]!)); if (a < 0.01) continue; for (let c = 0; c < 3; c++) { const v = un(raw[q + c]!) / a; out.data[q + c] = 255 * Math.pow(Math.min(1, Math.max(0, v / (1 + v * 0.16))), 1 / 2.2); } out.data[q + 3] = a * 255; }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d')!.putImageData(out, 0, 0); rt.dispose(); return cv.toDataURL('image/webp', 0.92);
}
