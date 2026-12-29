/** Objets rangés dans un meuble : posés à leur place, visibles seulement quand le meuble est ouvert ou n'a pas de porte. */
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { calage, CATALOGUE, itemDef, itemSize, rangeDe, type CatalogueDef, type ItemEnt, type ItemKey } from '@roader/content';

/** Au-delà, l'intérieur d'un meuble ne se lit plus : on ne le dessine pas. */ const LOIN = 12;
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)] as const;
/** Une porte, un tiroir ou un couvercle cache le contenu ; une étagère ou une vitre, jamais. */
export const seFerme = (k: ItemKey) => { const d = (CATALOGUE as Record<string, CatalogueDef>)[k]; return d ? !d.vitre && (!!d.formeOuverte || !!d.mobiles?.length) : !!itemDef(k).open; };

/** Oriente l'objet selon `calage` et le pose au centre de sa place. Rend faux si le meuble n'a pas cette place. */
export function poserRange(root: TransformNode, e: ItemEnt, meuble: ItemEnt, sous: TransformNode): boolean {
  const l = e.loc, r = rangeDe(meuble.def); if (l.at !== 'meuble' || !r?.places[l.rang]) return false; const o = calage(e, r.dim) ?? [0, 1, 2], s = itemSize({ def: e.def, state: { ...e.state, open: false } });
  const p = r.places[l.rang]!; coucher(root, s, o, p, sous); return true;
}
/** Couche l'objet selon ses axes `o`, dessous centré en `p`. `retourne` : façade vers l'arrière du véhicule. */
export function coucher(root: TransformNode, s: readonly number[], o: readonly [number, number, number], p: readonly number[], sous: TransformNode, retourne = false) {
  // l'axe o[0] de l'objet va sur la largeur, o[1] sur la hauteur, o[2] sur la profondeur ; une permutation impaire retourne la profondeur pour rester une rotation
  const pair = (o[1] - o[0] + 3) % 3 === 1, v: Vector3[] = []; v[o[0]] = AXES[0]; v[o[1]] = AXES[1]; v[o[2]] = pair ? AXES[2] : AXES[2].scale(-1);
  if (retourne) for (const k of [0, 1, 2]) v[k] = new Vector3(-v[k]!.x, v[k]!.y, -v[k]!.z); const m = Matrix.Identity(); Matrix.FromXYZAxesToRef(v[0]!, v[1]!, v[2]!, m); const q = Quaternion.FromRotationMatrix(m), c = Vector3.TransformNormal(new Vector3(0, s[1] / 2, 0), m);
  root.parent = sous; root.scaling.setAll(1); root.rotationQuaternion = q; root.position.set(p[0]! - c.x, p[1]! + s[o[1]]! / 2 - c.y, p[2]! - c.z); root.metadata = { ...root.metadata, place: root.position.clone() };
}
/** À chaque image : le tiroir emporte l'objet, la porte fermée ou la distance le cache. `glisse` : déplacement de la partie coulissante. Rend vrai si la visibilité change. */
export function suivreRange(root: TransformNode, e: ItemEnt, meuble: ItemEnt | null, visible: boolean, dist: number, glisse: (noeud: string) => Vector3 | null): boolean {
  const l = e.loc, base = (root.metadata as { place?: Vector3 } | null)?.place, r = meuble && rangeDe(meuble.def), part = l.at === 'meuble' ? r?.parties?.[l.rang] : null, g = part ? glisse(part) : null; if (base && g) base.addToRef(g, root.position);
  // un tiroir garde son contenu à l'écran jusqu'à ce qu'il soit refermé
  const on = !!r && !r.cache && !!base && visible && dist < LOIN && (meuble.state.open || !seFerme(meuble.def) || (!!g && g.lengthSquared() > 1e-5)), avant = root.isEnabled(false); if (on !== avant) root.setEnabled(on); return on !== avant;
}
