/** Relief du continent en arbre quaternaire ; chaque tuile porte son sol, ses chaussées et son eau, apparus et retirés ensemble. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { WORLD_LAYER } from '../world/air.ts';
import { flip } from '../world/geometrie.ts';
import type { Pool } from '../world/pool.ts';
import type { Req } from '../world/sol.ts';
import { visible } from '../batiments/groupes.ts';
import { depuisFile, ORIGINE, type Rendu } from './sol.ts';

const FEUILLE = 256, N = 65, SPAN = 2;
/** Une tuile fendue ne se referme que plus loin : à la limite, une route qui s'approche puis s'éloigne la faisait changer deux fois de suite. Les plus grandes, rarement en cause, coûteraient des tuiles pour rien. */ const RETENUE = 1.15;
interface Noeud { /** ses filles la remplacent */ fendue?: boolean; /** tête de tunnel : maille fine de plus loin, l'ouverture n'existe qu'à ce niveau */ tete?: boolean; ombre?: boolean; size: number; ix: number; iz: number; mailles: Mesh[] | null; y: Float32Array | null; asked: boolean; kids: Noeud[] | null; seen: number; lo: number; hi: number; mort?: boolean; /** programmes prêts : elle peut remplacer sa mère ou ses filles */ pret?: boolean; voit?: ((m: Mesh) => boolean)[] }
export class Relief {
  tiles = 0; onLeaf: ((m: Mesh, on: boolean) => void) | null = null; private roots: Noeud[] = []; private shown = new Set<Noeud>(); private frame = 0; private cam: [number, number, number] = [0, 0, 0]; private factor = 1.7;
  constructor(private scene: Scene, private mats: { sol: PBRMaterial; voie: PBRMaterial; eau: PBRMaterial }, private pool: Pool, q: Quality) { this.setQuality(q); }
  /** Cinq racines de côté autour de l'œil : l'horizon reste à plus de 8 km où qu'on aille. */
  get oeil() { return this.cam; }
  private centre = ''; private racines(x: number, z: number) {
    const a = Math.floor(x / ORIGINE), b = Math.floor(z / ORIGINE), k = a + ',' + b; if (k === this.centre) return; this.centre = k; const loin = (r: Noeud) => Math.max(Math.abs(r.ix - a), Math.abs(r.iz - b)) > SPAN + 1;
    for (const r of this.roots) if (loin(r)) { this.oublier(r); } this.roots = this.roots.filter((r) => !loin(r)); for (let i = a - SPAN; i <= a + SPAN; i++) for (let j = b - SPAN; j <= b + SPAN; j++) if (!this.roots.some((r) => r.ix === i && r.iz === j)) this.roots.push(this.noeud(ORIGINE, i, j));
  }
  private oublier(n: Noeud) { n.mort = true; if (this.shown.delete(n)) this.ombrer(n, false); n.mailles?.forEach((m) => m.dispose()); n.mailles = null; n.kids?.forEach((k) => this.oublier(k)); }
  setQuality(q: Quality) { this.factor = q === 'haut' ? 1 : q === 'moyen' ? 0.8 : 0.6; }
  /** Distance sous laquelle une tuile cède la place à ses quatre filles : maille de 4 m autour de l'œil, crêtes fines à l'horizon, plus grossier entre les deux. */
  private seuil(size: number, tete = false) { const f = this.factor * (1 - 0.55 * this.pool.allure); if (tete && this.pool.allure > 0.3) tete = false; return tete ? 700 : size === FEUILLE * 2 ? Math.max(130, 200 * f) : size >= 2048 ? size * 1.2 * f : size * 0.85 * f; }
  /** Le sol ne porte d'ombre que tout près : plus loin, le modelé vient de ses normales. */
  private ombrer(n: Noeud, on: boolean) { if (!!n.ombre === on) return; n.ombre = on; if (n.mailles) this.onLeaf?.(n.mailles[0]!, on); }
  private noeud(size: number, ix: number, iz: number): Noeud { return { size, ix, iz, mailles: null, y: null, asked: false, kids: null, seen: 0, lo: -100, hi: 2500 }; }
  private dist(n: Noeud) { const [x, y, z] = this.cam, ax = n.ix * n.size, az = n.iz * n.size, dx = Math.max(ax - x, 0, x - ax - n.size), dz = Math.max(az - z, 0, z - az - n.size), dy = Math.max(0, y - n.hi, n.lo - y); return Math.sqrt(dx * dx + dz * dz + dy * dy); }
  private ask(n: Noeud) { if (n.asked) return; n.asked = true; this.pool.ask<Extract<Req, { t: 'tuile' }>>({ t: 'tuile', size: n.size, ix: n.ix, iz: n.iz }, () => n.size !== ORIGINE && this.frame - n.seen > 20 ? Infinity : this.dist(n) / n.size - (n.size === ORIGINE ? 100 : 0) - (n.size >= 2048 ? 1 : 0), (r) => this.monter(n, depuisFile(r) as Extract<Rendu, { t: 'tuile' }>), () => { n.asked = false; }); }
  private maille(nom: string, pos: Float32Array, nor: Float32Array | null, idx: Uint32Array, mat: PBRMaterial, plus: [string, Float32Array, number][]): Mesh {
    const m = new Mesh(nom, this.scene), v = new VertexData(), e = this.scene.getEngine(); v.positions = pos; if (nor) v.normals = nor; else { const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; v.normals = n; } v.indices = flip(idx); for (const [k, d, s] of plus) if (k === 'uv') v.uvs = d; else void s; v.applyToMesh(m);
    for (const [k, d, s] of plus) if (k !== 'uv') m.setVerticesBuffer(new VertexBuffer(e, d, k, { updatable: false, stride: s, size: s }));
    m.material = mat; m.layerMask |= WORLD_LAYER; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.isPickable = false; m.setEnabled(false); return m;
  }
  private monter(n: Noeud, r: Extract<Rendu, { t: 'tuile' }>) {
    if (n.mort) return;
    n.tete = !!r.tete; const k = `${n.size} ${n.ix} ${n.iz}`; n.y = r.y;
    const s = this.maille('sol ' + k, r.pos, r.nor, r.idx, this.mats.sol, [['tdata', r.data, 4], ['tsol', r.sol, 4], ['tteinte', r.teinte, 4]]); s.receiveShadows = true; s.isPickable = n.size === FEUILLE; s.metadata = { pick: { t: 'sol' }, relief: true }; const M = [s], b = s.getBoundingInfo().boundingBox; n.lo = b.minimumWorld.y; n.hi = b.maximumWorld.y;
    if (r.voie) { const v = r.voie, m = this.maille('voie ' + k, v.pos, v.nor, v.idx, this.mats.voie, [['uv', v.uv, 2], ['tdata', v.data, 4], ['tsol', v.voie, 4], ['tteinte', v.teinte, 4]]); m.receiveShadows = true; m.metadata = { pick: { t: 'sol' } }; M.push(m); }
    if (r.eau) { const m = this.maille('eau ' + k, r.eau.pos, null, r.eau.idx, this.mats.eau, [['tdata', r.eau.data, 4]]); m.alphaIndex = 0; M.push(m); }
    n.mailles = M;
  }
  /** Reçue ne suffit pas : tant que son programme se prépare, la tuile ne se dessine pas, et sa mère doit rester. */
  private dessinable(n: Noeud) { if (!n.pret) { n.voit ??= n.mailles!.map(() => visible()); n.pret = n.mailles!.map((m, i) => n.voit![i]!(m)).every(Boolean); } return n.pret; }
  private walk(n: Noeud, out: Noeud[]): boolean {
    n.seen = this.frame; if (n.size > FEUILLE && this.dist(n) < this.seuil(n.size, n.tete) * (n.fendue && n.size <= 1024 ? RETENUE : 1)) { n.kids ??= [0, 1, 2, 3].map((k) => this.noeud(n.size / 2, n.ix * 2 + (k & 1), n.iz * 2 + (k >> 1))); const at = out.length; let ok = true; for (const k of n.kids) ok = this.walk(k, out) && ok; if (ok) return n.fendue = true; out.length = at; }
    n.fendue = false; if (n.mailles && this.dessinable(n)) { out.push(n); return true; } this.ask(n); return false;
  }
  update(x: number, y: number, z: number) {
    this.cam = [x, y, z]; this.racines(x, z); this.frame++; const out: Noeud[] = []; for (const r of this.roots) this.walk(r, out); const next = new Set(out);
    for (const n of this.shown) if (!next.has(n)) { for (const m of n.mailles!) m.setEnabled(false); this.ombrer(n, false); }
    for (const n of next) if (!this.shown.has(n)) { for (const m of n.mailles!) m.setEnabled(true); }
    this.shown = next; this.tiles = next.size; if (this.frame % 10 === 0) for (const n of next) this.ombrer(n, n.size === FEUILLE && this.dist(n) < (n.ombre ? 120 : 90)); if (this.frame % 40 === 0) for (const r of this.roots) this.prune(r);
  }
  private prune(n: Noeud) { if (!n.kids) return; for (const k of n.kids) this.prune(k); if (n.kids.every((k) => this.frame - k.seen > 120 && !k.kids && (!k.asked || k.mailles) && !this.shown.has(k))) { for (const k of n.kids) k.mailles?.forEach((m) => m.dispose()); n.kids = null; } }
  /** Tuiles posées et attendues : l'horizon entier, et le détail complet à moins de `r` mètres de l'œil. */
  avancement(r: number): [number, number] { let f = 0, t = 0; const [x, , z] = this.cam, vu = (n: Noeud | null, size: number, ix: number, iz: number) => { const d = Math.hypot(Math.max(ix * size - x, 0, x - (ix + 1) * size), Math.max(iz * size - z, 0, z - (iz + 1) * size)); if (d > r && size < ORIGINE) return; const coupe = size > FEUILLE && d < this.seuil(size, n?.tete); if (size === ORIGINE || !coupe) { t++; if (n?.mailles) f++; } if (coupe && d <= r) for (let k = 0; k < 4; k++) vu(n?.kids?.[k] ?? null, size / 2, ix * 2 + (k & 1), iz * 2 + (k >> 1)); }; for (const n of this.roots) vu(n, n.size, n.ix, n.iz); return [f, t]; }
  has(x: number, z: number) { const i = Math.floor(x / FEUILLE), j = Math.floor(z / FEUILLE); for (const n of this.shown) if (n.size === FEUILLE && n.ix === i && n.iz === j) return true; return false; }
  /** Altitude affichée, prise sur la tuile la plus fine qui couvre le point ; NaN sans relief. */
  hauteur(x: number, z: number): number {
    let n = this.roots.find((r) => Math.floor(x / r.size) === r.ix && Math.floor(z / r.size) === r.iz), b: Noeud | null = null; while (n) { if (n.y) b = n; const s: number = n.size / 2; n = n.kids?.find((k) => Math.floor(x / s) === k.ix && Math.floor(z / s) === k.iz); } if (!b) return NaN;
    const st = b.size / 64, X = x / st - b.ix * 64, Z = z / st - b.iz * 64, i = Math.min(63, Math.floor(X)), j = Math.min(63, Math.floor(Z)), u = X - i, v = Z - j, k = j * N + i, y = b.y!; return u + v <= 1 ? y[k]! + (y[k + 1]! - y[k]!) * u + (y[k + N]! - y[k]!) * v : y[k + N + 1]! + (y[k + N]! - y[k + N + 1]!) * (1 - u) + (y[k + 1]! - y[k + N + 1]!) * (1 - v);
  }
  dispose() { const kill = (n: Noeud) => { n.mailles?.forEach((m) => m.dispose()); n.kids?.forEach(kill); }; this.roots.forEach(kill); }
}
