/**
 * Ponts de pierre, dessinés pierre à pierre dans la maille « bâti » de leur case : aucun appel de dessin de plus. Les formes (axe, appuis,
 * voûtes) viennent de gen/voutes.ts, que la collision lit aussi. Loin : la silhouette. Dans une case détaillée : le corps, bandeaux compris.
 * À moins de 70 m, hors qualité « bas » : une peau de pierres en relief posée par-dessus, calculée à part (voir peaux.ts).
 */
import { fbm } from '@roader/world/noise';
import { axeDe, becDe, DESSINES, intrados, PIERRE, voutesDe, type MondeGen, type Voute } from '@roader/world/gen';
import type { Geometrie, Skin, V3 } from '../world/geometrie.ts';
import { Beton } from './beton.ts';
import { Bois, Fer } from './charpente.ts';
import { Haubans, Levant, Suspendu } from './grands.ts';
import { murs } from './murs.ts';
import { lisse, Trace, type Mode, type P2 } from './trace.ts';

/** teintes de pierre par région : nu du mur, pierre de taille */
const TONS: Record<string, [V3, V3][]> = {
  gres: [[[0.40, 0.33, 0.25], [0.50, 0.42, 0.32]], [[0.43, 0.32, 0.24], [0.52, 0.38, 0.28]]], calcaire: [[[0.45, 0.41, 0.33], [0.56, 0.52, 0.43]], [[0.42, 0.40, 0.35], [0.54, 0.51, 0.45]]],
  granit: [[[0.33, 0.33, 0.32], [0.43, 0.43, 0.42]], [[0.36, 0.34, 0.32], [0.46, 0.43, 0.40]]], schiste: [[[0.25, 0.26, 0.26], [0.36, 0.36, 0.35]], [[0.29, 0.27, 0.25], [0.44, 0.40, 0.34]]],
};
const REGION: Record<string, (keyof typeof TONS)[]> = { foret: ['granit', 'schiste', 'gres'], montagne: ['granit', 'schiste'], haute: ['schiste', 'granit'], lande: ['granit', 'gres'], bocage: ['calcaire', 'gres', 'granit'], mediterranee: ['calcaire', 'gres'] };
export const CELLULE = 32;
class Macon extends Trace {
  readonly V: Voute[]; readonly mur: Skin; readonly taille: Skin; readonly rouleaux: number;
  constructor(...a: ConstructorParameters<typeof Trace>) {
    super(...a); const o = this.o; this.V = voutesDe(this.P, this.A);
    const L = REGION[o.biome] ?? ['calcaire', 'gres', 'granit'], T = TONS[L[Math.floor(this.r(1) * L.length)]!]!, [p, c] = T[Math.floor(this.r(2) * T.length)]!; this.rouleaux = this.r(4) < 0.35 ? 2 : 1;
    this.mur = { l: 8, c: p, r: 1, s: 2.1 }; this.taille = { l: 2, c, r: 0.96, s: 2.6 };
  }
  /** Point de l'intrados à l'angle a, et sa normale sortante, dans le plan (s, y). */
  arc(v: Voute, a: number): { s: number; y: number; n: P2 } { const r = (v.s1 - v.s0) / 2, f = v.y1 - v.y0, s = (v.s0 + v.s1) / 2 - r * Math.cos(a), n: P2 = [-Math.cos(a) / r, Math.sin(a) / f], l = Math.hypot(...n); return { s, y: intrados(v, s, this.y(s)), n: [n[0] / l, n[1] / l] }; }
  /** Angles à longueur d'arc égale : les claveaux ont tous la même largeur. */
  angles(v: Voute, pas: number, impair = false): number[] { const N = 96, L = [0]; let p = this.arc(v, 0); for (let i = 1; i <= N; i++) { const q = this.arc(v, (Math.PI * i) / N); L.push(L[i - 1]! + Math.hypot(q.s - p.s, q.y - p.y)); p = q; } const T = L[N]!; let n = Math.max(4, Math.round(T / pas)); if (impair) n |= 1; const o: number[] = []; let i = 0; for (let k = 0; k <= n; k++) { const c = (T * k) / n; while (i < N - 1 && L[i + 1]! < c) i++; o.push((Math.PI * (i + (c - L[i]!) / (L[i + 1]! - L[i]! || 1))) / N); } return o; }

