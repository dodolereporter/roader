/** Modèles du catalogue : une famille par GLB, lue à la première demande, un nœud à la fois. Trois niveaux de détail fondus l'un dans l'autre ;
 *  le lointain est groupé par modèle en instances. Rien n'est construit d'un coup : un chantier par scène étale les envois à la carte graphique. */
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { AbstractEngine, Material, Mesh, PBRMaterial, Scene, ShadowGenerator, SubMesh, UniformBuffer } from '@babylonjs/core';
import { CATALOGUE, MATIERES, type CatalogueDef, type ItemEnt, type ItemKey } from '@roader/content';
import type { Grp, Piece } from './geo.ts';
import { bourgsAutour, COUCHE0, COUCHES, ECRAN, Etoffes, IMPRIME, type Descente } from './etoffes.ts';
import { metaOf, newHab, T, type Look, type Materials } from './matieres.ts';
import { Glb, loadGlb, piecesOf } from './models.ts';

const fiche = (k: ItemKey) => (CATALOGUE as Record<string, CatalogueDef>)[k];
export const duCatalogue = (k: ItemKey) => k in CATALOGUE;
const base = `${import.meta.env?.BASE_URL ?? '/'}models/`;
/** Par image : octets envoyés et temps de calcul. Un modèle plus lourd passe seul. */
const OCTETS = 900_000, TEMPS = 4;
/** Distances de passage, en mètres ; un peu moins au retour pour ne pas hésiter. Une porte ouverte ou une lampe allumée se remarque de plus loin. */
const PROCHE = 4.2, LOIN = 15, LOIN_OUVERT = 25, FONDU = 0.35;

// -------------------------------------------------------------- lecture
interface Famille { glb: Glb; noeuds: Map<string, number> }
class Familles {
  private lues = new Map<string, Famille | null>(); private file = new Map<string, Set<() => void>>();
  /** La famille, null si elle manque, undefined tant qu'elle arrive. */
  lire(f: string, quand?: () => void): Famille | null | undefined {
    const l = this.lues.get(f); if (l !== undefined) return l; const a = this.file.get(f); if (a) { if (quand) a.add(quand); return undefined; }
    const s = new Set<() => void>(quand ? [quand] : []); this.file.set(f, s);
    void loadGlb(base + f).then((g) => { this.lues.set(f, g ? { glb: g, noeuds: new Map(g.json.nodes.map((n, i) => [n.name ?? '', i])) } : null); if (!g) console.warn('Catalogue : fichier absent', f); this.file.delete(f); for (const q of s) q(); }); return undefined;
  }
}
const familles = new Familles();
/** Va chercher d'avance le fichier d'un objet qui va apparaître sous les yeux du joueur. */
export const prechargerObjet = (k: ItemKey) => { const d = fiche(k); if (d) familles.lire(d.fichier); };
/** Un seul nœud, converti à la demande : la famille entière coûterait un à-coup et beaucoup de mémoire. */
function piece(F: Famille, noeud: string): Piece | null {
  const i = F.noeuds.get(noeud); if (i === undefined) return null;
  return piecesOf(Object.assign(Object.create(Glb.prototype) as Glb, F.glb, { json: { ...F.glb.json, scene: 0, scenes: [{ nodes: [i] }] } })).get(noeud) ?? null;
}
/** Teintes par sommet du niveau lointain, en couleurs linéaires. */
function teintes(F: Famille, noeud: string): number[] {
  const j = F.glb.json, out: number[] = [], m = j.nodes[F.noeuds.get(noeud)!]!.mesh!;
  for (const p of j.meshes[m]!.primitives) { const n = j.accessors[p.attributes.POSITION!]!.count, i = p.attributes.COLOR_0; if (i === undefined) { for (let k = 0; k < n; k++) out.push(0.4, 0.4, 0.4); continue; } const C = F.glb.read(i), w = C.length / n; for (let k = 0; k < n; k++) out.push(C[k * w]!, C[k * w + 1]!, C[k * w + 2]!); } return out;
}
const deplacer = (g: Grp[], p: readonly number[]): Grp[] => g.map((q) => ({ ...q, pos: q.pos.map((v, i) => v + p[i % 3]!) }));
/** Géométrie complète d'un objet, pour la silhouette de pose. */
export function groupesCatalogue(e: ItemEnt): Grp[] | null {
  const d = fiche(e.def); if (!d) return null; const F = familles.lire(d.fichier); if (!F) return null; const o = e.state.open && d.formeOuverte, corps = piece(F, e.def + (o ? '_ouvert_l1' : '_l1')) ?? piece(F, e.def); if (!corps) return null;
  return [...corps.groups, ...(o ? [] : (d.mobiles ?? []).flatMap((m) => { const q = piece(F, m.noeud + '_l1') ?? piece(F, m.noeud); return q ? deplacer(q.groups, m.pivot) : []; }))];
}

