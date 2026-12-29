/** Rendu du monde : ciel, relief, routes, bâti, lac, forêts, pluie et bac. Les données viennent toutes de @roader/world. */
import { lampe, passe, salle } from './lampes.ts';
import { garderMatieres, garderOmbres } from '../economies.ts';
import './ombres.ts';
import { ground, nearestRoad, PONTS, ROOFS, type Roof, halle, surMur } from '@roader/world';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { PROCHE } from '../entities/volume.ts';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { CreateWorldView, Env, Quality, WorldView } from '../api.ts';
import { Air, WORLD_LAYER, worldMaterial } from './air.ts';
import { buildStructures } from './bati.ts';
import { Foudre } from './foudre.ts';
import { BacsVue, furnish, loadPieces } from './decor.ts';
import { LAMPS_MAX, SHELTERS_MAX } from './glsl.ts';
import { Relais } from './relais.ts';
import { Lake } from './lac.ts';
import { Rain } from './pluie.ts';
import { Remous } from './remous.ts';
import { Poussieres } from './poussieres.ts';
import { Traces } from './traces.ts';
import { Assises } from './assises.ts';
import { calerOmbres } from './calage.ts';
import { PontVue } from './pont.ts';
import { Pool } from './pool.ts';
import { Post } from './post.ts';
import { buildRoads, type Glow } from './routes.ts';
import { depuisRepere, suivreRepere } from './repere.ts';
import { Sky } from './sky.ts';
import { Terrain } from './terrain.ts';
import { loadLayers, noiseTexture } from './textures.ts';
import { Vegetation } from './vegetation.ts';

const CSM: Record<Quality, { map: number; n: number; far: number }> = { haut: { map: 2048, n: 4, far: 200 }, moyen: { map: 2048, n: 3, far: 130 }, bas: { map: 1024, n: 1, far: 30 } };
const lum = (c: number[]) => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;

/** Ce qui change d'un monde à l'autre : Rives ici, le continent dans render/continent. Le reste (ciel, ombres, exposition, lampes, pluie) est commun. */
export interface Pays { /** altitude du sol */ sol(x: number, z: number): number; /** l'œil est sous terre */ sousTerre(x: number, y: number, z: number): boolean; /** préaux proches : ni pluie ni feuillage dessous */ toits: () => Roof[]; /** le lac reflète la scène quand on en est là */ miroir(x: number, z: number): boolean; suivre?(x: number, y: number, z: number): void; pret?(): boolean; /** morceaux de la zone de départ faits et attendus ; remplace l'attente de toute la file */ avancement?(): { fait: number; total: number; quoi: string }; liberer?(): void }
export interface Parties { terrain: Pick<Terrain, 'update' | 'has' | 'setQuality' | 'dispose' | 'tiles' | 'onLeaf'>; lake: Pick<Lake, 'update' | 'setQuality' | 'dispose' | 'loaded'>; ferry: Pick<BacsVue, 'update' | 'set' | 'glow' | 'dispose' | 'meshes'>; ponts: Pick<PontVue, 'set' | 'dispose' | 'suivre'> }
const RIVES: Pays = { sol: (x, z) => ground(x, z).y, sousTerre: (x, y, z) => { const r = nearestRoad(x, z, 8); return !!r?.sample.tunnel && y < r.sample.y + 6 && y > r.sample.y - 1; }, toits: () => ROOFS, miroir: (x) => x > -900 && x < 900 };

