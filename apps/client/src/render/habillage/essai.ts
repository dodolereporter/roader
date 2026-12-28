/**
 * Page d'essai autonome de l'habillage, dans le vrai décor. Paramètres : lieu (quai, garage, rue, desert…), x, y, z, cap, site, fov, h (heure),
 * pluie, q (qualité), sans (décor nu), planche (famille : objets alignés au garage), graine, biome (force le biome, donc les scènes et les dépôts).
 */
import '../world/glsl.ts'; // avant air.ts : les deux se citent l'un l'autre
import { Engine } from '@babylonjs/core/Engines/engine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { ROADS, surfaceY } from '@roader/world';
import type { Biome } from '../../../../../packages/world/src/gen/biomes.ts';
import { FICHES_DECOR, habiller, type HabillageLieu, type Objet } from '../../../../../packages/world/src/habillage.ts';
import { RegionHabillee } from '../../../../../packages/world/src/habillage.region.ts';
import type { Env, Quality } from '../api.ts';
import type { Air } from '../world/air.ts';
import { createWorldView } from '../world/index.ts';
import { Habillage, type SourceHabillage } from './index.ts';

const p = new URLSearchParams(location.search), num = (k: string, d: number) => (p.has(k) ? Number(p.get(k)) : d), S = ROADS[0]!.samples;
const PLACES: Record<string, { x: number; z: number; y?: number; cap: number; site: number }> = {
  quai: { x: -336.5, y: 3.85, z: -220.1, cap: 30.8, site: 4.65 }, quai2: { x: -352, z: -240, cap: 70, site: 3 }, rive: { x: -300, z: -205, cap: 200, site: 6 }, hangar: { x: -336, z: -213, cap: 0, site: 6 }, garage: { x: -536, z: -250, cap: 35, site: 4 }, garage2: { x: -500, z: -262, cap: -20, site: 4 }, rue: { x: S[700]!.x + S[700]!.tz * 1.7, z: S[700]!.z - S[700]!.tx * 1.7, cap: (Math.atan2(S[700]!.tx, S[700]!.tz) * 180) / Math.PI, site: 2 }, desert: { x: -432, z: 1474, cap: 40, site: 3 }, depart: { x: -425, z: -1118, cap: -28, site: 3 }, est: { x: 345, z: -225, cap: 20, site: 3 }, planche: { x: -355, z: -262, cap: 0, site: 14 } };
const canvas = document.querySelector('canvas')!, engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false), scene = new Scene(engine), W = window as unknown as Record<string, unknown>;
const l = PLACES[p.get('lieu') ?? 'quai'] ?? PLACES['quai']!, x = num('x', l.x), z = num('z', l.z), y = num('y', l.y ?? surfaceY(x, z) + 1.65), cam = new FreeCamera('oeil', new Vector3(x, y, z), scene); cam.minZ = 0.07; cam.maxZ = 9000; cam.fov = (num('fov', 78) * Math.PI) / 180; cam.rotation.set((num('site', l.site) * Math.PI) / 180, (num('cap', l.cap) * Math.PI) / 180, 0);
addEventListener('resize', () => engine.resize()); W['scene'] = scene;
/** Tous les objets d'une famille en rangs, face à l'œil. */
function planche(famille: string, usure: number, fiches: Record<string, { f: string; b: number[] }>): HabillageLieu {
  const objets: Objet[] = []; let u = 0, rang = 0, prof = 0; const large = num('large', 13);
  for (const [cle, f] of Object.entries(fiches)) { if (f.f !== famille || cle === 'cable') continue; const w = f.b[3]! - f.b[0]! + 0.45, d = f.b[5]! - f.b[2]!; if (u + w > large) { u = 0; rang += prof + 0.7; prof = 0; } objets.push({ cle, src: 'habillage', x: x - large / 2 + u + w / 2 - (f.b[0]! + f.b[3]!) / 2, y: surfaceY(x, z + 5), z: z + num('recul', 5) + rang + d / 2, yaw: Math.PI, ech: [1, 1, 1], usure, depot: num('depot', 0) as 0, solide: false, scene: 0 }); u += w; prof = Math.max(prof, d); }
  return { id: 'planche', objets, traces: objets.map((o) => { const b = fiches[o.cle]!.b; return { genre: 'contact' as const, x: o.x, y: o.y, z: o.z, yaw: 0, w: b[3]! - b[0]! + 0.3, l: b[5]! - b[2]! + 0.3, g: 0 }; }), scenes: [], manoeuvre: { disque: null, passages: [], balaye: [] } };
}
void (async () => {
  const q = (p.get('q') ?? 'haut') as Quality, w = await createWorldView(scene, q), env: Env = { hour: num('h', 17.5), rain: num('pluie', 0), wetness: num('eau', num('pluie', 0) > 0 ? 1 : 0), day: 1, time: 10, camera: [x, y, z], quality: q };
  const R = new RegionHabillee(p.has('graine') ? num('graine', 1) : undefined), biome = p.get('biome') as Biome | null; let src: SourceHabillage = R;
  if (p.has('planche')) { const H = planche(p.get('planche')!, num('usure', 0.45), FICHES_DECOR); src = { autour: () => [{ id: 'planche', x, z, r: 60 }], lieu: () => H, sol: (a, b) => R.sol(a, b) }; }
  else if (biome) src = { autour: (a, b, c) => R.autour(a, b, c), sol: (a, b) => R.sol(a, b), lieu: (id) => { const d = R.decrire(id); return d && habiller({ ...d, biome, neige: num('neige', biome === 'haute' || biome === 'toundra' ? 1 : 0) }); } };
  const h = p.has('sans') ? null : await Habillage.create(scene, (w as unknown as { air: Air }).air, q, src), liste = w.shadows?.getShadowMap()?.renderList; W['habillage'] = h; W['monde'] = w;
  if (h) h.surOmbre = (m, on) => { if (!liste) return; const i = liste.indexOf(m); if (on && i < 0) liste.push(m); else if (!on && i >= 0) liste.splice(i, 1); };
  w.update(0.016, env); h?.update(x, y, z); await w.ready(env.camera); for (let i = 0; h && i < 400; i++) { h.update(x, y, z); if (h.pret && i > 20) break; await new Promise((r) => setTimeout(r, 25)); }
  const inst = new SceneInstrumentation(scene); inst.captureFrameTime = inst.captureRenderTime = inst.captureActiveMeshesEvaluationTime = true; W['mesures'] = inst; const ecarts: number[] = []; W['ecarts'] = ecarts; let n = 0; const vol = num('vol', 0);
  engine.runRenderLoop(() => { const dt = Math.min(0.1, engine.getDeltaTime() / 1000); env.time += dt; ecarts.push(engine.getDeltaTime()); if (ecarts.length > 4000) ecarts.shift(); if (vol) { cam.position.x = x + Math.sin(env.time * 0.3) * vol; cam.position.z = z + Math.cos(env.time * 0.3) * vol - vol; } env.camera = [cam.position.x, cam.position.y, cam.position.z]; w.update(dt, env); h?.update(...env.camera); scene.render(); if (++n === 14) W['pret'] = true; });
})().catch((e) => { console.error(e); W['erreur'] = String(e?.stack ?? e); });