// -------------------------------------------------------------- aspect
const lin = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2)); };
type Matiere = (typeof MATIERES)[string];
/** Matière à montrer ; la couleur propre de l'objet remplace sa matière de teinte. */
function habits(d: CatalogueDef, couleur: string): (m: string) => Matiere | null {
  const propre = couleur && couleur.toLowerCase() !== d.color.toLowerCase(), v = propre ? (d.variantes ?? []).find((k) => MATIERES[k]?.c.toLowerCase() === couleur.toLowerCase()) : undefined;
  return (m) => { const q = MATIERES[propre && m === d.teinte && v ? v : m]; return q ? (propre && m === d.teinte ? { ...q, c: couleur } : q) : null; };
}
const rang = (q: Matiere | null) => (q?.tex ? (COUCHES as readonly string[]).indexOf(q.tex) : -1);
const aspect = (h: (m: string) => Matiere | null) => (m: string): Partial<Look> | null => { const q = h(m), k = rang(q); return q && { c: q.c, r: q.r, m: q.m, t: T.livree, e: q.tex === 'imprimes' ? (q.lueur ? ECRAN : IMPRIME) : q.lueur ? 1 : k >= 0 ? COUCHE0 + k : 0 }; };
const genre = (g: Grp) => (MATIERES[g.mat]?.alpha !== undefined ? 'verre' : 'plein');

/** Fondu tramé : ce qui sort et ce qui entre se partagent les mêmes pixels, sans trou ni transparence à trier. */
class Fondu extends MaterialPluginBase {
  constructor(m: Material) { super(m as PBRMaterial, 'Fondu', 130, {}, true, false); this.registerForExtraEvents = true; this._enable(true); }
  override getClassName() { return 'Fondu'; }
  override isCompatible(l: ShaderLanguage) { return l === ShaderLanguage.GLSL; }
  override getUniforms() { return { externalUniforms: ['uFondu'] }; }
  override hardBindForSubMesh(_u: UniformBuffer, _s: Scene, _e: AbstractEngine, sub: SubMesh) { sub.effect?.setFloat('uFondu', (sub.getRenderingMesh().metadata as { fondu?: number } | null)?.fondu ?? 2); }
  override getCustomCode(type: string): { [k: string]: string } | null { return type === 'vertex' ? null : { CUSTOM_FRAGMENT_DEFINITIONS: 'uniform float uFondu;', CUSTOM_FRAGMENT_MAIN_BEGIN: 'float tr=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(uFondu>=0.?tr>uFondu:tr<-uFondu)discard;' }; }
}

// -------------------------------------------------------------- chantier
interface Etape { octets: number; attend?: Descente[]; faire(): void }
/** Géométrie partagée par tous les exemplaires d'un modèle : maillages cachés, clonés sans nouvel envoi. */
interface Modele { meshes: Mesh[]; pret: boolean; prio: number; attend: Set<() => void>; etape(): Etape | null }
interface Lot { mesh: Mesh; membres: Exemplaire[]; m: Float32Array; sale: boolean }

