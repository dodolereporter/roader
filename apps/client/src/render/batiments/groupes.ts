/** Coques éloignées fondues par case de 256 m : un seul maillage pour tout un quartier. Une maison dont on approche en sort et reprend sa coque détaillée. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { Material } from '@babylonjs/core/Materials/material';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { WORLD_LAYER } from '../world/air.ts';
import type { Loin } from './coque-geo.ts';
import { changerIndices } from '../indices.ts';
import type { Envois } from './envois.ts';

/** Un maillage dont le programme se compile encore n'est pas dessiné, sans rien dire : on attend qu'il le soit. Conclure trop tôt montrait des meubles sans murs ; les vingt-cinq secondes ne servent qu'à ne jamais rester bloqué. */
export function visible(): (m: Mesh) => boolean { let de: Mesh | null = null, ok = false, t = 0; return (m) => { if (m !== de) { de = m; ok = false; t = performance.now(); } return ok ||= m.isReady(true) || performance.now() - t > 25000; }; }

interface Groupe { /** affichable pour de bon */ voit: (m: Mesh) => boolean; /** maisons présentes dans le maillage affiché */ dans: Set<string>; /** premier et dernier ajout pas encore repris, en ms */ t0: number; t1: number; L: Map<string, { g: Loin; v0: number; vu: boolean; /** le quartier porte son ombre */ om: boolean }>; mesh: Mesh | null; /** mêmes sommets, hors de l'image : l'ombre de toutes les maisons que l'on n'a pas sous le nez, en un dessin */ ombre: Mesh | null; plein: boolean; refaire: boolean; trier: boolean; tri: number; /** maillage dont les tampons partent encore */ enCours: Mesh | null; /** tampons partis : l'échange, dès qu'il sait se dessiner */ echange: (() => void) | null }
export class Groupes {
  private G = new Map<string, Groupe>();
  constructor(private scene: Scene, private mat: Material, private envois: Envois, private ombre: (m: Mesh, on: boolean) => void) {}
  /** Un quartier trop fourni se partage : aucun tampon ne dépasse un demi-mégaoctet. */
  private place = new Map<string, string>();
  private cle(id: string, g: Loin) { const d = this.place.get(id); if (d) return d; const b = Math.floor(g.o[0] / 256) + ',' + Math.floor(g.o[2] / 256); let n = 0; for (; ; n++) { const q = this.G.get(b + ',' + n); if (!q) break; let s = g.pos.length; for (const e of q.L.values()) s += e.g.pos.length; if (s <= 120000) break; } const k = b + ',' + n; this.place.set(id, k); return k; }
  ajouter(id: string, g: Loin, /** faux : préparée d'avance, son volume lointain est encore affiché */ vu = true) { const k = this.cle(id, g); let q = this.G.get(k); if (!q) this.G.set(k, q = { voit: visible(), dans: new Set(), t0: 0, t1: 0, L: new Map(), mesh: null, ombre: null, plein: false, refaire: true, trier: true, tri: 0, enCours: null, echange: null }); q.L.set(id, { g, v0: 0, vu, om: vu }); q.t1 = performance.now(); if (!q.refaire) q.t0 = q.t1; q.refaire = true; }
  retirer(id: string, g: Loin) { const k = this.cle(id, g), q = this.G.get(k), e = q?.L.get(id); this.place.delete(id); if (!q || !e) return; q.L.delete(id); q.dans.delete(id); q.trier = true; if (!q.L.size) { this.jeter(q); this.G.delete(k); } }
  /** La coque détaillée prend la place (`on` faux) ou la rend. */
  montrer(id: string, g: Loin, on: boolean, om: boolean) { const q = this.G.get(this.cle(id, g)), e = q?.L.get(id); if (q && e && (e.vu !== on || e.om !== om)) { e.vu = on; e.om = om; q.trier = true; } }
  private jeter(q: Groupe) { q.enCours?.dispose(); q.enCours = q.echange = null; if (q.ombre) { this.ombre(q.ombre, false); q.ombre.dispose(); q.ombre = null; } q.mesh?.dispose(); q.mesh = null; }
  /** Rien en attente ni en route. */
  get calme() { for (const q of this.G.values()) if (q.refaire || q.enCours) return false; return true; }
  /** Un quartier refait par image au plus, quand ses maisons ont fini d'arriver ; les changements de liste, eux, sont immédiats. */
  update(tout = false) {
    let fait = 0; for (const [k, q] of this.G) { const t = performance.now(); q.echange?.(); if (q.refaire && !q.enCours && !(fait && !tout) && (tout || t - q.t1 > 250 || t - q.t0 > 1500)) { fait++; this.refaire(k, q); } if (q.trier && q.mesh) this.lister(q); }
    const f = fait > 0 || this.neuf; this.neuf = false; return f;
  }
  private neuf = false;
  /** Vrai tant que la coque fondue de cette maison n'est pas encore dessinée. */
  manque(id: string, g: Loin) { const q = this.G.get(this.cle(id, g)); return !q?.mesh || !q.dans.has(id) || !q.voit(q.mesh); }
  private refaire(k: string, q: Groupe) {
    // l'ancien maillage reste à l'écran jusqu'à ce que le nouveau sache se dessiner. Envoyé ne suffit pas : son programme se prépare encore, et tout le quartier perdait ses murs quelques images
    q.refaire = false; const v1 = new Map<string, { v: number; g: Loin }>(); let nv = 0, ni = 0; for (const [id, e] of q.L) { v1.set(id, { v: nv, g: e.g }); nv += e.g.pos.length / 3; ni += e.g.idx.length; } const [ox, oz] = k.split(',').map((v) => Number(v) * 256) as [number, number, number], P = new Float32Array(nv * 3), U = new Float32Array(nv * 2), N = new Int8Array(nv * 4), T = new Uint8Array(nv * 4), M = new Uint8Array(nv * 4), S = new Uint8Array(nv * 4), H = new Int8Array(nv * 4), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9);
    for (const [id, { g }] of q.L) { const v0 = v1.get(id)!.v; for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i]! + g.o[0] - ox, y = g.pos[i + 1]! + g.o[1], z = g.pos[i + 2]! + g.o[2] - oz, o = v0 * 3 + i; P[o] = x; P[o + 1] = y; P[o + 2] = z; lo.minimizeInPlaceFromFloats(x, y, z); hi.maximizeInPlaceFromFloats(x, y, z); } U.set(g.uv, v0 * 2); N.set(g.nor, v0 * 4); T.set(g.tint, v0 * 4); M.set(g.mat, v0 * 4); S.set(g.usu, v0 * 4); } for (let i = 0; i < nv; i++) H[i * 4] = -127;
    const m = q.enCours = new Mesh('quartier ' + k, this.scene), e = this.scene.getEngine(), sur = (o: number, f: () => void) => this.envois.ajouter(o, () => { if (!m.isDisposed()) f(); }, 1, () => !m.isDisposed()), vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, size: number, stride: number, normalized: boolean) => sur(d.byteLength, () => m.setVerticesBuffer(new VertexBuffer(e, d, kind, { type: d instanceof Float32Array ? VertexBuffer.FLOAT : d instanceof Int8Array ? VertexBuffer.BYTE : VertexBuffer.UNSIGNED_BYTE, normalized, stride, size, useBytes: true })));
    m.setEnabled(false); vb(P, VertexBuffer.PositionKind, 3, 12, false); vb(U, VertexBuffer.UVKind, 2, 8, false); vb(N, VertexBuffer.NormalKind, 3, 4, true); vb(T, 'tint', 3, 4, true); vb(M, 'tdata', 4, 4, false); vb(S, 'hab', 4, 4, true); vb(H, 'hinst', 4, 4, true);
    m.position.set(ox, 0, oz); m.material = this.mat; m.receiveShadows = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true;
    const pret = visible();
    sur(ni * 4, () => { m.setIndices(new Uint32Array(ni), nv, true); m.setBoundingInfo(new BoundingInfo(lo, hi, m.getWorldMatrix())); q.echange = () => { if (!pret(m)) return; q.enCours = q.echange = null; this.jeter(q); q.mesh = m; q.dans = new Set(); for (const [id, { v, g }] of v1) { const e = q.L.get(id); if (e?.g === g /* retirée puis remise entre-temps : ce ne sont plus ses sommets */) { e.v0 = v; q.dans.add(id); } } this.neuf = true; const s = q.ombre = new Mesh('quartier ombre ' + k, this.scene); for (const v of [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind]) s.setVerticesBuffer(m.getVertexBuffer(v)!); s.position.copyFrom(m.position); s.material = this.mat; s.isPickable = false; s.layerMask = 0; s.freezeWorldMatrix(); s.doNotSyncBoundingInfo = true; s.setBoundingInfo(new BoundingInfo(lo, hi, s.getWorldMatrix())); this.lister(q); this.ombre(s, true); }; });
  }
  private lister(q: Groupe) {
    q.trier = false; if (!q.mesh || !q.ombre) return;
    for (const [m, dans] of [[q.mesh, 'vu'], [q.ombre, 'om']] as const) { let n = 0, o = 0; for (const [id, e] of q.L) if (e[dans] && q.dans.has(id)) n += e.g.idx.length; if (dans === 'vu') q.tri = n / 3; if (!n) { m.setEnabled(false); continue; } const I = new Uint32Array(n); for (const [id, e] of q.L) if (e[dans] && q.dans.has(id)) for (const v of e.g.idx) I[o++] = v + e.v0; changerIndices(m, I, true); this.envois.compter(I.byteLength); m.freezeWorldMatrix(); m.setEnabled(true); }
  }
  stats(): [number, number] { let t = 0, d = 0; for (const q of this.G.values()) if (q.mesh?.isEnabled()) { t += q.tri; d++; } return [t, d]; }
  liberer() { for (const q of this.G.values()) this.jeter(q); this.G.clear(); }
}
