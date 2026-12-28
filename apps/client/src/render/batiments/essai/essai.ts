/**
 * Page d'essai des bâtiments, sur un terrain d'essai ou dans le monde généré. Paramètres : quoi (casse, planche, …), graine, monde=1 (vrai générateur),
 * vue (nom), x y z cap site (repère du plan), fov, h (heure), pluie, q (qualité), famille et filtre (planche).
 */
import "../../world/glsl.ts";
import '../../world/ombres.ts';
import { Engine } from '@babylonjs/core/Engines/engine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { EngineInstrumentation } from '@babylonjs/core/Instrumentation/engineInstrumentation';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery';
import '@babylonjs/core/Engines/Extensions/engine.query';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';
import FICHES from '../../../../../../packages/world/src/batiments/fiches.json';
import { versMonde } from '../../../../../../packages/world/src/batiments/outils.ts';
import type { Lampe, Plan } from '../../../../../../packages/world/src/batiments/types.ts';
import type { Quality } from '../../api.ts';
import { Air, WORLD_LAYER, worldMaterial } from '../../world/air.ts';
import { LAMPS_MAX } from '../../world/glsl.ts';
import { Post } from '../../world/post.ts';
import { Sky } from '../../world/sky.ts';
import { loadLayers, noiseTexture } from '../../world/textures.ts';
import { Batiments } from '../index.ts';
import { decor, type DecorEssai } from './lieux.ts';

const W = window as unknown as Record<string, unknown>; let p = new URLSearchParams(location.search); const num = (k: string, d: number) => (p.has(k) ? Number(p.get(k)) : d);
const canvas = document.querySelector('canvas')!, engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false), scene = new Scene(engine), cam = new FreeCamera('oeil', Vector3.Zero(), scene); cam.minZ = 0.07; cam.maxZ = 9000; addEventListener('resize', () => engine.resize());
const lum = (c: number[]) => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;

