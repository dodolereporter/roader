/** Sols de cour : un voile qui épouse le terrain, plus fin près des allées. Ornières, huile et flaques viennent du greffon « COUR ». */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { distanceLigne } from '../../../../../packages/world/src/batiments/outils.ts';
import type { Plan } from '../../../../../packages/world/src/batiments/types.ts';
import { WORLD_LAYER } from '../world/air.ts';

const GENRE = { cour: 0, gravier: 1, dalle: 3, enrobe: 2 } as const, LEVEE = 0.035;
export function cour(scene: Scene, plan: Plan, sol: (x: number, z: number) => number, mat: Material): Mesh[] {
  const voies = plan.voies.filter((v) => v.genre !== 'pieton'), taches: (readonly [number, number, number])[] = [...plan.objets.filter((o) => /futs|presse|grue|benne|hangar|etagere|ferraille/.test(o.modele)).map((o) => [o.x, o.z, 4.5] as const), ...plan.epaves.map((e) => [e.x + Math.sin(e.yaw) * 1.2, e.z + Math.cos(e.yaw) * 1.2, 2.4] as const)];
  return plan.sols.map((s, i) => {
    const pas = 0.8, n = Math.max(2, Math.ceil(s.w / pas)), m = Math.max(2, Math.ceil(s.d / pas)), c = Math.cos(s.yaw), k = Math.sin(s.yaw), P: number[] = [], N: number[] = [], U: number[] = [], D: number[] = [], I: number[] = [];
    for (let j = 0; j <= m; j++) for (let a = 0; a <= n; a++) {
      const x = (a / n - 0.5) * s.w, z = (j / m - 0.5) * s.d, X = s.x + x * c + z * k, Z = s.z - x * k + z * c, h = sol(X, Z), e = 0.5; P.push(X - s.x, h + LEVEE + (s.genre === 'gravier' ? 0.012 : 0), Z - s.z); const nx = sol(X - e, Z) - sol(X + e, Z), nz = sol(X, Z - e) - sol(X, Z + e), l = Math.hypot(nx, 2 * e, nz); N.push(nx / l, 2 * e / l, nz / l); U.push(X, Z);
      let v = 12; for (const w of voies) v = Math.min(v, distanceLigne(w.pts, X, Z)); let g = 0; for (const [tx, tz, r] of taches) g = Math.max(g, 1 - Math.hypot(tx - X, tz - Z) / r); D.push(v, Math.min(s.w / 2 - Math.abs(x), s.d / 2 - Math.abs(z)), GENRE[s.genre], g);
    }
    for (let j = 0; j < m; j++) for (let a = 0; a < n; a++) { const q = j * (n + 1) + a; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const v = new VertexData(); v.positions = P; v.normals = N; v.uvs = U; v.indices = I; const o = new Mesh(`cour ${plan.id} ${i}`, scene); v.applyToMesh(o); o.setVerticesBuffer(new VertexBuffer(scene.getEngine(), D, 'tdata', { stride: 4, size: 4 }));
    o.position.set(s.x, 0, s.z); o.material = mat; o.receiveShadows = true; o.isPickable = false; o.layerMask |= WORLD_LAYER; o.alphaIndex = -20 + i; o.freezeWorldMatrix(); return o;
  });
}
