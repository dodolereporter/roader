/** Objets identiques d'un même rangement, montrés en une seule case ; chacun garde sa place, son poids et son identité. */
import { rangeDe, type ItemEnt } from '@roader/content';

/** Un contenant reste seul : ce qu'il renferme le distingue. */
const cle = (i: ItemEnt) => (rangeDe(i.def) || i.part || i.meca || i.fret || i.butin || i.tag.signed.length ? i.id : [i.def, i.color, i.nom ?? '', i.acquis ?? '', i.tenue ? JSON.stringify(i.tenue) : '', i.owner, i.state.feet, i.tag.restored].join('|'));
/** Un exemplaire par pile, et combien ils sont ; celui qu'on a choisi représente la sienne. */
export function piles(l: ItemEnt[], choisi?: string): { i: ItemEnt; n: number }[] { const m = new Map<string, { i: ItemEnt; n: number }>(); for (const i of l) { const k = cle(i), p = m.get(k); if (!p) m.set(k, { i, n: 1 }); else { p.n++; if (i.id === choisi) p.i = i; } } return [...m.values()]; }
