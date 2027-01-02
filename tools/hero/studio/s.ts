import { THREE, G, T } from '../../src/client/gfx/shape.ts';
import { loadHero } from '../../src/client/gfx/hero.ts';
import { Person } from '../../src/client/gfx/actors.ts';
import { SEATS, FACES } from '../../src/sim/look.ts';
const q = new URLSearchParams(location.search), S = +(q.get('size') ?? 640);
(async () => {
  await loadHero();
  const r = new THREE.WebGPURenderer({ antialias: true }); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping;
  const shots = JSON.parse(q.get('shots')!) as any[]; r.setSize(S, S); document.body.append(r.domElement);
  // All shots share one scene and one set of bodies.
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d6b58');
  const sun = new THREE.DirectionalLight('#ffe0bb', 4.3), hemi = new THREE.HemisphereLight('#9bb0c6', '#55503f', 1.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -0.5; c.right = c.top = 0.5; c.near = 0.1; c.far = 10; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.004; scene.add(sun, sun.target, hemi);
  const out: string[] = []; const people = new Map<string, Person>();
  for (const s of shots) {
    const look = { ...(s.sex === 'f' ? SEATS[1]! : SEATS[0]!), beard: 'none', face: { ...FACES[s.face ?? 0]! }, ...(s.look ?? {}) }; const k = JSON.stringify([look, s.move ?? 0]);
    let p = people.get(k); if (!p) { p = new Person(); p.dress({ tint: 0, body: '', head: '', look } as any); for (let i = 0; i < 40; i++) p.update(i / 30, 1 / 30, { speed: 0, pose: 'idle', busy: '' } as any); if (s.move) { G.wind.value = s.move.wind ?? 0; for (let i = 0; i < (s.move.frames ?? 60); i++) p.update(40 / 30 + i / 30, 1 / 30, { speed: s.move.speed ?? 0, pose: s.move.pose ?? 'idle', busy: '' } as any); G.wind.value = 0; } else { p.still(); for (let i = 0; i < 30; i++) { p.root.updateWorldMatrix(true, true); (p as any).breathe(2 + i / 30, 1 / 30); } } people.set(k, p); }
    for (const o of people.values()) o.root.removeFromParent(); scene.add(p.root); p.root.rotation.y = s.turn ?? 0.3; if (!s.move) { p.still(); for (let i = 0; i < 90; i++) { p.root.updateWorldMatrix(true, true); (p as any).breathe(4 + i / 30, 1 / 30); } if (s.rest !== false) { const g = (p as any).r.root.userData.strung; if (g) { g.locks.fresh = true; (p as any).breathe(7, 1 / 30); } } }
    (p as any).face?.(s); 
    const mid = p.headAt() + (s.up ?? 0.09), far = s.far ?? 0.9, cam = new THREE.PerspectiveCamera(2 * Math.atan((s.half ?? 0.16) / far) * 180 / Math.PI, 1, 0.05, 20); cam.position.set(s.side ?? 0, mid + (s.high ?? 0), far); cam.lookAt(s.side ?? 0, mid, 0);
    const L = s.light ?? 'day'; G.room.value = L === 'room' ? 1 : 0; sun.intensity = L === 'grey' ? 1.2 : 4.3; hemi.intensity = L === 'grey' ? 2.1 : 1.8; sun.position.set(L === 'side' ? 3 : 1.6, mid + 1.6, 2.2); sun.target.position.set(0, mid, 0);
    if (L === 'flat') { sun.intensity = 2.0; sun.position.set(0.25, mid + 0.5, 3); hemi.intensity = 4.0; }
    if (L === 'room') { sun.intensity = 1.7; sun.position.set(-0.7, 2.6, 6); hemi.intensity = 2.9; }
    const pipe = new THREE.RenderPipeline(r); let g: any = T.pass(scene, cam, { samples: 4 }).getTextureNode().rgb; const l = T.luminance(g);
    if (L !== 'room' && L !== 'flat') { g = T.mix(T.vec3(l), g, 1.06).max(0).mul(T.mix(T.color('#c9d8f4'), T.color('#ffedd2'), T.smoothstep(0.02, 0.6, l))); g = g.div(0.18).pow(1.13).mul(0.18); }
    pipe.outputColorTransform = false; pipe.outputNode = T.renderOutput(T.vec4(g, 1), L === 'room' ? THREE.NoToneMapping : THREE.AgXToneMapping, THREE.SRGBColorSpace); (r as any)._nodes?.nodeFrame?.update?.(); const rt = new THREE.RenderTarget(S, S); r.setRenderTarget(rt); await r.compileAsync(scene, cam); pipe.render(); const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, S, S) as unknown as Uint8Array; r.setRenderTarget(null); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const im = new ImageData(S, S); im.data.set(px.subarray(0, S * S * 4)); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cv.getContext('2d')!.putImageData(im, 0, 0); out.push(cv.toDataURL('image/png'));
  }
  (window as any).out = out;
})().catch((e) => { (window as any).fail = String(e.stack); });
