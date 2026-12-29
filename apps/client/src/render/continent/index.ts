/** Vue du continent : mêmes ciel, ombres, pluie et végétation que Rives, relief et bâti calculés autour de l'œil dans des Workers. */
import '../world/ombres.ts';
import atlasUrl from '@roader/world/atlas.bin.gz?url';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { BIOMES, MATIERES_SOL, NB, type Biome, type Collisions } from '@roader/world/gen';
import { actif, fabrique, nearestRoad, PONTS } from '@roader/world';
import type { Roof } from '@roader/world';
import { Air, worldMaterial } from '../world/air.ts';
import { signs } from '../world/bati.ts';
import { Builder } from '../world/build.ts';
import { service, Trajets } from './trajets.ts';
import { BacsVue, loadPieces } from '../world/decor.ts';
import { atelierDecor } from '../habillage/pris.ts';
import { voute, World, type Pays, type Parties } from '../world/index.ts';
import { Rain } from '../world/pluie.ts';
import { PontVue } from '../world/pont.ts';
import { Pool } from '../world/pool.ts';
import { Post } from '../world/post.ts';
import type { Glow } from '../world/routes.ts';
import { Sky } from '../world/sky.ts';
import { loadLayers, noiseTexture } from '../world/textures.ts';
import { ESPECES, Vegetation } from '../world/vegetation.ts';
import { Batiments } from '../batiments/index.ts';
import { CASE_BATI, depuisFile, versFile, type Demande, type Lieu, type Rendu } from './sol.ts';
import type { Init } from './continent.worker.ts';
import { Relief } from './terrain.ts';
import { Habillage } from '../habillage/index.ts';
import { SourceContinent } from './habiller.ts';
import { Peaux } from './peaux.ts';

