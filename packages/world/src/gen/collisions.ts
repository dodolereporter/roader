/** Collisions d'une tuile de 256 m : mêmes triangles que ceux affichés de près (tuiles.ts). x et z comptés depuis le coin de la tuile, pour rester justes loin du départ. */
import { legersHabillage } from '../habillage.monde.ts';
import { solidesDans } from './cases.ts';
import { SANS_IMAGE } from './flore.ts';
import type { MondeGen } from './monde.ts';
import { paroi, tetesDans } from './tunnels.ts';
import { ROCHER_SOLIDE, rochersDe } from './rochers.ts';
import { FEUILLE, grilleSol, MAILLES, percee, reliefVu } from './tuiles.ts';

export interface Ruban { pos: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer> }
export interface Collisions { sol: Ruban; /** chaussées revêtues, chemins et accotements */ dur: Ruban | null; meuble: Ruban | null; /** x, y, z, lacet, hx, hy, hz */ solides: Float32Array<ArrayBuffer>; /** x, y du pied, z, rayon */ troncs: Float32Array<ArrayBuffer>; /** x, y du centre, z, échelle, lacet, tirage de forme : voir `rochersDe` */ rochers: Float32Array<ArrayBuffer>; /** objets renversables, dix nombres chacun : voir `legersHabillage` */ legers: Float32Array<ArrayBuffer> }
export function collisions(m: MondeGen, i: number, j: number, ox: number, oz: number): Collisions {
  const ix = i + ox / FEUILLE, iz = j + oz / FEUILLE, G = grilleSol(m, FEUILLE, ix, iz), n = MAILLES + 1, st = G.st, X = G.x0, Z0 = G.z0, pos = new Float32Array(n * n * 3), idx: number[] = [], Z = G.zone;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * n + a; pos[k * 3] = a * st; pos[k * 3 + 1] = G.y[k]!; pos[k * 3 + 2] = b * st; }
  for (let b = 0; b < MAILLES; b++) for (let a = 0; a < MAILLES; a++) { const p = b * n + a, q = p + 1, r = p + n, s = r + 1; for (const [u, v, w] of [[p, r, q], [q, r, s]] as const) { if (percee(Z[u]!, Z[v]!, Z[w]!)) continue; idx.push(u, v, w); } }
  const P2 = Array.from(pos); for (const { g, q, sens } of tetesDans(m, G.x0, G.z0, G.x0 + FEUILLE, G.z0 + FEUILLE)) { const f = paroi(m, g.route, q, sens, reliefVu(G)), b = P2.length / 3; for (let k = 0; k < f.pos.length; k += 3) P2.push(f.pos[k]! - X, f.pos[k + 1]!, f.pos[k + 2]! - Z0); for (const v of f.idx) idx.push(b + v); }
  const R = [{ pos: [] as number[], idx: [] as number[], vu: new Map<string, number>() }, { pos: [] as number[], idx: [] as number[], vu: new Map<string, number>() }];
  for (const { c, k } of G.voies) { const s = m.chaussees(c.i, c.j, 1), a = s.idx[k]!, r = s.route[a] === 65535 ? null : c.routes[s.route[a]!]!, B = R[s.genre[a] === 1 || r?.surface === 'gravier' ? 1 : 0]!; for (let e = 0; e < 3; e++) { const v = s.idx[k + e]!, cle = c.id + ':' + v; let w = B.vu.get(cle); if (w === undefined) { B.vu.set(cle, w = B.pos.length / 3); B.pos.push(s.pos[v * 3]! + (s.ox - X), s.pos[v * 3 + 1]!, s.pos[v * 3 + 2]! + (s.oz - Z0)); } B.idx.push(w); } }
  const rub = (b: (typeof R)[0]): Ruban | null => (b.idx.length ? { pos: Float32Array.from(b.pos), idx: Uint32Array.from(b.idx) } : null), S = Float32Array.from(solidesDans(m, G.x0, G.z0, G.x0 + FEUILLE, G.z0 + FEUILLE).map((v, k) => (k % 7 === 0 ? v - X : k % 7 === 2 ? v - Z0 : v)));
  const T: number[] = []; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (const t of m.treesIn(ix * 2 + a, iz * 2 + b)) if (t.kind !== 2 && !SANS_IMAGE.has(t.espece)) T.push(t.x - X, t.y, t.z - Z0, Math.max(0.07, Math.min(0.42, (t.kind ? 9.3 : 13.2) * t.s * 0.017)));
  const C: number[] = []; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const r = rochersDe(m, ix * 2 + a, iz * 2 + b); for (let e = 0; e < r.length; e += 6) if (r[e + 3]! >= ROCHER_SOLIDE) C.push(r[e]! - X, r[e + 1]!, r[e + 2]! - Z0, r[e + 3]!, r[e + 4]!, r[e + 5]!); }
  return { sol: { pos: Float32Array.from(P2), idx: Uint32Array.from(idx) }, dur: rub(R[0]!), meuble: rub(R[1]!), solides: S, troncs: Float32Array.from(T), rochers: Float32Array.from(C), legers: Float32Array.from(legersHabillage(m, G.x0, G.z0, G.x0 + FEUILLE, G.z0 + FEUILLE).map((v, k) => (k % 10 === 0 || k % 10 === 8 ? v - X : k % 10 === 2 || k % 10 === 9 ? v - Z0 : v))) };
}
export const tamponsCollisions = (c: Collisions): ArrayBuffer[] => [c.sol.pos, c.sol.idx, ...(c.dur ? [c.dur.pos, c.dur.idx] : []), ...(c.meuble ? [c.meuble.pos, c.meuble.idx] : []), c.solides, c.troncs, c.rochers, c.legers].map((a) => a.buffer);
