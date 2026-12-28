/** Arbres de place et plantes des murs : modèles de la bibliothèque de végétation, sous le feuillage du décor (vent, brume, lampes, pluie). */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PBRMaterial as Pbr } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { loadGlb, type Glb } from '../entities/models.ts';
import { type Air, WORLD_LAYER, worldMaterial } from '../world/air.ts';

const SOL = /^(lierre|herbe|fleurs|fougere|ortie|buisson|falaise)/;
const DIVERS = /^(acacia|palmier|mort|olivier|bouleau|meleze|saule|peuplier|fruitier|cactus|genevrier|garrigue|roseau|vigne)_/;
export const fichierDe = (nom: string) => (SOL.test(nom) ? 'sol' : /^(epicea|pin|cypres|sapin|pinparasol)_/.test(nom) ? 'coniferes' : DIVERS.test(nom) ? 'divers' : 'feuillus');
export class Feuillage {
  private glb = new Map<string, Glb | null>(); private mats = new Map<string, PBRMaterial>(); private urls: string[] = []; readonly meshes = new Map<string, Mesh[]>();
  constructor(private scene: Scene, private air: Air) {}
  async charger(noms: Iterable<string>) { const l = new Set([...noms].map(fichierDe)); if (l.has('feuillus') || l.has('divers')) l.add('coniferes'); /* seul fichier à porter l'image des écorces */ for (const f of l) if (!this.glb.has(f)) { this.glb.set(f, null); this.glb.set(f, await loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/vegetation/${f}.glb`)); } }
  /** Lit les deux fichiers et crée leurs matières d'avance : leurs grandes images ne partent jamais à la carte pendant la conduite. */
  async prechauffer(): Promise<PBRMaterial[]> { await this.charger(['platane_a', 'epicea_a', 'herbe_verte_a']); return [...this.glb].flatMap(([f, g]) => g ? (g.json as unknown as { materials: unknown[] }).materials.map((_, i) => this.matiere(f, g, i)) : []); }
  private matiere(f: string, g: Glb, i: number): PBRMaterial {
    type J = { materials: { name: string; pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[] }; const M = (g.json as unknown as J).materials[i]!;
    if (!M.pbrMetallicRoughness?.baseColorTexture && f !== 'coniferes') { const c = this.glb.get('coniferes'), n = c ? (c.json as unknown as J).materials.findIndex((e) => e.name === M.name) : -1; if (c && n >= 0) return this.matiere('coniferes', c, n); }
    const k = f + i, deja = this.mats.get(k); if (deja) return deja;
    const j = g.json as unknown as { materials: { name: string; alphaMode?: string; pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[]; textures: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[] }, m = j.materials[i]!, n = m.pbrMetallicRoughness?.baseColorTexture?.index, t = n === undefined ? undefined : j.textures[n], blob = t ? g.image(t.extensions?.EXT_texture_webp?.source ?? t.source ?? 0) : null;
    const p = worldMaterial('habillage ' + m.name, this.scene, this.air, 'FOLIAGE'); if (blob) { const url = URL.createObjectURL(blob); this.urls.push(url); const x = new Texture(url, this.scene, { invertY: false, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE }); x.anisotropicFilteringLevel = 4; p.albedoTexture = x; }
    if (m.alphaMode === 'MASK') { p.transparencyMode = Pbr.PBRMATERIAL_ALPHATEST; p.alphaCutOff = 0.4; } p.backFaceCulling = false; this.mats.set(k, p); return p;
  }
  /** Maillages d'un modèle (feuilles, écorce), créés à la première demande ; vides d'instances. */
  de(nom: string, niveau: 'proche' | 'moyen'): Mesh[] {
    const k = `${nom}_${niveau}`, d = this.meshes.get(k); if (d) return d; const f = fichierDe(nom), g = this.glb.get(f); if (!g) return []; const n = (g.json.nodes as { name?: string; mesh?: number }[]).find((e) => e.name === k); if (n?.mesh === undefined) { this.meshes.set(k, []); return []; }
    const l = g.json.meshes[n.mesh]!.primitives.map((pr, i) => {
      const P = g.read(pr.attributes['POSITION']!), N = g.read(pr.attributes['NORMAL']!), U = g.read(pr.attributes['TEXCOORD_0']!), C = g.read(pr.attributes['COLOR_0']!), I = g.read(pr.indices!), q = P.length / 3, leaf = new Float32Array(q * 3), arbre = f !== 'sol';
      for (let e = 0; e < q; e++) { P[e * 3 + 2] = -P[e * 3 + 2]!; N[e * 3 + 2] = -N[e * 3 + 2]!; leaf[e * 3] = 0.25 + 0.75 * C[e * 4 + 2]!; leaf[e * 3 + 1] = C[e * 4]! * (arbre ? 0.55 : 0.3); leaf[e * 3 + 2] = 0.5; }
      const v = new VertexData(), m = new Mesh(`habillage ${k} ${i}`, this.scene); v.positions = P; v.normals = N; v.uvs = U; v.indices = Uint32Array.from(I); v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), leaf, 'leaf', { stride: 3, size: 3 }));
      m.material = this.matiere(f, g, pr.material ?? 0); m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.doNotSyncBoundingInfo = true; m.setEnabled(false); return m;
    });
    this.meshes.set(k, l); return l;
  }
  dispose() { for (const l of this.meshes.values()) for (const m of l) m.dispose(); for (const m of this.mats.values()) { const i = this.air.materials.indexOf(m); if (i >= 0) this.air.materials.splice(i, 1); m.dispose(false, true); } for (const u of this.urls) URL.revokeObjectURL(u); this.meshes.clear(); this.mats.clear(); this.glb.clear(); }
}