/** L'atlas voyage compressé ; certains serveurs le décompressent déjà en route. */
export async function lireAtlas(): Promise<Uint8Array> { const r = await fetch(atlasUrl); if (!r.ok) throw new Error('Atlas du continent introuvable'); const b = new Uint8Array(await r.arrayBuffer()); if (b[0] !== 0x1f || b[1] !== 0x8b) return b; return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
const travailleur = (init: Omit<Init, 't' | 'especes'>) => () => { const w = new Worker(new URL('./continent.worker.ts', import.meta.url), { type: 'module' }); w.postMessage({ t: 'init', especes: ESPECES, ...init } satisfies Init); return w; };
/** Demande un point de vue représentatif, avant toute image. */
export async function chercherLieu(octets: Uint8Array, biome: Biome, rang: number, soleil: [number, number]): Promise<Lieu | null> { const p = new Pool(1, travailleur({ octets, ox: 0, oz: 0, soleil })); return new Promise((ok) => p.ask(versFile({ t: 'lieu', biome, rang } as Omit<Demande, 'id'>), () => 0, (r) => { const q = depuisFile(r); p.dispose(); ok(q.t === 'lieu' ? q.l : null); })); }

interface Case { cx: number; cz: number; fin: boolean; mailles: Mesh[]; glows: Glow[]; plans: string[]; toits: Roof[]; coffrets: { x: number; y: number; z: number; yaw: number }[]; /** à l'écran */ la: boolean; /** montée hors de l'image, le temps que tout y soit dessinable */ cachee?: boolean; /** et ça y est */ prete?: boolean; /** panneaux encore dans la file d'envoi */ reste: number; /** reçue, pas encore montée */ r?: Extract<Rendu, { t: 'bati' }> | undefined }
/** Bâti par cases : complet jusqu'à 700 m, volumes simples jusqu'à 3 km. */
export class Cases {
  private cases = new Map<string, Case>(); glows: Glow[] = []; private at = [1e9, 0]; attente = 0;
  constructor(private scene: Scene, private air: Air, private mat: ReturnType<typeof worldMaterial>, private pool: Pool, private bat: Batiments, private sol: (x: number, z: number) => number, private ombre: (m: AbstractMesh, on: boolean) => void, private q: Quality) {}
  suivre(x: number, z: number) {
    if (this.preparees && ++this.tic % 3 === 0) this.echanger();
    const t = performance.now(); if (this.pool.allure <= 0.05) this.lent = t; /* une demi-seconde de vol pour de bon : sinon un à-coup jetait puis renvoyait tout le village */ const vite = t - this.lent > 500; if (vite === this.vite && Math.hypot(x - this.at[0]!, z - this.at[1]!) < (vite ? 120 : 24)) return; this.vite = vite; this.at = [x, z]; const pres = vite ? 0 : this.q === 'haut' ? 700 : this.q === 'moyen' ? 500 : 300, loin = this.q === 'bas' ? 1400 : 3000, vus = this.vus = new Set<string>();
    const d = (c: number, a: number, b: number) => Math.hypot(Math.max(a * c - x, 0, x - (a + 1) * c), Math.max(b * c - z, 0, z - (b + 1) * c)), G = CASE_BATI * 4;
    // une grande case cède la place à ses seize petites dès qu'elle approche
    for (let a = Math.floor((x - loin) / G); a <= Math.floor((x + loin) / G); a++) for (let b = Math.floor((z - loin) / G); b <= Math.floor((z + loin) / G); b++) { const e = d(G, a, b), k = `${a} ${b}`; /* marges : la limite de sortie est plus loin que celle d'entrée, un virage ne refait pas l'échange */ if (e > loin + (this.cases.has('s ' + k) ? 150 : 0)) continue; if (e >= pres + (pres && this.detaillees.has(k) ? 100 : 0)) { this.detaillees.delete(k); this.voir(a, b, false, vus); continue; } this.detaillees.add(k); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) this.voir(a * 4 + i, b * 4 + j, true, vus); }
    this.echanger(); if (this.q !== 'bas') (this.peaux ??= new Peaux(this.scene, this.mat, this.pool, this.ombre)).suivre(x, z, vite);
  }
  /** Murs à l'écran autour d'un point, en volumes lointains ou en détail. */
  murs(x: number, z: number, r: number): boolean {
    if (!this.cases.size) return false;
    for (const c of this.cases.values()) { if (c.la) continue; const t = c.fin ? CASE_BATI : CASE_BATI * 4; if (Math.hypot(Math.max(c.cx * t - x, 0, x - (c.cx + 1) * t), Math.max(c.cz * t - z, 0, z - (c.cz + 1) * t)) > r) continue; if (c.fin) { if (!this.cases.get(`s ${Math.floor(c.cx / 4)} ${Math.floor(c.cz / 4)}`)?.la) return false; } else { let la = false; for (let i = 0; i < 16 && !la; i++) la = !!this.cases.get(`f ${c.cx * 4 + (i >> 2)} ${c.cz * 4 + (i & 3)}`)?.la; if (!la) return false; } }
    return this.bat.murs(x, z, r);
  }
  /** Cases posées et attendues à moins de `r` mètres. */
  avancement(r: number): [number, number] { let f = 0, t = 0; for (const c of this.cases.values()) { const s = c.fin ? CASE_BATI : CASE_BATI * 4; if (Math.hypot(Math.max(c.cx * s - this.at[0]!, 0, this.at[0]! - (c.cx + 1) * s), Math.max(c.cz * s - this.at[1]!, 0, this.at[1]! - (c.cz + 1) * s)) > r) continue; t++; if (c.la) f++; } return [f, Math.max(1, t)]; }
  /** volumes couverts des cases affichées */
  toits(): Roof[] { const o: Roof[] = []; for (const c of this.cases.values()) if (c.la && c.toits.length) o.push(...c.toits); return o; }
  private vus = new Set<string>(); private vite = false; /** dernier instant à allure ordinaire, en ms */ private lent = performance.now(); private peaux: Peaux | null = null;
  private voir(cx: number, cz: number, fin: boolean, vus: Set<string>) {
    const k = `${fin ? 'f' : 's'} ${cx} ${cz}`; vus.add(k); if (this.cases.has(k)) return; const c: Case = { cx, cz, fin, mailles: [], glows: [], plans: [], toits: [], coffrets: [], la: false, reste: 0 }, t = fin ? CASE_BATI : CASE_BATI * 4; this.cases.set(k, c); this.attente++;
    this.pool.ask(versFile({ t: 'bati', cx, cz, fin } as Omit<Demande, 'id'>), () => !this.vus.has(k) && this.vus.size ? Infinity : 0.3 + Math.hypot((cx + 0.5) * t - this.at[0]!, (cz + 0.5) * t - this.at[1]!) / 420, (r) => { this.attente--; if (this.cases.get(k) !== c) return; c.r = depuisFile(r) as Extract<Rendu, { t: 'bati' }>; this.echanger(); }, () => { this.attente--; if (this.cases.get(k) === c) this.cases.delete(k); });
  }
  /** grandes cases affichées en détail */ private detaillees = new Set<string>(); /** cases montées hors de l'image */ private preparees = 0; private tic = 0;
  private monter(k: string, c: Case, r: Extract<Rendu, { t: 'bati' }>, cachee: boolean) {
    if (this.cases.get(k) !== c) return; c.la = !cachee; c.cachee = cachee; c.reste = Math.ceil(r.panneaux.length / 2); const poser = (m: Mesh, ombre: boolean) => { c.mailles.push(m); if (c.cachee) m.setEnabled(false); else if (ombre) this.ombre(m, true); }; if (r.geo) { const b = new Builder(); Object.assign(b, { pos: r.geo.pos, nor: r.geo.nor, uv: r.geo.uv, tint: r.geo.tint, data: r.geo.data, idx: r.geo.idx }); const m = b.mesh('bati ' + k, this.scene, this.mat); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.isPickable = c.fin; poser(m, c.fin); }
    // une toile de seize panneaux pesait 8 Mo d'un coup : deux par étape, un demi-mégaoctet
    for (let i = 0; i < r.panneaux.length; i += 2) this.bat.envois.ajouter(5.3e5, () => { if (this.cases.get(k) !== c) return; c.reste--; const l = r.panneaux.slice(i, i + 2), b = new Builder(), m = signs(this.scene, this.air, b, l, 128 * l.length, 256); if (b.idx.length) { const s = b.mesh('mats ' + k, this.scene, this.mat); s.freezeWorldMatrix(); s.doNotSyncBoundingInfo = true; s.isPickable = false; poser(s, true); } m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; poser(m, false); }, 1, () => this.cases.get(k) === c);
    r.plans.forEach((p, i) => { c.plans.push(p.id); this.bat.ajouter(p, this.sol, [], r.coques[i], cachee); }); if (r.ouvrages.length) this.peaux?.ouvrir(k, r.ouvrages); c.toits = r.toits; c.coffrets = r.plans.flatMap((p) => p.objets.filter((o) => o.modele === 'armoire_electrique')); c.glows = r.glows;
  }
  /** Tout ce qu'elle montrera est sur la carte graphique, programme compilé. */
  private dessinable(c: Case) { return c.reste === 0 && c.mailles.every((m) => m.isReady(true)) && c.plans.every((p) => this.bat.dessinable(p)); }
  private montrer(c: Case) { c.la = true; c.cachee = c.prete = false; for (const m of c.mailles) { m.setEnabled(true); if (c.fin && m.name !== 'panneaux') this.ombre(m, true); } this.bat.montrer(c.plans); }
  /** Volumes lointains et bâtiments détaillés ne sont jamais montrés ensemble : murs confondus, donc scintillement. L'échange se fait d'un bloc, dans la même image, quand la suite est réellement dessinable : reçue ne suffit pas, ses maisons attendent encore leur envoi et leur quartier, et tout le village disparaissait entre-temps. */
  private echanger() {
    const fini = (k: string) => { const c = this.cases.get(k); return !!c && (c.la || !!c.prete); }, enfants = (cx: number, cz: number) => { const o: string[] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o.push(`f ${cx * 4 + i} ${cz * 4 + j}`); return o; };
    let change = false;
    // d'abord monter hors de l'image ce qui remplacera une case affichée
    for (const [k, c] of this.cases) if (c.r && !c.la && !c.cachee && this.vus.has(k)) { const r = c.r, occupe = c.fin ? this.cases.get(`s ${Math.floor(c.cx / 4)} ${Math.floor(c.cz / 4)}`)?.la : enfants(c.cx, c.cz).some((q) => this.cases.get(q)?.la); c.r = undefined; this.monter(k, c, r, !!occupe); change = true; }
    for (const c of this.cases.values()) if (c.cachee && !c.prete) c.prete = this.dessinable(c); // toutes interrogées : la question lance aussi la compilation
    for (const [k, c] of [...this.cases]) {
      const voulue = this.vus.has(k), mere = c.fin ? `s ${Math.floor(c.cx / 4)} ${Math.floor(c.cz / 4)}` : '';
      // plus voulue : elle reste à l'écran jusqu'à ce que sa remplaçante soit prête, puis s'en va ; hors de portée, elle part tout de suite
      if (!voulue) { const suite = c.fin ? this.vus.has(mere) ? [mere] : [] : enfants(c.cx, c.cz).filter((q) => this.vus.has(q)); if (!c.la && !c.r && !c.cachee) continue; if (!c.la || suite.every(fini)) { this.enlever(k, c); change = true; } }
    }
    for (const [k, c] of this.cases) {
      if (!c.cachee || !this.vus.has(k)) continue; const occupe = c.fin ? this.cases.get(`s ${Math.floor(c.cx / 4)} ${Math.floor(c.cz / 4)}`)?.la : enfants(c.cx, c.cz).some((q) => this.cases.get(q)?.la);
      if (!occupe) { this.montrer(c); change = true; }
    }
    this.preparees = 0; for (const c of this.cases.values()) if (c.cachee) this.preparees++;
    if (change) this.glows = [...this.cases.values()].flatMap((e) => (e.la ? e.glows : []));
  }
  coffrets() { return [...this.cases.values()].flatMap((c) => c.coffrets); }
  private enlever(k: string, c: Case) { this.peaux?.fermer(k); for (const m of c.mailles) { this.ombre(m, false); const t = m.name === 'panneaux' ? m.material : null; m.dispose(); t?.dispose(false, true); } for (const p of c.plans) this.bat.retirer(p); this.cases.delete(k); }
}

