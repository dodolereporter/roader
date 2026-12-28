/**
 * Tunnels : profil commun à l'affichage, aux collisions et aux essais. Une voûte suit la route échantillon par échantillon,
 * chaque rang de sommets est partagé par les deux tronçons voisins : ni jour dans les courbes, ni raccord à surveiller.
 */
import { PAS, type Echantillon, type Route } from './chemin.ts';
import type { MondeGen } from './monde.ts';
import { atan2D, sinCos } from './maths.ts';
import { fbm, lerp, smooth } from '../noise.ts';

/** Portion souterraine d'une route : échantillons `de` à `a`, tous deux sous la voûte. */
export interface Galerie { route: Route; de: number; a: number; brut: boolean }
const connues = new WeakMap<Route, Galerie[]>();
export function galeries(r: Route): Galerie[] {
  let l = connues.get(r); if (l) return l; l = []; const s = r.samples; for (let i = 0; i < s.length; i++) if (s[i]!.tunnel) { const de = i; while (s[i + 1]?.tunnel) i++; if (i > de) l.push({ route: r, de, a: i, brut: r.rang === 'piste' || r.rang === 'chemin' }); } connues.set(r, l); return l;
}
/** Jour exigé entre une paroi de tunnel et la chaussée d'une autre voie ; demi-largeur des murs, puis de la tête maçonnée avec ses ailes, au-delà de la demi-chaussée. */
export const JOUR = 0.5, MURS = 2.1, AILES = 4.75;
/**
 * Entrées à reculer : une voie qui rejoint la route juste devant un tunnel en longe la tête, et ses murs mordraient sur elle. La galerie commence alors
 * plus loin, là où tête et murs laissent passer ; tranchée, relief, collisions et dessin suivent, puisqu'ils lisent tous les mêmes échantillons.
 * `gene(q, l)` : la chaussée d'une autre voie passe à moins de `l` mètres de l'axe à l'échantillon q. Rend la route telle quelle si rien ne gêne.
 */
export function reculer(r: Route, gene: (q: Echantillon, l: number) => boolean): Route {
  let s: Echantillon[] | null = null; for (const g of galeries(r)) { const n = g.a - g.de; let de = g.de, a = g.a;
    for (const sens of [1, -1] as const) { const k0 = sens > 0 ? g.de : g.a, mur = (i: number) => gene(r.samples[i]!, r.half + MURS + JOUR); let pire = -1; for (let e = 0; e <= 20 && e <= n; e++) if (mur(k0 + e * sens)) pire = e; if (pire < 0) continue;
      let e = pire + 1; while (e <= 40 && [-1, 0, 1, 2].some((d) => { const q = r.samples[k0 + (e + d) * sens]; return !!q && gene(q, r.half + AILES + JOUR); })) e++; if (sens > 0) de = k0 + e; else a = k0 - e; }
    if (de === g.de && a === g.a) continue; if (a - de < 20) continue; /* il ne resterait pas quarante mètres de galerie : on n'y touche pas */
    s ??= r.samples.slice(); for (let i = g.de; i <= g.a; i++) { const q = s[i]!, dedans = i >= de && i <= a, prof = !!q.prof && i >= de + 14 && i <= a - 14; if (dedans && prof === !!q.prof) continue; const v: Echantillon = { ...q, tunnel: dedans }; if (!prof) delete v.prof; s[i] = v; } }
  return s ? { ...r, samples: s, recule: true } : r;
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
  // façade : même maçonnerie que l'image. Le versant est ouvert derrière elle ; sans volume, on la traversait et on tombait sous la colline
  for (const { g, q, sens } of tetesDans(m, x0, z0, x1, z1)) { const h = g.route.half, X = h + RETRAIT, tx = q.tx * sens, tz = q.tz * sens, yaw = atan2D(tx, tz), bloc = (u: number, d: number, bas: number, haut: number, hx: number, hz: number) => o.push(q.x + u * tz + d * tx, q.y + (bas + haut) / 2, q.z - u * tx + d * tz, yaw, hx, (haut - bas) / 2, hz);
    for (const s of [1, -1]) { bloc(s * (X + 1.55), 1.1, -1.2, 7.7, 1.55, 2.4); bloc(s * (h + RETRAIT / 2), -0.8, TROTTOIR - 0.7, TROTTOIR, RETRAIT / 2, 0.7); if (!g.brut) bloc(s * (X + 3), -1.5, -1.2, 8.1, 0.45, 0.45); } bloc(0, 0.975, NAISSANCE + FLECHE + 0.02, 8.05, X + 3.1, 2.525); }
  return o;
}

