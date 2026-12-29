/**
 * Cabine d'essayage : une petite pièce close, lambris et rideau de velours, éclairée par deux appliques et une lampe de face.
 * L'œil est à la place de la glace. Elle vit sur son propre calque : tant qu'on s'y trouve, le monde n'est pas dessiné.
 */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { AbstractMesh, Mesh, Vector3 } from '@babylonjs/core';
import type { ItemEnt, ItemKey, Vec3 } from '@roader/content';
import { itemDef } from '@roader/content';
import { ball, box, cyl, surf, type Grp } from './entities/geo.ts';
import { metaOf } from './entities/matieres.ts';
import { ItemView } from './entities/objets.ts';
import type { Ctx, Lampe } from './entities/vehicule.ts';

export const CABINE = 1 << 31;
/** Objet ou véhicule présenté devant le monde. Deux bits : l'œil le voit par le premier, commun à tout le monde ; soleil, phares et lampadaires l'ignorent par celui de la cabine, que rien du monde ne porte. N'exclure une lampe que par CABINE : le premier éteindrait tout le paysage. */
export const PRESENTE = 0x01000000 | CABINE;
const L = 1.62, FOND = -1.05, DEVANT = 6, H = 2.75, APPLIQUE = 1.33;
const DECOR: [ItemKey, Vec3, number][] = [['tapis_rond', [0, 0.004, 0.02], 0.4], ['tabouret', [1.08, 0, -0.55], 0.7], ['valises', [-1.1, 0, -0.62], 0.35]];

