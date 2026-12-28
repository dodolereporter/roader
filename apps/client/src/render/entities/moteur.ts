/** Sous le capot : la baie du fourgon, le moteur monté et ses organes, le capot qui s'ouvre, la chèvre d'atelier. Rien n'existe tant qu'on n'ouvre pas. */
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { capotForce, HAUT_MOTEUR, itemDef, mecaDe, ORGANES, pieceMeca, PORTES, type CleBoite, type CleMoteur, type EtatPiece, type ItemKey, type Meca, type ModuleEnt, type Organe, type Vec3 } from '@roader/content';
import type { Pick } from '../api.ts';
import { ball, box, cyl, lathe, merge, xf, type Grp, type Piece } from './geo.ts';
import { metaOf } from './matieres.ts';
import { loadGlb, piecesOf } from './models.ts';
import type { Ctx } from './vehicule.ts';

// ---------------------------------------------------------------- modèles, chargés à la demande
const stock = new Map<string, Map<string, Piece> | null>(), attente = new Map<string, (() => void)[]>();
/** Pièces d'un fichier de garage ; `null` tant qu'il se charge, `suite` est rappelée à l'arrivée. */
export function fichier(nom: string, suite: () => void): Map<string, Piece> | null {
  const s = stock.get(nom); if (s) return s; const a = attente.get(nom); if (a) { a.push(suite); return null; } if (s === null) return null; attente.set(nom, [suite]);
  void loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/garage/${nom}.glb`).then((g) => { stock.set(nom, g ? piecesOf(g, true) : null); if (!g) console.warn(`garage/${nom}.glb manquant`); const l = attente.get(nom)!; attente.delete(nom); if (g) for (const f of l) f(); }); return null;
}
/** Berceau de bois sous un moteur posé : hauteur du plateau. */
const BERCEAU = 0.107, BAS: Record<CleMoteur, number> = { bicylindre: 0.18, quatre11: 0.14, quatre16: 0.14, diesel21: 0.16, turbo25: 0.16, six30: 0.15, camion60: 0.22, electro60: 0.15 };
/** Maillages d'une pièce mécanique en objet : un seul par état d'usure. `null` : le modèle arrive. */
export function pieceObjet(c: Ctx, def: ItemKey, etat: EtatPiece | undefined, suite: () => void, net = true): { groups: Grp[]; cond: number; y: number; /** palette : elle reste au sol quand le moteur pend au palan */ sol?: boolean }[] | null {
  const q = pieceMeca(def)!, n = net ? '' : '.n1', e = etat ?? { cond: 0.9 }; void c;
  if (q.genre === 'moteur') {
    const m = fichier(`moteur_${q.cle}${n}`, suite), s = fichier('sous_capot' + n, suite); if (!m || !s) return null; const cle = q.cle as CleMoteur, y = BERCEAU + BAS[cle], out: { groups: Grp[]; cond: number; y: number; sol?: boolean }[] = [{ groups: [...m.get('moteur_' + cle)?.groups ?? []], cond: e.cond, y }], v = m.get('ventilateur_' + cle);
    if (v) out[0]!.groups.push(...decale(v)); for (const o of PORTES[cle]) { const p = m.get(`${o}_${cle}`), k = e.organes ? e.organes[o] : { cond: e.cond }; if (p && k) out.push({ groups: decale(p), cond: k.cond, y }); } out.push({ groups: s.get('berceau')?.groups ?? [], cond: 1, y: 0, sol: true }); return out;
  }
  if (q.genre === 'boite') return [{ groups: boite(q.cle as CleBoite), cond: e.cond, y: 0 }];
  const s = q.genre === 'batterie' || q.genre === 'radiateur' ? fichier('accessoires' + n, suite) : fichier('sous_capot' + n, suite), p = s?.get(q.genre === 'batterie' ? 'batterie' : q.genre === 'radiateur' ? 'radiateur_' + q.cle : def); if (!p) return null;
  return [{ groups: p.groups, cond: e.cond, y: q.genre === 'radiateur' ? { petit: 0.17, moyen: 0.21, grand: 0.26 }[q.cle as 'petit'] : 0 }];
}
/** Boîte de vitesses posée sur son carter : cloche, carter nervuré, couvercle à fourchettes, sortie d'arbre. Tournée pièce à pièce, à la cote de sa fiche. */
const boites = new Map<string, Grp[]>();
function boite(cle: CleBoite): Grp[] {
  const vu = boites.get(cle); if (vu) return vu; const [W, H, L] = itemDef(`mec_boite_${cle}` as ItemKey).size, r = Math.min(W, H) / 2, y = r, z1 = L / 2, m = cle === 'huitCamion' ? 'fonte' : 'alu', g: Grp[] = [], sur = (p: [number, number][], mat = m, seg = 40) => xf(lathe(mat, p, seg), { r: [Math.PI / 2, 0, 0], p: [0, y, 0] }), n = { quatre: 4, cinq: 5, cinqCourte: 5, six: 6, huitCamion: 8, reducteur: 2 }[cle], cl = L * (cle === 'reducteur' ? 0.3 : 0.24), rc = r * 0.68, zc = z1 - cl, zq = -z1 + L * 0.2;
  g.push(sur([[r * 0.8, z1 - 0.012], [r * 0.985, z1 - 0.012], [r, z1 - 0.004], [r, z1 - 0.022], [r * 0.93, z1 - 0.03], [r * 0.9, z1 - cl * 0.45], [rc * 1.03, zc], [rc, zc - 0.01], [rc, zq + 0.012], [rc * 0.96, zq], [rc * 0.62, zq - 0.012], [rc * 0.5, -z1 + 0.05], [rc * 0.5, -z1 + 0.03], [0.001, -z1 + 0.03]].map(([a, b]) => [a!, b!] as [number, number]).reverse()));
  g.push(sur([[0.001, z1 - 0.05], [r * 0.8, z1 - 0.05]].map(([a, b]) => [a!, b!] as [number, number]).reverse(), 'fonte'), cyl('acier', r * 0.1, cl * 0.9, [0, y, z1 - cl * 0.42], 'z', 20), cyl('acier', rc * 0.36, 0.034, [0, y, -z1 + 0.017], 'z', 28));
  for (let i = 0; i < n + 1; i++) g.push(sur([[rc * 0.98, 0.005], [rc * 1.07, 0.004], [rc * 1.07, -0.004], [rc * 0.98, -0.005]].map(([a, b]) => [a!, b! + zc - 0.03 + (zq - zc + 0.05) * i / n] as [number, number]).reverse()));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.push(cyl('acier', r * 0.045, 0.02, [Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93, z1 - 0.032], 'z', 6)); } for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; g.push(cyl('acier', rc * 0.06, 0.012, [Math.cos(a) * rc * 0.26, y + Math.sin(a) * rc * 0.26, -z1 + 0.003], 'z', 6)); }
  const zm = (zc + zq) / 2, lm = (zc - zq) * 0.62; if (cle !== 'reducteur') { const yh = y + rc * 0.93; g.push(box(m, [rc * 1.05, rc * 0.22, lm], [0, yh, zm], 0.012), box('acier', [rc * 1.12, 0.008, lm + 0.012], [0, yh - rc * 0.02, zm], 0.002), cyl(m, rc * 0.24, rc * 0.26, [0, yh + rc * 0.2, zm - lm * 0.22], 'y', 24, rc * 0.18), ball('acier', rc * 0.12, [0, yh + rc * 0.36, zm - lm * 0.22], 18)); for (const a of [-1, 1]) for (const b of [-0.42, 0, 0.42]) g.push(cyl('acier', rc * 0.055, 0.012, [a * rc * 0.44, yh + rc * 0.12, zm + b * lm], 'y', 6)); }
  g.push(box(m, [rc * 1.25, rc * 0.2, (zc - zq) * 0.72], [0, y - rc * 0.96, zm], 0.014), cyl('laiton', rc * 0.09, 0.016, [rc * 0.98, y - rc * 0.2, zm], 'x', 6), box(m, [W * 0.92, 0.022, 0.06], [0, y - rc * 0.55, zq + 0.04], 0.006)); const out = merge(g); boites.set(cle, out); return out;
}
/** Pièce ramenée dans le repère du fichier, ombres comprises. */
const decale = (p: Piece): Grp[] => p.pivot.some((v) => v) ? p.groups.map((g) => ({ ...g, pos: g.pos.map((v, i) => v + p.pivot[i % 3]!) })) : p.groups;

// ---------------------------------------------------------------- chèvre d'atelier
/** Grue à roulettes : le crochet tombe à l'aplomb de sa racine. Une par moteur suspendu. */
export class Chevre {
  readonly root: TransformNode; private meshes: Mesh[] = []; private chaine: Mesh | null = null; private lg = 0.4;
  constructor(private c: Ctx) { this.root = new TransformNode('chevre', c.scene); this.batir(); }
  private batir() {
    const s = fichier('sous_capot', () => this.batir()); if (!s || this.meshes.length || this.root.isDisposed()) return;
    for (const n of ['chevre', 'chaine']) { const p = s.get(n); if (!p) continue; const m = this.c.mats.mesh(n, p.groups, { cond: 0.72 }); m.parent = this.root; if (n === 'chevre') m.rotation.y = -0.62; /* tournée autour du crochet : le mât dégage la vue */ m.isPickable = false; bornesVives(m); this.meshes.push(m); this.c.shadows?.addShadowCaster(m, false); if (n === 'chaine') this.chaine = m; } this.tendre(this.lg); this.c.dirty++;
  }
  /** Longueur de chaîne entre le crochet et le moteur. Plus assez de chaîne : le vérin monte le bras, le moteur ne passe jamais au-dessus. */
  tendre(l: number) { this.lg = l; const k = Math.max(1, (1.51 - l + 0.08) / 1.51); this.root.scaling.y = k; if (this.chaine) { this.chaine.position.y = 1.51; this.chaine.scaling.y = Math.max(0.05, (1.51 * (k - 1) + l) / k); } }
  dispose() { for (const m of this.meshes) { this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } this.root.dispose(); }
}
/** Hauteur du bas d'un moteur suspendu, et longueur de chaîne qui reste. */
export const suspendu = (cle: CleMoteur) => { const h = BERCEAU + BAS[cle] + HAUT_MOTEUR[cle], y = Math.min(0.32, 1.42 - h); return { y, l: 1.51 - y - h + 0.04 }; };

/** De combien la chèvre se range à gauche du joueur (radians) pour que le moteur pendu ne morde pas dans un véhicule. */
export const ecartChevre = (q: { p: Vec3; yaw: number }, mods: Iterable<{ root: TransformNode; ent: ModuleEnt | null }>): number => {
  const mord = (b: number) => { const x = q.p[0] + Math.sin(q.yaw + b) * 1.55, z = q.p[2] + Math.cos(q.yaw + b) * 1.55; for (const m of mods) { const s = m.ent?.spec; if (!s) continue; const o = m.root.getAbsolutePosition(); if (Math.hypot(o.x - x, o.z - z) > 9 || Math.abs(o.y - q.p[1]) > 1.6) continue; const l = Vector3.TransformCoordinates(new Vector3(x, o.y, z), Matrix.Invert(m.root.getWorldMatrix())); if (Math.abs(l.x) < s.wid / 2 + 0.3 && Math.abs(l.z) < s.len / 2 + 0.35) return true; } return false; };
  for (const b of [0, -0.6, -0.95, -1.25]) if (!mord(b)) return b; return -1.25;
};

// ---------------------------------------------------------------- baie
/** Milieu du moteur dans le fourgon d'origine, et axe du vilebrequin. */
const Z0 = 1.42, Y0 = 0.5, DUREE = 3.4;
/** La scène fige les volumes des maillages neufs : ceux-ci bougent avec le véhicule, on les vise et on les trie d'après leur vraie place. */
const bornesVives = (m: Mesh) => { m.doNotSyncBoundingInfo = false; m.cullingStrategy = 1; };
const doux = (t: number) => t * t * (3 - 2 * t);
export class Baie {
  /** angle du capot, 0 fermé */ angle = 0; /** l'atelier demande à voir */ montre = false; private meshes: Mesh[] = []; private racine: TransformNode | null = null; private bloc: TransformNode | null = null; private ventilo: Mesh | null = null; private bequille: Mesh | null = null; private cle = ''; private descente = 1; private chevre: Chevre | null = null; private vuMoteur: string | null | undefined; private e: ModuleEnt | null = null; private t = 0;
  constructor(private c: Ctx, private vue: { root: TransformNode; meshes: Mesh[]; hinge(): TransformNode | null; repere(x: number, y: number, z: number): Vec3; sx(): number; /** emplacement du moteur dans un modèle du garage, qui a déjà sa propre baie */ moteur?(): Vec3 | null }) {}
  private get meca(): Meca { return mecaDe(this.e!); }
  /** Position du moteur dans le monde : d'où il part quand le palan le soulève. */
  depart(): Vec3 { const p = this.vue.moteur?.() ?? this.vue.repere(0, Y0, Z0), m = this.vue.root.computeWorldMatrix(true).m; return [0, 1, 2].map((i) => m[i]! * p[0] + m[4 + i]! * p[1] + m[8 + i]! * p[2] + m[12 + i]!) as Vec3; }
  set(e: ModuleEnt) {
    const avant = this.vuMoteur; this.e = e; const k = this.meca, id = k.moteur ? `${k.moteur.id ?? 'origine'}:${k.moteur.cle}` : null; this.vuMoteur = id; if (avant !== undefined && id && id !== avant && !avant) this.descente = 0; if (this.racine) this.monter(); this.decorer();
  }
  /** Liste des maillages du véhicule, remplacée à chaque reconstruction. */
  vers(l: Mesh[]) { this.vue.meshes = l; }
  /** Le véhicule vient d'être reconstruit : nos maillages ont été balayés avec le reste. */
  perdu() { for (const m of this.meshes) if (!m.isDisposed()) m.dispose(); this.meshes = []; this.chevre?.dispose(); this.chevre = null; this.racine?.dispose(); this.racine = this.bloc = null; this.ventilo = this.bequille = null; this.cle = ''; if (this.angle > 0.01 || this.entrouvert()) this.monter(); this.oter(); this.decorer(); this.poser(); }
  /** Posé avant la première construction, il n'appartient à aucune liste balayée : on le jette nous-mêmes. */
  private oter() { const m = this.ferme; this.ferme = null; if (!m) return; const i = this.vue.meshes.indexOf(m); if (i >= 0) this.vue.meshes.splice(i, 1); if (!m.isDisposed()) m.dispose(); this.c.dirty++; }
  /** Capot fermé, le moteur simplifié du châssis suffit : on l'aperçoit de dessous et par la calandre. */
  private ferme: Mesh | null = null;
  private decorer() {
    if (!this.e || this.vue.root.isDisposed()) return; const on = !this.racine && !!this.meca.moteur && !this.e.spec.modele; /* un modèle du garage a sa propre face avant */ if (this.ferme?.isDisposed()) this.ferme = null; if (on && !this.ferme) { const p = this.c.lib.has('moteur_ferme') ? this.c.lib.get('moteur_ferme') : null; if (!p) return; const o = this.vue.repere(0, 0, Z0), m = this.ferme = this.c.mats.mesh('moteur-ferme', p.groups, { cond: 0.6 }); m.parent = this.vue.root; m.position.set(p.pivot[0] + o[0], p.pivot[1], p.pivot[2] + o[2] - Z0); m.isPickable = false; bornesVives(m); this.vue.meshes.push(m); this.c.dirty++; }
    // jeté plutôt que masqué : le véhicule rallume parfois tous ses maillages d'un coup
    if (!on) this.oter();
  }
  private entrouvert() { return capotForce(this.meca, this.e?.spec.modele) ? 0.2 : 0; }
  private monter() {
    if (!this.e || this.vue.root.isDisposed()) return; const k = this.meca, id = this.e.id, cle = JSON.stringify([k.moteur?.cle, k.moteur?.id, this.e.parts.moteur?.cond, ...ORGANES.map((o) => k[o] && [k[o]!.id, k[o]!.cond]), k.radiateur?.cle]); if (cle === this.cle && this.meshes.length) return;
    const encore = () => { this.cle = ''; if (this.racine || this.angle > 0.01 || this.entrouvert()) { this.monter(); this.decorer(); } }, s = fichier('sous_capot', encore), a = fichier('accessoires', encore), m = k.moteur ? fichier('moteur_' + k.moteur.cle, encore) : new Map<string, Piece>(); if (!s || !a || !m) return; this.vider(); this.cle = cle;
    const R = this.racine = new TransformNode('baie', this.c.scene), o = this.vue.repere(0, 0, Z0); R.parent = this.vue.root; const en = this.vue.moteur?.(); if (en) R.position.set(en[0], en[1] - Y0, en[2]); else R.position.set(o[0], 0, o[2]); const sx = this.vue.sx(), B = this.bloc = new TransformNode('bloc', this.c.scene); B.parent = R;
    const add = (nom: string, g: Grp[] | undefined, q: Pick | null, p: Vec3, sur: TransformNode = R, cond = 1, look?: (m: string) => { c: string } | null) => { if (!g?.length) return null; const x = this.c.mats.mesh(nom, g, { cond, ...(look ? { look } : {}) }); x.parent = sur; x.position.set(...p); x.isPickable = false; bornesVives(x); const t = metaOf(x); if (q) t.pick = q; t.hab!.dust = 0.12; t.hab!.amb = 1.9; /* capot grand ouvert : le jour entre par le haut */ t.hab!.pivot = p; this.meshes.push(x); this.vue.meshes.push(x); this.c.shadows?.addShadowCaster(x, false); return x; };
    // zones à viser : une boîte par organe, bien plus simple que la mécanique elle-même
    const zone = (q: Pick, t: Vec3, p: Vec3, sur: TransformNode = R) => { const x = CreateBox('prise-capot', { width: t[0], height: t[1], depth: t[2] }, this.c.scene); x.parent = sur; x.position.set(...p); x.visibility = 0; bornesVives(x); metaOf(x).pick = q; this.meshes.push(x); this.vue.meshes.push(x); };
    const P = (quoi: Organe | 'moteur'): Pick => ({ t: 'organe', module: id, quoi }), teinte = this.e.spec.paint.base; const baie = en ? null : add('baie', s.get('baie')?.groups, null, [0, 0, 0], R, 0.55 + 0.45 * (this.e.parts.capot?.cond ?? 1), (m) => (m === 'habitacle' ? { c: teinte } : null)); if (baie) baie.scaling.x = sx;
    this.bequille = en ? null : add('bequille', s.get('bequille')?.groups, null, [-0.5 * sx, 1.045, 0.42]);
    if (k.moteur) {
      const c = k.moteur.cle, u = this.e.parts.moteur?.cond ?? 1, h = HAUT_MOTEUR[c]; add('moteur', m.get('moteur_' + c)?.groups, P('moteur'), [0, Y0, 0], B, u); const v = m.get('ventilateur_' + c); this.ventilo = v ? add('ventilateur', v.groups, P('moteur'), [v.pivot[0], Y0 + v.pivot[1], v.pivot[2]], B, u) : null;
      zone(P('moteur'), [0.36, h, 0.46], [0, Y0 + h / 2 - 0.04, 0], B); // étroit : la batterie se vise par-dessus
      for (const g of PORTES[c]) { const p = m.get(`${g}_${c}`); if (!p) continue; const b = bornes(p.groups), mi = [0, 1, 2].map((i) => (b[0]![i]! + b[1]![i]!) / 2) as Vec3, t = [0, 1, 2].map((i) => Math.max(0.05, b[1]![i]! - b[0]![i]!) + 0.012) as Vec3; if (k[g]) add(g, p.groups, P(g), [0, Y0, 0], B, k[g]!.cond); zone(P(g), g === 'courroie' ? [t[0], t[1], 0.06] : t, [mi[0], mi[1] + Y0, mi[2] + (g === 'courroie' ? 0.03 : 0)], B); }
    } else zone(P('moteur'), [0.7, 0.4, 0.6], [0, 0.6, 0]);
    if (k.batterie) add('batterie', a.get('batterie')?.groups, P('batterie'), [0.425 * sx, 0.777, -0.235], R, k.batterie.cond); zone(P('batterie'), [0.26, 0.34, 0.34], [0.425 * sx, 0.93, -0.235]);
    const zr = 0.445 + (k.moteur?.cle === 'camion60' ? 0.13 : 0); if (k.radiateur) add('radiateur', a.get('radiateur_' + k.radiateur.cle)?.groups, P('radiateur'), [0, 0.76, zr], R, k.radiateur.cond); zone(P('radiateur'), [0.6, 0.4, 0.12], [0, 0.75, zr + 0.02]); // sous le regard qui va vers la batterie
    this.poser(); this.c.dirty++;
  }
  private vider() { for (const m of this.meshes) { const i = this.vue.meshes.indexOf(m); if (i >= 0) this.vue.meshes.splice(i, 1); this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } this.meshes = []; this.chevre?.dispose(); this.chevre = null; /* attachée à la baie : elle partirait avec elle */ this.bloc?.dispose(); this.racine?.dispose(); this.racine = this.bloc = null; this.ventilo = this.bequille = null; this.cle = ''; }
  private poser() {
    const n = this.vue.hinge(); if (n) n.rotation.x = -Math.max(this.angle, this.entrouvert() * (1 - this.angle)); if (this.bequille) { const on = this.angle > 0.35, a = Math.min(1, (this.angle - 0.35) / 0.6); this.bequille.rotation.set(on ? -0.32 * a : 0, 0, on ? 0.04 : -Math.PI / 2 + 0.05); }
    if (this.bloc) { const u = doux(this.descente); this.bloc.position.set(0, (1 - u) * 0.95, (1 - doux(Math.min(1, this.descente * 1.8))) * 0.9); if (this.descente < 1) { this.chevre ??= new Chevre(this.c); const r = this.chevre.root; r.parent = this.racine; r.rotation.y = Math.PI; r.position.set(0, 0, this.bloc.position.z); const c = this.meca.moteur?.cle; if (c) this.chevre.tendre(1.51 - Y0 - HAUT_MOTEUR[c] - this.bloc.position.y + 0.04); } else if (this.chevre) { this.chevre.dispose(); this.chevre = null; } }
    this.c.dirty++;
  }
  tick(dt: number, d2: number, tourne: boolean) {
    if (!this.e) return; const but = this.meca.capot || this.montre ? 0.98 : 0, a = this.angle + Math.max(-dt * 1.5, Math.min(dt * 1.1, but - this.angle)), besoin = (a > 0.005 || but > 0 || this.entrouvert() > 0) && d2 < 900;
    if (besoin && !this.racine) { this.monter(); this.decorer(); } else if (!besoin && this.racine) { this.vider(); this.decorer(); }
    if (Math.abs(a - this.angle) > 1e-4 || a !== this.angle) { this.angle = Math.abs(a - but) < 1e-3 ? but : a; this.poser(); } if (this.descente < 1 && this.bloc) { this.descente = Math.min(1, this.descente + dt / DUREE); this.poser(); }
    if (this.ventilo && tourne) { this.t += dt * 26; this.ventilo.rotation.z = this.t % (Math.PI * 2); }
  }
  /** Quelqu'un travaille dessous : la boîte se voit, accrochée derrière le moteur. Montée le temps qu'on la regarde. */
  private pend: Mesh | null = null; private clePend = '';
  sous(on: boolean) {
    const b = on && this.e && !this.vue.root.isDisposed() ? this.meca.boite : null, cle = b ? `${b.cle}:${b.id ?? ''}:${Math.round(b.cond * 10)}` : ''; if (cle === this.clePend && (!cle || this.pend && !this.pend.isDisposed())) return; this.clePend = cle;
    if (this.pend) { const i = this.vue.meshes.indexOf(this.pend); if (i >= 0) this.vue.meshes.splice(i, 1); if (!this.pend.isDisposed()) this.pend.dispose(); this.pend = null; } this.c.dirty++; if (!b) return;
    const [, H, L] = itemDef(`mec_boite_${b.cle}` as ItemKey).size, en = this.vue.moteur?.() ?? this.vue.repere(0, Y0, Z0), m = this.pend = this.c.mats.mesh('boite-dessous', boite(b.cle), { cond: b.cond }); m.parent = this.vue.root; m.position.set(en[0], en[1] - H / 2 - 0.06, en[2] - 0.24 - L / 2); m.isPickable = false; bornesVives(m); this.vue.meshes.push(m);
  }
  dispose() { this.sous(false); this.vider(); this.oter(); this.chevre?.dispose(); }
}
const bornes = (l: Grp[]) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const g of l) for (let i = 0; i < g.pos.length; i++) { const k = i % 3; a[k] = Math.min(a[k]!, g.pos[i]!); b[k] = Math.max(b[k]!, g.pos[i]!); } return [a, b]; };
