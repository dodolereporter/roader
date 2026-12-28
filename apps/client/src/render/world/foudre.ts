/** Éclair : un trait ramifié au loin, et sa lumière sur les nuages, le sol et les véhicules. Un seul maillage, éteint hors de l'orage. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { actif } from '@roader/world';
import { CASE, DUREE, lueur, orageDe, portee, tirages, TRANCHE } from '../../game/foudre.ts';
import type { Env } from '../api.ts';

const NUAGE = 950, SEGMENTS = 160;
/** Suite de nombres propre à un éclair : la même forme pour tous. */
const suite = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 1 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
/** Tronc et branches : segments [x0, y0, x1, y1, largeur] dans un plan, hauteur 0 à 1, haut en bas. */
export function trace(n: string): number[][] {
  const h = suite(n), r: number[][] = [], pousse = (x: number, y: number, fin: number, l: number, biais: number, pas: number) => { while (y > fin && r.length < SEGMENTS) { const y1 = Math.max(fin, y - pas * (0.5 + h())), x1 = x + (h() - 0.5) * pas * 1.7 + biais * pas; r.push([x, y, x1, y1, l]); if (l > 0.6 && h() < 0.17 && y1 > 0.15) { const cote = h() < 0.5 ? -1 : 1; pousse(x1, y1, Math.max(0.02, y1 - 0.1 - h() * 0.3), l * 0.4, cote * (0.5 + h() * 0.7), pas * 0.8); } x = x1; y = y1; } };
  pousse(0, 1, 0, 1, (h() - 0.5) * 0.3, 0.022); return r;
}

export class Foudre {
  /** Dernier éclair vu : le son s'en sert pour faire venir le tonnerre après. */
  dernier: { n: string; d: number; force: number } | null = null;
  private m: Mesh; private mat: PBRMaterial; private cle = ''; private ox = 0; private oz = 0; private liste: ReturnType<typeof tirages> = []; private forme = ''; private pos = new Float32Array(SEGMENTS * 12);
  constructor(scene: Scene) {
    const m = this.m = new Mesh('eclair', scene), v = new VertexData(), idx: number[] = []; for (let i = 0; i < SEGMENTS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); v.positions = this.pos; v.indices = idx; v.applyToMesh(m, true);
    const mat = this.mat = new PBRMaterial('eclair', scene); mat.unlit = true; mat.fogEnabled = false; mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alpha = 0.999; mat.alphaMode = Constants.ALPHA_ADD; mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false);
    void mat.forceCompilationAsync(m).catch(() => {}); // prêt avant le premier coup
  }
  /** Rend la lumière à ajouter à celle de l'astre, 0 sans éclair. */
  update(env: Env, sol: (x: number, z: number) => number, exposition: number, sousTerre: number): number {
    const orage = orageDe(env.rain); if (!orage) { if (this.m.isEnabled()) this.m.setEnabled(false); return 0; }
    const ox = this.ox = actif?.ox ?? 0, oz = this.oz = actif?.oz ?? 0, [x, y, z] = env.camera, n = Math.floor(env.time / TRANCHE), cle = `${n}:${Math.floor((x + ox) / CASE)}:${Math.floor((z + oz) / CASE)}`; if (cle !== this.cle) { this.cle = cle; this.liste = tirages(n, x + ox, z + oz); }
    let k = 0, e: (typeof this.liste)[number] | null = null, d = 0; for (const q of this.liste) { const a = lueur(env.time - q.t); if (!a || q.seuil > orage) continue; const dq = Math.hypot(q.x - ox - x, q.z - oz - z), g = a * q.force * portee(dq); if (g > k) { k = g; e = q; d = dq; } }
    if (!e) { if (this.m.isEnabled()) this.m.setEnabled(false); return 0; }
    if (this.dernier?.n !== e.n) this.dernier = { n: e.n, d, force: e.force };
    const vu = d < 7500 && sousTerre < 0.5; if (vu) {
      if (this.forme !== e.n) this.dessine(e.n, d, x, y, z, e.x - ox, e.z - oz, sol); const c = 26 / exposition * lueur(env.time - e.t) * Math.exp(-d / 4500); this.mat.albedoColor = new Color3(c * 0.82, c * 0.86, c);
    }
    if (this.m.isEnabled() !== vu) this.m.setEnabled(vu); return k * 10 / exposition * (1 - sousTerre);
  }
  private dessine(n: string, d: number, x: number, y: number, z: number, X: number, Z: number, sol: (x: number, z: number) => number) {
    this.forme = n; const g = sol(X, Z), bas = g > -500 ? g : y - 60, h = Math.max(bas, y) + NUAGE - bas, l = Math.max(0.8, d * 0.0017), ux = (Z - z) / (d || 1), uz = -(X - x) / (d || 1), p = this.pos; p.fill(0);
    trace(n).forEach(([a, b, c, e, w], i) => { const L = Math.max(l * w!, d * 0.0013) * 0.5; /* jamais plus fin qu'un point de l'écran */ [[a! * h - L, b!], [a! * h + L, b!], [c! * h - L, e!], [c! * h + L, e!]].forEach(([s, t], j) => { p[(i * 4 + j) * 3] = ux * s!; p[(i * 4 + j) * 3 + 1] = t! * h; p[(i * 4 + j) * 3 + 2] = uz * s!; }); });
    this.m.updateVerticesData('position', p); this.m.position.set(X, bas, Z);
  }
  dispose() { this.m.dispose(false, true); }
}