/** Prêt pour les lumières du moment : pendant qu'un nouveau programme se compile, Babylon dessine avec l'ancien, fait pour d'autres lampes. */
export const aJour = (m: AbstractMesh) => m.isReady(true) && !m.subMeshes?.some((s) => (s.materialDefines as { isDirty?: boolean } | null)?.isDirty);
export class Cabine {
  private root: TransformNode; private murs: Mesh[] = []; private objets: ItemView[] = []; private prete = false;
  constructor(private c: Ctx) {
    const r = this.root = new TransformNode('cabine', c.scene), z = (FOND + DEVANT) / 2, p = DEVANT - FOND, g: Grp[] = [
      box('parquet', [L * 2, 0.04, p], [0, -0.02, z]), box('plafond', [L * 2, 0.04, p], [0, H + 0.02, z]),
      box('creme', [L * 2, H, 0.04], [0, H / 2, FOND - 0.02]), box('creme', [L * 2, H, 0.04], [0, H / 2, DEVANT]), box('creme', [0.04, H, p], [-L, H / 2, z]), box('creme', [0.04, H, p], [L, H / 2, z]),
      // soubassement de lattes, main courante et plinthe
      ...[-1, 1].flatMap((s) => [box('bois', [0.03, 0.07, p], [s * (L - 0.035), 1.02, z], 0.012), box('bois', [0.02, 0.12, p], [s * (L - 0.03), 0.06, z]), ...Array.from({ length: 22 }, (_, i) => box('vert', [0.018, 0.9, 0.17], [s * (L - 0.026), 0.55, FOND + 0.1 + i * 0.18], 0.006))]),
      ...Array.from({ length: 18 }, (_, i) => box('vert', [0.17, 0.9, 0.018], [-L + 0.1 + i * 0.18, 0.55, FOND + 0.012], 0.006)), box('bois', [L * 2, 0.07, 0.03], [0, 1.02, FOND + 0.02], 0.012), box('bois', [L * 2, 0.12, 0.02], [0, 0.06, FOND + 0.03]),
      // rideau du fond, pendu à sa tringle
      surf('velours', 120, 10, (u, v) => { const x = (u - 0.5) * 2.05, k = Math.sin(u * Math.PI * 30), f = 0.045 * (0.75 + 0.25 * v); return [x, 2.22 - v * 2.16, FOND + 0.12 + k * f + Math.sin(u * 23) * 0.012]; }, true),
      cyl('laiton', 0.014, 2.3, [0, 2.26, FOND + 0.12], 'x', 14), ball('laiton', 0.03, [-1.16, 2.26, FOND + 0.12]), ball('laiton', 0.03, [1.16, 2.26, FOND + 0.12]), ...Array.from({ length: 16 }, (_, i) => cyl('laiton', 0.023, 0.006, [-1 + i * 0.133, 2.25, FOND + 0.12], 'x', 14)),
      // appliques
      ...[-1, 1].flatMap((s) => [cyl('laiton', 0.045, 0.02, [s * APPLIQUE, 1.86, FOND + 0.03], 'z', 20), cyl('laiton', 0.01, 0.1, [s * APPLIQUE, 1.86, FOND + 0.08], 'z', 10), ball('plafonnier', 0.075, [s * APPLIQUE, 1.93, FOND + 0.14], 20)]),
    ];
    const m = c.mats.mesh('cabine', g, { look: (k) => (k === 'velours' ? { c: '#2b5852', r: 0.95 } : k === 'creme' ? { c: '#d8c8a0', r: 0.9 } : k === 'vert' ? { c: '#2b5a50', r: 0.6 } : k === 'plafonnier' ? { e: 2.2 } : null) }); m.parent = r; this.murs = [m];
  }
  /** Un meuble par image : la cabine s'ouvre sans à-coup. */
  private meubler() {
    const r = this.root, c = this.c, [def, q, yaw] = DECOR[this.objets.length]!; { const v = new ItemView(c, 'cabine-' + def); v.set({ id: 'cabine-' + def, type: 'item', def, owner: '', color: itemDef(def).color, state: {}, loc: { at: 'monde', p: q, yaw }, tag: { origin: '', by: '' }, rev: 0 } as unknown as ItemEnt, r); this.objets.push(v); }
  }
  /** Les pieds du personnage sont l'origine ; la pièce regarde l'œil. */
  placer(pied: Vector3, cap: number, tour = 0, assis = false) {
    if (this.prete) { if (this.objets.length < DECOR.length) this.meubler(); } else this.prete = true;
    this.root.setEnabled(true); this.root.position.copyFrom(pied); this.root.rotation.y = cap; const siege = this.objets[1]; if (siege) { const t = siege.root, d = DECOR[1]![1]; if (assis) t.position.set(-Math.sin(tour) * 0.04, 0, -Math.cos(tour) * 0.04); else t.position.set(...d); }
    for (const m of [...this.murs, ...this.objets.flatMap((o) => o.meshes)]) { if (m.layerMask !== CABINE) { m.layerMask = CABINE; m.receiveShadows = false; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; this.c.shadows?.removeShadowCaster(m, false); const h = metaOf(m).hab; if (h) h.amb = 1; } if (m.renderingGroupId !== 1) m.renderingGroupId = 1; }
  }
  lampes(pied: Vector3, cap: number, taille: number): Lampe[] {
    const s = Math.sin(cap), c = Math.cos(cap), au = (x: number, y: number, z: number): Vec3 => [pied.x + x * c + z * s, pied.y + y, pied.z - x * s + z * c];
    return [{ p: au(-0.6, taille + 0.3, 1.45), color: [1, 0.94, 0.86], power: 6.6, range: 9 }, { p: au(0.75, taille * 0.72, 1.5), color: [0.88, 0.94, 1], power: 2.4, range: 8 }, { p: au(0, 1.95, FOND + 0.75) /* à hauteur des appliques : ce sont elles qui éclairent le fond */, color: [1, 0.82, 0.6], power: 2.4, range: 7 }];
  }
  cacher() { this.root.setEnabled(false); }
  /** Avant l'ouverture : un meuble de plus ; faux quand tout y est. */
  garnir() { if (this.objets.length >= DECOR.length) return false; this.meubler(); return true; }
  get maillages(): Mesh[] { return [...this.murs, ...this.objets.flatMap((o) => o.meshes)]; }
  dispose() { for (const o of this.objets) o.dispose(); for (const m of this.murs) m.dispose(); this.root.dispose(); }
}