class Regie {
  private modeles = new Map<string, Modele>(); private file: Modele[] = []; private lots = new Map<string, Lot>(); private neufs = new Set<Exemplaire>(); private lotsNeufs = 0; private plein: PBRMaterial | null = null; private fondus = new Map<Material, PBRMaterial>(); private etoffes: Etoffes;
  /** Relevé pour les essais : pire image et total. */ readonly mesures = { octetsMax: 0, tempsMax: 0, octets: 0, modeles: 0 };
  constructor(private scene: Scene, private mats: Materials) { this.etoffes = new Etoffes(scene, mats, `${base}catalogue/textures/`, mats.quality); scene.onBeforeRenderObservable.add(() => this.image()); (scene.metadata ??= {}).catalogue = this; }
  stats() { return { ...this.mesures, textures: this.etoffes.octets, attente: this.file.length, lots: [...this.lots.values()].filter((l) => l.membres.length).length, instances: [...this.lots.values()].reduce((a, l) => a + l.membres.length, 0) }; }
  /** Un exemplaire tout juste posé : son niveau se choisit à l'image suivante, une fois sa place connue. */
  accueillir(e: Exemplaire) { this.neufs.add(e); }
  oublier(e: Exemplaire) { this.neufs.delete(e); }

  private matiere() { return (this.plein ??= this.etoffes.matiere('catalogue')); }
  /** Jumeau tramé d'une matière, employé le temps d'un fondu. */
  fondu(m: Material | null): PBRMaterial | null {
    if (!m || m === this.mats.glassIn) return null; let f = this.fondus.get(m); if (!f) { f = this.etoffes.matiere(m.name + ' fondu'); new Fondu(f); this.fondus.set(m, f); } return f;
  }

  modele(F: Famille, d: CatalogueDef, couleur: string, noeud: string, prio: number, /** pièces versées dans la même géométrie, à leur pivot */ joints: { noeud: string; pivot: readonly number[] }[] = [], forme?: Forme): Modele {
    const cle = noeud + (joints.length ? '+' : '') + couleur + (forme ? '|' + forme.cle : ''); let M = this.modeles.get(cle); if (M) { if (prio < M.prio) M.prio = prio; return M; }
    const meshes: Mesh[] = [], vus = ['plein', 'verre'] as const, h = habits(d, couleur); let g: Grp[] | null = null, i = 0, suite: Etape | null = null;
    const etape = (): Etape | null => {
      if (suite) return suite;
      if (!g) return suite = { octets: 0, faire: () => { suite = null; const p = piece(F, noeud); g = [...(p?.groups ?? []), ...joints.flatMap((q) => { const r = piece(F, q.noeud); return r ? deplacer(r.groups, q.pivot) : []; })]; if (forme) g = g.map((q) => ({ ...q, pos: q.pos.map((v, k) => (k % 3 === 1 ? forme.y(v) : v)) })); } };
      for (; i < 2; i++) {
        const k = vus[i]!, l = g.filter((q) => genre(q) === k); if (!l.length) continue; const n = l.reduce((a, q) => a + q.pos.length / 3, 0), t = l.reduce((a, q) => a + q.idx.length, 0);
        const tex = [...new Set(l.map((q) => h(q.mat)?.tex))].filter((q): q is string => !!q && (q === 'imprimes' || (COUCHES as readonly string[]).includes(q)));
        return suite = { octets: n * 64 + t * 4, ...(k === 'plein' ? { attend: tex.map((q) => this.etoffes.demander(q)) } : {}), faire: () => {
          suite = null; i++; const m = this.mats.mesh('modele ' + noeud, l, { look: aspect(h), mat: k === 'verre' ? this.mats.glassIn : this.matiere(), uv: (q: Grp, z: number) => { const c = h(q.mat)?.cote ?? 1; return [(q.uv[z * 2] ?? 0) / c, (q.uv[z * 2 + 1] ?? 0) / c]; } });
          m.setEnabled(false); m.isPickable = false; if (noeud.endsWith('_l2')) this.teindre(m, F, d, couleur, noeud); meshes.push(m); } };
      }
      return null;
    };
    M = { meshes, pret: false, prio, attend: new Set(), etape }; this.modeles.set(cle, M); this.file.push(M); return M;
  }
  /** Le lointain porte ses teintes dans ses sommets ; la couleur choisie par le joueur y remplace celle d'origine. */
  private teindre(m: Mesh, F: Famille, d: CatalogueDef, couleur: string, noeud: string) {
    const c = teintes(F, noeud), n = c.length / 3, a = new Float32Array(n * 4), t = d.teinte ? MATIERES[d.teinte] : undefined, propre = couleur && couleur.toLowerCase() !== d.color.toLowerCase() && t, o = propre ? lin(t.c) : null, v = propre ? lin(couleur) : null;
    for (let i = 0; i < n; i++) { const q = [c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!], pareil = o && v && Math.hypot(q[0]! - o[0]!, q[1]! - o[1]!, q[2]! - o[2]!) < 0.05 + 0.25 * Math.hypot(...o); for (let k = 0; k < 3; k++) a[i * 4 + k] = pareil ? v[k]! : q[k]!; } m.setVerticesData('aTeinte', a, false, 4);
  }

