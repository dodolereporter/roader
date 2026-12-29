/** Objets : modèle, teinte, état ouvert, lumière réelle, vignettes propres à ROADER. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import type { Mesh } from '@babylonjs/core';
import { CATALOGUE, DECOR, itemDef, itemSize, pieceMeca, type ItemEnt, type Vec3 } from '@roader/content';
import { boite, flancs, type Prises } from './prises.ts';
import { duCatalogue, Exemplaire, groupesCatalogue } from './catalogue.ts';
import { bounds, box, xf, type Grp } from './geo.ts';
import type { AtlasKey } from './atlas.ts';
import { pieceObjet } from './moteur.ts';
import { poserRange, suivreRange } from './ranges.ts';
import { LOOKS, metaOf, T, type Look } from './matieres.ts';
import type { Ctx, Lampe } from './vehicule.ts';
import { contenuLot, lotConnu, teinteLot } from './lots.ts';
import { estFeuille, FeuilleVue, PRISES_FEUILLE } from './croquis.ts';
import { atelierDecor } from '../habillage/pris.ts';

/** Matière que la teinte de l'objet recolore. */
const TINT: Partial<Record<ItemEnt['def'], string[]>> = { lampe: ['vert'], banquette: ['velours'], lit: ['tissu'], placard: ['vert'], chaise: ['velours'], tasse: ['email'], coussin: ['tissu'], plaid: ['maille'], piece: ['peinture'], quille: ['email'], radio: [], bouilloire: ['email'], tablette: [], table: [] };
export function groupes(c: Ctx, e: ItemEnt): Grp[] {
  if (estFeuille(e)) return [box('bois_clair', [0.3, 0.006, 0.2], [0, 0.003, 0], 0.001)];
  if (pieceMeca(e.def)) return pieceObjet(c, e.def, e.meca, () => {}, false)?.flatMap((q) => q.groups.map((g) => ({ ...g, pos: g.pos.map((v, i) => (i % 3 === 1 ? v + q.y : v)) }))) ?? [box('acier', itemDef(e.def).size, [0, itemDef(e.def).size[1] / 2, 0], 0.02)];
  if (duCatalogue(e.def)) { const s = itemSize(e); return groupesCatalogue(e) ?? [box('bois_clair', s, [0, s[1] / 2, 0], 0.01)]; }
  const d = itemDef(e.def), open = e.state.open && !!d.open, p = (open ? c.lib.get(e.def + '_ouvert') : null) ?? c.lib.get(e.def) ?? null; let g = p ? p.groups : [box('bois_clair', d.size, [0, d.size[1] / 2, 0], 0.02)];
  // meuble à pieds : démontés, il descend d'autant
  if (d.feet && !open) { if (e.state.feet) g = [...g, ...(c.lib.get(e.def + '_pieds')?.groups ?? [])]; else { const b = bounds(g); g = g.map((q) => xf(q, { p: [0, -b.min[1], 0] })); } }
  return g;
}
export function lookItem(e: ItemEnt): (m: string) => Partial<Look> | null {
  const d = itemDef(e.def), t = TINT[e.def], own = e.part?.color ?? e.color; return (m) => {
    if (t?.includes(m) && own && own.toLowerCase() !== d.color.toLowerCase()) return { c: own, ...(m === 'peinture' ? { t: T.patine } : {}) }; if (m === 'peinture') return { c: own || d.color, t: T.patine };
    if (m === 'lampe' || (e.def === 'phare' && m === 'optique')) return { e: 1 }; if (m === 'feu_rouge' || m === 'feu_orange' || m === 'optique') return { e: 0 }; return LOOKS[m] ? null : { c: d.color };
  };
}
export const batir = (c: Ctx, e: ItemEnt, name: string): Mesh => { const g = groupes(c, e), atlas: Record<string, AtlasKey> = {}; return c.mats.mesh(name, g.filter((q) => q.mat !== 'verre'), { look: lookItem(e), cond: e.part ? e.part.cond : 1, atlas }); };

