/**
 * Page d'essai : ?vue=essence&nom=epicea | talus | lisiere | foret ; &sans=1 enlève la végétation ; &ombres=0 ; &niveau=proche|moyen|loin force un niveau.
 * window.mesurer(ms) rend les temps par image ; window.pret passe à vrai quand tout est affiché.
 */
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { EngineInstrumentation } from '@babylonjs/core/Instrumentation/engineInstrumentation';
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery';
import '@babylonjs/core/Engines/Extensions/engine.query';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Culling/ray';
import '../../../../apps/client/src/render/world/ombres.ts'; // contournement ANGLE du jeu
import { chargerGlb, type Modele, vent } from './feuillage.ts';

const Q = new URLSearchParams(location.search), vue = Q.get('vue') ?? 'talus', sans = Q.get('sans') === '1', force = Q.get('niveau');
const engine = new Engine(document.getElementById('c') as HTMLCanvasElement, false, { preserveDrawingBuffer: true, powerPreference: 'high-performance' });
const scene = new Scene(engine); scene.clearColor = new Color4(0.6, 0.7, 0.8, 1); scene.skipPointerMovePicking = true;
const cam = new FreeCamera('c', new Vector3(0, 2, 0), scene); cam.minZ = 0.15; cam.maxZ = 4000; cam.fov = 0.85;

// lumière basse de fin de journée
const S = new Vector3(Number(Q.get('sx') ?? 0.62), Number(Q.get('sy') ?? 0.42), Number(Q.get('sz') ?? -0.55)).normalize();
const sol = new DirectionalLight('soleil', S.scale(-1), scene); sol.position = S.scale(200); sol.diffuse = new Color3(1, 0.83, 0.62); sol.intensity = 6.0;
const ciel = new HemisphericLight('ciel', new Vector3(0.1, 1, 0.1), scene); ciel.diffuse = new Color3(0.62, 0.74, 0.95); ciel.groundColor = new Color3(0.30, 0.27, 0.20); ciel.intensity = 1.25; ciel.specular = Color3.Black();
vent.soleil = S.asArray(); vent.teinte = [1, 0.80, 0.55];
scene.imageProcessingConfiguration.toneMappingEnabled = true; scene.imageProcessingConfiguration.toneMappingType = 1; scene.imageProcessingConfiguration.exposure = 1.25; scene.imageProcessingConfiguration.contrast = 1.12;
// même chaîne d’image que le jeu en qualité haute : 4 échantillons puis FXAA
const pipe = new DefaultRenderingPipeline('image', true, scene, [cam]); pipe.samples = Q.get('aa') === '0' ? 1 : 4; pipe.fxaaEnabled = true;
scene.fogMode = Scene.FOGMODE_EXP2; scene.fogDensity = 0.0008; scene.fogColor = new Color3(0.66, 0.70, 0.76);
const dome = CreateSphere('dome', { diameter: 3000, sideOrientation: Mesh.BACKSIDE, segments: 16 }, scene); dome.infiniteDistance = true;
const md = new ShaderMaterial('dome', scene, { vertexSource: 'attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 d; void main(){ d=normalize(position); gl_Position=worldViewProjection*vec4(position,1.); }',
  fragmentSource: `precision highp float; varying vec3 d; uniform vec3 s;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.80,.76,.70),vec3(.30,.47,.70),pow(y,.45)); float k=max(dot(v,s),0.); c+=vec3(1.,.62,.3)*(pow(k,6.)*.30+pow(k,200.)*1.5);
      vec2 p=v.xz/(y+.12)*1.3; float q=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08; c=mix(c,vec3(.95,.90,.86),smoothstep(.48,.78,q)*.75*smoothstep(.02,.2,y)); gl_FragColor=vec4(pow(c,vec3(2.2))*2.1,1.); }` }, { attributes: ['position'], uniforms: ['worldViewProjection', 's'] });
md.setVector3('s', S); md.backFaceCulling = false; dome.material = md; dome.applyFog = false;

