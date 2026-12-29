/** Module roulant assemblé pièce par pièce. Reconstruit seulement ce que la révision a changé. */
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { PBRMaterial, RenderTargetTexture, Scene, ShaderMaterial, ShadowGenerator } from '@babylonjs/core';
import { casierDe, VOLUMES_COFFRE, type CleCasier, type VolumeCoffre, ZONE_LABEL, type Habitacle, type PosteGarniture, type Revetements, type ZoneRevetement, adaptationsDe, CHARNIERE, echappementDe, LIGNES, MOTEURS, COURSE, isCar, layoutOf, mecaDe, noeudCarrosserie, fixationsDe, type Carrosserie, type PlaceCarrosserie, modeleDe, overall, PEDALES, WALL, type Layout, type Mark, type ModuleEnt, type ModuleSpec, type Part, type Pose, type Slot, type Vec3 } from '@roader/content';
import type { Env, Pick, Quality } from '../api.ts';
import { ball, bounds, box, cyl, deform, deformer, lathe, merge, surf, tube, xf, type Etapes, type Grp, type Piece } from './geo.ts';
import { caisse, estCaisse, pont, ridelle, surFace, type Coque } from './coque.ts';
import { cabosser, formeVoiture, rayon, type Fn } from './formes.ts';
import { FACES, livSize, livUv, Livery, splitFaces } from './livree.ts';
import { LOOKS, metaOf, rainGlass, T, toles, type Hab, type Look, type Materials } from './matieres.ts';
import { HAYONS, niche, percer, trappe, TRAPPES, detacher, A_PART, COULISSE, essuies, formeModele, glb, INTERIEUR, niveau, OUVRE, pedales, PORTES_PIECE, pieces, RAYON, type Niveau } from './garage.ts';
import { PROCHE, volume } from './volume.ts';
import type { Library } from './models.ts';
import { Baie } from './moteur.ts';
import { etatGarniture, garniture, Poste, type Hote, revetement } from './poste.ts';

export interface Ctx { scene: Scene; mats: Materials; lib: Library; shadows: ShadowGenerator | null; quality: Quality; /** compteur : les ombres figées doivent être redessinées */ dirty: number; pivot(name: string, parent: TransformNode, p: Vec3): TransformNode }
export interface Motion { /** avertisseur tenu */ corne?: boolean; speed: number; steer: number; brake: boolean; /** marche arrière engagée */ recul?: boolean; /** gaz de 0 à 1, connu du seul poste local */ gaz?: number | undefined; lights: boolean; wheelSpin: number[]; wheelComp: number[]; /** rapport engagé par la physique, à partir de 1 */ rapport?: number }
export interface Lampe { p: Vec3; color: Vec3; power: number; range: number }
interface Roue { pivot: TransformNode; spin: TransformNode; fin: Mesh; loin: Mesh; steer: boolean; i: number; y: number; dir: number }
/** Ordre des pièces fixes et emplacement de restauration correspondant. */
/** Recul des rétroviseurs de côté, en mètres : à leur place de modèle, le montant du pare-brise les cachait au conducteur. */
const RECUL: Record<string, { G?: number; D?: number }> = { origine: { D: 0.2 }, pickup: { G: 0.1, D: 0.2 }, bus: { G: 0.15, D: 0.2 }, sport: { D: 0.2 }, camion: { D: 0.2 } };
const FIXE: [string, Slot | null][] = [['caisse', null], ['aileG', 'aileG'], ['aileD', 'aileD'], ['toit', 'toit'], ['face_avant', null], ['pareChocs', 'pareChocs'], ['pareChocs_arriere', 'pareChocs'], ['elargisseur_AVG', 'aileG'], ['elargisseur_AVD', 'aileD'], ['elargisseur_ARG', null], ['elargisseur_ARD', null], ['feux_arriere', null], ['clignotants', null], ['chassis', null], ['plancher', null], ['plaque', null], ['vitres', null], ['retro_G', null], ['retro_D', null], ['roue_secours', 'roues']];
/** Pièces qu'on ne voit jamais assis à bord : versées à part en « bas », et cachées tant que l'œil est dans la cabine. */
const DEHORS = /^(chassis|roue_secours|phares_(rondes|carrees)|pareChocs|pareChocs_arriere|feux_arriere|clignotants|elargisseur_\w+|plaque)$/;
/** Nœuds articulés : leur ombre allégée doit bouger avec eux. */
const ARTICULE = /^(porte|porte_\w+|cellule_porte_\w+|capot|store-deploye|toile|mat|voile|rampes|rampe_\w+|hayon|trappe_gants|portillon|abattant|comptoir)$/;
const FINI = { email: { r: 0.32, m: 0 }, nacre: { r: 0.3, m: 0.35 }, alu: { r: 0.36, m: 0.85 }, satin: { r: 0.6, m: 0 }, mat: { r: 0.95, m: 0 } } as const;
const BOIS = new Set(['bois', 'bois_clair', 'paroi', 'plafond', 'parquet']);

type Usure = (mat: string) => number;
/** attente la plus longue, en ms, avant de montrer un véhicule refait : pour l'œil du joueur, puis pour ses rétroviseurs */
const PATIENCE = 12_000, REFLETS = 1500;
/** Maillage retouchable en place : son usure, les matières qui se bossellent, son décalage dans le véhicule. */
interface Vif { m: Mesh; cond: Usure; bosse: ((mat: string) => boolean) | null; off: Vec3 }
/** Pièce peinte versée dans un maillage commun ; `lisse` : jamais bosselée. */
interface Morceau { g: Grp[]; slot: Slot | null; color: string | null; lisse?: boolean; dehors?: boolean }
/** Tout ce qu'une construction remplit, à neuf. */
const vierge = () => ({ meshes: [] as Mesh[], glass: [] as Mesh[], cabin: [] as Mesh[], wheels: [] as Roue[], curtains: [], deploy: [], battants: [], portieres: [], solidIn: [] as Mesh[], wipers: [] as TransformNode[], seats: [] as Mesh[], needles: [] as TransformNode[], pedales: [] as TransformNode[], prises: [] as Mesh[], vifs: [] as Vif[], porte: null, capot: null, marche: null, windshield: null, puits: null, volant: null, pivots: null, cockpitParts: new Map(), glaces: new Map(), vitres: [], levier: null, ligne: null, dehors: [] as Mesh[], tenants: [] as Mesh[], volumes: [] as Mesh[], roue: null, tige: null, trappeN: null, creuxN: null, creux: null, hayonN: null });
/** Ce sommet peut-il bouger sous cette marque ? */
function pres(m: Mark, s: ModuleSpec, x: number, y: number, z: number): boolean { const lat = m.side === 'gauche' || m.side === 'droite', R = rayon(m), u = lat ? z : x; if (Math.abs(u - m.at) > R || Math.abs(y - m.y) > R * 0.8) return false; return (lat ? x : z) * (m.side === 'gauche' || m.side === 'arriere' ? -1 : 1) >= (lat ? s.wid : s.len) / 2 - 0.34; }

/** Bout de la tige du levier, et sa direction. */
function tigeDe(l: Grp[]): { p: Vec3; dir: Vec3 } {
  const P: Vec3[] = []; for (const g of l) if (g.mat === 'chrome') for (let i = 0; i < g.pos.length; i += 3) P.push([g.pos[i]!, g.pos[i + 1]!, g.pos[i + 2]!]); if (!P.length) return { p: bounds(l).max as Vec3, dir: [0, 1, 0] };
  const h = Math.max(...P.map((q) => q[1])), b = Math.min(...P.map((q) => q[1])), moy = (y: number, e: number): Vec3 => { const k = P.filter((q) => Math.abs(q[1] - y) <= e), n = k.length || 1; return [0, 1, 2].map((i) => k.reduce((a, q) => a + q[i]!, 0) / n) as Vec3; }, p = moy(h, 0.012), q = moy(b, (h - b) * 0.45), d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]] as Vec3, n = Math.hypot(...d) || 1; return { p: [p[0], h - 0.012, p[2]], dir: [d[0] / n, d[1] / n, d[2] / n] };
}
/** Le levier sans son pommeau d'origine : la tige et le soufflet restent. */
const sansPommeau = (l: Grp[], haut: number): Grp[] => l.map((g) => { if (g.mat === 'chrome' || g.mat === 'caoutchouc') return g; const idx: number[] = []; for (let i = 0; i < g.idx.length; i += 3) if (Math.min(...[0, 1, 2].map((k) => g.pos[g.idx[i + k]! * 3 + 1]!)) < haut - 0.03) idx.push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!); return { ...g, idx }; });

/** Matière d'origine des parois plates, pour les échantillons. */
const PLAT: Partial<Record<PosteGarniture | ZoneRevetement, string>> = { tapis: 'habitacle', ciel: 'habitacle_clair', mur: 'paroi', soubassement: 'bois_clair', sol: 'parquet', plafond: 'plafond' };
export class ModuleView {
  readonly root: TransformNode; ent!: ModuleEnt; lay!: Layout; meshes: Mesh[] = []; private cabin: Mesh[] = []; private glass: Mesh[] = []; private wheels: Roue[] = []; private geoKey = ''; private livKey = ''; livery: Livery | null = null; paint: PBRMaterial | null = null;
  private capot: TransformNode | null = null; private baie: Baie | null = null; private porte: TransformNode | null = null; private marche: TransformNode | null = null; private doorA = 0; /** vitres des portières : maillage, bas de la glace, ouverture de 0 à 1 */ private vitres: { m: Mesh; k: 'vitreG' | 'vitreD'; bas: Vec3 }[] = []; private levier: TransformNode | null = null; private rapport = 0; private lev: [number, number] = [0, 0]; private vitreA = { vitreG: 0, vitreD: 0 }; /** la plus ouverte des deux, pour le son et le vent */ get fenetre() { return Math.max(this.vitreA.vitreG, this.vitreA.vitreD); } private curA = 0; private depA = 0; private curtains: { m: Mesh; w: number; z: number; k: number; face: string }[] = []; private deploy: ((t: number) => void)[] = []; /** portes commandées par l'état du véhicule */ private battants: { n: TransformNode; a: number }[] = []; /** portières de la cabine, et temps écoulé depuis qu'on les a tirées */ private portieres: { n: TransformNode; k: number }[] = []; private tirees = { G: 9, D: 9 }; coque: Coque | null = null;
  motion: Motion = { speed: 0, steer: 0, brake: false, lights: false, wheelSpin: [], wheelComp: [] }; private blinkT = 0; private blink = 0; /** clignotants allumés, pour le son du relais */ get cligne() { return Math.abs(this.blinkT) > 0.6; } amb = 1; private solidIn: Mesh[] = []; inside = false; windshield: Mesh | null = null; rain: ShaderMaterial | null = null; wipers: TransformNode[] = []; wipe = 0; dirt = 0.2; /** saleté de fond, que la pluie n'enlève pas toute */ private fond = 0.2; private coule = 0; private buee = 0; private attente = 0; /** essuie-glaces en marche : 0 arrêtés, sinon balayages par seconde */ balais = 0; /** moteur en marche : il désembue */ tiede = false; /** réglage du joueur */ vivant = true; seats: Mesh[] = []; cockpitParts = new Map<string, { groups: Grp[]; pivot: Vec3 }>(); born = false; rust = 0;
  constructor(private c: Ctx, id: string) { this.root = new TransformNode('module-' + id, c.scene); this.root.rotationQuaternion = Quaternion.Identity(); }

  set(e: ModuleEnt) {
    const first = !this.born; this.ent = e; this.lay = layoutOf(e.spec); const wear = Math.round((1 - overall(e.parts)) * 20) / 20; this.rust = wear; this.fond = Math.min(0.55, 0.12 + wear * 0.35 + Math.min(0.15, e.km / 4000)); if (first) this.dirt = this.fond;
    this.paint ??= this.c.mats.make('peinture-' + e.id, this.c.mats.vierge);
    if (isCar(e.spec.kind)) { this.baie ??= new Baie(this.c, { root: this.root, meshes: [], hinge: () => this.capot, repere: (x, y, z) => this.forme?.ext(x, y, z) ?? [x, y, z], sx: () => this.forme?.sx ?? 1, moteur: () => (this.ent.spec.modele ? modeleDe(this.ent.spec.modele).moteurEn : null) }); this.baie.vers(this.meshes); this.baie.set(e); }
    this.varnish(); if (first) { this.born = true; this.gantsA = e.state.gants ? 1 : 0; this.coffreA = e.state.coffre ? 1 : 0; this.ouvrirCasiers(); this.doorA = e.state.door ? 1 : 0; this.curA = e.state.curtain ? 1 : 0; this.depA = e.state.deployed ? 1 : 0; this.vitreA.vitreG = e.state.vitreG ? 1 : 0; this.vitreA.vitreD = e.state.vitreD ? 1 : 0; }
  }
  /** Ce qui oblige à refaire les maillages. L'usure n'y entre que par les seuils où une pièce change de modèle. */
  private structure(): string { const e = this.ent, { paint, roues: _r, ...dims } = e.spec, p = e.parts, ci = this.cond('interieur'), cs = p.siege?.cond ?? 1; return JSON.stringify([dims, dims.modele && [this.fin, paint.base], dims.carrosserie && this.fin, paint.roof, paint.finish, Object.entries(p).map(([k, v]) => [k, v!.color]), !!e.tow, e.meca?.moteur?.cle, this.leger, cs < 0.32, cs < 0.5, 0.35 + 0.65 * overall(p) < 0.6, ci < 0.45, ci > 0.55, ci > 0.75, e.habitacle?.garnitures, e.revetements, !!e.habitacle?.pieces?.pommeau]); }
  private peinture(): string { const s = this.ent.spec; return JSON.stringify([s.paint, s.kind, s.len, s.wid, s.hei, livSize(this.c.quality)]); }