export class World implements WorldView {
  shadows: CascadedShadowGenerator; private sun: DirectionalLight; private lights: PointLight[]; glows: Glow[] = []; private exposure = 0; /** baladeuse d'atelier : l'œil s'accommode à ce qu'on répare */ lampe = 1; private under = 0; private first = true; private tick = 0; private last: Env | null = null;
  private eclairs!: Foudre; /** dernier éclair vu, pour le tonnerre */ get foudre() { return this.eclairs.dernier; }
  private fixed: AbstractMesh[] = []; private casters = new Set<AbstractMesh>(); private reflect: AbstractMesh[] = []; private wantFerry = new Map<string, [{ x: number; z: number }, boolean]>();
  constructor(private scene: Scene, private q: Quality, private air: Air, private sky: Sky, private pool: Pool, private terrain: Parties['terrain'], private veg: Vegetation, private lake: Parties['lake'], private rain: Rain, private post: Post, private ferry: Parties['ferry'], private ponts: Parties['ponts'], private dome: Mesh, private pays: Pays = RIVES) {
    this.sun = new DirectionalLight('soleil', new Vector3(0, -1, 0), scene); this.sun.intensity = 1; this.sun.renderPriority = 100; this.sun.autoUpdateExtends = false; this.sun.shadowMinZ = 0;
    const c = CSM[q]; (CascadedShadowGenerator as { MIN_CASCADES_COUNT: number }).MIN_CASCADES_COUNT = 1; // « Légère » n'a qu'une zone, Babylon en impose deux
    const g = this.shadows = new CascadedShadowGenerator(c.map, this.sun, false, scene.activeCamera, true); g.lambda = 0.94; /* première zone resserrée sur l'habitacle : points d'ombre trois fois plus fins */ g.stabilizeCascades = true; g.depthClamp = true; g.cascadeBlendPercentage = 0.15; g.bias = 0.002; g.normalBias = 0.04; g.transparencyShadow = false; g.setDarkness(0); g.autoCalcDepthBounds = false; calerOmbres(g, () => scene.activeCamera?.globalPosition);
    // ce qui cache d'abord (habitacle, bâtiments, objets, arbres proches), puis forêt lointaine, chaussée et sol, le ciel en dernier ; un point caché ne se calcule pas
    { const rang = new Map<number, number>(), r = (m: { getMaterial(): { uniqueId: number; name: string } | null }) => { const t = m.getMaterial(); if (!t) return 0; let v = rang.get(t.uniqueId); if (v === undefined) rang.set(t.uniqueId, v = (/^ciel/.test(t.name) ? 3e9 : /^(continent sol|relief)/.test(t.name) ? 2e9 : /^(continent voie|chaussee)/.test(t.name) ? 1e9 : /^(habillage|peau|tissu|sherlock)/.test(t.name) ? 0 : /^foret/.test(t.name) ? 8e8 : 5e8) + t.uniqueId); return v; }; scene.setRenderingOrder(0, (p, q) => r(p) - r(q)); }
    // les zones d'ombre suivent la caméra du joueur : un rétroviseur n'en a pas. Il reçoit la même ombre rendue neutre, sinon chaque matière compilerait un double sans ombre (28 programmes)
    { const neutre = Object.create(g) as CascadedShadowGenerator, vrai = this.sun.getShadowGenerator.bind(this.sun); neutre.getDarkness = () => 1; this.sun.getShadowGenerator = (cam = null) => vrai(cam) ?? (cam ? neutre : null); }
    this.eclairs = new Foudre(scene); this.remous = new Remous(scene, air, q); this.poussieres = new Poussieres(scene, air, q); this.traces = new Traces(scene, air, q); this.assises = new Assises(scene); this.ombresPretes(); garderOmbres(g, scene); garderMatieres(scene); this.shadowQuality(); terrain.onLeaf = (m, on) => this.cast(m, on);
    // deux lampes réelles éclairent véhicules et passants ; le décor, lui, reçoit les lampes par son propre greffon
    this.lights = [0, 1].map((i) => { const l = new PointLight('lampadaire ' + i, new Vector3(0, -900, 0), scene); l.excludeWithLayerMask = WORLD_LAYER; l.intensity = 0; l.range = 26; l.renderPriority = 10; return l; });
  }
  static async create(scene: Scene, q: Quality): Promise<World> {
    const e = scene.getEngine(); if (e.isWebGPU) console.warn('Le décor est écrit en GLSL : lancer le jeu en WebGL 2 (?gl=1) évite une traduction coûteuse.');
    const air = new Air(); air.leger = q === 'bas'; air.noise = noiseTexture(scene); const sky = new Sky(scene, air), [layers, pieces] = await Promise.all([loadLayers(scene, q), loadPieces()]); air.alb = layers.alb; air.nrm = layers.nrm;
    const cores = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1)), pool = new Pool(q === 'bas' ? Math.min(2, cores) : cores);
    const soil = worldMaterial('relief', scene, air, 'TERRAIN'), struct = worldMaterial('bati', scene, air, 'STRUCT'), terrain = new Terrain(scene, soil, pool, q), roads = buildRoads(scene, air, soil, struct), built = buildStructures(scene, air, struct), extra = furnish(scene, struct, pieces), ferry = new BacsVue(scene, struct, () => Promise.resolve(pieces)), ponts = await PontVue.create(scene, struct, PONTS);
    const dome = voute(scene, air);
    scene.environmentTexture = sky.env; scene.environmentIntensity = 1; scene.clearColor = new Color4(0.5, 0.6, 0.7, 1);
    const w = new World(scene, q, air, sky, pool, terrain, new Vegetation(scene, air, pool, q), new Lake(scene, air, pool, q), new Rain(scene, air, q), new Post(scene, q), ferry, ponts, dome);
    w.glows = [...roads.glows, ...built.glows]; w.fixed = [...roads.all, ...built.all, ...extra, ...ponts.meshes]; w.reflect = [...built.all, ...roads.casters, ...extra];
    for (const m of [...roads.casters, ...built.casters, ...extra, ...ponts.meshes, ...w.veg.casters]) w.cast(m, true);
    ferry.surOmbre = (m, on) => w.cast(m, on); return w;
  }
  /** N'agit que sur les maillages du décor : les véhicules s'inscrivent eux-mêmes auprès du même générateur. */
  cast(m: AbstractMesh, on: boolean) { const l = this.shadows.getShadowMap()?.renderList; if (!l) return; if (on && !this.casters.has(m)) { this.casters.add(m); l.push(m); } else if (!on && this.casters.delete(m)) { const i = l.indexOf(m); if (i >= 0) l.splice(i, 1); } }
  private vOmbre = 0;
  /** Babylon recompose la liste des options d'ombre de chaque maillage, dans chaque cascade, à chaque image. Pour les matières opaques, la réponse ne change qu'avec les réglages : on la garde. */
  private ombresPretes() {
    interface G { isReady(s: SubMesh, i: boolean, t: boolean): boolean; _opacityTexture: unknown; _usesMaterialAlphaTest: boolean; _alphaFromRed: boolean }
    interface Vu { v: number; m: unknown; k: Set<number> }
    const g = this.shadows as unknown as G, vrai = g.isReady.bind(g), e = this.scene.getEngine(), vus = new WeakMap<SubMesh, Vu>();
    g.isReady = (s, inst, t) => {
      const m = s.getMaterial(), k = e.currentRenderPassId * 4 + (inst ? 2 : 0) + (t ? 1 : 0), u = vus.get(s);
      if (u && u.v === this.vOmbre && u.m === m && u.k.has(k) && s._getDrawWrapper(undefined, true)?.effect?.isReady()) { g._opacityTexture = null; g._usesMaterialAlphaTest = false; g._alphaFromRed = false; return true; }
      const ok = vrai(s, inst, t); if (!ok || !m || m.shadowDepthWrapper || g._opacityTexture || g._usesMaterialAlphaTest) return ok;
      if (u && u.v === this.vOmbre && u.m === m) u.k.add(k); else vus.set(s, { v: this.vOmbre, m, k: new Set([k]) }); return ok;
    };
  }
  private reglee = false; private shadowQuality() { const c = CSM[this.q], g = this.shadows; g.shadowMaxZ = c.far; this.vOmbre++; if (this.reglee) return; this.reglee = true; /* cartes, zones et lissage sont dans les nuanceurs : fixés au chargement, seule la portée change ensuite */ if (g.mapSize !== c.map) g.mapSize = c.map; if (g.numCascades !== c.n) g.numCascades = c.n; g.filter = CascadedShadowGenerator.FILTER_PCF; g.filteringQuality = this.q === 'bas' ? CascadedShadowGenerator.QUALITY_MEDIUM : CascadedShadowGenerator.QUALITY_HIGH; // jamais sans lissage : bords en escalier sinon
    // Babylon redessine toute la liste dans chaque cascade : on écarte ce qui en sort ou n'y occupe pas trois points
    const map = g.getShadowMap(); if (map) map.getCustomRenderList = (k, list, n) => { const m = g.getCascadeTransformMatrix(k)?.m, lo = g.getCascadeMinExtents(k), hi = g.getCascadeMaxExtents(k); if (!m || !lo || !hi) return null;
      const kx = 2 / (hi.x - lo.x), ky = 2 / (hi.y - lo.y), out = this.kept[k] ??= []; out.length = 0;
      // un objet proche n'est utile à une zone lointaine que si son ombre y tombe : on la prolonge le long du soleil jusqu'au sol, avec de la marge
      const cam = this.scene.activeCamera!, v = cam.getViewMatrix().m, L = this.sun.direction, av = this.scene.useRightHandedSystem ? -1 : 1, sl = Math.min(-0.05, L.y), Lz = Math.max(0, av * (L.x * v[2]! + L.y * v[6]! + L.z * v[10]!) / -sl), pied = cam.globalPosition.y - 6, debut = k ? (g as unknown as { _viewSpaceFrustumsZ: number[] })._viewSpaceFrustumsZ[k - 1]! * 0.88 - 3 : -1e9;
      for (let i = 0; i < n; i++) { const e = list![i]!; if (!e.isEnabled()) continue; const z = PROCHE.get(e); if (z !== undefined && z !== (k === 0)) continue; if (!e.alwaysSelectAsActiveMesh) { const b = e.getBoundingInfo().boundingSphere, r = b.radiusWorld, p = b.centerWorld, u = (e as Mesh).thinInstanceCount ? Math.min(r, e.getRawBoundingInfo().boundingSphere.radius * 1.6) /* la taille d'un exemplaire, pas celle du groupe */ : r; if (u * ky * c.map < 3 + k * 2.4 || (k && av * (p.x * v[2]! + p.y * v[6]! + p.z * v[10]! + v[14]!) + r + (p.y + r + 2 - Math.min(pied, p.y - r)) * Lz < debut) || Math.abs(p.x * m[0]! + p.y * m[4]! + p.z * m[8]! + m[12]!) > 1 + r * kx || Math.abs(p.x * m[1]! + p.y * m[5]! + p.z * m[9]! + m[13]!) > 1 + r * ky) continue; } if (e.layerMask === 0 && !e.isVisible) { e.isVisible = true; this.masques.push(e); } out.push(e); }
      return out; };
    // calque 0 : porteurs d'ombre que ni l'œil ni les rétroviseurs ne doivent voir, montrés le temps de la carte
    if (map && map !== this.carte) { this.carte = map; map.onAfterUnbindObservable.add(() => { for (const e of this.masques) e.isVisible = false; this.masques.length = 0; }); } }
  remous: Remous; poussieres: Poussieres; traces: Traces; assises: Assises; renverser?: WorldView['renverser']; decor?: WorldView['decor']; panneaux?: WorldView['panneaux']; coffrets?: WorldView['coffrets'];
  private kept: AbstractMesh[][] = []; private masques: AbstractMesh[] = []; private carte: object | null = null;

  async ready(p: [number, number, number], avance?: (part: number, quoi: string) => void) {
    const t0 = performance.now(); let pic = 1, haut = 0; if (this.last) this.last = { ...this.last, camera: p }; const spin = () => new Promise<void>((r) => setTimeout(r, 25));
    for (;;) {
      if (!this.last) this.sky.update(12, 0, true); // le jeu attend le décor avant sa première image
      this.terrain.update(p[0], p[1], p[2]); this.veg.update(p[0], p[1], p[2]); const av = this.pays.avancement?.();
      // toutes les demander d'un coup : la carte graphique les compile alors en même temps
      const matieres = this.air.materials.map((m) => { const b = this.scene.meshes.find((x) => x.material === m && x.isEnabled()); return !b || m.isReady(b); }).every(Boolean);
      // part réelle : ce qui reste à fabriquer rapporté au plus gros de la file
      const sol = this.terrain.has(p[0], p[2]); pic = Math.max(pic, this.pool.pending); haut = Math.max(haut, av ? 0.95 * av.fait / av.total : (sol ? 0.15 : 0) + 0.8 * (1 - this.pool.pending / pic) * (performance.now() - t0 > 400 ? 1 : 0)); avance?.(Math.min(0.97, haut), av ? av.quoi : !sol ? 'Relief et routes' : this.pool.pending ? `Forêts et bords de route, ${this.pool.pending} morceaux` : 'Matières et lumière');
      if (sol && this.veg.ready && this.lake.loaded && (av ? av.fait >= av.total : (this.pays.pret?.() ?? true) && this.pool.pending === 0) && matieres) return;
      // jamais d'attente sans fin : l'affichage se complète ensuite de lui-même
      if (performance.now() - t0 > 60000) { console.warn('Décor encore incomplet après 60 s, affichage immédiat.'); return; } await spin();
    }
  }
  /** Morceaux de la zone proche déjà posés, pour l'écran de chargement. */
  avancement() { return this.pays.avancement?.() ?? null; }
  update(dt: number, env: Env) {
    this.last = env; const [x, y, z] = env.camera, a = this.air, s = this.scene; this.tick++; suivreRepere(s, x, z);
    a.state[0] = env.time % 7200; a.state[1] = env.rain; a.state[2] = Math.max(env.wetness, 0); this.sky.update(env.hour, env.rain, this.first);
    const night = a.state[3]!, dusk = Math.max(0, Math.min(1, (0.16 - this.sky.sunEl) / 0.14)), gloom = Math.min(1, env.rain * 0.8); a.lampK[0] = Math.max(dusk, gloom * 0.6);
    if (this.first || this.tick % 30 === 7) { let n = 0; if (night > 0) for (const g of this.glows) { const d = ((g.x - x) ** 2 + (g.z - z) ** 2) / 14400; n += 1 / (1 + d * d); } const v = Math.min(1, n / 14) * night; this.halo += (v - this.halo) * (this.first ? 1 : 0.2); }
    // brume : voile bleuté permanent, nappe de vallée au petit matin et sous la pluie
    const dawn = Math.exp(-(((env.hour - 7) / 1.6) ** 2)); a.fog = [0.00010 /* les montagnes lointaines gardent leur couleur */ + env.rain * 0.0011 + dawn * 0.00012, 45 + env.rain * 160, 0.00006 + dawn * 0.0011 + env.rain * 0.0007 + night * 0.00015, 1 + this.halo];
    // soleil et exposition ; un éclair éclaire d'un coup nuages, sol et véhicules, sans que la pupille ait le temps de suivre
    const astre = lum(a.sunCol), flash = this.first ? 0 : this.eclairs.update(env, (X, Z) => this.pays.sol(X, Z), this.exposure, this.under); if (flash) a.sunCol = [a.sunCol[0]! + flash * 0.84, a.sunCol[1]! + flash * 0.9, a.sunCol[2]! + flash, 0]; a.sunCol[3] = env.lune ?? 0.5; a.lampK[3] = env.froid ?? 0;
    this.sun.direction.set(-a.sun[0]!, -a.sun[1]!, -a.sun[2]!); { const f = 1 + 0.7 * this.sky.dore; this.sun.diffuse.set(a.sunCol[0]! * f, a.sunCol[1]! * f, a.sunCol[2]! * f); this.sun.specular.set(a.sunCol[0]!, a.sunCol[1]!, a.sunCol[2]!).scaleToRef(1 - 0.6 * this.sky.dore, this.sun.specular); } // soleil bas : c'est lui qui peint la scène, pas le ciel ; ses reflets, eux, brûleraient la route mouillée
    this.pays.suivre?.(x, y, z); const inside = this.pays.sousTerre(x, y, z) ? 1 : 0; this.under += (inside - this.under) * (this.first ? 1 : 1 - Math.exp(-dt * 2.2));
    if (this.first || this.tick % 12 === 0) this.hidden = this.behind(x, y, z); this.shade += (this.hidden - this.shade) * (this.first ? 1 : 1 - Math.exp(-dt * 0.8));
    this.sousbois += (this.veg.couvert - this.sousbois) * (this.first ? 1 : 1 - Math.exp(-dt * 0.7));
    if (this.first || this.tick % 12 === 5) this.couvert = this.sousToit(x, y, z) ? 1 : 0; this.toit += (this.couvert - this.toit) * (this.first ? 1 : 1 - Math.exp(-dt * 4));
    const plein = (1 - night) * (1 - Math.min(1, this.sky.dore * 2.5)); /* soleil haut ; nul la nuit et à l'heure dorée */
    const key = lum(this.sky.avg) * 1.0 + astre * Math.max(0.1, a.sun[1]!) * 0.14 + 0.0035, cle = key + this.recu * 0.075 * a.lampK[0]!, voulu = Math.min(26, 0.70 / Math.pow(cle, 0.80)) / Math.min(26, 0.70 / Math.pow(key, 0.80)), ferme = Math.max(0.86, voulu) /* près d'une lampe l'œil se ferme un peu, jamais au point de noircir le dehors ; ce qui manque, ce sont les lampes qui le prennent */, target = Math.min(26, 0.70 / Math.pow(key, 0.80)) * ferme * (1 + this.under * 0.9) * (1 + this.toit * (1 - night) * 0.06 /* assis à l'abri, l'œil s'ouvre un peu sur l'habitacle */) * (1 + Math.max(this.shade * 0.6, this.sousbois * 0.55)) * this.lampe * (1 + ((this.post.pipe ? 0.42 : 0.6) * (1 - plein) + 0.15 * plein - (this.post.pipe ? 0.72 : 0.92) * this.sky.dore) * (1 - night) * (1 - env.rain * 0.6)) /* plein jour : à peine plus clair, sinon une carrosserie ou un habit blanc brûle ; soleil bas : l'œil se règle sur lui, sinon l'horizon doré blanchit */;
    this.exposure = this.first ? target : this.exposure * Math.pow(target / this.exposure, 1 - Math.exp(-dt * (target < this.exposure ? 2.4 : 0.9))); a.misc[1] = 0.7 / this.exposure; this.post.update(this.exposure, env.rain, plein); this.post.ambiance(env.day, env.rain, Math.max(0, env.froid ?? 0), (env.lune ?? 0) < 0, env.region);
    const k = (1 - this.under * 0.93) * (1 - this.toit * night * 0.4) /* la nuit plus claire du dehors n'entre ni dans une pièce ni dans une cabine */; this.voile += (Math.min(1, voulu / ferme) - this.voile) * (this.first ? 1 : 1 - Math.exp(-dt * 2.4)); const renvoi = 1 + night * Math.min(2.5, this.recu * this.voile * 4) * (0.35 + 0.65 * this.toit) /* sous un toit éclairé, les parois renvoient les lampes jusque sur l'avant d'un véhicule que les tubes n'atteignent pas */; (s.imageProcessingConfiguration as unknown as { _contrast: number })._contrast = 1.06 + (0.1 + 0.04 * plein) * (1 - night) * (1 - env.rain * 0.5); s.environmentIntensity = k * renvoi * 1.35 * (1 + (1.35 - 0.75 * plein - (1.15 - 0.64 * plein) * this.toit - 0.2 * this.sky.dore * (1 - this.toit)) * (1 - night)) /* à l'ombre, un bitume reste un bitume, pas un trou noir */; for (const m of a.materials) (m as unknown as { _environmentIntensity: number })._environmentIntensity = 1 / (k * renvoi); // champ direct : le mutateur recompilerait tout
    this.lamps(x, y, z, dt); this.terrain.update(x, y, z); this.veg.update(x, y, z); this.ferry.update(dt, env.time, x, z); for (const [id, q] of this.wantFerry) this.ferry.set(id, ...q); this.wantFerry.clear();
    this.rain.update(env.rain, inside > 0); { const x = this.post.pipe ? null : this.exposure, r = 0.6 + 0.4 * Math.sin(env.time * 0.55), v = (1 + env.rain * 5) * r; this.remous.update(dt, x); this.poussieres.update(dt, x, [v, v * 0.25]); this.traces.update(dt, x); } this.roofs(x, z);
    if (this.tick % 10 === 1) { const near = this.pays.miroir(x, z); const list: AbstractMesh[] = near && this.q === 'haut' ? [...this.reflect.filter((m) => m.isEnabled()), ...this.ferry.meshes, ...s.meshes.filter((m) => m.metadata?.relief && m.isEnabled() || m.name.startsWith('foret '))] : []; this.lake.update(y, near && y < 260, list); }
    a.caler(); this.first = false;
  }
  /** Lumière des villages alentour, 0 à 1 : elle éclaircit le ciel de nuit et cache les étoiles faibles. */ private halo = 0;
  private toit = 0; private couvert = 0;
  /** L'œil est-il dans une caisse de véhicule ou sous un toit ? */
  private sousToit(x: number, y: number, z: number) {
    for (const { m } of this.shelters) if ([0, 1, 2].every((i) => Math.abs(m[i]! * x + m[4 + i]! * y + m[8 + i]! * z + m[12 + i]!) < 1)) return true;
    return this.pays.toits().some((r) => { const c = Math.cos(r.yaw), n = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z; return Math.abs(dx * c - dz * n) < r.w / 2 && Math.abs(dx * n + dz * c) < r.d / 2 && y < r.y + r.h && y > r.y - 6; });
  }
  private hidden = 0; private shade = 0; private sousbois = 0;
  /** 1 quand une montagne cache le soleil à l'œil : la pupille s'ouvre un peu. */
  private behind(x: number, y: number, z: number) { const s = this.air.sun; if (s[3]! < 0.5 || s[1]! < 0.01) return 0; const h = Math.hypot(s[0]!, s[2]!) || 1e-3, up = s[1]! / h; for (let d = 20; d < 450; d *= 1.13) if (this.pays.sol(x + (s[0]! / h) * d, z + (s[2]! / h) * d) > y + up * d) return 1; return 0; }
  /** Les lampes les plus proches éclairent le décor ; elles se passent les places en fondu (relais.ts), sans à-coup quand la liste change. */
  private lamps(x: number, y: number, z: number, dt: number) {
    const a = this.air, on = a.lampK[0]!, jour = Math.min(12, Math.max(1, 4.5 / Math.max(0.12, this.exposure))), feu = (g: Glow) => (g.always ? jour : on * 2.4 /* une rue éclairée se voit jusqu'au caniveau */) * this.voile /* l'œil s'ouvre d'après le ciel : une lampe intérieure garde le même éclat à midi et la nuit */, kiosques: Glow[] = [], all: { g: Glow; d: number }[] = [], petite = (X: number, Y: number, Z: number) => { const g = lampe('abat_jour', X, Y, Z); g.c = [g.c[0] * 0.3, g.c[1] * 0.3, g.c[2] * 0.3]; kiosques.push(g); };
    for (const o of this.panneaux?.() ?? []) if (Math.hypot(o.x - x, o.z - z) < 45) petite(o.x + Math.sin(o.yaw) * 0.5, o.y + 2.2, o.z + Math.cos(o.yaw) * 0.5); /* une petite lampe sous l'auvent de chaque panneau d'affichage, et une au-dessus du tableau de chaque halle */
    for (const p of PONTS) if (Math.hypot(p.x - x, p.z - z) < 30) { const H = halle(p); if (!H) continue; const q = surMur(p, H, 'dedans', 0.5).p; petite(q[0], q[1] + 0.82, q[2]); const k = kiosques[kiosques.length - 1]!, h = this.glows.find((g) => g.salle && passe(g, k.x, k.y, k.z) === 1); if (h) { k.salle = h.salle!; k.rebond = h.rebond; } }
    for (const g of [...this.glows, ...kiosques, ...this.ferry.glow()]) { if (!g.always && on < 0.02) continue; const d = Math.hypot(g.x - x, g.y - y, g.z - z); if (d < 170) all.push({ g, d }); }
    // la pupille se ferme sous les lampes, et un peu devant une façade éclairée ; compté sur toutes les lampes proches, pas seulement celles que lit le décor
    let recu = 0; const paroi = [0, 0, 0]; for (const { g, d } of all) { if (d > 60) continue; const e = g.c[0] * 0.2126 + g.c[1] * 0.7152 + g.c[2] * 0.0722, f = Math.max(0, 1 - (d / g.r) ** 2) ** 2, h = g.axe[2], v = passe(g, x, y, z); recu += (g.always ? 1 : on) * e * (f * (v / (d * Math.sqrt(d * d + h * h) + 2) + (v === 1 ? g.rebond : 0)) + (v > 0 || !g.salle ? 0.7 : 0.1) / (d * d + 30)); if (v === 1 && g.rebond) for (let c = 0; c < 3; c++) paroi[c]! += (g.always ? 1 : on) * g.c[c]! * g.rebond * f; } this.recu = recu;
    // ce qui vient devant compte plus que ce qu'on laisse derrière : le rang se mesure depuis la place où l'œil sera dans une seconde
    const A = this.avant, bond = this.first || Math.hypot(x - A.x, z - A.z) > 40, v = bond || dt <= 0 ? 0 : 1 - Math.exp(-dt * 3); if (bond) A.vx = A.vz = 0; else if (dt > 0) { A.vx += ((x - A.x) / dt - A.vx) * v; A.vz += ((z - A.z) / dt - A.vz) * v; } A.x = x; A.z = z;
    const va = Math.hypot(A.vx, A.vz), k = va > 1 ? Math.min(1, 25 / va) : 0, ax = x + A.vx * k, az = z + A.vz * k, rang = (e: { g: Glow; d: number }) => k ? Math.min(e.d, Math.hypot(e.g.x - ax, e.g.y - y, e.g.z - az)) : e.d;
    const fond = this.fond; fond.x = x; fond.y = y + 1.7; fond.z = z; for (let c = 0; c < 3; c++) fond.c[c]! += (paroi[c]! - fond.c[c]!) * (bond ? 1 : 1 - Math.exp(-dt * 5)); const rendu = fond.c[1] > 0.02; // passer une porte ne doit pas allumer les parois d'un coup
    const max = this.q === 'bas' ? 5 : LAMPS_MAX, pres = all.sort((p, q) => p.d - q.d).slice(0, 12).map((e) => ({ g: e.g, rang: e.d })), vus = all.map((e) => ({ g: e.g, rang: rang(e) })).sort((p, q) => p.rang - q.rang), bord = (g: Glow) => Math.min(1, Math.max(0, (170 - Math.hypot(g.x - x, g.y - y, g.z - z)) / 40)), O = [0, 0, 0, 0]; let i = 0;
    for (const p of this.rues.suivre(vus, dt, bond, max)) { if (!p) continue; const { g } = p, S = g.salle, f = p.part * bord(g) * feu(g); a.lampP.splice(i * 4, 4, g.x, g.y, g.z, g.r); a.lampA.splice(i * 4, 4, ...g.axe); a.lampC.splice(i * 4, 4, g.c[0] * f, g.c[1] * f + 1e-5, g.c[2] * f, g.rebond);
      a.lampS.splice(i * 4, 4, ...(S ? [S.x - g.x, S.z - g.z, Math.cos(S.yaw), Math.sin(S.yaw)] : O)); a.lampH.splice(i * 4, 4, ...(S ? [S.hw, S.hd, S.y0, S.y1] : O)); a.lampO.splice(i * 4, 4, ...(S ? S.o : O)); i++; }
    a.lampC.fill(0, i * 4, LAMPS_MAX * 4); // les places vides à la fin : la première dit au nuanceur s'il y a des lampes
    // dans une salle éclairée, une des deux lampes réelles devient la lumière rendue par les parois : sans reflet, au-dessus de l'œil, elle atteint l'avant des véhicules, les personnes et les objets portés, que les tubes laissent noirs
    if (rendu) pres.unshift({ g: fond, rang: 0 }); const reelles = this.reelles.suivre(pres, dt, bond);
    this.lights.forEach((l, n) => { const p = reelles[n]; if (!p) { l.intensity = 0; return; } const { g } = p, paroi = g === fond; l.position.set(g.x, g.y, g.z); l.range = paroi ? 12 : 26; l.diffuse = new Color3(...g.c); l.specular = paroi ? Color3.Black() : l.diffuse; l.intensity = p.part * (paroi ? 9 * this.voile : bord(g) * feu(g)); });
    salle.force = this.q === 'bas' && rendu ? 9 * this.voile : 0; if (salle.force) { salle.p = [x, y + 1.7, z]; salle.c = [...fond.c]; }
  }
  /** Lumière des lampes reçue par l'œil, dans l'unité du décor. */ private recu = 0; /** part gardée par les lampes quand l'œil ne peut plus se fermer */ private voile = 1;
  /** lampes lues par le décor, et les deux qui éclairent véhicules, personnes et objets */ private rues = new Relais<Glow>(LAMPS_MAX, 0.6); private reelles = new Relais<Glow>(2, 0.5); /** lumière rendue par les parois de la salle où se trouve l'œil */ private fond: Glow = { x: 0, y: 0, z: 0, c: [0, 0, 0], r: 12, always: true, axe: [0, 0, 0, 0], rebond: 0, cle: 'parois' }; private avant = { x: 0, z: 0, vx: 0, vz: 0 };
  private shelters: { m: ArrayLike<number>; d: number }[] = [];
  /** Volumes sans pluie ni feuillage (caisse d'un véhicule) : matrice monde → cube unité [-1, 1], 16 réels en colonnes ; d = distance au carré. Au-delà de 8 m, les toits proches passent d'abord. */
  setShelters(s: { m: ArrayLike<number>; d: number }[]) { this.shelters = s; }
  private roofs(x: number, z: number) {
    const a = this.air, near = this.pays.toits().map((r) => ({ r, d: Math.hypot(r.x - x, r.z - z) })).filter((e) => e.d < 32).sort((p, q) => p.d - q.d); let i = 0;
    const pose = (s: { m: ArrayLike<number> }) => { if (i < SHELTERS_MAX) { for (let k = 0; k < 16; k++) a.shelter[i * 16 + k] = s.m[k]!; i++; } }; this.shelters.filter((s) => s.d < 60).slice(0, 3).forEach(pose);
    for (const { r } of near) if (i < SHELTERS_MAX) { const c = Math.cos(r.yaw), n = Math.sin(r.yaw), sx = 2 / r.w, sy = 2 / (r.h + 8), sz = 2 / r.d, cy = r.y - 4 + r.h / 2;
      const m = [c * sx, 0, n * sz, 0, 0, sy, 0, 0, -n * sx, 0, c * sz, 0, -(r.x * c - r.z * n) * sx, -cy * sy, -(r.x * n + r.z * c) * sz, 1]; for (let k = 0; k < 16; k++) a.shelter[i * 16 + k] = m[k]!; i++; }
    this.shelters.filter((s, k) => s.d >= 60 || k > 2).forEach(pose);
    for (; i < SHELTERS_MAX; i++) { for (let k = 0; k < 16; k++) a.shelter[i * 16 + k] = 0; a.shelter[i * 16 + 12] = 1e6; }
  }
  setFerry(id: string, p: { x: number; z: number }, active: boolean) { this.wantFerry.set(id, [{ x: p.x, z: p.z }, active]); }
  setPont(id: string, h: number, bequille: number | null) { this.ponts.suivre(PONTS); this.ponts.set(id, h, bequille); }
  /** Ombres dans les recoins, selon le réglage du joueur. */ recoins(oui: boolean) { this.post.recoins = oui; }
  setQuality(q: Quality) { if (q === this.q) return; this.q = q; this.shadowQuality(); this.terrain.setQuality(q); this.veg.setQuality(q); this.lake.setQuality(q); this.rain.setQuality(q); this.remous.setQuality(q); this.poussieres.setQuality(q); this.traces.setQuality(q); this.post.setQuality(q); this.tick = 0; }
  stats() { return { tiles: this.terrain.tiles, draws: this.scene.getActiveMeshes().length }; }
  dispose() {
    this.pays.liberer?.(); this.pool.dispose(); this.post.dispose(); this.terrain.dispose(); this.veg.dispose(); this.lake.dispose(); this.rain.dispose(); this.remous.dispose(); this.poussieres.dispose(); this.traces.dispose(); this.assises.dispose(); for (const m of this.fixed) m.dispose(); this.ferry.dispose(); this.ponts.dispose(); this.dome.dispose(); this.shadows.dispose(); this.sun.dispose(); for (const l of this.lights) l.dispose();
    for (const m of this.air.materials) m.dispose(false, true); this.scene.environmentTexture = null; this.eclairs.dispose(); this.sky.dispose(); this.air.alb?.dispose(); this.air.nrm?.dispose(); this.air.noise.dispose();
  }
}
export function voute(scene: Scene, air: Air): Mesh { const dome = CreateSphere('ciel', { diameter: 200, segments: 12, sideOrientation: 2 }, scene); dome.material = worldMaterial('ciel', scene, air, 'SKY'); dome.material.disableDepthWrite = true; dome.infiniteDistance = true; dome.isPickable = false; dome.alwaysSelectAsActiveMesh = true; dome.layerMask |= WORLD_LAYER; dome.applyFog = false; return dome; }
export const createWorldView: CreateWorldView = (scene, quality) => World.create(scene, quality);
