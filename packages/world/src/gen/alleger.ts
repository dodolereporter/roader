/**
 * Allège une tuile de sol déjà calculée : là où le terrain est plan et de couleur égale, les mailles se rejoignent en grands triangles.
 * Découpe par moitiés successives : aucun sommet isolé sur une arête, donc aucune fente. La jupe suit les sommets gardés sur le bord.
 * Rendu seulement : la physique garde la trame entière, à moins de `tol` mètres de ce qui est affiché.
 */
import type { Dalle } from './decor.ts';
import { MAILLES, type Grille, type TuileSol } from './tuiles.ts';
const N = MAILLES + 1, NT = MAILLES * MAILLES * 2 - 2, NP = NT - MAILLES * MAILLES;
/** Extrémités de l'hypoténuse de chaque triangle de la découpe, dans l'ordre binaire. */
const BORDS = new Uint8Array(NT * 4);
for (let i = 0; i < NT; i++) { let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = MAILLES; else ax = ay = cy = MAILLES; while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; } BORDS.set([ax, ay, bx, by], i * 4); }
export type TuileLegere = TuileSol & { /** altitudes de la trame entière */ y: Float32Array<ArrayBuffer> };
export function alleger(t: TuileSol, G: Grille, /** écart d'altitude permis */ tol: number, /** écart de couleur permis, 0 à 1 */ teinte: number, /** aires et cours : une nappe les couvre de près, le relief y reste exact */ places: readonly { x: number; z: number; r: number }[] = []): TuileLegere {
  const { pos, nor, data, sol, teinte: tei } = t, E = new Float32Array(N * N), y = new Float32Array(N * N), n0 = N * N, fin = n0 + 4 * N, st = G.st, feuille = st <= 4; for (let k = 0; k < n0; k++) y[k] = pos[k * 3 + 1]!;
  // trame entière au contact des chaussées, des galeries et des têtes de tunnel
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = fin * 3; k < pos.length; k += 3) { x0 = Math.min(x0, pos[k]!); x1 = Math.max(x1, pos[k]!); z0 = Math.min(z0, pos[k + 2]!); z1 = Math.max(z1, pos[k + 2]!); }
  const w = N + 2; for (let k = 0; k < n0; k++) { const i = k % N, j = (k - i) / N, x = pos[k * 3]!, z = pos[k * 3 + 2]!; if (G.zone[k] || y[k]! < G.brut[(j + 1) * w + i + 1]! - 1e-4 || (feuille && G.route[k]! < 9) || (x > x0 - 6 && x < x1 + 6 && z > z0 - 6 && z < z1 + 6)) E[k] = 1e9; }
  const exact = new Uint8Array(n0); if (feuille) for (const p of places) { const R = p.r + 6, i0 = Math.max(0, Math.ceil((p.x - R - G.x0) / st)), i1 = Math.min(N - 1, Math.floor((p.x + R - G.x0) / st)), j0 = Math.max(0, Math.ceil((p.z - R - G.z0) / st)), j1 = Math.min(N - 1, Math.floor((p.z + R - G.z0) / st)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) exact[j * N + i] = 1; }
  // une maille gauche dépend de sa diagonale : de près, celle de la physique
  if (feuille) for (let j = 0; j < MAILLES; j++) for (let i = 0; i < MAILLES; i++) { const k = j * N + i; if (Math.abs(y[k]! + y[k + N + 1]! - y[k + 1]! - y[k + N]!) > (exact[k] ? 0.002 : tol * 2)) E[k] = E[k + 1] = E[k + N] = E[k + N + 1] = 1e9; }
  const ec = (A: Float32Array, m: number, a: number, b: number) => Math.abs(A[m]! - (A[a]! + A[b]!) / 2);
  for (let i = NT - 1; i >= 0; i--) { const o = i * 4, ax = BORDS[o]!, ay = BORDS[o + 1]!, bx = BORDS[o + 2]!, by = BORDS[o + 3]!, mx = (ax + bx) >> 1, my = (ay + by) >> 1, m = my * N + mx, a = ay * N + ax, b = by * N + bx;
    let e = ec(y, m, a, b) / (exact[m] ? 0.001 : tol); const c = (ec(tei, m * 4, a * 4, b * 4) + ec(tei, m * 4 + 1, a * 4 + 1, b * 4 + 1) + ec(tei, m * 4 + 2, a * 4 + 2, b * 4 + 2)) * 3 + ec(tei, m * 4 + 3, a * 4 + 3, b * 4 + 3) * 0.35 + ec(data, m * 4, a * 4, b * 4) * 0.35 + ec(data, m * 4 + 2, a * 4 + 2, b * 4 + 2) + ec(data, m * 4 + 3, a * 4 + 3, b * 4 + 3) + ec(sol, m * 4, a * 4, b * 4) * 0.5 + (ec(nor, m * 3, a * 3, b * 3) + ec(nor, m * 3 + 2, a * 3 + 2, b * 3 + 2)) * 0.8; e = Math.max(e, c / teinte);
    if (e > E[m]!) E[m] = e; if (i < NP) { const cx = mx + my - ay, cy = my + ax - mx, g = ((ay + cy) >> 1) * N + ((ax + cx) >> 1), d = ((by + cy) >> 1) * N + ((bx + cx) >> 1), v = Math.max(E[g]!, E[d]!); if (v > E[m]!) E[m] = v; } }
  const F: number[] = [], demi = new Int32Array(MAILLES * MAILLES).fill(-1), perce = (k: number, q: number, r: number) => { const Z = G.zone; return feuille && Math.max(Z[k]!, Z[q]!, Z[r]!) === 2 && (Z[k] === 1 || Z[q] === 1 || Z[r] === 1); };
  const poser = (a: number, b: number, c: number) => { if (!perce(a, b, c)) F.push(a, b, c); };
  const couper = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * N + mx]! > 1) { couper(cx, cy, ax, ay, mx, my); couper(bx, by, cx, cy, mx, my); return; }
    const a = ay * N + ax, b = by * N + bx, c = cy * N + cx; if (Math.abs(ax - cx) + Math.abs(ay - cy) === 1) { const i = Math.min(ax, bx, cx), j = Math.min(ay, by, cy), q = j * MAILLES + i, k = j * N + i; if (demi[q]! >= 0) { F[demi[q]!] = -1; /* maille entière : même diagonale que la physique */ poser(k, k + N, k + 1); poser(k + 1, k + N, k + N + 1); return; } demi[q] = F.length; }
    F.push(a, b, c); };
  couper(0, 0, MAILLES, MAILLES, MAILLES, 0); couper(MAILLES, MAILLES, 0, 0, 0, MAILLES);
  const idx: number[] = []; for (let k = 0; k < F.length; k += 3) { if (F[k] === -1) continue; const [a, b, c] = [F[k]!, F[k + 1]!, F[k + 2]!], ux = (b % N) - (a % N), uz = Math.floor(b / N) - Math.floor(a / N), vx = (c % N) - (a % N), vz = Math.floor(c / N) - Math.floor(a / N); if (uz * vx - ux * vz > 0) idx.push(a, b, c); else idx.push(a, c, b); }
  const surface = idx.length, garde = new Uint8Array(n0); for (const k of idx) garde[k] = 1;
  [(i: number) => i, (i: number) => MAILLES * N + i, (i: number) => i * N, (i: number) => i * N + MAILLES].forEach((f, s) => { let p = -1; for (let i = 0; i < N; i++) { const k = f(i), q = n0 + s * N + i; if (!garde[k]) continue; if (p >= 0) { const a = f(p), c = n0 + s * N + p; if (y[k]! - pos[q * 3 + 1]! > 0.3 && y[a]! - pos[c * 3 + 1]! > 0.3) { if (s === 0 || s === 3) idx.push(a, k, c, k, q, c); else idx.push(a, c, k, k, c, q); } } p = i; } });
  for (let k = t.surface; k < t.idx.length; k += 3) if (t.idx[k]! >= fin) idx.push(t.idx[k]!, t.idx[k + 1]!, t.idx[k + 2]!);
  const neuf = new Int32Array(pos.length / 3).fill(-1), ordre: number[] = []; for (let k = 0; k < idx.length; k++) { const v = idx[k]!; if (neuf[v]! < 0) { neuf[v] = ordre.length; ordre.push(v); } idx[k] = neuf[v]!; }
  const tri = (A: Float32Array, c: number) => { const o = new Float32Array(ordre.length * c); for (let k = 0; k < ordre.length; k++) for (let e = 0; e < c; e++) o[k * c + e] = A[ordre[k]! * c + e]!; return o; };
  return { ...t, pos: tri(pos, 3), nor: tri(nor, 3), data: tri(data, 4), sol: tri(sol, 4), teinte: tri(tei, 4), idx: Uint32Array.from(idx), surface, y };
}
/** Écarts permis selon la maille : un point d'écran environ à la distance où la tuile s'affiche. */
export const ecarts = (st: number): [number, number] => [0.035 + (st - 4) * 0.045, st <= 4 ? 0.09 : st <= 8 ? 0.13 : st <= 16 ? 0.17 : 0.2];
/**
 * Retire du terrain dessiné ce que couvre une dalle pleine : posé au même niveau qu'elle, il s'y mêlait par plaques. Chaque triangle est coupé au bord exact, à un centimètre dessous.
 * Le fond de l'eau, bien plus bas, reste entier. À passer après `alleger` ; la physique ne change pas.
 */
