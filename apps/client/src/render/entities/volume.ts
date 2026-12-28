/** Volume d'ombre : les sommets voisins sont fondus dans une grille, les triangles aplatis disparaissent. Sert aux cartes d'ombre seulement, jamais à l'image. */
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Matrix, Scene } from '@babylonjs/core';
import type { Etapes } from './geo.ts';

/** Côté d'une case, en mètres : plus fin qu'un point d'ombre à quelques mètres, plus large que l'épaisseur d'une tôle. */
export const CASE = 0.06;
export interface Tole { P: ArrayLike<number>; N: ArrayLike<number>; I: ArrayLike<number>; M: ArrayLike<number> }
export function* fondre(l: Tole[], pas = CASE): Etapes<{ pos: number[]; nor: number[]; idx: number[] }> {
  const cases = new Map<number, number>(), som: number[] = [], n: number[] = [], idx: number[] = [], vus = new Set<string>(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], ou: Int32Array[] = [];
  for (const { P, I, M } of l) {
    const a = new Int32Array(P.length / 3); ou.push(a);
    for (let i = 0; i < a.length; i++) {
      if (i % 4000 === 3999) yield; const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, q = [0, 1, 2].map((k) => M[k]! * x + M[k + 4]! * y + M[k + 8]! * z + M[k + 12]!) as [number, number, number], [X, Y, Z] = q.map((v) => Math.round(v / pas) + 512) as [number, number, number];
      const k = (X * 1024 + Y) * 1024 + Z; let c = cases.get(k); if (c === undefined) { cases.set(k, c = n.length); n.push(0); som.push(0, 0, 0); } a[i] = c; n[c] = n[c]! + 1; for (const j of [0, 1, 2] as const) { som[c * 3 + j] = som[c * 3 + j]! + q[j]; lo[j] = Math.min(lo[j]!, q[j]); hi[j] = Math.max(hi[j]!, q[j]); }
    }
    // un triangle vu des deux côtés ne compte qu'une fois : la matière d'ombre dessine les deux faces
    for (let i = 0; i < I.length; i += 3) { if (i % 9000 === 8997) yield; const u = a[I[i]!]!, v = a[I[i + 1]!]!, w = a[I[i + 2]!]!; if (u === v || v === w || u === w) continue; const c = [u, v, w].sort((p, q) => p - q).join(); if (vus.has(c)) continue; vus.add(c); idx.push(u, v, w); }
  }
  // normales vers l'extérieur seulement : les deux faces d'une tôle s'annuleraient, et le générateur d'ombre s'en sert pour rentrer un peu le volume
  const pos = som.map((v, i) => v / n[(i / 3) | 0]!), nor = pos.map((v, i) => (v - (lo[i % 3]! + hi[i % 3]!) / 2) * 1e-3);
  for (const [t, { N, M }] of l.entries()) for (let i = 0, a = ou[t]!; i < a.length; i++) { if (i % 6000 === 5999) yield; const c = a[i]! * 3, x = N[i * 3]!, y = N[i * 3 + 1]!, z = N[i * 3 + 2]!, q = [0, 1, 2].map((k) => M[k]! * x + M[k + 4]! * y + M[k + 8]! * z); if (q.reduce((s, v, k) => s + v * (pos[c + k]! - (lo[k]! + hi[k]!) / 2), 0) > 0) for (const k of [0, 1, 2]) nor[c + k] = nor[c + k]! + q[k]!; }
  for (let i = 0; i < nor.length; i += 3) { const d = Math.hypot(nor[i]!, nor[i + 1]!, nor[i + 2]!) || 1; for (const k of [0, 1, 2]) nor[i + k] = nor[i + k]! / d; }
  return { pos, nor, idx };
}
/** Zone d'ombre réservée : vrai, la première seulement (pièces détaillées) ; faux, les suivantes (volume simplifié). Sans entrée : toutes. */
export const PROCHE = new WeakMap<object, boolean>();
const matieres = new WeakMap<Scene, StandardMaterial>();
const matiere = (s: Scene) => { let m = matieres.get(s); if (!m) { m = new StandardMaterial('ombre', s); m.backFaceCulling = false; m.disableLighting = true; matieres.set(s, m); } return m; };
/** Porteur d'ombre invisible : calque 0 et `isVisible` faux, le décor le montre le temps de la carte (voir world/index.ts). */
export function* volume(scene: Scene, l: { m: Mesh; M: Matrix }[]): Etapes<Mesh | null> {
  const { pos, nor, idx } = yield* fondre(l.map(({ m, M }) => ({ P: m.getVerticesData('position')!, N: m.getVerticesData('normal')!, I: m.getIndices()!, M: M.m }))); if (!idx.length) return null;
  const m = new Mesh('ombre', scene), v = new VertexData(); v.positions = pos; v.normals = nor; v.indices = idx; v.applyToMesh(m); m.material = matiere(scene); m.isPickable = false; m.isVisible = false; m.layerMask = 0; m.receiveShadows = false; m.doNotSyncBoundingInfo = false; m.cullingStrategy = 1; return m;
}
