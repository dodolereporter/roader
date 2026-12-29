/**
 * Habillage des lieux à l'écran. Près de l'œil, instances fines par modèle et par niveau de détail ; plus loin, un maillage fondu par
 * cellule ; au-delà, rien. Les données viennent d'une source par région : rien n'est supposé du monde entier.
 */
import { lieuDecor, piedDecor, prenable } from '@roader/content';
import { hauteurCour, type HabillageLieu, type Objet, type Rect } from '../../../../../packages/world/src/habillage.ts';
import { centreDecor, cleDecor } from '../../../../../packages/world/src/decor-pris.ts';
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER } from '../world/air.ts';
import { Feuillage } from './feuillage.ts';
import { Bibliotheque, type Geo } from './lecture.ts';
import { couches, matieres } from './matiere.ts';

/** D'où viennent les lieux : repères légers d'abord, contenu ensuite, un lieu à la fois. */
export interface SourceHabillage { autour(x: number, z: number, rayon: number): { id: string; x: number; z: number; r: number }[]; lieu(id: string): HabillageLieu | null | Promise<HabillageLieu | null>; sol(x: number, z: number): number }
/** portee : où un lieu existe ; pres : où ses objets sont détaillés un par un ; fin : gain du niveau le plus fin ; menu : portée des petits objets. */
const REGLAGES: Record<Quality, { portee: number; pres: number; fin: number; menu: number; ombre: number; /** on ne dessine plus le mobilier d'une pièce au-delà : murs et rideaux le cachent */ dedans: number; /** on prépare un lieu dès `portee`, on ne le dessine qu'en deçà de `vue` : il est prêt quand il paraît */ vue: number }> = { haut: { portee: 260, pres: 40, fin: 1, menu: 30, ombre: 48, dedans: 60, vue: 1e9 }, moyen: { portee: 200, pres: 30, fin: 0.6, menu: 20, ombre: 32, dedans: 32, vue: 1e9 }, bas: { portee: 105, pres: 8, fin: 0, menu: 6, ombre: 16, dedans: 6, vue: 80 } };
const PAS = 36, BAS = /^(lierre|herbe|fleurs|ortie|fougere)/, CELLULE = 24, TRACES: Record<string, number> = { contact: 0, huile: 1, roues: 2, feuilles: 3, boue: 4, peinture: 5, cendres: 6, herbes: 7 };
interface Pose { cle: string; m: Float32Array; t: [number, number, number, number]; x: number; y: number; z: number; r: number; h: number; /** objet que l'on peut emporter : sa clé et le milieu de son emprise, avant tout choc */ k?: string; c?: readonly [number, number, number] }
/** Objet de décor sous le regard. */
export interface DecorVu { lieu: string; cle: string; x: number; y: number; z: number; t: number; p: [number, number, number] }
const placeDe = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
/** Objet que l'on vient de renverser : boîte du modèle, matrice d'origine, départ et arrivée. */
interface Chute { p: Pose; c: Cellule; m0: Float32Array; a: [number, number, number]; b: [number, number, number]; vx: number; vz: number; d: number; tour: number; saut: number; ecrase: boolean; t0: number; T: number }
const MOUS = /^(tas_neige|filet_tas|sac_poubelle|piquenique)$/;
interface Cellule { x: number; z: number; r: number; y: number; poses: Pose[]; loin: Mesh | null; fait: boolean; /** mobilier d'une pièce ou menus objets d'un abri : une seule cellule, invisible de loin */ dedans?: boolean; /** vraie pièce, où l'on regarde de près */ piece?: boolean }
interface LieuVu { /** ses murs sont à l'écran : son décor peut paraître */ mur?: boolean; /** ouvert à, en ms */ de?: number; /** panneaux d'affichage où épingler des papiers */ panneaux?: Objet[]; cellules: Cellule[]; plantes: Pose[]; traces: Mesh | null; /** sol dessiné d'une aire, sa description et la hauteur du relief quand on l'a posé */ cour?: Mesh | null; solDe?: HabillageLieu; assise?: number; x: number; z: number; r: number }
const lin = (h: string, i: number) => { const v = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** Capacité par paliers : on ne réalloue pas un tampon à chaque pas. */
class Lot { m = new Float32Array(0); t = new Float32Array(0); n = 0; ajoute(p: Pose) { if (this.n * 16 >= this.m.length) { const c = Math.max(4, this.n * 2), a = new Float32Array(c * 16), b = new Float32Array(c * 4); a.set(this.m); b.set(this.t); this.m = a; this.t = b; } this.m.set(p.m, this.n * 16); this.t.set(p.t, this.n * 4); this.n++; } }

/** Rend la main au jeu entre deux morceaux de travail. */
const souffle = () => new Promise<void>((r) => setTimeout(r, 14));
export class Habillage {
  /** Maillages qui portent ombre ; `surOmbre` est appelé à chaque ajout ou retrait. */
  surOmbre: ((m: Mesh, on: boolean) => void) | null = null; /** Emprises foulées des lieux ouverts, à chaque changement : la pelouse les évite. */ surPieds: ((l: Rect[]) => void) | null = null; private pieds = new Map<string, Rect[]>(); visible = true;
  /** Vrai quand les murs autour d'un point sont à l'écran : sans eux, jardinières et enseignes flotteraient. */ murs: ((x: number, z: number, r: number) => boolean) | null = null; private guet = false;
  private lieux = new Map<string, LieuVu>(); private attente = new Set<string>(); private modeles = new Map<string, { mesh: Mesh; lot: Lot; boite: { a: Vector3; b: Vector3 }; pret: Lot | null; ombre: boolean }>(); private dispo = new Map<string, Geo | null>(); private plantes = new Map<string, Lot>(); private plan: Mesh; private oeil = [1e9, 0, 1e9]; private sale = true; private morte = false; private epoque = 0; private octets = 0; private tic = 0;
  private constructor(private scene: Scene, private bib: Bibliotheque, private mats: ReturnType<typeof matieres>, private verdure: Feuillage, private source: SourceHabillage, private q: Quality, tex: number) { this.octets = tex; this.plan = this.quad(); }
  /** Rend null si la bibliothèque manque : le monde reste jouable, seulement plus nu. */
  static async create(scene: Scene, air: Air, q: Quality, source: SourceHabillage): Promise<Habillage | null> {
    const bib = await Bibliotheque.ouvrir(); if (!bib) return null; const c = await couches(scene, bib.manifeste.couches, q); const h = new Habillage(scene, bib, matieres(scene, air, c), new Feuillage(scene, air), source, q, c.octets); await h.chauffer(); return h;
  }
  /** Un triangle sans surface par matière et par mode de dessin : les programmes se compilent derrière l'écran de chargement, ombres comprises. */
  private temoins: Mesh[] = [];
  private async chauffer() {
    const e = this.scene.getEngine(), un = new Float32Array(16); Matrix.IdentityReadOnly.copyToArray(un); const g: Geo = { n: 3, pos: new Float32Array(9), nor: new Int8Array(12).fill(64), uv: new Float32Array(6), tint: new Uint8Array(12), mat: new Uint8Array(12), usu: new Uint8Array(12), idx: new Uint16Array([0, 1, 2]) }, quatre = () => new VertexBuffer(e, new Float32Array(12), 'hinst', { stride: 4, size: 4 });
    const inst = (m: Mesh, h: boolean) => { m.thinInstanceSetBuffer('matrix', un.slice(), 16, true); if (h) m.thinInstanceSetBuffer('hinst', new Float32Array(4), 4, true); return m; }, o = this.octets, a = inst(this.maillage('habillage témoin objet', g), true), b = this.maillage('habillage témoin loin', g); b.setVerticesBuffer(quatre()); this.octets = o;
    const t = this.plan.clone('habillage témoin trace', null, true); t.makeGeometryUnique(); t.setVerticesData(VertexBuffer.PositionKind, new Float32Array(12)); t.material = this.mats.trace; inst(t, true); t.setEnabled(true);
    const c = this.maillage('habillage témoin cour', g); c.setVerticesBuffer(quatre()); c.setVerticesBuffer(new VertexBuffer(e, new Float32Array(9), 'tint', { stride: 3, size: 3 })); c.setVerticesBuffer(new VertexBuffer(e, new Float32Array(12), 'hab', { stride: 4, size: 4 })); c.material = this.mats.cour;
    const l = (await this.verdure.prechauffer()).map((mat, i) => { const m = new Mesh('habillage témoin plante ' + i, this.scene), v = new VertexData(); v.positions = new Float32Array(9); v.normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]); v.uvs = new Float32Array(6); v.indices = [0, 1, 2]; v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(9), 'leaf', { stride: 3, size: 3 })); m.material = mat; return inst(m, false); });
    this.temoins = [a, b, t, c, ...l]; for (const m of this.temoins) { m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; }
  }
  /** Les témoins suivent l'œil tant que leurs programmes ne sont pas prêts, puis disparaissent. */
  private veiller(x: number, y: number, z: number) {
    if (this.tic === 1) for (const m of this.temoins) if (m.material !== this.mats.trace && m.material !== this.mats.cour) this.ombre(m, true); for (const m of this.temoins) m.position.set(x, y - 2, z);
    if (this.tic > 40 && this.tic % 20 === 0 && this.temoins.every((m) => m.isReady(true))) { for (const m of this.temoins) { this.ombre(m, false); m.dispose(); } this.temoins = []; }
  }
  private get R() { return REGLAGES[this.q]; }

  // --------------------------------------------------------------- lieux
  panneaux(): Objet[] { return [...this.lieux.values()].flatMap((l) => l.panneaux ?? []); }
  private async ouvrir(id: string, x: number, z: number, r: number) {
    this.attente.add(id); const ep = this.epoque; try {
      const H = await this.source.lieu(id); if (this.morte || ep !== this.epoque) return; if (!H) { this.lieux.set(id, { cellules: [], plantes: [], traces: null, x, z, r }); return; }
      const fam = new Set<string>(); for (const o of H.objets) if (o.src === 'habillage') { const f = this.bib.fiche(o.cle); if (f) fam.add(f.famille); }
      await Promise.all([this.bib.charger(fam), this.verdure.charger(new Set(H.objets.filter((o) => o.src === 'vegetation').map((o) => o.cle)))]); if (this.morte || ep !== this.epoque) return;
      const pris = this.retires.size ? H.objets.filter((o) => o.src === 'habillage' && !!prenable(o.cle) && this.retires.has(cleDecor(o)!)) : [], absents = new Set(pris);
      const cel = new Map<string, Cellule>(), v: LieuVu = { cellules: [], plantes: [], traces: null, x, z, r, panneaux: H.objets.filter((o) => o.cle === 'panneau_affichage') };
      for (const o of H.objets) { if (absents.size && absents.has(o)) continue; if (o.src === 'vegetation') { v.plantes.push(this.pose(o, 8, 14)); continue; } const f = this.bib.fiche(o.cle); if (!f || !this.bib.prete(o.cle)) continue; const [a, b] = f.boite, e = o.ech, rr = Math.hypot((b[0] - a[0]) * e[0], (b[1] - a[1]) * e[1], (b[2] - a[2]) * e[2]) / 2, dedans = o.depot === 4 || !!o.coin, k = dedans ? 'd' + o.scene : `${Math.floor(o.x / CELLULE)},${Math.floor(o.z / CELLULE)}`; let c = cel.get(k); if (!c) cel.set(k, c = { x: 0, z: 0, y: 0, r: 0, poses: [], loin: null, fait: false, dedans, piece: o.depot === 4 }); c.poses.push(this.pose(o, rr, (b[1] - a[1]) * e[1])); }
      for (const c of cel.values()) { const n = c.poses.length; for (const p of c.poses) { c.x += p.x / n; c.y += p.y / n; c.z += p.z / n; } for (const p of c.poses) c.r = Math.max(c.r, Math.hypot(p.x - c.x, p.z - c.z)); v.cellules.push(c); }
      const vu = () => !this.morte && ep === this.epoque; await souffle(); if (!vu()) return; v.traces = this.traces(H, absents); await souffle(); if (vu() && H.cour) { v.solDe = H; v.assise = this.assise(H); v.cour = this.cour(H); } if (!vu()) { v.traces?.dispose(); return; } this.lieux.set(id, v); this.sale = true; if (this.couches.size) for (const c of v.cellules) for (const p of c.poses) { const q = this.couches.get(placeDe(p.x, p.z)); if (q) this.chuter(p, c, q[2], q[3], -1e9); } const pi = [...H.scenes.flatMap((s) => s.pied ? [s.pied] : []), ...H.objets.filter((o) => o.cle === 'panneau_affichage').map((o) => { const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw); return { x: o.x + fx * 0.7, z: o.z + fz * 0.7, fx, fz, hx: 1.25, hz: 1.2 }; }) /* on piétine devant un tableau d'annonces : il reste lisible */]; if (pi.length) { this.pieds.set(id, pi); this.surPieds?.([...this.pieds.values()].flat()); }
    } catch (e) { console.warn('Habillage du lieu impossible :', id, e); if (ep === this.epoque) this.lieux.set(id, { cellules: [], plantes: [], traces: null, x, z, r }); } finally { this.attente.delete(id); }
  }
  private pose(o: Objet, r: number, h: number): Pose {
    const m = new Float32Array(16); Matrix.Compose(new Vector3(...o.ech), Quaternion.RotationYawPitchRoll(o.yaw, o.tangage ?? 0, o.roulis ?? 0), new Vector3(o.x, o.y, o.z)).copyToArray(m);
    const q = o.src === 'habillage' && prenable(o.cle) ? centreDecor(o) : null;
    return { ...(q ? { k: cleDecor(o)!, c: q } : {}), cle: o.cle, m, t: o.teinte ? [lin(o.teinte, 0), lin(o.teinte, 1), lin(o.teinte, 2), o.depot + o.usure * 0.98] : [/^panneau_garage_/.test(o.cle) ? -2 : -1 /* panneau de route : lisible sous les phares */, 0, 0, o.depot + o.usure * 0.98], x: o.x, y: o.y, z: o.z, r, h };
  }
  private quad() { const m = new Mesh('habillage trace', this.scene), v = new VertexData(); v.positions = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5]; v.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]; v.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; v.indices = [0, 1, 2, 0, 2, 3]; v.applyToMesh(m); m.setEnabled(false); return m; }
  /** Traces au sol d'un lieu : un seul dessin, chaque plan couché sur la pente. */
  private traces(H: HabillageLieu, absents?: ReadonlySet<Objet>): Mesh | null {
    // l'ombre de contact d'un objet emporté part avec lui
    const T0 = absents?.size ? H.traces.filter((t) => t.genre !== 'contact' || ![...absents].some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 0.3)) : H.traces;
    if (!T0.length) return null; const l = [...T0].sort((a, b) => (a.genre === 'contact' ? 1 : 0) - (b.genre === 'contact' ? 1 : 0)), n = l.length, M = new Float32Array(n * 16), T = new Float32Array(n * 4), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9);
    l.forEach((t, i) => { const e = 0.6, S = this.source, plat = t.genre === 'contact', nx = plat ? 0 : (S.sol(t.x - e, t.z) - S.sol(t.x + e, t.z)) / (2 * e), nz = plat ? 0 : (S.sol(t.x, t.z - e) - S.sol(t.x, t.z + e)) / (2 * e), up = new Vector3(nx, 1, nz).normalize(), f = new Vector3(Math.sin(t.yaw), 0, Math.cos(t.yaw)), d = Vector3.Cross(up, f).normalize(), g = Vector3.Cross(d, up), o = i * 16;
      M.set([d.x * t.w, d.y * t.w, d.z * t.w, 0, up.x, up.y, up.z, 0, g.x * t.l, g.y * t.l, g.z * t.l, 0, t.x, t.y + 0.006 + (i % 5) * 0.0012, t.z, 1], o); T.set([TRACES[t.genre] ?? 0, t.g, t.w, t.l], i * 4); const r = Math.hypot(t.w, t.l) / 2; lo.minimizeInPlaceFromFloats(t.x - r, t.y - 1, t.z - r); hi.maximizeInPlaceFromFloats(t.x + r, t.y + 1, t.z + r); });
    const m = this.plan.clone('habillage traces ' + H.id, null, true); m.makeGeometryUnique(); m.material = this.mats.trace; m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; m.thinInstanceSetBuffer('matrix', M, 16, true); m.thinInstanceSetBuffer('hinst', T, 4, true); m.setBoundingInfo(new BoundingInfo(lo, hi)); m.alphaIndex = -5; m.setEnabled(true); return m;
  }
  /** Sol d'une aire : une nappe posée sur le relief, à bords nets, qui porte ses deux matières. Un seul dessin. */
  private cour(H: HabillageLieu): Mesh | null {
    const c = H.cour; if (!c) return null; const n = c.n, id = new Int32Array(n * n).fill(-1), pos: number[] = [], nor: number[] = [], uv: number[] = [], d: number[] = [], idx: number[] = [], S = this.source, lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9), D = (k: number) => Math.min(c.d[k * 3]!, c.d[k * 3 + 1]!);
    const s = (k: number) => { if (id[k]! >= 0) return id[k]!; const i = k % n, x = c.x0 + i, z = c.z0 + (k - i) / n, y = hauteurCour(c, k, S.sol(x, z)), dx = x - c.cx, dz = z - c.cz, nx = (S.sol(x - 1, z) - S.sol(x + 1, z)) / 2, nz = (S.sol(x, z - 1) - S.sol(x, z + 1)) / 2, l = 1 / Math.hypot(nx, 1, nz); pos.push(x, y, z); nor.push(nx * l, l, nz * l); uv.push(dx * c.fz - dz * c.fx, dx * c.fx + dz * c.fz); d.push(c.d[k * 3]!, c.d[k * 3 + 1]!, c.a + 16 * c.b, c.g + 2 * c.humide); lo.minimizeInPlaceFromFloats(x, y, z); hi.maximizeInPlaceFromFloats(x, y, z); return id[k] = pos.length / 3 - 1; };
    // même diagonale que les mailles du relief : la nappe en épouse chaque facette
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, e = a + n, f = e + 1; if (Math.min(D(a), D(b), D(e), D(f)) > 1) continue; const [p, q, r, t] = [s(a), s(b), s(e), s(f)]; idx.push(p, r, q, q, r, t); }
    if (!idx.length) return null; const m = new Mesh('habillage cour ' + H.id, this.scene), nv = pos.length / 3, C = new Float32Array(nv * 3), B = new Float32Array(nv * 4), e = this.scene.getEngine(); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { C[i * 3 + k] = c.ca[k]!; B[i * 4 + k] = c.cb[k]!; } }
    m.setVerticesData(VertexBuffer.PositionKind, pos); m.setVerticesData(VertexBuffer.NormalKind, nor); m.setVerticesData(VertexBuffer.UVKind, uv); m.setVerticesBuffer(new VertexBuffer(e, C, 'tint', { stride: 3, size: 3 })); m.setVerticesBuffer(new VertexBuffer(e, Float32Array.from(d), 'hinst', { stride: 4, size: 4 })); m.setVerticesBuffer(new VertexBuffer(e, B, 'hab', { stride: 4, size: 4 })); m.setIndices(idx);
    m.material = this.mats.cour; m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; m.setBoundingInfo(new BoundingInfo(lo, hi)); m.freezeWorldMatrix(); m.alphaIndex = -9; return m;
  }
  /** Somme des hauteurs affichées en quelques points : elle change quand le relief passe à une maille plus fine. */
  private assise(H: HabillageLieu): number { const c = H.cour!; let s = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) s += this.source.sol(c.cx + (i - 2) * 9.3, c.cz + (j - 2) * 9.3); return s; }
  /** Le relief s'affine à l'approche : la nappe se repose sur lui, une par passage. */
  private reposer(x: number, z: number) { for (const v of this.lieux.values()) { if (!v.solDe || Math.hypot(v.x - x, v.z - z) - v.r > 230) continue; const a = this.assise(v.solDe); if (Math.abs(a - v.assise!) < 0.02) continue; v.assise = a; const m = this.cour(v.solDe); m?.setEnabled(this.visible); v.cour?.dispose(); v.cour = m; return; } }
  private fermer(id: string) { const v = this.lieux.get(id); if (!v) return; for (const c of v.cellules) if (c.loin) { this.ombre(c.loin, false); c.loin.dispose(); } v.traces?.dispose(); v.cour?.dispose(); this.lieux.delete(id); if (this.pieds.delete(id)) this.surPieds?.([...this.pieds.values()].flat()); this.sale = true; }

  // --------------------------------------------------------------- maillages
  private geo(cle: string, niveau: number): Geo | null { const k = cle + niveau; let g = this.dispo.get(k); if (g === undefined) { this.dispo.set(k, g = this.bib.lire(cle, niveau)); } return g; }
  private maillage(nom: string, g: Geo): Mesh {
    // un seul tampon entrelacé : 36 octets par sommet. Six tampons par modèle, c'était deux cents créations dans une image d'arrivée
    const m = new Mesh(nom, this.scene), n = g.n, d = new ArrayBuffer(n * PAS), F = new Float32Array(d), U = new Uint32Array(d), [nor, tint, mat, usu] = [g.nor, g.tint, g.mat, g.usu].map((q) => new Uint32Array(q.buffer, q.byteOffset, n)) as [Uint32Array, Uint32Array, Uint32Array, Uint32Array];
    for (let i = 0, o = 0; i < n; i++, o += PAS / 4) { F[o] = g.pos[i * 3]!; F[o + 1] = g.pos[i * 3 + 1]!; F[o + 2] = g.pos[i * 3 + 2]!; F[o + 3] = g.uv[i * 2]!; F[o + 4] = g.uv[i * 2 + 1]!; U[o + 5] = nor[i]!; U[o + 6] = tint[i]!; U[o + 7] = mat[i]!; U[o + 8] = usu[i]!; }
    const e = this.scene.getEngine(), b = new Buffer(e, new Uint8Array(d), false, PAS, false, false, true), v = (kind: string, offset: number, size: number, type: number, normalized: boolean) => m.setVerticesBuffer(new VertexBuffer(e, b, kind, { type, normalized, stride: PAS, offset, size, useBytes: true, takeBufferOwnership: true }));
    v(VertexBuffer.PositionKind, 0, 3, VertexBuffer.FLOAT, false); v(VertexBuffer.UVKind, 12, 2, VertexBuffer.FLOAT, false); v(VertexBuffer.NormalKind, 20, 3, VertexBuffer.BYTE, true); v('tint', 24, 3, VertexBuffer.UNSIGNED_BYTE, true); v('tdata', 28, 4, VertexBuffer.UNSIGNED_BYTE, false); v('hab', 32, 4, VertexBuffer.UNSIGNED_BYTE, true); m.setIndices(g.idx); this.faits++;
    m.material = this.mats.objet; m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; this.octets += g.n * 36 + g.idx.byteLength; return m;
  }
  /** Envois de l'image en cours : au plus un mégaoctet, huit maillages neufs et quatre millisecondes, le reste attend l'image suivante. */
  private envoye = 0; private debut = 0; private faits = 0;
  private get plein() { return this.envoye > 7e5 || this.faits >= 8 || performance.now() - this.debut > 3; }
  /** Le niveau voulu s'il est prêt ou s'il reste du budget, sinon le plus proche déjà à la carte. */
  private aPoser(cle: string, n: number) {
    const d = this.modeles.get(`${cle}_${n}`); if (d) return d; if (!this.plein) { const m = this.modele(cle, n); if (m) return m; } else this.sale = true;
    for (const k of n === 0 ? [1, 2] : n === 1 ? [2, 0] : [1, 0]) { const m = this.modeles.get(`${cle}_${k}`); if (m) return m; } return null;
  }
  private modele(cle: string, niveau: number) {
    const k = `${cle}_${niveau}`, d = this.modeles.get(k); if (d) return d; const g = this.geo(cle, niveau); this.dispo.delete(cle + niveau); if (!g) return null; const f = this.bib.fiche(cle)!, mesh = this.maillage('habillage ' + k, g); mesh.setEnabled(false); this.envoye += g.n * 36 + g.idx.byteLength;
    const [a, b] = f.boite, o = { mesh, lot: new Lot(), boite: { a: new Vector3(...a), b: new Vector3(...b) }, pret: null, ombre: Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 0.3 && !f.suspendu }; this.modeles.set(k, o); return o;
  }
  private ombre(m: Mesh, on: boolean) { const d = (m.metadata ??= {}) as { ombre?: boolean }; if (!!d.ombre === on) return; d.ombre = on; this.surOmbre?.(m, on); }
  /** Cellule lointaine : tous ses objets fondus en un maillage, au niveau le plus simple, sans les menus objets. */
  private fondre(c: Cellule) {
    // en « bas », une pièce se voit toujours fondue, même de l'intérieur : menus objets gardés, et moins simplifiés
    const tout = !!c.dedans && this.q === 'bas', niv = (_p: Pose) => (tout && c.piece ? 1 : 2) /* on regarde une pièce de près : le niveau 2 y montrerait ses facettes */, v = c.poses.filter((p) => tout || p.r > 0.33); for (const p of v) { if (this.plein) { this.sale = true; return; } this.geo(p.cle, niv(p)); } c.fait = true; const l = v.map((p) => ({ p, g: this.geo(p.cle, niv(p)) })).filter((e): e is { p: Pose; g: Geo } => !!e.g); let n = 0, ni = 0; for (const e of l) { n += e.g.n; ni += e.g.idx.length; } if (!n) return;
    const g: Geo = { n, pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), uv: new Float32Array(n * 2), tint: new Uint8Array(n * 4), mat: new Uint8Array(n * 4), usu: new Uint8Array(n * 4), idx: n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni) }, H = new Float32Array(n * 4); let b = 0, bi = 0; const lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9);
    for (const { p, g: s } of l) { const m = p.m, sx = Math.hypot(m[0]!, m[1]!, m[2]!), sy = Math.hypot(m[4]!, m[5]!, m[6]!), sz = Math.hypot(m[8]!, m[9]!, m[10]!); g.uv.set(s.uv, b * 2); g.tint.set(s.tint, b * 4); g.mat.set(s.mat, b * 4); g.usu.set(s.usu, b * 4);
      for (let i = 0; i < s.n; i++) { const x = s.pos[i * 3]!, y = s.pos[i * 3 + 1]!, z = s.pos[i * 3 + 2]!, X = m[0]! * x + m[4]! * y + m[8]! * z + m[12]! - c.x, Y = m[1]! * x + m[5]! * y + m[9]! * z + m[13]! - c.y, Z = m[2]! * x + m[6]! * y + m[10]! * z + m[14]! - c.z, o = (b + i) * 3; g.pos[o] = X; g.pos[o + 1] = Y; g.pos[o + 2] = Z; lo.minimizeInPlaceFromFloats(X, Y, Z); hi.maximizeInPlaceFromFloats(X, Y, Z);
        const a = s.nor[i * 4]! / sx, d = s.nor[i * 4 + 1]! / sy, e = s.nor[i * 4 + 2]! / sz, u = m[0]! / sx * a + m[4]! / sy * d + m[8]! / sz * e, v = m[1]! / sx * a + m[5]! / sy * d + m[9]! / sz * e, w = m[2]! / sx * a + m[6]! / sy * d + m[10]! / sz * e, q = 127 / (Math.hypot(u, v, w) || 1), k = (b + i) * 4; g.nor[k] = u * q; g.nor[k + 1] = v * q; g.nor[k + 2] = w * q; H.set(p.t, k); }
      for (let i = 0; i < s.idx.length; i++) g.idx[bi + i] = s.idx[i]! + b; b += s.n; bi += s.idx.length; }
    const m = this.maillage('habillage loin', g); m.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), H, 'hinst', { stride: 4, size: 4 })); m.position.set(c.x, c.y, c.z); m.setBoundingInfo(new BoundingInfo(lo, hi)); m.freezeWorldMatrix(); c.loin = m; this.envoye += n * 52 + g.idx.byteLength;
  }

  // --------------------------------------------------------------- mobilier renversé
  private chutes: Chute[] = []; /** places d'origine des objets couchés, pour les retrouver couchés quand le lieu se rouvre */ private couches = new Map<string, [number, number, number, number, number]>();
  /** Un véhicule vient de heurter l'objet posé en (x, z) : il part, bascule et reste couché. Vrai si l'objet a été trouvé. */
  renverser(x: number, z: number, vx: number, vz: number): boolean {
    const place = placeDe(x, z); if (this.couches.has(place)) return false; this.couches.set(place, [x, z, vx, vz, this.tic]);
    let p: Pose | null = null, c: Cellule | null = null, bd = 0.09; for (const v of this.lieux.values()) for (const e of v.cellules) { if (Math.hypot(e.x - x, e.z - z) > e.r + 1) continue; for (const q of e.poses) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; p = q; c = e; } } }
    return !!p && !!c && this.chuter(p, c, vx, vz, performance.now());
  }
  private chuter(p: Pose, c: Cellule, vx: number, vz: number, t0: number) {
    const f = this.bib.fiche(p.cle); if (!f) return false; const v = Math.hypot(vx, vz) || 1, [a, b] = f.boite, haut = b[1] - a[1] > 0.8 * Math.max(b[0] - a[0], b[2] - a[2]), ecrase = MOUS.test(p.cle);
    this.chutes.push({ p, c, m0: p.m.slice(), a: [...a], b: [...b], vx: vx / v, vz: vz / v, d: ecrase ? 0.3 : Math.min(8, 0.35 + v * 0.42), tour: ecrase ? 0 : haut ? Math.PI * (0.5 + 2 * Math.floor(v / 9)) : Math.PI * Math.min(2, Math.round(v / 5)), saut: ecrase ? 0 : Math.min(1.3, v * 0.075), ecrase, t0, T: Math.min(1500, 380 + v * 65) }); return true;
  }
  private tomber() {
    const t = performance.now(), R = new Matrix(), M = new Matrix(), v = new Vector3(); this.chutes = this.chutes.filter((k) => {
      const u = Math.min(1, (t - k.t0) / k.T), e = 1 - (1 - u) * (1 - u), o = k.m0, C = [(k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2, (k.a[2] + k.b[2]) / 2] as const, cx = o[0]! * C[0] + o[4]! * C[1] + o[8]! * C[2] + o[12]!, cz = o[2]! * C[0] + o[6]! * C[1] + o[10]! * C[2] + o[14]!;
      // l'objet tourne autour de son milieu, l'axe couché en travers du choc ; sa boîte repose toujours sur le sol
      Matrix.RotationAxisToRef(new Vector3(k.vz, 0, -k.vx), k.tour * e, R); const m = Matrix.FromArray(o); m.setTranslationFromFloats(0, 0, 0); if (k.ecrase) m.multiplyToRef(Matrix.Scaling(1 + 0.25 * e, 1 - 0.6 * e, 1 + 0.25 * e), M); else m.multiplyToRef(R, M);
      let bas = 1e9; const X = cx + k.vx * k.d * e, Z = cz + k.vz * k.d * e; for (let i = 0; i < 8; i++) { Vector3.TransformCoordinatesFromFloatsToRef((i & 1 ? k.b[0] : k.a[0]) - C[0], (i & 2 ? k.b[1] : k.a[1]) - C[1], (i & 4 ? k.b[2] : k.a[2]) - C[2], M, v); bas = Math.min(bas, v.y); }
      Vector3.TransformCoordinatesFromFloatsToRef(-C[0], -C[1], -C[2], M, v); const Y = this.source.sol(X, Z) - bas + k.saut * 4 * u * (1 - u); M.setTranslationFromFloats(X + v.x, Y + v.y, Z + v.z); M.copyToArray(k.p.m); k.p.x = X; k.p.z = Z; k.p.y = Y;
      this.sale = true; if (u >= 1 && k.c.loin) { this.ombre(k.c.loin, false); k.c.loin.dispose(); k.c.loin = null; k.c.fait = false; } return u < 1; });
  }

  // --------------------------------------------------------------- décor emporté
  private retires = new Set<string>();
  /** Des objets partent, ou reviennent. Seules leur cellule et les traces de leur lieu sont refaites, et seulement si le lieu est ouvert. */
  retirer(l: readonly string[], la: boolean) {
    const neufs = new Set(l.filter((k) => (la ? !this.retires.has(k) && !!this.retires.add(k) : this.retires.delete(k)))); if (!neufs.size) return;
    if (!la) { for (const [id, v] of [...this.lieux]) if ([...neufs].some((k) => { const [x, , z] = lieuDecor(k); return Math.hypot(x - v.x, z - v.z) < v.r + 6; })) this.fermer(id); return; }
    for (const [id, v] of this.lieux) { let touche = false; for (const c of v.cellules) { const n = c.poses.length; c.poses = c.poses.filter((p) => !p.k || !neufs.has(p.k)); if (c.poses.length === n) continue; touche = true; if (c.loin) { this.ombre(c.loin, false); c.loin.dispose(); c.loin = null; } c.fait = false; }
      this.chutes = this.chutes.filter((k) => !k.p.k || !neufs.has(k.p.k)); if (touche) { this.sale = true; void this.retracer(id, v); } }
  }
  toutRendre() { this.retirer([...this.retires], false); }
  private async retracer(id: string, v: LieuVu) { const H = await this.source.lieu(id); if (!H || this.morte || this.lieux.get(id) !== v) return; const absents = new Set(H.objets.filter((o) => o.src === 'habillage' && !!prenable(o.cle) && this.retires.has(cleDecor(o)!))), on = v.traces?.isEnabled() ?? true; v.traces?.dispose(); v.traces = this.traces(H, absents); v.traces?.setEnabled(on); }
  /** L'objet que l'on regarde, dans sa boîte tournée : quelques dizaines d'objets proches, sans toucher aux maillages. */
  viser(o: readonly number[], d: readonly number[], max: number): DecorVu | null {
    let best: DecorVu | null = null, bt = max; const I = new Matrix(), a = new Vector3(), v = new Vector3(), O = new Vector3(o[0], o[1], o[2]), D = new Vector3(d[0], d[1], d[2]);
    for (const [lieu, l] of this.lieux) { if (Math.hypot(l.x - o[0]!, l.z - o[2]!) > l.r + 12) continue; for (const c of l.cellules) { if (Math.hypot(c.x - o[0]!, c.z - o[2]!) > c.r + max + 4) continue; for (const p of c.poses) {
      if (!p.k || Math.hypot(p.x - o[0]!, p.y + p.h / 2 - o[1]!, p.z - o[2]!) > max + p.r + 1) continue; const f = this.bib.fiche(p.cle); if (!f) continue; Matrix.FromArrayToRef(p.m, 0, I); I.invertToRef(I); Vector3.TransformCoordinatesToRef(O, I, a); Vector3.TransformNormalToRef(D, I, v);
      // un objet minuscule se vise à quatre centimètres près
      let t0 = 0, t1 = bt; for (const [e, w, lo, hi] of [[a.x, v.x, f.boite[0][0], f.boite[1][0]], [a.y, v.y, f.boite[0][1], f.boite[1][1]], [a.z, v.z, f.boite[0][2], f.boite[1][2]]] as const) { const m = Math.max(0.02, (0.12 - (hi - lo)) / 2), A = (lo - m - e) / (w || 1e-9), B = (hi + m - e) / (w || 1e-9); t0 = Math.max(t0, Math.min(A, B)); t1 = Math.min(t1, Math.max(A, B)); }
      if (t0 > t1 || t0 >= bt) continue; bt = t0; best = { lieu, cle: p.cle, x: p.c![0], y: p.c![1], z: p.c![2], t: t0, p: [p.x, p.y, p.z] }; } } }
    return best;
  }
  /** Un exemplaire à part, pour la main, la remorque ou le salon : même modèle et même matière que le décor, posé sur son dessous. */
  async exemplaire(cle: string, teinte: string | null, dedans: boolean): Promise<Mesh | null> {
    const f = this.bib.fiche(cle); if (!f) return null; await this.bib.charger([f.famille]); if (this.morte) return null; const g = this.bib.lire(cle, this.q === 'bas' ? 1 : 0); if (!g) return null; const m = this.maillage('décor pris ' + cle, g), [a, b] = f.boite, y0 = piedDecor([...a, ...b]), M = new Float32Array(16);
    Matrix.Translation(-(a[0] + b[0]) / 2, -y0, -(a[2] + b[2]) / 2).copyToArray(M); m.thinInstanceSetBuffer('matrix', M, 16, true); m.thinInstanceSetBuffer('hinst', new Float32Array(teinte ? [lin(teinte, 0), lin(teinte, 1), lin(teinte, 2), (dedans ? 4 : 0) + 0.3] : [-1, 0, 0, (dedans ? 4 : 0) + 0.3]), 4, true);
    const w = (b[0] - a[0]) / 2, h = b[1] - y0, l = (b[2] - a[2]) / 2; m.setBoundingInfo(new BoundingInfo(new Vector3(-w, 0, -l), new Vector3(w, h, l))); /* il bouge avec la main ou le véhicule : sa boîte doit suivre, sinon il est jugé hors de vue */ m.doNotSyncBoundingInfo = false; m.isPickable = true; return m;
  }

  // --------------------------------------------------------------- image par image
  update(x: number, y: number, z: number) {
    const R = this.R; if (++this.tic % 15 === 1) { const l = this.source.autour(x, z, R.portee); for (const e of l) if (!this.lieux.has(e.id) && !this.attente.has(e.id) && this.attente.size < 2) void this.ouvrir(e.id, e.x, e.z, e.r); for (const [id, v] of this.lieux) if (Math.hypot(v.x - x, v.z - z) - v.r > R.portee * 1.25) this.fermer(id); /* l'annonce peut devancer la vue de qui arrive de loin : rien n'est oublié avant une dizaine de secondes */ for (const [k, q] of this.couches) if (this.tic - q[4] > 600 && Math.hypot(q[0] - x, q[1] - z) > 400) this.couches.delete(k); }
    if (this.tic % 10 === 5) this.reposer(x, z); if (this.temoins.length) this.veiller(x, y, z); if (this.chutes.length) this.tomber();
    if (this.guet && this.tic % 6 === 0) this.guetter();
    if (!this.sale && Math.hypot(x - this.oeil[0]!, y - this.oeil[1]!, z - this.oeil[2]!) < 1.5) return; this.oeil = [x, y, z]; this.sale = false; this.ranger(x, y, z);
  }
  /** Ses murs sont là. Jamais plus de douze secondes d'attente : un mur manquant ne doit pas cacher un lieu pour de bon. */
  private dresse(v: LieuVu) { v.de ??= performance.now(); return this.murs!(v.x, v.z, v.r) || performance.now() - v.de > 12000; }
  /** Seul un lieu dont les murs viennent de paraître vaut un nouveau tri. */
  private guetter() { for (const v of this.lieux.values()) if (!v.mur && v.cellules.length && this.dresse(v)) { this.sale = true; return; } }
  private ranger(x: number, y: number, z: number) {
    const R = this.R; this.envoye = 0; this.faits = 0; this.debut = performance.now(); for (const e of this.modeles.values()) e.lot.n = 0; for (const l of this.plantes.values()) l.n = 0; let fondues = 0; this.guet = false;
    for (const [id, v] of this.lieux) { const vueDe = id.startsWith('panneau:') ? 190 : R.vue; // un panneau de route se lit de loin, dans toutes les qualités
      if (!v.mur && v.cellules.length) { if (this.murs && !this.dresse(v)) { this.guet = true; v.traces?.setEnabled(false); v.cour?.setEnabled(this.visible); continue; } v.mur = true; }
      const dl = Math.max(0, Math.hypot(v.x - x, v.z - z) - v.r); v.traces?.setEnabled(this.visible && dl < 70); v.cour?.setEnabled(this.visible && dl < R.vue);
      for (const c of v.cellules) { const d = Math.hypot(c.x - x, c.y - y, c.z - z); if (c.dedans && d - c.r > R.dedans) { if (c.loin) { c.loin.setEnabled(false); this.ombre(c.loin, false); } continue; }
        const pres = d - c.r < R.pres && this.visible && !(c.dedans && this.q === 'bas'); // en « bas », une pièce entière se dessine d'un seul appel
        // une cellule par passage au plus : fondre coûte quelques millisecondes
        if (!pres && !c.fait) { if (fondues || this.plein) this.sale = true; else { fondues++; this.fondre(c); } } if (c.loin) { const on = !pres && this.visible && d - c.r < vueDe; c.loin.setEnabled(on); this.ombre(c.loin, on && d - c.r < R.ombre * 1.6); }
        if (!pres) continue; for (const p of c.poses) { const e = Math.hypot(p.x - x, p.y + p.h / 2 - y, p.z - z) - p.r; if (p.r < 0.33 && e > R.menu * (0.4 + p.r * 2)) continue; const n = e < (2.2 + p.r * 5) * R.fin ? 0 : e < 9 + p.r * 11 ? 1 : 2; this.aPoser(p.cle, n)?.lot.ajoute(p); } }
      if (this.visible && dl < R.vue) for (const p of v.plantes) { const d = Math.hypot(p.x - x, p.z - z), bas = BAS.test(p.cle); if (bas && d > (p.cle.startsWith('lierre') ? 80 : 34)) continue; const k = `${p.cle}|${d < (bas ? 16 : 38) * (0.4 + 0.6 * R.fin) ? 'proche' : 'moyen'}`; let l = this.plantes.get(k); if (!l) this.plantes.set(k, l = new Lot()); l.ajoute(p); }
    }
    const lo = new Vector3(), hi = new Vector3();
    for (const e of this.modeles.values()) { const n = e.lot.n, m = e.mesh; m.setEnabled(n > 0); if (!n) { this.ombre(m, false); continue; }
      const M = e.lot.m; lo.setAll(1e9); hi.setAll(-1e9); let dm = 1e9; for (let i = 0; i < n; i++) { const o = i * 16, r = Math.max(e.boite.b.x - e.boite.a.x, e.boite.b.z - e.boite.a.z, 0.1) * 0.75 * Math.max(Math.hypot(M[o]!, M[o + 2]!), Math.hypot(M[o + 8]!, M[o + 10]!)), X = M[o + 12]!, Y = M[o + 13]!, Z = M[o + 14]!; lo.minimizeInPlaceFromFloats(X - r, Y + Math.min(0, e.boite.a.y) - 1, Z - r); hi.maximizeInPlaceFromFloats(X + r, Y + e.boite.b.y + 0.6, Z + r); dm = Math.min(dm, Math.hypot(X - x, Z - z)); }
      this.tampon(m, e.lot, e.pret, (l) => (e.pret = l)); m.setBoundingInfo(new BoundingInfo(lo.clone(), hi.clone())); this.ombre(m, e.ombre && dm < R.ombre); }
    for (const [k, l] of this.plantes) { const [nom, niv] = k.split('|') as [string, 'proche' | 'moyen'], ms = this.verdure.de(nom, niv); for (const m of ms) { m.setEnabled(l.n > 0); this.ombre(m, l.n > 0 && !BAS.test(nom)); if (!l.n) continue; const M = l.m; lo.setAll(1e9); hi.setAll(-1e9); for (let i = 0; i < l.n; i++) { const o = i * 16; lo.minimizeInPlaceFromFloats(M[o + 12]! - 8, M[o + 13]! - 3, M[o + 14]! - 8); hi.maximizeInPlaceFromFloats(M[o + 12]! + 8, M[o + 13]! + 19, M[o + 14]! + 8); } this.semis(m, l); m.setBoundingInfo(new BoundingInfo(lo.clone(), hi.clone())); } }
  }
  /** Tampons des plantes : la matrice seule, recréée seulement quand la capacité change de palier. */
  private semes = new WeakMap<Mesh, Float32Array>();
  private semis(m: Mesh, l: Lot) { if (this.semes.get(m) === l.m) m.thinInstanceBufferUpdated('matrix'); else { m.thinInstanceSetBuffer('matrix', l.m, 16, false); this.semes.set(m, l.m); } m.thinInstanceCount = l.n; }
  /** Réutilise le tampon du modèle tant que sa capacité suffit. */
  private tampon(m: Mesh, l: Lot, pret: Lot | null, garde: (l: Lot) => void) { if (pret === l && (m.metadata as { cap?: number })?.cap === l.m.length) { m.thinInstanceBufferUpdated('matrix'); m.thinInstanceBufferUpdated('hinst'); } else { m.thinInstanceSetBuffer('matrix', l.m, 16, false); m.thinInstanceSetBuffer('hinst', l.t, 4, false); (m.metadata ??= {} as Record<string, unknown>).cap = l.m.length; garde(l); } m.thinInstanceCount = l.n; }
  /** Vrai quand tout ce qui est à portée est affiché. */
  get pret() { return !this.attente.size && !this.sale && !this.guet && this.source.autour(this.oeil[0]!, this.oeil[2]!, this.R.portee).every((e) => this.lieux.has(e.id)); }
  /** Force une reconstruction : après un changement de `visible`. */
  rafraichir() { this.sale = true; }
  /** Autre monde, ou même monde vu d'une autre origine : les lieux se rouvrent, la bibliothèque reste chargée. */
  changerSource(s: SourceHabillage) { this.source = s; this.epoque++; for (const id of [...this.lieux.keys()]) this.fermer(id); this.tic = 0; this.sale = true; }
  setQuality(q: Quality) { if (q === this.q) return; if (q === 'bas' || this.q === 'bas') for (const v of this.lieux.values()) for (const c of v.cellules) if (c.dedans) { if (c.loin) { this.ombre(c.loin, false); c.loin.dispose(); c.loin = null; } c.fait = false; } this.q = q; this.sale = true; }
  stats() { let objets = 0, dessins = 0, tri = 0; for (const e of this.modeles.values()) if (e.lot.n) { objets += e.lot.n; dessins++; tri += e.lot.n * e.mesh.getTotalIndices() / 3; } for (const v of this.lieux.values()) { for (const c of v.cellules) if (c.loin?.isEnabled()) { dessins++; tri += c.loin.getTotalIndices() / 3; } if (v.traces?.isEnabled()) dessins++; } return { lieux: this.lieux.size, objets, dessins, triangles: tri, mio: this.octets / 1048576 }; }
  dispose() { this.morte = true; for (const m of this.temoins) m.dispose(); this.temoins = []; for (const id of [...this.lieux.keys()]) this.fermer(id); for (const e of this.modeles.values()) { this.ombre(e.mesh, false); e.mesh.dispose(); } this.modeles.clear(); this.dispo.clear(); this.plan.dispose(); this.verdure.dispose(); this.mats.liberer(); this.bib.fermer(); }
}
