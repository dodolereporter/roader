/**
 * Trajets pour le GPS et la carte, en trois temps, pour ne jamais bâtir tout le chemin d'un coup : le plan (suite de cantons, sans géométrie), puis
 * les tronçons demandés un par un, enfin l'accès entre un lieu quelconque et le pôle de son canton. Coordonnées du monde.
 */
import type { Classe } from './atlas.ts';
import type { Route } from './chemin.ts';
import type { MondeGen } from './monde.ts';
import { Tas } from './maths.ts';

export type Pt = [number, number];
export type Allure = 'court' | 'rapide' | 'tranquille';
/** Étapes : cantons traversés et leur centre, assez justes pour un trait sur la carte générale. Longueur et durée estimées. */
export interface PlanTrajet { etapes: { i: number; j: number; x: number; z: number }[]; classes: Classe[]; long: number; minutes: number }
/** Chaussée d'un pôle au suivant, dans le sens de la marche, bretelles de l'échangeur d'arrivée comprises. */
export interface Troncon { points: Pt[]; long: number; minutes: number; classe: Classe; route: string }
const ALLURE = [1, 42, 62, 80, 108], POIDS: Record<Allure, number[]> = { court: [1, 1, 1, 1, 1], rapide: ALLURE.map((v) => 60 / v), tranquille: [1, 1, 1.05, 1.9, 6] };
/** Longueur de chaussée pour un mètre à vol d'oiseau entre deux centres, relevée sur 2 700 km. */
const DETOUR = 1.015;
const d2 = (a: Pt, b: Pt) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
const longueur = (p: Pt[]) => { let l = 0; for (let k = 1; k < p.length; k++) l += Math.sqrt(d2(p[k - 1]!, p[k]!)); return l; };
const pts = (r: Route): Pt[] => r.samples.map((s) => [s.x, s.z]);
const proche = (l: Pt[], q: Pt) => { let b = 0; for (let k = 1; k < l.length; k++) if (d2(l[k]!, q) < d2(l[b]!, q)) b = k; return b; };

export function planTrajet(m: MondeGen, a: Pt, b: Pt, mode: Allure = 'court', limite = 200000): PlanTrajet | null {
  const A = m.atlas, W = POIDS[mode], wm = Math.min(...W.slice(1)), M = A.m, h = A.h, id = (i: number, j: number) => (j + h) * M + i + h, but = id(b[0], b[1]), dist = new Map<number, number>([[id(a[0], a[1]), 0]]), prev = new Map<number, number>(), clos = new Set<number>(), t = new Tas(), fin = A.centre(b[0], b[1]);
  const vol = (i: number, j: number) => Math.sqrt(d2(A.centre(i, j) as Pt, fin as Pt)) * wm; t.pousser(vol(a[0], a[1]), id(a[0], a[1])); let n = 0;
  while (t.n) {
    const u = t.tirer(); if (u === but) break; if (clos.has(u)) continue; clos.add(u); if (++n > limite) return null; const i = u % M - h, j = Math.floor(u / M) - h, r = A.routes(i, j), p = A.centre(i, j) as Pt, du = dist.get(u)!;
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, z], k) => { if (!r[k]) return; const v = id(i + x!, j + z!), nd = du + Math.sqrt(d2(A.centre(i + x!, j + z!) as Pt, p)) * W[A.classe(i + Math.min(0, x!), j + Math.min(0, z!), x ? 0 : 1)]!; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); t.pousser(nd + vol(i + x!, j + z!), v); } });
  }
  if (!dist.has(but)) return null; const s: number[] = []; for (let u: number | undefined = but; u !== undefined; u = prev.get(u)) s.push(u); s.reverse();
  const etapes = s.map((u) => { const i = u % M - h, j = Math.floor(u / M) - h, [x, z] = A.centre(i, j) as Pt; return { i, j, x, z }; }), classes: Classe[] = []; let long = 0, minutes = 0;
  for (let k = 1; k < etapes.length; k++) { const p = etapes[k - 1]!, q = etapes[k]!, c = A.classe(Math.min(p.i, q.i), Math.min(p.j, q.j), p.i === q.i ? 1 : 0), l = Math.sqrt(d2([p.x, p.z], [q.x, q.z])) * DETOUR; classes.push(c); long += l; minutes += l / 1000 / ALLURE[c]! * 60; }
  return { etapes, classes, long, minutes };
}

/** Joint deux tracés sans aller-retour : coupe la fin de `a` et le début de `b` là où ils se rejoignent d'abord. */
export function raccorder(a: Pt[], b: Pt[], ecart = 9): Pt[] {
  if (!a.length || !b.length) return [...a, ...b]; let ia = a.length - 1, ib = proche(b, a[ia]!);
  const loin = Math.min(b.length, 1500), e2 = ecart * ecart; for (let k = 0; k < a.length; k++) { let f = -1; for (let q = 0; q < loin; q++) if (d2(a[k]!, b[q]!) < e2) f = q; if (f >= 0) { ia = k; ib = f; break; } }
  return [...a.slice(0, ia + 1), ...b.slice(ib)];
}

