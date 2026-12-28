/** Page d'essai autonome des humains. Paramètres : qui (lou, alea, liste), n, graine, vue (corps, visage, mains, px), anim, t, q, cap, d (JSON fusionné). */
import { Engine } from '@babylonjs/core/Engines/engine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { HDRFiltering } from '@babylonjs/core/Materials/Textures/Filtering/hdrFiltering';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { SphericalHarmonics, SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial';
import { Scene } from '@babylonjs/core/scene';
import '../world/ombres.ts';
import { type Changement, creerHumains, type DonneesHumain, type Humain, humainAleatoire, humainParDefaut, lou, type QualiteHumain, validerHumain } from './index.ts';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { escalier, pente, type Scene1, SCENES } from './scenes.ts';
void RawCubeTexture;
const p = new URLSearchParams(location.search), num = (k: string, d: number) => (p.has(k) ? Number(p.get(k)) : d), W = window as unknown as Record<string, unknown>;
const engine = new Engine(document.querySelector('canvas')!, false, { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false), scene = new Scene(engine); scene.clearColor = new Color4(0.6, 0.68, 0.75, 1); W.scene = scene;
// ciel simple : bleu, horizon clair, sol ; sert aussi aux reflets
Effect.ShadersStore.cielEssaiVertexShader = 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 d;void main(){d=position;gl_Position=(worldViewProjection*vec4(position,1.)).xyww;}';
Effect.ShadersStore.cielEssaiFragmentShader = 'precision highp float;varying vec3 d;uniform vec3 s;void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(vec3(.80,.86,.92),vec3(.20,.38,.68),pow(clamp(y,0.,1.),.55));c=mix(c,vec3(.23,.21,.17),smoothstep(.02,-.08,y));float k=max(dot(n,s),0.);c+=vec3(1.,.8,.55)*(pow(k,12.)*.5+pow(k,400.)*14.);gl_FragColor=vec4(c,1.);}';
const sol = new Vector3(num('sx', -0.55), num('sy', 0.62), num('sz', 0.56)).normalize(), cielM = new ShaderMaterial('ciel', scene, 'cielEssai', { attributes: ['position'], uniforms: ['worldViewProjection', 's'] }); cielM.setVector3('s', sol); cielM.backFaceCulling = false; cielM.disableDepthWrite = true;
const ciel = CreateSphere('ciel', { diameter: 600, segments: 24 }, scene); ciel.material = cielM; ciel.infiniteDistance = true;
const sonde = new ReflectionProbe('sonde', 128, scene, true, true, true); sonde.renderList!.push(ciel); sonde.refreshRate = 0;
const soleil = new DirectionalLight('soleil', sol.scale(-1), scene); soleil.position = sol.scale(20); soleil.intensity = 4.2; soleil.diffuse = new Color3(1, 0.93, 0.82);
const g = CreateGround('sol', { width: 60, height: 60 }, scene), gm = new PBRMaterial('sol', scene), gt = new Texture('/textures/paves_diff.jpg', scene); gt.uScale = gt.vScale = 22; gm.albedoTexture = gt; gm.metallic = 0; gm.roughness = 0.9; g.material = gm; g.receiveShadows = true;
const cam = new FreeCamera('oeil', new Vector3(0, 1.2, 4), scene); cam.minZ = 0.05; cam.maxZ = 900;
scene.imageProcessingConfiguration.toneMappingEnabled = true; scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; scene.imageProcessingConfiguration.contrast = 1.06; scene.imageProcessingConfiguration.exposure = num('expo', 1);
const pipe = new DefaultRenderingPipeline('p', true, scene, [cam]); pipe.samples = 4; pipe.fxaaEnabled = true; pipe.bloomEnabled = true; pipe.bloomThreshold = 0.95; pipe.bloomWeight = 0.15;
const om = new CascadedShadowGenerator(2048, soleil, false, cam, true); om.numCascades = 3; om.shadowMaxZ = 25; om.lambda = 0.9; om.depthClamp = true; om.stabilizeCascades = true; om.bias = 0.004; om.normalBias = 0.01; om.transparencyShadow = false; om.filter = CascadedShadowGenerator.FILTER_PCF; om.filteringQuality = p.get('om') === 'bas' ? CascadedShadowGenerator.QUALITY_LOW : CascadedShadowGenerator.QUALITY_MEDIUM;
const vise = (x: number, y: number, z: number, cx: number, cy: number, cz: number, f: number) => { cam.position.set(cx, cy, cz); cam.setTarget(new Vector3(x, y, z)); cam.fov = (f * Math.PI) / 180; };
const surcharge = (d: DonneesHumain): DonneesHumain => { if (!p.has('d')) return d; const s = JSON.parse(p.get('d')!) as Record<string, unknown>, r = d as unknown as Record<string, unknown>; for (const [k, v] of Object.entries(s)) r[k] = v && typeof v === 'object' && !Array.isArray(v) && k !== 'tenue' ? { ...(r[k] as object), ...v } : v; return validerHumain(d); };
void (async () => {
  sonde.cubeTexture.render(); await new HDRFiltering(engine, { hdrScale: 1 }).prefilter(sonde.cubeTexture); { const sh = new SphericalHarmonics(), m = 3000, li = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i]! - x) * t); for (let i = 0; i < m; i++) { const y = 1 - (2 * (i + 0.5)) / m, r = Math.sqrt(1 - y * y), f = i * 2.39996, d = new Vector3(Math.cos(f) * r, y, Math.sin(f) * r); let c = li([0.8, 0.86, 0.92], [0.2, 0.38, 0.68], Math.max(y, 0) ** 0.55); if (y < -0.03) c = [0.23, 0.21, 0.17]; const k = Math.max(0, Vector3.Dot(d, sol)) ** 12 * 0.5; sh.addLight(d, new Color3(c[0]! + k, c[1]! + k * 0.8, c[2]! + k * 0.55), (4 * Math.PI) / m); } sh.convertIncidentRadianceToIrradiance(); sh.convertIrradianceToLambertianRadiance(); sonde.cubeTexture.sphericalPolynomial = SphericalPolynomial.FromHarmonics(sh); }
  scene.environmentTexture = sonde.cubeTexture; scene.environmentIntensity = 1;
  const t0 = performance.now(), H = await creerHumains(scene, { qualite: (p.get('q') ?? 'haut') as QualiteHumain }), qui = p.get('qui') ?? 'lou', n = num('n', 1), l: Humain[] = [], vue = p.get('vue') ?? 'corps', gr = num('graine', 1);
  for (let i = 0; i < n; i++) {
    const d = surcharge(qui === 'lou' ? lou() : qui === 'base' ? humainParDefaut() : humainAleatoire(gr + i)), h = await H.creer(d, { detail: vue !== 'corps' || n < 3, premierePersonne: vue === 'px' }); const par = num('rang', 8), r = Math.floor(i / par), c = i % par, m = Math.min(par, n - r * par); h.placer((c - (m - 1) / 2) * 0.95, 0, -r * 1.6, num('cap', 0) * Math.PI / 180); h.surMaillages = () => { for (const x of h.ombres) om.addShadowCaster(x, false); }; if (p.get('om') !== 'non') h.surMaillages(h.maillages); l.push(h);
  }
  H.seuil = num('seuil', H.seuil); W.humains = l; W.usine = H; W.chargement = performance.now() - t0; const h0 = l[0]!, an = p.get('anim') ?? '';
  for (const h of l) { const e = h.etat; if (an === 'marche') e.vitesse = 1.3; if (an === 'course') e.vitesse = 3.1; if (an === 'sprint') e.vitesse = 4.6; if (an === 'accroupi') e.accroupi = true; if (an === 'assis') { e.assis = true; e.siege = 0.45; } if (an === 'porter') e.porte = true; if (['saluer', 'guider', 'danser', 'pousser', 'parler', 'reparer'].includes(an)) e.geste = an as 'saluer'; if (an === 'conduite') { e.assis = true; e.siege = num('siege', 0.35); e.volant = { centre: [0, num('vy', 0.80), num('vz', 0.50)], axe: [0, 0.5, -0.86], rayon: num('vr', 0.19), angle: num('volant', 0) }; } }
  if (an === 'conduite') { const t = h0.taille, v = CreateTorus('volant', { diameter: num('vr', 0.19) * 2 * t, thickness: 0.03, tessellation: 64 }, scene), m = new PBRMaterial('v', scene); m.albedoColor = new Color3(0.03, 0.03, 0.03); m.metallic = 0; m.roughness = 0.5; v.material = m; v.position.set(0, num('vy', 0.80) * t, num('vz', 0.50) * t); v.lookAt(v.position.add(new Vector3(0, 0.5, -0.86)), 0, Math.PI / 2); om.addShadowCaster(v); }
  if (p.has('expr')) h0.exprimer(JSON.parse(p.get('expr')!));
  let im = 0, T = 0; const fin = num('t', 1.5); const pas = 1 / 60; if (p.has('mesure')) { const s = new SceneInstrumentation(scene); s.captureFrameTime = s.captureRenderTime = true; W.mesures = s; W.scene = scene; } W.cpu = 0;
  const cadre = () => { const y = num('y', NaN), o = num('orbite', 0) * Math.PI / 180; if (vue === 'visage') { const Y = Number.isNaN(y) ? h0.yeux().y - 0.02 : y, d = num('dist', 0.95); vise(0, Y, 0.03, Math.sin(o) * d, Y + 0.02, Math.cos(o) * d, 24); } else if (vue === 'px') { const q = h0.yeux(); cam.position.copyFrom(q); cam.rotation.set(num('site', 35) * Math.PI / 180, 0, 0); cam.fov = 1.15; h0.etat.tangage = 0; } else { const L = num('dist', n > 1 ? 7.4 : 4.4), Y = Number.isNaN(y) ? 0.98 : y; vise(num('x', 0), Y, 0, Math.sin(o) * L, Y + num('haut', 0.35), Math.cos(o) * L, num('fov', n > 1 ? 34 : 27)); } };
  if (p.has('scenes')) { // planches d'animation : la page de contrôle demande image par image
    let sc: Scene1 | null = null, h = h0, tt = 0, deco: Mesh[] = [], px: Humain | null = null, tenu: Mesh | null = null; const mat = (r: number, v: number, b: number) => { const m = new PBRMaterial('d', scene); m.albedoColor = new Color3(r, v, b); m.metallic = 0; m.roughness = 0.7; return m; }, gris = mat(0.3, 0.3, 0.3), bois = mat(0.45, 0.28, 0.14), vert = mat(0.1, 0.25, 0.2), blanc = mat(0.8, 0.78, 0.7);
    const boite = (w: number, ha: number, d: number, x: number, y: number, z: number, m: PBRMaterial) => { const b = CreateBox('d', { width: w, height: ha, depth: d }, scene); b.position.set(x, y, z); b.material = m; b.receiveShadows = true; om.addShadowCaster(b); deco.push(b); return b; };
    W.scenes = Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, { d: v.d, boucle: true }]));
    W.poser = async (nom: string) => {
      for (const d of deco) { om.removeShadowCaster(d); d.dispose(); } deco = []; sc = SCENES[nom]!; tt = 0; tenu = null; h.dispose(); px?.dispose(); px = null; l.length = 0; h = await H.creer(surcharge(qui === 'lou' ? lou() : humainAleatoire(gr)), { premierePersonne: sc.px !== undefined }); h.surMaillages = () => { for (const x of h.ombres) om.addShadowCaster(x, false); }; h.surMaillages(h.maillages); h.placer(0, 0, 0, 0); sc.depart?.(h); W.humain = h; l.push(h);
      const de = sc.decor; if (de === 'escalier') for (let i = 0; i < 4; i++) { const z0 = 0.6 + i * 0.32, H2 = escalier(0, z0 + 0.01); boite(1.4, H2, i === 3 ? 1.6 : 0.32, 0, H2 / 2, z0 + (i === 3 ? 0.8 : 0.16), gris); } if (de === 'pente') { const b = boite(1.4, 0.02, 3.13, 0, pente(0, 1.8) - 0.01, 1.8, gris); b.rotation.x = -Math.atan(0.3); }
      if (de === 'siege') { boite(0.45, 0.05, 0.45, 0, 0.42, -0.05, bois); boite(0.45, 0.5, 0.04, 0, 0.72, -0.27, bois); boite(0.05, 0.4, 0.4, 0, 0.2, -0.05, bois); } if (de === 'lit') boite(0.8, 0.44, 2, 0, 0.22, 0.05, blanc); if (de === 'porte') { const b = boite(0.9, 2.05, 0.05, 0, 1.02, 0.6, vert); b.setPivotPoint(new Vector3(-0.45, 0, 0)); boite(0.12, 0.03, 0.05, 0.3, 1.02, 0.55, gris).parent = null; }
      if (de === 'voiture') { boite(1.1, 0.06, 1.7, 0.1, 0.22, 0.25, vert); boite(0.46, 0.12, 0.46, 0, 0.5, -0.05, bois); boite(0.46, 0.5, 0.1, 0, 0.82, -0.33, bois); boite(1.1, 0.5, 0.1, 0.1, 0.72, 1.1, vert); } if (de === 'capot') { boite(1.4, 0.7, 0.9, 0, 0.45, 0.85, vert); boite(0.5, 0.12, 0.4, 0.05, 0.84, 0.72, gris); } if (de === 'pont') boite(1.5, 0.12, 2.2, 0, 1.98, 0.5, gris); if (de === 'oiseau') { boite(0.16, 0.22, 0.24, 0.12, 0.16, 0.5, blanc); }
      if (de && ['eau', 'eau_fond', 'berge', 'gue'].includes(de)) { const y = de === 'eau_fond' ? 3 : de === 'gue' ? 0.95 : 1.42, w = CreateGround('d', { width: 14, height: 14 }, scene), m = mat(0.05, 0.17, 0.2); m.roughness = 0.08; m.alpha = 0.4; m.backFaceCulling = false; w.material = m; w.position.y = y; deco.push(w); if (de === 'berge') boite(3, 0.95, 3, 0, 0.475, 1.95, bois); }
      if (de === 'volant' || de === 'voiture') { const v = CreateTorus('d', { diameter: 0.38, thickness: 0.032, tessellation: 48 }, scene); v.material = mat(0.03, 0.03, 0.03); const y0 = de === 'voiture' ? 0.25 : 0; v.position.set(0, 0.8 + y0, 0.5); v.lookAt(v.position.add(new Vector3(0, 0.5, -0.86)), 0, Math.PI / 2); om.addShadowCaster(v); deco.push(v); const r = boite(0.36, 0.02, 0.04, 0, 0, 0, gris); r.parent = v; tenu = null; W.rayon = v; }
      if (de === 'caisse') { tenu = boite(0.42, 0.3, 0.3, 0, 0.15, 0.45, bois); } if (de === 'tasse') { tenu = CreateCylinder('d', { diameter: 0.075, height: 0.16 }, scene); tenu.material = blanc; tenu.position.set(0.12, 0.08, 0.45); om.addShadowCaster(tenu); deco.push(tenu); }
      for (let i = 0; i < 40 && (sc.suivre || nom === 'capot' || nom === 'pont' || nom === 'caresser'); i++) { sc.pas(h, i / 60, 1 / 60); H.animer(1 / 60, cam); } for (let i = 0; i < 20 && !h.etat.saut && !sc.suivre; i++) H.animer(1 / 60, cam);
    };
    W.avancer = (d: number) => {
      const s = sc!; for (let r = d; r > 1e-5; ) { const q = Math.min(r, 1 / 60); s.pas(h, tt, q); H.animer(q, cam); tt += q; r -= q; }
      const R = h.racine.position, pn = p.get('n0') ?? ''; void pn; const x = s.suivre ? R.x : 0, z = (s.suivre ? R.z : 0) + (s.cz ?? 0); if (s.px !== undefined) { cam.position.copyFrom(h.yeux()); cam.rotation.set((s.px * Math.PI) / 180, h.racine.rotation.y, 0); cam.fov = 1.15; } else { const [o, dd, yy, f] = s.vue ?? [20, 4.2, 0.95, 27], a = (o * Math.PI) / 180; vise(x, yy, z, x + Math.sin(a) * dd, yy + 0.35, z + Math.cos(a) * dd, f); }
      if (tenu) { const e = h.etat.porte, g = h.anim.enGeste, pr = s.decor === 'caisse' ? null : h.prise('d'); if (pr && (e === 'petit' || g === 'boire' || (g === 'prendre' && tt > 0.2 + 0.62) || (g === 'poser' && tt < 0.2 + 0.62))) { tenu.parent = pr; tenu.position.set(0, 0, 0); tenu.rotation.set(0, 0, 0); } else if (pr && g === 'poser' && tenu.parent) { const v = tenu.getAbsolutePosition().clone(); tenu.parent = null; tenu.position.set(v.x, 0.08, v.z); tenu.rotation.set(0, 0, 0); } if (s.decor === 'caisse' && (e || (g === 'prendre_gros' && tt > 0.2 + 0.8))) { const a = h.prise('g').getAbsolutePosition(), b = h.prise('d').getAbsolutePosition(); h.prise('g').computeWorldMatrix(true); h.prise('d').computeWorldMatrix(true); tenu.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.05, (a.z + b.z) / 2 + 0.06); } }
      const ry = W.rayon as Mesh | undefined; if (ry && !ry.isDisposed() && h.etat.volant) { ry.lookAt(ry.position.add(new Vector3(0, 0.5, -0.86)), 0, Math.PI / 2); ry.rotate(new Vector3(0, 1, 0), -h.etat.volant.angle); }
      scene.render(); scene.render(); return { t: tt, pret: h.pret() };
    };
    // vestiaire : suite de changements en direct ; compte les images où une partie visible ne serait pas prête
    W.vestiaire = async () => {
      h.etat.socle = true; const r: unknown[] = [], suite: [string, Changement<DonneesHumain>][] = [['couleur du haut', { tenue: { haut: { c: '#3f5a5c' } } }], ['chapeau retiré', { tenue: { chapeau: null } }], ['coiffure', { cheveux: { id: 'long_ondule' } }], ['couleur des cheveux', { cheveux: { c: '#7a2f16' } }], ['nez', { r: { nezLong: 0.6 } }], ['corpulence', { poids: 0.8 }], ['teint', { peau: { teint: 0.75 } }], ['parka', { tenue: { veste: { id: 'parka' } } }], ['ensemble', { tenue: { combinaison: null, bas: { id: 'jean' }, haut: { id: 'pull_gris' }, chaussureG: { id: 'bottines' } } }], ['tatouage', { marques: [{ id: 'cou_hirondelle_G' }] }]];
      for (const [nom, q] of suite) { let fini = false, im = 0, trous = 0; const qui = new Set<string>(); const t = performance.now(); void h.changer(q).then(() => { fini = true; }); let apres = 0; while (apres < 8) { H.animer(1 / 60, cam); let vus = 0; for (const m of h.maillages) if (m.isEnabled()) { vus++; if (!m.isReady(true)) { trous++; qui.add(m.name); } } if (!vus) trous++; scene.render(); im++; if (fini) apres++; await new Promise((k) => requestAnimationFrame(k)); } r.push({ nom, calcul: +h.cout.toFixed(1), total: Math.round(performance.now() - t), images: im, trous, qui: [...qui] }); }
      const t0 = performance.now(); let n0 = 0; for (let i = 0; i < 60; i++) { void h.changer({ r: { nezLarge: Math.sin(i / 8) } }); H.animer(1 / 60, cam); scene.render(); n0++; await new Promise((k) => requestAnimationFrame(k)); } r.push({ nom: 'curseur glissé, images/s', v: Math.round((n0 * 1000) / (performance.now() - t0)) }); return r;
    };
    W.pret = true; return;
  }
  if (an === 'chute' || an === 'crepe') setTimeout(() => undefined, 0);
  engine.runRenderLoop(() => {
    const libre = p.has('mesure'), dt = libre ? Math.min(0.1, engine.getDeltaTime() / 1000) : T < fin ? pas : 0; if (dt) { const a = performance.now(); if ((an === 'chute' || an === 'crepe') && T <= 0.3 && T + dt > 0.3) h0.chuter([0.4, 1.5, -3], an === 'crepe'); if (an === 'chute' && T <= num('releve', 99) && T + dt > num('releve', 99)) h0.relever(); H.animer(dt, cam); W.cpu = performance.now() - a; T += dt; }
    cadre(); scene.render(); if ((T >= fin || libre) && l.every((h) => h.pret()) && ++im === 6) W.pret = true;
  });
})().catch((e) => { console.error(e); W.erreur = String(e?.stack ?? e); });
