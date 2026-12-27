// Look-dev kit: terrain, water, weather, grass and grading shared by every concept scene.
// Throwaway: it exists to choose a look, and nothing in src/ may import it.
// Axes as seen on screen: +x is right, -z is away from the camera, 1 unit is 1 metre.
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
export { THREE, T };
// Which art direction is being compared: real, clay (the first mockups) or paint.
export const STYLE = new URLSearchParams(location.search).get('style') ?? 'clay';

const { vec2, vec3, vec4, float, mix, smoothstep, sin, time, positionWorld, positionLocal, color, uv } = T;

// ---- numbers -----------------------------------------------------------------------------------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const perlin = new ImprovedNoise();
export const noise = (x, z, y = 0.37) => perlin.noise(x, y, z);
export const fbm = (x, z, o = 4, s = 0.37) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * perlin.noise(x * f, s + i * 7.1, z * f); a *= 0.5; f *= 2.03; } return v; };
export const ridge = (x, z, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * (1 - Math.abs(perlin.noise(x * f, i * 3.7, z * f)) * 2); a *= 0.5; f *= 2.1; } return v; };
export const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---- shader noise ------------------------------------------------------------------------------
export const n3 = (p, s, sp = 0) => T.mx_noise_float(sp ? vec3(p.x.mul(s), p.y.mul(s).add(time.mul(sp)), p.z.mul(s)) : p.mul(s));
export const cells = (x, z, t) => T.mx_worley_noise_float(vec3(x, z, t));

