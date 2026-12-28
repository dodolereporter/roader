/** Écran tenu debout : le champ est trop étroit pour les rétroviseurs. La glace centrale, la même image que dans la cabine, descend alors en haut du pare-brise. */
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Camera, Material, Mesh, Scene } from '@babylonjs/core';

export class RetroDebout {
  private n: TransformNode | null = null; private glace: Mesh | null = null; private h = 0.15; private mat: StandardMaterial | null = null;
  constructor(private scene: Scene) {}
  private plan(nom: string, l: number, h: number, z: number) { const p = [[new Vector3(-l, h, z), new Vector3(l, h, z)], [new Vector3(-l, -h, z), new Vector3(l, -h, z)]], m = CreateRibbon(nom, { pathArray: p, uvs: [new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 0), new Vector2(1, 0)] }, this.scene); m.parent = this.n; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.receiveShadows = false; return m; }
  update(camera: Camera, g: { mat: Material; w: number; h: number } | undefined) {
    const voir = !!g && innerWidth < innerHeight; if (!voir) { this.n?.setEnabled(false); return; }
    if (!this.n) {
      this.n = new TransformNode('retro-debout', this.scene); this.mat = new StandardMaterial('retro-debout', this.scene); this.mat.disableLighting = true; this.mat.emissiveColor = new Color3(0.012, 0.016, 0.015); this.mat.diffuseColor = this.mat.specularColor = Color3.Black(); this.mat.backFaceCulling = false;
      const h = this.h = 0.5 * Math.max(0.24, g!.h / g!.w); this.glace = this.plan('glace-debout', 0.5, h, 0); this.plan('retro-debout-cadre', 0.525, h + 0.025, 0.02).material = this.mat;
    }
    const d = 0.4, t = Math.tan(camera.fov / 2) * d, l = 2 * t * (innerWidth / innerHeight) * 0.7; this.n.parent = camera; this.n.setEnabled(true); this.glace!.material = g!.mat; this.n.scaling.setAll(l); this.n.position.set(0, t * (1 - 2 * 0.16) - l * this.h, d); // juste sous le bandeau de route
  }
  dispose() { this.n?.dispose(); this.mat?.dispose(); this.n = null; }
}
