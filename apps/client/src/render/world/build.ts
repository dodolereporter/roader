/** Assembleur de géométrie statique : tout le bâti partage un seul matériau, la matière est portée par les sommets. */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import { WORLD_LAYER } from './air.ts';
import { flip, Geometrie } from './geometrie.ts';

export { flip, hex, type Skin, type V3 } from './geometrie.ts';
export class Builder extends Geometrie {
  mesh(name: string, scene: Scene, mat: Material): Mesh {
    const m = new Mesh(name, scene), v = new VertexData(); v.positions = this.pos; v.normals = this.nor; v.uvs = this.uv; v.indices = flip(this.idx); v.applyToMesh(m); const e = scene.getEngine();
    m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(this.tint), 'tint', { stride: 3, size: 3 })); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(this.data), 'tdata', { stride: 4, size: 4 }));
    m.material = mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; m.metadata = { pick: { t: 'sol' } }; return m;
  }
}