/** Part des arbres d'un bloc dessinée à une distance donnée ; au-delà, la canopée peinte prend le relais. */
const PART = [[380, 1], [640, 0.5], [1200, 0.2], [1700, 0.14], [3200, 0.09]] as const;
/** Part semée d'un bloc : jamais moins que ce que `part` affiche. */
const partSemee = (d: number) => (d < 660 ? 1 : d < 1220 ? 0.5 : 0.2);
const part = (d: number) => { let [a, u] = PART[0] as readonly [number, number]; if (d <= a) return 1; for (const [b, v] of PART) { if (d <= b) return u + ((v - u) * (d - a)) / Math.max(1, b - a); a = b; u = v; } return u; };

/** Vue du monde en service, pour le jeu. */
export async function createContinentView(scene: Scene, q: Quality): Promise<World> { const a = actif!; const c = await creerContinent(scene, q, a.octets, a.ox, a.oz, { teinte: [0.08, 0.11, 0.035] }); (globalThis as Record<string, unknown>)['__continent'] = c; (globalThis as Record<string, unknown>)['__gen'] = a.gen; return c.monde; }
export interface Continent { monde: World; relief: Relief; stats(): Record<string, number>; hauteur(x: number, z: number): number; pret(): boolean }
export async function creerContinent(scene: Scene, q: Quality, octets: Uint8Array, ox: number, oz: number, pre: { teinte: [number, number, number] }): Promise<Continent> {
  const air = new Air(); air.leger = q === 'bas'; air.noise = noiseTexture(scene); const mod = (a: number, b: number) => ((a % b) + b) % b; air.orig = [mod(ox * 0.8 + oz * 0.6, 16384), mod(oz * 0.8 - ox * 0.6, 10240), 0, 0]; air.pre = [...pre.teinte, 0];
  // un arbre sur dix à l'horizon : chaque bloc retient combien de troncs il porte
  const troncs = new Map<string, number>(), fils = navigator.hardwareConcurrency || 4, coeurs = fils >= 16 ? 6 : Math.max(1, Math.min(4, Math.floor(fils / 2) - 1));
  const pool = new Pool(q === 'bas' ? Math.min(2, coeurs) : coeurs, travailleur({ octets, ox, oz, soleil: [1, 0], leger: q === 'bas', loin: q === 'bas' ? 1.5 : q === 'moyen' ? 1.35 : 1.22 }), (r) => { if (r.t === 'arbres' && r.d.length) troncs.set(`foret ${Math.floor(r.d[0]! / 512)} ${Math.floor(r.d[2]! / 512)}`, (r as unknown as { troncs: number }).troncs); return r; }); pool.differe = true;
  // les fils de calcul lisent leur code et l'atlas pendant que les matières arrivent
  const sky = new Sky(scene, air), couches = loadLayers(scene, q); couches.catch(() => {}); // attendues à la fin : rien ne se dessine avant
  const mats = { sol: worldMaterial('continent sol', scene, air, 'SOL'), voie: worldMaterial('continent voie', scene, air, 'VOIE'), eau: worldMaterial('continent eau', scene, air, 'EAU') }, struct = worldMaterial('bati', scene, air, 'STRUCT'); mats.eau.backFaceCulling = false; mats.eau.disableDepthWrite = true; mats.voie.zOffset = -0.6; mats.voie.zOffsetUnits = -2;
  if (actif && actif.ox === ox && actif.oz === oz) service.trajets = new Trajets(pool);
  // juste après les collisions : le jeu interroge ce canton à chaque image
  if (actif && actif.ox === ox && actif.oz === oz) { const g = actif.gen; fabrique.canton = (i, j, recu, rate) => { const [x, z] = g.atlas.centre(i, j); pool.ask(versFile({ t: 'canton', i, j, cx: Math.floor((x - ox) / 256), cz: Math.floor((z - oz) / 256), size: 256 } as Omit<Demande, 'id'>), () => -5, (r) => { const d = depuisFile(r); if (d.t === 'canton') recu(d.c); }, undefined, rate); }; }
  if (actif && actif.ox === ox && actif.oz === oz) fabrique.collisions = (i, j) => new Promise<Collisions>((ok, non) => pool.ask(versFile({ t: 'collisions', i, j } as Omit<Demande, 'id'>), () => -10 + Math.min(4, pool.loin(i * 256 + 128, j * 256 + 128) / 250) /* le plus proche d'abord */, (r) => { const d = depuisFile(r); if (d.t === 'collisions') ok(d.c); }, undefined, non)); const poids = new Float64Array(NB);
  const relief = new Relief(scene, mats, pool, q), batis = Batiments.create(scene, air, q); batis.catch(() => {}); scene.environmentTexture = sky.env; scene.environmentIntensity = 1; scene.clearColor = new Color4(0.5, 0.6, 0.7, 1);
  const hauteur = (x: number, z: number) => relief.hauteur(x, z), forets = new Map<Mesh, number>(); let w: World | null = null, tic = 0;
  scene.onNewMeshAddedObservable.add((m) => { if (m.name.startsWith('foret ')) forets.set(m as Mesh, 0); }); scene.onMeshRemovedObservable.add((m) => { forets.delete(m as Mesh); });
  /** calque que seul l'œil voit : ni rétroviseurs ni reflets */ const LOINTAIN = 0x20000000; const eclaircir = (x: number, z: number) => { for (const [m, n0] of forets) { let n = n0; if (!n) { if (!m.hasThinInstances) continue; forets.set(m, n = m.thinInstanceCount); } const [, a, b] = m.name.split(' ').map(Number) as [number, number, number], d = Math.hypot(Math.max(a * 512 - x, 0, x - (a + 1) * 512), Math.max(b * 512 - z, 0, z - (b + 1) * 512)), t = troncs.get(m.name) ?? n, f = part(d), k = d < 380 ? n : Math.min(n, Math.ceil(t * f)); if (m.thinInstanceCount !== k) m.thinInstanceCount = Math.max(1, k); const M = d > 700 ? LOINTAIN : m.layerMask & ~LOINTAIN || 0x1fffffff; if (m.layerMask !== M) m.layerMask = M; } };
  const lieux = new SourceContinent(pool, (x, z) => { const y = hauteur(x, z); return Number.isNaN(y) ? 0 : y; }), [bat, habillage] = await Promise.all([batis, Habillage.create(scene, air, q, lieux)]); if (habillage) habillage.surOmbre = (m, on) => w?.cast(m, on);
  const cases = new Cases(scene, air, struct, pool, bat, (x, z) => { const y = hauteur(x, z); return Number.isNaN(y) ? 0 : y; }, (m, on) => w?.cast(m, on), q);
  if (habillage) habillage.murs = (x, z, r) => cases.murs(x, z, r);
  const pays: Pays = { sol: (x, z) => { const y = hauteur(x, z); return Number.isNaN(y) ? -1e4 : y; }, sousTerre: (x, y, z) => { if (!actif) return false; const r = nearestRoad(x, z, 9); return !!r?.sample.tunnel && y < r.sample.y + 7 && y > r.sample.y - 1; }, toits: () => cases.toits(), miroir: () => false, suivre: (x, y, z) => { pool.suivre(x, z); pool.vider(pool.allure > 0.1 ? 4 : 2.5); cases.suivre(x, z); bat.update(x, y, z); habillage?.update(x, y, z); if (w) w.glows = cases.glows; if (scene.activeCamera) scene.activeCamera.layerMask |= LOINTAIN; if (tic++ % 8 === 0) eclaircir(x, z); if (actif && tic % 30 === 2 && pool.allure < 0.3) void actif.preparer(x, z, 1500); if (actif && tic % 90 === 1) { actif.gen.atlas.poids(x + ox, z + oz, poids); const t = [0, 0, 0]; BIOMES.forEach((b, k) => { for (let e = 0; e < 3; e++) t[e]! += poids[k]! * MATIERES_SOL[b].pre[e]!; }); air.pre = [t[0]!, t[1]!, t[2]!, 0]; const c = [0, 0, 0, 0]; BIOMES.forEach((b, k) => { const M = MATIERES_SOL[b]; for (let e = 0; e < 3; e++) c[e]! += poids[k]! * M.roc[e]!; c[3]! += poids[k]! * Math.max(0, Math.min(1, (M.herbe - 0.45) * 2.5)); }); air.roc = c; } }, pret: () => cases.attente === 0 && bat.pret && (!habillage || (lieux.pret && habillage.pret)), avancement: () => { pool.vider(14); cases.suivre(relief.oeil[0], relief.oeil[2]); const [a, b] = relief.avancement(500), [d, e] = veg.avancement(300), [f, g] = cases.avancement(300); return { fait: a + d + f, total: b + e + g, quoi: a < b ? `Relief et routes, ${a} sur ${b}` : d < e ? `Forêts et bords de route, ${d} sur ${e}` : f < g ? `Maisons, ${f} sur ${g}` : 'Matières et lumière' }; }, liberer: () => { bat.liberer(); habillage?.dispose(); } };
  const bacVu = new BacsVue(scene, struct, loadPieces); // decor.glb n'arrive qu'à l'approche d'un quai
  const neant: Pick<Parties, 'lake' | 'ferry'> = { lake: { update: (y) => { const e = scene.getEngine(); air.screen = [e.getRenderWidth(), e.getRenderHeight(), 0, 0]; const c = scene.activeCamera, n = actif && c ? actif.niveau(c.globalPosition.x, c.globalPosition.z) : null; if (n !== null) air.screen[3] = Math.max(0, n - y); }, setQuality() {}, dispose() {}, loaded: true }, ferry: bacVu }, ponts = await PontVue.create(scene, struct, PONTS, air, q === 'bas'), layers = await couches; air.alb = layers.alb; air.nrm = layers.nrm;
  const veg = new Vegetation(scene, air, pool, q); veg.partDe = partSemee; w = new World(scene, q, air, sky, pool, relief, veg, neant.lake, new Rain(scene, air, q), new Post(scene, q), neant.ferry, ponts, voute(scene, air), pays);
  for (const m of [...veg.casters, ...ponts.meshes]) w.cast(m, true); bat.surOmbre = (m, on) => w!.cast(m, on); ponts.surOmbre = bacVu.surOmbre = bat.surOmbre; const monde = w; monde.coffrets = () => cases.coffrets();
  if (habillage) { habillage.surPieds = (l) => veg.fouler(l); monde.renverser = (x, z, vx, vz) => habillage.renverser(x, z, vx, vz); monde.decor = { retirer: (l, la) => habillage.retirer(l, la), viser: (o, d, max) => habillage.viser(o, d, max), toutRendre: () => habillage.toutRendre() }; atelierDecor.faire = (cle, teinte, dedans) => habillage.exemplaire(cle, teinte, dedans); monde.panneaux = () => habillage.panneaux(); const regler = monde.setQuality.bind(monde); monde.setQuality = (n) => { regler(n); habillage.setQuality(n); }; }
  return { monde, relief, hauteur, pret: () => pool.pending === 0 && cases.attente === 0 && bat.pret && (!habillage || (lieux.pret && habillage.pret)), stats: () => ({ ...Object.fromEntries(Object.entries(pool.temps).flatMap(([k, v]) => [[k + ' n', v.n], [k + ' calcul ms', Math.round(v.calcul)], [k + ' envoi ms', Math.round(v.envoi)], [k + ' pire envoi', Math.round(v.pire * 10) / 10]])), tuiles: relief.tiles, file: pool.pending, blocs: forets.size, arbres: [...forets.keys()].reduce((s, m) => s + (m.isEnabled() ? m.thinInstanceCount : 0), 0), triangles: Math.round(scene.getActiveIndices() / 3), dessins: scene.getActiveMeshes().length, maisonsTri: bat.stats().tri, ...Object.fromEntries(Object.entries(habillage?.stats() ?? {}).map(([k, v]) => ['habillage ' + k, Math.round(v)])) }) };
}