  // ---------------------------------------------------------- lots lointains
  private ombres(): ShadowGenerator | null { for (const l of this.scene.lights) { const g = l.getShadowGenerator() as ShadowGenerator | null; if (g?.getShadowMap()) return g; } return null; }
  /** Groupe l'exemplaire avec ses semblables ; faux tant que le lot ne peut pas encore s'afficher. */
  grouper(e: Exemplaire, cle: string, src: Mesh): boolean {
    let l = this.lots.get(cle);
    if (!l) { if (this.lotsNeufs >= 4) return false; this.lotsNeufs++; // quatre lots au plus par image : chacun recopie sa petite géométrie. Une instance de taille nulle suffit à compiler la variante instanciée avant d'en avoir besoin
      const m = src.clone('lointain ' + cle, null, true); m.parent = null /* le clone garde le parent de sa source */; m.makeGeometryUnique(); m.metadata = {}; metaOf(m).hab = newHab(); m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = false; this.lots.set(cle, l = { mesh: m, membres: [], m: new Float32Array(16 * 8), sale: false }); m.thinInstanceSetBuffer('matrix', l.m, 16, false); m.thinInstanceCount = 1; m.setEnabled(true); this.ombres()?.addShadowCaster(m, false);
    }
    if (!l.membres.includes(e)) { if (!l.mesh.isReady(true, true)) return false; l.membres.push(e); l.sale = true; this.poser(l); } return true;
  }
  degrouper(e: Exemplaire, cle: string) { const l = this.lots.get(cle), i = l?.membres.indexOf(e) ?? -1; if (l && i >= 0) { l.membres.splice(i, 1); l.sale = true; this.poser(l); } }
  private poser(l: Lot) {
    const n = l.membres.length; let change = l.sale; l.sale = false; if (n * 16 > l.m.length) { l.m = new Float32Array(n * 32); l.mesh.thinInstanceSetBuffer('matrix', l.m, 16, false); change = true; }
    let amb = 0; l.membres.forEach((e, i) => { const w = e.corps.computeWorldMatrix(true).m; for (let k = 0; k < 16; k++) { const v = Math.fround(w[k]!); if (l.m[i * 16 + k] !== v) { l.m[i * 16 + k] = v; change = true; } } amb += e.ambiance; }); const h = metaOf(l.mesh).hab!; h.amb = n ? amb / n : 1; h.lamp = 0; h.dust = 0;
    if (!change) return; l.mesh.thinInstanceCount = n; if (n) { l.mesh.thinInstanceBufferUpdated('matrix'); l.mesh.thinInstanceRefreshBoundingInfo(true); }
  }

