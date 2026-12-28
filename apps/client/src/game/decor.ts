/** Prendre un objet du décor : on le nomme seulement quand on le regarde de près et que rien d'autre ne se propose. Le serveur vérifie et décide. */
import { estScelle, itemDef, prenable } from '@roader/content';
import type { Act } from '@roader/protocol';
import type { WorldView } from '../render/api.ts';
import { avecArticle, type Choice } from './interact.ts';

export function decorVise(w: WorldView, c: Choice, oeil: readonly number[], cap: readonly number[], max: number, agir: (a: Act) => void): Choice {
  const v = w.decor?.viser(oeil, cap, max), def = v && prenable(v.cle); if (!v || !def) return c; const nom = avecArticle(itemDef(def).label);
  return { ...c, primary: { label: `${estScelle(v.cle) ? 'Démonter' : 'Prendre'} ${nom}`, run: () => agir({ k: 'ramasser', lieu: v.lieu, cle: v.cle, x: v.x, y: v.y, z: v.z }) } };
}