export function decouper(t: TuileLegere, dalles: readonly Dalle[]): TuileLegere {
  if (!dalles.length) return t; const A = [t.pos, t.nor, t.data, t.sol, t.teinte] as const, C = [3, 3, 4, 4, 4] as const; let surf = Array.from(t.idx.subarray(0, t.surface)), nv = t.pos.length / 3; const plus: number[][] = [[], [], [], [], []], lit = (e: number, v: number, k: number) => { const n0 = A[e]!.length / C[e]!; return v < n0 ? A[e]![v * C[e]! + k]! : plus[e]![(v - n0) * C[e]! + k]!; }; let touche = false;
  for (const D of dalles) { const hx = D.hx - 0.01, hz = D.hz - 0.01, R = Math.sqrt(hx * hx + hz * hz), sort: number[] = [];
    // distance signée d'un sommet à chacun des quatre bords, positive dehors
    const hors = (v: number, b: number) => { const dx = lit(0, v, 0) - D.x, dz = lit(0, v, 2) - D.z, u = dx * D.fz - dz * D.fx, w = dx * D.fx + dz * D.fz; return b === 0 ? u - hx : b === 1 ? -u - hx : b === 2 ? w - hz : -w - hz; };
    const entre = (a: number, b: number, f: number) => { for (let e = 0; e < 5; e++) for (let k = 0; k < C[e]!; k++) plus[e]!.push(lit(e, a, k) * (1 - f) + lit(e, b, k) * f); return nv++; }, eventail = (P: number[]) => { for (let k = 2; k < P.length; k++) sort.push(P[0]!, P[k - 1]!, P[k]!); };
    for (let q = 0; q < surf.length; q += 3) { const T = [surf[q]!, surf[q + 1]!, surf[q + 2]!]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, haut = -1e9; for (const v of T) { const x = lit(0, v, 0), z = lit(0, v, 2); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); haut = Math.max(haut, lit(0, v, 1)); }
      if (x0 > D.x + R || x1 < D.x - R || z0 > D.z + R || z1 < D.z - R || haut < D.y - 0.6 || [0, 1, 2, 3].some((b) => T.every((v) => hors(v, b) >= 0))) { sort.push(T[0]!, T[1]!, T[2]!); continue; }
      touche = true; let P = T; for (let b = 0; b < 4 && P.length > 2; b++) { const de: number[] = [], da: number[] = []; for (let k = 0; k < P.length; k++) { const a = P[k]!, c = P[(k + 1) % P.length]!, h = hors(a, b), i = hors(c, b); if (h >= 0) de.push(a); if (h <= 0) da.push(a); if ((h > 0 && i < 0) || (h < 0 && i > 0)) { const m = entre(a, c, h / (h - i)); de.push(m); da.push(m); } } eventail(de); P = da; } }
    surf = sort; }
  if (!touche) return t; const o = A.map((a, e) => { const n = new Float32Array(a.length + plus[e]!.length); n.set(a); n.set(plus[e]!, a.length); return n; }) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
  const idx = new Uint32Array(surf.length + t.idx.length - t.surface); idx.set(surf); idx.set(t.idx.subarray(t.surface), surf.length); return { ...t, pos: o[0], nor: o[1], data: o[2], sol: o[3], teinte: o[4], idx, surface: surf.length };
}