  dessiner(mode: Mode, leger: boolean) {
    const k = leger ? 1.4 : 1; if (mode === 'peau') { this.bandeaux(0.4, 1); this.chaines(); this.moellons(0.24); this.becs(mode); this.couronne(mode, 0.95); this.bouts(mode); return; }
    if (mode === 'loin') { this.tympans(2.4, 4); this.douelles(2.4, 1); } else { this.tympans(k, 1.4 * k); this.douelles(k, leger ? 2 : 3); this.bandeaux(0.6 * k, 0); } this.tablier(mode === 'loin' ? 4 : 2); this.becs(mode); this.couronne(mode, mode === 'loin' ? 4 : 2); this.bouts(mode);
  }
  // ------------------------------------------------------------------ parties
  /** Tympans, piles vues de côté et nu extérieur du parapet : une nappe par face, percée des arches. */
  tympans(pas: number, haut: number) {
    const X = new Set<number>([0, this.A.long]); for (const v of this.V) for (const a of this.angles(v, pas)) X.add(+this.arc(v, a).s.toFixed(4)); for (const p of this.P) { X.add(Math.max(0, p.s - p.e)); X.add(Math.min(this.A.long, p.s + p.e)); } const S = [...X].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1]! > 0.004), sz = this.mur.s!;
    for (let i = 1; i < S.length; i++) { const a = S[i - 1]!, c = S[i]!, m = (a + c) / 2; if (!this.chez(m)) continue; const v = this.V.find((q) => m > q.s0 && m < q.s1), pied = this.pied(m), ya = this.y(a), yc = this.y(c), ba = v ? intrados(v, a, ya) : pied - 1.6, bc = v ? intrados(v, c, yc) : pied - 1.6, ha = ya + PIERRE.parapet - 0.13, hc = yc + PIERRE.parapet - 0.13, n = Math.max(1, Math.ceil((Math.max(ha - ba, hc - bc)) / haut));
      for (const g of [1, -1]) for (let k = 0; k < n; k++) { const y = (b: number, h: number, t: number) => b + ((h - b) * t) / n, q: P2[] = [[a, y(ba, ha, k)], [c, y(bc, hc, k)], [c, y(bc, hc, k + 1)], [a, y(ba, ha, k + 1)]]; this.face(q.map(([s, h]) => this.p(s, g * this.W, h)), this.d(m, 0, g, 0), this.mur, q.map(([s, h]): P2 => [(g * s) / sz, -h / sz]), q.map(([s, h]) => this.patine(s, h, pied, this.y(s), g * 9))); } }
  }
  /** Douelle : l'appareil suit la voûte, rangs parallèles aux naissances. Joues des piles et des culées.
   * Même pas que les tympans et 3 cm de débord sous le bandeau : sinon un jour laisse passer le soleil. */
  douelles(pas: number, bandes: number) {
    const voute: Skin = { l: 6, c: this.mur.c, r: 1, s: 2.4 }, sv = voute.s!, sz = this.mur.s!, W = this.W + 0.03; for (const v of this.V) { const T = this.angles(v, pas); let u = 0; for (let i = 1; i < T.length; i++) { const a = this.arc(v, T[i - 1]!), c = this.arc(v, T[i]!), l = Math.hypot(c.s - a.s, c.y - a.y), m = (a.s + c.s) / 2; u += l; if (!this.chez(m)) continue;
        for (let k = 0; k < bandes; k++) { const x0 = -W + (2 * W * k) / bandes, x1 = -W + (2 * W * (k + 1)) / bandes, n = this.d(m, -(a.n[0] + c.n[0]) / 2, 0, -(a.n[1] + c.n[1]) / 2), t = (s: number, y: number, x: number): V3 => { const q = this.patine(x * 1.3, u + v.s0, u - l < 2 ? u - l : -9, 99, 3), e = 0.62 + 0.38 * (Math.abs(x) / W) ** 2, w = 1 + 0.35 * lisse(0.6, 0.8, fbm(x * 0.8, u * 0.5 + v.s0, 3, 71)) * this.age; void s; void y; return [q[0] * e * w, q[1] * e * w, q[2] * e * w]; };
          this.face([this.p(a.s, x0, a.y), this.p(a.s, x1, a.y), this.p(c.s, x1, c.y), this.p(c.s, x0, c.y)], n, voute, [[x0 / sv, -(v.y0 + u - l) / sv], [x1 / sv, -(v.y0 + u - l) / sv], [x1 / sv, -(v.y0 + u) / sv], [x0 / sv, -(v.y0 + u) / sv]], [t(a.s, a.y, x0), t(a.s, a.y, x1), t(c.s, c.y, x1), t(c.s, c.y, x0)]); } }
      for (const [s, g] of [[v.s0, 1], [v.s1, -1]] as const) { if (!this.chez(s)) continue; const pied = this.pied(s - g * 0.4), y0 = pied - 1.6, y1 = intrados(v, s, this.y(s)), n = Math.max(1, Math.ceil((y1 - y0) / (pas * 1.6))); if (y1 - y0 < 0.05) continue; for (let k = 0; k < n; k++) for (let j = 0; j < bandes; j++) { const q: P2[] = [[j, k], [j + 1, k], [j + 1, k + 1], [j, k + 1]].map(([x, y]) => [-W + (2 * W * x!) / bandes, y0 + ((y1 - y0) * y!) / n]); this.face(q.map(([x, y]) => this.p(s, x, y)), this.d(s, g, 0, 0), this.mur, q.map(([x, y]): P2 => [x / sz, (g > 0 ? -y : y - 2 * v.y0 - u) / sz]), q.map(([x, y]) => { const t = this.patine(x, y, pied, 99, s), e = 0.66 + 0.34 * (Math.abs(x) / W) ** 2; return [t[0] * e, t[1] * e, t[2] * e]; })); } } }
  }
  /** Bandeaux : claveaux rayonnants en saillie, extrados irrégulier, clé plus forte ; parfois deux rouleaux. */
  bandeaux(pas: number, saillie: number) {
    for (const v of this.V) { const T = this.angles(v, pas, true), n = T.length - 1, ep = Math.min(0.62, 0.38 + (v.s1 - v.s0) * 0.014); for (let i = 0; i < n; i++) { const a = this.arc(v, T[i]!), c = this.arc(v, T[i + 1]!), m = (a.s + c.s) / 2; if (!this.chez(m)) continue; const cle = i === n >> 1, pied = this.pied(m);
        for (const g of [1, -1]) for (let r = 0; r < this.rouleaux; r++) { const e0 = r * ep * 0.62, e1 = r ? ep * 1.2 : this.rouleaux > 1 ? ep * 0.6 : ep * (cle ? 1.35 : 0.93 + this.h() * 0.16), h = (q: typeof a, e: number): V3 => { const s = q.s + q.n[0] * e, y = Math.min(q.y + q.n[1] * e, this.y(s) - 0.34); return this.p(s, g * this.W, y); };
          this.pierre([h(a, e0), h(c, e0), h(c, e1), h(a, e1)], this.d(m, 0, g, 0), (cle && !r ? 0.13 : r ? 0.035 : 0.07) - (saillie ? 0 : 0.025), this.taille, this.patine(m, (a.y + c.y) / 2, pied, this.y(m) + 1, g), 0.028); } }
    }
  }
  /** Moellons épars en légère saillie : le mur n'est jamais une surface plate. */
  moellons(part: number) {
    const W = this.W, H = 0.29; for (const g of [1, -1]) for (let s = 0.5; s < this.A.long - 0.6; s += 0.46) { const y = this.y(s), pied = this.pied(s), v = this.V.find((q) => s > q.s0 - 0.7 && s < q.s1 + 0.7), bas = v ? Math.max(intrados(v, Math.max(v.s0 + 0.01, Math.min(v.s1 - 0.01, s)), y), intrados(v, Math.max(v.s0 + 0.01, Math.min(v.s1 - 0.01, s + 0.6)), y)) + 1.05 : pied - 0.2; if (!this.chez(s)) continue;
      for (let h = bas + this.h() * H; h < y - 0.8; h += H * (0.8 + this.h() * 0.6)) { if (this.h() > part) continue; const l = 0.17 + this.h() * 0.27, x = s + this.h() * 0.3, u = 0.13 + this.h() * 0.13, j = () => (this.h() - 0.5) * 0.075, t = this.patine(x, h, pied, y, g * 9), f = 0.8 + this.h() * 0.36; this.pierre([[0, 0], [l, 0], [l, u], [0, u]].map(([a, c]) => this.p(x + a! + j(), g * W, h + c! + j())), this.d(x, 0, g, 0), 0.018 + this.h() * 0.035, { ...this.taille, c: this.mur.c }, [t[0] * f, t[1] * f, t[2] * f * 0.97], 0.045); } }
  }
  /** Chaînes d'angle des piles et des culées, assise de base plus large. */
  chaines() {
    for (const p of this.P) { if (!this.chez(p.s)) continue; const top = Math.min(...this.V.filter((v) => Math.abs(v.s0 - p.s - p.e) < 0.1 || Math.abs(v.s1 - p.s + p.e) < 0.1).map((v) => v.y0), this.y(p.s) - 0.4), W = this.W; let k = 0;
      for (let y = p.sol - 0.7; y < top - 0.1; y += 0.42, k++) for (const c of [1, -1]) for (const g of [1, -1]) { const s = p.s + c * p.e, l = k & 1 ? 0.62 : 0.4, w = k & 1 ? 0.4 : 0.62, h = Math.min(0.41, top - y), t = this.patine(s, y, p.sol, 99, g); this.pierre([this.p(s, g * W, y), this.p(s - c * l, g * W, y), this.p(s - c * l, g * W, y + h), this.p(s, g * W, y + h)], this.d(s, 0, g, 0), 0.03, this.taille, t); this.pierre([this.p(s, g * W, y), this.p(s, g * (W - w), y), this.p(s, g * (W - w), y + h), this.p(s, g * W, y + h)], this.d(s, c, 0, 0), 0.03, this.taille, t); } }
  }
  /** Avant-becs en éperon ou arrondis, assises marquées, chaperon en pointe adossé au mur. */
  becs(mode: Mode) { const fin = mode === 'peau';
    const rond = this.r(6) < 0.4, k = this.mur, sz = k.s!; for (const p of this.P) { if (p.pile < 0 || !this.chez(p.s)) continue; const y1 = becDe(this.o, this.P, this.A, p), y0 = p.sol - 1.6, N = rond ? 6 : 2, av = rond ? p.e * 1.05 : p.e * 0.98;
      for (const g of [1, -1]) { const C: P2[] = Array.from({ length: N + 1 }, (_, i) => { const a = (Math.PI * i) / N; return rond ? [-Math.cos(a) * p.e, Math.sin(a) * av] : [(i - 1) * p.e, i === 1 ? av : 0]; }), at = ([s, e]: P2, y: number, plus = 0): V3 => { const l = Math.hypot(s, e) || 1; return this.p(p.s + s + (s / l) * plus, g * (this.W + e + (e / l) * plus), y); };
        for (let i = 0; i < N; i++) { const a = C[i]!, c = C[i + 1]!, n = this.d(p.s, a[1] - c[1], g * (c[0] - a[0]), 0), L = Math.hypot(c[0] - a[0], c[1] - a[1]), m = mode === 'corps' ? Math.max(1, Math.round((y1 - y0) / 1.1)) : 1; if (!fin) for (let j = 0; j < m; j++) { const h0 = y0 + ((y1 - y0) * j) / m, h1 = y0 + ((y1 - y0) * (j + 1)) / m; this.face([at(a, h0), at(c, h0), at(c, h1), at(a, h1)], n, k, [[(i * L) / sz, -h0 / sz], [((i + 1) * L) / sz, -h0 / sz], [((i + 1) * L) / sz, -h1 / sz], [(i * L) / sz, -h1 / sz]], [this.patine(i, h0, p.sol, 99), this.patine(i + 1, h0, p.sol, 99), this.patine(i + 1, h1, p.sol, 99), this.patine(i, h1, p.sol, 99)]); }
          if (fin) { const hb = p.sol + 0.35; this.pierre([at(a, y0 + 0.4), at(c, y0 + 0.4), at(c, hb), at(a, hb)], n, 0.13, this.taille, this.patine(i, hb - 0.5, p.sol, 99), 0.05); this.pierre([at(a, y1 - 0.24), at(c, y1 - 0.24), at(c, y1), at(a, y1)], n, 0.1, this.taille, 0.95, 0.03); }
          if (fin) continue; const t = this.p(p.s, g * (this.W - 0.02), y1 + 1.15), A = at(a, y1, 0.07), B = at(c, y1, 0.07); this.face([A, B, t], [n[0], 0.9, n[2]], this.taille, [[0, 0], [L / 1.5, 0], [L / 3, 1]], [this.patine(i, 0.3, 0, 99), this.patine(i + 1, 0.3, 0, 99), 0.95]); } } }
  }
  /** Cordon, parapet, couronnement de pierres inégales, trottoir, barbacanes et leurs coulures. */
  couronne(mode: Mode, pas: number) { const fin = mode === 'peau';
    const L = this.A.long, W = this.W, m = PIERRE.mur, t = this.taille, n = Math.max(1, Math.round(L / pas)), inn = W - m - 0.02; for (let i = 0; i < n; i++) { const a = (L * i) / n, c = (L * (i + 1)) / n, q = (a + c) / 2; if (!this.chez(q)) continue; const ya = this.y(a), yc = this.y(c), H = PIERRE.parapet - 0.13, tr = PIERRE.trottoir;
      for (const g of [1, -1]) { const f = this.d(q, 0, -g, 0), s = this.mur.s!, P = (x: number, h: number, z: boolean) => this.p(z ? c : a, g * x, (z ? yc : ya) + h), bas: V3 = [0.66, 0.68, 0.56];
        /* trottoir et parapet se croisent : bord à bord, le décalage des ombres laisserait filer un trait de soleil */ if (!fin) this.face([P(inn, tr - 0.18, false), P(inn, tr - 0.18, true), P(inn, H + 0.05, true), P(inn, H + 0.05, false)], f, this.mur, [[a / s, 0], [c / s, 0], [c / s, -(H - tr) / s], [a / s, -(H - tr) / s]], [bas, bas, 1, 1]);
        if (!fin) this.face([P(this.half - 0.01, tr, false), P(this.half - 0.01, tr, true), P(inn + 0.2, tr, true), P(inn + 0.2, tr, false)], [0, 1, 0], { l: 6, c: [0.3, 0.285, 0.25], r: 1, s: 1.7 }, [[a / 1.7, 0], [c / 1.7, 0], [c / 1.7, 0.56], [a / 1.7, 0.56]], [0.95, 0.95, bas, bas]); if (!fin) this.face([P(this.half - 0.01, -0.3, false), P(this.half - 0.01, -0.3, true), P(this.half - 0.01, tr, true), P(this.half - 0.01, tr, false)], f, t, undefined, [0.6, 0.6, 1, 1]);
        if (!fin) { this.face([P(inn, H + 0.1, false), P(inn, H + 0.1, true), P(W, H + 0.1, true), P(W, H + 0.1, false)], [0, 1, 0], t); for (const [x, u] of [[inn, -g], [W, g]] as const) this.face([P(x, H, false), P(x, H, true), P(x, H + 0.1, true), P(x, H + 0.1, false)], this.d(q, 0, u, 0), t); this.face([P(W + 0.09, -0.34, false), P(W + 0.09, -0.34, true), P(W + 0.09, -0.06, true), P(W + 0.09, -0.06, false)], this.d(q, 0, g, 0), t); this.face([P(W, -0.06, false), P(W, -0.06, true), P(W + 0.09, -0.06, true), P(W + 0.09, -0.06, false)], [0, 1, 0], t); this.face([P(W, -0.34, false), P(W, -0.34, true), P(W + 0.09, -0.34, true), P(W + 0.09, -0.34, false)], [0, -1, 0], t, undefined, [0.5, 0.5, 0.5, 0.5]); continue; }
        this.pierre([P(W, -0.35, false), P(W, -0.35, true), P(W, -0.06, true), P(W, -0.06, false)], this.d(q, 0, g, 0), 0.13, t, this.vieux(q, g), 0.035); this.tablette(a, c, g, H, inn, W); } }
    if (fin) for (const p of this.P) if (p.pile >= 0 && this.chez(p.s)) for (const g of [1, -1]) { const y = this.y(p.s) - 0.62; this.pierre([this.p(p.s - 0.1, g * W, y - 0.1), this.p(p.s + 0.1, g * W, y - 0.1), this.p(p.s + 0.1, g * W, y + 0.08), this.p(p.s - 0.1, g * W, y + 0.08)], this.d(p.s, 0, g, 0), 0.3, t, 0.8, 0.02); this.face([this.p(p.s - 0.055, g * (W + 0.302), y - 0.05), this.p(p.s + 0.055, g * (W + 0.302), y - 0.05), this.p(p.s + 0.055, g * (W + 0.302), y + 0.04), this.p(p.s - 0.055, g * (W + 0.302), y + 0.04)], this.d(p.s, 0, g, 0), { l: -1, c: [0.02, 0.02, 0.018], r: 1, z: 0.01 }); }
  }
  /** Une pierre du couronnement : débord, dessus bombé, hauteur et aplomb inégaux ; il en manque parfois un éclat. */
  private tablette(a: number, c: number, g: number, H: number, x0: number, x1: number) {
    const j = 0.006 + this.h() * 0.012, d = (this.h() - 0.5) * 0.035, e = this.h() * 0.028, h = 0.13 + e, u = 0.055 + d, w = 0.075 - d, k = this.taille, A = a + j, C = c - j, cas = this.h() < 0.07 * this.age ? 0.05 : 0, f = 0.9 + this.h() * 0.22, q = this.vieux(a, g), T: V3 = [f * q[0], f * q[1], f * q[2]];
    const p = (s: number, x: number, y: number) => this.p(s, g * x, this.y(s) + y), S: P2[] = [[x0 - u, H], [x0 - u, H + h * 0.62], [x0 - u + 0.05, H + h - 0.015], [(x0 + x1) / 2, H + h + 0.012], [x1 + w - 0.05, H + h - 0.015 - cas], [x1 + w, H + h * 0.62 - cas], [x1 + w, H]]; for (let i = 1; i < S.length; i++) { const [xa, ya] = S[i - 1]!, [xc, yc] = S[i]!; this.face([p(A, xa, ya), p(C, xa, ya), p(C, xc, yc), p(A, xc, yc)], this.d((a + c) / 2, 0, g * (ya - yc), xc - xa), k, [[A / 1.5, xa / 1.5 + ya], [C / 1.5, xa / 1.5 + ya], [C / 1.5, xc / 1.5 + yc], [A / 1.5, xc / 1.5 + yc]], [T, T, T, T]); }
    this.face([p(A, x0 - u, H), p(C, x0 - u, H), p(C, x1 + w, H), p(A, x1 + w, H)], [0, -1, 0], k, undefined, [0.4, 0.4, 0.4, 0.4]); for (const [s, n] of [[A, -1], [C, 1]] as const) this.face(S.map(([x, y]) => p(s, x, y)), this.d(s, n, 0, 0), k, undefined, S.map(() => 0.5));
  }
  /** Bouts : piliers coiffés, murs en retour qui retiennent l'accotement. */
  bouts(mode: Mode) { const fin = mode === 'peau';
    const L = this.A.long, k = this.taille, W = this.W; for (const [s, d] of [[0.3, -1], [L - 0.3, 1]] as const) { if (!this.chez(s)) continue; const y = this.y(s), sol = this.pied(s), q = this.A.en(s), yaw = Math.atan2(q.tx, q.tz);
      for (const g of [1, -1]) { const [x, , z] = this.p(s, g * (W - 0.15), 0), b = this.b; b.at(x, y, z, yaw); const H = PIERRE.pilier, f = (w: number, h0: number, h1: number, t: number) => { const c = w / 2; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const p = (u: number, h: number): V3 => [nx * c + nz * u * c, h, nz * c - nx * u * c]; if (fin && h1 - h0 > 0.3) { const N = Math.round((h1 - h0) / 0.36); for (let i = 0; i < N; i++) { const a = h0 + ((h1 - h0) * i) / N, e = h0 + ((h1 - h0) * (i + 1)) / N; this.pierre([p(-1, a), p(1, a), p(1, e), p(-1, e)], [nx, 0, nz], 0.018, k, a < 0.3 ? [0.7 * t, 0.78 * t, 0.55 * t] : t, 0.025); } } else if (!fin) this.face([p(-1, h0), p(1, h0), p(1, h1), p(-1, h1)], [nx, 0, nz], k, undefined, [t, t, t, t]); } };
        f(0.6, -0.45, H - 0.28, 1); if (fin) { b.at(0, 0, 0); continue; } f(0.76, H - 0.28, H - 0.16, 1.05); for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { this.face([[nx * 0.38 + nz * 0.38, H - 0.16, nz * 0.38 - nx * 0.38], [nx * 0.38 - nz * 0.38, H - 0.16, nz * 0.38 + nx * 0.38], [0, H + 0.1, 0]], [nx * 0.5, 1, nz * 0.5], k, undefined, [0.95, 0.95, 0.85]); this.face([[nx * 0.38 + nz * 0.38, H - 0.28, nz * 0.38 - nx * 0.38], [nx * 0.38 - nz * 0.38, H - 0.28, nz * 0.38 + nx * 0.38], [0, H - 0.28, 0]], [0, -1, 0], k, undefined, [0.45, 0.45, 0.45]); } b.at(0, 0, 0);
        { const e = d < 0 ? 0 : L, i = W - PIERRE.mur; this.face([this.p(e, g * this.half, y - 0.45), this.p(e, g * i, y - 0.45), this.p(e, g * i, y + PIERRE.trottoir), this.p(e, g * this.half, y + PIERRE.trottoir)], this.d(s, d, 0, 0), k, undefined, [0.6, 0.6, 0.95, 0.95]); }
        // mur en retour : du bord de la chaussée à la fin de l'accotement, dessus en pente comme lui
        const z0 = s - d * 0.3, X = [this.half, this.half + 0.7, this.half + 3.2, this.half + PIERRE.retour], T = [-0.03, -0.09, -1.04, -1.12], fond = Math.min(sol - 1.5, y - 2.6), sz = this.mur.s!; for (const [e, n] of [[z0, -d], [z0 + d * 0.55, d]] as const) for (let i = 0; i < 3; i++) { const u = [X[i]!, X[i + 1]!, X[i + 1]!, X[i]!], h = [fond, fond, y + T[i + 1]!, y + T[i]!]; this.face(u.map((v, j) => this.p(e, g * v, h[j]!)), this.d(e, n, 0, 0), this.mur, u.map((v, j): P2 => [v / sz, -h[j]! / sz]), u.map((v, j) => this.patine(v, h[j]!, sol, y, 5))); }
        for (let i = 0; i < 3; i++) this.face([this.p(z0, g * X[i]!, y + T[i]!), this.p(z0, g * X[i + 1]!, y + T[i + 1]!), this.p(z0 + d * 0.55, g * X[i + 1]!, y + T[i + 1]!), this.p(z0 + d * 0.55, g * X[i]!, y + T[i]!)], this.d(s, 0, g * 0.3, 1), k, undefined, [0.9, 0.8, 0.8, 0.9]); this.face([this.p(z0, g * X[3]!, fond), this.p(z0 + d * 0.55, g * X[3]!, fond), this.p(z0 + d * 0.55, g * X[3]!, y + T[3]!), this.p(z0, g * X[3]!, y + T[3]!)], this.d(s, 0, g, 0), this.mur); } }
  }
}

