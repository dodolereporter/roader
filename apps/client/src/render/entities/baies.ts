/** Vitres d'un véhicule vues de l'intérieur : par où le dehors se voit, et vers où régler le rétroviseur central. */
import { Matrix } from '@babylonjs/core/Maths/math.vector.js';
import type { Mesh } from '@babylonjs/core';
/** Boîte d'une vitre, dans le repère du véhicule. */
export interface Baie { min: [number, number, number]; max: [number, number, number] }
/** Une boîte par vitre d'un seul tenant. Les sommets confondus comptent pour un : les deux faces d'un verre vont ensemble. */
export function baiesDe(racine: { getWorldMatrix(): Matrix }, verres: readonly Mesh[]): Baie[] {
  const inv = racine.getWorldMatrix().clone().invert(), out: Baie[] = [];
  for (const m of verres) {
    const P = m.getVerticesData('position'), I = m.getIndices(); if (!P || !I) continue; const M = m.computeWorldMatrix(true).multiply(inv).m, n = P.length / 3, pere = Int32Array.from({ length: n }, (_, i) => i), tete = (i: number) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]!]!; return i; }, lieu = new Map<string, number>();
    for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3]! * 50)}/${Math.round(P[i * 3 + 1]! * 50)}/${Math.round(P[i * 3 + 2]! * 50)}`, q = lieu.get(k); if (q === undefined) lieu.set(k, i); else pere[tete(i)] = tete(q); }
    for (let i = 0; i < I.length; i += 3) { const a = tete(I[i]!); pere[tete(I[i + 1]!)] = a; pere[tete(I[i + 2]!)] = tete(a); }
    const B = new Map<number, Baie>(); for (let i = 0; i < n; i++) { const t = tete(i); let b = B.get(t); if (!b) B.set(t, b = { min: [9e9, 9e9, 9e9], max: [-9e9, -9e9, -9e9] }); for (let k = 0; k < 3; k++) { const v = P[i * 3]! * M[k]! + P[i * 3 + 1]! * M[4 + k]! + P[i * 3 + 2]! * M[8 + k]! + M[12 + k]!; if (v < b.min[k]!) b.min[k] = v; if (v > b.max[k]!) b.max[k] = v; } }
    out.push(...B.values());
  } return out;
}
/** La lunette : vitres au milieu de la caisse, derrière les yeux du conducteur, réunies en une seule boîte ; null si l'arrière est plein. */
export function lunetteDe(l: readonly Baie[], oeil: readonly number[]): Baie | null {
  let r: Baie | null = null; for (const b of l) { const [x, y] = [0, 1].map((k) => b.max[k]! - b.min[k]!) as [number, number]; if (b.max[2] > oeil[2]! - 0.15 || x < 0.2 || y < 0.12 || Math.abs(b.min[0] + b.max[0]) > 0.3) continue; if (!r) r = { min: [...b.min], max: [...b.max] }; else for (let k = 0; k < 3; k++) { r.min[k] = Math.min(r.min[k]!, b.min[k]!); r.max[k] = Math.max(r.max[k]!, b.max[k]!); } } return r;
}
/** Réglage du rétroviseur central, dans le repère du véhicule : direction du regard, demi-champs en tangente, et rectangles par où passe le dehors. */
export interface Visee { z: [number, number, number]; x: [number, number, number]; y: [number, number, number]; tx: number; ty: number; trous: [number, number, number, number][] }
/** `large` : largeur sur hauteur de la glace. La lunette tient entière, avec le pavillon et les dossiers autour. Rien derrière : on vise le fond de la cabine. */
export function viser(l: readonly Baie[], c: readonly number[], oeil: readonly number[], large: number): Visee {
  const L = lunetteDe(l, oeil), but = L ? [0, 1, 2].map((k) => (L.min[k]! + L.max[k]!) / 2) : [0, oeil[1]! - 0.12, oeil[2]! - 1.4], d = [but[0]! - c[0]!, but[1]! - c[1]!, but[2]! - c[2]!], n = Math.hypot(...d), z = d.map((v) => v / n) as Visee['z'], h = Math.hypot(z[0], z[2]) || 1;
  const x: Visee['x'] = [z[2] / h, 0, -z[0] / h], y: Visee['y'] = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  /** boîte vue de la glace : gauche, droite, bas, haut, en tangentes */
  const vue = (b: Baie): [number, number, number, number] | null => { const r: [number, number, number, number] = [9, -9, 9, -9]; let devant = false; for (let i = 0; i < 8; i++) { const p = [0, 1, 2].map((k) => ((i >> k) & 1 ? b.max : b.min)[k]! - c[k]!), q = p[0]! * z[0] + p[1]! * z[1] + p[2]! * z[2]; if (q > 0.02) devant = true; const D = Math.max(0.08, q), u = (p[0]! * x[0] + p[2]! * x[2]) / D, v = (p[0]! * y[0] + p[1]! * y[1] + p[2]! * y[2]) / D; r[0] = Math.min(r[0], u); r[1] = Math.max(r[1], u); r[2] = Math.min(r[2], v); r[3] = Math.max(r[3], v); } return devant ? r : null; };
  const R = L && vue(L), tx = Math.min(1, Math.max(0.62, R ? Math.max(-R[0], R[1]) * 1.25 : 0, R ? Math.max(-R[2], R[3]) * 1.3 * large : 0)), ty = tx / large;
  const trous = l.map(vue).filter((r): r is NonNullable<typeof r> => !!r && r[0] < tx && r[1] > -tx && r[2] < ty && r[3] > -ty).map((r) => r.map((v, i) => v + (i % 2 ? 0.02 : -0.02)) as [number, number, number, number]); return { z, x, y, tx, ty, trous };
}
/** Une sphère au point (x, y, z) de la glace passe-t-elle derrière l'une des vitres ? */
export function parVitre(t: Visee['trous'], x: number, y: number, z: number, r: number): boolean {
  if (z < -r) return false; for (const [a, b, c, d] of t) if (x - b * z < r * Math.hypot(1, b) && a * z - x < r * Math.hypot(1, a) && y - d * z < r * Math.hypot(1, d) && c * z - y < r * Math.hypot(1, c)) return true; return false;
}
/** Réglage d'un rétroviseur latéral : un cinquième de la largeur pour sa propre caisse, le reste pour le flanc de la remorque et la route. Côté conducteur, un tiers : le montant de la portière cache le bord de la glace à qui regarde la route. `demi`, `fin` : demi-largeur et arrière de la caisse. */
export function viserFlanc(c: readonly number[], demi: number, fin: number, ty: number, large: number): Visee {
  const s = c[0]! < 0 ? -1 : 1, part = s < 0 ? 0.3 : 0.6, tx = ty * large, bord = -(Math.abs(c[0]!) - demi) / Math.max(1, c[2]! - fin), n = Math.hypot(bord + part * tx, 0.09, 1), z: Visee['z'] = [(s * (bord + part * tx)) / n, -0.09 / n, -1 / n], h = Math.hypot(z[0], z[2]);
  const x: Visee['x'] = [z[2] / h, 0, -z[0] / h]; return { z, x, y: [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]], tx, ty, trous: [] };
}
/** Demi-champ en hauteur d'un rétroviseur latéral, bombé, vu des yeux du conducteur : la ligne du bord de route opposé y entre. */
export const champCote = (c: readonly number[], oeil: readonly number[], h: number) => Math.tan(Math.min(1.1, Math.max(0.45, 7 * Math.atan(h / 2 / Math.hypot(c[0]! - oeil[0]!, c[1]! - oeil[1]!, c[2]! - oeil[2]!)))) / 2);