/** Objet venu du décor, sans modèle au catalogue : il garde celui de l'habillage. */
const duDecor = (k: string) => k in DECOR && !(k in CATALOGUE);
export class ItemView {
  readonly root: TransformNode; ent!: ItemEnt; meshes: Mesh[] = []; private key = ''; private on = 0; private cat: Exemplaire | null = null;
  /** Faux tant que le modèle se charge : une photo prise avant serait vide. */ get pret() { return pieceMeca(this.ent.def) || duDecor(this.ent.def) ? this.meshes.length > 0 : !this.cat || this.cat.pret; }
  /** Meuble où l'objet est rangé ; à renseigner avant `set`, et null dès qu'il en sort ou que le meuble part. */ hote: ItemView | null = null;
  /** Posé dans un coffre ouvert. */ auCoffre = false;
  /** Objet pendu au rétroviseur : angles et vitesses de son balancement. */ readonly balance: [number, number, number, number] = [0, 0, 0, 0];
  private saisie: { cle: string; p: Prises } | null = null;
  /** Où les mains tiennent l'objet : points du manifeste, sinon flancs du modèle, sinon ceux de sa boîte tant qu'il se charge. */
  get prises(): Prises {
    const e = this.ent, d = itemDef(e.def) as { prises?: Prises }, s = itemSize(e); if (estFeuille(e)) return PRISES_FEUILLE; if (d.prises) return d.prises; const pret = !duCatalogue(e.def) || !!groupesCatalogue(e), cle = JSON.stringify([e.def, e.state.open, e.state.feet, pret, this.meshes.length]);
    if (this.saisie?.cle !== cle) this.saisie = { cle, p: pret ? flancs(groupes(this.c, e), s) : boite(s) }; return this.saisie.p;
  }
  constructor(private c: Ctx, id: string) { this.root = new TransformNode('objet-' + id, c.scene); }
  /** Enseigne ou lampe de mur : on l'allume aussi en visant le creux de sa forme. Zone jamais dessinée, en retrait derrière la pièce. */
  private zone: Mesh | null = null; private viserCreux() {
    const e = this.ent, nom = 'zone-' + e.def, d = itemDef(e.def); if (this.zone && this.zone.name !== nom) { this.zone.dispose(); this.zone = null; } if (!d.wall || !d.light || d.size[0] > 1) return;
    if (!this.zone) { const [w, h, p] = d.size, m = this.zone = CreateBox(nom, { width: w, height: h, depth: p * 0.4 }, this.c.scene); m.parent = this.root; m.position.set(0, h / 2, p * 0.22); m.visibility = 0; } metaOf(this.zone).pick = { t: 'item', id: e.id };
  }
  set(e: ItemEnt, parent: TransformNode | null) {
    this.ent = e; this.viserCreux(); const key = JSON.stringify([e.def, e.state.open, e.state.feet, e.color, e.part]);
    if (estFeuille(e)) this.papier(); else if (duDecor(e.def)) this.decor(); else if (duCatalogue(e.def)) this.monter(); else if (pieceMeca(e.def)) this.mecanique(); else if (key !== this.key) { this.key = key; this.clear(); const g = groupes(this.c, e); this.reg(batir(this.c, e, 'objet-' + e.id)); const v = g.filter((q) => q.mat === 'verre'); if (v.length) { const m = this.c.mats.mesh('objet-verre', v, { mat: this.c.mats.glassIn }); this.reg(m, false); } }
    this.garnirLot(); const l = e.loc; if (l.at !== 'meuble' && (this.hote || this.auCoffre)) { this.hote = null; this.auCoffre = false; this.root.rotationQuaternion = null; this.root.scaling.setAll(1); } this.root.parent = parent; if (l.at === 'module' || l.at === 'monde') { this.root.position.set(...l.p); this.root.rotationQuaternion = null; this.root.rotation.set(0, l.yaw, 0); this.root.scaling.setAll(1); } this.root.setEnabled(l.at === 'module' || l.at === 'monde' || l.at === 'main'); if (this.hote) poserRange(this.root, e, this.hote.ent, this.hote.root); this.c.dirty++;
  }
  /** Contenu d'une caisse de quête : visible par le dessus, dessiné de près seulement. */
  private lot: Mesh | null = null; private garnirLot() {
    const nom = this.ent.def === 'caisse_bois' ? this.ent.fret?.nom : undefined; if (this.lot && !this.lot.isDisposed()) { if (!this.meshes.includes(this.lot)) this.meshes.push(this.lot); return; } if (!lotConnu(nom)) return; this.lot = this.c.mats.mesh('lot-' + this.ent.id, contenuLot(nom), { look: teinteLot }); this.reg(this.lot, false); this.lot.receiveShadows = true;
  }
  /** Feuille d'une route effacée : son dessin arrive quand on la regarde de près. */ private feuille: FeuilleVue | null = null;
  private papier() { if (this.feuille && !this.feuille.mesh.isDisposed()) return; this.feuille = new FeuilleVue(this.c.scene, 'croquis-' + this.ent.id); const m = this.feuille.mesh; m.parent = this.root; metaOf(m).pick = { t: 'item', id: this.ent.id }; this.meshes.push(m); this.c.shadows?.addShadowCaster(m, false); this.c.dirty++; }
  private decor() {
    const e = this.ent, faire = atelierDecor.faire, dedans = e.loc.at === 'module', k = JSON.stringify([e.def, e.color, dedans, !!faire]); if (k === this.key || !faire) return; this.key = k; const neutre = e.color === itemDef(e.def).color;
    void faire(e.def, neutre ? null : e.color, dedans).then((m) => { if (!m) return; if (this.root.isDisposed() || this.key !== k) { m.dispose(); return; } this.clear(); m.parent = this.root; metaOf(m).pick = { t: 'item', id: this.ent.id }; this.meshes.push(m); this.c.shadows?.addShadowCaster(m, false); this.c.dirty++; });
  }
  /** Pièce de moteur : ses modèles arrivent du garage, à la demande. */
  private mecanique() {
    const pend = this.ent.loc.at === 'main', k = JSON.stringify([this.ent.def, this.ent.meca, pend]); if (k === this.key) return; const l = pieceObjet(this.c, this.ent.def, this.ent.meca, () => { if (!this.root.isDisposed()) this.mecanique(); }); if (!l) return; this.key = k; this.clear();
    for (const q of l) if (q.groups.length && !(q.sol && pend)) { const m = this.c.mats.mesh('objet-' + this.ent.id, q.groups, { cond: q.cond }); this.reg(m); m.position.y = q.y; } this.c.dirty++;
  }
  private monter() {
    /* le présentoir change d'objet sans changer de vue : l'ancien modèle s'en va, sinon les deux se superposent */ if (!this.cat) { this.clear(); this.key = ''; } this.cat ??= new Exemplaire(this.c.mats, this.root, () => this.monter()); if (!this.cat.set(this.ent)) return; for (const m of this.meshes) this.c.shadows?.removeShadowCaster(m, false); this.meshes = []; for (const m of this.cat.meshes) this.reg(m, m.material !== this.c.mats.glassIn, m.parent as TransformNode); this.garnirLot(); this.c.dirty++;
  }
  private reg(m: Mesh, shadow = true, sous: TransformNode = this.root) { m.parent = sous; const k = metaOf(m); k.pick = { t: 'item', id: this.ent.id }; k.hab!.lamp = this.on; k.hab!.dust = 0; this.meshes.push(m); if (shadow) this.c.shadows?.addShadowCaster(m, false); m.cullingStrategy = 1; }
  private clear() { for (const m of this.meshes) { this.c.shadows?.removeShadowCaster(m, false); m.dispose(); } this.meshes = []; if (this.lot && !this.lot.isDisposed()) this.lot.dispose(); this.lot = null; this.cat?.dispose(); this.cat = null; }
  /** Loin de l'œil, un petit objet ne se voit plus : on ne le dessine pas. */
  private vu = true; private loin(dist: number) { const s = itemDef(this.ent.def).size, max = Math.min(18 + Math.max(...s) * 45, /* petite machine : une trouvaille ne coûte que de près */ this.ent.butin && this.c.quality === 'bas' ? 30 : 1e9), on = dist < (this.vu ? max * 1.06 : max); if (on !== this.vu) { this.vu = on; if (this.ent.loc.at === 'monde') { this.root.setEnabled(on); this.c.dirty++; } } }
  tick(dt: number, amb: number, day: number) { const oeil = this.c.scene.activeCamera?.globalPosition, w = (this.hote ?? this).root.absolutePosition, dist = oeil ? Math.hypot(oeil.x - w.x, oeil.y - w.y, oeil.z - w.z) : 0; this.loin(dist); this.feuille?.tick(this.ent, dist, day, () => { this.c.dirty++; }); const h = this.hote; if (h && suivreRange(this.root, this.ent, h.ent, h.root.isEnabled(), dist, (n) => h.cat?.glisse(n) ?? null)) this.c.dirty++; this.cat?.tick(dt, this.ent, dist); if (this.lot && this.lot.isEnabled(false) !== dist < 22) { this.lot.setEnabled(dist < 22); this.c.dirty++; } if (!this.vu && this.ent.loc.at === 'monde') return; const t = this.ent.state.on || (this.ent.def === 'placard' && this.ent.state.open) ? 1 : 0; this.on += (t - this.on) * (1 - Math.exp(-dt * 14)); for (const m of this.meshes) { const h = metaOf(m).hab; /* un objet du décor porte sa propre lumière */ if (!h) continue; h.amb = amb; h.lamp = this.on * (3.5 - day * 1.2) + 0.02; } }
  /** Lumière réelle : la flamme de la lampe, ou le faisceau large du phare. */
  lampe(): Lampe | null { const d = itemDef(this.ent.def), l = d.light; if (!l || !this.ent.state.on || !this.root.isEnabled()) return null; this.root.computeWorldMatrix(true); const m = this.root.getWorldMatrix().m, h = itemSize(this.ent)[1] * (this.ent.def === 'lampe' ? 0.55 : 0.6), p: Vec3 = [m[4]! * h + m[12]!, m[5]! * h + m[13]!, m[6]! * h + m[14]!], c = parseInt(l.color.slice(1), 16), f = (v: number) => ((v & 255) / 255) ** 2.2; return { p, color: [f(c >> 16), f(c >> 8), f(c)], power: l.power * 1.7, range: 5.5 }; }
  dispose() { this.clear(); this.zone?.dispose(); this.root.dispose(); }
}
