/** Pluie : traits instanciés dans une boîte repliée autour de l'œil ; rien ne tombe sous les abris déclarés. */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER, worldMaterial } from './air.ts';
export class Rain {
  private mesh: Mesh; private n = 0;
  constructor(scene: Scene, air: Air, q: Quality) {
    const N = 9000, p = new Float32Array(N * 12), t = new Float32Array(N * 12), u = new Float32Array(N * 8), nor = new Float32Array(N * 12), idx = new Uint32Array(N * 6);
    for (let i = 0; i < N; i++) { const a = [Math.random(), Math.random(), Math.random()], r = [Math.random(), (i % 1500) / 1500, 0]; for (let k = 0; k < 4; k++) { p.set(a, (i * 4 + k) * 3); t.set(r, (i * 4 + k) * 3); nor[(i * 4 + k) * 3 + 1] = 1; u[(i * 4 + k) * 2] = k & 1; u[(i * 4 + k) * 2 + 1] = k >> 1; } idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); }
    const m = this.mesh = new Mesh('pluie', scene), v = new VertexData(); v.positions = p; v.normals = nor; v.uvs = u; v.indices = idx; v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), t, 'tint', { stride: 3, size: 3 }));
    const mat = worldMaterial('pluie', scene, air, 'RAIN'); mat.backFaceCulling = false; mat.disableDepthWrite = true; m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alphaIndex = 1000; m.setEnabled(false); this.setQuality(q);
  }
  setQuality(q: Quality) { this.n = q === 'haut' ? 9000 : q === 'moyen' ? 5500 : 2500; this.mesh.subMeshes[0]!.indexCount = this.n * 6; }
  update(rain: number, sheltered: boolean) { this.mesh.setEnabled(rain > 0.02 && !sheltered); }
  dispose() { this.mesh.dispose(); }
}
