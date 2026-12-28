/** Marques peintes au sol des garages : bande à suivre jusqu'au pont élévateur, et cadre où laisser la remorque, dans le même axe. Une bande par bout de halle. */
import { halle, pontMonde, surfaceY, type Pont, GUIDE } from '@roader/world';
import { Constants } from '@babylonjs/core/Engines/constants';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { worldMaterial, type Air } from './air.ts';

const W = 512, H = 2048, L = GUIDE.z1 - GUIDE.z0, E = W / (GUIDE.hx * 2);
/** Vue de qui arrive : le pont est en haut, `r` va vers sa droite. `s` : côté d'où vient la contre-allée. */
function peindre(g: CanvasRenderingContext2D, s: 1 | -1) {
  const X = (r: number) => W / 2 + r * E, Y = (z: number) => (z - GUIDE.z0) / L * H, jaune = '#d9a51f', blanc = '#ded9cb', q = GUIDE.remorque; g.clearRect(0, 0, W, H);
  const trait = (pts: [number, number][], c: string, l: number, pas: number[] = []) => { g.strokeStyle = c; g.lineWidth = l * E; g.setLineDash(pas.map((v) => v / L * H)); g.beginPath(); pts.forEach(([r, z], i) => (i ? g.lineTo(X(r), Y(z)) : g.moveTo(X(r), Y(z)))); g.stroke(); g.setLineDash([]); };
  for (const k of [-1, 1]) trait([[k * 1.45, GUIDE.z0 + 0.1], [k * 1.45, q.z0 - 0.5]], jaune, 0.12); trait([[0, GUIDE.z0 + 0.3], [0, q.z0 - 0.5]], blanc, 0.08, [0.5, 0.5]);
  // flèches vers le pont
  const fleche = (r: number, z: number, a: number, c: string) => { g.save(); g.translate(X(r), Y(z)); g.rotate(a); g.fillStyle = c; g.beginPath(); for (const [x, y] of [[0, -0.75], [0.42, 0], [0.14, 0], [0.14, 0.7], [-0.14, 0.7], [-0.14, 0], [-0.42, 0]] as const) g.lineTo(x * E, y / L * H); g.fill(); g.restore(); };
  const mot = (t: string, z: number, h: number, c: string) => { g.save(); g.translate(X(0), Y(z)); /* lettres étirées dans l'axe, comme sur la route : on les lit en rasant */ g.scale(1, 1.5); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${h * E}px "DejaVu Sans Condensed", "Arial Narrow", sans-serif`; const m = g.measureText(t).width; if (m > 2.5 * E) g.scale(2.5 * E / m, 1); g.fillText(t, 0, 0); g.restore(); };
  fleche(-0.75, 7.2, 0, jaune); fleche(0.75, 7.2, 0, jaune); mot('PONT', 9.6, 0.62, jaune);
  // cadre de la remorque
  g.strokeStyle = blanc; g.lineWidth = 0.12 * E; g.strokeRect(X(-1.55), Y(q.z0), 3.1 * E, Y(q.z1) - Y(q.z0)); mot('REMORQUE', q.z0 + 2.2, 0.5, blanc); mot('À DÉTELER ICI', q.z0 + 3.9, 0.3, blanc);
  // depuis la contre-allée, en courbe douce
  const c = (z: number) => { const u = Math.max(0, Math.min(1, (z - q.z1) / (GUIDE.z1 - q.z1))); return s * 2.1 * u * u * (3 - 2 * u); }, zs = Array.from({ length: 15 }, (_, i) => q.z1 + 0.5 + (GUIDE.z1 - q.z1 - 0.6) * i / 14); trait(zs.map((z) => [c(z), z]), jaune, 0.14, [0.9, 0.6]);
  // peinture d'atelier : passages de roues, éclats, poussière ; tirage fixe
  let n = 7; const u = () => (n = (n * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { const r = u(); g.fillStyle = `rgba(0,0,0,${0.15 + u() * 0.6})`; g.fillRect(u() * W, u() * H, 1 + r * r * 7, 1 + u() * 9); } for (const k of [-0.86, 0.86]) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.1 + u() * 0.2})`; g.fillRect(X(k + (u() - 0.5) * 0.3), u() * H, 2 + u() * 6, 20 + u() * 60); } g.globalCompositeOperation = 'source-over';
}
export class Guidage {
  private mats: PBRMaterial[] = []; private vues = new Map<string, { m: Mesh[]; vu: number; n: number }>();
  constructor(private scene: Scene, private air: Air) {}
  private matiere(s: 1 | -1) {
    const k = s > 0 ? 1 : 0; if (this.mats[k]) return this.mats[k]!; const t = new DynamicTexture('guidage', { width: W, height: H }, this.scene, true); peindre(t.getContext() as CanvasRenderingContext2D, s); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.update(true);
    const m = worldMaterial('guidage', this.scene, this.air, 'SIGN'); m.albedoTexture = t; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.roughness = 0.75; m.backFaceCulling = false; m.disableDepthWrite = true; m.zOffset = -3; m.zOffsetUnits = -24; return this.mats[k] = m;
  }
  /** Suit le sol réel, relu tant que le terrain se charge. */
  suivre(p: Pont) {
    let v = this.vues.get(p.id); if (!v) this.vues.set(p.id, v = { m: [], vu: NaN, n: 0 }); if (v.n++ % 90) return; const H0 = halle(p); if (!H0) return;
    const y = (x: number, z: number) => { const w = pontMonde(p, x, 0, z); return surfaceY(w[0], w[2]) - p.y; }, cle = y(0, 14) + y(1, 24) * 3 + y(0, -14) * 5 + y(1, -24) * 7; if (Math.abs(cle - v.vu) < 0.02) return; v.vu = cle; for (const m of v.m) m.dispose(); v.m = [];
    for (const e of [1, -1] as const) {
      const c = H0.cote, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], nx = 5, nz = 44;
      // la droite de qui arrive : -x au bout +z, +x à l'autre ; la contre-allée est du côté des x négatifs, en miroir avec la halle
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const r = (i / nx * 2 - 1) * GUIDE.hx, z = GUIDE.z0 + L * j / nz, w = pontMonde(p, -e * r, 0, e * z), h = z < GUIDE.dalle ? 0 : y(-e * r, e * z); pos.push(w[0], p.y + h + 0.012, w[2]); nor.push(0, 1, 0); uv.push(i / nx, 1 - j / nz); if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
      const m = new Mesh('guidage ' + p.id, this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.indices = idx; d.applyToMesh(m); m.material = this.matiere((e * c) as 1 | -1); m.receiveShadows = true; m.isPickable = false; m.freezeWorldMatrix(); m.addLODLevel(110, null); v.m.push(m);
    }
  }
  oublier(id: string) { const v = this.vues.get(id); if (v) { for (const m of v.m) m.dispose(); this.vues.delete(id); } }
  dispose() { for (const id of [...this.vues.keys()]) this.oublier(id); for (const m of this.mats) m?.dispose(false, true); }
}