  // ------------------------------------------------------------------ travail étalé sur plusieurs images
  /** Le véhicule affiché : la version en préparation en hérite, et y lit l'état du moment. */
  private vrai: ModuleView = this; private corps!: TransformNode; private travail: Etapes | null = null; private rebut: { corps: TransformNode; l: Mesh[] }[] = []; private marquees: Mark[] = []; private marqKey = '[]'; private usee: ModuleEnt | null = null; private vifs: Vif[] = []; private pivots: Vector4 | null = null;
  /** Travail en cours, sinon le plus urgent : construire, puis marques, usure, et enfin jeter l'ancien. */
  private suite(): Etapes | null {
    if (this.travail) return this.travail; if (!this.ent || this.attend()) return null;
    if (this.vue !== this.ent) { if (this.structure() !== this.geoKey || this.peinture() !== this.livKey) return this.travail = this.refaire(); if (this.chausse() !== this.roueKey) return this.travail = this.chausser(); if (JSON.stringify(this.ent.marks) !== this.marqKey) return this.travail = this.bosseler(); if (this.usee !== this.ent) return this.travail = this.user(); this.vue = this.ent; }
    return this.rebut.length ? this.travail = this.jeter() : null;
  }
  private vue: ModuleEnt | null = null; private fin: Niveau = 1; private stock = new Map<string, Piece>(); private jantes = new Map<string, Piece>(); private monture = new Map<string, Piece>();
  /** Un modèle du garage attend ses fichiers ; ce qui est affiché reste en place. */
  private attend(): boolean { const k = this.ent.spec.modele; if (this.vue === this.ent || !this.fourni) return false; const a = k ? glb(modeleDe(k).fichier, this.fin) : null, b = glb('roues', this.fin), c = this.pieces ? glb('carrosserie', this.fin) : null; return a === undefined || b === undefined || c === undefined; }
  /** Pièces de carrosserie au choix, ou rien. */ private get pieces() { const c = this.ent.spec.carrosserie; return c && Object.keys(c).length ? c : null; }
  /** Une partie du véhicule vient d'un fichier du garage, en trois finesses. */ private get fourni() { const s = this.ent.spec; return !!(s.modele || s.roues || this.pieces); }
  /** Réserve de pièces : celles du modèle, sinon la bibliothèque commune. */
  private get source(): { get(n: string): Piece | null; has(n: string): boolean } { const s = this.stock; return this.ent.spec.modele ? { get: (n) => s.get(n) ?? null, has: (n) => s.has(n) } : this.c.lib; }
  private *garnir(roues = false): Etapes { const { modele: k, roues: r } = this.ent.spec, m = k ? modeleDe(k) : null, eq = this.pieces; if (eq && !roues) { const c = glb('carrosserie', this.fin), l = Object.entries(eq).map(([p, q]) => noeudCarrosserie(p as PlaceCarrosserie, q!)); if (c) this.monture = yield* pieces(c, (n) => l.includes(n)); } if (!m && !r) return; const a = m && !roues ? glb(m.fichier, this.fin) : null, b = glb('roues', this.fin), v = r ? `roue_${r.cle}` : m!.roue; if (a) this.stock = yield* pieces(a); if (b) this.jantes = yield* pieces(b, (n) => n === v || !r && n === m?.enjoliveur); }
  /** Ce que portent les moyeux : le changer ne refait que les roues, pas la caisse. */
  private chausse(): string { return JSON.stringify([this.ent.spec.roues, this.cond('roues') < 0.45, this.ent.spec.roues && this.fin]); } private roueKey = '';
  /** Avance d'une étape ; faux s'il n'y a plus rien à faire. */
  avancer(presse = this.presse): boolean { const t = this.suite(); if (!t) return false; const av = this.presse; this.presse = presse; try { if (t.next().done) this.travail = null; } finally { this.presse = av; } return true; }
  finir() { this.presse = true; while (this.avancer()); this.presse = false; } private presse = false; get aJour() { return !this.travail && this.vue === this.ent && !this.rebut.length; }
  /**
   * Chaque pièce neuve a ses programmes avant l'échange, sinon elle manquerait à l'image. Une vérification par image, jusqu'à ce que tout soit prêt pour
   * l'œil du joueur : compter les images ne suffit pas, une machine chargée n'en avait pas fini au bout de 90. Puis les rétroviseurs, sans les attendre longtemps.
   */
  private *attendre(neufs: Mesh[], anciens: Mesh[]): Etapes {
    const s = this.c.scene, e = s.getEngine(), t0 = performance.now(); let t1 = 0;
    const prets = (l: Mesh[], passage: number) => { const avant = e.currentRenderPassId; e.currentRenderPassId = passage; let ok = true; try { for (const m of l) if (!m.isDisposed() && !m.isReady(true)) ok = false; } finally { e.currentRenderPassId = avant; } return ok; };
    while (!this.presse && performance.now() - t0 < PATIENCE) {
      const c = s.activeCamera; let ok = !c || prets(neufs, c.renderPassId);
      if (ok) { t1 ||= performance.now(); if (performance.now() - t1 > REFLETS) return; for (const t of s.textures as RenderTargetTexture[]) if (t.isRenderTarget && t.name.startsWith('retro-')) { const k = t.renderPassId, vus = new Set(anciens.filter((m) => !m.isDisposed() && m.subMeshes?.some((q) => q._getDrawWrapper(k)?.effect)).map((m) => m.name)); if (vus.size && !prets(neufs.filter((m) => vus.has(m.name)), k)) ok = false; } }
      if (ok) return; this.c.mats.envoi += 1e6; yield;
    }
  }
  /** Construit une version neuve sous un nœud caché, puis l'échange d'un coup avec l'ancienne. */
  private *refaire(): Etapes {
    const e = this.ent, geo = this.structure(), liv = this.peinture(), roue = this.chausse(), marques = structuredClone(e.marks), n = Object.create(this) as ModuleView, dit = (o: number) => { this.c.mats.envoi += o; }; let pret = false;
    Object.assign(n, vierge(), { ent: e, lay: layoutOf(e.spec), corps: new TransformNode('corps', this.c.scene), marquees: marques }); n.corps.parent = this.root; n.corps.setEnabled(false);
    try {
      if (liv !== this.livKey) { n.livery = new Livery(this.c.scene, e.spec, this.c.quality); yield* n.livery.peindre(e.spec, marques, dit); }
      if (geo !== this.geoKey) { yield* n.garnir(); if (isCar(e.spec.kind)) yield* n.car(); else if (e.spec.modele) yield* n.remorqueModele(); else yield* n.trailer(); yield; yield* n.roues(); yield* n.ombrer(); n.stock = n.jantes = new Map(); for (const m of n.meshes) this.fix(m); yield;
        yield* this.attendre([...n.meshes, ...n.glass], [...this.meshes, ...this.glass]); }
      pret = true;
    } finally { if (!pret) { for (const m of [...n.meshes, ...n.glass, ...n.volumes]) { this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } n.corps.dispose(); if (n.livery !== this.livery) n.livery?.dispose(); } }
    // livrée et tôle changent à la même image : peinte aux nouvelles cotes sur l'ancienne coque, la bande sauterait
    if (liv !== this.livKey) { const vieille = this.livery; this.livery = n.livery; this.livKey = liv; this.c.mats.livrer(this.paint!, n.livery!.tex); vieille?.dispose(); }
    if (geo === this.geoKey) { n.corps.dispose(); this.c.dirty++; return; }
    const vieux = this.corps as TransformNode | undefined; if (vieux) { vieux.setEnabled(false); this.rebut.push({ corps: vieux, l: [...this.meshes, ...this.glass, ...this.volumes] }); }
    const T = this as unknown as Record<string, unknown>, N = n as unknown as Record<string, unknown>; for (const k of [...Object.keys(vierge()), 'corps', 'coque', 'forme', 'centre', 'marquees']) T[k] = N[k]; this.ouvrirCasiers();
    this.marqKey = JSON.stringify(marques); this.usee = null; this.geoKey = geo; this.roueKey = roue; if (this.rain && this.pivots) { this.rain.setVector4('pivots', this.pivots); this.rain.setFloat('bras', 0.56 * (this.forme?.sx ?? 1)); }
    { const { paint, ...d } = e.spec; void paint; this.poste = JSON.stringify(d); } this.corps.setEnabled(true); this.version++; this.built = true; this.pose(); this.applyAmb(); this.habiller(); this.baie?.vers(this.meshes); this.baie?.perdu(); this.c.dirty++;
  }
  /** Photo : des roues du catalogue au plus fin, sauf sur petite machine. */ soigner() { if (!this.ent.spec.modele && this.c.quality !== 'bas') this.fin = 0; }
  /** Une roue seule, pour sa photo : le modèle détaillé, son centre et son rayon dans le repère du véhicule. */
  roueSeule(): { m: Mesh; p: Vec3; r: number } | null { const w = this.wheels[0], l = this.lay.wheels[0]; if (!w || !l) return null; w.fin.setEnabled(true); w.fin.isVisible = true; w.loin.setEnabled(false); return { m: w.fin, p: [l.x, l.r, l.z], r: l.r }; }
  /** Une pièce de carrosserie seule, pour sa photo ; les phares vont par un. */
  pieceSeule(place: PlaceCarrosserie): { m: Mesh; c: Vec3; s: Vec3 } | null {
    const cle = this.ent.spec.carrosserie?.[place], c = cle && glb('carrosserie', this.fin); if (!c) return null; const n = noeudCarrosserie(place, cle), it = pieces(c, (q) => q === n); let e = it.next(); while (!e.done) e = it.next(); const p = e.value.get(n); if (!p) return null;
    const g = p.groups.map((q) => (q.mat === 'feu_orange' ? { ...q, mat: 'optique_jaune' } : q)), b = bounds(g), P = this.ent.spec.paint, f = FINI[P.finish];
    const m = this.c.mats.mesh('piece-seule', g, { cond: 1, look: (k) => (k === 'peinture' ? { ...LOOKS.peinture!, t: T.patine, c: P.base, r: f.r, m: f.m } : k === 'optique' ? { ...LOOKS.optique!, e: 0.6 } : null) });
    return { m, c: [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2], s: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] };
  }
  /** Un morceau d'intérieur seul, pour sa photo : la pièce de ce véhicule-ci, ou un carré de paroi. */
  echantillon(ou: PosteGarniture | ZoneRevetement, cle: string | null): { m: Mesh; c: Vec3; s: Vec3 } {
    const S = this.source, plat = PLAT[ou], nom = ou === 'siege' ? ['siege_av', 'banquette_av'] : ou === 'volant' ? ['volant'] : ou === 'planche' ? ['tableau_de_bord'] : ou === 'porte' ? ['garniture_porte_G', 'garniture_porte'] : [], p = nom.map((n) => S.get(n)).find((q) => q) ?? nom.map((n) => this.c.lib.get(n)).find((q) => q) /* une cabine aux pièces nommées autrement : la pièce courante, sinon l'échantillon serait gris */, g = p?.groups ?? [box(plat ?? (ou === 'siege' || ou === 'porte' ? 'velours' : ou === 'volant' ? 'noir' : 'habitacle'), [0.8, 0.8, 0.05], [0, 0, 0], 0.012)], b = bounds(g);
    const paroi = Object.hasOwn(ZONE_LABEL, ou), h = paroi ? undefined : { garnitures: cle ? { [ou]: cle } : {} } as Habitacle, r = paroi && cle ? { [ou]: cle } as Revetements : undefined;
    const m = this.c.mats.mesh('echantillon', g, { cond: (q) => (r ? revetement(r, q)?.etat : h && garniture(h, ou as PosteGarniture, q) ? etatGarniture(h, ou as PosteGarniture) : null) ?? 0.95, look: (q) => (r ? revetement(r, q) : h ? garniture(h, ou as PosteGarniture, q) : null) });
    return { m, c: [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2], s: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] };
  }
  /** Des roues neuves se préparent cachées, puis remplacent les anciennes à la même image. */
  private *chausser(): Etapes {
    const cle = this.chausse(), n = Object.create(this) as ModuleView; let pret = false; Object.assign(n, vierge(), { ent: this.ent, lay: this.lay, corps: new TransformNode('roues', this.c.scene) }); n.corps.parent = this.corps; n.corps.setEnabled(false);
    try {
      yield* n.garnir(true); yield* n.roues(); n.jantes = new Map(); for (const m of n.meshes) this.fix(m);
      yield* this.attendre(n.meshes, this.wheels.flatMap((w) => [w.fin, w.loin]));
      pret = true;
    } finally { if (!pret) { for (const m of n.meshes) { this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } n.corps.dispose(); } }
    const vieux = new Set<Mesh>(this.wheels.flatMap((w) => [w.fin, w.loin])); for (const m of vieux) { this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } for (const w of this.wheels) w.pivot.dispose();
    this.meshes = [...this.meshes.filter((m) => !vieux.has(m)), ...n.meshes]; this.vifs = [...this.vifs.filter((v) => !vieux.has(v.m)), ...n.vifs]; this.wheels = n.wheels; this.roueKey = cle; n.corps.setEnabled(true); this.usee = null; this.applyAmb(); this.c.dirty++;
  }
  /** Bosses nouvelles ou redressées : seuls les sommets à portée repartent de la tôle droite. */
  private *bosseler(): Etapes {
    const e = this.ent, neuves = structuredClone(e.marks), cle = (m: Mark) => JSON.stringify([m.id, m.side, m.at, m.y, m.force]), avant = new Set(this.marquees.map(cle)), apres = new Set(neuves.map(cle)), change = [...this.marquees.filter((m) => !apres.has(cle(m))), ...neuves.filter((m) => !avant.has(cle(m)))];
    this.marquees = neuves; this.marqKey = JSON.stringify(neuves); if (!change.length) return;
    for (const v of this.vifs) {
      if (!v.bosse || v.m.isDisposed()) continue; const t = toles.get(v.m)!, o = v.off;
      for (const p of t.plages) {
        if (!v.bosse(p.mat)) continue; const P0 = t.P0 ?? t.P; let a = -1, b = -1;
        const envoyer = () => { if (a < 0) return; t.P.set(t.P0!.subarray(a * 3, b * 3), a * 3); t.N.set(t.N0!.subarray(a * 3, b * 3), a * 3); cabosser(t.P, t.N, a, b, o, e.spec, neuves); this.c.mats.retoucher(v.m, 'position', t.P, a, b); this.c.mats.retoucher(v.m, 'normal', t.N, a, b); a = -1; };
        for (let i = p.i0; i < p.i1; i++) {
          if ((i - p.i0) % 6000 === 5999 && a < 0) yield; let pris = false; for (const m of change) if (pres(m, e.spec, P0[i * 3]! + o[0], P0[i * 3 + 1]! + o[1], P0[i * 3 + 2]! + o[2])) { pris = true; break; } if (!pris) continue;
          t.P0 ??= t.P.slice(); t.N0 ??= t.N.slice(); if (a >= 0 && i - b > 96) envoyer(); if (a < 0) a = i; b = i + 1;
        }
        envoyer();
      }
      yield;
    }
    this.c.dirty++; if (this.livery) yield* this.livery.tacher(neuves, change, (o) => { this.c.mats.envoi += o; });
  }
  /** Ligne d'échappement : `null` quand elle est démontée, et sans objet pour un moteur électrique. */ private ligne: Mesh | null = null;
  private montrerLigne() { const m = this.ligne; if (!m || m.isDisposed()) return; const k = mecaDe(this.vrai.ent), on = !!echappementDe(k) && !(k.moteur && MOTEURS[k.moteur.cle].energie === 'electrique'); if (m.isEnabled(false) !== on) { m.setEnabled(on); this.c.dirty++; } }
  /** Usure : réécrite dans les seules pièces dont l'état a vraiment changé. */
  private *user(): Etapes {
    this.usee = this.ent; this.montrerLigne();
    for (const v of this.vifs) { const t = toles.get(v.m); if (!t || v.m.isDisposed()) continue;
      for (const p of t.plages) { const c = v.cond(p.mat); if (Math.abs(c - p.cond) < 0.012) continue; p.cond = c; for (let i = p.i0; i < p.i1; i++) t.M[i * 4 + 2] = c; for (let i = p.i0; i < p.i1; i += 20000) { this.c.mats.retoucher(v.m, 'aMat', t.M, i, Math.min(p.i1, i + 20000)); yield; } } }
  }
  /** L'ancien véhicule, déjà caché, s'efface par petits lots. */
  private *jeter(): Etapes { while (this.rebut.length) { const r = this.rebut[0]!; while (r.l.length) { for (const m of r.l.splice(-3)) { this.c.shadows?.removeShadowCaster(m, false); if (!m.isDisposed()) m.dispose(); } this.c.mats.envoi += 6e5; /* libérer coûte aussi : un lot par image */ yield; } r.corps.dispose(); this.rebut.shift(); yield; } }
  /** « bas » : l'ombre vient de volumes simplifiés, et le dehors s'efface vu de la cabine. */
  private get leger() { return this.c.quality === 'bas'; } private dehors: Mesh[] = []; private tenants: Mesh[] = []; private volumes: Mesh[] = [];
  private porter(m: Mesh, dedans = false) { if (!dedans) this.tenants.push(m); if (!this.leger) { PROCHE.set(m, true); this.c.shadows?.addShadowCaster(m, false); } }
  /** Une ombre pour tout ce qui est fixe, une par pièce articulée : quelques milliers de triangles au lieu de cent mille. */
  private *ombrer(): Etapes {
    const l = new Map<TransformNode, { m: Mesh; M: Matrix }[]>(), loc = (n: TransformNode) => Matrix.Compose(n.scaling, n.rotationQuaternion ?? Quaternion.RotationYawPitchRoll(n.rotation.y, n.rotation.x, n.rotation.z), n.position);
    for (const m of this.tenants) { let M = loc(m), p = m.parent as TransformNode; while (p !== this.corps && !ARTICULE.test(p.name)) { M = M.multiply(loc(p)); p = p.parent as TransformNode; } let q = l.get(p); if (!q) l.set(p, q = []); q.push({ m, M }); }
    this.tenants = []; for (const [n, q] of l) { const m = yield* volume(this.c.scene, q); if (!m) continue; m.parent = n; this.c.mats.envoi += m.getTotalVertices() * 24; this.volumes.push(m); if (!this.leger) PROCHE.set(m, false); this.c.shadows?.addShadowCaster(m, false); yield; }
  }
  /** Un vernis net réservé aux qualités hautes et aux tôles entretenues. */
  private varnish() { const m = this.paint; if (!m || !this.ent) return; const f = this.ent.spec.paint.finish, on = this.c.mats.famille === 'haut', net = f !== 'satin' && overall(this.ent.parts) > 0.5; /* jamais éteint en cours de route : le nuanceur se recompilerait et la caisse disparaîtrait un instant */ if (m.clearCoat.isEnabled !== on) m.clearCoat.isEnabled = on; if (on) { m.clearCoat.intensity = net ? 0.55 : 0; m.clearCoat.roughness = 0.08; } }
  /** Usure lue au moment voulu, pour pouvoir la réécrire sans refaire la pièce. */
  private vive(q: Slot | null, f: (c: number) => number = (c) => c): Usure { const v = this.vrai; return () => f(v.cond(q)); }
  private cond(q: Slot | null): number { const p = this.ent.parts, v = Object.values(p) as Part[]; return q && p[q] ? p[q]!.cond : v.length ? v.reduce((a, b) => a + b.cond, 0) / v.length : 1; }
  private clear() { this.habit?.dispose(this.corps ? this.hote() : null); this.habit = null; this.travail?.return(); this.travail = null; for (const m of [...this.meshes, ...this.glass, ...this.volumes, ...this.rebut.flatMap((r) => r.l)]) { this.c.shadows?.removeShadowCaster(m, false); if (!m.isDisposed()) m.dispose(); } for (const r of this.rebut) r.corps.dispose(); this.rebut = []; (this.corps as TransformNode | undefined)?.dispose(); (this as unknown as { corps?: TransformNode }).corps = undefined; Object.assign(this, vierge()); this.vue = null; this.c.dirty++; }
  private node(name: string, p: Vec3, parent: TransformNode = this.corps) { const n = new TransformNode(name, this.c.scene); n.parent = parent; n.position.set(...p); n.metadata = { propre: true }; return n; }
  private *add(name: string, groups: Grp[], o: { parent?: TransformNode; pick?: Pick | null; cond?: number | Usure; bosse?: boolean; paint?: boolean; look?: (m: string) => Partial<Look> | null; off?: Vec3; cabin?: boolean; inside?: boolean; shadow?: boolean } = {}): Etapes<Mesh | null> {
    const solid = groups.filter((g) => g.mat !== 'verre' && g.idx.length); let out: Mesh | null = null; const P = this.ent.spec.paint, f = FINI[P.finish], pick: Pick | null = o.pick === undefined ? { t: 'module', module: this.ent.id } : o.pick;
    const cond = o.cond, vif = typeof cond === 'function', reg = (m: Mesh) => { m.parent = o.parent ?? this.corps; if (typeof cond === 'function') this.vifs.push({ m, cond, bosse: o.bosse ? () => true : null, off }); const k = metaOf(m); if (pick) k.pick = pick; else m.isPickable = false; k.hab!.pivot = o.off ?? [0, 0, 0]; this.meshes.push(m); if (o.cabin) this.cabin.push(m); if (o.inside) this.solidIn.push(m); if (o.shadow !== false) this.porter(m, o.cabin || o.inside); return m; };
    const look = (m: string): Partial<Look> | null => o.look?.(m) ?? (m === 'habitacle' && this.ent.spec.modele ? { c: P.base } : null) ?? (m === 'peinture_toit' ? { c: P.roof, r: f.r + 0.06, m: f.m } : m === 'peinture' ? { r: f.r, m: f.m } : null);
    const pa = o.paint ? solid.filter((g) => g.mat === 'peinture') : [], rest = o.paint ? solid.filter((g) => g.mat !== 'peinture') : solid, off = o.off ?? [0, 0, 0];
    if (rest.length) { const m = yield* this.c.mats.mailler(name, merge(rest), { look, vif, ...(cond === undefined ? {} : { cond }) }); out = reg(m); if (o.bosse) this.creuser(m, off, () => true); yield; }
    if (pa.length) { const s = splitFaces(merge(pa)[0]!), plan = this.livery!.plan; yield; const m = yield* this.c.mats.mailler(name + '-peinture', [s.g], { look, vif, ...(cond === undefined ? {} : { cond }), mat: this.paint!, uv: (g, i) => livUv(plan, FACES[s.face[i]!]!, g.pos[i * 3]! + off[0], g.pos[i * 3 + 1]! + off[1], g.pos[i * 3 + 2]! + off[2]) }); out = reg(m); if (o.bosse) this.creuser(m, off, () => true); yield; }
    const gl = groups.filter((g) => g.mat === 'verre' && g.idx.length); if (gl.length) { const m = yield* this.c.mats.mailler(name + '-verre', merge(gl), { mat: this.c.mats.glass }); m.parent = o.parent ?? this.corps; if (pick) metaOf(m).pick = pick; else m.isPickable = false; m.receiveShadows = false; this.glass.push(m); }
    return out;
  }
  /** Pose les bosses présentes dès la naissance, en gardant la tôle droite de côté. */
  private creuser(m: Mesh, off: Vec3, bosse: (mat: string) => boolean) {
    const t = toles.get(m); if (!t || !this.marquees.length) return; const s = this.ent.spec, touche = (p: { i0: number; i1: number }) => { for (let i = p.i0; i < p.i1; i++) for (const q of this.marquees) if (pres(q, s, t.P[i * 3]! + off[0], t.P[i * 3 + 1]! + off[1], t.P[i * 3 + 2]! + off[2])) return true; return false; }, l = t.plages.filter((p) => bosse(p.mat) && touche(p)); if (!l.length) return;
    t.P0 = t.P.slice(); t.N0 = t.N.slice(); for (const p of l) { cabosser(t.P, t.N, p.i0, p.i1, off, s, this.marquees); this.c.mats.retoucher(m, 'position', t.P, p.i0, p.i1); this.c.mats.retoucher(m, 'normal', t.N, p.i0, p.i1); }
  }
  private fix(m: Mesh) { m.doNotSyncBoundingInfo = false; m.cullingStrategy = 1; }

  // ------------------------------------------------------------------ utilitaire
  /** La tête recule, le pied reste vissé où il est et le bras s'incline : reculé d'un bloc, le pied traversait la vitre. */
  private recule(cote: 'G' | 'D', f: Fn): Fn {
    const S = this.source, d = RECUL[this.ent.spec.modele ?? 'origine']?.[cote] ?? 0, bras = S.get('retro_' + cote), glace = S.get(`retro_${cote}_glace`); if (!d || !bras || !glace) return f;
    const bord = (p: Piece) => { let m = 9; for (const g of p.groups) for (let i = 0; i < g.pos.length; i += 3) m = Math.min(m, Math.abs(p.pivot[0] + g.pos[i]!)); return m; }, a0 = Math.max(bord(bras) + 0.035, Math.min(Math.abs(bras.pivot[0]) + 0.015, bord(glace) - 0.05)), a1 = Math.max(a0 + 0.02, bord(glace) - 0.012);
    return (x, y, z) => { const [a, b, c] = f(x, y, z); return [a, b, c - d * Math.min(1, Math.max(0, (Math.abs(x) - a0) / (a1 - a0)))]; };
  }
  private *place(p: Piece, f: Fn): Etapes<{ g: Grp[]; pivot: Vec3 }> { const g: Grp[] = []; for (const q of p.groups) { g.push(yield* deformer(xf(q, { p: p.pivot }), f)); yield; } return { pivot: f(...p.pivot), g }; }
  /** Pièces au choix, ajustées à ce véhicule : le milieu s'étire, les bouts gardent leur forme. */
  private *equiper(eq: Carrosserie, out: Morceau[], ext: Fn): Etapes {
    const X = fixationsDe(this.ent.spec), pied = (z: number) => { const T = X.toit; if (!T) return 0; let i = 1; while (i < T.length - 1 && T[i]![0] < z) i++; const [a, u] = T[i - 1]!, [b, v] = T[i]!; return u + (v - u) * Math.max(0, Math.min(1, (z - a) / (b - a))); }, bout = (v: number, seuil: number, jeu: number) => v + jeu * Math.max(-1, Math.min(1, v / seuil));
    for (const [place, cle] of Object.entries(eq) as [PlaceCarrosserie, string][]) {
      const p = this.monture.get(noeudCarrosserie(place, cle)); if (!p) continue; const poses: Fn[] = [];
      if (place === 'phares') { const [x, y, z, r] = X.phares, k = r / 0.1; for (const c of [-1, 1]) poses.push((a, b, d) => ext(a * k + c * x, b * k + y, d * k + z)); }
      else if (place === 'galerie') { const [y, z, w, l] = X.galerie, j = (w - 1.6) / 2, g = (l - 1.8) / 2; poses.push((a, b, d) => { const f = (l < 1.5 ? d * l / 1.8 : bout(d, 0.5, g)) + z; return ext(bout(a, 0.45, j), b + y - pied(f) * Math.max(0, 1 - Math.max(0, b) / 0.08) /* seul le pied descend, la barre reste droite */, f); }); }
      else { const f = X[place]; if (!f) continue; const [y, z, w] = f, s = place === 'arriere' ? -1 : 1, j = (w - 1.6) / 2; poses.push((a, b, d) => ext(s * bout(a, 0.45, j), b + y, s * d + z)); }
      const g: Grp[] = []; for (const f of poses) g.push(...(yield* this.place(p, f)).g); const bras = place === 'avant' || place === 'arriere' ? X.bras?.[place] : null; if (bras) { const [x, y, z0] = bras, z1 = X[place as 'avant' | 'arriere']![1]; for (const c of [-1, 1]) g.push(yield* deformer(box('noir', [0.05, 0.06, Math.abs(z1 - z0)], [c * x, y, (z0 + z1) / 2]), ext)); } out.push({ g: g.map((q) => (q.mat === 'feu_orange' ? { ...q, mat: 'optique_jaune' } : q)), slot: place === 'avant' || place === 'arriere' ? 'pareChocs' : null, dehors: true, lisse: false, color: null });
    }
  }
  /** Trappe de la boîte à gants et hayon : ouverture de 0 à 1. */ private trappeN: TransformNode | null = null; private creuxN: TransformNode | null = null; private hayonN: { n: TransformNode; a: number } | null = null; private gantsA = 0; private coffreA = 0;
  /** Contenu de chaque casier tel qu'il est posé à l'écran ; vide : à refaire. */ charge = { gants: '', coffre: '' }; /** place dans la boîte à gants */ creux: VolumeCoffre | null = null;
  private caisses: Partial<Record<CleCasier, Mesh>> = {};
  /** Ce qui ne tient pas à la vue est dans une caisse fermée : on sait qu'il y a autre chose. */
  caisseCasier(k: CleCasier, q: { p: Vec3; dim: Vec3 } | null) {
    this.caisses[k]?.dispose(); delete this.caisses[k]; if (!q) return; const [w, h, d] = q.dim, [x, y, z] = q.p, t = Math.min(0.012, h * 0.12);
    const m = this.caisses[k] = this.c.mats.mesh('caisse-casier', [box('bois', [w - 0.008, h - t, d - 0.008], [x, y + (h - t) / 2, z], 0.004), box('bois', [w, t, d], [x, y + h - t / 2, z], 0.003), ...[-0.3, 0.3].map((a) => box('laiton', [w * 0.07, h * 0.24, 0.004], [x + a * w, y + h * 0.84, z - d / 2 + 0.002], 0.001))], { look: (n) => (n === 'bois' ? { c: '#8a6a45', r: 0.8 } : null) }); m.parent = this.root; m.receiveShadows = true; metaOf(m).pick = { t: k === 'gants' ? 'casier' : 'module', module: this.ent.id };
  }
  /** La place d'un casier ouvert ; null : fermé, ou sans contenu à voir. */ casierOuvert(k: CleCasier): VolumeCoffre | null { return k === 'gants' ? (this.gantsA > 0 ? this.creux : null) : this.coffreA > 0 && this.hayonN ? VOLUMES_COFFRE[this.ent.spec.modele ?? ''] ?? null : null; }
  private ouvrirCasiers() { const d = (t: number) => t * t * (3 - 2 * t); if (this.trappeN) this.trappeN.rotation.x = -1.3 * d(this.gantsA); if (this.creuxN && this.creuxN.isEnabled(false) !== this.gantsA > 0) this.creuxN.setEnabled(this.gantsA > 0); if (this.hayonN) this.hayonN.n.rotation.x = this.hayonN.a * d(this.coffreA); this.c.dirty++; }
  private *car(): Etapes {
    const e = this.ent, s = e.spec, S = this.source, mod = s.modele ? modeleDe(s.modele) : null, F = this.forme = mod ? formeModele(s) : formeVoiture(s), slot = new Map(FIXE), names = mod ? [...[...this.stock.keys()].filter((n) => !A_PART.test(n)).map((n) => [n, slot.get(n) ?? null]), ...(s.rack ? [['galerie', null]] : [])] as [string, Slot | null][] : [...FIXE, [`phares_${s.lights}`, null], ...(s.rack ? [['galerie', null], ['galerie_charge', null], ['echelle', null]] : [])] as [string, Slot | null][];
    // chaque pièce garde sa rouille et, si elle vient d'ailleurs, sa propre teinte : tout tient en deux maillages
    const bodies: Morceau[] = []; { const eq = this.pieces; if (eq) for (let i = names.length - 1; i >= 0; i--) { const n = names[i]![0]; if (eq.avant && n === 'pareChocs' || eq.arriere && n === 'pareChocs_arriere' || eq.galerie && /^galerie/.test(n) || eq.phares && !mod && n.startsWith('phares_')) names.splice(i, 1); } if (eq) yield* this.equiper(eq, bodies, F.ext); }
    const H = s.modele && casierDe(s, 'coffre') && S.has('hayon') ? HAYONS[s.modele] : undefined; if (H) for (let i = names.length - 1; i >= 0; i--) if (names[i]![0] === 'hayon' || H.plaque && names[i]![0] === 'plaque') names.splice(i, 1);
    let ligne: Grp[] = []; for (const [n, q] of names) { let p = S.get(n); if (!p) continue; if (n === 'chassis') { const [reste, l] = detacher(p.groups, (LIGNES[s.modele ?? 'origine'] ?? LIGNES.origine).boites, p.pivot); yield; ligne = (yield* this.place({ ...p, groups: l }, F.ext)).g; p = { ...p, groups: reste }; } const rack = n.startsWith('galerie') || n === 'echelle', pl = yield* this.place(p, n === 'retro_G' || n === 'retro_D' ? this.recule(n === 'retro_G' ? 'G' : 'D', F.lat) : F.ext); void rack; const part = q ? e.parts[q] : undefined; bodies.push({ g: pl.g.map((g) => (n === 'feux_arriere' && g.mat === 'optique' ? { ...g, mat: 'recul' } : n === 'plancher' && garniture(e.habitacle, 'tapis', g.mat) ? { ...g, mat: 'garni_tapis' } : garniture(e.habitacle, 'ciel', g.mat) ? { ...g, mat: 'garni_ciel' } : g)), slot: q, lisse: n === 'chassis' || n === 'plancher' || n === 'baie_moteur', dehors: DEHORS.test(n), color: part?.color ?? null }); }
    if (this.leger) { const i0 = this.meshes.length; yield* this.body('dehors', bodies.filter((b) => b.dehors)); this.dehors.push(...this.meshes.slice(i0)); yield* this.body('caisse', bodies.filter((b) => !b.dehors)); } else yield* this.body('caisse', bodies);
    // le hayon s'ouvre : pièce à part, articulée sous le toit, plaque comprise
    if (H) { const a = yield* this.place(S.get('hayon')!, F.ext), n = this.node('hayon', a.pivot), back = (g: Grp) => xf(g, { p: [-a.pivot[0], -a.pivot[1], -a.pivot[2]] }), l = a.g.map(back), pq = H.plaque && S.get('plaque'); if (pq) l.push(...(yield* this.place(pq, F.ext)).g.map(back)); const i0 = this.meshes.length; yield* this.body('hayon', [{ g: l, slot: null, color: null }], { parent: n, off: a.pivot }); if (this.leger) this.dehors.push(...this.meshes.slice(i0)); this.hayonN = { n, a: H.ouvert }; this.ouvrirCasiers(); }
    // démontable : maillage à part, caché quand la ligne n'est plus là, rouillé selon son propre état
    if (ligne.length) { const v = this.vrai; this.ligne = yield* this.add('echappement', ligne, { cond: () => echappementDe(mecaDe(v.ent))?.cond ?? 1, shadow: false }); this.montrerLigne(); }
    if (e.spec.modele === 'camion') yield* this.portesPiece();
    // le capot s'ouvre : pièce à part, articulée au pied du pare-brise ; bombé si le moteur est trop gros pour la baie
    { const p = S.get('capot'); if (p) { const a = yield* this.place(p, F.ext), n = this.capot = this.node('capot', a.pivot), bombe = (adaptationsDe(mecaDe(e), e.spec.modele)?.capot ?? 0) > 0, back = (g: Grp) => xf(g, { p: [-a.pivot[0], -a.pivot[1], -a.pivot[2]] }); yield* this.body('capot', [{ g: a.g.map((g) => (g.mat === 'noir' && !mod ? { ...g, mat: 'tissu' } : g) /* doublure de feutre */).map((g) => back(bombe ? bomber(g, mod ? mod.moteurEn![2] : F.ext(0, 0, 1.5)[2]) : g)), slot: 'capot', color: e.parts.capot?.color ?? null }], { parent: n, off: a.pivot, pick: { t: 'capot', module: e.id } }); } }
    for (const [k, n] of [[-1, 'porteG'], [1, 'porteD']] as const) {
      const p = S.get(n), t = S.get('garniture_' + n.replace('G', '_G').replace('D', '_D')); if (!p) continue; const a = yield* this.place(p, F.ext), b = t ? yield* this.place({ ...t, groups: mod ? t.groups : [...t.groups, box('@ico_vitre', [0.0008, 0.034, 0.034], [-k * 0.044, 0.49, -0.281], 0.0001)] }, F.ext) : null, back = (g: Grp) => xf(g, { p: [-a.pivot[0], -a.pivot[1], -a.pivot[2]] }), node = this.node(n, a.pivot), part = e.parts[n as Slot]; this.portieres.push({ n: node, k });
      yield* this.body(n, [{ g: a.g.map(back), slot: n as Slot, color: part?.color ?? null }], { parent: node, off: a.pivot, pick: { t: 'porte', module: e.id, cote: k < 0 ? 'G' : 'D' } });
      { const g = this.glass[this.glass.length - 1]; if (g && g.parent === node) { const P = g.getVerticesData('position')!, bas: Vec3 = [0, 1e9, 0]; for (let i = 0; i < P.length; i += 3) if (P[i + 1]! < bas[1]) { bas[0] = P[i]!; bas[1] = P[i + 1]!; } this.vitres.push({ m: g, k: k < 0 ? 'vitreG' : 'vitreD', bas }); this.glisser(); } }
      if (b) yield* this.add('garniture-' + n, b.g.map(back).map((g) => xf(g, { p: [-k * 0.014, 0, 0] })), /* décollée de la tôle : confondues, les deux clignotaient */ { parent: node, off: a.pivot, pick: { t: 'porte', module: e.id, cote: k < 0 ? 'G' : 'D' }, cond: this.garni('porte', this.vive('siege')), bosse: true, cabin: true, inside: true, look: (m) => garniture(e.habitacle, 'porte', m) ?? (m === 'noir' ? { c: '#2b3032' } : null) });
    }
    // poste de conduite et sièges
    const place = this.place.bind(this), lib = S, inn = function* (n: string, f = mod ? F.ext : F.bord): Etapes<{ g: Grp[]; pivot: Vec3 } | null> { const p = lib.get(n); return p ? yield* place(p, f) : null; }, vrai = this.vrai, wear = () => 0.35 + 0.65 * overall(vrai.ent.parts), use = wear() < 0.6, av: Grp[] = []; for (const n of mod ? INTERIEUR : ['tableau_de_bord', 'radio_bord']) if (n !== 'levier') { const l = (yield* inn(n))?.g ?? [], P = n === 'commandes' && e.spec.modele ? PEDALES[e.spec.modele] : undefined; if (!P) { av.push(...l); continue; }
      const d = pedales(l, P); av.push(...d.reste); for (const i of [0, 1, 2] as const) { const o: Vec3 = [P.x[i], P.y + CHARNIERE.y, P.z + CHARNIERE.z], q = this.node('pedale', o); this.pedales.push(q); yield* this.add('pedale-' + i, d.p[i].map((g) => xf(g, { p: [-o[0], -o[1], -o[2]] })), { parent: q, off: o, pick: null, cond: wear, cabin: true, inside: true, shadow: false, look: (m) => (m === 'noir' ? { c: '#24282a' } : null) }); } }
    // repères des commandes et fenêtre de station, lisibles sans zoomer ; socle antidérapant sous la mascotte
    const ico = (k: string, x: number, y: number, z: number, w: number, h = w): Grp => deform(box('@' + k, [w, h, 0.0006], [x, y, z], 0.0001), F.bord); if (!mod) av.push(ico('ico_pluie', -0.01, 0.996, 0.8205, 0.02), ico('ico_phares', 0.12, 0.996, 0.8205, 0.02), ...['ico_phares', 'ico_pluie', 'ico_air', 'ico_detresse'].map((n, i) => ico(n, 0.5 + i * 0.048, 1.035, 0.8135, 0.026)), ico('station', 0.3, 1.044, 0.8175, 0.092, 0.023), deform(cyl('caoutchouc', 0.056, 0.009, [0.235, 1.287, 0.885], 'y', 28), F.bord));
    // boîte à gants : la trappe de la planche s'ouvre vers les genoux du passager, sur un fond sombre
    const lookP = (m: string) => garniture(e.habitacle, 'planche', m) ?? (m === 'noir' ? { c: '#24282a' } : null);
    { const T = TRAPPES[e.spec.modele ?? 'origine'] ?? TRAPPES.origine, [x0, x1, y0, y1, z0, z1] = T.r, f = mod ? F.ext : F.bord, a = f(x0, y0, z0), b = f(x1, y1, z1), q = trappe(av, a, b), w = b[0] - a[0], h = b[1] - a[1], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      if (T.plus) { for (const g of q.porte) for (let i = 2; i < g.pos.length; i += 3) g.pos[i] = g.pos[i]! - 0.007; q.porte.push(deform(box('bois', [w, h, 0.006], [cx, cy, 0], 0.002), (x, y, z) => [x, y, z + 0.167 + 0.06 * (x - 0.35) - 0.2 * (y - 0.707)])); }
      if (mod && !T.plus) for (const g of q.porte) if (g.mat === 'chrome') for (let i = 2; i < g.pos.length; i += 3) g.pos[i] = g.pos[i]! - 0.004; // lettres et serrure sortent de la tôle bombée
      if (q.porte.length) {
        av.splice(0, av.length, ...q.reste); const zf = bounds(q.porte), o: Vec3 = [cx, a[1] + 0.004, zf.max[2] - 0.008], n = this.trappeN = this.node('trappe_gants', o); q.porte.push(box('noir', [w - 0.03, h - 0.03, 0.006], [cx, cy, zf.max[2] - 0.002], 0.002));
        // géométrie laissée dans le repère du véhicule : l'usure s'y lit au même endroit que sur la planche
        const p = yield* this.add('trappe-gants', q.porte, { parent: n, pick: { t: 'casier', module: e.id }, cond: this.garni('planche', wear), cabin: true, inside: true, look: lookP }); p?.position.set(-o[0], -o[1], -o[2] - (mod ? 0.003 : 0)); // un rien devant la planche : confondues, elles se mêlaient au bord
        // derrière, une vraie boîte creusée dans la planche : on y voit ce qu'on y range
        const u: Vec3 = [a[0] + 0.007, a[1] + 0.007, zf.min[2] - 0.004], v: Vec3 = [b[0] - 0.007, b[1] - 0.007, zf.max[2] + 0.03]; av.splice(0, av.length, ...percer(av, u, v)); v[2] = zf.max[2] + T.fond;
        this.creux = { x: (v[0] - u[0]) / 2, y: u[1], h: v[1] - u[1], z0: zf.max[2] + 0.002, z1: v[2] - 0.002, cx };
        this.creuxN = this.node('creux_gants', [0, 0, 0]); yield* this.add('creux-gants', [niche('noir', u, v)], { parent: this.creuxN, pick: { t: 'casier', module: e.id }, cabin: true, inside: true, shadow: false, look: () => ({ c: '#3a3d3c' }) });
        this.hit('prise-gants', [w, h, 0.02], [cx, cy, zf.min[2] - 0.012], { t: 'casier', module: e.id }); this.ouvrirCasiers();
      } }
    yield* this.add('planche', av, { cond: this.garni('planche', wear), cabin: true, inside: true, look: lookP }); const rc = yield* inn('retro_central', F.rec); if (rc) yield* this.add('retro', rc.g, { cond: 1, cabin: true, inside: true });
    { const l = yield* inn('levier'); if (l) { const n = this.levier = this.node('levier', l.pivot), haut = tigeDe(l.g); this.tige = { p: [haut.p[0] - l.pivot[0], haut.p[1] - l.pivot[1], haut.p[2] - l.pivot[2]], dir: haut.dir }; const nu = !!e.habitacle?.pieces?.pommeau, lg = (nu ? sansPommeau(l.g, haut.p[1]) : l.g).map((q) => xf(q, { p: [-l.pivot[0], -l.pivot[1], -l.pivot[2]] })); if (nu) this.tige!.g = lg; const lm = yield* this.add('levier', lg, { parent: n, off: l.pivot, cond: wear, cabin: true, inside: true, look: (m) => (m === 'noir' ? { c: '#24282a' } : null) }); this.tige!.mesh = lm; } }
    for (const n of ['cadran_vitesse', 'cadran_tours', 'cadran_jauges']) { const p = S.get(n); if (p) { const q = mod ? p.pivot : F.bord(...p.pivot); yield* this.add(n, p.groups, { parent: this.node(n, q), pick: null, cabin: true, inside: true, shadow: false, look: (m) => (m === 'creme' || m === 'orange' ? { e: 6 } : m === 'cadran' ? { e: 9 } : null) }); } }
    const cs = e.parts.siege?.cond ?? 1, SG = S.get(cs < 0.32 && !mod ? 'siege_caisse' : 'siege_av'), SP = S.get('siege_av'), moi = this, seat = function* (p: Piece | null, i: number, cond: Usure, tint: string | null): Etapes { const q = moi.lay.seats[i]; if (!p || !q) return; const m = yield* moi.add('siege-' + i, p.groups.map((g) => xf(g, { p: mod ? mod.places[i]! : [q.x, moi.lay.floorY, q.z] })), { pick: { t: 'siege', module: e.id, seat: i }, cond: moi.garni('siege', cond), cabin: true, inside: true, look: (n) => garniture(e.habitacle, 'siege', n) ?? (n === 'plastique' && tint ? { c: tint } : n === 'velours' ? { c: cs < 0.5 ? '#8f5a38' : '#c2571d' } : null) }); if (m) moi.seats[i] = m; };
    const usureSiege = (min: number) => () => Math.max(min, vrai.ent.parts.siege?.cond ?? 1); yield* seat(SG, 0, usureSiege(0), e.parts.siege?.color ?? null); yield* seat(SP, 1, usureSiege(0.3), null);
    for (const [nom, rang] of [['banquette_av', 0], ['banquette_ar', 2]] as const) { const bq = S.get(nom); if (!bq) continue; const g = (yield* this.place(bq, F.siege)).g; for (const [i, k] of [[rang, -1], [rang + 1, 1]] as const) { const half = g.map((q) => coupe(q, k)); const m = yield* this.add('siege-' + i, half, { pick: { t: 'siege', module: e.id, seat: i }, cond: this.garni('siege', wear), cabin: true, inside: true, look: (n) => garniture(e.habitacle, 'siege', n) ?? (n === 'velours' ? { c: use ? '#8f5a38' : '#c2571d' } : null) }); if (m) this.seats[i] = m; } }
    // pare-brise : gouttes et balais suivent la même surface
    const pb = yield* inn('pare_brise', F.ext); if (pb) {
      const g = merge(pb.g)[0]!, b = bounds([g]), m = new Mesh('pare-brise', this.c.scene), v = new VertexData(), uv: number[] = [], slope = Math.hypot(b.max[1] - b.min[1], b.max[2] - b.min[2]) / (b.max[1] - b.min[1]); for (let i = 0; i < g.pos.length; i += 3) uv.push(g.pos[i]!, (g.pos[i + 1]! - b.min[1]) * slope);
      v.positions = g.pos; v.normals = g.nor; v.indices = g.idx; v.uvs = uv; v.applyToMesh(m); this.c.mats.envoi += g.pos.length * 32 / 3; m.parent = this.corps; m.isPickable = false; m.material = this.vrai.rain ??= rainGlass(this.c.scene); this.glass.push(m); this.windshield = m;
      const w = S.get('essuie_glaces'); if (w) { const parts = (yield* this.place(w, F.ext)).g, piv: number[] = [];
        const deux = mod ? essuies(parts) : null; for (const k of [-1, 1]) { const h = deux ? deux[k < 0 ? 0 : 1] : parts.map((q) => coupe(q, k, -0.05 * F.sx)), xs = h.flatMap((q) => q.idx.map((i) => q.pos[i * 3]!)); if (!xs.length) continue; const x0 = xs.reduce((a, b) => Math.min(a, b), 9) + 0.012, near = h.flatMap((q) => { const o: Vec3[] = []; for (let i = 0; i < q.idx.length; i++) { const a = q.idx[i]! * 3; if (q.pos[a]! < x0 + 0.02) o.push([q.pos[a]!, q.pos[a + 1]!, q.pos[a + 2]!]); } return o; }), p: Vec3 = [x0, near.reduce((a, q) => a + q[1], 0) / near.length, near.reduce((a, q) => a + q[2], 0) / near.length], n = this.node('balai', p); yield* this.add('balai', h.map((q) => xf(q, { p: [-p[0], -p[1], -p[2]] })), { parent: n, pick: null, cond: 1, shadow: false }); n.rotationQuaternion = Quaternion.Identity(); this.wipers.push(n); piv.push(x0, Math.max(0, (p[1] - b.min[1]) * slope)); }
        this.pivots = new Vector4(piv[0] ?? -0.6, piv[1] ?? 0, piv[2] ?? 0.06, piv[3] ?? 0); }
    }
    // volant, aiguilles et glaces : visibles dans tous les fourgons, animés par le poste de conduite quand on y est assis
    this.centre = mod ? mod.volant! : F.bord(-0.4136, 1.20, 0.62); const pente = mod?.inclinaison ?? 0.5; this.axe.set(0, -Math.sin(pente), Math.cos(pente)); const v = S.get('volant'); if (v) { const n = this.node('colonne', this.centre); n.rotation.x = pente; const r = this.node('volant', [0, 0, 0], n); this.volant = r; this.roue = yield* this.add('volant', v.groups, { parent: r, pick: null, cabin: true, inside: true, cond: 1, look: (m) => garniture(e.habitacle, 'volant', m) }); }
    const ai = S.get('aiguille'); this.needles = []; if (ai) for (const [dial, dy, k] of [['cadran_vitesse', 0, 1.22], ['cadran_tours', 0, 0.9], ['cadran_jauges', 0.008, 0.5], ['cadran_jauges', -0.04, 0.5]] as const) { const q = S.get(dial); if (!q) continue; const o = mod ? q.pivot : F.bord(...q.pivot), n = this.node('aiguille', [o[0], o[1] + dy, o[2] - 0.001]); n.scaling.set(k < 1 ? Math.max(0.7, k) : 1, k, 1); yield* this.add('aiguille', ai.groups, { parent: n, pick: null, cabin: true, inside: true, shadow: false, look: (m) => (m === 'ocre' ? { e: 6 } : null) }); this.needles.push(n); } this.aiguilles(0, 0.8, 0.7, 0.45);
    const cb = this.c.lib.get('canard_bord'); if (cb) yield* this.add('canard', cb.groups, { parent: this.node('canard', F.bord(0.47, cb.pivot[1], cb.pivot[2] - 0.02)), pick: null, cabin: true, inside: true, cond: 1 });
    for (const [nom, n] of [['C', 'retro_central_glace'], ['G', 'retro_G_glace'], ['D', 'retro_D_glace']] as const) { const p = S.get(n); if (!p) continue; const g = merge((yield* this.place(p, nom === 'C' ? F.rec : this.recule(nom, F.lat))).g)[0]!, b = bounds([g]), c = [0, 1, 2].map((i) => (b.min[i]! + b.max[i]!) / 2) as Vec3, e0 = this.oeil(0), N: Vec3 = [0, 0, 0], uv: number[] = [];
      for (let i = 0; i < g.pos.length; i += 3) { const d = g.nor[i]! * (e0[0] - c[0]) + g.nor[i + 1]! * (e0[1] - c[1]) + g.nor[i + 2]! * (e0[2] - c[2]); if (d > 0.3 * Math.hypot(e0[0] - c[0], e0[1] - c[1], e0[2] - c[2])) for (let k = 0; k < 3; k++) N[k] = N[k]! + g.nor[i + k]!; uv.push((g.pos[i]! - b.min[0]) / (b.max[0] - b.min[0]), (g.pos[i + 1]! - b.min[1]) / (b.max[1] - b.min[1])); }
      const l = Math.hypot(...N) || 1, pos = g.pos.slice(); /* dans les modèles, la glace affleure le fond de sa coque : 1,5 mm les séparent */ if (e.spec.modele && nom !== 'C') for (let i = 0; i < pos.length; i++) pos[i] = pos[i]! + N[i % 3]! / l * 0.0015;
      const m = yield* this.add('glace-' + nom, [{ ...g, pos, mat: 'chrome' }], { pick: null, cond: 1, shadow: false }); if (!m) continue; m.setVerticesData('uv', uv); const nn = N.map((x) => x / l) as Vec3; this.glaces.set(nom, { mesh: m, c, n: nn, w: (b.max[0] - b.min[0]) / Math.max(0.5, Math.abs(nn[2])), h: b.max[1] - b.min[1] }); }
    const r = this.lay.rear, at = this.hit('attelage-ar', [0.34, 0.3, 0.4], [r[0], r[1] + 0.02, r[2] + 0.04], { t: 'attelage', module: e.id, end: 'arriere' }); void at;
  }
  private pedales: TransformNode[] = []; /** débrayage, frein, accélérateur, de 0 à 1 */ readonly appuis: [number, number, number] = [0, 0, 0]; private vPrec = 0;
  /** Volant et tige d'origine, pour les pièces que le joueur monte à leur place. */ private roue: Mesh | null = null; private tige: Hote['tige'] = null; private habit: Poste | null = null; private habitVu: ModuleEnt['habitacle'];
  /** Rayon de la jante en place : les mains la suivent. */ get rayonVolant() { return this.habit?.rayon || this.lay.seats[0]?.rayonVolant || 0.19; }
  private hote(): Hote { return { spec: this.ent.spec, id: this.ent.id, lay: this.lay, corps: this.corps, volant: this.volant, levier: this.levier, tige: this.tige, dz: this.ent.spec.modele ? 0 : this.forme?.dz ?? 0, rayon: this.lay.seats[0]?.rayonVolant ?? 0.19, seats: this.seats, roue: this.roue, amb: this.amb, ombres: this.c.shadows, leger: this.leger }; }
  private habiller() { const h = this.ent.habitacle; this.habitVu = h; if (!this.built || !isCar(this.ent.spec.kind) || !h?.pieces && !this.habit) return; (this.habit ??= new Poste(this.c.mats)).suivre(this.hote(), h?.pieces, this.version); this.c.dirty++; }
  /** Vitres par où le dehors se voit de l'intérieur, pare-brise exclu. */ vitrages(): Mesh[] { return this.glass.filter((g) => g !== this.windshield && !g.isDisposed()); }
  volant: TransformNode | null = null; centre: Vec3 = [0, 0, 0]; private needles: TransformNode[] = []; readonly glaces = new Map<'C' | 'G' | 'D', { mesh: Mesh; c: Vec3; n: Vec3; w: number; h: number }>(); /** axe du volant, vers l'avant */ readonly axe = new Vector3(0, -Math.sin(0.5), Math.cos(0.5)); version = 0; /** cotes en place : ce qui est posé dans la cabine n'est refait que si elles changent */ poste = ''; built = false; forme: ReturnType<typeof formeVoiture> | null = null;
  oeil(seat: number): Vec3 { const s = this.lay.seats[seat] ?? this.lay.seats[0]!; return [s.x, s.y + 0.66, s.z + 0.06]; }
  /** km/h, milliers de tours, essence et température de 0 à 1. */
  aiguilles(v: number, r: number, f: number, t: number) { const k = (q: number) => Math.max(0, Math.min(1, q)), D = Math.PI / 180; [(-120 + 240 * k(v / 140)), (-120 + 240 * k(r / 6)), (-50 + 100 * k(f)), (-50 + 100 * k(t))].forEach((a, i) => { const n = this.needles[i]; if (n) n.rotation.z = -a * D; }); }
  /** Usure d'une pièce garnie : celle de la garniture, là où elle couvre. */
  private garni(p: 'siege' | 'porte' | 'planche', cond: Usure): Usure { const v = this.vrai; return (m) => (garniture(v.ent.habitacle, p, m) ? etatGarniture(v.ent.habitacle, p)! : cond(m)); }
  private hit(name: string, size: Vec3, p: Vec3, pick: Pick) { const m = CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, this.c.scene); m.parent = this.corps; m.position.set(...p); m.visibility = 0; metaOf(m).pick = pick; this.meshes.push(m); return m; }
  /** Groupe plusieurs pièces peintes en gardant pour chacune usure et teinte. */
  private *body(name: string, list: Morceau[], o: { parent?: TransformNode; off?: Vec3; pick?: Pick } = {}): Etapes {
    const all: Grp[] = [], v = this.vrai, no = (k: string) => list[+k.split('#')[1]!]!, cond: Usure = (k) => { const c = v.cond(no(k).slot), g = /^garni_(tapis|ciel)/.exec(k)?.[1] as 'tapis' | 'ciel' | undefined; if (g) return etatGarniture(v.ent.habitacle, g) ?? c; return /caoutchouc|optique|feu|habitacle/.test(k) ? Math.max(0.45, c) : c; }, bosse = (k: string) => !no(k).lisse, col = new Map<string, string>(); list.forEach((b, i) => { for (const g of b.g) { if (g.mat === 'verre') { all.push(g); continue; } const own = b.color && g.mat === 'peinture', k = own ? `teinte#${i}` : `${g.mat}#${i}`; if (own) col.set(k, b.color!); all.push({ ...g, mat: k }); } });
    const base = (k: string) => k.split('#')[0]!, P = this.ent.spec.paint, f = FINI[P.finish], solid = all.filter((g) => g.mat !== 'verre'), pa = solid.filter((g) => base(g.mat) === 'peinture'), rest = solid.filter((g) => base(g.mat) !== 'peinture'), off = o.off ?? [0, 0, 0];
    const look = (k: string): Partial<Look> => { const b = base(k); if (b.startsWith('garni_')) return { ...LOOKS.habitacle_clair!, ...garniture(this.ent.habitacle, b === 'garni_tapis' ? 'tapis' : 'ciel', b === 'garni_tapis' ? 'habitacle' : 'habitacle_clair') }; return b === 'teinte' ? { ...LOOKS.peinture!, t: T.patine, c: col.get(k)!, r: 0.5 } : b === 'peinture' ? { ...LOOKS.peinture!, r: f.r, m: f.m } : { ...(LOOKS[b] ?? LOOKS.plastique!), ...(b === 'habitacle' && this.ent.spec.modele ? { c: P.base } : b === 'peinture_toit' ? { c: P.roof, r: f.r + 0.06, m: f.m * 0.6 } : b === 'optique' ? { e: 5 } : {}) }; };
    const reg = (m: Mesh) => { m.parent = o.parent ?? this.corps; this.creuser(m, off, bosse); this.vifs.push({ m, cond, bosse, off }); const k = metaOf(m); k.pick = o.pick ?? { t: 'module', module: this.ent.id }; k.hab!.pivot = off; this.meshes.push(m); this.porter(m); };
    if (rest.length) { reg(yield* this.c.mats.mailler(name, rest, { look, cond, vif: true })); yield; }
    if (pa.length) { const plan = this.livery!.plan, parts: (ReturnType<typeof splitFaces> & { k: string })[] = []; for (const g of pa) { parts.push({ ...splitFaces(g), k: g.mat }); yield; } const faces = new Map(parts.map((p) => [p.g, p.face])); reg(yield* this.c.mats.mailler(name + '-peinture', parts.map((p) => { p.g.mat = p.k; return p.g; }), { look, cond, vif: true, mat: this.paint!, uv: (g, i) => livUv(plan, FACES[faces.get(g)![i]!]!, g.pos[i * 3]! + off[0], g.pos[i * 3 + 1]! + off[1], g.pos[i * 3 + 2]! + off[2]) })); yield; }
    const gl = all.filter((g) => g.mat === 'verre'); if (gl.length) yield* this.add(name, gl, { ...(o.parent ? { parent: o.parent } : {}), ...(o.pick ? { pick: o.pick } : {}) });
  }

  // ------------------------------------------------------------------ remorques
  private *trailer(): Etapes {
    const e = this.ent, s = e.spec, l = this.lay, hl = s.len / 2, hw = s.wid / 2, id = e.id, M: Pick = { t: 'module', module: id }, cc = this.vive('coque'), vrai = this.vrai, lib = this.c.lib, at = (n: string, p: Vec3, r: Vec3 = [0, 0, 0], sc: Vec3 = [1, 1, 1]): Grp[] => (lib.get(n)?.groups ?? []).map((g) => xf(g, { p, r, s: sc }));
    const out: Grp[] = [], ci = this.cond('interieur'), civ = () => vrai.cond('interieur');
    if (estCaisse(s)) {
      const k = yield* caisse(s); this.coque = k.coque; const q = k.coque; out.push(...k.dehors); yield;
      yield* this.add('coque', out, { paint: true, bosse: true, cond: (m) => (m === 'peinture' ? cc(m) : Math.max(0.4, cc(m))) });
      yield* this.add('interieur', k.dedans, { cond: (m) => revetement(e.revetements, m)?.etat ?? (BOIS.has(m) ? (m === 'plafond' ? 0.45 + civ() * 0.55 : civ()) : 1), inside: true, look: (m) => revetement(e.revetements, m) ?? (m === 'plafond' ? { t: T.doublure } : null) }); yield* this.add('vitres', k.verre);
      if (k.porte) { const cd = this.vive('porte'), n = this.node('porte', k.porte.pivot); this.porte = n; const part = e.parts.porte, tint = part?.color; yield* this.add('porte', lib.has('porte_cellule') ? at('porte_cellule', [0, 0, 0], [0, 0, 0], [1, q.porte!.h / 1.8, 1]) : k.porte.dehors, { parent: n, off: k.porte.pivot, pick: { t: 'porte', module: id }, paint: !tint, cond: (m) => (m === 'peinture' ? cd(m) : BOIS.has(m) ? civ() : 1), look: (m) => (m === 'peinture' && tint ? { c: tint, t: T.patine } : null) }); if (!lib.has('porte_cellule')) yield* this.add('porte-vitre', k.porte.verre, { parent: n, pick: { t: 'porte', module: id } }); }
      yield* this.rideaux(q, ci); yield* this.confort(q, ci);
      yield* this.stores(q); this.puits = yield* this.add('lanterneau', [...at('lanterneau', [0, s.hei - 0.012, 0.25]), box('plafonnier', [0.5, 0.004, 0.5], [0, s.hei - 0.074, 0.25], 0.001)], { cond: 1, look: (m) => (m === 'plafonnier' ? { e: 7 } : null) });
      if (q.porte) { const n = this.marche = this.node('marchepied', [hw, 0, q.porte.z]); const patins = [-0.005, 0.345].flatMap((x) => [-1, 1].map((k) => box('caoutchouc', [0.078, 0.016, 0.07], [x, 0.008, k * 0.235], 0.005)));
        yield* this.add('marchepied', [...at('marchepied', [0, 0, 0]), ...patins, box('creme', [0.024, 0.006, 0.5], [0.312, 0.2785, 0], 0.002)], { parent: n, cond: cc }); }
      for (const w of l.wheels) if (lib.has('passage_roue')) { const e = (w.r + 0.065) / 0.37; yield* this.add('passage', at('passage_roue', [Math.sign(w.x) * (hw - 0.14), w.r, w.z], [0, w.x < 0 ? Math.PI : 0, 0], [1, e, e]), { cond: 1, look: (m) => (m === 'alu' ? { c: '#7d776b', r: 0.7, m: 0.2 } : null) }); }
    } else {
      this.coque = null; out.push(...pont(s)); if (s.kind === 'plateau') { const y = Math.max(0.4, (s.hei - l.floorY) / 0.35); if (lib.has('plateau_ridelles')) out.push(...at('plateau_ridelles', [0, l.floorY * (1 - y), 0], [0, 0, 0], [s.wid / 1.95, y, s.len / 3.8])); else out.push(...ridelle(s)); } yield* this.add('pont', out, { paint: true, bosse: true, cond: (m) => (m === 'parquet' ? 0.35 + cc(m) * 0.5 : cc(m)) }); if (s.kind === 'terrasse') yield* this.terrasse(); else yield* this.plateau();
    }
    yield* this.add('fleche', at('fleche', [0, 0, hl]), { pick: { t: 'attelage', module: id, end: 'avant' }, cond: cc });
    yield* this.add('chassis', at('chassis_remorque', [0, 0, 0], [0, 0, 0], [s.wid / 2.1, 1, s.len / 3.9]), { cond: cc }); yield* this.add('feux', at('feux_remorque', [0, 0, -hl], [0, 0, 0], [s.wid / 2.1, 1, 1]), { cond: 1, look: (m) => (m === 'optique' ? { e: 8 } : null) }); // le verre blanc est le feu de recul
    if (!e.tow) for (const k of [-1, 1]) yield* this.add('bequille', at(k < 0 ? 'beq_ARG' : 'beq_ARD', [k * (hw - 0.25), 0.44, -hl + 0.2]), { cond: cc });
    yield* this.add('boule', [box('acier', [0.07, 0.05, 0.2], [0, l.rear[1] - 0.05, l.rear[2] + 0.1], 0.01), ball('chrome', 0.026, [l.rear[0], l.rear[1], l.rear[2] + 0.02], 12)], { pick: { t: 'attelage', module: id, end: 'arriere' } });
    this.hit('attelage-ar', [0.36, 0.3, 0.4], [l.rear[0], l.rear[1] + 0.02, l.rear[2] + 0.06], { t: 'attelage', module: id, end: 'arriere' }); this.hit('attelage-av', [0.34, 0.32, 0.6], [l.front![0], l.front![1] + 0.04, l.front![2] - 0.2], { t: 'attelage', module: id, end: 'avant' }); void M;
  }
  /** Remorque du garage : une caisse commune, et les pièces qui s'ouvrent sur leurs axes. */
  private *remorqueModele(): Etapes {
    const e = this.ent, l = this.lay, id = e.id, fixes: Morceau[] = [], at = (p: Piece) => p.groups.map((g) => xf(g, { p: p.pivot })); this.coque = null; this.forme = formeModele(e.spec);
    for (const [n, p] of this.stock) { if (n === 'fleche' || OUVRE[n] || PORTES_PIECE[n] || COULISSE[n] || (e.tow && n.startsWith('beq_'))) continue; const f = n === 'feux_remorque' || n.startsWith('interieur') || n === 'chassis_remorque'; fixes.push({ g: at(p), slot: 'coque', color: null, lisse: f }); }
    yield* this.body('caisse', fixes);
    yield* this.portesPiece();
    for (const [n, d] of Object.entries(COULISSE)) { const p = this.stock.get(n); if (!p) continue; const x = this.node(n, p.pivot), z = p.pivot[2]; yield* this.body(n, [{ g: p.groups, slot: 'coque', color: null }], { parent: x, off: p.pivot }); this.deploy.push((t) => { x.position.z = z + d * t; }); }
    for (const [n, o] of Object.entries(OUVRE)) { const p = this.stock.get(n); if (!p) continue; const x = this.node(n, p.pivot); yield* this.body(n, [{ g: p.groups, slot: 'coque', color: null }], { parent: x, off: p.pivot }); this.deploy.push((t) => { x.rotation[o.axe] = o.ferme + (o.ouvert - o.ferme) * t; }); }
    const fl = this.stock.get('fleche'); if (fl) yield* this.add('fleche', at(fl), { pick: { t: 'attelage', module: id, end: 'avant' }, cond: this.vive('coque') });
    yield* this.add('boule', [box('acier', [0.07, 0.05, 0.2], [0, l.rear[1] - 0.05, l.rear[2] + 0.1], 0.01), ball('chrome', 0.026, [l.rear[0], l.rear[1], l.rear[2] + 0.02], 12)], { pick: { t: 'attelage', module: id, end: 'arriere' } });
    this.hit('attelage-ar', [0.36, 0.3, 0.4], [l.rear[0], l.rear[1] + 0.02, l.rear[2] + 0.06], { t: 'attelage', module: id, end: 'arriere' }); this.hit('attelage-av', [0.34, 0.32, 0.6], [l.front![0], l.front![1] + 0.04, l.front![2] - 0.2], { t: 'attelage', module: id, end: 'avant' });
  }
  /** Portes qu'on ouvre pour entrer dans une pièce ou dans la cellule du camion. */
  private *portesPiece(): Etapes { for (const [n, a] of Object.entries(PORTES_PIECE)) { const p = this.stock.get(n); if (!p) continue; const x = this.node(n, p.pivot); yield* this.body(n, [{ g: p.groups, slot: 'coque', color: null }], { parent: x, off: p.pivot, pick: { t: 'porte', module: this.ent.id } }); this.battants.push({ n: x, a }); } }
  /** Deux panneaux plissés par baie, qui se resserrent en s'ouvrant. */
  private *rideaux(q: Coque, ci: number): Etapes {
    const s = this.ent.spec, hw = s.wid / 2, pk: Pick = { t: 'rideau', module: this.ent.id }, tint = ci < 0.45 ? '#a98a55' : '#d39a2f', rods: Grp[] = [], pli = surf('rideau', 44, 5, (u, v) => { const a = u * 9 * Math.PI * 2, k = 0.6 + 0.4 * v; return [Math.sin(a) * 0.021 * k + Math.sin(a * 0.5 + 1) * 0.006, -v, u + Math.cos(a) * 0.006]; }, false, 80);
    for (const b of q.baies) {
      const lat = b.face === 'gauche' || b.face === 'droite', side = b.face === 'gauche' || b.face === 'arriere' ? -1 : 1, w = b.w + 0.2, h = b.h + 0.2, top = b.y + b.h / 2 + 0.09;
      let node = this.corps; let x = side * (hw - WALL - 0.042), z = b.z; if (!lat) { const f = b.face as 'avant' | 'arriere', T0 = surFace(q, f, Math.min(top, q.hi(0) - 0.05), 0.12), B0 = surFace(q, f, b.y - b.h / 2 - 0.1, 0.12); node = this.node('tringle', [0, top, f === 'avant' ? Math.min(T0.z, B0.z) : Math.max(T0.z, B0.z)]); node.rotation.y = Math.PI / 2; const d = Math.atan2(B0.z - T0.z, h); node.rotation.z = 0; void d; x = 0; z = 0; }
      if (lat) rods.push(cyl('laiton', 0.007, w + 0.06, [x, top + 0.004, z], 'z', 8), ball('laiton', 0.013, [x, top + 0.004, z + w / 2 + 0.03], 8), ball('laiton', 0.013, [x, top + 0.004, z - w / 2 - 0.03], 8)); else rods.push(cyl('laiton', 0.007, w + 0.06, [0, top + 0.004, node.position.z], 'x', 8));
      for (const k of [-1, 1]) { const m = this.c.mats.mesh('rideau', [{ ...pli }], { mat: this.c.mats.double, look: () => ({ c: tint, e: 1 }) }); m.parent = node; m.position.set(x, lat ? top : 0, z + k * w / 2); m.scaling.set(1, h, -k); metaOf(m).pick = pk; this.meshes.push(m); this.solidIn.push(m); if (!this.leger) this.c.shadows?.addShadowCaster(m, false); this.curtains.push({ m, w, z, k, face: b.face }); }
    }
    yield* this.add('tringles', rods, { pick: pk, inside: true, shadow: false }); const hold = this.node('rideau-prise', [0, 0, 0]); void hold;
    for (const b of q.baies.filter((o) => o.face === 'gauche' || o.face === 'droite')) { const m = this.hit('prise-rideau', [0.02, b.h, b.w], [(b.face === 'gauche' ? -1 : 1) * (hw - WALL - 0.02), b.y, b.z], pk); this.prises.push(m); }
  }
  private prises: Mesh[] = []; /** lanterneau : laisse passer le jour */ private puits: Mesh | null = null;
  /** Plafonnier, guirlande et liseuse : lumière de l'intérieur, allumée par l'état du module. */
  private *confort(q: Coque, ci: number): Etapes {
    const s = this.ent.spec, hw = s.wid / 2, ceil = (x: number, z: number) => q.hin(z) + q.e * (1 - Math.min(1, (x / (hw - q.c)) ** 2)) * 0.9, g: Grp[] = [], zc = -0.55, y = ceil(0, zc);
    g.push(cyl('creme', 0.115, 0.022, [0, y - 0.012, zc], 'y', 28), xf(lathe('plafonnier', [[0, -0.055], [0.05, -0.05], [0.09, -0.03], [0.1, 0]], 26), { p: [0, y - 0.022, zc] }));
    if (ci > 0.55) { const inz = this.lay.inside!, N = 13; for (const k of [-1, 1]) { const x = k * (hw - WALL - 0.05), P = (i: number): Vec3 => { const z = inz.z0 + 0.12 + (inz.z1 - inz.z0 - 0.3) * i / N, m = i % 2 ? 0.028 : 0; return [x, Math.min(q.hin(z), q.hin(0)) - 0.075 - m, z]; }; g.push(tube('noir', Array.from({ length: N + 1 }, (_, i) => P(i)), 0.0025, 5)); for (let i = 0; i <= N; i++) { const p = P(i); g.push(cyl('laiton', 0.006, 0.012, [p[0], p[1] - 0.006, p[2]], 'y', 8), ball('plafonnier', [0.0095, 0.0135, 0.0095], [p[0], p[1] - 0.022, p[2]], 8)); } } }
    if (ci > 0.75) { const z = this.lay.inside!.z0 + 0.02; void z; g.push(box('@autocollant', [0.006, 0.16, 0.16], [-(hw - WALL) + 0.004, 1.95, -this.ent.spec.len / 2 + 0.32], 0.002)); }
    yield* this.add('plafonnier', g, { inside: true, shadow: false });
  }
  private *stores(q: Coque): Etapes {
    const s = this.ent.spec, hw = s.wid / 2, hl = s.len / 2;
    if (s.kind === 'cuisine') { // abattant relevé et comptoir rabattable, à la baie la plus large
      const b = q.baies.filter((o) => o.face === 'gauche' || o.face === 'droite').sort((a, c) => c.w - a.w)[0]; if (!b) return; const k = b.face === 'gauche' ? -1 : 1, up = this.node('abattant', [k * (hw + 0.012), b.y + b.h / 2 + 0.05, b.z]), low = this.node('comptoir', [k * (hw + 0.02), b.y - b.h / 2 - 0.05, b.z]), H = Math.min(b.h, q.hi(b.z) - (b.y + b.h / 2) + 0.35);
      yield* this.add('abattant', [box('ocre', [0.024, H, b.w + 0.08], [0, H / 2, 0], 0.008), box('creme', [0.028, 0.05, b.w + 0.1], [0, H - 0.03, 0], 0.008), ...Array.from({ length: 9 }, (_, i) => box('creme', [0.027, H - 0.06, (b.w + 0.08) / 18], [0, H / 2, -b.w / 2 + (i + 0.5) * b.w / 9], 0.004))], { parent: up }); yield* this.add('comptoir', [box('bois_clair', [0.03, 0.36, b.w + 0.04], [0, -0.18, 0], 0.01), box('alu', [0.034, 0.02, b.w + 0.05], [0, -0.355, 0], 0.006), ...[-1, 1].map((d) => box('alu', [0.012, 0.3, 0.025], [-0.0, -0.17, d * (b.w / 2 - 0.12)], 0.003))], { parent: low, cond: this.vive('interieur') });
      const verins: TransformNode[] = []; for (const d of [-1, 1]) { const n = this.node('verin', [k * (hw + 0.012), b.y + b.h / 2 - 0.1, b.z + d * (b.w / 2 + 0.03)]); yield* this.add('verin', [cyl('chrome', 0.007, 1, [0, 0.5, 0], 'y', 8)], { parent: n, shadow: false }); verins.push(n); }
      this.deploy.push((t) => { up.rotation.z = -k * t * 1.32; low.rotation.z = k * t * (Math.PI / 2); const a = t * 1.32, dx = Math.sin(a) * H * 0.7, dy = 0.15 + Math.cos(a) * H * 0.7; for (const v of verins) { v.rotation.z = -k * Math.atan2(dx, dy); v.scaling.y = Math.hypot(dx, dy); } }); return;
    }
    if (this.c.lib.has('store_deploye')) {
      // la porte est plus haute que la toile : le store se place à côté de son débattement, du côté le plus long
      const p = q.porte, av: [number, number] = [p ? p.z + p.w * 0.776 + 0.08 : -hl + 0.45, hl - 0.4], ar: [number, number] = [-hl + 0.3, p ? p.z - p.w / 2 - 0.08 : -hl], [za, zb] = av[1] - av[0] >= ar[1] - ar[0] ? av : ar;
      const L = Math.min(zb - za, 3), z = (za + zb) / 2, y = Math.min(q.hi(z - L / 2), q.hi(z + L / 2)) - 0.06, e = y / 2.15, k = L / 2, g = (n: string) => this.c.lib.get(n)!.groups.map((q) => xf(q, { s: [1, n === 'store' ? 1 : e, k] })), l = (m: string) => (m === 'lampe' ? { e: 7 } : m === 'ocre' || m === 'creme' ? { t: T.toile, r: 0.95 } : null), n = this.node('store', [hw + 0.004, y, z]), a = (yield* this.add('store', g('store'), { parent: n, look: l, cond: this.vive('coque') }))!, d = this.node('store-deploye', [0, 0, 0], n); // traverse sous la toile : les deux bras s'y fixent par un collier, et tout suit la même course
      const X = 0.979, Y = -0.2454 * e, tr: Grp[] = [cyl('alu', 0.011, L * 0.985, [X, Y, 0], 'z', 12)]; for (const i of [-1, 1]) tr.push(cyl('noir', 0.019, 0.05, [X, Y, i * 0.97 * k], 'z', 14)); for (const i of [-0.97, -0.34, 0.34, 0.97]) tr.push(cyl('alu', 0.007, 0.05 * e, [X, Y + 0.026 * e, i * k], 'y', 8), box('noir', [0.055, 0.006, 0.08], [X, Y + 0.05 * e, i * k], 0.002));
      yield* this.add('store-deploye', [...g('store_deploye'), ...tr], { parent: d, look: l, cond: 1 });
      this.deploy.push((t) => { d.setEnabled(t > 0.02); a.setEnabled(t <= 0.02); d.scaling.x = Math.max(0.06, t); }); return;
    }
    const L = Math.min(s.len - 1.0, 2.7), z = -0.1, y = Math.min(q.hi(z - L / 2), q.hi(z + L / 2)) - 0.03, x = hw + 0.055, D = 1.75, drop = 0.42, casing = this.c.lib.get('store'); let g: Grp[] = [cyl('ocre', 0.045, L, [x, y, z], 'z', 18), ...[-1, 1].map((k) => cyl('alu', 0.052, 0.03, [x, y, z + k * L / 2], 'z', 18)), ...[-1, 1].map((k) => box('alu', [0.06, 0.09, 0.03], [x - 0.03, y, z + k * (L / 2 - 0.1)], 0.006))]; void casing;
    for (let i = 0; i < 12; i++) if (i % 2) g.push(cyl('creme', 0.0462, L / 12, [x, y, z - L / 2 + (i + 0.5) * L / 12], 'z', 18, 0.0462, 0.0005)); yield* this.add('store', g, { cond: this.vive('coque') });
    const sheet = this.node('toile', [x, y + 0.03, z]), stripe: Grp[] = []; for (let i = 0; i < 12; i++) { const a = -L / 2 + i * L / 12, c = a + L / 12; stripe.push({ ...surf(i % 2 ? 'creme' : 'ocre', 1, 8, (u, v) => [v * D, -v * drop + Math.sin(v * Math.PI) * -0.05, a + (c - a) * u]) }, { ...surf(i % 2 ? 'creme' : 'ocre', 6, 1, (u, v) => [D + 0.004, -drop - v * (0.13 + 0.035 * Math.sin(u * Math.PI)), a + (c - a) * u]) }); }
    const cloth = this.c.mats.mesh('toile', merge(stripe), { mat: this.c.mats.double, look: () => ({ t: T.toile, r: 0.95 }) }); cloth.parent = sheet; metaOf(cloth).pick = { t: 'module', module: this.ent.id }; this.meshes.push(cloth); this.porter(cloth);
    const poles: TransformNode[] = []; for (const k of [-1, 1]) { const n = this.node('mat', [x + D, 0, z + k * (L / 2 - 0.04)]); yield* this.add('mat', [cyl('alu', 0.013, y - drop, [0, (y - drop) / 2, 0], 'y', 10), cyl('noir', 0.05, 0.012, [0, 0.006, 0], 'y', 12)], { parent: n }); poles.push(n); }
    const bulbs: Grp[] = [tube('noir', Array.from({ length: 13 }, (_, i) => [D - 0.02, -drop - 0.05 - (i % 2) * 0.035, -L / 2 + i * L / 12] as Vec3), 0.003, 5), ...Array.from({ length: 13 }, (_, i) => ball('plafonnier', 0.014, [D - 0.02, -drop - 0.075 - (i % 2) * 0.035, -L / 2 + i * L / 12], 8))]; const bl = yield* this.add('guirlande', bulbs, { parent: sheet, shadow: false }); void bl; void hl;
    this.deploy.push((t) => { sheet.setEnabled(t > 0.02); sheet.scaling.x = Math.max(0.02, t); sheet.scaling.y = Math.max(0.2, t); for (const p of poles) { p.setEnabled(t > 0.6); p.position.x = x + D * t; p.scaling.y = Math.min(1, 0.5 + t * 0.5); } });
  }
  private *terrasse(): Etapes {
    const S = this.ent.spec, lib = this.c.lib;
    if (lib.has('terrasse_garde_corps') && lib.has('terrasse_parasol')) {
      const y = this.lay.floorY, h = Math.max(0.6, (S.hei - y) / 0.85), g = lib.get('terrasse_garde_corps')!.groups.map((q) => xf(q, { s: [S.wid / 2.1, h, S.len / 3.8], p: [0, y - 0.6 * h, 0] })); yield* this.add('garde-corps', [...g, box('peinture', [S.wid - 0.02, 0.17, 0.02], [0, y - 0.09, S.len / 2], 0.004), ...[-1, 1].map((k) => box('peinture', [0.02, 0.17, S.len - 0.06], [k * S.wid / 2, y - 0.09, 0], 0.004))], { paint: true, cond: this.vive('coque') });
      const p = lib.get('terrasse_parasol')!, n = this.node('parasol', [0.45 * S.wid / 2.1, y, 0.6]), haut = p.groups.map((q) => garde(q, (_x, v, _z, r) => r > 0.1 && v > 1.2)), bas = p.groups.map((q) => garde(q, (_x, v, _z, r) => !(r > 0.1 && v > 1.2))), top = this.node('voile', [0, 2.18, 0], n); yield* this.add('parasol-pied', bas, { parent: n }); yield* this.add('voile', haut.map((q) => xf(q, { p: [0, -2.18, 0] })), { parent: top, look: (m) => (['creme', 'ocre', 'orange'].includes(m) ? { t: T.toile, r: 0.95 } : null) });
      this.deploy.push((k) => { const o = 0.1 + 0.9 * k; top.scaling.set(o, 1 + (1 - k) * 1.6, o); }); yield* this.rampes(0.5); return;
    }
    const s = this.ent.spec, l = this.lay, hw = s.wid / 2, hl = s.len / 2, y = l.floorY, H = Math.max(0.55, s.hei - y), g: Grp[] = [], rail = (a: Vec3, b: Vec3) => { const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.16)); const o: Grp[] = [tube('bois', [[a[0], y + H, a[2]], [b[0], y + H, b[2]]], 0.026, 10), box('acier', [Math.abs(b[0] - a[0]) + 0.03, 0.02, Math.abs(b[2] - a[2]) + 0.03], [(a[0] + b[0]) / 2, y + 0.07, (a[2] + b[2]) / 2], 0.004)]; for (let i = 0; i <= n; i++) { const t = i / n; o.push(cyl(i % 5 ? 'acier' : 'vert', i % 5 ? 0.006 : 0.017, H, [a[0] + (b[0] - a[0]) * t, y + H / 2, a[2] + (b[2] - a[2]) * t], 'y', 8)); } return o; };
    const e = 0.04; g.push(...rail([-hw + e, 0, -hl + e], [-hw + e, 0, hl - e]), ...rail([hw - e, 0, -hl + e], [hw - e, 0, hl - e]), ...rail([-hw + e, 0, hl - e], [hw - e, 0, hl - e]), box('peinture', [s.wid - 0.02, 0.17, 0.02], [0, y - 0.09, hl], 0.004), ...[-1, 1].map((k) => box('peinture', [0.02, 0.17, s.len - 0.06], [k * hw, y - 0.09, 0], 0.004))); yield* this.add('garde-corps', g, { paint: true, cond: this.vive('coque') });
    const gate = this.node('portillon', [-hw + e, 0, -hl + e]); yield* this.add('portillon', rail([-hw + e, 0, 0], [hw - e, 0, 0]).map((q) => xf(q, { p: [hw - e, 0, 0] })), { parent: gate });
    const px = -hw * 0.45, pz = hl * 0.35, para = this.node('parasol', [px, y, pz]); yield* this.add('parasol-pied', [cyl('bois_clair', 0.019, 2.25, [0, 1.12, 0], 'y', 12), cyl('fonte', 0.17, 0.05, [0, 0.025, 0], 'y', 20)], { parent: para }); const cap = this.node('voile', [0, 2.2, 0], para), seg = 8, parts: Grp[] = [];
    for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, m = i % 2 ? 'creme' : 'orange'; parts.push(surf(m, 4, 6, (u, v) => { const a = a0 + (a1 - a0) * u, r = 1.12 * v * (1 - 0.05 * Math.sin(u * Math.PI) * v); return [Math.sin(a) * r, -0.32 * v ** 1.5, Math.cos(a) * r]; })); } const ma = this.c.mats.mesh('voile', merge(parts), { mat: this.c.mats.double, look: () => ({ t: T.toile, r: 0.95 }) }); ma.parent = cap; metaOf(ma).pick = { t: 'module', module: this.ent.id }; this.meshes.push(ma); this.porter(ma);
    // tapis de piste, guirlande sur deux mâts
    const gl: Grp[] = [...[-1, 1].map((k) => cyl('vert', 0.016, 1.9, [k * (hw - 0.05), y + 0.95, -hl + 0.06], 'y', 10)), ...[-1, 1].map((k) => cyl('vert', 0.016, 1.9, [k * (hw - 0.05), y + 0.95, hl - 0.06], 'y', 10))], corde = (a: Vec3, b: Vec3) => { const N = 12, P = (i: number): Vec3 => { const t = i / N; return [a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * 0.22, a[2] + (b[2] - a[2]) * t]; }; gl.push(tube('noir', Array.from({ length: N + 1 }, (_, i) => P(i)), 0.003, 5)); for (let i = 1; i < N; i++) { const p = P(i); gl.push(ball('plafonnier', 0.016, [p[0], p[1] - 0.025, p[2]], 8)); } }, t = y + 1.88, x = hw - 0.05, zz = hl - 0.06; corde([-x, t, -zz], [-x, t, zz]); corde([x, t, -zz], [x, t, zz]); corde([-x, t, zz], [x, t, zz]);
    yield* this.add('guirlande', gl, { shadow: false }); this.deploy.push((k) => { gate.rotation.y = -k * 1.9; const o = 0.09 + 0.91 * k; cap.scaling.set(o, 1 + (1 - k) * 2.2, o); }); yield* this.rampes(0.5);
  }
  private *plateau(): Etapes { yield* this.rampes(1); const s = this.ent.spec, l = this.lay; if (s.rack) { const c = this.c.lib.get('canoe'); if (c) yield* this.add('canoe', c.groups.map((g) => xf(g, { p: [s.wid * 0.18, l.floorY + 0.34, 0], s: [1, 1, Math.min(1, (s.len + 0.2) / 3.2)] })), { cond: 1 }); } }
  /** Rampes : verticales en route, au sol quand la remorque est déployée. */
  private *rampes(k: number): Etapes { const R = this.c.lib; if (R.has('rampe')) { const y = this.lay.floorY, n = this.node('rampes', [0, y, -this.ent.spec.len / 2]); yield* this.add('rampes', R.get('rampe')!.groups.map((g) => xf(g, { s: [Math.min(1, this.ent.spec.wid / 1.95) * (k < 1 ? 0.6 : 1), y / 0.6, 1] })), { parent: n, cond: this.vive('coque') }); this.deploy.push((t) => { n.rotation.x = (Math.PI / 2 + 0.345) * (1 - t); }); return; } const s = this.ent.spec, l = this.lay, y = l.floorY - 0.02, L = 1.55, w = k === 1 ? 0.42 : 0.7, n = this.node('rampes', [0, y, -s.len / 2 - 0.02]), g: Grp[] = []; for (const x of k === 1 ? [-0.52, 0.52] : [0]) { g.push(box('acier', [0.03, 0.045, L], [x - w / 2, 0, -L / 2], 0.006), box('acier', [0.03, 0.045, L], [x + w / 2, 0, -L / 2], 0.006)); for (let i = 0; i < 9; i++) g.push(box(k === 1 ? 'alu' : 'bois', [w, 0.018, k === 1 ? 0.045 : 0.13], [x, 0.004, -0.1 - i * (L - 0.2) / 8], 0.004)); } yield* this.add('rampes', g, { parent: n, cond: this.vive('coque') }); const down = Math.asin(Math.min(0.9, (y + 0.0) / L)); this.deploy.push((t) => { n.rotation.x = (Math.PI / 2) * (1 - t) - down * t; }); }

  // ------------------------------------------------------------------ roues
  private *roues(): Etapes {
    const s = this.ent.spec, car = isCar(s.kind), c = this.cond('roues'), cv = this.vive('roues'), mod = s.modele ? modeleDe(s.modele) : null, choix = s.roues, nr = choix ? `roue_${choix.cle}` : mod?.roue, mr = nr ? this.jantes.get(nr) : null, me = !choix && mod?.enjoliveur ? this.jantes.get(mod.enjoliveur) : null, p = mr ? { groups: merge([...mr.groups, ...(me?.groups ?? [])]) } : this.c.lib.get(c < 0.45 ? 'roue_rouillee' : 'roue')!, kl = s.wheelR / 0.36, k = mr ? s.wheelR / RAYON[nr!]! : kl, kw = mr ? 1 : car ? 1 + s.fender * 1.2 : 0.78, teinte = choix ? (choix.jante ? (m: string) => (m === 'jante' ? { c: choix.jante!, r: 0.42, m: 0.35 } : null) : undefined) : mod?.enjoliveur ? (m: string) => (m === 'jante' ? { c: mod.toit, r: 0.45 } : null) : undefined /* sous l'enjoliveur, le bord de jante suit la teinte claire du véhicule */, fin = yield* this.c.mats.mailler('roue', p.groups, { cond: cv, vif: true, ...(teinte && { look: teinte }) }), loin = yield* this.c.mats.mailler('roue-loin', this.far(c), { cond: cv, vif: true, ...(teinte && { look: teinte }) }); this.vifs.push({ m: fin, cond: cv, bosse: null, off: [0, 0, 0] }, { m: loin, cond: cv, bosse: null, off: [0, 0, 0] });
    this.lay.wheels.forEach((w, i) => { const pivot = this.node('roue', [w.x, w.r, w.z]), spin = this.node('jante', [0, 0, 0], pivot), one = i ? fin.createInstance === undefined ? fin : (fin.clone('roue', spin) as Mesh) : fin, two = i ? (loin.clone('roue-loin', spin) as Mesh) : loin; for (const m of [one, two]) { m.parent = spin; { const r = m === two ? kl : k; m.scaling.set(kw, r, r); } m.rotation.y = w.x < 0 ? Math.PI : 0; m.metadata = null; const q = metaOf(m); q.pick = { t: 'module', module: this.ent.id }; q.hab = { ...metaOf(fin).hab ?? this.c.mats.hab(), pivot: [0, 0.3, 0] }; m.receiveShadows = true; this.meshes.push(m); this.porter(m, m !== two); } two.setEnabled(false); this.wheels.push({ pivot, spin, fin: one, loin: two, steer: w.steer, i, y: w.r, dir: 1 }); });
  }
  private far(c: number): Grp[] { const j = c < 0.45 ? 'rouille' : 'jante'; return [xf(lathe('caoutchouc', [[0.2, -0.1], [0.34, -0.1], [0.36, -0.07], [0.36, 0.07], [0.34, 0.1], [0.2, 0.1]], 18), { r: [0, 0, -Math.PI / 2] }), xf(lathe(j, [[0.215, 0.1], [0.17, 0.03], [0.08, 0.05], [0, 0.03]], 16), { r: [0, 0, -Math.PI / 2] }), cyl('noir', 0.2, 0.1, [-0.04, 0, 0], 'x', 14)]; }

  // ------------------------------------------------------------------ animation
  poser(p: Pose, m: Motion) { this.root.position.set(...p.p); this.root.rotationQuaternion!.set(...p.q); this.motion = m; }
  /** Le bord haut de la glace descend le long de sa propre pente : elle reste dans l'épaisseur de la portière. */
  private glisser() { for (const v of this.vitres) { const s = 1 - this.vrai.vitreA[v.k]; v.m.setEnabled(s > 0.02); if (s <= 0.02) continue; v.m.scaling.set(s, s, 1); v.m.position.set(v.bas[0] * (1 - s), v.bas[1] * (1 - s), 0); } }
  private pose() {
    // le marchepied sort avec la porte et rentre sous le plancher quand elle se ferme
    if (this.marche) { const t = Math.min(1, this.doorA * 1.6); this.marche.position.x = this.ent.spec.wid / 2 - 0.37 * (1 - t); this.marche.position.y = Math.max(0, this.lay.floorY - 0.26) * (1 - t); this.marche.scaling.y = 0.35 + 0.65 * t; }
    if (this.porte) this.porte.rotation.y = -this.doorA * 1.85; for (const c of this.curtains) { const w = c.w * (0.17 + 0.345 * this.curA); c.m.scaling.z = -c.k * w; c.m.scaling.x = 1.25 - 0.45 * this.curA; if (this.leger) { this.c.shadows?.removeShadowCaster(c.m, false); if (this.curA > 0.1) this.c.shadows?.addShadowCaster(c.m, false); } } for (const f of this.deploy) f(this.depA * this.depA * (3 - 2 * this.depA)); for (const b of this.battants) b.n.rotation.y = b.a * this.doorA * this.doorA * (3 - 2 * this.doorA); this.c.dirty++;
  }
  /** Part de lumière du ciel qui entre dans la cellule : surface vitrée, rideaux, porte ouverte. */
  /** part de jour déjà appliquée aux garnitures */ private jour = 0; /** nuit sans lampe, à bord : l'œil s'habitue au noir et distingue les meubles */ private penombre = 0;
  private applyAmb() { const q = this.coque; if (q) { const a = q.baies.reduce((s, b) => s + b.w * b.h, 0); this.amb = Math.min(1.75, 0.6 + a * 0.42) * (1 - this.curA * 0.72) + this.doorA * 0.12; this.amb *= 1 + this.penombre * (this.leger ? 1.1 : 0.7); } else this.amb = isCar(this.ent.spec.kind) ? 0.62 + 0.93 * this.jour : 1; /* un habitacle vitré reçoit le ciel de tous côtés, et ses garnitures se renvoient cette lumière ; la nuit il reste sombre */ const fen = isCar(this.ent.spec.kind) ? (this.ent.spec.modele ? modeleDe(this.ent.spec.modele)!.ceinture ?? 1.12 : 1.12) : 0; for (const m of this.solidIn) { const h = metaOf(m).hab!; h.amb = this.amb; h.fen = m.parent === this.corps ? fen : 0; } }
  montrer(on: boolean) { if (this.baie) this.baie.montre = on; } dessous(on: boolean) { this.baie?.sous(on); }
  /** Milieu de la baie dans le monde : d'où part le moteur qu'on lève. */ departMoteur() { return this.baie?.depart() ?? null; }
  /** Quelqu'un monte ou descend : la portière de son côté s'ouvre, puis se referme. */
  portiere(place: number) { const s = this.lay.seats[place]; if (!s || !this.portieres.length) return; const k = s.x < 0 ? 'G' : 'D', t = this.tirees[k]; this.tirees[k] = t < 0.36 ? t : t < 0.92 ? 0.36 : t < 1.3 ? 0.36 * (1.3 - t) / 0.38 : 0; }
  private battre() { for (const q of this.portieres) { const t = this.tirees[q.k < 0 ? 'G' : 'D'], u = t < 0.36 ? t / 0.36 : t < 0.92 ? 1 : Math.max(0, 1 - ((t - 0.92) / 0.38) ** 2); q.n.rotation.y = -q.k * 1.05 * (t < 0.36 ? 1 - (1 - u) ** 2 : u); } this.c.dirty++; }
  private boites = new Map<number, { x0: number; x1: number; y0: number; y1: number; z0: number }>();
  /** Poignée de la portière d'une place, dans le monde, portière en mouvement comprise : vers l'arrière du battant, dehors ou dedans. */
  poignee(place: number, dedans: boolean): { p: Vec3; cote: -1 | 1 } | null {
    const s = this.lay.seats[place], k = s && s.x < 0 ? -1 : 1, q = s && this.portieres.find((o) => o.k === k); if (!q) return null; let b = this.boites.get(k);
    if (!b) { b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9 }; for (const m of q.n.getChildMeshes(true)) { if (this.glass.includes(m as Mesh)) continue; const e = m.getBoundingInfo().boundingBox, o = m.position; b.x0 = Math.min(b.x0, e.minimum.x + o.x); b.x1 = Math.max(b.x1, e.maximum.x + o.x); b.y0 = Math.min(b.y0, e.minimum.y + o.y); b.y1 = Math.max(b.y1, e.maximum.y + o.y); b.z0 = Math.min(b.z0, e.minimum.z + o.z); } if (b.z0 > 1e8) return null; this.boites.set(k, b); }
    const h = Math.min(0.62, (b.y1 - b.y0) * 0.56), t = Vector3.TransformCoordinates(new Vector3(dedans ? (k < 0 ? b.x1 : b.x0) : k < 0 ? b.x0 : b.x1, b.y0 + h - (dedans ? 0.06 : 0), b.z0 * (dedans ? 0.45 : 0.86)), q.n.computeWorldMatrix(true)); return { p: [t.x, t.y, t.z], cote: k };
  }
  tick(dt: number, env: Env, d2: number, mine: boolean) {
    if (this.fourni) { const n = niveau(d2, this.fin, this.c.quality); if (n !== this.fin && !this.travail) { this.fin = n; this.vue = null; } }
    const clair = env.day * (1 - env.rain * 0.25); if (Math.abs(clair - this.jour) > 0.02) { this.jour = clair; this.applyAmb(); } { const v = mine && !this.ent.state.lamp ? 1 - env.day : 0, n = this.penombre + Math.max(-dt * 2, Math.min(dt * 0.5, v - this.penombre)); if (Math.abs(n - this.penombre) > 1e-3) { this.penombre = n; this.applyAmb(); } }
    this.baie?.tick(dt, d2, this.motion.lights);
    if (this.tirees.G < 1.6 || this.tirees.D < 1.6) { this.tirees.G += dt; this.tirees.D += dt; this.battre(); }
    const s = this.ent.state, to = (v: number, t: number, k: number) => { const n = v + Math.max(-dt * k, Math.min(dt * k, t - v)); return Math.abs(n - t) < 1e-4 ? t : n; }, a = to(this.doorA, s.door ? 1 : 0, 2.2), b = to(this.curA, s.curtain ? 1 : 0, 1.5), c = to(this.depA, s.deployed ? 1 : 0, 0.8); if (a !== this.doorA || b !== this.curA || c !== this.depA) { this.doorA = a; this.curA = b; this.depA = c; this.pose(); this.applyAmb(); }
    { const g = to(this.gantsA, s.gants ? 1 : 0, 2.6), k = to(this.coffreA, s.coffre ? 1 : 0, 1.3); if (g !== this.gantsA || k !== this.coffreA) { this.gantsA = g; this.coffreA = k; this.ouvrirCasiers(); } }
    { const g = to(this.vitreA.vitreG, s.vitreG ? 1 : 0, 0.55), d = to(this.vitreA.vitreD, s.vitreD ? 1 : 0, 0.55); if (g !== this.vitreA.vitreG || d !== this.vitreA.vitreD) { this.vitreA.vitreG = g; this.vitreA.vitreD = d; this.glisser(); } }
    const m = this.motion, near = d2 < (env.quality === 'haut' ? 900 : env.quality === 'moyen' ? 484 : 196), fine = d2 < (env.quality === 'haut' ? 324 : env.quality === 'moyen' ? 120 : 30);
    // le levier passe par le point mort entre deux rapports : grille en H, marche arrière à droite
    if (this.levier && near) { const v = Math.abs(m.speed), H = [0, 6.5, 13, 21, 99], r = this.rapport; if (m.speed < -0.6) this.rapport = -1; else if (v < 0.4) this.rapport = 0; else if (m.rapport) this.rapport = m.rapport; else if (r <= 0) this.rapport = 1; else if (r < 4 && v > H[r]! + 0.5) this.rapport++; else if (r > 1 && v < H[r - 1]! - 0.8) this.rapport--;
      const g = this.rapport, bx = g === 0 ? 0 : g === -1 ? 0.13 : g < 3 ? -0.13 : g < 5 ? 0 : 0.1, bz = g === 0 ? 0 : g === -1 ? -0.17 : g % 2 ? 0.17 : -0.17, k = dt * 1.5, L = this.lev, pas = (a: number, b: number) => a + Math.max(-k, Math.min(k, b - a)); if (Math.abs(L[0] - bx) > 1e-3) { if (Math.abs(L[1]) > 0.02) L[1] = pas(L[1], 0); else L[0] = pas(L[0], bx); } else L[1] = pas(L[1], bz); this.levier.rotation.set(L[1], 0, -L[0]); }
    // pédales : gaz exact au poste local, deviné d'après l'allure ailleurs ; le débrayage descend tant que le levier voyage
    if (this.pedales.length && near && dt > 0) {
      const v = Math.abs(m.speed), acc = (v - this.vPrec) / dt, g = this.rapport, L = this.lev, but = g === 0 ? 0 : g === -1 ? -0.17 : g % 2 ? 0.17 : -0.17, passe = Math.abs(L[1] - but) > 0.02 && v > 0.3, gaz = passe ? 0 : m.brake ? 0 : m.gaz ?? (v < 0.4 ? 0 : Math.min(1, Math.max(0, 0.25 + acc * 0.35))), k = this.appuis, B = [passe ? 1 : 0, m.brake ? 0.85 : 0, gaz]; this.vPrec = v;
      for (const i of [0, 1, 2] as const) { k[i] += (B[i]! - k[i]) * (1 - Math.exp(-dt * (i === 2 ? 9 : 14))); this.pedales[i]!.rotation.x = -COURSE * k[i]; }
    }
    for (const w of this.wheels) { w.pivot.position.y = w.y + ((m.wheelComp[w.i] ?? 0.09) - 0.09); w.pivot.rotation.y = w.steer ? m.steer : 0; w.spin.rotation.x = (m.wheelSpin[w.i] ?? 0) % (Math.PI * 2); if (w.fin.isEnabled(false) !== fine) { w.fin.setEnabled(fine); w.loin.setEnabled(!fine); } }
    for (const x of this.cabin) if (x.isEnabled(false) !== near) x.setEnabled(near);
    if (this.ent.habitacle !== this.habitVu) this.habiller(); this.habit?.tick(dt, this.hote(), Math.sqrt(d2), near);
    { const o = !(this.leger && mine && isCar(this.ent.spec.kind) && this.aBord(env.camera)); for (const x of this.dehors) if (x.isVisible !== o) x.isVisible = o; for (const w of this.wheels) if (w.fin.isVisible !== o) w.fin.isVisible = w.loin.isVisible = o; if (this.ligne && this.ligne.isVisible !== o) this.ligne.isVisible = o; const f = this.baie?.ferme; if (f && f.isVisible !== o) f.isVisible = o; }
    if (this.coque) { const o = !this.leger || mine || d2 < 2025; for (const x of this.solidIn) if (x.isVisible !== o) x.isVisible = o; }
    // clignotants : braquage franc et maintenu à faible allure
    this.blinkT = Math.abs(m.steer) > 0.2 && Math.abs(m.speed) < 11 && m.lights ? Math.sign(m.steer) * Math.min(1, Math.abs(this.blinkT) + dt * 2.5) : Math.abs(this.blinkT) < 0.05 ? 0 : this.blinkT * (1 - dt * 3); this.blink = (this.blink + dt * 1.5) % 1; const on = Math.abs(this.blinkT) > 0.6 && this.blink < 0.5 ? 1 : 0, night = 1 - env.day, dark = 1 - env.day * 0.75;
    const lit = m.lights && (env.day < 0.75 || env.rain > 0.25) ? 1 : m.lights ? 0.35 : 0, red = (m.brake ? 5 : 0) + lit * (0.5 + night * 0.7), dome = s.lamp ? 1 : 0; this.nuit = night;
    for (const x of this.meshes) { const h = (x.metadata as { hab?: Hab } | null)?.hab; if (!h) continue; h.red = red; h.left = s.detresse ? +(this.blink < 0.5) * 4 : this.blinkT < 0 ? on * 4 : 0; h.right = s.detresse ? +(this.blink < 0.5) * 4 : this.blinkT > 0 ? on * 4 : 0; h.head = lit * (2.2 + night * 5); h.recul = m.recul ? 5 : 0; h.dome = dome * (1.6 + dark * 2.2); h.night = Math.max(0.5 * env.day, 0.05 + lit * (0.25 + night * 0.9)); // de jour, les chiffres clairs restent lisibles dans l'ombre de la casquette
      h.dust = this.dirt * (1 - env.wetness * 0.6); }
    if (this.puits) metaOf(this.puits).hab!.dome = dome * dark * 0.7 + env.day * (1 - env.rain * 0.5) * 0.9;
    for (const q of this.curtains) metaOf(q.m).hab!.lamp = this.curA * (Math.min(1.3, dome + this.lueur * 0.8) * 0.32 * dark + env.day * (this.inside ? 0.22 : 0.02));
    for (const h of this.prises) h.isPickable = this.inside;
    if (this.inside !== mine) { this.inside = mine; for (const g of this.glass) if (g !== this.windshield) g.material = mine ? this.c.mats.glassIn : this.c.mats.glass; }
    if (this.rain && this.windshield) { // quatre vitesses : par à-coups sous la bruine, puis lente, rapide et très rapide
      const vif = this.vivant, wet = vif && env.rain > 0.02, sp = env.rain < 0.18 ? 0.5 : env.rain < 0.5 ? 0.55 : env.rain < 0.8 ? 0.85 : 1.15, repos = wet && env.rain < 0.18 ? 3.2 : 0; this.balais = wet && this.attente <= 0 ? sp : 0;
      if (this.attente > 0) this.attente -= dt; else if (wet || this.wipe % 1 > 0.02) { const was = this.wipe; this.wipe += dt * sp; if (Math.floor(was) !== Math.floor(this.wipe)) { if (!wet) this.wipe = 0; else if (repos) { this.wipe = Math.floor(this.wipe); this.attente = repos; } } }
      const vkm = Math.abs(m.speed), froid = Math.min(1, Math.max(0, env.rain * 0.7 + (1 - env.day) * 0.25)), cible = mine && vif ? Math.max(0, froid * (this.tiede ? 0.3 : 1) - this.fenetre * 0.6) : 0; this.buee += (cible - this.buee) * (1 - Math.exp(-dt / (cible > this.buee ? 28 : 14))); this.coule += dt * 0.12 * Math.max(-7, 1 - (vkm / 11) ** 2);
      const ph = this.wipe % 1, k = ph < 0.5 ? ph * 2 : 2 - ph * 2; for (const w of this.wipers) Quaternion.RotationAxisToRef(AXE, k * 1.86, w.rotationQuaternion!);
      const r = this.rain; r.setFloat('coule', this.coule % 1000); r.setFloat('buee', this.buee); r.setFloat('reflet', vif && mine ? env.day * (1 - env.rain * 0.6) : 0); r.setFloat('pluie', vif ? Math.max(env.rain, (env.wetness - 0.3) * 0.25) : 0); r.setFloat('vit', Math.abs(m.speed)); r.setFloat('phase', ph); r.setFloat('actif', wet || ph > 0.02 ? 1 : 0); r.setFloat('jour', Math.max(0.03, env.day)); r.setFloat('sale', vif ? this.dirt * 0.8 * (1 - Math.min(1, env.rain * 2)) : 0); r.setVector3('oeil', new Vector3(...env.camera)); r.setFloat('hdr', this.c.scene.imageProcessingConfiguration.applyByPostProcess ? 1 / Math.max(0.02, this.c.scene.imageProcessingConfiguration.exposure) : 0); }
  }
  /** L'œil est-il dans la cabine ? Assis mais vu de dehors, le véhicule reste entier. */
  private aBord(e: readonly number[]) { const s = this.ent.spec, l = Vector3.TransformCoordinates(new Vector3(e[0], e[1], e[2]), Matrix.Invert(this.root.getWorldMatrix())); return Math.abs(l.x) < s.wid / 2 && Math.abs(l.z) < s.len / 2 && l.y > this.lay.floorY && l.y < s.hei; }
  /** Poussière et boue ramassées en route, ou emportées par la pluie : `d` par seconde. */
  salir(d: number, dt: number) { this.dirt = Math.max(Math.min(this.fond, 0.12), Math.min(1, this.dirt + d * dt)); }
  nuit = 0;
  /** Puissance des lampes posées et allumées dans ce module : elle transparaît par les rideaux tirés. */
  lueur = 0;
  /** Ramène les émissions à l'exposition de la scène : un feu garde son éclat de jour comme de nuit. */
  eclat(g: number) { for (const x of this.meshes) { const h = (x.metadata as { hab?: Hab } | null)?.hab; if (h) { h.red *= g; h.left *= g; h.right *= g; h.head *= g; h.recul *= g; h.dome *= g; h.night *= g; } } for (const q of this.curtains) metaOf(q.m).hab!.lamp *= g; }
  /** Sources lumineuses réelles demandées à la réserve commune. */
  lampes(): Lampe[] {
    const out: Lampe[] = [], s = this.ent.state;
    if (this.motion.lights && this.jour < 0.6 && isCar(this.ent.spec.kind)) { const L = this.ent.spec, q = Vector3.TransformCoordinates(new Vector3(0, 0.78, -L.len / 2 - 0.22), this.root.getWorldMatrix()); out.push({ p: [q.x, q.y, q.z], color: [1, 0.05, 0.02], power: (this.motion.brake ? 0.6 : 0.2) * (1 - this.jour), range: this.motion.brake ? 5 : 3.5 }); } // les feux arrière rougissent la route et la face de la remorque
    if (s.lamp) { const L = this.ent.spec, w = this.root.getWorldMatrix().m, at = (x: number, y: number, z: number): Vec3 => [w[0]! * x + w[4]! * y + w[8]! * z + w[12]!, w[1]! * x + w[5]! * y + w[9]! * z + w[13]!, w[2]! * x + w[6]! * y + w[10]! * z + w[14]!]; if (this.coque) { out.push({ p: at(0, L.hei - 0.45, -0.1), color: [1, 0.72, 0.42], power: 1.5, range: 4.2 }); if (this.depA > 0.8 && L.kind !== 'cuisine') out.push({ p: at(L.wid / 2 + 1.3, 1.75, 0), color: [1, 0.72, 0.42], power: 2.4, range: 6 }); } else { const g = L.modele ? modeleDe(L.modele).lampe : null; /* sous le globe, pour ne pas brûler le pavillon */ out.push(g ? { p: at(g.p[0], g.p[1] - 0.16, g.p[2]), color: [1, 0.74, 0.45], power: g.force, range: 4 } : { p: at(0, 1.9, 0), color: [1, 0.74, 0.45], power: 1.4, range: 6 }); } } return out; }
  /** Seule la finesse de la livrée change : les maillages restent, l'ancienne livrée s'affiche jusqu'à l'échange. */
  setQuality() { if (!this.ent) return; this.varnish(); this.vue = null; }
  dispose() { this.baie?.dispose(); this.clear(); this.livery?.dispose(); if (this.paint) this.c.mats.drop(this.paint); this.rain?.dispose(); this.root.dispose(); }
}
/** Bosse au milieu du capot : de quoi loger un moteur plus haut que prévu. */
function bomber(g: Grp, z0: number): Grp { const pos = g.pos.slice(); for (let i = 0; i < pos.length; i += 3) { const x = pos[i]! / 0.4, z = (pos[i + 2]! - z0) / 0.42, d = x ** 4 + z ** 4; pos[i + 1] = pos[i + 1]! + 0.085 / (1 + d * d * 4); } return { ...g, pos }; }
const AXE = new Vector3(0, 0.404, 0.913).normalize();
/** Garde les triangles dont le centre vérifie la condition. */
function garde(g: Grp, f: (x: number, y: number, z: number, r: number) => boolean): Grp { const idx: number[] = []; for (let i = 0; i < g.idx.length; i += 3) { const c = [0, 1, 2].map((k) => (g.pos[g.idx[i]! * 3 + k]! + g.pos[g.idx[i + 1]! * 3 + k]! + g.pos[g.idx[i + 2]! * 3 + k]!) / 3) as Vec3; if (f(...c, Math.hypot(c[0], c[2]))) idx.push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!); } return { ...g, idx }; }
/** Garde les triangles d'un seul côté de x = at. */
function coupe(g: Grp, k: number, at = 0): Grp { const idx: number[] = []; for (let i = 0; i < g.idx.length; i += 3) { const x = (g.pos[g.idx[i]! * 3]! + g.pos[g.idx[i + 1]! * 3]! + g.pos[g.idx[i + 2]! * 3]!) / 3 - at; if (x * k > 0) idx.push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!); } return { ...g, idx }; }
