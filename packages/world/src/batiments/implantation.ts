/** Où bâtir : on longe la voirie et on ne garde qu'une parcelle plane, dégagée, au sec, accessible depuis la route. */
import { clamp, hash2 } from '../noise.ts';
import { avecTerrassement, cadre, recouvre, trame, versMonde } from './outils.ts';
import { CASSE, planCasse } from './casse.ts';
import type { Cadre, Plan, Rect, Terrain, Terrassement } from './types.ts';

/** Terrain et ce qu'il porte déjà. */
export interface Contexte extends Terrain { /** emprises déjà bâties ou réservées autour d'un point */ occupe(x: number, z: number, r: number): Rect[] }
/** Point d'une chaussée d'où l'on regarde un côté : (fx, fz) s'éloigne de la route. */
export interface Ancre { x: number; y: number; z: number; fx: number; fz: number; demi: number; route: string }
/** Points candidats d'une route, des deux côtés, au pas donné. */
export function ancres(r: { id: string; half: number; samples: readonly { x: number; y: number; z: number; tx: number; tz: number; s?: number }[] }, pas = 12): Ancre[] {
  const o: Ancre[] = [], S = r.samples; let d = 0; for (let i = 1; i < S.length - 1; i++) { const a = S[i - 1]!, b = S[i]!; d += Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2); if (d < pas) continue; d = 0; for (const c of [1, -1]) o.push({ x: b.x, y: b.y, z: b.z, fx: b.tz * c, fz: -b.tx * c, demi: r.half, route: r.id }); } return o;
}
export interface Gabarit { w: number; d: number; recul: number; /** pentes admises de la plate-forme */ pente: number; /** déblai ou remblai maximal */ talus: number; fondu: number }
export interface Parcelle { cadre: Cadre; terrassement: Terrassement; note: number }
/** Essaie une ancre : null si une seule règle est enfreinte. */
export function parcelle(C: Contexte, a: Ancre, g: Gabarit): Parcelle | null {
  const w2 = g.w / 2, lat = (x: number): { d: number; y: number } | null => { const q = C.route(a.x + x * a.fz, a.z - x * a.fx, 14); if (!q || q.id !== a.route) return null; const dx = q.x - a.x, dz = q.z - a.z; return { d: dx * a.fx + dz * a.fz, y: q.y }; };
  const L: { d: number; y: number }[] = []; for (const t of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) { const q = lat(t * w2); if (!q) return null; L.push(q); }
  const dmax = Math.max(...L.map((q) => q.d)), dmin = Math.min(...L.map((q) => q.d)); if (dmax - dmin > 4.5) return null;
  const z0 = dmax + a.demi + g.recul, px = clamp((L[8]!.y - L[0]!.y) / g.w, -g.pente, g.pente); for (let i = 0; i < 9; i++) if (Math.abs(L[i]!.y - (L[4]!.y + px * (i / 8 - 0.5) * g.w)) > 0.7) return null;
  const c0 = cadre(a.x + a.fx * z0, 0, a.z + a.fz * z0, a.fx, a.fz), y0 = L.reduce((s, q) => s + q.y, 0) / 9;
  // pente du fond : celle du terrain, bornée
  let sz = 0, n = 0; const nat: [number, number, number][] = []; for (let i = -4; i <= 4; i++) for (let j = 0; j <= 8; j++) { const x = i / 4 * w2, z = j / 8 * g.d, [X, Z] = versMonde(c0, x, z), y = C.sol(X, Z); nat.push([x, z, y]); if (z > g.d * 0.3) { sz += (y - y0 - px * x) / z; n++; } }
  const pz = clamp(sz / n, -g.pente, g.pente); let pire = 0, som = 0; for (const [x, z, y] of nat) { const e = Math.abs(y - (y0 + px * x + pz * z)); pire = Math.max(pire, e); som += e; } if (pire > g.talus) return null;
  const T: Terrassement = { x: c0.x, z: c0.z, fx: a.fx, fz: a.fz, hw: w2 + 1.5, z0: -g.recul + 2.5, z1: g.d + 1.5, y: y0, px, pz, fondu: g.fondu, fonduAvant: 2 };
  const [mx, mz] = versMonde(c0, 0, g.d / 2), R: Rect = { x: mx, z: mz, yaw: c0.yaw, w: g.w + 2, d: g.d + 2 };
  for (const [X, Z] of trame({ ...R, w: g.w + 14, d: g.d + 12 }, 4)) if (C.eau(X, Z) < 8) return null;
  for (const [X, Z] of trame(R, 3)) { const q = C.route(X, Z, 20); if (q && q.dist < q.demi + (q.id === a.route ? g.recul * 0.75 : 5)) return null; }
  for (const q of C.occupe(mx, mz, Math.sqrt(g.w * g.w + g.d * g.d) / 2 + 30)) if (recouvre({ ...R, w: R.w + 6, d: R.d + 6 }, q) > 0) return null;
  return { cadre: { ...c0, y: y0 }, terrassement: T, note: som / nat.length + (dmax - dmin) * 0.4 };
}
/** La meilleure parcelle parmi des ancres ; à note voisine, la graine départage. */
export function chercher(C: Contexte, A: readonly Ancre[], g: Gabarit, graine: number): Parcelle | null { let m: Parcelle | null = null, b = 1e9; for (let i = 0; i < A.length; i++) { const p = parcelle(C, A[i]!, g); if (!p) continue; const n = p.note + (hash2(i, 7, graine) % 1024) / 1024 * 0.8; if (n < b) { b = n; m = p; } } return m; }

export const GABARIT_CASSE: Gabarit = { w: CASSE.w, d: CASSE.d, recul: CASSE.recul, pente: 0.035, talus: 4.2, fondu: 18 };
/** Casse complète le long d'une route : à appeler avec les ancres des abords d'un garage ou d'un bourg. */
export function implanterCasse(C: Contexte, A: readonly Ancre[], id: string, graine: number): Plan | null { const p = chercher(C, A, GABARIT_CASSE, graine); if (!p) return null; const P = planCasse(p.cadre, avecTerrassement(C, p.terrassement), id, graine); P.terrassement = p.terrassement; return P; }
