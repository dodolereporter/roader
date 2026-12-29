/** Place marquée pour ce que l'on livre : quatre plots et un cadre à la craie, vus de la seule équipe du travail. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { PlaceTravail, Vec3 } from '@roader/content';
import { surfaceY } from '@roader/world';

const VUE = 260, LARGE = 0.12, PAS = 0.6;
export class Depots {
  private vus = new Map<string, { cle: string; m: Mesh[] }>(); private craie: PBRMaterial | null = null; private plot: Mesh | null = null;
  constructor(private scene: Scene) {}
  private mat(n: string) { const m = new PBRMaterial(n, this.scene); m.metallic = 0; m.maxSimultaneousLights = 4; return m; }
  private matCraie() {
    if (this.craie) return this.craie; const t = new DynamicTexture('craie', { width: 256, height: 64 }, this.scene, true), g = t.getContext() as CanvasRenderingContext2D; g.clearRect(0, 0, 256, 64); g.fillStyle = '#e4dfd0'; g.fillRect(0, 6, 256, 52); let n = 7; const u = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + u() * 0.6})`; g.fillRect(u() * 256, u() * 64, 1 + u() * 7, 1 + u() * 4); } t.hasAlpha = true; t.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; t.update(true);
    const m = this.craie = this.mat('craie'); m.albedoTexture = t; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.roughness = 0.9; m.disableDepthWrite = true; m.backFaceCulling = false; m.useRadianceOverAlpha = m.useSpecularOverAlpha = false; m.zOffset = -3; m.zOffsetUnits = -24; return m;
  }
  /** Un plot de chantier : embase, cône, bande claire. Un seul maillage, repris par chaque place. */
  private modele() {
    if (this.plot) return this.plot; const t = new DynamicTexture('plot', { width: 8, height: 128 }, this.scene, true), g = t.getContext() as CanvasRenderingContext2D; g.fillStyle = '#c9481f'; g.fillRect(0, 0, 8, 128); g.fillStyle = '#e9e6dc'; g.fillRect(0, 34, 8, 26); g.fillRect(0, 74, 8, 16); t.update(true); const m = this.mat('plot'); m.albedoTexture = t; m.roughness = 0.55;
    const c = CreateLathe('plot', { shape: [[0.145, 0.03], [0.135, 0.05], [0.032, 0.5], [0.026, 0.515], [0, 0.518]].map(([x, y]) => new Vector3(x!, y!, 0)), tessellation: 20 }, this.scene), b = CreateBox('embase', { width: 0.36, height: 0.035, depth: 0.36 }, this.scene); b.position.y = 0.0175; const uv = b.getVerticesData('uv')!; for (let i = 0; i < uv.length; i += 2) { uv[i] = 0.5; uv[i + 1] = 0.02; } b.setVerticesData('uv', uv);
    // hauteur du plot en ordonnée de la texture, quelle que soit celle du tour
    const p = c.getVerticesData('position')!, w = c.getVerticesData('uv')!; for (let i = 0; i < w.length / 2; i++) { w[i * 2] = 0.5; w[i * 2 + 1] = p[i * 3 + 1]! / 0.52; } c.setVerticesData('uv', w);
    const q = this.plot = Mesh.MergeMeshes([c, b], true)!; q.name = 'plot'; q.material = m; m.backFaceCulling = false; q.isPickable = false; q.setEnabled(false); return q;
  }
  /** `oeil` : rien ne se dessine au loin. Le sol est relu tant qu'il se charge. */
  montrer(l: readonly PlaceTravail[], oeil: Vec3) {
    const la = new Set<string>(); for (const p of l) {
      if (Math.hypot(p.p[0] - oeil[0], p.p[2] - oeil[2]) > VUE) continue; la.add(p.id); const s = Math.sin(p.yaw), c = Math.cos(p.yaw), au = (x: number, z: number): Vec3 => { const X = p.p[0] + x * c + z * s, Z = p.p[2] - x * s + z * c; return [X, surfaceY(X, Z), Z]; }, coins = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [a * p.hx, b * p.hz] as const), y = coins.map(([x, z]) => au(x, z)[1].toFixed(2)), cle = [p.p.join(), p.yaw, p.hx, p.hz, ...y].join('|');
      const v = this.vus.get(p.id); if (v?.cle === cle) continue; if (v) for (const m of v.m) m.dispose(); const m: Mesh[] = [];
      for (const [x, z] of coins) { const q = this.modele().clone('plot ' + p.id); q.setEnabled(true); q.position.set(...au(x, z)); q.rotation.y = p.yaw; q.receiveShadows = true; q.freezeWorldMatrix(); m.push(q); }
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; coins.forEach(([x0, z0], i) => { const [x1, z1] = coins[(i + 1) % 4]!, L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, n = Math.ceil((L - 0.6) / PAS); for (let k = 0; k <= n; k++) { const d = 0.3 + (L - 0.6) * k / n, b = pos.length / 3; for (const e of [-1, 1]) { const q = au(x0 + dx * d - dz * e * LARGE / 2, z0 + dz * d + dx * e * LARGE / 2); pos.push(q[0], q[1] + 0.014, q[2]); nor.push(0, 1, 0); uv.push(d / 0.5, (e + 1) / 2); } if (k < n) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
      const f = new Mesh('craie ' + p.id, this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.indices = idx; d.applyToMesh(f); f.material = this.matCraie(); f.receiveShadows = true; f.isPickable = false; f.freezeWorldMatrix(); m.push(f); this.vus.set(p.id, { cle, m });
    }
    for (const [k, v] of this.vus) if (!la.has(k)) { for (const m of v.m) m.dispose(); this.vus.delete(k); }
  }
}
