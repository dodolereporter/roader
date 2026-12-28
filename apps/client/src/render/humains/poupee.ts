/** Corps de chiffon décoratif : points de masse aux articulations, contraintes de distance, puis retour vers l'animation. */
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { add, arc, cross, dot, doux, len, mulQ, nor, type Q, repere, slerpQ, sub, type V } from './math.ts';
import type { Squelette } from './squelette.ts';

const PT = ['root', 'spine01', 'neck01', 'head', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'upperarm01.R', 'lowerarm01.R', 'wrist.R', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'upperleg01.R', 'lowerleg01.R', 'foot.R', 'toe2-1.L', 'toe2-1.R', '*crane'];
const RAY = [0.11, 0.12, 0.07, 0.09, 0.06, 0.045, 0.04, 0.06, 0.045, 0.04, 0.09, 0.06, 0.05, 0.09, 0.06, 0.05, 0.03, 0.03, 0.09];
const LIENS: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 18], [1, 4], [1, 7], [4, 7], [2, 4], [2, 7], [0, 4], [0, 7], [4, 5], [5, 6], [7, 8], [8, 9], [0, 10], [0, 13], [10, 13], [1, 10], [1, 13], [10, 11], [11, 12], [13, 14], [14, 15], [12, 16], [15, 17], [2, 18], [11, 16], [14, 17]];
/** Écarts à ne pas franchir : coudes, genoux et têtes ne se replient pas à l'infini. */
const MINI: [number, number, number][] = [[4, 6, 0.35], [7, 9, 0.35], [10, 12, 0.42], [13, 15, 0.42], [18, 1, 0.8], [11, 14, 0.12], [11, 1, 0.55], [14, 1, 0.55], [6, 0, 0.2], [9, 0, 0.2]];
export class Poupee {
  fin = false; private p: V[]; private a: V[]; private L: number[]; private mi: number[]; private t = 0; private retour = 0; private gel: Float32Array | null = null; private gelR: V = [0, 0, 0]; private idx: number[]; private r0: V[];
  constructor(sq: Squelette, private racine: TransformNode, v: V, private sol: (x: number, z: number) => number) {
    this.idx = PT.map((n) => (n === '*crane' ? -1 : sq.idx[n]!)); const c = (o: 'p' | 'r'): V[] => { const l = this.idx.map((i) => (i < 0 ? ([0, 0, 0] as V) : sq[o](i))); const h = l[3]!, n = l[2]!; l[18] = add(h, nor(sub(h, n)), 0.14); return l; };
    this.r0 = c('r'); const M = racine.computeWorldMatrix(true); this.p = c('p').map((q) => { const o = Vector3.TransformCoordinates(new Vector3(...q), M); return [o.x, o.y, o.z] as V; }); this.L = LIENS.map(([i, j]) => len(sub(this.r0[i]!, this.r0[j]!))); this.mi = MINI.map(([i, j, k]) => len(sub(this.r0[i]!, this.r0[j]!)) * k);
    // le choc porte surtout sur le bas du corps : on bascule
    const y0 = racine.absolutePosition.y; this.a = this.p.map((q, i) => { const h = (q[1] - y0) / 1.7, k = 1.25 - h * 0.75, j = Math.sin(i * 12.9) * 0.5; return [q[0] - (v[0] * k + j) / 90, q[1] - (v[1] * (0.7 + h * 0.4)) / 90, q[2] - (v[2] * k + j * 0.6) / 90] as V; });
  }
  /** Avance la simulation et écrit la pose. Renvoie faux quand le personnage est relevé. */
  pas(dt: number, sq: Squelette): boolean {
    if (!this.fin || !this.gel) {
      let r = Math.min(dt, 0.05); this.t += dt; while (r > 1e-4) { const h = Math.min(r, 1 / 90); r -= h; this.integre(h); }
      this.ecrire(sq); if (this.fin) { this.gel = Float32Array.from(sq.local); this.gelR = [...sq.racine]; } return true;
    }
    this.retour += dt / 1.5; if (this.retour >= 1) return false;
    // relevé : on ramène d'abord les jambes et le bassin, puis le buste
    const cib = Float32Array.from(sq.local), cr: V = [...sq.racine], bas = doux(0, 0.75, this.retour), haut = doux(0.2, 1, this.retour); for (let i = 0; i < sq.n; i++) { const n = sq.noms[i]!, k = /leg|foot|toe|root/.test(n) ? bas : haut; sq.poserLocal(i, slerpQ(this.gel, cib, k, i * 4, i * 4)); } const acc = Math.sin(this.retour * Math.PI) * 0.12; for (let k = 0; k < 3; k++) sq.racine[k] = this.gelR[k]! + (cr[k]! - this.gelR[k]!) * bas; sq.racine[1] -= acc * 0.6; sq.directe();
    let b = 0; for (const n of ['foot.L', 'foot.R', 'toe2-1.L', 'toe2-1.R']) { const i = sq.idx[n]!; b = Math.min(b, sq.pos[i * 3 + 1]! - sq.repos[i * 3 + 1]!); } if (b < 0) { sq.racine[1] -= b; sq.directe(); } return true;
  }
  private integre(h: number) {
    const P = this.p, A = this.a; for (let i = 0; i < P.length; i++) { const p = P[i]!, a = A[i]!, v = sub(p, a), f = 0.996; A[i] = p; P[i] = [p[0] + v[0] * f, p[1] + v[1] * f - 9.8 * h * h, p[2] + v[2] * f]; }
    for (let k = 0; k < 9; k++) {
      LIENS.forEach(([i, j], n) => { const d = sub(P[j]!, P[i]!), l = len(d) || 1e-6, c = ((l - this.L[n]!) / l) * 0.5; P[i] = add(P[i]!, d, c); P[j] = add(P[j]!, d, -c); });
      MINI.forEach(([i, j], n) => { const d = sub(P[j]!, P[i]!), l = len(d) || 1e-6; if (l < this.mi[n]!) { const c = ((l - this.mi[n]!) / l) * 0.25; P[i] = add(P[i]!, d, c); P[j] = add(P[j]!, d, -c); } });
      for (let i = 0; i < P.length; i++) { const p = P[i]!, y = this.sol(p[0], p[2]) + RAY[i]!; if (p[1] < y) { const a = A[i]!; P[i] = [p[0] - (p[0] - a[0]) * 0.12, y, p[2] - (p[2] - a[2]) * 0.12]; } }
    }
  }
  private ecrire(sq: Squelette) {
    const inv = Matrix.Invert(this.racine.computeWorldMatrix(true)), P = this.p.map((v) => { const o = Vector3.TransformCoordinates(new Vector3(...v), inv); return [o.x, o.y, o.z] as V; }), R = this.r0, d = (l: V[], i: number, j: number) => sub(l[j]!, l[i]!), I = sq.idx;
    const cadre = (a: number, b: number, g: number, h: number): Q => { const x = d(R, a, b), y = d(R, g, h), X = d(P, a, b), Y = d(P, g, h), n = nor(cross(x, y)), M = nor(cross(X, Y)); return repere(x, n, X, M); }, bassin = cadre(0, 1, 10, 13), thorax = cadre(1, 2, 4, 7), cou = mulQ(arc(rot(thorax, d(R, 2, 3)), d(P, 2, 3)), thorax), tete = mulQ(arc(rot(cou, d(R, 3, 18)), d(P, 3, 18)), cou);
    sq.racine[0] = P[0]![0] - R[0]![0]; sq.racine[1] = P[0]![1] - R[0]![1]; sq.racine[2] = P[0]![2] - R[0]![2]; const pose = (n: string, q: Q) => { sq.poserMonde(I[n]!, q); sq.directe(I[n]!); };
    pose('root', bassin); ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((n, i) => pose(n, slerpQ(bassin, thorax, (i + 1) / 5))); pose('neck01', slerpQ(thorax, cou, 0.6)); pose('neck02', cou); pose('head', tete);
    for (const [c, s, h] of [['.L', 4, 10], ['.R', 7, 13]] as const) {
      const f = (base: Q, a: number, b: number) => mulQ(arc(rot(base, d(R, a, b)), d(P, a, b)), base), ua = f(thorax, s, s + 1), la = f(ua, s + 1, s + 2); pose('clavicle' + c, thorax); pose('shoulder01' + c, thorax); pose('upperarm01' + c, ua); pose('upperarm02' + c, ua); pose('lowerarm01' + c, la); pose('lowerarm02' + c, la); pose('wrist' + c, la);
      const ul = f(bassin, h, h + 1), ll = f(ul, h + 1, h + 2), t = c === '.L' ? 16 : 17, ft = f(ll, h + 2, t); pose('upperleg01' + c, ul); pose('upperleg02' + c, ul); pose('lowerleg01' + c, ll); pose('lowerleg02' + c, ll); pose('foot' + c, ft); pose('toe2-1' + c, ft);
    }
    sq.directe(); void dot;
  }
}
const rot = (q: Q, v: V): V => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
