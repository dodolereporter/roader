/** Marques peintes au sol des garages : bande à suivre jusqu'au pont élévateur, et cadre où laisser la remorque, dans le même axe. Une bande par bout de halle. */
import { halle, nearestRoad, pontMonde, surfaceY, type Pont, GUIDE } from '@roader/world';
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
/** Marque de chaussée avant l'entrée : flèche qui tourne et « GARAGE », dans la voie de qui arrive. `s` : 1 à droite, -1 à gauche. */
const ABORD = { w: 2.8, l: 21, /** mètres avant l'entrée, au bas de la marque : étirée, elle se lit de loin sous un angle rasant */ avant: [84, 36] } as const;
function peindreAbord(g: CanvasRenderingContext2D, s: 1 | -1) {
  const w = 256, h = 1024, ex = w / ABORD.w, ey = h / ABORD.l, blanc = '#cfcabb'; g.clearRect(0, 0, w, h); g.fillStyle = g.strokeStyle = blanc;
  g.save(); g.translate(w / 2 - s * 0.45 * ex, 0); g.scale(s * ex * 1.2, ey * 1.75); g.lineWidth = 0.34; g.beginPath(); g.moveTo(0, 6.4); g.lineTo(0, 3.4); g.quadraticCurveTo(0, 1.75, 0.62, 1.75); g.stroke(); g.beginPath(); for (const [x, y] of [[0.55, 0.55], [1.35, 1.75], [0.55, 2.95]] as const) g.lineTo(x, y); g.fill(); g.restore();
  g.save(); g.translate(w / 2, 16.4 * ey); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 100px "DejaVu Sans Condensed", "Arial Narrow", sans-serif'; const m = g.measureText('GARAGE').width; g.scale(2.65 * ex / m, 7.2 * ey / 74); g.fillText('GARAGE', 0, 4); g.restore();
  let n = 11; const u = () => (n = (n * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; for (const k of [-0.75, 0.75]) for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + u() * 0.16})`; g.fillRect(w / 2 + (k + (u() - 0.5) * 0.4) * ex, u() * h, 3 + u() * 8, 14 + u() * 50); } /* passages de roues */ for (let i = 0; i < 3400; i++) { const r = u(); g.fillStyle = `rgba(0,0,0,${0.12 + u() * 0.5})`; g.fillRect(u() * w, u() * h, 1 + r * r * 5, 1 + u() * 7); } g.globalCompositeOperation = 'source-over';
}
/** Bouts de la contre-allée d'un garage, là où ils touchent la route : les deux entrées dans chaque sens, car une aire voisine rejoint parfois la route entre les deux. */
function abords(p: Pont): { q: { x: number; z: number; tx: number; tz: number }[]; half: number; /** sens de parcours des points */ sens: 1 | -1; /** rang du point d'entrée */ i: number; tourne: 1 | -1 }[] {
  const a = nearestRoad(p.x, p.z, 12); if (!a) return []; const S = a.road.samples, bouts = [[S[0]!, S[Math.min(6, S.length - 1)]!], [S[S.length - 1]!, S[Math.max(0, S.length - 7)]!]] as const, l: { q: typeof S; half: number; id: string; i: number; dx: number; dz: number }[] = [];
  for (const [b, d] of bouts) {
    const n = Math.hypot(d.x - b.x, d.z - b.z) || 1, dx = (d.x - b.x) / n, dz = (d.z - b.z) / n; let r: ReturnType<typeof nearestRoad> = null;
    for (const [u, v] of [[0, 0], [-4, 0], [-7, 0], [0, 6], [0, -6], [-4, 6], [-4, -6], [0, 11], [0, -11]] as const) { const e = nearestRoad(b.x + dx * u + dz * v, b.z + dz * u - dx * v, 12); if (e && e.road.id !== a.road.id) { r = e; break; } }
    if (!r) continue; const q = r.road.samples; let i = 0, m = Infinity; q.forEach((e, k) => { const c = (e.x - b.x) ** 2 + (e.z - b.z) ** 2; if (c < m) { m = c; i = k; } }); if (m < 400) l.push({ q, half: r.road.half, id: r.road.id, i, dx, dz });
  }
  return ([1, -1] as const).flatMap((sens) => { return l.map((e) => { const k = e.q[e.i]!; return { q: e.q, half: e.half, sens, i: e.i, tourne: (e.dx * k.tz - e.dz * k.tx) * sens > 0 ? 1 as const : -1 as const }; }); });
}
export class Guidage {
  private peints: PBRMaterial[] = [];
  private peinture(s: 1 | -1) {
    const k = s > 0 ? 1 : 0; if (this.peints[k]) return this.peints[k]!; const t = new DynamicTexture('abord garage', { width: 256, height: 1024 }, this.scene, true); peindreAbord(t.getContext() as CanvasRenderingContext2D, s); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.update(true);
    const m = worldMaterial('abord garage', this.scene, this.air, 'SIGN'); m.albedoTexture = t; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.roughness = 0.6; m.backFaceCulling = false; m.disableDepthWrite = true; m.useRadianceOverAlpha = m.useSpecularOverAlpha = false; /* sinon le ciel se reflète aussi là où il n'y a pas de peinture : une plaque claire */ m.zOffset = -3; m.zOffsetUnits = -24; return this.peints[k] = m;
  }
  /** Flèches sur la route, avant l'entrée : elles suivent la courbe et le bombé de la chaussée. */
  private flecher(p: Pont, v: { m: Mesh[] }) {
    for (const e of abords(p)) for (const loin of ABORD.avant) {
      // point de la route à `d` mètres avant l'entrée ; la marque s'arrête si la route s'arrête
      const au = (d: number) => { let k = e.i, s = 0; for (;;) { const n = k - e.sens, a = e.q[k]!, b = e.q[n]; if (!b) return null; const g = Math.hypot(b.x - a.x, b.z - a.z); if (s + g >= d) { const t = g ? (d - s) / g : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx * e.sens, tz: a.tz * e.sens }; } s += g; k = n; } };
      const nx = 4, nz = 28, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], c = e.half / 2; let bon = true;
      for (let j = 0; j <= nz && bon; j++) { const q = au(loin - ABORD.l * j / nz); if (!q) { bon = false; break; } for (let i = 0; i <= nx; i++) { const r = c + (i / nx - 0.5) * ABORD.w, x = q.x + q.tz * r, z = q.z - q.tx * r; pos.push(x, surfaceY(x, z) + 0.014, z); nor.push(0, 1, 0); uv.push(i / nx, j / nz); if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } } }
      if (!bon) continue; const m = new Mesh('abord ' + p.id, this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.indices = idx; d.applyToMesh(m); m.material = this.peinture(e.tourne); m.receiveShadows = true; m.isPickable = false; m.freezeWorldMatrix(); m.addLODLevel(150, null); v.m.push(m);
    }
  }
  private mats: PBRMaterial[] = []; private vues = new Map<string, { m: Mesh[]; vu: number; n: number }>();
  constructor(private scene: Scene, private air: Air) {}
  private matiere(s: 1 | -1) {
    const k = s > 0 ? 1 : 0; if (this.mats[k]) return this.mats[k]!; const t = new DynamicTexture('guidage', { width: W, height: H }, this.scene, true); peindre(t.getContext() as CanvasRenderingContext2D, s); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.update(true);
    const m = worldMaterial('guidage', this.scene, this.air, 'SIGN'); m.albedoTexture = t; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.roughness = 0.75; m.backFaceCulling = false; m.disableDepthWrite = true; m.useRadianceOverAlpha = m.useSpecularOverAlpha = false; /* sinon le ciel se reflète aussi là où il n'y a pas de peinture : une plaque claire */ m.zOffset = -3; m.zOffsetUnits = -24; return this.mats[k] = m;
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
    this.flecher(p, v);
  }
  oublier(id: string) { const v = this.vues.get(id); if (v) { for (const m of v.m) m.dispose(); this.vues.delete(id); } }
  dispose() { for (const id of [...this.vues.keys()]) this.oublier(id); for (const m of [...this.mats, ...this.peints]) m?.dispose(false, true); }
}