const tex = (n: string, r = 1) => { const t = new Texture(`/textures/${n}.jpg`, scene); t.uScale = t.vScale = r; t.anisotropicFilteringLevel = 8; return t; };
const matiere = (n: string, r = 1, t = Color3.White(), rug = 0.95) => { const m = new PBRMaterial(n, scene); m.albedoTexture = tex(n + '_diff', r); m.bumpTexture = tex(n + '_nor', r); m.metallic = 0; m.roughness = rug; m.albedoColor = t; m.specularIntensity = 0.4; return m; };
const bruit = (x: number, z: number) => { const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), k = Math.floor(z), f = x - i, g = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, k) * (1 - u) + h(i + 1, k) * u) * (1 - v) + (h(i, k + 1) * (1 - u) + h(i + 1, k + 1) * u) * v; };
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (g: number) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// relief : route qui tourne, talus et falaise à gauche, pré en pente douce à droite
const axe = (z: number) => vue === 'essence' ? 1e4 : -22 * Math.sin(z * 0.013) ** 2 * Math.sign(z);
const decote = (x: number, z: number) => x - axe(z);
const falaise = (z: number) => vue === 'talus' ? lisse(4, 14, z) * (1 - lisse(62, 78, z)) : 0;
const relief = (x: number, z: number) => {
  if (vue === 'essence') return 0.12 * bruit(x * 0.3, z * 0.3);
  const d = decote(x, z), g = Math.max(0, -d - 4.6), r = Math.max(0, d - 4.6), b = bruit(x * 0.05, z * 0.05) * 3 + bruit(x * 0.21, z * 0.21) * 0.9;
  return g > 0 ? (0.62 * g - 0.18 * Math.max(0, g - 16) + b * lisse(0, 14, g)) * 0.92 + 0.10 * bruit(x, z) * lisse(0, 1.5, g) : r > 0 ? -0.10 * r - 0.0007 * r * r + b * lisse(0, 20, r) * 0.8 + 0.08 * bruit(x, z) * lisse(0, 1.5, r) : 0;
};
function grille(nom: string, f: (u: number, v: number) => [number, number, number], nu: number, nv: number, uv: (p: [number, number, number], u: number, v: number) => [number, number], mat: PBRMaterial, coul?: (p: [number, number, number]) => [number, number, number]) {
  const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], N: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(...p); U.push(...uv(p, i / nu, j / nv)); if (coul) C.push(...coul(p), 1); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } }
  VertexData.ComputeNormals(P, I, N); const v = new VertexData(); v.positions = P; v.indices = I; v.normals = N; v.uvs = U; if (coul) v.colors = C; const m = new Mesh(nom, scene); v.applyToMesh(m); m.material = mat; mat.backFaceCulling = false; m.receiveShadows = true; return m;
}
const serre = (u: number) => Math.sign(u - 0.5) * (Math.abs(u - 0.5) * 2) ** 2.4; // sommets resserrés près de la route
const sol0 = grille('sol', (u, v) => { const z = -120 + v * 620, x = (vue === 'essence' ? 0 : axe(z)) + serre(u) * 320; return [x, relief(x, z), z]; }, 150, 300, (p) => [p[0] / 2.6, p[2] / 2.6], matiere('herbe', 1, new Color3(0.27, 0.50, 0.30)), (p) => {
  const b = bruit(p[0] * 0.09, p[2] * 0.09), foret = vue === 'essence' ? 0 : lisse(12, 19, -decote(p[0], p[2])) * 0.75 + lisse(34, 50, decote(p[0], p[2])) * 0.6; const k = 0.62 + 0.5 * b; return [k * (1 - 0.45 * foret) * (1.05 + 0.25 * b), k * (1 - 0.55 * foret), k * (0.85 - 0.45 * foret)]; });
const decor: Mesh[] = [sol0];
if (vue !== 'essence') {
  const ruban = (nom: string, a: number, b: number, y: number, mat: PBRMaterial, r: number) => decor.push(grille(nom, (u, v) => { const z = -120 + v * 620, x = axe(z) + a + (b - a) * u; return [x, y - (nom === 'accotement' ? 0.05 * Math.abs(u - 0.5) : 0), z]; }, 6, 300, (p) => [(p[0] - axe(p[2])) / r, p[2] / r], mat));
  ruban('accotement', -4.9, 4.9, 0.03, matiere('gravier', 1, new Color3(0.7, 0.78, 0.85)), 2.2); ruban('route', -3.4, 3.4, 0.06, matiere('enrobe', 1, new Color3(0.62, 0.62, 0.64), 0.8), 3);
  const blanc = new PBRMaterial('blanc', scene); blanc.albedoColor = new Color3(0.72, 0.71, 0.66); blanc.metallic = 0; blanc.roughness = 0.8; ruban('rive g', -3.1, -2.98, 0.068, blanc, 1); ruban('rive d', 2.98, 3.1, 0.068, blanc, 1);
  if (vue === 'talus') decor.push(grille('falaise', (u, v) => { const z = 2 + v * 78, f = falaise(z), h = u * 13 * f, x0 = axe(z) - 5.6 - h * 0.16, k = (bruit(z * 0.35, h * 0.45) - 0.5) * 2.4 + (bruit(z * 0.9, h * 1.3 + 9) - 0.5) * 1.1 + (bruit(z * 2.6, h * 2.2) - 0.5) * 0.35; return [x0 - 1 + k * f - (1 - f) * 3 - lisse(0.92, 1, u) * 6, h - 0.4 + (relief(x0 - 8, z) - h) * lisse(0.92, 1, u), z]; }, 60, 260, (p) => [(p[2] + p[0]) / 5, p[1] / 5], matiere('roche', 1, new Color3(1.7, 2.1, 2.7))));
}

