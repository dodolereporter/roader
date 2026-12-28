/** Lignes d'alignement, le temps d'une pose : de fines baguettes dans le monde, sur les bords qui coïncident. */
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import type { Mesh, PBRMaterial, Scene } from '@babylonjs/core';
import type { Vec3 } from '@roader/content';

const MAX = 6, X = new Vector3(1, 0, 0), D = new Vector3(), Q = new Quaternion();
export class Lignes {
  private l: Mesh[] = []; private m: PBRMaterial | null = null; private n = 0;
  constructor(private scene: Scene, private modele: PBRMaterial) {}
  montrer(t: readonly (readonly [Vec3, Vec3])[], oeil: Vector3) {
    if (!t.length && !this.n) return;
    if (!this.m) { this.m = this.modele.clone('reperes-pose')!; this.m.alpha = 0.9; this.m.zOffset = -3; this.m.disableDepthWrite = true; }
    this.n = Math.min(MAX, t.length);
    for (let i = 0; i < this.n; i++) {
      const [a, b] = t[i]!, m = this.l[i] ??= this.baguette(); D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const long = D.length(); if (long < 1e-3) { m.setEnabled(false); continue; }
      m.setEnabled(true); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const e = Math.max(0.004, Math.min(0.012, Vector3.Distance(oeil, m.position) * 0.0024)); m.scaling.set(long, e, e); Quaternion.FromUnitVectorsToRef(X, D.scaleInPlace(1 / long), Q); m.rotationQuaternion!.copyFrom(Q);
    }
    for (let i = this.n; i < this.l.length; i++) this.l[i]!.setEnabled(false);
  }
  /** Même éclat de jour comme de nuit. */
  regler(k: number) { this.m?.emissiveColor.copyFrom(new Color3(1 * k, 0.82 * k, 0.42 * k)); }
  private baguette(): Mesh { const m = CreateBox('repere-pose', { size: 1 }, this.scene); m.material = this.m; m.isPickable = false; m.receiveShadows = false; m.alwaysSelectAsActiveMesh = true; m.rotationQuaternion = new Quaternion(); return m; }
  dispose() { for (const m of this.l) m.dispose(); this.m?.dispose(); }
}