// ---- the world ---------------------------------------------------------------------------------
export async function createWorld({ ratio = 1 } = {}) {
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  document.body.prepend(renderer.domElement);
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 5, 900);
  const W = { renderer, scene, camera, tick: [], rand: rng(7) };

  W.view = ({ at = [0, 0, 0], dist = 60, elev = 40, turn = 0 }) => {
    const e = THREE.MathUtils.degToRad(elev), a = THREE.MathUtils.degToRad(turn);
    camera.position.set(at[0] + Math.sin(a) * Math.cos(e) * dist, at[1] + Math.sin(e) * dist, at[2] + Math.cos(a) * Math.cos(e) * dist);
    camera.lookAt(...at); W.dist = dist;
  };

  // Light: one shadowed key, a sky/ground fill, an unshadowed rim that keeps shapes readable.
  W.light = ({ key, keyI, from, sky, ground, fillI, rim, rimI = 0, rimFrom = [0, 10, -20], reach = 40, soft = 3 }) => {
    const sun = new THREE.DirectionalLight(key, keyI); sun.position.set(...from).normalize().multiplyScalar(120); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 260 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = soft;
    scene.add(sun, sun.target, new THREE.HemisphereLight(sky, ground, fillI));
    if (rimI) { const r = new THREE.DirectionalLight(rim, rimI); r.position.set(...rimFrom); scene.add(r); }
    W.sun = sun;
  };

  // Height field: baked once, read by the mesh, by placement and by the water shader.
  W.terrain = ({ H, size = 140, grid = 460, res = 1024, material }) => {
    const h = new Float32Array(res * res);
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) h[j * res + i] = H(((i + 0.5) / res - 0.5) * size, ((j + 0.5) / res - 0.5) * size);
    const at = (x, z) => { const fx = Math.min(res - 1.001, Math.max(0, (x / size + 0.5) * res - 0.5)), fz = Math.min(res - 1.001, Math.max(0, (z / size + 0.5) * res - 0.5));
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * res + i; return lerp(lerp(h[k], h[k + 1], u), lerp(h[k + res], h[k + res + 1], u), v); };
    W.H = at; W.size = size; W.res = res; W.bed = h.slice();
    W.slope = (x, z) => Math.hypot(at(x + 0.3, z) - at(x - 0.3, z), at(x, z + 0.3) - at(x, z - 0.3)) / 0.6;
    const geo = new THREE.PlaneGeometry(size, size, grid, grid).rotateX(-Math.PI / 2), p = geo.attributes.position, cav = new Float32Array(p.count);
    const ring = [...Array(8)].map((_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = at(x, z); p.setY(i, y); let s = 0, l = 0; for (const [a, b] of ring) { s += at(x + a * 0.7, z + b * 0.7); l += at(x + a * 2.6, z + b * 2.6); } cav[i] = (y - s / 8) * 2.2 + (y - l / 8) * 0.55; }
    geo.setAttribute('cav', new THREE.BufferAttribute(cav, 1)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  };
  // Things standing in water call this so foam gathers around them.
  W.stamp = (x, z, r, water = 0) => { const { res, size, bed } = W, c = (v) => ((v / size) + 0.5) * res, reach = Math.ceil((r + 1.6) / size * res);
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const a = Math.round(c(x)) + i, b = Math.round(c(z)) + j; if (a < 0 || b < 0 || a >= res || b >= res) continue;
      const d = Math.hypot(i, j) / res * size, k = b * res + a; const o = Math.max(0, d - r); if (o < 1.6) bed[k] = Math.max(bed[k], water - o * 0.9 - o * o * o * 1.3); } };
  W.wash = (e, r) => { if (W.H(e.x, e.z) > -0.5 * r) W.stamp(e.x, e.z, r); };
  W.bedNode = () => { if (!W.bedTex) { const t = new THREE.DataTexture(Uint16Array.from(W.bed, THREE.DataUtils.toHalfFloat), W.res, W.res, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; W.bedTex = t; }
    return (xz) => T.texture(W.bedTex, xz.div(W.size).add(0.5)).r; };

  W.scatter = (n, dens, spread = W.size * 0.5, r = W.rand) => { const out = []; for (let i = 0; i < n; i++) { const x = (r() * 2 - 1) * spread, z = (r() * 2 - 1) * spread; if (r() < dens(x, z, W.H(x, z))) out.push({ x, z, y: W.H(x, z), ry: r() * 6.283, s: 0.75 + r() * 0.5 }); } return out; };
  W.instances = (mesh, list, { cast = true, tilt = 0 } = {}) => { const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, Math.max(1, list.length)), o = new THREE.Object3D(); im.count = list.length;
    list.forEach((e, i) => { o.position.set(e.x, e.y + (e.dy ?? 0), e.z); o.rotation.set((W.rand() - 0.5) * tilt, e.ry ?? 0, (W.rand() - 0.5) * tilt); o.scale.setScalar(e.s ?? 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };

  // Grade: ambient occlusion, bloom, split toning, vignette, grain.
  W.finish = async ({ exposure = 1, bloomI = 0.35, bloomR = 0.6, bloomT = 1, sat = 1.1, contrast = 1.06, shadows = '#ffffff', lights = '#ffffff', vignette = 0.5, aoI = 0.85, grain = 0.02 }) => {
    renderer.toneMappingExposure = exposure;
    const pipe = new THREE.RenderPipeline(renderer), sp = T.pass(scene, camera), col = sp.getTextureNode(), occ = ao(sp.getTextureNode('depth'), null, camera);
    occ.radius.value = 1.1; occ.thickness.value = 1.4; occ.distanceExponent.value = 1.2;
    let c = col.rgb.mul(mix(float(1), occ.getTextureNode().r, aoI)); c = c.add(bloom(col, bloomI, bloomR, bloomT).rgb);
    const l = T.luminance(c), k = smoothstep(0.02, 0.6, l);
    c = mix(vec3(l), c, sat).max(0).mul(mix(color(shadows), color(lights), k)); c = c.div(0.18).pow(contrast).mul(0.18);
    const d = T.screenUV.sub(0.5).mul(vec2(1.05, 1.15)).length(); c = c.mul(float(1).sub(smoothstep(0.35, 0.95, d).mul(vignette)));
    const out = T.renderOutput(vec4(c, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace);
    pipe.outputColorTransform = false; pipe.outputNode = STYLE === 'paint' || STYLE === 'mix' ? vec4(brush(fxaa(out), sp, camera).add(T.rand(T.screenUV.add(T.fract(time))).sub(0.5).mul(grain)), 1) : vec4(fxaa(out).rgb.add(T.rand(T.screenUV.add(T.fract(time))).sub(0.5).mul(grain)), 1);
    let frames = 0; const t0 = performance.now();
    renderer.setAnimationLoop(() => { const t = (performance.now() - t0) / 1000; W.tick.forEach((f) => f(t)); pipe.render(); window.look = { frames: ++frames, calls: renderer.info.render.drawCalls, tris: renderer.info.render.triangles, backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2' }; });
  };
  return W;
}

// ---- painted look --------------------------------------------------------------------------------
// Kuwahara filter: each pixel takes the mean of its calmest neighbouring quadrant, which reads as
// flat brush dabs with clean borders. Then stepped values, a broken ink line on depth edges, paper.
function brush(node, sp, camera) {
  const tex = T.convertToTexture(node), px = vec2(1).div(T.screenSize), at = T.screenUV, soft = STYLE === 'mix', R = soft ? 2.7 : 3.6;
  const wob = vec2(T.mx_noise_float(vec3(at.x.mul(150), at.y.mul(90), 1)), T.mx_noise_float(vec3(at.x.mul(150), at.y.mul(90), 7))).mul(px).mul(2.2), c0 = at.add(wob);
  let best = null, low = null;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { let m = vec3(0), q = vec3(0), n = 0;
    for (let i = 0; i <= R; i += 0.9) for (let j = 0; j <= R; j += 0.9) { if (i * i + j * j > R * R * 1.2) continue; const c = tex.sample(c0.add(vec2(sx * i, sy * j).mul(px))).rgb.toVar(); m = m.add(c); q = q.add(c.mul(c)); n++; }
    m = m.div(n).toVar(); const v = q.div(n).sub(m.mul(m)).abs().dot(vec3(1)).toVar(); if (!best) { best = m; low = v; } else { const k = v.lessThan(low); best = T.select(k, m, best).toVar(); low = T.select(k, v, low).toVar(); } }
  const l = T.luminance(best).max(0.001), L = l.mul(7), st = T.floor(L).add(smoothstep(0.3, 0.7, T.fract(L))).div(7); let c = best.mul(mix(float(1), st.div(l), soft ? 0.3 : 0.6));
  const z = (o) => T.perspectiveDepthToViewZ(sp.getTextureNode('depth').sample(c0.add(o.mul(px))).r, T.cameraNear, T.cameraFar).negate(), z0 = z(vec2(0)).toVar(), w = 1.5;
  const e = z(vec2(w, 0)).add(z(vec2(-w, 0))).add(z(vec2(0, w))).add(z(vec2(0, -w))).sub(z0.mul(4)).abs().div(z0), line = smoothstep(0.012, 0.04, e).mul(smoothstep(-0.35, 0.25, T.mx_noise_float(vec3(at.x.mul(60), at.y.mul(40), 3))));
  c = mix(c, color('#1d1a1c'), line.mul(soft ? 0.5 : 0.75));
  return c.mul(T.mx_fractal_noise_float(vec3(at.x.mul(420), at.y.mul(240), 0), 2).mul(0.07).add(1));
}

// ---- ground ------------------------------------------------------------------------------------
// paint({ p, y, n, fine, flat, cav }) returns the dry colour; wetness, shade and caustics go on top.
export function ground({ paint, water = -999, wetTo = 0.5, caustic = 0, causticTint = '#c8fff2', bump = 0.05, wetRough = 0.34, dryRough = 0.95, snow = null }) {
  const m = new THREE.MeshStandardNodeMaterial(); const p = positionWorld, y = p.y;
  const n = T.mx_fractal_noise_float(p.mul(0.55), 3).toVar(), fine = T.mx_fractal_noise_float(p.mul(4.5), 2).toVar(), flat = T.normalWorldGeometry.y, cav = T.attribute('cav', 'float');
  const strata = T.mx_fractal_noise_float(vec3(p.x.mul(0.3), p.y.mul(1.7).add(n.mul(0.8)), p.z.mul(0.3)), 3).toVar();
  const wet = smoothstep(wetTo + 0.35, wetTo - 0.15, y.add(n.mul(0.35))).toVar();
  let c = paint({ p, y, n, fine, flat, cav, strata }); c = c.mul(fine.mul(0.09).add(1)).mul(cav.mul(0.9).add(1).clamp(0.45, 1.35)); c = mix(c, c.mul(vec3(0.5, 0.52, 0.56)), wet);
  if (snow) { const s = smoothstep(0.72, 0.86, flat.add(n.mul(0.12))).mul(smoothstep(snow - 0.2, snow + 0.5, y.add(n.mul(0.5)))); c = mix(c, color('#e6eef8').mul(cav.mul(0.35).add(1).clamp(0.7, 1.1)), s); }
  m.colorNode = c; m.roughnessNode = mix(float(dryRough), float(wetRough), wet); m.normalNode = T.bumpMap(n.mul(0.6).add(fine.mul(0.12)).add(strata.mul(smoothstep(0.85, 0.6, flat)).mul(1.6)).mul(bump), 1);
  if (caustic) { const under = smoothstep(water, water - 0.35, y).mul(smoothstep(water - 5, water - 0.8, y)), a = cells(p.x.mul(0.62), p.z.mul(0.62), time.mul(0.35)), b = cells(p.x.mul(0.81).add(9), p.z.mul(0.81), time.mul(0.42).add(4));
    m.emissiveNode = color(causticTint).mul(a.mul(b).mul(1.7).pow(3.2).mul(under).mul(caustic)).mul(c.add(0.15)); }
  return m;
}

// ---- water -------------------------------------------------------------------------------------
export function addWater(W, { level = 0, shallow = '#4fd0c0', deep = '#0b3f5c', sky = '#9fd0ea', skyI = 1, clear = 0.5, foam = 1, foamTint = '#ffffff', chop = 1, swell = 0.05, caps = 0, rough = 0.1, reach = 1.1, edge = 0.4, glow = null, auroraI = 0 }) {
  const bed = W.bedNode(), p = positionWorld, q = p.xz, m = new THREE.MeshStandardNodeMaterial({ transparent: true });
  const wave = (v) => T.mx_noise_float(vec3(v.x.mul(0.42), v.y.mul(0.6), time.mul(0.32))).mul(0.34).add(T.mx_noise_float(vec3(v.x.mul(1.35).add(5), v.y.mul(1.7), time.mul(0.6))).mul(0.1)).add(T.mx_noise_float(vec3(v.x.mul(4.2), v.y.mul(5), time.mul(0.9))).mul(0.022));
  const e = 0.06, h0 = wave(q).toVar(), N = vec3(h0.sub(wave(q.add(vec2(e, 0)))).div(e).mul(chop), 1, h0.sub(wave(q.add(vec2(0, e)))).div(e).mul(chop)).normalize().toVar();
  const depth = p.y.sub(bed(q)).max(0).toVar(), bend = N.xz.mul(0.035).mul(smoothstep(0, 1.2, depth));
  const behind = T.viewportSharedTexture(T.screenUV.add(bend)).rgb, through = vec3(1.9, 0.62, 0.5).mul(depth.mul(clear).negate()).exp().toVar();
  const body = mix(color(shallow), color(deep), float(1).sub(depth.mul(-0.32).exp())).mul(float(1).sub(through.g));
  // Foam: a wet edge, broken bands running in, lace between them, whitecaps in a storm.
  const wob = T.mx_noise_float(vec3(q.x.mul(0.5), q.y.mul(0.5), time.mul(0.15))), lace = smoothstep(0.42, 0.8, cells(q.x.mul(1.15).add(wob), q.y.mul(1.15), time.mul(0.2))).toVar();
  const run = sin(depth.mul(5.2).sub(time.mul(1.1)).add(wob.mul(3.4))).mul(0.5).add(0.5), near = smoothstep(reach, 0.05, depth);
  let f = smoothstep(0.07, 0.0, depth.add(wob.mul(0.05))).mul(lace.mul(0.5).add(edge)).add(smoothstep(0.6, 0.98, run).mul(near).mul(lace.mul(0.8).add(0.2)));
  if (caps) { const s = T.mx_fractal_noise_float(vec3(q.x.mul(0.16), q.y.mul(0.34), time.mul(0.22)), 3); f = f.add(smoothstep(0.16, 0.5, s).mul(lace.mul(0.85).add(0.15)).mul(caps)); }
  f = f.mul(foam).clamp(0, 1).toVar();
  const V = T.cameraPosition.sub(p).normalize(), fres = float(1).sub(N.dot(V).max(0)).pow(3).mul(0.96).add(0.035);
  let up = color(sky).mul(skyI);
  if (auroraI) { const s = T.mx_fractal_noise_float(vec3(q.x.mul(0.07).add(N.x.mul(1.6)), q.y.mul(0.025).add(N.z), time.mul(0.05)), 3); up = up.add(mix(color('#28ffa0'), color('#7a5cff'), smoothstep(-0.1, 0.45, s)).mul(smoothstep(0.02, 0.4, s)).mul(auroraI)); }
  m.normalNode = T.transformNormalToView(N); m.roughnessNode = mix(float(rough), float(0.9), f); m.colorNode = mix(body, color(foamTint), f);
  let em = behind.mul(through).add(up.mul(fres)).mul(float(1).sub(f.mul(0.92)));
  if (glow) em = em.add(color(glow.color).mul(glow.at(q, lace, wob)).mul(glow.power));
  m.emissiveNode = em; m.fog = true;
  if (swell) m.positionNode = positionLocal.add(vec3(0, sin(positionLocal.x.mul(0.22).add(time.mul(0.8))).mul(0.6).add(sin(positionLocal.z.mul(0.31).sub(time))).mul(swell), 0));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W.size * 3, W.size * 3, 240, 240).rotateX(-Math.PI / 2), m); mesh.position.y = level; mesh.receiveShadow = true; W.scene.add(mesh); return mesh;
}

// ---- air ---------------------------------------------------------------------------------------
// Drifting ground mist: thick below `top`, thin above, broken up by moving noise.
export function mist(W, { tint, top = 2, thick = 0.25, far = 0, patch = 0.7, scale = 0.06 }) {
  const p = positionWorld, n = T.mx_fractal_noise_float(vec3(p.x.mul(scale).add(time.mul(0.03)), p.y.mul(scale * 2), p.z.mul(scale * 1.6)), 3).mul(patch).add(1 - patch * 0.35);
  const low = float(top).sub(p.y).max(0).mul(thick).mul(n.max(0)).negate().exp().oneMinus(), away = smoothstep(W.dist * 0.92, W.dist * 1.6, p.distance(T.cameraPosition)).mul(far);
  W.scene.background = new THREE.Color(tint).multiplyScalar(0.8);
  W.scene.fogNode = T.fog(color(tint), low.add(away).clamp(0, 0.96));
}

// Rain, snow, embers, spores: quads that wrap inside a box and face the camera.
export function particles(W, { n, box, at = [0, 0, 0], vel, w, l = w, tint, alpha = 0.5, power = 1, drift = 0, twinkle = 0, add = false, round = true }) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = n; const off = new Float32Array(n * 4); for (let i = 0; i < off.length; i++) off[i] = W.rand(); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
  const o = T.attribute('off', 'vec4'), B = vec3(...box), v = vec3(...vel), c = T.fract(o.xyz.add(v.mul(time).div(B))).sub(0.5).mul(B).add(vec3(...at)).toVar();
  const wobble = vec3(sin(time.mul(0.9).add(o.w.mul(40))), sin(time.mul(0.7).add(o.w.mul(90))).mul(0.5), sin(time.mul(0.8).add(o.w.mul(60)))).mul(drift), long = l > w ? new THREE.Vector3(...vel).normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(W.camera.quaternion), side = new THREE.Vector3(1, 0, 0).applyQuaternion(W.camera.quaternion), s = o.w.mul(0.8).add(0.6);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); m.fog = false;
  m.positionNode = c.add(wobble).add(T.uniform(side).mul(T.positionGeometry.x.mul(w).mul(s))).add(T.uniform(long).mul(T.positionGeometry.y.mul(l).mul(s)));
  const r = uv().sub(0.5).length().mul(2); let a = round ? smoothstep(1, 0.15, r) : smoothstep(0, 0.5, uv().y).mul(smoothstep(0.5, 0.2, uv().x.sub(0.5).abs())); if (twinkle) a = a.mul(sin(time.mul(twinkle).add(o.w.mul(50))).mul(0.5).add(0.5));
  m.colorNode = color(tint).mul(power); m.opacityNode = a.mul(alpha); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; W.scene.add(mesh); return mesh;
}

// ---- plants on the ground ----------------------------------------------------------------------
export const sway = (amt, mask, speed = 1.6) => { const p = positionLocal, g = T.mx_noise_float(vec3(p.x.mul(0.12).add(time.mul(0.5)), 0, p.z.mul(0.12))).add(0.45); return p.add(vec3(sin(time.mul(speed).add(p.x.mul(0.8)).add(p.z.mul(0.5))).mul(0.35).add(g), 0, sin(time.mul(speed * 0.8).add(p.z)).mul(0.25)).mul(mask).mul(amt)); };
export function grass(W, list, { h = 0.5, root = '#2f5a24', tip = '#a9c750', alt = '#d8c860', wind = 0.18, blades = 7, wide = 0.055, spread = 0.3 }) {
  const r = rng(3), P = [], U = [], I = []; for (let b = 0; b < blades; b++) { const a = r() * 6.28, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = h * (0.55 + r() * 0.65), yaw = r() * 6.28, lean = (0.15 + r() * 0.4) * hh, k = P.length / 3;
    for (const [t, w] of [[0, 1], [0.5, 0.75], [1, 0]]) for (const s of [-1, 1]) { P.push(x + Math.cos(yaw) * wide * w * s + Math.sin(yaw) * lean * t * t, hh * t, z - Math.sin(yaw) * wide * w * s + Math.cos(yaw) * lean * t * t); U.push(b / blades, t); }
    I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), t = uv().y; m.positionNode = sway(wind, t.mul(t));
  m.normalNode = T.transformNormalToView(vec3(0, 1, 0)); const patch = smoothstep(-0.15, 0.4, T.mx_fractal_noise_float(positionWorld.mul(0.22), 2)); m.colorNode = mix(color(root), mix(color(tip), color(alt), patch.mul(0.7).add(uv().x.mul(0.25))), t.mul(0.85).add(0.12));
  return W.instances({ geometry: g, material: m }, list, { cast: false });
}