  private temoins: Mesh[] = [];
  /** Derrière l'écran de chargement : les programmes (plein, fondu, groupé), la série de matières et la liste des bourgs, qui prenait 100 ms au premier objet posé. */
  preparer(x: number, y: number, z: number) {
    if (this.temoins.length) return; bourgsAutour(x, z, 1); const g: Grp = { mat: 'bois', pos: new Array<number>(9).fill(0), nor: [0, 1, 0, 0, 1, 0, 0, 1, 0], uv: new Array<number>(6).fill(0), idx: [0, 1, 2] }, un = new Float32Array(16); for (const i of [0, 5, 10, 15]) un[i] = 1;
    const faire = (nom: string, mat: PBRMaterial, lot: boolean) => { const m = this.mats.mesh('catalogue témoin ' + nom, [g], { mat }); m.position.set(x, y - 2, z); m.isPickable = false; m.receiveShadows = true; if (lot) m.thinInstanceSetBuffer('matrix', un, 16, false); m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; this.ombres()?.addShadowCaster(m, false); return m; }, p = this.matiere();
    this.temoins = [faire('plein', p, false), faire('groupé', p, true), faire('fondu', this.fondu(p)!, false)];
  }
  /** Les témoins s'en vont dès que leurs programmes sont prêts. */
  private veiller() { if (this.horloge % 20 || !this.temoins.every((m) => m.isReady(true))) return; const o = this.ombres(); for (const m of this.temoins) { o?.removeShadowCaster(m, false); m.dispose(); } this.temoins = []; }

  private horloge = 0;
  private image() {
    if (++this.horloge % 120 === 0) { const o = this.scene.activeCamera?.globalPosition; if (o) this.etoffes.localiser(o.x, o.z); }
    if (this.temoins.length) this.veiller(); this.lotsNeufs = 0; for (const e of this.neufs) e.premier(); this.neufs.clear(); for (const l of this.lots.values()) if (l.membres.length) this.poser(l);
    if (!this.file.length) return; if (this.file.length > 1) this.file.sort((a, b) => a.prio - b.prio); const t0 = performance.now(), finis: Modele[] = []; let oct = 0;
    const tient = (e: Etape) => oct === 0 || oct + e.octets <= OCTETS, mener = (e: Etape) => { e.faire(); oct += e.octets; };
    boucle: for (const M of this.file) for (;;) {
      if (performance.now() - t0 > TEMPS) break boucle; const e = M.etape(); if (!e) { M.pret = true; finis.push(M); break; }
      const f = e.attend?.filter((q) => !q.prete); if (f?.length) { const b = f.find((q) => q.bandes.length)?.bandes; if (!b) break; if (!tient(b[0]!)) break boucle; mener(b.shift()!); continue; } if (!tient(e)) break boucle; mener(e);
    }
    const z = this.mesures; z.octets += oct; z.octetsMax = Math.max(z.octetsMax, oct); z.tempsMax = Math.max(z.tempsMax, performance.now() - t0); z.modeles += finis.length;
    if (finis.length) { this.file = this.file.filter((m) => !m.pret); for (const m of finis) { const a = [...m.attend]; m.attend.clear(); for (const q of a) q(); } }
  }
}
const regies = new WeakMap<Scene, Regie>();
const regieDe = (m: Materials) => { let r = regies.get(m.scene); if (!r) regies.set(m.scene, r = new Regie(m.scene, m)); return r; };
/** À appeler une fois derrière l'écran de chargement, à la place du joueur. */
export const preparerCatalogue = (m: Materials, p: readonly number[]) => regieDe(m).preparer(p[0]!, p[1]!, p[2]!);

