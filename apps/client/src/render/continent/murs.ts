/**
 * Murs de soutènement et de corniche. Le nu suit les tronçons de l'ouvrage (gen/voutes.ts, `pansDe`), la collision lit
 * les mêmes pans. Trois familles : moellons à contreforts, moellons à cordons, béton à pilastres.
 */
import { fbm } from '@roader/world/noise';
import { type Ouvrage, type Pan } from '@roader/world/gen';
import type { Geometrie, Skin, V3 } from '../world/geometrie.ts';
import { lisse, Trace, type Mode, type P2 } from './trace.ts';

const TONS: Record<string, [V3, V3][]> = { foret: [[[0.33, 0.33, 0.32], [0.43, 0.43, 0.42]], [[0.27, 0.27, 0.26], [0.38, 0.37, 0.35]]], bocage: [[[0.43, 0.39, 0.32], [0.54, 0.50, 0.42]], [[0.36, 0.34, 0.31], [0.46, 0.44, 0.40]]], sec: [[[0.45, 0.38, 0.29], [0.55, 0.47, 0.37]], [[0.44, 0.33, 0.25], [0.53, 0.41, 0.31]]] };
const BETON: V3[] = [[0.42, 0.405, 0.37], [0.37, 0.37, 0.355], [0.45, 0.42, 0.365]];
/** demi-épaisseur : celle des boîtes de collision */ const T = 0.25;

class Mur extends Trace {
  readonly mur: Skin; readonly taille: Skin; readonly beton: boolean; readonly cordons: boolean;
  constructor(b: Geometrie, readonly tout: Ouvrage, readonly pan: Pan, ox: number, oz: number, ici: (x: number, z: number) => boolean) {
    super(b, { ...tout, axe: pan.axe, largeur: T * 2, piles: [], culees: [{ ...pan.axe[0]!, sol: pan.bas[0]! }, { ...pan.axe[pan.axe.length - 1]!, sol: pan.bas[pan.bas.length - 1]! }] }, ox, oz, ici);
    const u = pan.genre, L = TONS[/desert|mesa|mediterranee|sable/.test(tout.biome) ? 'sec' : /bocage|plaine|littoral|cote/.test(tout.biome) ? 'bocage' : 'foret']!, [p, c] = L[Math.floor(pan.h * 13) % L.length]!; this.beton = u === 'beton'; this.cordons = u === 'cordons';
    const g = BETON[Math.floor(pan.h * 17) % BETON.length]!; this.mur = this.beton ? { l: 3, c: g, r: 0.95, s: 2.7 } : { l: 8, c: p, r: 1, s: 2.4 }; this.taille = this.beton ? { l: 3, c: [g[0] * 1.06, g[1] * 1.06, g[2] * 1.05], r: 0.95, s: 2.2 } : { l: 2, c, r: 0.96, s: 2.6 };
  }
  private lu(L: number[], s: number) { const n = L.length - 1, u = Math.max(0, Math.min(n, (s / this.A.long) * n)), k = Math.min(n - 1, Math.floor(u)); return L[k]! + (L[k + 1]! - L[k]!) * (u - k); }
  bas(s: number) { return Math.max(this.lu(this.pan.bas, s), this.sol(s) - 1.2); }
  /** terrain au pied du nu : le remblai d'une corniche monte presque jusqu'en haut */ sol(s: number) { return this.lu(this.pan.pied, s); }
  /** fruit : le nu recule vers le haut, sans jamais sortir de la boîte */ nu(y: number, bas: number) { return T - Math.min(0.2, Math.max(0, (y - bas) * 0.024)); }
  teinte(s: number, y: number, pied: number, haut: number): V3 { return this.beton ? this.sale(s, y, pied, haut) : this.patine(s, y, pied, haut, 4); }

