/** Page d'essai autonome du décor. Paramètres : lieu, x, y, z, cap, site, h (heure), pluie, q (qualité), bac, vol, mesure. */
import { Engine } from '@babylonjs/core/Engines/engine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { FERRY, ROADS, surfaceY } from '@roader/world';
import type { Env, Quality } from '../api.ts';
import { createWorldView } from './index.ts';
const p = new URLSearchParams(location.search), num = (k: string, d: number) => (p.has(k) ? Number(p.get(k)) : d);
const S = ROADS[0]!.samples, road = (i: number, side = 1, back = false) => { const q = S[i]!; return { x: q.x + q.tz * side, z: q.z - q.tx * side, y: q.y + 1.95, cap: (Math.atan2(q.tx, q.tz) * 180) / Math.PI + (back ? 180 : 0), site: 3 }; };
const PLACES: Record<string, { x: number; z: number; y?: number; cap: number; site: number }> = {
  corniche: road(560, 1.7), corniche2: road(700, 1.7), corniche3: road(840, 1.7), village2: road(num('i', 440), num('cote', 1.7)), depart: { x: -425, z: -1118, cap: -28, site: 2 }, quai: { x: -352, z: -262, cap: 38, site: 1 }, lac: { x: -285, z: -221, y: 4.4, cap: -95, site: 0 }, col: road(3440, 1.7), tunnel: road(1335, 1.7), dedans: road(1410, 1.7), sortie: road(1466, 1.7), garage: { x: -514, z: -256, cap: 0, site: 1 }, village: { x: -300, z: -120, y: 20, cap: -130, site: 6 }, motel: { x: -432, z: 1474, cap: 40, site: 2 }, casse: { x: -527, z: -232, cap: -40, site: 6 }, nord: { x: -60, z: -900, y: 6, cap: 0, site: 0 } };
const canvas = document.querySelector('canvas')!, engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false), scene = new Scene(engine);
const l = PLACES[p.get('lieu') ?? 'corniche']!, x = num('x', l.x), z = num('z', l.z), y = num('y', l.y ?? surfaceY(x, z) + 1.65), cam = new FreeCamera('oeil', new Vector3(x, y, z), scene); cam.minZ = 0.07; cam.maxZ = 9000; cam.fov = (num('fov', 62) * Math.PI) / 180; cam.rotation.set((num('site', l.site) * Math.PI) / 180, (num('cap', l.cap) * Math.PI) / 180, 0);
const q = (p.get('q') ?? 'haut') as Quality, W = window as unknown as Record<string, unknown>; W['scene'] = scene;
addEventListener('resize', () => engine.resize());
void (async () => {
  const t0 = performance.now(), w = await createWorldView(scene, q); W['monde'] = w; const env: Env = { hour: num('h', 17.5), rain: num('pluie', 0), wetness: num('eau', num('pluie', 0) > 0 ? 1 : 0), day: 1, time: 10, camera: [x, y, z], quality: q };
  if (p.has('bac')) { const x = num('bac', FERRY.west.x), k = (x - FERRY.west.x) / (FERRY.east.x - FERRY.west.x); w.setFerry('bac', { x, z: FERRY.west.z + (FERRY.east.z - FERRY.west.z) * k }, true); }
  if (p.has('boule')) [0.05, 0.3, 0.6, 0.95].forEach((r, i) => { const b = CreateSphere('b', { diameter: 0.8 }, scene), m = new PBRMaterial('b', scene); m.metallic = i < 2 ? 1 : 0; m.roughness = r; b.material = m; const d = cam.getDirection(new Vector3(-0.35 + i * 0.25, -0.1, 1)); b.position = cam.position.add(d.scale(5)); b.receiveShadows = true; w.shadows?.addShadowCaster(b); });
  w.update(0.016, env); await w.ready(env.camera); W['chargement'] = performance.now() - t0; const vol = num('vol', 0); let s = 560 * 2, n = 0;
  const inst = new SceneInstrumentation(scene); inst.captureFrameTime = inst.captureRenderTime = inst.captureActiveMeshesEvaluationTime = true; W['mesures'] = inst; const gaps: number[] = []; W['ecarts'] = gaps;
  engine.runRenderLoop(() => {
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000); env.time += dt; gaps.push(engine.getDeltaTime()); if (gaps.length > 4000) gaps.shift();
    if (vol) { s += vol * dt; const k = Math.floor(s / 2) % (S.length - 2), f = (s / 2) % 1, a = S[k]!, b = S[k + 1]!, X = a.x + (b.x - a.x) * f, Y = a.y + (b.y - a.y) * f + 1.95, Z = a.z + (b.z - a.z) * f; cam.position.set(X + a.tz * 1.7, Y, Z - a.tx * 1.7); cam.rotation.y = Math.atan2(a.tx + (b.tx - a.tx) * f, a.tz + (b.tz - a.tz) * f); }
    env.camera = [cam.position.x, cam.position.y, cam.position.z]; w.update(dt, env); scene.render(); if (++n === 12) W['pret'] = true;
  });
})().catch((e) => { console.error(e); W['erreur'] = String(e?.stack ?? e); });