/** Terrain cousu autour d'une tête : tablier au pied, paroi rocheuse, raccord sur le versant. Sommets du monde et triangles face visible en sens direct. */
export function paroi(m: MondeGen, r: Route, q: Echantillon, sens: 1 | -1, /** relief réellement affiché, NaN là où il est percé ou hors de la tuile */ vu: (x: number, z: number) => number): { pos: number[]; idx: number[] } {
  const R = Math.max(30, r.half + 22), NO = 2 * Math.ceil(R / 1.5) + 1, PIED = [-11, -8.5, -6.5, -4.5, -2.5], /** rang de plus au pied : le sol se prolonge sous l'entrée, sans fente entre l'accotement et la façade */ SEUIL = 1, NV = 22, half = r.half, tx = q.tx * sens, tz = q.tz * sens, pos: number[] = [], idx: number[] = [], vide: boolean[] = [], W = (o: number, d: number): [number, number] => [q.x + o * tz + d * tx, q.z - o * tx + d * tz], sol = (o: number, d: number) => { const [x, z] = W(o, d); return m.ground(x, z).y - q.y; }, /** au ras du relief affiché, par-dessus : aucune fente entre deux trames */ dessus = (o: number, d: number) => { const [x, z] = W(o, d), v = vu(x, z), h = sol(o, d); return v === v ? Math.max(h, v - q.y) : h; }, gr = m.graine, n = PIED.length + SEUIL + NV + 1, rg = r.samples.indexOf(q), pente = (r.samples[rg + sens]!.y - r.samples[rg - sens]!.y) / (2 * PAS);
  for (let i = 0; i < NO; i++) { const o = -R + (2 * R * i) / (NO - 1), bas = sol(o, -2.5), lo = bas - 0.25, hi = Math.max(lo + 0.5, dessus(o, 6) + 0.12), bord = smooth(12, R, Math.abs(o));
    PIED.forEach((d, k) => { const [x, z] = W(o, d); pos.push(x, q.y + (Math.abs(o) < half + 1.7 ? sol(o, d) - 0.12 : k ? dessus(o, d) + 0.05 : dessus(o, d) - 0.35), z); vide.push(false); });
    { const dedans = Math.abs(o) < half + 4.2, [x, z] = W(o, dedans ? 0.8 : -2.5); if (dedans) pos.push(x, q.y + bas - 0.12 + Math.min(0, pente * 3.3), z); else pos.push(x, pos[pos.length - 2]!, z); vide.push(false); }
    for (let k = 0; k <= NV; k++) { const v = Math.min(1, k / (NV - 2)), calme = 1 - smooth(5, 9, Math.max(Math.abs(o) - half + 2, lo + (hi - lo) * v - 1.5)), X = q.x + o * tz, Z = q.z - o * tx; let h = lo + (hi - lo) * v, d = -0.7 + 1.6 * v * v + bord * 6.5 - Math.max(0, (fbm((X + Z) / 5, h / 6 + 40, 4, gr + 311) - 0.42) * 3.4 + (fbm((X - Z) / 15, h / 17 + 9, 3, gr + 313) - 0.45) * 5) * (1 - calme) * (1 - bord) * smooth(0, 0.12, 1 - v); if (k === NV - 1) { d = Math.max(6, d); h = dessus(o, d) + 0.12; } if (k === NV) { d = 13; h = sol(o, d) - 0.5; }
      const [x, z] = W(o, d); pos.push(x, q.y + h, z); vide.push(Math.abs(o) < half + 2.6 && h < 6.6 && k < NV - 2); } }
  for (let i = 0; i < NO - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; if (vide[a] || vide[b] || (vide[a + 1] && vide[b + 1])) continue; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  // une autre voie passe au pied de cette tête : la roche plonge sous le relief qui la porte ; là où il est percé, elle reste seule à fermer le sol et s'arrête juste sous la chaussée
  if (r.recule) for (let k = 0; k < pos.length; k += 3) { const x = pos[k]!, z = pos[k + 2]!, b = m.cantonEn(x, z).index.bord(x, z, 4, (w, t) => w.id !== r.id && !t.tunnel && !t.pont); if (!b) continue; const v = vu(x, z), y = m.ground(x, z).y; pos[k + 1] = lerp(Math.min(pos[k + 1]!, v === v ? Math.min(v, y) - 0.8 : y - 0.12), pos[k + 1]!, smooth(1.5, 4, b.marge)); }
  return { pos, idx };
}
/** Autour d'une tête, l'emprise où la paroi rocheuse remplace le relief : là seulement, une maille peut être retirée. */
export function devantTete(T: ReturnType<typeof tetesDans>, x: number, z: number): boolean {
  return T.some(({ g, q, sens }) => { const a = x - q.x, b = z - q.z, d = (a * q.tx + b * q.tz) * sens; return Math.abs(d) < 9 && Math.abs(a * q.tz - b * q.tx) < Math.max(30, g.route.half + 22) - 5; });
}
/** Près d'une entrée reculée : le versant y a été entaillé, ce qu'une ancienne partie avait posé dessus n'a peut-être plus rien sous lui. */
export function versantEntaille(m: MondeGen, x: number, z: number): boolean {
  return m.cantonEn(x, z).routes.some((r) => r.recule && galeries(r).some((g) => [g.de, g.a].some((k) => { const q = r.samples[k]!, a = q.x - x, b = q.z - z; return a * a + b * b < 110 * 110; })));
}
/** Têtes de tunnel dont le pied est dans une zone ; sens +1 : on y entre dans l'ordre des échantillons. */
export function tetesDans(m: MondeGen, x0: number, z0: number, x1: number, z1: number): { g: Galerie; q: Echantillon; sens: 1 | -1 }[] {
  const o: { g: Galerie; q: Echantillon; sens: 1 | -1 }[] = []; for (const r of m.routesDans(x0, z0, x1, z1)) for (const g of galeries(r)) for (const [k, sens] of [[g.de, 1], [g.a, -1]] as const) { const q = r.samples[k]!; if (q.x >= x0 && q.x < x1 && q.z >= z0 && q.z < z1 && k > 0 && k < r.samples.length - 1) o.push({ g, q, sens }); } return o;
}