  dessiner(mode: Mode, leger: boolean) {
    if (mode === 'peau') { this.relief(); return; } const loin = mode === 'loin', pas = loin ? 8 : leger ? 3 : 2, rang = loin ? 6 : leger ? 2.6 : 1.7, g = this.pan.face, z = this.mur.s!, k = this.mur;
    this.coupes(pas, (a, c, m) => {
      const ba = this.bas(a), bc = this.bas(c), ha = this.y(a) - 0.24, hc = this.y(c) - 0.24, n = Math.max(1, Math.round(Math.max(ha - ba, hc - bc) / rang)), pied = this.sol(m);
      for (let j = 0; j < n; j++) { const f = (b: number, h: number, i: number) => b + ((h - b) * i) / n, q = [[a, f(ba, ha, j), ba], [c, f(bc, hc, j), bc], [c, f(bc, hc, j + 1), bc], [a, f(ba, ha, j + 1), ba]] as const; this.face(q.map(([s, y, b]) => this.p(s, g * this.nu(y, b), y)), this.d(m, 0, g, 0.024), k, q.map(([s, y]): P2 => [s / z, -y / z]), q.map(([s, y]) => this.teinte(s, y, pied, this.y(s)))); }
      const x = this.nu(ha, ba); this.couvre(a, c, loin ? [[-T - 0.03, -0.24], [-T - 0.03, 0], [x + 0.08, 0], [x + 0.08, -0.24]] : [[-T, -0.25], [-T - 0.06, -0.2], [-T - 0.06, 0], [x + 0.08, 0], [x + 0.08, -0.2], [x, -0.25]]);
      { const q = [[a, -1.4], [c, -1.4], [c, -0.24], [a, -0.24]] as const; this.face(q.map(([s, h]) => this.p(s, -g * T, this.y(s) + h)), this.d(m, 0, -g, 0), k, q.map(([s, h]): P2 => [-s / z, -(this.y(s) + h) / z]), q.map(([s, h]) => { const v = this.teinte(s, this.y(s) + h, this.y(s) - 0.8, 99); return h < -1 ? [v[0] * 0.7, v[1] * 0.7, v[2] * 0.65] : v; })); }
      if (this.cordons && !loin) for (let h = 3.4; h < Math.min(ha - this.sol(a), hc - this.sol(c)) - 1.4; h += 3.4) this.cordon(a, c, h);
    });
    for (const [s, d] of [[0, -1], [this.A.long, 1]] as const) { if (!this.chez(s - d * 0.1)) continue; const b = this.bas(s), h = this.y(s), q: [number, number][] = [[-T - 0.02, b], [T, b], [this.nu(h, b), h - 0.02], [-T - 0.02, h - 0.02]]; this.face(q.map(([x, y]) => this.p(s, g * x, y)), this.d(s, d, 0, 0), k, q.map(([x, y]): P2 => [x / z, -y / z]), q.map(([, y]) => this.teinte(s, y, this.sol(s), h))); }
    this.risberme(pas); this.appuisMur(loin);
  }
  /** Bande de terre entre le mur et le talus, au ras du couronnement : sans elle le mur serait une plaque devant un creux. */
  private risberme(pas: number) { const g = this.pan.face, k: Skin = { l: 1, c: [0.125, 0.12, 0.065], r: 1, s: 2.2 }; if (this.tout.genre !== 'corniche') this.coupes(pas, (a, c, m) => { const F = (s: number) => this.lu(this.pan.fond, s) + 0.35, P = (s: number, d: number, y: number) => this.p(s, -g * d, this.y(s) + y), t = (s: number, d: number) => 0.8 + 0.4 * fbm(s / 2.5, d, 2, 9); this.face([P(a, T, -0.12), P(c, T, -0.12), P(c, F(c), 0.02), P(a, F(a), 0.02)], this.d(m, 0, 0, 1), k, [[a / 2.2, 0], [c / 2.2, 0], [c / 2.2, F(c) / 2.2], [a / 2.2, F(a) / 2.2]], [t(a, 0), t(c, 0), t(c, 1), t(a, 1)]); }); }
  /** Couronnement, au-dessus du terrain retenu ou de l'accotement. */
  private couvre(a: number, c: number, S: P2[]) { this.bande(a, c, S, this.pan.face, this.taille, (s, i) => (i > S.length - 2 || !i ? 0.7 : this.vieux(s, i))); }
  private cordon(a: number, c: number, h: number) {
    const g = this.pan.face, Y = (s: number) => this.sol(s) + h, P = (s: number, e: number, y: number) => this.p(s, g * (this.nu(Y(s), this.bas(s)) + e), Y(s) + y), k = this.taille, z = k.s!, m = (a + c) / 2, t = this.teinte(m, Y(m), this.sol(m), this.y(m)), f = (p: V3[], n: V3, v: V3 | number) => this.face(p, n, k, [[a / z, 0], [c / z, 0], [c / z, 0.1], [a / z, 0.1]], [v, v, v, v]);
    f([P(a, 0.07, 0), P(c, 0.07, 0), P(c, 0.07, 0.24), P(a, 0.07, 0.24)], this.d(m, 0, g, 0), t); f([P(a, -0.02, 0.27), P(c, -0.02, 0.27), P(c, 0.07, 0.24), P(a, 0.07, 0.24)], this.d(m, 0, g * 0.3, 1), 1); f([P(a, -0.02, 0), P(c, -0.02, 0), P(c, 0.07, 0), P(a, 0.07, 0)], [0, -1, 0], 0.4);
  }
  /** Contreforts de pierre à glacis, ou pilastres de béton ; mêmes volumes que la collision. */
  private appuisMur(loin: boolean) {
    const g = this.pan.face, k = this.beton ? this.taille : this.mur, z = k.s!; for (const c of this.pan.appuis) { const s = (this.A.long * c.k) / (this.pan.axe.length - 1); if (!this.chez(s)) continue; const w = c.w / 2, b = this.bas(s) - 0.1, h = c.y1, x1 = T + c.e, pied = this.sol(s), x0 = this.nu(h, b) - 0.03, gl = this.beton ? 0.08 : 0.75, n = loin ? 1 : Math.max(1, Math.round((h - b) / 1.7));
      for (let j = 0; j < n; j++) { const y0 = b + ((h - gl - b) * j) / n, y1 = b + ((h - gl - b) * (j + 1)) / n, t = (l: number, y: number) => this.teinte(s + l, y, pied, this.y(s)); this.face([this.p(s - w, g * x1, y0), this.p(s + w, g * x1, y0), this.p(s + w, g * x1, y1), this.p(s - w, g * x1, y1)], this.d(s, 0, g, 0), k, [[(s - w) / z, -y0 / z], [(s + w) / z, -y0 / z], [(s + w) / z, -y1 / z], [(s - w) / z, -y1 / z]], [t(-w, y0), t(w, y0), t(w, y1), t(-w, y1)]);
        for (const e of [1, -1]) this.face([this.p(s + e * w, g * (x0 - 0.1), y0), this.p(s + e * w, g * x1, y0), this.p(s + e * w, g * x1, y1), this.p(s + e * w, g * (x0 - 0.1), y1)], this.d(s, e, 0, 0), k, [[x0 / z, -y0 / z], [x1 / z, -y0 / z], [x1 / z, -y1 / z], [x0 / z, -y1 / z]], [t(e * w, y0), t(e * w, y0), t(e * w, y1), t(e * w, y1)]); }
      const y = h - gl; this.face([this.p(s - w, g * x1, y), this.p(s + w, g * x1, y), this.p(s + w, g * x0, h), this.p(s - w, g * x0, h)], this.d(s, 0, g * gl, x1 - x0), this.taille, undefined, [0.95, 0.95, 0.8, 0.8]); for (const e of [1, -1]) this.face([this.p(s + e * w, g * (x0 - 0.1), y), this.p(s + e * w, g * x1, y), this.p(s + e * w, g * x0, h)], this.d(s, e, 0, 0), k, undefined, [0.9, 0.9, 0.9]); }
  }
  // ------------------------------------------------------------------ de près
  private relief() { this.barbacanes(); if (this.beton) this.banches(); else { this.moellons(); this.tablettes(); this.chaines(); } }
  /** Trous d'évacuation en quinconce, avec leur bavette d'humidité. */
  private barbacanes() {
    const g = this.pan.face, L = this.A.long; for (let s = 1.6, i = 0; s < L - 1; s += 3.1, i++) { if (!this.chez(s)) continue; const b = this.bas(s), pied = this.sol(s), N = this.y(s) - pied > 5 ? 2 : 1; for (let r = 0; r < N; r++) { const x = s + (r ? 1.55 : 0), y = pied + 0.7 + r * 2.5 + (this.h() - 0.5) * 0.2, e = this.nu(y, b); if (x > L - 0.5 || y > this.y(x) - 0.6) continue;
      const R = (w: number, h0: number, h1: number, plus: number) => [this.p(x - w, g * (e + plus), y + h0), this.p(x + w, g * (e + plus), y + h0), this.p(x + w, g * (e + plus), y + h1), this.p(x - w, g * (e + plus), y + h1)]; if (this.beton) this.face(R(0.075, -0.075, 0.075, 0.012), this.d(x, 0, g, 0), this.taille, undefined, [1.2, 1.2, 1.2, 1.2]); else this.pierre(R(0.17, -0.15, 0.17, 0), this.d(x, 0, g, 0), 0.035, this.taille, 0.9, 0.02);
      this.face(R(0.05, -0.05, 0.05, this.beton ? 0.016 : 0.045), this.d(x, 0, g, 0), { l: -1, c: [0.02, 0.02, 0.018], r: 1, z: 0.01 }); } }
  }
  /** Pierres qui débordent, plus grosses vers le pied : le mur n'est pas une image collée. */
  private moellons() {
    const g = this.pan.face, H = 0.42; for (let s = 0.4; s < this.A.long - 0.7; s += 0.62) { if (!this.chez(s)) continue; const b = this.bas(s), pied = this.sol(s), top = this.y(s) - 0.4; for (let y = pied - 0.2 + this.h() * H; y < top - 0.3; y += H * (0.8 + this.h() * 0.6)) { const bas = 1 - lisse(0.5, 4, y - pied); if (this.h() > 0.17 + bas * 0.16) continue; const l = 0.24 + this.h() * 0.3 + bas * 0.14, u = 0.16 + this.h() * 0.15 + bas * 0.06, x = s + this.h() * 0.3, j = () => (this.h() - 0.5) * 0.08, t = this.patine(x, y, pied, this.y(s), 4), f = 0.8 + this.h() * 0.36;
      this.pierre([[0, 0], [l, 0], [l, u], [0, u]].map(([a, c]) => this.p(x + a! + j(), g * this.nu(y + c!, b), y + c! + j())), this.d(x, 0, g, 0), 0.022 + this.h() * 0.04, { ...this.taille, c: this.mur.c }, [t[0] * f, t[1] * f, t[2] * f * 0.97], 0.05); } }
  }
  private tablettes() { const g = this.pan.face; this.coupes(1.05, (a, c, m) => { const x = this.nu(this.y(m), this.bas(m)) + 0.08, u = 0.02 + this.h() * 0.035, h = 0.012 + this.h() * 0.035, t = this.vieux(m, 1), A = a + 0.01, C = c - 0.012, P = (s: number, w: number, y: number) => this.p(s, g * w, this.y(s) + y), f = 0.9 + this.h() * 0.22, q: V3 = [t[0] * f, t[1] * f, t[2] * f], k = this.taille; this.face([P(A, x + u, -0.22), P(C, x + u, -0.22), P(C, x + u, h - 0.03), P(A, x + u, h - 0.03)], this.d(m, 0, g, 0), k, undefined, [q, q, q, q]); this.face([P(A, x + u, h - 0.03), P(C, x + u, h - 0.03), P(C, x + u - 0.05, h), P(A, x + u - 0.05, h)], this.d(m, 0, g, 1), k, undefined, [q, q, q, q]); this.face([P(A, -T - 0.09, h), P(C, -T - 0.09, h), P(C, x + u - 0.05, h), P(A, x + u - 0.05, h)], [0, 1, 0], k, undefined, [q, q, q, q]); this.face([P(A, -T - 0.09, -0.2), P(C, -T - 0.09, -0.2), P(C, -T - 0.09, h), P(A, -T - 0.09, h)], this.d(m, 0, -g, 0), k, undefined, [q, q, q, q]); this.face([P(A, x - 0.1, -0.22), P(C, x - 0.1, -0.22), P(C, x + u, -0.22), P(A, x + u, -0.22)], [0, -1, 0], k, undefined, [0.4, 0.4, 0.4, 0.4]); for (const [s, d] of [[A, -1], [C, 1]] as const) this.face([P(s, -T - 0.09, -0.2), P(s, x + u, -0.22), P(s, x + u, h - 0.03), P(s, -T - 0.09, h)], this.d(s, d, 0, 0), k, undefined, [0.5, 0.5, 0.5, 0.5]); }); }
  /** Pierres de taille aux deux bouts et aux arêtes des contreforts. */
  private chaines() {
    const g = this.pan.face; for (const [s, d] of [[0, -1], [this.A.long, 1]] as const) { if (!this.chez(s - d * 0.1)) continue; const b = this.bas(s), pied = this.sol(s); let k = 0; for (let y = pied - 0.4; y < this.y(s) - 0.55; y += 0.44, k++) { const l = k & 1 ? 0.72 : 0.44, x = this.nu(y, b), x1 = this.nu(y + 0.42, b); this.pierre([this.p(s, g * x, y), this.p(s - d * l, g * x, y), this.p(s - d * l, g * x1, y + 0.42), this.p(s, g * x1, y + 0.42)], this.d(s, 0, g, 0), 0.04, this.taille, this.patine(s, y, pied, this.y(s), 4)); } }
    for (const c of this.pan.appuis) { const s = (this.A.long * c.k) / (this.pan.axe.length - 1); if (!this.chez(s)) continue; const w = c.w / 2, x = T + c.e, pied = this.sol(s); let k = 0; for (let y = pied - 0.4; y < c.y1 - 1.2; y += 0.4, k++) for (const e of [1, -1]) { const l = k & 1 ? 0.42 : 0.27; this.pierre([this.p(s + e * w, g * x, y), this.p(s + e * (w - l), g * x, y), this.p(s + e * (w - l), g * x, y + 0.38), this.p(s + e * w, g * x, y + 0.38)], this.d(s, 0, g, 0), 0.03, this.taille, this.patine(s + e, y, pied, 99, 4)); this.pierre([this.p(s + e * w, g * x, y), this.p(s + e * w, g * (x - 0.3), y), this.p(s + e * w, g * (x - 0.3), y + 0.38), this.p(s + e * w, g * x, y + 0.38)], this.d(s, e, 0, 0), 0.03, this.taille, this.patine(s + e, y, pied, 99, 4)); } }
  }
  /** Béton : lignes de coffrage, trous de banche, reprises plus claires. */
  private banches() {
    const g = this.pan.face, noir: Skin = { l: -1, c: [0.09, 0.088, 0.08], r: 1, z: 0.008 }; this.coupes(2.6, (a, c, m) => { const b = this.bas(m), pied = this.sol(m), top = Math.min(this.y(a), this.y(c)), R = (s0: number, s1: number, y0: number, y1: number, k: Skin, e = 0.006, t = 1) => this.face([this.p(s0, g * (this.nu(y0, b) + e), y0), this.p(s1, g * (this.nu(y0, b) + e), y0), this.p(s1, g * (this.nu(y1, b) + e), y1), this.p(s0, g * (this.nu(y1, b) + e), y1)], this.d(m, 0, g, 0), k, undefined, [t, t, t, t]);
      for (let y = Math.ceil((pied - 0.3) / 1.25) * 1.25; y < top - 0.3; y += 1.25) { R(a, c, y, y + 0.014, noir); for (const f of [0.22, 0.78]) { const x = a + (c - a) * f; if (y + 0.7 < top - 0.3) R(x - 0.017, x + 0.017, y + 0.6, y + 0.634, noir); } } R(a, a + 0.014, pied - 0.3, this.y(a) - 0.26, noir);
      if (top - pied > 4.8 && fbm(m, 3, 2, 41) > 0.6) R(a + 0.2, a + 0.9 + this.h() * 0.7, pied + 1 + this.h() * 2, pied + 2 + this.h() * 2.4, this.mur, 0.01, 1.22); });
  }
}
export function murs(b: Geometrie, o: Ouvrage, ox: number, oz: number, ici: (x: number, z: number) => boolean, mode: Mode, leger: boolean) { for (const p of o.pans ?? []) new Mur(b, o, p, ox, oz, ici).dessiner(mode, leger); }
