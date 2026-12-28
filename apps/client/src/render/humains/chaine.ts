/** Pièces pendantes : une corde de points reliés, simulée simplement, pilote les os annexes (pointe de bonnet de trois mètres, pompon). */
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Corps } from './corps.ts';
import type { MetaPiece } from './habit.ts';
import { add, arc, len, mulQ, type Q, rotQ, sub, type V } from './math.ts';
import { NANNEXE, type Squelette } from './squelette.ts';

export class Chaine {
  private repos: V[]; private p: V[] = []; private a: V[] = []; private L: number[]; private os: number; private m = new Matrix(); private inv = new Matrix(); private q: Q[] = [];
  constructor(private sq: Squelette, m: MetaPiece, B: Float32Array, _c: Corps) {
    // points liés comme la pièce : trois sommets du corps et un décalage
    const e = [1, 1, 1].map((_, k) => { const x = m.ech[k]; return x ? Math.abs(B[x[0] * 3 + k]! - B[x[1] * 3 + k]!) / x[2] : 0.1; });
    this.repos = m.chaine!.slice(0, NANNEXE + 1).map((r) => [0, 1, 2].map((k) => B[r[0]! * 3 + k]! + r[k + 1]! * e[k]!) as V); this.L = this.repos.slice(1).map((v, i) => len(sub(v, this.repos[i]!))); this.os = sq.idx[m.os ?? 'head']!;
  }
  /** `porte` : assis ou à bord, ce qui pend suit le véhicule au lieu de flotter à sa vitesse. */ private av: V | null = null;
  pas(dt: number, r: TransformNode, porte = false) {
    const s = this.sq, M = r.computeWorldMatrix(true), w = (v: V): V => { const o = Vector3.TransformCoordinates(new Vector3(...v), M); return [o.x, o.y, o.z]; }, tete = (v: V): V => add(s.p(this.os), rotQ(s.monde, sub(v, s.r(this.os)), this.os * 4)), n = this.repos.length;
    const ici: V = [M.m[12]!, M.m[13]!, M.m[14]!]; if (porte && this.av) { const d = sub(ici, this.av); this.p = this.p.map((v) => add(v, d)); this.a = this.a.map((v) => add(v, d)); } this.av = ici;
    const but = this.repos.map((v) => w(tete(v))); if (!this.p.length || len(sub(this.p[0]!, but[0]!)) > 2) { this.p = but.map((v) => [...v] as V); this.a = but.map((v) => [...v] as V); }
    const t = Math.min(dt, 0.033), sol = r.absolutePosition.y + 0.05, hd = w(add(s.p(this.os), rotQ(s.monde, [0, 0.1, 0.03], this.os * 4)));
    for (let i = 1; i < n; i++) { const p = this.p[i]!, a = this.a[i]!, v = sub(p, a); this.a[i] = [...p] as V; const f = 0.965; this.p[i] = [p[0] + v[0] * f, Math.max(sol, p[1] + v[1] * f - 9.8 * t * t), p[2] + v[2] * f]; }
    for (let k = 0; k < 8; k++) { this.p[0] = but[0]!; for (let i = 1; i < n; i++) { const a = this.p[i - 1]!, b = this.p[i]!, d = sub(b, a), l = len(d) || 1e-6, c = (l - this.L[i - 1]!) / l, wa = i === 1 ? 0 : 0.5; this.p[i - 1] = add(a, d, c * wa); this.p[i] = add(b, d, -c * (1 - wa)); const h = sub(this.p[i]!, hd), lh = len(h), rt = 0.135; if (lh < rt) this.p[i] = add(hd, h, rt / (lh || 1)); }
}
    if (n > 2) this.p[1] = add(this.p[1]!, sub(but[1]!, this.p[1]!), 0.12);
    M.invertToRef(this.inv); const loc = this.p.map((v) => { const o = Vector3.TransformCoordinates(new Vector3(...v), this.inv); return [o.x, o.y, o.z] as V; }); let q: Q = s.q(this.os);
    for (let i = 0; i < NANNEXE; i++) { const k = Math.min(i, n - 2), d0 = rotQ(q, sub(this.repos[k + 1]!, this.repos[k]!)); q = mulQ(arc(d0, sub(loc[k + 1]!, loc[k]!)), q); this.q[i] = q; s.matrice(s.n + i, q, 0, this.repos[k]!, 0, loc[k]!, 0); }
    void this.m;
  }
  dispose() { const s = this.sq; for (let i = s.n; i < s.n + NANNEXE; i++) { const o = i * 16; s.mats.fill(0, o, o + 16); s.mats[o] = s.mats[o + 5] = s.mats[o + 10] = s.mats[o + 15] = 1; } }
}
