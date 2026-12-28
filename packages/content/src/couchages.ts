/** Où l'on s'allonge : places d'un meuble, dans son repère. `p` est le dessus du matelas sous les hanches, `yaw` la direction des pieds. */
import { type ItemEnt, type ItemKey, type Vec3 } from './index.ts';

export interface Couchage { p: Vec3; yaw: number; /** toile suspendue : le dos et les jambes remontent avec elle */ creux?: true }
const TX = Math.PI / 2, x = (y: number, z = 0): Couchage => ({ p: [0, y, z], yaw: TX }), z = (y: number): Couchage => ({ p: [0, y, 0], yaw: Math.PI });
/** `ouvert` : le meuble ne sert de lit que déplié. */
const LITS: Partial<Record<string, { ouvert?: true; places: Couchage[] }>> = {
  lit: { ouvert: true, places: [x(0.37)] }, banquette: { ouvert: true, places: [x(0.4)] }, lit_mural: { ouvert: true, places: [x(0.38, 0.41)] },
  matelas_mousse: { ouvert: true, places: [z(0.07)] }, duvet: { ouvert: true, places: [z(0.13)] },
  hamac: { places: [{ ...x(0.19), creux: true }] },
  matelas_gonflable: { places: [z(0.11)] },
  lit_double: { places: [x(0.52, -0.28), x(0.52, 0.3)] }, lits_superposes: { places: [x(0.44), x(1.33)] },
};
/** Places d'un meuble tel qu'il est ; vide s'il est replié ou si ce n'est pas un lit. */
export const couchagesDe = (i: Pick<ItemEnt, 'def' | 'state'>): Couchage[] => { const l = LITS[i.def]; return l && (!l.ouvert || i.state.open) ? l.places : []; };
/** Ce qui se boit : l'objet tenu va aux lèvres. */
export const seBoit = (d: ItemKey) => d === 'tasse' || d === 'gourde' || d === 'thermos';
/** Lit de chambre des motels : même convention, tête au mur. */
export const LIT_CHAMBRE: Couchage = { p: [0, 0.62, 0.02], yaw: 0 };
