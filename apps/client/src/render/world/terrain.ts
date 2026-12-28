/** Relief en arbre quaternaire : feuilles de 256 m (maille de 4 m, celle des collisions) jusqu'à des tuiles de 4 km à l'horizon. */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { WORLD_LAYER } from './air.ts';
import { flip } from './build.ts';
import type { Pool } from './pool.ts';
import { LEAF, type Req, type Res } from './sol.ts';

const ROOT = LEAF * 16, SPAN = 2; // 4 × 4 racines de 4 096 m : horizon à plus de 6 km depuis toute la région
interface Node { size: number; ix: number; iz: number; mesh: Mesh | null; asked: boolean; kids: Node[] | null; seen: number; lo: number; hi: number }

export class Terrain {
  tiles = 0; onLeaf: ((m: Mesh, on: boolean) => void) | null = null;
  private roots: Node[] = []; private shown = new Set<Node>(); private frame = 0; private cam: [number, number, number] = [0, 0, 0]; private factor = 1.7;
  constructor(private scene: Scene, private mat: PBRMaterial, private pool: Pool, q: Quality) {
    this.setQuality(q); for (let i = -SPAN; i < SPAN; i++) for (let j = -SPAN; j < SPAN; j++) this.roots.push(this.node(ROOT, i, j));
  }
  setQuality(q: Quality) { this.factor = q === 'haut' ? 1.75 : q === 'moyen' ? 1.35 : 1.0; }
  private node(size: number, ix: number, iz: number): Node { return { size, ix, iz, mesh: null, asked: false, kids: null, seen: 0, lo: -50, hi: 900 }; }
  private dist(n: Node) {
    const x = this.cam[0], z = this.cam[2], ax = n.ix * n.size, az = n.iz * n.size, dx = Math.max(ax - x, 0, x - ax - n.size), dz = Math.max(az - z, 0, z - az - n.size), dy = Math.max(0, this.cam[1] - n.hi, n.lo - this.cam[1]);
    return Math.sqrt(dx * dx + dz * dz + dy * dy);
  }
  private ask(n: Node) {
    if (n.asked) return; n.asked = true;
    this.pool.ask<Extract<Req, { t: 'tuile' }>>({ t: 'tuile', size: n.size, ix: n.ix, iz: n.iz }, () => this.dist(n) / n.size - (n.size === ROOT ? 100 : 0), (r) => this.build(n, r as Extract<Res, { t: 'tuile' }>));
  }
  private build(n: Node, r: Extract<Res, { t: 'tuile' }>) {
    const m = new Mesh(`sol ${n.size} ${n.ix} ${n.iz}`, this.scene), v = new VertexData(); v.positions = r.pos; v.normals = r.nor; v.indices = flip(r.idx); v.applyToMesh(m);
    m.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), r.data, 'tdata', { updatable: false, stride: 4, size: 4 }));
    m.material = this.mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.setEnabled(false);
    m.isPickable = n.size === LEAF; m.metadata = { pick: { t: 'sol' }, relief: true }; m.alwaysSelectAsActiveMesh = false;
    const b = m.getBoundingInfo().boundingBox; n.lo = b.minimumWorld.y; n.hi = b.maximumWorld.y; n.mesh = m;
  }
  /** Ajoute à `out` les tuiles à afficher ; faux si la zone n'est pas encore couverte. */
  private walk(n: Node, out: Node[]): boolean {
    n.seen = this.frame; const d = this.dist(n), split = n.size > LEAF && d < n.size * this.factor;
    if (split) {
      n.kids ??= [0, 1, 2, 3].map((k) => this.node(n.size / 2, n.ix * 2 + (k & 1), n.iz * 2 + (k >> 1)));
      const at = out.length; let ok = true; for (const k of n.kids) ok = this.walk(k, out) && ok;
      if (ok) return true; out.length = at;
    }
    if (n.mesh) { out.push(n); return true; }
    this.ask(n); return false;
  }
  update(x: number, y: number, z: number) {
    this.cam = [x, y, z]; this.frame++; const out: Node[] = []; for (const r of this.roots) this.walk(r, out);
    const next = new Set(out);
    for (const n of this.shown) if (!next.has(n)) { n.mesh?.setEnabled(false); if (n.size <= LEAF * 2 && n.mesh) this.onLeaf?.(n.mesh, false); }
    for (const n of next) if (!this.shown.has(n)) { n.mesh!.setEnabled(true); if (n.size <= LEAF * 2) this.onLeaf?.(n.mesh!, true); }
    this.shown = next; this.tiles = next.size;
    if (this.frame % 40 === 0) for (const r of this.roots) this.prune(r);
  }
  private prune(n: Node) { if (!n.kids) return; for (const k of n.kids) this.prune(k);
    if (n.kids.every((k) => this.frame - k.seen > 120 && !k.kids && (!k.asked || k.mesh) && !this.shown.has(k))) { for (const k of n.kids) k.mesh?.dispose(); n.kids = null; } }
  /** Vrai quand la feuille sous le point est affichée. */
  has(x: number, z: number) { const i = Math.floor(x / LEAF), j = Math.floor(z / LEAF); for (const n of this.shown) if (n.size === LEAF && n.ix === i && n.iz === j) return true; return false; }
  dispose() { const kill = (n: Node) => { n.mesh?.dispose(); n.kids?.forEach(kill); }; this.roots.forEach(kill); }
}