// -------------------------------------------------------------- exemplaire
interface Partie { n: TransformNode; m: NonNullable<CatalogueDef['mobiles']>[number]; repos: [number, number, number] }
/** Pièce montée dans un véhicule : hauteurs reprises à ses cotes. */
export interface Forme { cle: string; y: (y: number) => number }
interface Voulu { noeud: string; sous: TransformNode; joints?: { noeud: string; pivot: readonly number[] }[] }
type Niveau = 0 | 1 | 2; type Rang = Niveau | 'flamme' | 'contenu';
const tourne = (p: Partie) => p.m.angle !== undefined && Math.abs(p.m.angle) >= 6.2;
/** Un exemplaire monté sous `racine`. */
export class Exemplaire {
  /** maillages propres à l'exemplaire ; le lot lointain n'en fait pas partie */ meshes: Mesh[] = []; readonly corps: TransformNode;
  private rangs = new Map<Rang, Mesh[]>(); private demandes = new Map<Rang, () => void>(); private restes: Mesh[] = []; private parties: Partie[] = []; private e: ItemEnt | null = null; private F: Famille | null | undefined; private regie: Regie;
  private ouvert = 0; private vu: Niveau | -1 = -1; private sort: Niveau | -1 = -1; private t = 1; private voulu: Niveau = 1; private lot = ''; private cle = ''; private frais = false; private fini = false; private dist = 0; private attente: () => void;
  constructor(private mats: Materials, private racine: TransformNode, private surChange: () => void, /** niveau le plus fin permis */ private fin: 0 | 1 = 0, private forme?: Forme) { this.regie = regieDe(mats); this.corps = new TransformNode('catalogue', mats.scene); this.corps.parent = racine; this.attente = () => { if (this.fini || !this.e) return; this.F = familles.lire(fiche(this.e.def)!.fichier); this.regie.accueillir(this); }; }
  /** Vrai quand le niveau qui convient est affiché, ou que le fichier manque. */
  get pret() { return this.F === null || (this.vu !== -1 && this.vu === this.voulu); }
  get ambiance() { return (this.rangs.get(2)?.[0]?.metadata as { hab?: { amb: number } } | null)?.hab?.amb ?? 1; }
  /** Vrai si les maillages ont été refaits. */
  set(e: ItemEnt): boolean {
    const d = fiche(e.def)!, o = e.state.open && !!d.formeOuverte, cle = `${e.def}|${o}|${e.color}`, neuf = !this.e; this.e = e;
    if (cle === this.cle) { this.montrer(); const f = this.frais; this.frais = false; return f; }
    this.cle = cle; if (neuf) this.ouvert = e.state.open ? 1 : 0; this.quitterLot(); this.annuler(); this.tramer(this.vu, false); this.tramer(this.sort, false);
    // l'ancienne forme reste visible jusqu'à ce que la nouvelle soit prête
    for (const m of this.meshes) if (m.isEnabled(false)) this.restes.push(m); else m.dispose(false, false); this.meshes = []; this.rangs.clear(); this.vu = this.sort = -1; this.t = 1; this.frais = false;
    const vieux = this.parties; this.parties = []; if (!o) for (const m of d.mobiles ?? []) { const n = new TransformNode(m.noeud, this.mats.scene), par = m.parent ? this.parties.find((q) => q.m.noeud === m.parent) : null; n.parent = par ? par.n : this.corps; const r: [number, number, number] = par ? [m.pivot[0] - par.m.pivot[0], m.pivot[1] - par.m.pivot[1], m.pivot[2] - par.m.pivot[2]] : [...m.pivot]; n.position.set(...r); this.parties.push({ n, m, repos: r }); }
    for (const p of vieux) for (const m of p.n.getChildMeshes(true)) m.setParent(this.corps); for (const p of vieux) p.n.dispose();
    this.articuler(); this.F = familles.lire(d.fichier, this.attente); if (this.F) this.regie.accueillir(this); return true;
  }
  /** Première image après la pose : la distance est connue, on demande ce qu'il faut. */
  premier() { if (this.fini || !this.e || !this.F) return; const o = this.mats.scene.activeCamera?.globalPosition, w = this.racine.computeWorldMatrix(true).m; this.dist = this.e.id === 'photo' || !o ? 0 : Math.hypot(o.x - w[12]!, o.y - w[13]!, o.z - w[14]!); this.choisir(); }

