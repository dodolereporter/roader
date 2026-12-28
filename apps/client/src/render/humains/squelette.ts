/** Squelette : repos sans rotation, quaternions locaux. Le calcul est fait ici, Babylon ne reçoit que les matrices de peau. */
import { Bone } from '@babylonjs/core/Bones/bone';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { OsDef } from './corps.ts';
import { mulQ, type Q, rotQ, type V } from './math.ts';

/** Os supplémentaires pour les pièces pendantes (pointe de bonnet, rubans). */
export const NANNEXE = 8;
class SqueletteBabylon extends Skeleton {
  constructor(nom: string, scene: Scene, src: Float32Array) { super(nom, nom, scene); for (let i = 0; i < src.length / 16; i++) new Bone(`o${i}`, this, null, Matrix.Identity(), Matrix.Identity()); this.returnToRest();
    // remplace le parcours des os par une simple copie de nos matrices
    Object.defineProperty(this, '_computeTransformMatrices', { value: (cible: Float32Array) => { cible.set(src); for (const k of [0, 5, 10, 15]) cible[src.length + k] = 1; } });
  }
  salir() { this._markAsDirty(); }
}
export class Squelette {
  readonly n: number; readonly parent: Int8Array; readonly noms: string[]; readonly idx: Record<string, number> = {};
  /** Articulations au repos et extrémités, mètres. */ repos: Float32Array = new Float32Array(0); bout: Float32Array = new Float32Array(0);
  readonly local: Float32Array; readonly monde: Float32Array; readonly pos: Float32Array; readonly mats: Float32Array; readonly racine: V = [0, 0, 0]; readonly babylon: SqueletteBabylon;
  constructor(nom: string, scene: Scene, os: OsDef[]) {
    this.n = os.length; const t = this.n + NANNEXE; this.noms = os.map((o) => o.n); this.noms.forEach((x, i) => { this.idx[x] = i; }); this.parent = Int8Array.from(os.map((o) => o.p));
    this.local = new Float32Array(t * 4); this.monde = new Float32Array(t * 4); this.pos = new Float32Array(t * 3); this.mats = new Float32Array(t * 16); for (let i = 0; i < t; i++) { this.local[i * 4 + 3] = 1; this.monde[i * 4 + 3] = 1; this.mats[i * 16] = this.mats[i * 16 + 5] = this.mats[i * 16 + 10] = this.mats[i * 16 + 15] = 1; }
    this.babylon = new SqueletteBabylon(nom, scene, this.mats);
  }
  forme(repos: Float32Array, bout: Float32Array) { this.repos = repos; this.bout = bout; }
  p(i: number): V { return [this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!]; }
  r(i: number): V { return [this.repos[i * 3]!, this.repos[i * 3 + 1]!, this.repos[i * 3 + 2]!]; }
  q(i: number): Q { return [this.monde[i * 4]!, this.monde[i * 4 + 1]!, this.monde[i * 4 + 2]!, this.monde[i * 4 + 3]!]; }
  poserLocal(i: number, q: ArrayLike<number>) { for (let k = 0; k < 4; k++) this.local[i * 4 + k] = q[k]!; }
  /** Impose l'orientation d'un os dans l'espace du personnage. */
  poserMonde(i: number, q: Q) { const p = this.parent[i]!; this.poserLocal(i, p < 0 ? q : mulQ([-this.monde[p * 4]!, -this.monde[p * 4 + 1]!, -this.monde[p * 4 + 2]!, this.monde[p * 4 + 3]!], q)); }
  /** Cinématique directe à partir de l'os `de` (les parents précèdent toujours les enfants). */
  directe(de = 0) {
    const { local: L, monde: M, pos: P, repos: R, parent } = this;
    for (let i = de; i < this.n; i++) {
      const p = parent[i]!; if (p < 0) { for (let k = 0; k < 4; k++) M[i * 4 + k] = L[i * 4 + k]!; P[i * 3] = R[i * 3]! + this.racine[0]; P[i * 3 + 1] = R[i * 3 + 1]! + this.racine[1]; P[i * 3 + 2] = R[i * 3 + 2]! + this.racine[2]; continue; }
      const q = mulQ(M, L, p * 4, i * 4), o = rotQ(M, [R[i * 3]! - R[p * 3]!, R[i * 3 + 1]! - R[p * 3 + 1]!, R[i * 3 + 2]! - R[p * 3 + 2]!], p * 4); for (let k = 0; k < 4; k++) M[i * 4 + k] = q[k]!; for (let k = 0; k < 3; k++) P[i * 3 + k] = P[p * 3 + k]! + o[k]!;
    }
  }
  /** Matrice de peau d'un os : tourne autour de l'articulation au repos `r`, puis place en `t`. */
  matrice(i: number, q: ArrayLike<number>, o: number, r: ArrayLike<number>, ro: number, t: ArrayLike<number>, to: number) {
    const m = this.mats, x = q[o]!, y = q[o + 1]!, z = q[o + 2]!, w = q[o + 3]!, k = i * 16, a = 1 - 2 * (y * y + z * z), b = 2 * (x * y + z * w), c = 2 * (x * z - y * w), d = 2 * (x * y - z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z + x * w), g = 2 * (x * z + y * w), h = 2 * (y * z - x * w), j = 1 - 2 * (x * x + y * y), rx = r[ro]!, ry = r[ro + 1]!, rz = r[ro + 2]!;
    m[k] = a; m[k + 1] = b; m[k + 2] = c; m[k + 4] = d; m[k + 5] = e; m[k + 6] = f; m[k + 8] = g; m[k + 9] = h; m[k + 10] = j; m[k + 12] = t[to]! - (rx * a + ry * d + rz * g); m[k + 13] = t[to + 1]! - (rx * b + ry * e + rz * h); m[k + 14] = t[to + 2]! - (rx * c + ry * f + rz * j);
  }
  /** Haut des bras resserré quand ils pendent, 0 à 0,2 par côté : la tête de manche ne gonfle pas. */ readonly tasse: [number, number] = [0, 0]; private hauts: [number, number][] | null = null;
  envoyer() {
    for (let i = 0; i < this.n; i++) this.matrice(i, this.monde, i * 4, this.repos, i * 3, this.pos, i * 3);
    this.hauts ??= ['.L', '.R'].map((c) => [this.idx['upperarm01' + c]!, this.idx['lowerarm01' + c]!]); const m = this.mats, R = this.repos;
    this.hauts.forEach(([a, b], k) => { const w = this.tasse[k]!; if (w < 0.002) return; const x = R[a * 3]!, y = R[a * 3 + 1]!, z = R[a * 3 + 2]!; let u = R[b * 3]! - x, v = R[b * 3 + 1]! - y, t = R[b * 3 + 2]! - z; const l = Math.hypot(u, v, t); u /= l; v /= l; t /= l; const o = a * 16, g = u * x + v * y + t * z, e = 1 - w; // p' = e·p + (1 - e)·(projection de p sur l'axe du bras)
      for (let c = 0; c < 3; c++) { const A = m[o + c]!, B = m[o + 4 + c]!, C = m[o + 8 + c]!, s = w * (A * u + B * v + C * t); m[o + c] = A * e + s * u; m[o + 4 + c] = B * e + s * v; m[o + 8 + c] = C * e + s * t; m[o + 12 + c] = m[o + 12 + c]! + w * (A * x + B * y + C * z) - s * g; } });
    this.babylon.salir();
  }
  dispose() { this.babylon.dispose(); }
}
