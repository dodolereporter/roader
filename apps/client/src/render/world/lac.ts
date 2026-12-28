/** Lac : surface unique, fond relevé dans une texture à la maille du relief, reflet plan des rives en qualité haute. */
import { FERRY } from '@roader/world';
import { Constants } from '@babylonjs/core/Engines/constants';
import '@babylonjs/core/Materials/Textures/mirrorTexture';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { ToHalfFloat } from '@babylonjs/core/Misc/textureTools';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER, worldMaterial } from './air.ts';
import type { Pool } from './pool.ts';
import type { Req } from './sol.ts';
void FERRY;
const X0 = -704, Z0 = -2560, WX = 1408, WZ = 4864;
export class Lake {
  mesh: Mesh; mirror: MirrorTexture | null = null; loaded = false;
  constructor(private scene: Scene, private air: Air, pool: Pool, q: Quality) {
    const m = this.mesh = new Mesh('lac', scene), v = new VertexData(), nx = 8, nz = 28, p: number[] = [], n: number[] = [], i: number[] = [];
    for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { p.push(X0 + (WX * a) / nx, 0, Z0 + (WZ * b) / nz); n.push(0, 1, 0); if (a && b) { const k = b * (nx + 1) + a; i.push(k - nx - 2, k - 1, k - nx - 1, k - nx - 1, k - 1, k); } }
    v.positions = p; v.normals = n; v.indices = i; v.applyToMesh(m); m.layerMask |= WORLD_LAYER; m.isPickable = false; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true;
    const mat = worldMaterial('eau', scene, air, 'WATER'); mat.backFaceCulling = false; mat.disableDepthWrite = true; m.material = mat; m.alphaIndex = 0; m.setEnabled(false);
    const load = (st: number, prio: number, ok: () => void) => { const w = WX / st + 1, h = WZ / st + 1; pool.ask<Extract<Req, { t: 'lac' }>>({ t: 'lac', x: X0, z: Z0, w, h, st }, () => prio, (r) => { if (r.t !== 'lac') return; const f = Uint16Array.from(r.d, ToHalfFloat), t = new RawTexture(f, w, h, Constants.TEXTUREFORMAT_R, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.name = 'fond du lac';
      const old = air.depthTex; air.depthTex = t; air.depth = [X0 - st / 2, Z0 - st / 2, 1 / (WX + st), 1 / (WZ + st)]; old?.dispose(); m.setEnabled(true); this.loaded = true; ok(); }); };
    load(16, -50, () => load(4, 1.1, () => {})); this.setQuality(q);
  }
  setQuality(q: Quality) {
    if (q === 'haut' && !this.mirror) { const e = this.scene.getEngine(), t = this.mirror = new MirrorTexture('reflet du lac', { ratio: 0.5 }, this.scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_HALF_FLOAT } as never); void e; t.mirrorPlane = new Plane(0, -1, 0, 0.02); t.clearColor = new Color4(0, 0, 0, 0); t.renderList = []; this.air.mirror = t; t.ignoreCameraViewport = true; }
    if (q !== 'haut' && this.mirror) { const i = this.scene.customRenderTargets.indexOf(this.mirror); if (i >= 0) this.scene.customRenderTargets.splice(i, 1); this.mirror.dispose(); this.mirror = null; this.air.mirror = null; }
  }
  private kept: AbstractMesh[] = []; private planes = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0));
  /** Ne calcule le reflet que si la caméra survole ou borde le lac ; `list` donne ce qui s'y reflète. */
  update(eyeY: number, visible: boolean, list: AbstractMesh[]) {
    const e = this.scene.getEngine(); this.air.screen = [e.getRenderWidth(), e.getRenderHeight(), this.mirror && visible ? 1 : 0, visible && eyeY < 0 ? 0.02 - eyeY : 0]; if (!this.mirror) return;
    this.mirror.renderList = list; // Babylon ne trie pas la liste d'un reflet : on garde ce dont l'image inversée est dans le champ
    this.mirror.getCustomRenderList ??= (_k, all, n) => { const cam = this.scene.activeCamera, out = this.kept; if (!cam || !all) return null; out.length = 0; Frustum.GetPlanesToRef(cam.getTransformationMatrix(), this.planes);
      for (let i = 0; i < n; i++) { const m = all[i]!; if (!m.isEnabled()) continue; const b = m.getBoundingInfo().boundingSphere, c = b.centerWorld, r = b.radiusWorld; if (c.y + r < 0) continue;
        if (this.planes.every((p) => p.normal.x * c.x - p.normal.y * c.y + p.normal.z * c.z + p.d > -r)) out.push(m); } return out; };
    const c = this.scene.customRenderTargets, i = c.indexOf(this.mirror), on = visible && eyeY > 0; if (on && i < 0) c.push(this.mirror); if (!on && i >= 0) c.splice(i, 1);
  }
  dispose() { this.setQuality('bas'); this.mesh.dispose(); this.air.depthTex?.dispose(); }
}
