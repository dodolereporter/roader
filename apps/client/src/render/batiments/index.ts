/**
 * Rendu des plans de bâtiments (packages/world/src/batiments). Chaque modèle et chaque niveau de détail est un seul maillage instancié ;
 * les coques de murs et de toits, propres à chaque bâtiment, sont fondues par lieu. Les listes ne sont refaites que lorsque l'œil a bougé.
 */
import { debit } from '../debit.ts';
import '../world/ombres.ts';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import { objetsEpave } from '../../../../../packages/world/src/batiments/casse.ts';
import type { Objet, Plan } from '../../../../../packages/world/src/batiments/types.ts';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER } from '../world/air.ts';
import { coques, simplifie, type Coques } from './coque.ts';
import type { GeoCoque } from './coque-geo.ts';
import { couches, matieres, type Matieres } from './matiere.ts';
import { cour } from './cour.ts';
import { Envois } from './envois.ts';
import { Groupes } from './groupes.ts';
import { Bibliotheque, decoder, type Geo } from './lecture.ts';
import { lointain, reduire } from './lointain.ts';

interface Pose { cle: string; m: Float32Array; x: number; y: number; z: number; r: number; t: [number, number, number, number]; suspendu: boolean; porte: boolean; /** bâtiment qui l'enferme */ dans: Plan['corps'][number] | null; /** bâtiment dont il garnit la façade */ mur: Plan['corps'][number] | null; /** sens de la façade qui le porte, s'il ne se voit que de devant */ face: [number, number] | null; /** au-delà, on ne le dessine plus */ loin: number }
/** Objet rangé dans un bâtiment : ni pluie ni ciel, la lumière des murs qui l'entourent. Transmis au nuanceur par +8 sur l'usure. */
function abrite(c: Plan['corps'][number], p: Pose): boolean { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return Math.abs(dx * k - dz * s) < c.w / 2 - c.ep && Math.abs(dx * s + dz * k) < c.d / 2 - c.ep && p.y > c.y - 0.2 && p.y < c.y + c.niveaux.reduce((a, b) => a + b, 0); }
/** Objet posé dans l'épaisseur des murs d'un corps, ou plaqué dessus : fenêtre, volet, porte. */
function garnit(c: Plan['corps'][number], p: Pose): boolean { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return Math.abs(dx * k - dz * s) < c.w / 2 + 0.3 && Math.abs(dx * s + dz * k) < c.d / 2 + 0.3 && p.y > c.y - 0.2 && p.y < c.y + c.niveaux.reduce((a, b) => a + b, 0); }
/** Menuiseries d'un mur plein : de l'autre côté du bâtiment, personne ne les voit. */
/** Derrière ces menuiseries, la coque peint une pièce. */
const AJOURE = /^(fen_|vitrine$|porte_vitree$)/;
const DE_FACE = /^(fen_|volet_|vitrine|baie_|porte_(bois|vitree|motel)|jardiniere$)/;
interface Lieu { plan: Plan; poses: Pose[]; cours: Mesh[]; /** cour posée, dernière étape */ pose?: boolean; coques: Coques | null; prises: Set<string>; x: number; z: number; r: number; /** prêt hors de l'image : son volume lointain est encore affiché */ cache: boolean; /** ses pièces visibles ont toutes un modèle */ garni?: boolean }
/** `ombre` : même géométrie, hors de l'image, pour la seule passe d'ombre. */
interface Niveau { mesh: Mesh; verre: Mesh | null; ombre: Mesh | null; tri: number }
/** `demandes` : niveaux en route ; en attendant, le niveau le plus proche déjà là sert à sa place. */
interface Lot { /** fichier illisible : ne plus l'attendre */ rate?: boolean; niveaux: (Niveau | null)[]; demandes: [boolean, boolean, boolean, boolean]; listes: [Pose[], Pose[], Pose[], Pose[]]; /** ce que chaque niveau projette */ ombres: [Pose[], Pose[], Pose[], Pose[]] }
/** Ce qui est plaqué au mur ou plus petit qu'un seau ne projette rien de visible. */
const projette = (f: { boite: readonly (readonly number[])[]; mural?: unknown }) => { const [a, b] = f.boite as [number[], number[]], d = [0, 1, 2].map((i) => b[i]! - a[i]!); return Math.hypot(...d) / 2 > 0.5 && (!f.mural || d[2]! > 0.35); };
/** Ce que renferme un bâtiment n'est dessiné que de près ; d'une halle de garage, grande ouverte, d'un peu plus loin. `ombre` : portée des ombres, en rayons pour un objet, en mètres pour une maison. */
const PORTEES: Record<Quality, { piece: number; halle: number; objet: number; maison: number }> = { haut: { piece: 24, halle: 55, objet: 42, maison: 210 }, moyen: { piece: 14, halle: 34, objet: 26, maison: 140 }, bas: { piece: 6, halle: 18, objet: 14, maison: 60 } };
const dehors = (c: Plan['corps'][number], x: number, z: number, q: Quality) => Math.hypot(c.x - x, c.z - z) - Math.hypot(c.w, c.d) / 2 > (c.niveaux[0]! > 3.8 ? PORTEES[q].halle : PORTEES[q].piece);
/** Haies, clôtures et volets : passage à leur dernier niveau (lointain.ts), en portées du modèle moyen. */
const LOINTAIN: Record<Quality, number> = { haut: 2.8, moyen: 2.8, bas: 3.2 };
/** Leur modèle lointain a perdu ses pales : ceux-là gardent le modèle moyen jusqu'au bout. */
const AILES = new Set(['eolienne', 'moulin']), SANS_LOIN: [number, number, number] = [0, 1, 1];
const SEUILS: Record<Quality, [number, number, number]> = { haut: [7, 26, 230], moyen: [5, 19, 160], bas: [2.5, 10, 90] };