/** Tronçon `k` du plan (de l'étape k à l'étape k + 1). */
export function tronconTrajet(m: MondeGen, plan: PlanTrajet, k: number): Troncon | null {
  const p = plan.etapes[k], q = plan.etapes[k + 1], s = plan.etapes[k + 2]; if (!p || !q) return null; const r = m.itineraire([p.i, p.j], s ? [s.i, s.j] : [q.i, q.j], 'court', 60000, s ? [[p.i, p.j], [q.i, q.j], [s.i, s.j]] : [[p.i, p.j], [q.i, q.j]])!;
  const route = (a: typeof p, b: typeof p) => { const e = m.R.arete(Math.min(a.i, b.i), Math.min(a.j, b.j), a.i === b.i ? 1 : 0)!.r, l = pts(e); return a.i < b.i || a.j < b.j ? l : l.reverse(); };
  let l = route(p, q); const ids = r.bretelles[0]?.ids; if (ids?.length && s) { const c = m.canton(q.i, q.j); for (const id of ids) { const b = c.routes.find((o) => o.id === id); if (b) l = suivre(l, pts(b)); } }
  const long = longueur(l), classe = plan.classes[k]!; return { points: l, long, minutes: long / 1000 / ALLURE[classe]! * 60, classe, route: r.routes[0]!.id };
}
/** Quitte `a` pour `b`, pris dans le sens où il commence au plus près de `a`. */
function suivre(a: Pt[], b: Pt[]): Pt[] { const i0 = proche(a, b[0]!), i1 = proche(a, b[b.length - 1]!); if (d2(a[i1]!, b[b.length - 1]!) < d2(a[i0]!, b[0]!)) { b.reverse(); return [...a.slice(0, i1 + 1), ...b]; } return [...a.slice(0, i0 + 1), ...b]; }

/** D'un point au pôle de son canton par les routes : le premier point est sur la chaussée la plus proche. `null` si rien n'y mène. */
export function accesTrajet(m: MondeGen, x: number, z: number): { i: number; j: number; points: Pt[]; long: number; /** mètres hors route jusqu'au premier point */ horsRoute: number } | null {
  const [i, j] = m.coordsCanton(x, z), c = m.canton(i, j), N: Pt[] = [], voisins: [number, number][][] = [], de: number[] = [], lie = (a: number, b: number) => { const w = Math.sqrt(d2(N[a]!, N[b]!)); voisins[a]!.push([b, w]); voisins[b]!.push([a, w]); };
  c.routes.forEach((r, n) => { const l = pts(r); for (let k = 0; k < l.length; k++) { if (k % 3 && k !== l.length - 1) continue; N.push(l[k]!); voisins.push([]); de.push(n); if (k) lie(N.length - 2, N.length - 1); } });
  // chaque bout de route rejoint la chaussée qu'il touche
  c.routes.forEach((r, n) => { for (const q of [r.samples[0]!, r.samples[r.samples.length - 1]!]) { const e: Pt = [q.x, q.z]; let moi = -1, b = 1e9; for (let k = 0; k < N.length; k++) if (de[k] === n && d2(N[k]!, e) < b) { b = d2(N[k]!, e); moi = k; } const vu = new Map<number, number>(); for (let k = 0; k < N.length; k++) { const f = de[k]!, lim = r.half + c.routes[f]!.half + 5; if (f !== n && d2(N[k]!, e) < lim * lim && !(vu.has(f) && d2(N[vu.get(f)!]!, e) <= d2(N[k]!, e))) vu.set(f, k); } for (const k of vu.values()) lie(moi, k); } });
  if (!N.length) return null; const dep = proche(N, [x, z]), fin = proche(N, [c.pole.x, c.pole.z]), D = new Float64Array(N.length).fill(Infinity), P = new Int32Array(N.length).fill(-1), t = new Tas(); D[dep] = 0; t.pousser(0, dep);
  while (t.n) { const u = t.tirer(), du = t.cout; if (du > D[u]!) continue; if (u === fin) break; for (const [v, w] of voisins[u]!) if (du + w < D[v]!) { D[v] = du + w; P[v] = u; t.pousser(du + w, v); } }
  if (D[fin] === Infinity) return null; const points: Pt[] = []; for (let u = fin; u >= 0; u = P[u]!) points.push(N[u]!); return { i, j, points: points.reverse(), long: D[fin]!, horsRoute: Math.sqrt(d2(N[dep]!, [x, z])) };
}
