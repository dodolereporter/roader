/**
 * Ressemblance de deux lieux, de 0 (rien en commun) à 1 (le même) : formes bâties, matières, sol, objets, stationnement. Chaque lieu est
 * lu dans son propre repère, route devant, et comparé aussi à son reflet : une symétrie ne suffit pas à le rendre différent.
 */
import type { MondeGen } from './gen/monde.ts';
import type { SiteADecorer } from './gen/sites.ts';
import { planAire, revetAire } from './gen/aires.ts';
import type { HabillageLieu } from './habillage.ts';

const N = 12, CASE = 6.5, DEMI = N * CASE / 2;
export interface Empreinte { forme: Float64Array; matieres: Map<string, number>; sol: Float64Array; objets: Map<string, number>; places: Float64Array }
const caseDe = (u: number, v: number) => { const a = Math.floor((u + DEMI) / CASE), b = Math.floor((v + DEMI) / CASE); return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a; };
/** `h` : habillage du lieu en coordonnées du monde. */
export function empreinteLieu(m: MondeGen, s: SiteADecorer, h: HabillageLieu | null): Empreinte {
  const { x, z, y } = s.emprise, { lx, lz } = s.axe, R = 40, st = m.statiquesDans(x - R, z - R, x + R, z + R), o: Empreinte = { forme: new Float64Array(N * N), matieres: new Map(), sol: new Float64Array(N * N), objets: new Map(), places: new Float64Array(N * N) };
  const uv = (px: number, pz: number): [number, number] => [(px - x) * lz - (pz - z) * lx, (px - x) * lx + (pz - z) * lz], plus = (M: Map<string, number>, k: string, v: number) => M.set(k, (M.get(k) ?? 0) + v);
  for (const b of st.boxes) { const [u, v] = uv(b.x, b.z); if (u * u + v * v > 1600) continue; const S = 4 * (b.hx * b.hy + b.hz * b.hy) + 4 * b.hx * b.hz, haut = Math.max(0, b.y + b.hy - y); plus(o.matieres, b.mat, Math.min(120, S)); const n = Math.max(1, Math.ceil(b.hx / 2)), q = Math.max(1, Math.ceil(b.hz / 2)), sn = Math.sin(b.yaw), cs = Math.cos(b.yaw); for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) { const a = ((i + 0.5) / n * 2 - 1) * b.hx, d = ((j + 0.5) / q * 2 - 1) * b.hz, c = caseDe(...uv(b.x + a * cs + d * sn, b.z - a * sn + d * cs)); if (c >= 0) o.forme[c] = Math.max(o.forme[c]!, Math.min(8, haut)); } }
  for (const t of st.roofs) plus(o.matieres, 'toit ' + t.mat, Math.min(120, t.w * t.d)); for (const e of st.houses) plus(o.matieres, 'toit ' + e.toit, Math.min(120, e.w * e.d));
  for (const p of s.places) { const c = caseDe(...uv(p.x, p.z)); if (c >= 0) o.places[c]!++; }
  const p = s.role === 'aire' ? (() => { const c = m.cantonEn(x, z); return planAire(m.atlas, c.i, c.j); })() : null; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const u = (a + 0.5) * CASE - DEMI, v = (b + 0.5) * CASE - DEMI; o.sol[b * N + a] = u * u + v * v > 1500 ? 9 : p ? revetAire(p, u, v) : 0; }
  // les menus objets répétés (bornes, herbes, poteaux) comptent peu : c'est leur présence qui se remarque, pas leur nombre
  if (h) for (const e of h.objets) if (e.cle !== 'cable' && !/^(herbe|fleurs|ortie|gouttiere|compteur|applique)/.test(e.cle)) plus(o.objets, e.cle, 1); for (const [k, v] of o.objets) o.objets.set(k, Math.sqrt(v)); return o;
}
const reflet = (a: Float64Array) => { const o = new Float64Array(a.length); for (let b = 0; b < N; b++) for (let i = 0; i < N; i++) o[b * N + i] = a[b * N + N - 1 - i]!; return o; };
/** Formes égales à une case près : la grille est adoucie avant la comparaison. */
const doux = (a: Float64Array) => { const o = new Float64Array(a.length); for (let b = 0; b < N; b++) for (let i = 0; i < N; i++) { let s = 0; for (const [u, v, w] of [[0, 0, 1], [1, 0, 0.35], [-1, 0, 0.35], [0, 1, 0.35], [0, -1, 0.35]] as const) if (i + u >= 0 && i + u < N && b + v >= 0 && b + v < N) s += a[(b + v) * N + i + u]! * w; o[b * N + i] = s; } return o; };
const cosinus = (a: ArrayLike<number>, b: ArrayLike<number>) => { let p = 0, q = 0, r = 0; for (let k = 0; k < a.length; k++) { p += a[k]! * b[k]!; q += a[k]! * a[k]!; r += b[k]! * b[k]!; } return q && r ? p / Math.sqrt(q * r) : q || r ? 0 : 1; };
const jaccard = (a: Map<string, number>, b: Map<string, number>) => { let i = 0, u = 0; for (const k of new Set([...a.keys(), ...b.keys()])) { const p = a.get(k) ?? 0, q = b.get(k) ?? 0; i += Math.min(p, q); u += Math.max(p, q); } return u ? i / u : 1; };
export interface Ressemblance { total: number; forme: number; matieres: number; sol: number; objets: number; places: number }
export function ressemblance(a: Empreinte, b: Empreinte): Ressemblance {
  const cles = [...new Set([...a.matieres.keys(), ...b.matieres.keys()])], matieres = cosinus(cles.map((k) => a.matieres.get(k) ?? 0), cles.map((k) => b.matieres.get(k) ?? 0)), objets = jaccard(a.objets, b.objets); let best: Ressemblance | null = null;
  for (const r of [false, true]) { const f = r ? reflet : (e: Float64Array) => e, forme = cosinus(doux(a.forme), doux(f(b.forme))), places = cosinus(doux(a.places), doux(f(b.places))), sb = f(b.sol); let n = 0, d = 0; for (let k = 0; k < sb.length; k++) { if (a.sol[k] === 9 || sb[k] === 9) continue; n++; d += Math.min(1, Math.abs(a.sol[k]! - sb[k]!)); }
    const sol = 1 - d / Math.max(1, n), total = 0.3 * forme + 0.2 * matieres + 0.1 * sol + 0.3 * objets + 0.1 * places; if (!best || total > best.total) best = { total, forme, matieres, sol, objets, places }; } return best!;
}