// semis
type Pose = [string, number, number, number, number, number]; // modèle, x, y, z, échelle, cap
const poses: Pose[] = [];
let manifeste: any, H = new Map<string, any>();
const semer = () => {
  const r = rnd(12), choix = (l: string[]) => l[Math.floor(r() * l.length)]!;
  if (vue === 'essence') {
    const nom = Q.get('nom') ?? 'epicea', l = manifeste.modeles.filter((m: any) => (nom === 'basses' ? m.genre === 'bas' : nom === 'buissons' ? m.genre === 'buisson' : m.essence === nom)); let x = 0;
    const cr = nom === 'basses' ? 0.25 : nom === 'buissons' ? 0.4 : 1.2; l.forEach((m: any) => { x += m.rayon + cr / 2; poses.push([m.nom, x, m.accroche ? 1.6 : relief(x, 0), m.accroche ? 0.5 : 0, 1, Q.has('cap') ? Number(Q.get('cap')) : 0]); x += m.rayon + cr / 2; });
    for (const p of poses) p[1] -= x / 2; const h = Math.max(...l.map((m: any) => m.hauteur)), d = Math.max(x * 0.60, h * 1.35) * Number(Q.get('zoom') ?? 1);
    cam.position.set(0, Math.min(h * 0.5, 3.5) * (h < 3 ? 0.9 : 0.6) + 0.35, -d); cam.setTarget(new Vector3(0, h * (h < 3 ? 0.42 : 0.52), 0)); if (Q.has('pres')) { const i = Number(Q.get('pres')), D = l[i].rayon + Number(Q.get('recul') ?? 5), Y = Number(Q.get('oeil') ?? 1.7); cam.position.set(poses[i]![1], Y, -D); cam.setTarget(new Vector3(poses[i]![1], Y + Number(Q.get('haut') ?? 1.5), 0)); } if (nom !== 'basses') for (let i = 0; i < (h < 3 ? 0 : 9000); i++) { const X = (r() - 0.5) * 60, Z = r() * 45 - d; if (Math.abs(Z) < 0.6 && h < 3) continue; poses.push([choix(['herbe_verte_a', 'herbe_verte_b', 'herbe_seche_b', 'herbe_verte_b']), X, relief(X, Z), Z, 0.5 + r() * 0.5, r() * 6.28]); }
    return;
  }
   // herbes et fleurs près de la route
  const A = Number(Q.get('herbe') ?? 60); let vus = 0;
  for (let i = 0; i < 60000 && vus < 30000; i++) { const z = -8 + r() * (A + 10), s = r() < 0.6 ? -1 : 1, d = 3.9 + r() ** 1.6 * 24, x = axe(z) + s * d; const dn = bruit(x * 0.35 + 7, z * 0.35), pr = lisse(0.28, 0.55, dn) * (1 - lisse(14, 24, d) * 0.7) * (d < 5 ? 0.45 : 1); if (r() > pr) continue; if (s < 0 && falaise(z) > 0.3 && d > 5.7) continue; vus++;
    const t = bruit(x * 0.13, z * 0.13 + 40), k = r(); const nom = d < 5.2 ? choix(['herbe_verte_b', 'herbe_seche_b', 'herbe_verte_b']) : t > 0.60 ? (k < 0.09 ? 'fleurs_violettes_a' : k < 0.5 ? 'herbe_haute_b' : choix(['herbe_verte_a', 'herbe_seche_a'])) : t > 0.42 ? (k < 0.10 ? 'fleurs_claires_a' : choix(['herbe_verte_a', 'herbe_verte_b', 'herbe_seche_b'])) : k < 0.25 ? choix(['herbe_haute_a', 'herbe_haute_b', 'ortie_a']) : choix(['herbe_verte_a', 'herbe_seche_a', 'herbe_verte_b']);
    poses.push([nom, x, relief(x, z) - 0.02, z, 0.7 + r() * 0.6, r() * 6.28]); }
  for (let i = 0; i < 700; i++) { const z = -5 + r() * 110, s = r() < 0.65 ? -1 : 1, d = 6.4 + r() * 13, x = axe(z) + s * d; if (s < 0 && falaise(z) > 0.2) continue; if (bruit(x * 0.16 + 3, z * 0.16) < 0.56) continue; poses.push([choix(['buisson_noisetier_a', 'buisson_cornouiller_a', 'buisson_saule_a', 'buisson_buis_a', 'fougere_a', 'fougere_b']), x, relief(x, z) - 0.05, z, 0.7 + r() * 0.6, r() * 6.28]); }
  if (vue === 'talus') for (let i = 0; i < 380; i++) { const z = 8 + r() * 64, h = 0.6 + r() * 11.5, x0 = axe(z) - 5.6 - h * 0.16, k = (bruit(z * 0.35, h * 0.45) - 0.5) * 2.4 + (bruit(z * 0.9, h * 1.3 + 9) - 0.5) * 1.1 + (bruit(z * 2.6, h * 2.2) - 0.5) * 0.35; if (bruit(z * 0.22, h * 0.3 + 5) < 0.45) continue; const x = x0 - 1 + k, q = r(); // plantes accrochées à la paroi : face vers la route
    if (q < 0.30) poses.push([choix(['lierre_a', 'lierre_b', 'falaise_a']), x + 0.05, h + 0.6, z, 0.6 + r() * 0.5, -Math.PI / 2 + (r() - 0.5) * 0.7]); else poses.push([choix(['buisson_buis_a', 'buisson_cornouiller_a', 'herbe_haute_b', 'herbe_seche_a', 'herbe_seche_b', 'fougere_b', 'buisson_saule_a']), x - 0.1, h - 0.15, z, 0.35 + r() * 0.5, r() * 6.28]); }
  // arbres : lisière puis forêt mêlée, plus de conifères en montant
  const T = Number(Q.get('arbres') ?? 6000), pl: [number, number, number][] = [], cases = new Map<string, number[]>(); let n = 0;
  for (let i = 0; i < T * 12 && n < T; i++) { const z = -40 + r() ** 1.1 * 520, s = r() < 0.6 ? -1 : 1, d = (s < 0 ? 10.5 : 15) + r() * 290, x = axe(z) + s * d; if (s < 0 && falaise(z) > 0.05 && d < 14.5) continue; if (s > 0 && bruit(x * 0.03 + 9, z * 0.03) < 0.5) continue;
    const e = 2.7 + 1.5 * r(), cx = Math.floor(x / 5), cz = Math.floor(z / 5); let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1; b++) { const l = cases.get(`${cx + a},${cz + b}`); if (l && l.some((q) => Math.hypot(pl[q]![0] - x, pl[q]![1] - z) < e)) { ok = false; break; } } if (!ok) continue;
    const k = `${cx},${cz}`; (cases.get(k) ?? cases.set(k, []).get(k)!).push(pl.length); pl.push([x, z, e]); n++;
    const c = 0.1 + lisse(14, 90, d) * 0.55 + bruit(x * 0.03, z * 0.03) * 0.75, bord = d < 19 && r() < 0.5, v = choix(['a', 'b', 'c']);
    const nom = c > 0.62 ? (r() < 0.8 ? 'epicea' : 'pin') : r() < 0.12 ? 'pin' : bruit(x * 0.05 + 30, z * 0.05) > 0.5 ? 'hetre' : 'chene'; poses.push([`${nom}_${bord ? 'jeune' : v}`, x, relief(x, z) - 0.1, z, (0.72 + r() * 0.42) * (d < 19 ? 0.8 : 1), r() * 6.28]); }
  const z0 = Number(Q.get('z') ?? -4); cam.position.set(axe(z0) + Number(Q.get('x') ?? 1.4), 1.75, z0); cam.setTarget(new Vector3(axe(z0 + 24) + Number(Q.get('cx') ?? -2), Number(Q.get('cy') ?? 3.2), z0 + 24));
};

