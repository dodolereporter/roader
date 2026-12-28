/**
 * Dernier niveau de détail de ce qu'un village répète par dizaines : haies, clôtures, volets, murets. Calculé au chargement depuis le modèle lointain, sans fichier de plus.
 * Une pièce devient sa boîte, sans les faces trop étroites pour couvrir un pixel ; d'une haie, il reste le corps, à la couleur moyenne de son feuillage.
 */
import type { Geo } from './lecture.ts';

type Mode = 'boites' | 'corps';
export const lointain = (cle: string): Mode | null => (/^haie_/.test(cle) ? 'corps' : /^(cloture_lattes|cloture_lisses|portillon_|portail_large|volet_plein|muret_)/.test(cle) ? 'boites' : null);

interface Piece { t: number[]; lo: number[]; hi: number[] }
/** Triangles reliés par leurs sommets, au centimètre près : les arêtes vives dédoublent les sommets sans séparer la pièce. */
function pieces(g: Geo): Piece[] {
  const rang = new Map<string, number>(), v = new Int32Array(g.n); for (let i = 0; i < g.n; i++) { const k = `${Math.round(g.pos[i * 3]! * 100)},${Math.round(g.pos[i * 3 + 1]! * 100)},${Math.round(g.pos[i * 3 + 2]! * 100)}`; let r = rang.get(k); if (r === undefined) rang.set(k, r = rang.size); v[i] = r; }
  const P = Int32Array.from({ length: rang.size }, (_, i) => i), rac = (a: number) => { while (P[a] !== a) a = P[a] = P[P[a]!]!; return a; }; for (let t = 0; t < g.idx.length; t += 3) for (const k of [1, 2]) P[rac(v[g.idx[t]!]!)] = rac(v[g.idx[t + k]!]!);
  const L = new Map<number, Piece>(); for (let t = 0; t < g.idx.length; t += 3) { const r = rac(v[g.idx[t]!]!); let c = L.get(r); if (!c) L.set(r, c = { t: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); c.t.push(t); for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) { const x = g.pos[g.idx[t + k]! * 3 + e]!; c.lo[e] = Math.min(c.lo[e]!, x); c.hi[e] = Math.max(c.hi[e]!, x); } }
  return [...L.values()];
}
const aire = (g: Geo, t: number) => { const p = (k: number, e: number) => g.pos[g.idx[t + k]! * 3 + e]!, a = [0, 1, 2].map((e) => p(1, e) - p(0, e)), b = [0, 1, 2].map((e) => p(2, e) - p(0, e)); return Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!) / 2; };
/** Moyennes pesées par la surface. La teinte est gardée en racine : on la moyenne en lumière. */
function moyenne(g: Geo, T: number[]) {
  const c = [0, 0, 0], u = [0, 0, 0, 0], m = [0, 0, 0, 0]; let S = 0, fort = -1; for (const t of T) { const s = aire(g, t) + 1e-9; S += s; for (let k = 0; k < 3; k++) { const i = g.idx[t + k]! * 4; for (let e = 0; e < 3; e++) c[e]! += (g.tint[i + e]! / 255) ** 2 * s / 3; for (let e = 0; e < 4; e++) u[e]! += g.usu[i + e]! * s / 3; } if (s > fort) { fort = s; const i = g.idx[t]! * 4; for (let e = 0; e < 4; e++) m[e] = g.mat[i + e]!; } }
  return { tint: [...c.map((x) => Math.round(Math.sqrt(x / S) * 255)), 255], usu: u.map((x) => Math.round(x / S)), mat: m };
}
const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const;
export function reduire(g: Geo, mode: Mode): Geo {
  const L = pieces(g), diag = (c: Piece) => Math.hypot(...c.hi.map((h, e) => h - c.lo[e]!));
  if (mode === 'corps') {
    const D = Math.max(...L.map(diag)), T = L.filter((c) => diag(c) > D * 0.5).flatMap((c) => c.t), M = moyenne(g, L.flatMap((c) => c.t)), neuf = new Map<number, number>(), idx = new Uint16Array(T.length * 3); T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = g.idx[t + k]!; let r = neuf.get(v); if (r === undefined) neuf.set(v, r = neuf.size); idx[i * 3 + k] = r; } });
    const n = neuf.size, o: Geo = { n, pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), uv: new Float32Array(n * 2), tint: new Uint8Array(n * 4), mat: new Uint8Array(n * 4), usu: new Uint8Array(n * 4), idx, verre: null };
    for (const [v, r] of neuf) { o.pos.set(g.pos.subarray(v * 3, v * 3 + 3), r * 3); o.nor.set(g.nor.subarray(v * 4, v * 4 + 4), r * 4); o.uv.set(g.uv.subarray(v * 2, v * 2 + 2), r * 2); o.tint.set(M.tint, r * 4); o.mat.set(g.mat.subarray(v * 4, v * 4 + 4), r * 4); o.usu.set(g.usu.subarray(v * 4, v * 4 + 4), r * 4); } return o;
  }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], tint: number[] = [], mat: number[] = [], usu: number[] = [], idx: number[] = [];
  for (const c of L) {
    const d = c.hi.map((h, e) => h - c.lo[e]!), S = [d[1]! * d[2]!, d[0]! * d[2]!, d[0]! * d[1]!], M = moyenne(g, c.t), max = Math.max(...S); M.usu[1] = g.usu[g.idx[c.t[0]!]! * 4 + 1]!; // genre : une étiquette, pas une moyenne
    for (const [e, s] of FACES) { if (S[e]! < max * 0.15) continue; const a = (e + 1) % 3, b = (e + 2) % 3, o = pos.length / 3;
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const p = [0, 0, 0]; p[e] = s > 0 ? c.hi[e]! : c.lo[e]!; p[a] = x ? c.hi[a]! : c.lo[a]!; p[b] = y ? c.hi[b]! : c.lo[b]!; pos.push(...p); const n = [0, 0, 0, 0]; n[e] = s * 127; nor.push(...n); uv.push((e === 0 ? p[2]! : p[0]!) / 1.6, (e === 1 ? p[2]! : p[1]!) / 1.6); tint.push(...M.tint); mat.push(...M.mat); usu.push(...M.usu); }
      idx.push(...(s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => o + i)); }
  }
  return { n: pos.length / 3, pos: Float32Array.from(pos), nor: Int8Array.from(nor), uv: Float32Array.from(uv), tint: Uint8Array.from(tint), mat: Uint8Array.from(mat), usu: Uint8Array.from(usu), idx: Uint16Array.from(idx), verre: null };
}
