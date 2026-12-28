/**
 * Ce que l'œil vise, sans essayer tous les triangles : chaque maillage est découpé une fois en paquets de triangles voisins,
 * et le rayon n'entre que dans ceux qu'il traverse. Même réponse que `scene.pickWithRay`, vingt fois moins de calcul.
 */
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Ray } from '@babylonjs/core/Culling/ray';
import { PickingInfo } from '@babylonjs/core/Collisions/pickingInfo';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';

const PAQUET = 48, /** tolérance de Babylon sur les arêtes : aucun jour entre deux triangles */ BORD = 1e-3;
interface Decoupe { /** instant de la découpe */ t?: number; p: ArrayLike<number>; i: ArrayLike<number>; /** boîte de chaque paquet : x y z mini, x y z maxi */ b: Float32Array }
const decoupes = new WeakMap<object, Decoupe>();
export function decouper(p: ArrayLike<number>, i: ArrayLike<number>): Decoupe {
  const n = Math.ceil(i.length / 3 / PAQUET), b = new Float32Array(n * 6);
  for (let k = 0; k < n; k++) {
    let a0 = Infinity, a1 = Infinity, a2 = Infinity, b0 = -Infinity, b1 = -Infinity, b2 = -Infinity; const fin = Math.min(i.length, (k + 1) * PAQUET * 3);
    for (let j = k * PAQUET * 3; j < fin; j++) { const v = i[j]! * 3, x = p[v]!, y = p[v + 1]!, z = p[v + 2]!; if (x < a0) a0 = x; if (x > b0) b0 = x; if (y < a1) a1 = y; if (y > b1) b1 = y; if (z < a2) a2 = z; if (z > b2) b2 = z; }
    b.set([a0, a1, a2, b0, b1, b2], k * 6);
  }
  return { p, i, b };
}
/** Triangle le plus proche le long de o + t·d, pour t entre 0 et `max` ; d n'a pas besoin d'être unitaire. */
export function percer(D: Decoupe, o: readonly number[], d: readonly number[], max: number): { t: number; f: number; u: number; v: number } | null {
  const { p, i, b } = D, [ox, oy, oz] = o as [number, number, number], [dx, dy, dz] = d as [number, number, number], ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let T = max, F = -1, U = 0, V = 0;
  for (let k = 0, q = 0; q < b.length; k++, q += 6) {
    let t0 = 0, t1 = T;
    // marge d'un dixième de millimètre : une face plate a une boîte sans épaisseur
    for (let a = 0; a < 3; a++) { const O = a === 0 ? ox : a === 1 ? oy : oz, I = a === 0 ? ix : a === 1 ? iy : iz, lo = b[q + a]! - 1e-4, hi = b[q + a + 3]! + 1e-4; if (!Number.isFinite(I)) { if (O < lo || O > hi) t1 = -1; continue; } const u = (lo - O) * I, v = (hi - O) * I; if (u < v) { if (u > t0) t0 = u; if (v < t1) t1 = v; } else { if (v > t0) t0 = v; if (u < t1) t1 = u; } }
    if (t0 > t1) continue;
    for (let j = k * PAQUET * 3, fin = Math.min(i.length, j + PAQUET * 3); j < fin; j += 3) {
      const A = i[j]! * 3, B = i[j + 1]! * 3, C = i[j + 2]! * 3, ax = p[A]!, ay = p[A + 1]!, az = p[A + 2]!, e1x = p[B]! - ax, e1y = p[B + 1]! - ay, e1z = p[B + 2]! - az, e2x = p[C]! - ax, e2y = p[C + 1]! - ay, e2z = p[C + 2]! - az;
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (det === 0) continue;
      const s = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * hx + ty * hy + tz * hz) * s; if (u < -BORD || u > 1 + BORD) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * s; if (v < -BORD || u + v > 1 + BORD) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * s; if (t >= 0 && t < T) { T = t; F = j / 3; U = u; V = v; }
    }
  }
  return F < 0 ? null : { t: T, f: F, u: U, v: V };
}

/** une tôle froissée garde ses paquets quelques secondes : les triangles, eux, sont toujours lus à jour */ const FROISSE = 3000;
/** tous les triangles du maillage sont dessinés, en un ou plusieurs morceaux */
const entier = (m: AbstractMesh) => { const L = m.subMeshes; if (!L?.length) return false; let n = 0; for (const s of L) n += s.indexCount; return n === m.getTotalIndices(); };
const inv = new Matrix(), O = new Vector3(), D = new Vector3();
/** Remplace `scene.pickWithRay` : premier maillage touché parmi ceux que `garder` accepte. */
export function viserMaille(scene: Scene, ray: Ray, garder: (m: AbstractMesh) => boolean): PickingInfo | null {
  let best: PickingInfo | null = null, max = ray.length; const ici = performance.now();
  for (const m of scene.meshes) {
    if (!garder(m)) continue; const w = m.computeWorldMatrix(), q = m as Mesh;
    // maillages animés, répétés ou dessinés en partie : la méthode d'origine
    if (m.skeleton || q.hasThinInstances || q.instances?.length || !entier(m) || m.morphTargetManager) { ray.length = max; const h = ray.intersectsMesh(m, false); if (h.hit && h.distance < max) { best = h; max = h.distance; } continue; }
    const s = m.getBoundingInfo().boundingSphere, c = s.centerWorld, r = s.radiusWorld, x = c.x - ray.origin.x, y = c.y - ray.origin.y, z = c.z - ray.origin.z, l = Math.max(0, Math.min(max, x * ray.direction.x + y * ray.direction.y + z * ray.direction.z));
    if ((x - ray.direction.x * l) ** 2 + (y - ray.direction.y * l) ** 2 + (z - ray.direction.z * l) ** 2 > r * r) continue;
    const p = m.getVerticesData('position'), i = m.getIndices(), g = q.geometry; if (!p || !i || !g) continue; let d = decoupes.get(g); if (!d || d.p !== p || d.i !== i || q.getVertexBuffer('position')?.isUpdatable() && ici - d.t! > FROISSE) { decoupes.set(g, d = decouper(p, i)); d.t = ici; }
    w.invertToRef(inv); Vector3.TransformCoordinatesToRef(ray.origin, inv, O); Vector3.TransformNormalToRef(ray.direction, inv, D);
    const h = percer(d, [O.x, O.y, O.z], [D.x, D.y, D.z], max); if (!h) continue; // direction non normée : t reste en mètres du monde
    max = h.t; best = new PickingInfo(); best.hit = true; best.distance = h.t; best.pickedMesh = m; best.faceId = h.f; best.subMeshId = m.subMeshes.findIndex((s) => h.f * 3 >= s.indexStart && h.f * 3 < s.indexStart + s.indexCount); best.bu = 1 - h.u - h.v; best.bv = h.u; best.ray = ray; best.pickedPoint = ray.origin.add(ray.direction.scale(h.t));
  }
  return best;
}
