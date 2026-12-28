/** Page d'essai du continent : `biome=`, `rang=` (autre lieu du même biome), `h=` (heure), `pluie=`, `q=`, `cap=` et `site=` (écarts en degrés), `vol=` (m/s le long de la vue). */
import { Engine } from '@babylonjs/core/Engines/engine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MATIERES_SOL, type Biome } from '@roader/world/gen';
import type { Env, Quality } from '../api.ts';
import { sunAt } from '../world/sky.ts';
import { chercherLieu, creerContinent, lireAtlas } from './index.ts';
import type { Lieu } from './sol.ts';
const p = new URLSearchParams(location.search), num = (k: string, d: number) => (p.has(k) ? Number(p.get(k)) : d), W = window as unknown as Record<string, unknown>, q = (p.get('q') ?? 'haut') as Quality, biome = (p.get('biome') ?? 'bocage') as Biome, h = num('h', 16.5);
const engine = new Engine(document.querySelector('canvas')!, true, { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false), scene = new Scene(engine); addEventListener('resize', () => engine.resize());
void (async () => {
  const [sx, sy, sz] = sunAt(h), S = [sx, sy, sz, Math.hypot(sx, sz) || 1] as const, t0 = performance.now(), octets = await lireAtlas(), garde = p.get('lieu'), l: Lieu | null = garde ? (JSON.parse(garde) as Lieu) : await chercherLieu(octets, biome, num('rang', 0), [S[0] / S[3], S[2] / S[3]]); if (!l) throw new Error('Aucun lieu pour ' + biome); W['lieu'] = l; W['recherche'] = performance.now() - t0;
  const cam = new FreeCamera('oeil', new Vector3(l.x, l.y, l.z), scene); cam.minZ = 0.12; cam.maxZ = 16000; cam.fov = (num('fov', 62) * Math.PI) / 180; cam.rotation.set(((num('site', 2)) * Math.PI) / 180, l.cap + (num('cap', 0) * Math.PI) / 180, 0);
  const t1 = performance.now(), c = await creerContinent(scene, q, octets, l.ox, l.oz, { teinte: [...MATIERES_SOL[biome].pre] }), w = c.monde; W['c'] = c; W['scene'] = scene; const env: Env = { hour: h, rain: num('pluie', 0), wetness: num('pluie', 0) > 0 ? 1 : 0, day: 1, time: 10, camera: [l.x, l.y, l.z], quality: q };
  w.update(0.016, env); await w.ready(env.camera); W['chargement'] = performance.now() - t1; const vol = num('vol', 0), ecarts: number[] = []; W['ecarts'] = ecarts; let n = 0;
  engine.runRenderLoop(() => { const dt = Math.min(0.1, engine.getDeltaTime() / 1000); env.time += dt; ecarts.push(engine.getDeltaTime()); if (ecarts.length > 4000) ecarts.shift(); if (vol) { cam.position.x += Math.sin(l.cap) * vol * dt; cam.position.z += Math.cos(l.cap) * vol * dt; const y = c.hauteur(cam.position.x, cam.position.z); if (y === y) cam.position.y = y + 2.4; } env.camera = [cam.position.x, cam.position.y, cam.position.z]; w.update(dt, env); scene.render(); if (++n > 30 && c.pret()) W['pret'] = true; });
})().catch((e) => { console.error(e); W['erreur'] = String(e?.stack ?? e); });