/** Une pièce plus proche, en mètres, se fait attendre à l'œil. */
const PRESSE = 90;

export class Batiments {
  private lieux = new Map<string, Lieu>(); private lots = new Map<string, Lot>(); private dernier: [number, number, number] = [1e9, 0, 0]; private sale = true; private attente = 0;
  /** à brancher sur la liste des porteurs d'ombre du décor */ surOmbre: ((m: AbstractMesh, on: boolean) => void) | null = null; private ombrees = new Set<AbstractMesh>();
  private groupes: Groupes; readonly envois = new Envois();
  private constructor(private scene: Scene, readonly biblio: Bibliotheque, readonly mats: Matieres, private q: Quality, /** octets vidéo des textures */ readonly octets: number) { this.groupes = new Groupes(scene, mats.objet, this.envois, (m, on) => this.ombre(m, on)); }
  static async create(scene: Scene, air: Air, q: Quality): Promise<Batiments> { const b = await Bibliotheque.ouvrir(), c = await couches(scene, b.base, b.manifeste.couches, q); return new Batiments(scene, b, matieres(scene, air, c), q, c.octets); }
  get pret() { return this.attente === 0 && !this.sale && this.envois.vide && this.groupes.calme && !this.revoir; }

  /** `sol` : altitude réellement affichée, pour poser les cours. `geo` : coque déjà calculée par le Worker. Le montage passe par la file d'envoi, quelques millisecondes par image. */
  ajouter(plan: Plan, sol: (x: number, z: number) => number, prises: Iterable<string> = [], geo?: GeoCoque | null, cache = false) {
    if (this.lieux.has(plan.id)) return; const e = plan.emprise, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2, L: Lieu = { plan, poses: [], cours: [], coques: null, prises: new Set(prises), x: plan.cadre.x + cx * plan.cadre.fz + cz * plan.cadre.fx, z: plan.cadre.z - cx * plan.cadre.fx + cz * plan.cadre.fz, r: Math.hypot(e.x1 - e.x0, e.z1 - e.z0) / 2 + 4, cache };
    this.lieux.set(plan.id, L); /* la maison devant soi d'abord : dans l'ordre d'arrivée, un village entier passait avant elle */ const loin = Math.hypot(L.x - this.oeil[0], L.z - this.oeil[1]) - L.r, rang = loin < 60 ? 0 : loin < 220 ? 1 : 2, vif = () => this.lieux.get(plan.id) === L, si = (f: () => void) => this.envois.ajouter(0, () => { f(); this.sale = true; }, rang, vif);
    if (plan.corps.length) si(() => { L.coques = coques(this.scene, plan, this.mats, this.envois.voie(rang), () => { this.sale = true; }, geo ?? undefined, this.q); this.groupes.ajouter(plan.id, L.coques.loin, !L.cache); });
    si(() => this.composer(L)); si(() => { L.cours = cour(this.scene, plan, sol, this.mats.cour); L.pose = true; if (L.cache) for (const m of L.cours) m.setEnabled(false); });
  }
  /** Murs et cour prêts à dessiner, détaillés ou fondus dans le quartier. */
  dessinable(id: string) { const L = this.lieux.get(id); return !L || !!L.pose && (!L.plan.corps.length || !!L.coques && (L.coques.la() || !this.groupes.manque(id, L.coques.loin))) && this.garni(L); }
  /** Chaque pièce qui se verra d'ici a un modèle, même grossier : sinon l'échange avec le volume lointain retirait un bulbe ou des volets le temps qu'ils arrivent. */
  private garni(L: Lieu): boolean {
    if (L.garni) return true; const [x, y, z] = this.dernier, [s0, s1, s2] = SEUILS[this.q]; if (x > 1e8) return false; /* l'œil n'est pas encore connu */ let tout = true;
    for (const p of L.poses) { if (p.dans || (p.mur && simplifie(p.mur, x, y, z, this.q))) continue; const e = Math.hypot(p.x - x, p.y - y, p.z - z) - p.r, q = Math.sqrt(p.r); if (e > s2 * p.r * p.loin) continue; const l = this.lot(p.cle); if (l.rate || l.niveaux.some(Boolean)) continue; tout = false; this.demander(p.cle, AILES.has(p.cle) ? 1 : this.biblio.fiche(p.cle)!.vaut[e < s0 * q ? 0 : e < s1 * q ? 1 : 2]!, e < PRESSE || p.loin > 1); }
    return L.garni = tout;
  }
  /** Murs des bâtiments affichés autour d'un point : tous dessinés. */
  murs(x: number, z: number, r: number) { for (const [id, L] of this.lieux) if (!L.cache && L.plan.corps.length && Math.hypot(L.x - x, L.z - z) < r + L.r && !(L.coques && (L.coques.la() || !this.groupes.manque(id, L.coques.loin)))) return false; return true; }
  /** Fait paraître des bâtiments ajoutés cachés, dès le prochain `update`. */
  montrer(ids: string[]) { for (const id of ids) { const L = this.lieux.get(id); if (!L?.cache) continue; L.cache = false; for (const m of L.cours) m.setEnabled(true); this.sale = true; this.tour = 99; } }
  retirer(id: string) { const L = this.lieux.get(id); if (!L) return; for (const m of L.cours) m.dispose(); for (const m of L.coques?.meshes ?? []) { this.ombre(m, false); m.dispose(); } if (L.coques) this.groupes.retirer(id, L.coques.loin); this.lieux.delete(id); this.sale = true; }
  /** Pièce récupérée sur une épave : elle disparaît de l'image. */
  prendre(plan: string, piece: string) { const L = this.lieux.get(plan); if (!L || L.prises.has(piece)) return; L.prises.add(piece); this.composer(L); this.sale = true; }
  private composer(L: Lieu) { L.poses = [...L.plan.objets, ...L.plan.epaves.flatMap((e) => objetsEpave(e, L.prises))].map((o) => this.pose(o)).filter((p): p is Pose => !!p); for (const p of L.poses) { p.dans = L.plan.corps.find((c) => abrite(c, p)) ?? null; if (p.dans) p.t[3] += 8; p.mur = L.plan.corps.find((c) => garnit(c, p)) ?? null; if (p.mur && !p.mur.visitable && !p.dans && DE_FACE.test(p.cle)) { const l = Math.hypot(p.m[8]!, p.m[10]!); p.face = [p.m[8]! / l, p.m[10]! / l]; } } }
  private pose(o: Objet): Pose | null {
    const f = this.biblio.fiche(o.modele); if (!f) return null; const e = o.ech ?? [1, 1, 1], M = Matrix.Compose(new Vector3(e[0], e[1], e[2]), Quaternion.RotationYawPitchRoll(o.yaw, o.tangage ?? 0, o.roulis ?? 0), new Vector3(o.x, o.y, o.z)), c = o.charniere;
    const W = c ? (c.axe === 'x' ? Matrix.RotationX(c.a) : Matrix.RotationY(c.a)).multiply(Matrix.Translation(c.p[0], c.p[1], c.p[2])).multiply(M) : M, [a, b] = f.boite, t = o.teinte, C = Vector3.TransformCoordinates(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), W);
    const p: Pose = { cle: o.modele, m: Float32Array.from(W.asArray()), x: C.x, y: C.y, z: C.z, r: Math.hypot((b[0] - a[0]) * e[0], (b[1] - a[1]) * e[1], (b[2] - a[2]) * e[2]) / 2, t: [t ? t[0] : -1, t ? t[1] : 0, t ? t[2] : 0, Math.min(1, o.usure) * 0.98], suspendu: false, dans: null, mur: null, face: null, porte: projette(f), loin: f.famille === 'jardins' ? 0.36 : f.famille === 'reperes' ? 1.45 : 1 }; /* un repère se voit de loin */ /* un pot de fleurs reste jusqu'à 15 m */ if (this.q === 'bas' && p.loin < 1) p.loin = Math.max(p.loin, Math.min(1, 15 / (SEUILS.bas[2] * p.r))); p.t[3] += 16 * this.abaisser(p, o); return p;
  }
  /** « bas » : distance, par pas de 2 m, où un objet de jardin a fini de s'abaisser ; juste avant qu'il quitte la liste, refaite tous les 3 m. 0 : jamais. */
  private abaisser(p: Pose, o: Objet): number { const fin = p.r * (SEUILS.bas[2] * p.loin + 1); return this.q === 'bas' && p.loin < 1 && fin > 15 ? Math.floor((fin - 3.5 - Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z)) / 2) : 0; }
  /** Un tampon par étape : le plus gros modèle ne dépasse jamais la part d'une image. Les vitrages partagent les sommets du modèle. */
  private envoyer(cle: string, n: number, g: Geo, rang: 0 | 1, fini: (v: Niveau) => void) {
    const e = this.scene.getEngine(), mk = (nom: string, verre: boolean) => { const m = new Mesh(nom, this.scene); m.material = verre ? this.mats.verre : this.mats.objet; m.receiveShadows = !verre; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; m.setEnabled(false); return m; }, mesh = mk(`bat ${cle} ${n}`, false), ombre = projette(this.biblio.fiche(cle)!) ? mk(`bat ${cle} ${n} ombre`, false) : null, verre = g.verre ? mk(`bat ${cle} vitres`, true) : null; if (ombre) ombre.layerMask = 0;
    const sur = (o: number, f: () => void) => this.envois.ajouter(o, () => { if (!mesh.isDisposed()) f(); }, rang), vb = (d: Float32Array | Uint8Array | Int8Array, kind: string, size: number, stride: number, type: number, normalized: boolean) => sur(d.byteLength, () => { const b = new VertexBuffer(e, d, kind, { type, normalized, stride, size, useBytes: true }); mesh.setVerticesBuffer(b); verre?.setVerticesBuffer(b); if (kind === VertexBuffer.PositionKind || kind === VertexBuffer.NormalKind || kind === VertexBuffer.UVKind) ombre?.setVerticesBuffer(b); });
    vb(g.pos, VertexBuffer.PositionKind, 3, 12, VertexBuffer.FLOAT, false); vb(g.uv, VertexBuffer.UVKind, 2, 8, VertexBuffer.FLOAT, false); vb(g.nor, VertexBuffer.NormalKind, 3, 4, VertexBuffer.BYTE, true); vb(g.tint, 'tint', 3, 4, VertexBuffer.UNSIGNED_BYTE, true); vb(g.mat, 'tdata', 4, 4, VertexBuffer.UNSIGNED_BYTE, false); vb(g.usu, 'hab', 4, 4, VertexBuffer.UNSIGNED_BYTE, true);
    sur(g.idx.byteLength * (ombre ? 2 : 1) + (g.verre?.byteLength ?? 0), () => { mesh.setIndices(g.idx, g.n); verre?.setIndices(g.verre!, g.n); ombre?.setIndices(g.idx, g.n); fini({ mesh, verre, ombre, tri: (g.idx.length + (g.verre?.length ?? 0)) / 3 }); });
  }
  /** `presse` : rien de ce modèle n'est encore là et il manque à l'œil ; il passe devant les murs du reste du village, qui le retenaient de quatre à six secondes. */
  private demander(cle: string, n: number, presse = false) {
    const l = this.lot(cle); if (l.demandes[n]) return; l.demandes[n] = true; this.attente++; const rang = presse && !l.niveaux.some(Boolean) ? 0 : 1, rate = () => { this.attente--; l.rate = true; };
    const mode = n === 3 ? lointain(cle) : null; void this.biblio.lire(cle, n === 3 ? this.biblio.fiche(cle)!.vaut[2] : n).then((b) => { if (!b || this.mort) { rate(); return; } this.envois.ajouter(0, () => { this.envoyer(cle, n, mode ? reduire(decoder(b), mode) : decoder(b, AJOURE.test(cle)), rang, (v) => { this.attente--; l.niveaux[n] = v; this.sale = true; }); }, rang); }, (e) => { rate(); console.warn('Modèle de bâtiment illisible :', cle, n, e); });
  }
  private mort = false;
  private lot(cle: string): Lot { let l = this.lots.get(cle); if (!l) this.lots.set(cle, l = { niveaux: [null, null, null, null], demandes: [false, false, false, false], listes: [[], [], [], []], ombres: [[], [], [], []] }); return l; }
  private ombre(m: AbstractMesh, on: boolean) { if (on === this.ombrees.has(m)) return; if (on) this.ombrees.add(m); else this.ombrees.delete(m); this.surOmbre?.(m, on); }

  /** images depuis le dernier tri */ private tour = 0;
  /** une maison attend encore ses murs : à revoir à cette heure, en ms */
  private revoir = 0;
  /** où est l'œil, à chaque image */ private oeil: [number, number] = [0, 0];
  update(x: number, y: number, z: number) {
    this.oeil = [x, z]; this.envois.vider(); this.servir(); const d = this.dernier; if (this.groupes.update() || (this.revoir && performance.now() > this.revoir)) this.sale = true; const bouge = (x - d[0]) ** 2 + (y - d[1]) ** 2 + (z - d[2]) ** 2; if (!this.sale && bouge < 9) return;
    // chaque étape d'envoi salit le tri : le refaire à toutes les images renvoyait les mêmes listes par centaines de tampons
    if (++this.tour < 8 && bouge < 36 && !debit.ecran && !this.envois.vide) return; this.tour = 0; this.dernier = [x, y, z]; this.sale = false; this.revoir = 0; const [s0, s1, s2] = SEUILS[this.q], bas = this.q === 'bas';
    for (const l of this.lots.values()) for (const k of [...l.listes, ...l.ombres]) k.length = 0;
    for (const L of this.lieux.values()) { let murs = !L.plan.corps.length; if (L.coques) { const C = L.coques, id = L.plan.id; C.niveau(x, y, z); if (L.cache) { for (const m of C.meshes) { m.setEnabled(false); this.ombre(m, false); } this.groupes.montrer(id, C.loin, false, false); continue; } const fondue = (C.simple() || !C.la()) && !this.groupes.manque(id, C.loin); murs = fondue || C.la(); for (const m of C.meshes) { m.setEnabled(!fondue && C.la()); this.ombre(m, !fondue && C.la() && (C.pres() || this.groupes.manque(id, C.loin))); } this.groupes.montrer(id, C.loin, fondue, (fondue || !C.pres()) && Math.hypot(L.x - x, L.z - z) - L.r < PORTEES[this.q].maison /* la carte d'ombre ne va pas plus loin */); } if (L.cache || Math.hypot(L.x - x, L.z - z) > 1500 + L.r) continue; if (!murs) { this.revoir ||= performance.now() + 120; continue; } /* ni fenêtre ni meuble avant les murs */ for (const p of L.poses) { if ((p.mur && simplifie(p.mur, x, y, z, this.q)) || (p.dans && dehors(p.dans, x, z, this.q)) || (p.face && (x - p.x) * p.face[0] + (z - p.z) * p.face[1] < -4)) continue; const e = Math.hypot(p.x - x, p.y - y, p.z - z) - p.r, q = Math.sqrt(p.r) , n = e < s0 * q ? 0 : e < s1 * q ? 1 : e < s2 * p.r * p.loin ? 2 : 3; if (e > s2 * p.r * p.loin * 1.15) continue; const V = AILES.has(p.cle) ? SANS_LOIN : this.biblio.fiche(p.cle)!.vaut, l = this.lot(p.cle), k = n === 2 && e > s1 * q * LOINTAIN[this.q] && lointain(p.cle) ? 3 : V[Math.min(2, n)]!; this.demander(p.cle, k, e < PRESSE || p.loin > 1); if (n === 2 && e < s1 * q * 1.8) this.demander(p.cle, V[1]); else if (n === 1 && e < s0 * q * 1.8) this.demander(p.cle, V[0]);
      if (n === 3) continue; for (const c of k === 0 ? [0, 1, 2, 3] : k === 1 ? [1, 2, 0, 3] : k === 2 ? [2, 1, 3, 0] : [3, 2, 1, 0]) if (l.niveaux[c]) { l.listes[c as 0 | 1 | 2 | 3].push(p); break; }
      // l'ombre se contente du modèle réduit, et seulement de ce qui dépasse assez pour en faire une
      if (p.porte && e < p.r * PORTEES[this.q].objet && !(bas && p.dans)) { const o = k === 3 ? 3 : V[k === 0 ? 1 : 2]; if (k === 0) this.demander(p.cle, V[2]); for (const c of [o, 2, 1, 0]) if (l.niveaux[c]?.ombre) { l.ombres[c as 0 | 1 | 2 | 3].push(p); break; } } } }
    this.groupes.update();
    // les lots restés en attente passent d'abord : un nouveau tri ne doit pas les affamer
    const suite = new Set(this.aServir); for (const l of this.lots.values()) suite.add(l); this.aServir = [...suite]; this.servir();
  }
  /** lots dont les listes sont à comparer à ce qui est envoyé ; un lot passe entier, sinon un objet qui change de niveau disparaîtrait */ private aServir: Lot[] = [];
  private servir() {
    if (!this.aServir.length) return; const t = performance.now(); let n = 0; while (n < this.aServir.length && (debit.ecran || performance.now() - t < 1.5)) { const l = this.aServir[n++]!; for (let k = 0; k < 4; k++) this.remplir(l, k as 0 | 1 | 2 | 3); }
    this.aServir.splice(0, n);
  }
  private remplir(l: Lot, n: 0 | 1 | 2 | 3) {
    const v = l.niveaux[n]; if (!v) return; const P = l.listes[n], O = l.ombres[n]; this.exemplaires(P, v.verre ? [v.mesh, v.verre] : [v.mesh], true);
    if (v.ombre) { this.exemplaires(O, [v.ombre], false); this.ombre(v.ombre, O.length > 0); }
  }
  /** Dernière liste envoyée : on ne renvoie que ce qui a changé, sinon chaque pas dans un village coûterait un mégaoctet. */
  private envoyees = new WeakMap<Mesh, Pose[]>(); private reserve = new WeakMap<Mesh, { M: Float32Array; T: Float32Array }>();
  private exemplaires(P: Pose[], maillages: Mesh[], teintes: boolean) {
    const av = this.envoyees.get(maillages[0]!); if (P.length && av && av.length === P.length && av.every((p, i) => p === P[i])) { for (const m of maillages) m.setEnabled(true); return; } if (P.length) this.envoyees.set(maillages[0]!, P.slice());
    if (!P.length) { for (const m of maillages) m.setEnabled(false); return; }
    // tampons gardés avec de la marge et mis à jour sur place : les recréer à chaque changement de liste en fabriquait des centaines par image
    let R = this.reserve.get(maillages[0]!); const neuf = !R || R.M.length < P.length * 16; if (neuf) { const c = Math.max(4, Math.ceil(P.length * 1.5)); this.reserve.set(maillages[0]!, R = { M: new Float32Array(c * 16), T: new Float32Array(teintes ? c * 4 : 0) }); }
    const { M, T } = R!, lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9); P.forEach((p, i) => { M.set(p.m, i * 16); if (teintes) T.set(p.t, i * 4); lo.minimizeInPlaceFromFloats(p.x - p.r, p.y - p.r, p.z - p.r); hi.maximizeInPlaceFromFloats(p.x + p.r, p.y + p.r, p.z + p.r); });
    for (const m of maillages) {
      if (neuf) { m.thinInstanceSetBuffer('matrix', M, 16, false); if (teintes) m.thinInstanceSetBuffer('hinst', T, 4, false); m.thinInstanceCount = P.length; }
      else { m.thinInstanceCount = P.length; m.thinInstanceBufferUpdated('matrix'); if (teintes) m.thinInstanceBufferUpdated('hinst'); }
      this.envois.compter(neuf ? M.byteLength + T.byteLength : P.length * (teintes ? 80 : 64)); m.setBoundingInfo(new BoundingInfo(lo, hi)); m.setEnabled(true);
    }
  }
  /** Triangles et appels de dessin demandés, hors ombres. */
  stats() { let tri = 0, dessins = 0, inst = 0; for (const l of this.lots.values()) l.niveaux.forEach((v, n) => { const k = l.listes[n]!.length; if (v && k) { tri += v.tri * k; dessins += v.verre ? 2 : 1; inst += k; } }); const [gt, gd] = this.groupes.stats(); tri += gt; dessins += gd; for (const L of this.lieux.values()) { if (L.coques?.meshes[0]?.isEnabled()) { tri += L.coques.triangles(); dessins += L.coques.meshes.length; } dessins += L.cours.length; for (const c of L.cours) tri += c.getTotalIndices() / 3; } return { tri: Math.round(tri), dessins, inst, textures: this.octets, recus: this.biblio.recus, pireEnvoi: this.envois.pire, envoye: this.envois.total }; }
  liberer() { this.mort = true; for (const id of [...this.lieux.keys()]) this.retirer(id); for (const l of this.lots.values()) for (const v of l.niveaux) { if (v) { if (v.ombre) this.ombre(v.ombre, false); v.ombre?.dispose(); v.mesh.dispose(); v.verre?.dispose(); } } this.lots.clear(); this.aServir = []; this.groupes.liberer(); this.mats.liberer(); }
}
