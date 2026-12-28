/** Petits papiers pliés sous l'essuie-glace d'un convoi garé : on voit de loin qu'on y a laissé un mot. */
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

const TONS = ['#f1e6c8', '#e6ecec', '#efdcc2'];
export class Mots {
  pose = new Map<string, Mesh[]>(); private mats: PBRMaterial[] = [];
  /** Le pied du pare-brise est la charnière du capot : un papier y tient, couché sur la vitre. */
  suivre(root: TransformNode, id: string, n: number, d2: number) {
    const la = this.pose.get(id) ?? [], k = Math.min(3, n), pivot = root.getChildTransformNodes(false, (q) => q.name === 'capot')[0];
    if (la.length !== k || la.some((m) => m.isDisposed() || m.parent !== pivot?.parent)) {
      for (const m of la) if (!m.isDisposed()) m.dispose(); if (!k || !pivot) { this.pose.delete(id); return; }
      const s = root.getScene(); if (!this.mats.length) this.mats = TONS.map((c, i) => { const m = new PBRMaterial('mot ' + i, s); m.albedoColor = Color3.FromHexString(c).toLinearSpace(); m.metallic = 0; m.roughness = 0.9; return m; });
      this.pose.set(id, Array.from({ length: k }, (_, i) => { const m = CreateBox('mot', { width: 0.15, height: 0.002, depth: 0.1 }, s); m.material = this.mats[i]!; m.parent = pivot.parent; m.position.set(pivot.position.x - 0.42 + i * 0.19, pivot.position.y + 0.075, pivot.position.z - 0.03); m.rotation.set(0.62, 0.12 - i * 0.16, 0); m.isPickable = false; m.receiveShadows = true; return m; }));
    }
    for (const m of this.pose.get(id) ?? []) m.setEnabled(d2 < 900);
  }
}
