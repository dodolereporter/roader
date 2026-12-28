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
import { coques, type Coques } from './coque.ts';
import type { GeoCoque } from './coque-geo.ts';
import { couches, matieres, type Matieres } from './matiere.ts';
import { cour } from './cour.ts';
import { Envois } from './envois.ts';
import { Groupes } from './groupes.ts';
import { Bibliotheque, decoder, type Geo } from './lecture.ts';

interface Pose { cle: string; m: Float32Array; x: number; y: number; z: number; r: number; t: [number, number, number, number]; suspendu: boolean; porte: boolean; /** au-delà, on ne le dessine plus */ loin: number }
/** Objet rangé dans un bâtiment : ni pluie ni ciel, la lumière des murs qui l'entourent. Transmis au nuanceur par +8 sur l'usure. */
function abrite(c: Plan['corps'][number], p: Pose): boolean { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return Math.abs(dx * k - dz * s) < c.w / 2 - c.ep && Math.abs(dx * s + dz * k) < c.d / 2 - c.ep && p.y > c.y - 0.2 && p.y < c.y + c.niveaux.reduce((a, b) => a + b, 0); }
interface Lieu { plan: Plan; poses: Pose[]; cours: Mesh[]; coques: Coques | null; prises: Set<string>; x: number; z: number; r: number }
/** `ombre` : même géométrie, hors de l'image, pour la seule passe d'ombre. */
interface Niveau { mesh: Mesh; verre: Mesh | null; ombre: Mesh | null; tri: number }
/** `demandes` : niveaux en route ; en attendant, le niveau le plus proche déjà là sert à sa place. */
interface Lot { niveaux: (Niveau | null)[]; demandes: [boolean, boolean, boolean]; listes: [Pose[], Pose[], Pose[]]; /** ce que chaque niveau projette */ ombres: [Pose[], Pose[], Pose[]] }
/** Ce qui est plaqué au mur ou plus petit qu'un seau ne projette rien de visible. */
const projette = (f: { boite: readonly (readonly number[])[]; mural?: unknown }) => { const [a, b] = f.boite as [number[], number[]], d = [0, 1, 2].map((i) => b[i]! - a[i]!); return Math.hypot(...d) / 2 > 0.5 && (!f.mural || d[2]! > 0.35); };
const SEUILS: Record<Quality, [number, number, number]> = { haut: [9, 34, 330], moyen: [6, 24, 240], bas: [3.5, 15, 150] };

export class Batiments {
  private lieux = new Map<string, Lieu>(); private lots = new Map<string, Lot>(); private dernier: [number, number, number] = [1e9, 0, 0]; private sale = true; private attente = 0;
  /** à brancher sur la liste des porteurs d'ombre du décor */ surOmbre: ((m: AbstractMesh, on: boolean) => void) | null = null; private ombrees = new Set<AbstractMesh>();
  private groupes: Groupes; readonly envois = new Envois();
  private constructor(private scene: Scene, readonly biblio: Bibliotheque, readonly mats: Matieres, private q: Quality, /** octets vidéo des textures */ readonly octets: number) { this.groupes = new Groupes(scene, mats.objet, this.envois, (m, on) => this.ombre(m, on)); }
  static async create(scene: Scene, air: Air, q: Quality): Promise<Batiments> { const b = await Bibliotheque.ouvrir(), c = await couches(scene, b.base, b.manifeste.couches, q); return new Batiments(scene, b, matieres(scene, air, c), q, c.octets); }
  get pret() { return this.attente === 0 && !this.sale && this.envois.vide && this.groupes.calme && !this.revoir; }