  // ---------------------------------------------------------- demandes
  /** Une partie est ouverte ou tourne : le niveau moyen, tout d'une pièce, ne convient pas. */
  private get remue() { return this.parties.some((p) => (tourne(p) ? !!this.e?.state.on : this.ouvert > 0 || !!this.e?.state.open)); }
  /** Déplacement en cours d'un tiroir, pour les objets rangés dedans. */
  glisse(noeud: string) { const p = this.parties.find((q) => q.m.noeud === noeud); return p ? p.n.position.subtract(new Vector3(...p.repos)) : null; }
  /** Garniture d'exemple, pour un décor qui la demande : le contenu d'un joueur vient des vrais objets rangés. */
  private get garni() { return ((this.e as unknown as { contenu?: number } | null)?.contenu ?? 0) > 0; }
  private liste(r: Rang): Voulu[] {
    const e = this.e!, d = fiche(e.def)!, N = this.F!.noeuds, o = e.state.open && !!d.formeOuverte, k = o ? e.def + '_ouvert' : e.def, c = this.corps;
    if (r === 2) return N.has(k + '_l2') ? [{ noeud: k + '_l2', sous: c }] : this.liste(1);
    // au repos, les parties mobiles rejoignent le corps : un seul dessin au lieu d'un par tiroir
    if (r === 1) { const s = N.has(k + '_l1') ? '_l1' : ''; return [{ noeud: k + s, sous: c, joints: this.parties.map((p) => ({ noeud: N.has(p.m.noeud + s) ? p.m.noeud + s : p.m.noeud, pivot: p.m.pivot })) }]; }
    if (r === 0) return [{ noeud: k, sous: c }, ...this.parties.map((p) => ({ noeud: p.m.noeud, sous: p.n }))];
    if (r === 'flamme') return N.has(e.def + '__allume') ? [{ noeud: e.def + '__allume', sous: c }] : [];
    return (d.contenus ?? []).map((q) => ({ noeud: q.noeud, sous: (q.parent && this.parties.find((p) => p.m.noeud === q.parent)?.n) || c }));
  }
  private demander(r: Rang) {
    if (this.rangs.has(r) || this.demandes.has(r) || !this.F || !this.e) return; const e = this.e, d = fiche(e.def)!, V = this.liste(r), L = V.map((v) => this.regie.modele(this.F!, d, e.color, v.noeud, this.dist, v.joints, this.forme)); let annule = false;
    const voir = () => {
      if (annule || this.fini) return; const q = L.find((m) => !m.pret); if (q) { q.attend.add(voir); return; } this.demandes.delete(r); const l: Mesh[] = [], amb = this.ambiance;
      V.forEach((v, i) => { for (const src of L[i]!.meshes) { const m = src.clone('objet ' + e.def, v.sous, true); m.metadata = {}; (metaOf(m).hab = newHab()).amb = amb; m.isPickable = true; m.receiveShadows = true; m.cullingStrategy = 1; m.setEnabled(false); l.push(m); } });
      this.rangs.set(r, l); this.meshes = [...this.meshes, ...l]; this.frais = true; this.montrer(); this.surChange();
    };
    this.demandes.set(r, () => { annule = true; for (const m of L) m.attend.delete(voir); }); voir();
  }
  private annuler() { for (const f of this.demandes.values()) f(); this.demandes.clear(); }
  /** 0 de près ou en mouvement, 1 au repos à quelques pas, 2 au loin. */
  private choisir() {
    if (!this.F || !this.e) return; const d = this.dist, R = this.remue, loin = R || (this.e.state.on && fiche(this.e.def)!.light) ? LOIN_OUVERT : LOIN;
    this.voulu = d > (this.voulu === 2 ? loin * 0.94 : loin) ? 2 : R || d <= (this.voulu === 0 ? PROCHE : PROCHE * 0.86) ? this.fin : 1;
    this.demander(this.voulu); if (d > LOIN * 0.8) this.demander(2); if (d > 3 && d < LOIN * 1.25) this.demander(1); if (d < PROCHE * 1.6 && !this.fin) this.demander(0);
    if (this.e.state.on && d < 40) this.demander('flamme'); if (this.garni && d < PROCHE * 1.6) this.demander('contenu'); this.montrer();
  }

