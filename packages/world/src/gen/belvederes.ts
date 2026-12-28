/** Belvédères : quatre façons de regarder loin. Repère : z vers la vue, le garde-corps est à `r` - 7 m du centre. Rien de haut entre l'œil et l'horizon. */
import type { Mat } from '../statics.ts';
import type { OutilsAire, Palette } from './aires.ts';
import type { Cadre } from './decor.ts';
import { PI, sinCos } from './maths.ts';

export const BELVEDERES = ['balcon', 'ponton', 'rocher', 'rotonde'] as const;
type Outils = Pick<OutilsAire, 'bx' | 'pan' | 'toit' | 'emp' | 'sol'>;
export function batirBelvedere(k: Cadre, r: number, tirage: number, p: Palette, vue: string, O: Outils): void {
  const genre = BELVEDERES[Math.floor(tirage * BELVEDERES.length)]!, bord = r - 7, tour = (a: number, x = 0, z = 0): Cadre => { const [sn, cs] = sinCos(a), X = k.x + x * k.fz + z * k.fx, Z = k.z - x * k.fx + z * k.fz; return { x: X, y: k.y, z: Z, fx: k.fx * cs + k.fz * sn, fz: k.fz * cs - k.fx * sn, yaw: k.yaw + a }; };
  const mur: Mat = p.mur === 'bois' || p.mur === 'tole' || p.mur === 'metal' || p.mur === 'rouge' || p.mur === 'vert' ? 'pierre' : p.mur;
  const octo = (x: number, z: number, y: number, dia: number, h: number, m: Mat, ghost = false) => { for (let e = 0; e < 4; e++) O.bx(tour(e * PI / 4, x, z), 0, y, 0, dia * 0.4142, h, dia, m, ghost); };
  /** Longue-vue à pièces sur son pied. */
  const longueVue = (x: number, z: number, y = 0) => { octo(x, z, y, 0.42, 0.1, 'metal'); octo(x, z, y + 0.1, 0.13, 1.15, 'metal'); const t = tour(0, x, z); O.bx(t, 0, y + 1.25, 0, 0.2, 0.26, 0.34, 'metal'); O.bx(t, 0, y + 1.33, 0.05, 0.15, 0.15, 0.78, p.mur === 'rouge' ? 'rouge' : 'vert'); O.bx(t, 0, y + 1.34, 0.42, 0.18, 0.17, 0.1, 'metal'); O.bx(t, 0, y + 1.37, -0.4, 0.09, 0.09, 0.14, 'metal'); };
  /** Table d'orientation : plateau sur socle, légende gravée face au promeneur. */
  const table = (x: number, z: number, y = 0) => { octo(x, z, y, 0.8, 0.85, mur); octo(x, z, y + 0.85, 1.5, 0.1, 'pierre'); octo(x, z, y + 0.95, 1.3, 0.03, 'metal', true); O.pan(tour(0, x, z), 0, y + 0.55, -0.45, 1.1, 0.3, vue.toUpperCase(), undefined, false, '#5b5247', '#f2ead8'); };
  const banc = (x: number, z: number, y = 0) => { const t = tour(0, x, z); for (const e of [-0.75, 0.75]) O.bx(t, e, y, 0, 0.16, 0.42, 0.42, 'beton'); for (const e of [-0.15, 0.02, 0.19]) O.bx(t, 0, y + 0.42, e, 1.9, 0.05, 0.14, 'bois'); };
  /** Garde-corps ajouré : on voit au travers. */
  const garde = (t: Cadre, x: number, y: number, z: number, long: number, m: Mat) => { const n = Math.max(1, Math.round(long / 1.7)); for (let e = 0; e <= n; e++) O.bx(t, x - long / 2 + long * e / n, y, z, 0.1, 1.08, 0.1, m); O.bx(t, x, y + 1.05, z, long + 0.1, 0.09, 0.13, m); for (const h of [0.35, 0.7]) O.bx(t, x, y + h, z, long, 0.04, 0.05, 'metal'); };
  if (genre === 'balcon') { // terrasse dallée en arc, parapet de pierre bas et lisse d'appui
    O.bx(k, 0, 0, bord - 3.4, 15, 0.12, 6.4, 'pave'); for (const [a, x, z] of [[0, 0, bord], [0.5, -7.2, bord - 1.6], [-0.5, 7.2, bord - 1.6]] as const) { const t = tour(a, x, z), l = a ? 5 : 11; O.bx(t, 0, 0, 0, l, 0.62, 0.42, mur); O.bx(t, 0, 0.62, 0, l + 0.1, 0.09, 0.56, 'pierre'); O.bx(t, 0, 0.98, 0, l, 0.06, 0.06, 'metal'); for (const e of [-l / 2 + 0.4, 0, l / 2 - 0.4]) O.bx(t, e, 0.71, 0, 0.05, 0.3, 0.05, 'metal'); }
    table(0, bord - 1.7, 0.12); longueVue(4.2, bord - 0.9, 0.12); longueVue(-4.2, bord - 0.9, 0.12); banc(-5, bord - 5, 0.12); banc(5, bord - 5, 0.12);
  } else if (genre === 'ponton') { // platelage de bois qui avance au-dessus de la pente
    for (let e = 0; e < 14; e++) O.bx(k, 0, 0.32, bord - 5.6 + e * 0.62, 6.4, 0.08, 0.58, 'bois'); for (const x of [-2.9, 0, 2.9]) { O.bx(k, x, 0.12, bord - 1.6, 0.2, 0.2, 8.6, 'bois'); for (const z of [bord - 5, bord - 1.5, bord + 2]) { const g = tour(0, x, z), bas = O.sol(g.x, g.z) - k.y; O.bx(k, x, bas - 0.4, z, 0.26, 0.6 - bas, 0.26, 'bois'); } } O.bx(k, 0, 0, bord - 6.2, 2.4, 0.18, 0.5, 'bois');
    garde(k, 0, 0.4, bord + 2.7, 6.3, 'bois'); for (const e of [-1, 1]) garde(tour(PI / 2, e * 3.15, bord - 1.2), 0, 0.4, 0, 7.8, 'bois'); longueVue(-1.7, bord + 1.8, 0.4); table(1.5, bord + 1, 0.4); banc(0, bord - 3.6, 0.4);
  } else if (genre === 'rocher') { // affleurement, chaîne entre des bornes, croix à l'écart
    for (const [x, z, w, h, a] of [[-7, bord - 0.6, 3.2, 1.2, 0.3], [-9.6, bord - 2.6, 2.1, 0.8, 1], [7.6, bord - 0.8, 2.8, 1, -0.5], [9.8, bord - 3, 1.7, 0.7, 0.2]] as const) { const t = tour(a, x, z); O.bx(t, 0, 0, 0, w, h * 0.6, w * 0.7, 'pierre'); O.bx(t, 0.15, 0, 0.1, w * 0.7, h, w * 0.45, 'pierre'); } for (let e = 0; e < 5; e++) octo(-4.8 + e * 2.4, bord, 0, 0.34, 0.85, 'pierre'); for (let e = 0; e < 4; e++) O.bx(k, -3.6 + e * 2.4, 0.62, bord, 2.1, 0.05, 0.05, 'metal');
    table(-1.2, bord - 1.8); longueVue(2.6, bord - 1.1); banc(5.4, bord - 4); const c = tour(0, -12, bord - 5); O.bx(c, 0, 0, 0, 1.2, 0.6, 1.2, 'pierre'); O.bx(c, 0, 0.6, 0, 0.22, 3.2, 0.22, 'bois'); O.bx(c, 0, 2.7, 0, 1.5, 0.2, 0.2, 'bois');
  } else { // rotonde ouverte, posée de côté pour laisser la vue
    octo(0, bord - 2.6, 0, 6.4, 0.24, 'pierre'); for (let e = 0; e < 5; e++) { const a = (e - 2) * PI / 4; garde(tour(a, sinCos(a)[0] * 3, bord - 2.6 + sinCos(a)[1] * 3), 0, 0.24, 0, 2.3, 'metal'); } table(0, bord - 1.8, 0.24); longueVue(1.7, bord - 1.2, 0.24);
    const x = -10.5, z = bord - 5; octo(x, z, 0, 4.8, 0.2, 'pierre'); for (let e = 0; e < 8; e++) { const [sn, cs] = sinCos(e * PI / 4 + PI / 8); O.bx(k, x + sn * 1.95, 0.2, z + cs * 1.95, 0.13, 2.4, 0.13, p.pied === 'beton' ? 'metal' : p.pied); } octo(x, z, 2.6, 5, 0.12, 'bois'); octo(x, z, 2.72, 4.2, 0.22, 'tole'); octo(x, z, 2.94, 3, 0.24, 'tole'); octo(x, z, 3.18, 1.6, 0.26, 'tole'); O.emp(k, x, z, 4.8, 4.8, 2.8, 'abri'); banc(x, z, 0.2); banc(6, bord - 5);
  }
  const s = tour(0, 8.6, -4); for (const e of [-1, 1]) O.bx(s, e, 0, 0, 0.12, 2.3, 0.12, 'bois'); for (const e of [false, true]) O.pan(s, 0, 1.9, e ? 0.08 : -0.08, 2.5, 0.7, 'Point de vue', 'Table d’orientation', e, p.fond, p.encre);
}