  /** `sol` : altitude réellement affichée, pour poser les cours. `geo` : coque déjà calculée par le Worker. Le montage passe par la file d'envoi, quelques millisecondes par image. */
  ajouter(plan: Plan, sol: (x: number, z: number) => number, prises: Iterable<string> = [], geo?: GeoCoque | null) {
    if (this.lieux.has(plan.id)) return; const e = plan.emprise, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2, L: Lieu = { plan, poses: [], cours: [], coques: null, prises: new Set(prises), x: plan.cadre.x + cx * plan.cadre.fz + cz * plan.cadre.fx, z: plan.cadre.z - cx * plan.cadre.fx + cz * plan.cadre.fz, r: Math.hypot(e.x1 - e.x0, e.z1 - e.z0) / 2 + 4 };
    this.lieux.set(plan.id, L); const si = (f: () => void) => this.envois.ajouter(0, () => { if (this.lieux.get(plan.id) === L) { f(); this.sale = true; } });
    if (plan.corps.length) si(() => { L.coques = coques(this.scene, plan, this.mats, this.envois, () => { this.sale = true; }, geo ?? undefined); this.groupes.ajouter(plan.id, L.coques.loin); });
    si(() => this.composer(L)); si(() => { L.cours = cour(this.scene, plan, sol, this.mats.cour); });
  }
  retirer(id: string) { const L = this.lieux.get(id); if (!L) return; for (const m of L.cours) m.dispose(); for (const m of L.coques?.meshes ?? []) { this.ombre(m, false); m.dispose(); } if (L.coques) this.groupes.retirer(id, L.coques.loin); this.lieux.delete(id); this.sale = true; }
  /** Pièce récupérée sur une épave : elle disparaît de l'image. */
  prendre(plan: string, piece: string) { const L = this.lieux.get(plan); if (!L || L.prises.has(piece)) return; L.prises.add(piece); this.composer(L); this.sale = true; }
  private composer(L: Lieu) { L.poses = [...L.plan.objets, ...L.plan.epaves.flatMap((e) => objetsEpave(e, L.prises))].map((o) => this.pose(o)).filter((p): p is Pose => !!p); for (const p of L.poses) if (L.plan.corps.some((c) => abrite(c, p))) p.t[3] += 8; }
  private pose(o: Objet): Pose | null {
    const f = this.biblio.fiche(o.modele); if (!f) return null; const e = o.ech ?? [1, 1, 1], M = Matrix.Compose(new Vector3(e[0], e[1], e[2]), Quaternion.RotationYawPitchRoll(o.yaw, o.tangage ?? 0, o.roulis ?? 0), new Vector3(o.x, o.y, o.z)), c = o.charniere;
    const W = c ? (c.axe === 'x' ? Matrix.RotationX(c.a) : Matrix.RotationY(c.a)).multiply(Matrix.Translation(c.p[0], c.p[1], c.p[2])).multiply(M) : M, [a, b] = f.boite, t = o.teinte, C = Vector3.TransformCoordinates(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), W);
    return { cle: o.modele, m: Float32Array.from(W.asArray()), x: C.x, y: C.y, z: C.z, r: Math.hypot((b[0] - a[0]) * e[0], (b[1] - a[1]) * e[1], (b[2] - a[2]) * e[2]) / 2, t: [t ? t[0] : -1, t ? t[1] : 0, t ? t[2] : 0, Math.min(1, o.usure) * 0.98], suspendu: false, porte: projette(f), loin: f.famille === 'jardins' ? 0.36 : 1 };
  }
  /** Un tampon par étape : le plus gros modèle ne dépasse jamais la part d'une image. Les vitrages partagent les sommets du modèle. */
  private envoyer(cle: string, n: number, g: Geo, fini: (v: Niveau) => void) {
    const e = this.scene.getEngine(), mk = (nom: string, verre: boolean) => { const m = new Mesh(nom, this.scene); m.material = verre ? this.mats.verre : this.mats.objet; m.receiveShadows = !verre; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; m.setEnabled(false); return m; }, mesh = mk(`bat ${cle} ${n}`, false), ombre = projette(this.biblio.fiche(cle)!) ? mk(`bat ${cle} ${n} ombre`, false) : null, verre = g.verre ? mk(`bat ${cle} vitres`, true) : null; if (ombre) ombre.layerMask = 0;
    const sur = (o: number, f: () => void) => this.envois.ajouter(o, () => { if (!mesh.isDisposed()) f(); }), vb = (d: Float32Array | Uint8Array | Int8Array, kind: string, size: number, stride: number, type: number, normalized: boolean) => sur(d.byteLength, () => { const b = new VertexBuffer(e, d, kind, { type, normalized, stride, size, useBytes: true }); mesh.setVerticesBuffer(b); verre?.setVerticesBuffer(b); if (kind === VertexBuffer.PositionKind || kind === VertexBuffer.NormalKind || kind === VertexBuffer.UVKind) ombre?.setVerticesBuffer(b); });
    vb(g.pos, VertexBuffer.PositionKind, 3, 12, VertexBuffer.FLOAT, false); vb(g.uv, VertexBuffer.UVKind, 2, 8, VertexBuffer.FLOAT, false); vb(g.nor, VertexBuffer.NormalKind, 3, 4, VertexBuffer.BYTE, true); vb(g.tint, 'tint', 3, 4, VertexBuffer.UNSIGNED_BYTE, true); vb(g.mat, 'tdata', 4, 4, VertexBuffer.UNSIGNED_BYTE, false); vb(g.usu, 'hab', 4, 4, VertexBuffer.UNSIGNED_BYTE, true);
    sur(g.idx.byteLength * (ombre ? 2 : 1) + (g.verre?.byteLength ?? 0), () => { mesh.setIndices(g.idx, g.n); verre?.setIndices(g.verre!, g.n); ombre?.setIndices(g.idx, g.n); fini({ mesh, verre, ombre, tri: (g.idx.length + (g.verre?.length ?? 0)) / 3 }); });
  }
  private demander(cle: string, n: number) {
    const l = this.lot(cle); if (l.demandes[n]) return; l.demandes[n] = true; this.attente++;
    void this.biblio.lire(cle, n).then((b) => { if (!b || this.mort) { this.attente--; return; } this.envois.ajouter(0, () => { this.envoyer(cle, n, decoder(b), (v) => { this.attente--; l.niveaux[n] = v; this.sale = true; }); }); }, (e) => { this.attente--; console.warn('Modèle de bâtiment illisible :', cle, n, e); });
  }
  private mort = false;
  private lot(cle: string): Lot { let l = this.lots.get(cle); if (!l) this.lots.set(cle, l = { niveaux: [null, null, null], demandes: [false, false, false], listes: [[], [], []], ombres: [[], [], []] }); return l; }
  private ombre(m: AbstractMesh, on: boolean) { if (on === this.ombrees.has(m)) return; if (on) this.ombrees.add(m); else this.ombrees.delete(m); this.surOmbre?.(m, on); }

  /** images depuis le dernier tri */ private tour = 0;
  /** une maison attend encore ses murs : à revoir à cette heure, en ms */
  private revoir = 0;
  update(x: number, y: number, z: number) {
    this.envois.vider(); const d = this.dernier; if (this.groupes.update() || (this.revoir && performance.now() > this.revoir)) this.sale = true; const bouge = (x - d[0]) ** 2 + (y - d[1]) ** 2 + (z - d[2]) ** 2; if (!this.sale && bouge < 9) return;
    // chaque étape d'envoi salit le tri : le refaire à toutes les images renvoyait les mêmes listes par centaines de tampons
    if (++this.tour < 8 && bouge < 36 && !debit.ecran && !this.envois.vide) return; this.tour = 0; this.dernier = [x, y, z]; this.sale = false; this.revoir = 0; const [s0, s1, s2] = SEUILS[this.q];
    for (const l of this.lots.values()) for (const k of [...l.listes, ...l.ombres]) k.length = 0;
    for (const L of this.lieux.values()) { let murs = !L.plan.corps.length; if (L.coques) { const C = L.coques, id = L.plan.id; C.niveau(x, y, z); const fondue = (C.simple() || !C.la()) && !this.groupes.manque(id, C.loin); murs = fondue || C.la(); for (const m of C.meshes) { m.setEnabled(!fondue && C.la()); this.ombre(m, !fondue && C.la() && (C.pres() || this.groupes.manque(id, C.loin))); } this.groupes.montrer(id, C.loin, fondue, fondue || !C.pres()); } if (Math.hypot(L.x - x, L.z - z) > 1500 + L.r) continue; if (!murs) { this.revoir ||= performance.now() + 120; continue; } /* ni fenêtre ni meuble avant les murs */ for (const p of L.poses) { const e = Math.hypot(p.x - x, p.y - y, p.z - z) - p.r, q = Math.sqrt(p.r) , n = e < s0 * q ? 0 : e < s1 * q ? 1 : e < s2 * p.r * p.loin ? 2 : 3; if (e > s2 * p.r * p.loin * 1.15) continue; const V = this.biblio.fiche(p.cle)!.vaut, l = this.lot(p.cle), k = V[Math.min(2, n)]!; this.demander(p.cle, k); if (n === 2 && e < s1 * q * 1.8) this.demander(p.cle, V[1]); else if (n === 1 && e < s0 * q * 1.8) this.demander(p.cle, V[0]);
      if (n === 3) continue; for (const c of k === 0 ? [0, 1, 2] : k === 1 ? [1, 2, 0] : [2, 1, 0]) if (l.niveaux[c]) { l.listes[c as 0 | 1 | 2].push(p); break; }
      // l'ombre se contente du modèle réduit, et seulement de ce qui dépasse assez pour en faire une
      if (p.porte && e < p.r * 60) { const o = V[k === 0 ? 1 : 2]; if (k === 0) this.demander(p.cle, V[2]); for (const c of [o, 2, 1, 0]) if (l.niveaux[c]?.ombre) { l.ombres[c as 0 | 1 | 2].push(p); break; } } } }
    this.groupes.update();
    for (const l of this.lots.values()) for (let n = 0; n < 3; n++) this.remplir(l, n as 0 | 1 | 2);
  }
  private remplir(l: Lot, n: 0 | 1 | 2) {
    const v = l.niveaux[n]; if (!v) return; const P = l.listes[n], O = l.ombres[n]; this.exemplaires(P, v.verre ? [v.mesh, v.verre] : [v.mesh], true);
    if (v.ombre) { this.exemplaires(O, [v.ombre], false); this.ombre(v.ombre, O.length > 0); }
  }
  /** Dernière liste envoyée : on ne renvoie que ce qui a changé, sinon chaque pas dans un village coûterait un mégaoctet. */
  private envoyees = new WeakMap<Mesh, Pose[]>();
  private exemplaires(P: Pose[], maillages: Mesh[], teintes: boolean) {
    const av = this.envoyees.get(maillages[0]!); if (P.length && av && av.length === P.length && av.every((p, i) => p === P[i])) { for (const m of maillages) m.setEnabled(true); return; } if (P.length) this.envoyees.set(maillages[0]!, P.slice());
    if (!P.length) { for (const m of maillages) m.setEnabled(false); return; }
    const M = new Float32Array(P.length * 16), T = new Float32Array(teintes ? P.length * 4 : 0), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9); P.forEach((p, i) => { M.set(p.m, i * 16); if (teintes) T.set(p.t, i * 4); lo.minimizeInPlaceFromFloats(p.x - p.r, p.y - p.r, p.z - p.r); hi.maximizeInPlaceFromFloats(p.x + p.r, p.y + p.r, p.z + p.r); });
    for (const m of maillages) { m.thinInstanceSetBuffer('matrix', M, 16, true); if (teintes) m.thinInstanceSetBuffer('hinst', T, 4, true); this.envois.compter(M.byteLength + T.byteLength); m.setBoundingInfo(new BoundingInfo(lo, hi)); m.setEnabled(true); }
  }
  /** Triangles et appels de dessin demandés, hors ombres. */
  stats() { let tri = 0, dessins = 0, inst = 0; for (const l of this.lots.values()) l.niveaux.forEach((v, n) => { const k = l.listes[n]!.length; if (v && k) { tri += v.tri * k; dessins += v.verre ? 2 : 1; inst += k; } }); const [gt, gd] = this.groupes.stats(); tri += gt; dessins += gd; for (const L of this.lieux.values()) { if (L.coques?.meshes[0]?.isEnabled()) { tri += L.coques.triangles(); dessins += L.coques.meshes.length; } dessins += L.cours.length; for (const c of L.cours) tri += c.getTotalIndices() / 3; } return { tri: Math.round(tri), dessins, inst, textures: this.octets, recus: this.biblio.recus, pireEnvoi: this.envois.pire, envoye: this.envois.total }; }
  liberer() { this.mort = true; for (const id of [...this.lieux.keys()]) this.retirer(id); for (const l of this.lots.values()) for (const v of l.niveaux) { if (v) { if (v.ombre) this.ombre(v.ombre, false); v.ombre?.dispose(); v.mesh.dispose(); v.verre?.dispose(); } } this.lots.clear(); this.groupes.liberer(); this.mats.liberer(); }
}
