/** Monte une coque calculée par coque-geo.ts : un seul maillage par lieu, seule la liste d'indices change quand l'œil se déplace. */
import { changerIndices } from '../indices.ts';
import type { Quality } from '../api.ts';
import type { Voie } from './envois.ts';
import { visible } from './groupes.ts';
import { formerCoque, type GeoCoque, type Loin } from './coque-geo.ts';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Plan } from '../../../../../packages/world/src/batiments/types.ts';
import { WORLD_LAYER } from '../world/air.ts';
import type { Matieres } from './matiere.ts';

export interface Coques { /** niveau le plus simple, à fondre avec les maisons voisines */ loin: Loin; /** vrai quand tous les corps sont au niveau le plus simple */ simple(): boolean; /** tous ses tampons sont sur la carte */ la(): boolean; /** un corps au moins est au niveau le plus fin : lui seul projette sa propre ombre */ pres(): boolean; meshes: Mesh[]; niveau(x: number, y: number, z: number): void; triangles(): number }
/** Tuiles et chevrons en relief en deçà du premier ; au-delà du second, fenêtres et volets sont peints dans le mur. */
const SEUIL: Record<Quality, readonly [number, number]> = { haut: [26, 62], moyen: [12, 48], bas: [9, 30] };
/** Ce corps en est à son niveau simple : ses fenêtres, volets et portes, déjà peints dans le mur, seraient dessinés deux fois. */
export const simplifie = (c: Plan['corps'][number], x: number, y: number, z: number, q: Quality) => Math.hypot(c.x - x, c.y - y, c.z - z) - Math.hypot(c.w, c.d) / 2 >= SEUIL[q][1];
export function coques(scene: Scene, plan: Plan, mats: Matieres, envois: Voie, fini: () => void, G: GeoCoque = formerCoque(plan), q: Quality = 'haut'): Coques {
  const pas = SEUIL[q];
  const ox = plan.cadre.x, oz = plan.cadre.z, oy = plan.corps[0]?.y ?? 0, plages = plan.corps.map((c, i) => ({ c, n: G.n[i]!, v: -1 }));
  const m = new Mesh('coque ' + plan.id, scene), e = scene.getEngine(), nv = G.pos.length / 3, hi = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) hi[i * 4] = -127; m.setEnabled(false); let la = false; const voit = visible(), vif = () => !m.isDisposed();
  const vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, size: number, stride: number, normalized: boolean) => { envois.ajouter(d.byteLength, () => { if (!m.isDisposed()) m.setVerticesBuffer(new VertexBuffer(e, d, kind, { type: d instanceof Float32Array ? VertexBuffer.FLOAT : d instanceof Int8Array ? VertexBuffer.BYTE : VertexBuffer.UNSIGNED_BYTE, normalized, stride, size, useBytes: true })); }, undefined, vif); };
  vb(G.pos, VertexBuffer.PositionKind, 3, 12, false); vb(G.uv, VertexBuffer.UVKind, 2, 8, false); vb(G.nor, VertexBuffer.NormalKind, 3, 4, true); vb(G.tint, 'tint', 3, 4, true); vb(G.mat, 'tdata', 4, 4, false); vb(G.usu, 'hab', 4, 4, true); vb(hi, 'hinst', 4, 4, true);
  const place = plages.reduce((s, p) => s + Math.max(...p.n.map((a) => a.length)), 0); envois.ajouter(place * 4, () => { if (m.isDisposed()) return; m.setIndices(new Uint32Array(place), nv, true); m.freezeWorldMatrix(); boite(); la = true; fini(); }, undefined, vif);
  m.position.set(ox, oy, oz); m.material = mats.objet; m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.freezeWorldMatrix(); const lo = Vector3.FromArray(G.lo), hiB = Vector3.FromArray(G.hi); /* l'arrivée des sommets refait la boîte à l'origine du monde : la reposer */ const boite = () => m.setBoundingInfo(new BoundingInfo(lo, hiB, m.getWorldMatrix())); boite(); m.doNotSyncBoundingInfo = true; let tri = 0;
  return { loin: G.loin, la: () => la && voit(m), pres: () => plages.some((p) => p.v === 0), simple: () => plages.every((p) => p.v === 2), meshes: [m], triangles: () => tri, niveau(x, y, z) { if (!la) return; let change = false; for (const p of plages) { const d = Math.hypot(p.c.x - x, p.c.y - y, p.c.z - z) - Math.hypot(p.c.w, p.c.d) / 2, v = d < pas[0] ? 0 : d < pas[1] ? 1 : 2; if (v !== p.v) { p.v = v; change = true; } } if (!change) return; const l = plages.reduce((s, p) => s + p.n[p.v]!.length, 0), I = new Uint32Array(l); let o = 0; for (const p of plages) { I.set(p.n[p.v]!, o); o += p.n[p.v]!.length; } tri = l / 3; changerIndices(m, I, true); envois.compter(I.byteLength); m.freezeWorldMatrix(); } };
}