/** Terrain d'essai : anneaux de grilles de plus en plus larges, matière du relief. */
function terrain(D: DecorEssai, air: Air) {
  const mat = worldMaterial('relief', scene, air, 'TERRAIN'), P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], R = [0, 1.5, 90, 4, 260, 12, 900, 45, 2600];
  for (let a = 0; a < 4; a++) { const pas = R[a * 2 + 1]!, r1 = R[a * 2 + 2]!, r0 = a ? R[a * 2]! - pas : -1, n = Math.round(r1 / pas), id = new Map<number, number>(); const s = (i: number, j: number) => { const k = (i + 5000) * 20000 + j; let v = id.get(k); if (v === undefined) { const x = D.x + i * pas, z = D.z + j * pas, y = D.sol(x, z), e = Math.max(0.6, pas / 2), nx = D.sol(x - e, z) - D.sol(x + e, z), nz = D.sol(x, z - e) - D.sol(x, z + e), l = Math.hypot(nx, 2 * e, nz); v = P.length / 3; id.set(k, v); P.push(x, y - (a ? pas * 0.02 : 0), z); N.push(nx / l, 2 * e / l, nz / l); T.push(...D.sorte(x, z)); } return v; };
    for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const m = Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)) * pas; if (m < r0) continue; const q = [s(i, j), s(i + 1, j), s(i, j + 1), s(i + 1, j + 1)] as const; I.push(q[0], q[1], q[2], q[1], q[3], q[2]); } }
  const v = new VertexData(); v.positions = P; v.normals = N; v.indices = I; const m = new Mesh('sol', scene); v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(engine, T, 'tdata', { stride: 4, size: 4 })); m.material = mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; return m;
}
function routes(D: DecorEssai, air: Air) {
  const mat = worldMaterial('route', scene, air, 'ROAD'); for (const r of D.routes) { const P: number[] = [], N: number[] = [], U: number[] = [], T: number[] = [], I: number[] = [], L = [-1, -0.5, 0, 0.5, 1]; r.pts.forEach((q, i) => { for (const l of L) { const o = l * (r.demi + 1.1); P.push(q.x + q.tz * o, q.y + 0.05 - Math.max(0, Math.abs(o) - r.demi) * 0.06, q.z - q.tx * o); N.push(0, 1, 0); U.push(o, q.s); T.push(r.demi, 0, 0, 0); } if (i) for (let k = 0; k < 4; k++) { const b = i * 5 + k, a = b - 5; I.push(a, a + 1, b, a + 1, b + 1, b); } });
    const v = new VertexData(); v.positions = P; v.normals = N; v.uvs = U; v.indices = I; const m = new Mesh('route', scene); v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(engine, T, 'tdata', { stride: 4, size: 4 })); m.material = mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; }
}
void (async () => {
  const q = (p.get('q') ?? 'haut') as Quality, air = new Air(); air.noise = noiseTexture(scene); const sky = new Sky(scene, air), l = await loadLayers(scene, q); air.alb = l.alb; air.nrm = l.nrm;
  const D = decor(p, FICHES as never); W['decor'] = D; terrain(D, air); routes(D, air); if (D.eau !== undefined) { const e = CreateGround('eau', { width: 900, height: 900 }, scene), m = new PBRMaterial('eau', scene); m.albedoColor.set(0.02, 0.05, 0.06); m.roughness = 0.12; m.metallic = 0; e.material = m; e.position.set(0, D.eau, 34 + 440); e.layerMask |= WORLD_LAYER; } const dome = CreateSphere('ciel', { diameter: 200, segments: 12, sideOrientation: 2 }, scene); dome.material = worldMaterial('ciel', scene, air, 'SKY'); dome.material.disableDepthWrite = true; dome.infiniteDistance = true; dome.alwaysSelectAsActiveMesh = true; dome.layerMask |= WORLD_LAYER;
  scene.environmentTexture = sky.env; scene.clearColor = new Color4(0.5, 0.6, 0.7, 1); const sun = new DirectionalLight('soleil', new Vector3(0, -1, 0), scene); sun.autoUpdateExtends = false; sun.shadowMinZ = 0;
  const g = new CascadedShadowGenerator(2048, sun, false, cam, true); g.lambda = 0.94; g.stabilizeCascades = true; g.depthClamp = true; g.cascadeBlendPercentage = 0.15; g.bias = 0.006; g.normalBias = 0.022; g.setDarkness(0); g.autoCalcDepthBounds = false; g.numCascades = 4; g.shadowMaxZ = num('ombre', 200); g.filter = CascadedShadowGenerator.FILTER_PCF; g.filteringQuality = CascadedShadowGenerator.QUALITY_HIGH;
  const post = new Post(scene, q), B = await Batiments.create(scene, air, q); W['bat'] = B; const liste = g.getShadowMap()!.renderList!; B.surOmbre = (m, on) => { const i = liste.indexOf(m); if (on && i < 0) liste.push(m); else if (!on && i >= 0) liste.splice(i, 1); };
  for (const P of D.plans) B.ajouter(P, D.sol); let premier = true, expo = 0, temps = 10;
  const vue = (s: string) => { p = new URLSearchParams(s); const P = /^(maisons|sites|reperes|bourg)$/.test(p.get('quoi') ?? '') ? undefined : D.plans[0], v = D.vues[p.get('vue') ?? 'entree'] ?? [0, 1.65, -14, 0, 2], x = num('x', v[0]!), z = num('z', v[2]!), [X, Z] = P ? versMonde(P.cadre, x, z) : [x, z]; cam.position.set(X, D.sol(X, Z) + num('y', v[1]!), Z); cam.fov = num('fov', 68) * Math.PI / 180; cam.rotation.set(num('site', v[4]!) * Math.PI / 180, (P?.cadre.yaw ?? 0) + num('cap', v[3]!) * Math.PI / 180, 0); premier = true; }; vue(location.search); W['vue'] = vue;
  const lampes: Lampe[] = D.plans.flatMap((P: Plan) => P.lampes);
  const maj = (dt: number) => {
    const [x, y, z] = [cam.position.x, cam.position.y, cam.position.z], h = num('h', 16.2), pluie = num('pluie', 0); temps += dt; air.state[0] = temps; air.state[1] = pluie; air.state[2] = num('eau', pluie > 0 ? 1 : 0); sky.update(h, pluie, premier); const nuit = air.state[3]!; air.lampK[0] = Math.max(0, Math.min(1, (0.16 - sky.sunEl) / 0.14)); air.fog = [0.00021 + pluie * 0.0011, 45, 0.00006 + nuit * 0.00015, 1];
    sun.direction.set(-air.sun[0]!, -air.sun[1]!, -air.sun[2]!); sun.diffuse.set(air.sunCol[0]!, air.sunCol[1]!, air.sunCol[2]!); sun.specular.copyFrom(sun.diffuse); const key = lum(sky.avg) + lum(air.sunCol) * Math.max(0.1, air.sun[1]!) * 0.14 + 0.0035; expo = Math.min(26, 0.70 / Math.pow(key, 0.80)) * num('expo', 1); post.update(expo); scene.environmentIntensity = 1.35;
    const on = air.lampK[0]!, L = lampes.filter((e) => e.toujours || on > 0.02).map((e) => ({ e, d: Math.hypot(e.x - x, e.y - y, e.z - z) })).sort((a, b) => a.d - b.d); for (let i = 0; i < LAMPS_MAX; i++) { const e = L[i]?.e; if (!e) { air.lampC[i * 4] = 0; continue; } const f = e.toujours ? 5 : 7 * on; air.lampP.splice(i * 4, 4, e.x, e.y, e.z, e.portee); air.lampC.splice(i * 4, 4, e.c[0] * f + 1e-5, e.c[1] * f, e.c[2] * f, 0); }
    B.update(x, y, z); premier = false;
  };
  const inst = new SceneInstrumentation(scene); inst.captureFrameTime = inst.captureRenderTime = true; const gpu = new EngineInstrumentation(engine); gpu.captureGPUFrameTime = true;
  W['stats'] = () => ({ ...B.stats(), actifs: scene.getActiveMeshes().length, epaves: D.plans.reduce((s, P) => s + P.epaves.length, 0) });
  // comptage au pilote : appels de dessin, triangles et matières, passe d'ombre et image séparées ; puis la même vue sans chaque famille de maillages
  const cpt = { ombre: [0, 0], image: [0, 0] }, dansOmbre = () => { const t = engine._currentRenderTarget; return !!t && t === g.getShadowMap()?.renderTarget; }, orig = engine.drawElementsType.bind(engine);
  engine.drawElementsType = (m: number, a: number, c: number, k = 0) => { const q = dansOmbre() ? cpt.ombre : cpt.image; q[0]!++; q[1]! += c / 3 * Math.max(1, k); orig(m, a, c, k); };
  const GENRES: Record<string, RegExp> = { tout: /^$/, 'sans objets posés': /^bat /, 'sans murs proches': /^coque /, 'sans quartiers fondus': /^quartier /, 'sans cours': /^cour/, 'sans bâtiments': /^(bat|cour|coque|quartier)/ };
  const image = () => new Promise<void>((ok) => scene.onAfterRenderObservable.addOnce(() => ok())), cacher = (re: RegExp) => { const l = scene.meshes.filter((m) => re.test(m.name) && m.isEnabled()); for (const m of l) m.setEnabled(false); return () => { for (const m of l) m.setEnabled(true); }; };
  W['compter'] = async () => { const o: Record<string, unknown> = {}; for (const [nom, re] of Object.entries(GENRES)) { const rendre = cacher(re); await image(); await image(); cpt.ombre = [0, 0]; cpt.image = [0, 0]; await image(); const mats = new Set(scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).map((m) => m.material?.name)); o[nom] = { ombre: cpt.ombre.map(Math.round), image: cpt.image.map(Math.round), matieres: mats.size }; rendre(); } return o; };
  /** Avec et sans, en alternance dans la même séance : médiane des écarts de chaque paire. */
  W['mesurer'] = async (paires: number, re = GENRES['sans bâtiments']!) => { const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]!, bout = async () => { const G: number[] = []; for (const t0 = performance.now(); performance.now() - t0 < 350;) await image(); let vu = -1; for (const t0 = performance.now(); performance.now() - t0 < 700;) { await image(); const v = gpu.gpuFrameTimeCounter.current * 1e-6; if (v !== vu) G.push(vu = v); } return med(G); }, E: number[] = [], A: number[] = []; for (let i = 0; i < paires; i++) { let a = 0, b = 0; for (const avec of i % 2 ? [true, false] : [false, true]) { const rendre = avec ? () => undefined : cacher(re); const t = await bout(); rendre(); if (avec) a = t; else b = t; } E.push(a - b); A.push(a); } E.sort((x, y) => x - y); return { avec: +med(A).toFixed(2), ecart: +med(E).toFixed(2), quartiles: [+E[E.length >> 2]!.toFixed(2), +E[(E.length * 3) >> 2]!.toFixed(2)], paires }; };
  let n = 0; engine.runRenderLoop(() => { maj(Math.min(0.1, engine.getDeltaTime() / 1000)); scene.render(); if (B.pret && ++n === 20) W['pret'] = true; });
})().catch((e) => { console.error(e); W['erreur'] = String(e?.stack ?? e); });
