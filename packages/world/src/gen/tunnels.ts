/**
 * Tunnels : profil commun à l'affichage, aux collisions et aux essais. Une voûte suit la route échantillon par échantillon,
 * chaque rang de sommets est partagé par les deux tronçons voisins : ni jour dans les courbes, ni raccord à surveiller.
 */
import type { Echantillon, Route } from './chemin.ts';
import type { MondeGen } from './monde.ts';
import { atan2D, sinCos } from './maths.ts';
import { fbm, smooth } from '../noise.ts';

/** Portion souterraine d'une route : échantillons `de` à `a`, tous deux sous la voûte. */
export interface Galerie { route: Route; de: number; a: number; brut: boolean }
const connues = new WeakMap<Route, Galerie[]>();
export function galeries(r: Route): Galerie[] {
  let l = connues.get(r); if (l) return l; l = []; const s = r.samples; for (let i = 0; i < s.length; i++) if (s[i]!.tunnel) { const de = i; while (s[i + 1]?.tunnel) i++; if (i > de) l.push({ route: r, de, a: i, brut: r.rang === 'piste' || r.rang === 'chemin' }); } connues.set(r, l); return l;
}
export const RETRAIT = 1.3, NAISSANCE = 2.9, FLECHE = 2.75, TROTTOIR = 0.16;
/** Hauteur libre sous la voûte à `o` mètres de l'axe. */
export const hauteurVoute = (half: number, o: number): number => NAISSANCE + FLECHE * Math.sqrt(Math.max(0, 1 - (o * o) / ((half + RETRAIT) * (half + RETRAIT))));
/** Contour intérieur, de la gauche vers la droite : pied, haut du lambris, naissance, arc, et retour. */
export function profil(half: number): [number, number][] { const x = half + RETRAIT, o: [number, number][] = [[-x, -0.7], [-x, 1.5], [-x, NAISSANCE]]; for (let i = 1; i < 12; i++) { const [sn, cs] = sinCos(3.141592653589793 * (1 - i / 12)); o.push([cs * x, NAISSANCE + sn * FLECHE]); } o.push([x, NAISSANCE], [x, 1.5], [x, -0.7]); return o; }
/** 0 à l'entrée, 1 au cœur : la lumière du jour s'éteint en 26 m. */
export const enfoncement = (g: Galerie, i: number) => smooth(0, 13, Math.min(i - g.de, g.a - i));
/** Rangs d'échantillons d'une galerie, tous les 4 m ; les deux bouts compris. */
export function rangs(g: Galerie): number[] { const o: number[] = []; for (let k = g.de; k < g.a; k += 2) o.push(k); o.push(g.a); return o; }

/** Murs et trottoirs solides : x, y, z, lacet, demi-tailles. Chaque tronçon n'appartient qu'à une tuile. */
export function solidesTunnel(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const o: number[] = []; for (const r of m.routesDans(x0, z0, x1, z1)) for (const g of galeries(r)) for (let k = g.de; k < g.a; k += 2) { const a = r.samples[k]!, b = r.samples[Math.min(g.a, k + 2)]!, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz); if (l < 0.1) continue; const tx = dx / l, tz = dz / l, y = (a.y + b.y) / 2, yaw = atan2D(tx, tz), pente = Math.abs(b.y - a.y) / 2; for (const s of [1, -1]) { const w = (r.half + RETRAIT + 0.4) * s, t = (r.half + RETRAIT / 2) * s; o.push(mx + tz * w, y + 2.4, mz - tx * w, yaw, 0.4, 3.2 + pente, l / 2 + 0.15, mx + tz * t, y + TROTTOIR - 0.35, mz - tx * t, yaw, RETRAIT / 2, 0.35, l / 2 + 0.15); } }
  return o;
}

/** Terrain cousu autour d'une tête : tablier au pied, paroi rocheuse, raccord sur le versant. Sommets du monde et triangles face visible en sens direct. */
export function paroi(m: MondeGen, r: Route, q: Echantillon, sens: 1 | -1, /** relief réellement affiché, NaN là où il est percé ou hors de la tuile */ vu: (x: number, z: number) => number): { pos: number[]; idx: number[] } {
  const R = Math.max(30, r.half + 22), NO = 2 * Math.ceil(R / 1.5) + 1, PIED = [-11, -8.5, -6.5, -4.5, -2.5], NV = 22, half = r.half, tx = q.tx * sens, tz = q.tz * sens, pos: number[] = [], idx: number[] = [], vide: boolean[] = [], W = (o: number, d: number): [number, number] => [q.x + o * tz + d * tx, q.z - o * tx + d * tz], sol = (o: number, d: number) => { const [x, z] = W(o, d); return m.ground(x, z).y - q.y; }, /** au ras du relief affiché, par-dessus : aucune fente entre deux trames */ dessus = (o: number, d: number) => { const [x, z] = W(o, d), v = vu(x, z), h = sol(o, d); return v === v ? Math.max(h, v - q.y) : h; }, gr = m.graine, n = PIED.length + NV + 1;
  for (let i = 0; i < NO; i++) { const o = -R + (2 * R * i) / (NO - 1), bas = sol(o, -2.5), lo = bas - 0.25, hi = Math.max(lo + 0.5, dessus(o, 6) + 0.12), bord = smooth(12, R, Math.abs(o));
    PIED.forEach((d, k) => { const [x, z] = W(o, d); pos.push(x, q.y + (Math.abs(o) < half + 1.7 ? sol(o, d) - 0.12 : k ? dessus(o, d) + 0.05 : dessus(o, d) - 0.35), z); vide.push(false); });
    for (let k = 0; k <= NV; k++) { const v = Math.min(1, k / (NV - 2)), calme = 1 - smooth(5, 9, Math.max(Math.abs(o) - half + 2, lo + (hi - lo) * v - 1.5)), X = q.x + o * tz, Z = q.z - o * tx; let h = lo + (hi - lo) * v, d = -0.7 + 1.6 * v * v + bord * 6.5 - Math.max(0, (fbm((X + Z) / 5, h / 6 + 40, 4, gr + 311) - 0.42) * 3.4 + (fbm((X - Z) / 15, h / 17 + 9, 3, gr + 313) - 0.45) * 5) * (1 - calme) * (1 - bord) * smooth(0, 0.12, 1 - v); if (k === NV - 1) { d = Math.max(6, d); h = dessus(o, d) + 0.12; } if (k === NV) { d = 13; h = sol(o, d) - 0.5; }
      const [x, z] = W(o, d); pos.push(x, q.y + h, z); vide.push(Math.abs(o) < half + 2.6 && h < 6.6 && k < NV - 2); } }
  for (let i = 0; i < NO - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; if (vide[a] || vide[b] || (vide[a + 1] && vide[b + 1])) continue; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return { pos, idx };
}
/** Têtes de tunnel dont le pied est dans une zone ; sens +1 : on y entre dans l'ordre des échantillons. */
export function tetesDans(m: MondeGen, x0: number, z0: number, x1: number, z1: number): { g: Galerie; q: Echantillon; sens: 1 | -1 }[] {
  const o: { g: Galerie; q: Echantillon; sens: 1 | -1 }[] = []; for (const r of m.routesDans(x0, z0, x1, z1)) for (const g of galeries(r)) for (const [k, sens] of [[g.de, 1], [g.a, -1]] as const) { const q = r.samples[k]!; if (q.x >= x0 && q.x < x1 && q.z >= z0 && q.z < z1 && k > 0 && k < r.samples.length - 1) o.push({ g, q, sens }); } return o;
}