const autour = function* (m: MondeGen, x0: number, z0: number, x1: number, z1: number) { for (const c of m.cantonsDans(x0 - 400, z0 - 400, x1 + 400, z1 + 400)) for (const o of m.ouvrages(c.i, c.j)) if (DESSINES.has(o.genre) && o.axe.some((a) => a.x > x0 - 12 && a.x < x1 + 12 && a.z > z0 - 12 && a.z < z1 + 12)) yield o; };
/** Ajoute à `b` les parties d'ouvrage dont le milieu tombe dans la zone. */
export function ponts(b: Geometrie, m: MondeGen, x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, mode: Mode, leger: boolean) {
  const ici = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1;
  for (const o of autour(m, x0, z0, x1, z1)) if (o.pans) murs(b, o, ox, oz, ici, mode, leger); else new (o.genre === 'pierre' || o.genre === 'ponceau' ? Macon : o.genre === 'suspendu' ? Suspendu : o.genre === 'haubans' ? Haubans : o.genre === 'levant' ? Levant : o.genre === 'treillis' ? Fer : o.genre === 'bois' ? Bois : Beton)(b, o, ox, oz, ici).dessiner(mode, leger);
}
/** Cellules de 32 m de la zone traversées par un pont dessiné : coordonnées de cellule, deux par deux. */
export function cellules(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const vu = new Map<string, [number, number]>(); for (const o of autour(m, x0, z0, x1, z1)) for (const e of o.pans ?? [o]) { const A = axeDe(e); for (let s = 0; s <= A.long; s += 2) { const q = A.en(s); if (q.x < x0 || q.x >= x1 || q.z < z0 || q.z >= z1) continue; const i = Math.floor(q.x / CELLULE), j = Math.floor(q.z / CELLULE); vu.set(i + ',' + j, [i, j]); } } return [...vu.values()].flat();
}
