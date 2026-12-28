/** Façades réelles d'un plan, en coordonnées du monde : ce que l'habillage doit connaître pour accrocher sans masquer une porte ni une fenêtre. */
import type { Ouverture, Plan } from './types.ts';
import { sinCos } from './outils.ts';

export interface MurReel {
  /** milieu du mur au nu extérieur, normale unitaire vers l'extérieur */ x: number; z: number; fx: number; fz: number; /** longueur, plancher du rez-de-chaussée, hauteur jusqu'à l'égout */ l: number; y: number; h: number; mitoyen: boolean; corps: number; face: number;
  /** u va de gauche à droite vu de dehors, depuis le milieu ; v depuis le plancher : bas de l'ouverture */ percements: readonly Ouverture[]; /** percements de la première version du monde, voir `Facade.origine` */ origine?: readonly Ouverture[];
}
export function mursDe(p: Pick<Plan, 'corps'>): MurReel[] {
  const o: MurReel[] = []; p.corps.forEach((c, n) => { const [s, k] = sinCos(c.yaw), h = c.niveaux.reduce((a, b) => a + b, 0); c.facades.forEach((f, i) => {
    const nx = [0, 1, 0, -1][i]!, nz = [-1, 0, 1, 0][i]!, fx = nx * k + nz * s, fz = -nx * s + nz * k, e = i % 2 ? c.w / 2 : c.d / 2; o.push({ x: c.x + fx * e, z: c.z + fz * e, fx, fz, l: i % 2 ? c.d : c.w, y: c.y, h, mitoyen: !!f.mitoyen, corps: n, face: i, percements: f.ouvertures, ...(f.origine ? { origine: f.origine } : {}) }); }); }); return o;
}
/** Place libre sur un mur pour un objet de largeur `w` entre les hauteurs v0 et v1 : aucun percement (avec ses volets) à moins de `marge`. */
export const murLibre = (m: MurReel, u: number, w: number, v0: number, v1: number, marge = 0.12) => Math.abs(u) + w / 2 <= m.l / 2 - 0.1 && !m.percements.some((p) => { const l = p.volets ? p.w : p.w / 2; return Math.abs(p.u - u) < l + w / 2 + marge && v0 < p.v + p.h + marge && v1 > p.v - marge; });