const ombres = Q.get('ombres') === '0' ? null : new CascadedShadowGenerator(2048, sol);
if (ombres) { ombres.numCascades = 3; ombres.lambda = 0.8; ombres.shadowMaxZ = 95; ombres.stabilizeCascades = true; ombres.bias = 0.006; ombres.normalBias = 0.02; ombres.filteringQuality = 1; ombres.usePercentageCloserFiltering = true; ombres.transparencyShadow = false; ombres.enableSoftTransparentShadow = false; ombres.darkness = 0.0; }
const stats = { instances: {} as Record<string, number>, triangles: 0, dessins: 0, ombres: 0 };
let modeles = new Map<string, Modele>(); const projetees = new Map<Mesh, Mesh>();
/** Range chaque instance dans son niveau selon la distance ; à refaire quand la caméra avance de quelques mètres. */
function ranger() {
  const L = new Map<string, number[]>(), O = new Map<string, number[]>(); stats.ombres = 0; stats.instances = {}; stats.triangles = 0; stats.dessins = 0; const q = Number(Q.get('dist') ?? 1), av = cam.getDirection(Vector3.Forward());
  for (const [nom, x, y, z, s, cap] of poses) { const m = H.get(nom); if (!m) continue; const dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz) / q, D = m.distances; const c = Math.cos(cap) * s, n = Math.sin(cap) * s, M = [c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, x, y, z, 1];
    if (d < (m.genre === 'arbre' ? 75 : m.genre === 'jeune' ? 40 : 22)) { const o = O.get(nom); if (o) o.push(...M); else O.set(nom, [...M]); } if (d > 40 && dx * av.x + dz * av.z < -20) continue;
    const niv = force ?? (d < D.proche[1] ? 'proche' : d < D.moyen[1] ? 'moyen' : D.loin && d < D.loin[1] ? 'loin' : null); if (!niv || !m.noeuds[niv]) continue; const k = m.noeuds[niv]; let l = L.get(k); if (!l) L.set(k, l = []); l.push(...M); stats.instances[niv] = (stats.instances[niv] ?? 0) + 1; }
  for (const [k, m] of modeles) { const l = L.get(k); for (const me of m.meshes) { me.setEnabled(!!l); if (!l) continue; me.thinInstanceSetBuffer('matrix', new Float32Array(l), 16, true); me.receiveShadows = true; stats.dessins++; } if (l) stats.triangles += (m.tri * l.length) / 16; }
  // ombres : jamais le modèle proche, mais son niveau moyen, dans un maillage que seule la carte d’ombre dessine
  if (ombres) for (const [nom, h] of H) { const l = O.get(nom), src = modeles.get(h.noeuds.moyen); if (!src || h.genre === 'bas') continue; for (const me of src.meshes) { let o = projetees.get(me); if (!o) { projetees.set(me, o = me.clone('ombre ' + me.name)); o.layerMask = 0x10000000; ombres.addShadowCaster(o); } o.setEnabled(!!l); if (l) { o.thinInstanceSetBuffer('matrix', new Float32Array(l), 16, true); stats.ombres += l.length / 16; } } }
}
const W = window as any;
(async () => {
  manifeste = await (await fetch('/models/vegetation/manifeste.json')).json(); H = new Map(manifeste.modeles.map((m: any) => [m.nom, m])); semer();
  if (!sans) { for (const f of ['coniferes', 'feuillus', 'sol', 'lointains']) for (const [k, v] of await chargerGlb(`/models/vegetation/${f}.glb`, scene)) modeles.set(k, v); ranger(); }
  if (ombres) for (const m of decor) if (m.name === 'falaise') ombres.addShadowCaster(m);
  await scene.whenReadyAsync(); const inst = new EngineInstrumentation(engine); inst.captureGPUFrameTime = Q.get('gpu') === '1';
  let i = 0; const fig = Q.get('fige') === '1'; engine.runRenderLoop(() => { if (!fig) vent.t += engine.getDeltaTime() / 1000; scene.render(); if (++i === 20) W.pret = true; });
  W.stats = () => ({ ...stats, poses: poses.length, textures: engine.getLoadedTexturesCache().length }); W.camera = cam; W.ranger = ranger;
  W.mesurer = (ms: number) => new Promise((ok) => { const t: number[] = [], g: number[] = []; let a = performance.now(), d = a; const f = () => { const b = performance.now(); t.push(b - a); a = b; g.push(inst.gpuFrameTimeCounter.lastSecAverage / 1e6); if (b - d < ms) requestAnimationFrame(f); else { t.sort((x, y) => x - y); ok({ images: t.length, moyenne: t.reduce((x, y) => x + y, 0) / t.length, mediane: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)], gpu: g[g.length - 1], largeur: engine.getRenderWidth(), hauteur: engine.getRenderHeight() }); } }; requestAnimationFrame(f); });
})().catch((e) => { document.getElementById('i')!.textContent = String(e); console.error(e); });