  // ---------------------------------------------------------- affichage
  private montrer() {
    const v = this.voulu, a = (r: Niveau) => this.rangs.has(r), q = a(v) ? v : this.vu !== -1 ? this.vu : v !== 1 && a(1) ? 1 : v === 1 && a(0) ? 0 : -1;
    if (q !== -1 && q !== this.vu && this.t >= 1) this.passer(q);
    for (const m of this.rangs.get('flamme') ?? []) m.setEnabled(!!this.e?.state.on); for (const m of this.rangs.get('contenu') ?? []) m.setEnabled(this.garni && this.vu === 0);
  }
  private etat(r: Niveau | -1, on: boolean) { if (r !== -1) for (const m of this.rangs.get(r) ?? []) m.setEnabled(on); }
  private passer(q: Niveau) {
    const premier = this.vu === -1; for (const m of this.restes) m.dispose(false, false); this.restes = []; this.quitterLot(); this.sort = this.vu; this.vu = q; this.etat(q, true);
    if (premier || !this.racine.isEnabled()) { this.etat(this.sort, false); this.sort = -1; return; }
    const a = this.tramer(q, true), b = this.tramer(this.sort, true); if (a && b) { this.t = 0; this.doser(); } else this.finir();
  }
  /** Matières tramées, seulement si leur programme est déjà prêt : sinon l'objet disparaîtrait le temps de le compiler. */
  private tramer(r: Niveau | -1, on: boolean): boolean {
    let ok = true; for (const m of r === -1 ? [] : this.rangs.get(r) ?? []) { const k = metaOf(m); if (!on) { if (k.origine) { m.material = k.origine as Material; delete k.origine; delete k.fondu; } continue; } const f = this.regie.fondu(m.material); if (!f) continue; k.origine = m.material; m.material = f; if (!m.isReady(true)) ok = false; } return ok;
  }
  private doser() { const pour = (r: Niveau | -1, v: number) => { if (r !== -1) for (const m of this.rangs.get(r) ?? []) { const k = metaOf(m); if (k.origine) k.fondu = v; else m.setEnabled(v > 0 ? v > 0.5 : v > -0.5); } }, t = Math.max(0.001, this.t); pour(this.vu, t); pour(this.sort, -t); }
  private finir() { this.tramer(this.vu, false); this.tramer(this.sort, false); this.etat(this.sort, false); this.etat(this.vu, true); this.sort = -1; this.t = 1; }
  private quitterLot() { if (!this.lot) return; this.regie.degrouper(this, this.lot); this.lot = ''; this.etat(2, true); }
  private articuler() { for (const { n, m, repos } of this.parties) { const k = this.ouvert * this.ouvert * (3 - 2 * this.ouvert); if (m.course !== undefined) n.position.set(repos[0] + m.axe[0] * m.course * k, repos[1] + m.axe[1] * m.course * k, repos[2] + m.axe[2] * m.course * k); else if (Math.abs(m.angle!) < 6.2) n.rotation.set(m.axe[0] * m.angle! * k, m.axe[1] * m.angle! * k, m.axe[2] * m.angle! * k); } }
  tick(dt: number, e: ItemEnt, dist: number) {
    if (this.fini) return; this.e = e; if (!this.F) return; if (e.id === 'photo') dist = 0; else if (!this.racine.isEnabled()) { this.quitterLot(); return; } this.dist = dist;
    // l'ouverture attend que les parties mobiles soient à l'écran
    const but = e.state.open ? 1 : 0; if (this.parties.length && this.ouvert !== but && (this.vu === 0 || dist > LOIN_OUVERT)) { this.ouvert = but > this.ouvert ? Math.min(1, this.ouvert + dt * 2.2) : Math.max(0, this.ouvert - dt * 2.6); this.articuler(); }
    if (e.state.on) for (const p of this.parties) if (tourne(p)) { const { n, m } = p; n.rotation.x += m.axe[0] * dt * 9; n.rotation.y += m.axe[1] * dt * 9; n.rotation.z += m.axe[2] * dt * 9; }
    if (this.t < 1) { this.t += dt / FONDU; if (this.t >= 1) this.finir(); else this.doser(); }
    this.choisir(); if (this.vu === 2 && this.t >= 1 && !this.lot) { const l = this.rangs.get(2)!, k = this.cle + (this.forme ? '|' + this.forme.cle : '') + (this.ambiance < 0.75 ? '|abri' : ''); if (l.length === 1 && this.regie.grouper(this, k, l[0]!)) { this.lot = k; this.etat(2, false); } }
  }
  dispose() { this.fini = true; this.regie.oublier(this); this.quitterLot(); this.annuler(); for (const m of [...this.meshes, ...this.restes]) m.dispose(false, false); this.meshes = []; this.restes = []; this.rangs.clear(); for (const p of this.parties) p.n.dispose(); this.parties = []; this.corps.dispose(); this.cle = ''; }
}
