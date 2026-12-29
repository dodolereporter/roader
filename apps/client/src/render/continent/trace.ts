/** Outils communs aux ponts dessinés : repère le long de la route, faces teintées, usure. Les formes propres à chaque genre sont dans ponts.ts (pierre) et beton.ts. */
import { fbm, hash2 } from '@roader/world/noise';
import { appuisDe, axeDe, PIERRE, type Appui, type Axe, type Ouvrage } from '@roader/world/gen';
import type { Geometrie, Skin, V3 } from '../world/geometrie.ts';

export type P2 = [number, number];
/** Loin : la silhouette. Corps : dans une case détaillée. Peau : relief de près, calculé à part, jamais en qualité « bas ». */
export type Mode = 'corps' | 'peau' | 'loin';
export const MOUSSE: V3 = [0.62, 0.86, 0.42], lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Une seule planche de la texture (neuf, joints à 0,061 + 0,111 i) : une pièce de bois n'a pas de joint, et son fil suit sa longueur. */
export const planche = (h: number, w: number): P2 => { const x = 0.061 + 0.1111 * Math.floor((((h % 1) + 1) % 1) * 9), l = Math.min(0.095, w); return [x + 0.0555 - l / 2, x + 0.0555 + l / 2]; };

export abstract class Trace {
  readonly A: Axe; readonly P: Appui[]; readonly W: number; readonly half: number; readonly g: number; readonly age: number; abstract readonly mur: Skin; private n = 0;
  constructor(readonly b: Geometrie, readonly o: Ouvrage, readonly ox: number, readonly oz: number, readonly ici: (x: number, z: number) => boolean) {
    this.A = axeDe(o); this.P = appuisDe(o, this.A); this.W = o.largeur / 2; this.half = this.W - 1.3; const m = o.axe[0]!; this.g = Math.floor(hash2(Math.floor(m.x), Math.floor(m.z), 4177) * 1e6); this.age = 0.35 + this.r(3) * 0.65; b.at(0, 0, 0);
  }
  abstract dessiner(mode: Mode, leger: boolean): void;
  r(k: number) { return hash2(this.g, k, 907); }
  /** tirage de la pierre suivante */ h() { return hash2(this.g, ++this.n, 431); }
  chez(s: number) { const q = this.A.en(s); return this.ici(q.x, q.z); }
  y(s: number) { return this.A.en(s).y; }
  /** point à l'abscisse s, à `lat` mètres à droite de l'axe, à l'altitude y */
  p(s: number, lat: number, y: number): V3 { const q = this.A.en(s); return [q.x - this.ox + q.tz * lat, y, q.z - this.oz - q.tx * lat]; }
  /** direction : le long de la route, vers la droite, vers le haut */
  d(s: number, l: number, d: number, h: number): V3 { const q = this.A.en(s); return [q.tx * l + q.tz * d, h, q.tz * l - q.tx * d]; }
  /** face plane avec une teinte par sommet : usure, humidité et ombre se fondent d'une pierre à l'autre */
  face(p: V3[], n: V3, k: Skin, uv?: P2[], t?: (V3 | number)[]) { const T = this.b.tint; this.b.poly(p, n, k, uv); if (!t) return; const a = T.length - p.length * 3; for (let i = 0; i < p.length; i++) { const q = t[i]!; for (let e = 0; e < 3; e++) T[a + i * 3 + e]! *= typeof q === 'number' ? q : q[e]!; } }
  /** Humidité et patine d'un point du mur : mousse au pied, coulures noires sous le cordon, taches larges. */
  patine(s: number, y: number, pied: number, haut: number, u = 0): V3 {
    const a = this.age, t = 0.86 + 0.34 * fbm(s / 3.7 + u, y / 2.9, 3, this.g % 97), hu = (1 - lisse(0.2, 1.1 + 1.6 * fbm(s / 2.1, u, 2, 31), y - pied)) * (0.4 + 0.6 * a), trace = fbm(s * 1.35 + u * 3, y * 0.07, 3, 53), c = lisse(0.52, 0.74, trace) * lisse(4.2, 0.2, haut - y) * 0.62 * a, f = t * (1 - c) * (1 - hu * 0.42);
    return [f * (1 + (MOUSSE[0] - 1) * hu), f * (1 + (MOUSSE[1] - 1) * hu * 0.5), f * (1 + (MOUSSE[2] - 1) * hu)];
  }
  /** Pierre en saillie : quatre coins sur le nu, face avancée de `e`, arêtes cassées et coins irréguliers. */
  pierre(c: V3[], n: V3, e: number, k: Skin, t: V3 | number = 1, casse = 0.022) {
    const m: V3 = [0, 0, 0]; for (const p of c) for (let i = 0; i < 3; i++) m[i]! += p[i]! / 4; const F = c.map((p): V3 => { const v: V3 = [m[0] - p[0], m[1] - p[1], m[2] - p[2]], l = Math.hypot(...v) || 1, q = Math.min(0.3 * l, casse * (1.2 + this.h() * 1.5)) / l, x = e * (0.86 + this.h() * 0.22); return [p[0] + v[0] * q + n[0] * x, p[1] + v[1] * q + n[1] * x, p[2] + v[2] * q + n[2] * x]; });
    // joint en creux : le pied de la pierre reste un peu à l'intérieur de son logement
    const B = c.map((p): V3 => { const v: V3 = [m[0] - p[0], m[1] - p[1], m[2] - p[2]], l = Math.hypot(...v) || 1, q = 0.007 / l; return [p[0] + v[0] * q, p[1] + v[1] * q, p[2] + v[2] * q]; }), j = 0.86 + this.h() * 0.26, f: V3 = typeof t === 'number' ? [t * j, t * j, t * j * 0.99] : [t[0] * j, t[1] * j, t[2] * j], s: V3 = [f[0] * 0.8, f[1] * 0.8, f[2] * 0.8], z: V3 = [f[0] * 0.5, f[1] * 0.49, f[2] * 0.46];
    const w = Math.hypot(c[1]![0] - c[0]![0], c[1]![1] - c[0]![1], c[1]![2] - c[0]![2]), h = Math.hypot(c[3]![0] - c[0]![0], c[3]![1] - c[0]![1], c[3]![2] - c[0]![2]), S = k.s ?? 1.6, u0 = this.h() * 5, v0 = this.h() * 5; this.face(F, n, k, [[u0, v0], [u0 + w / S, v0], [u0 + w / S, v0 + h / S], [u0, v0 + h / S]], [f, f, f, f]);
    for (let i = 0; i < 4; i++) { const a = i, d = (i + 1) & 3, o: V3 = [(c[a]![0] + c[d]![0]) / 2 - m[0], (c[a]![1] + c[d]![1]) / 2 - m[1], (c[a]![2] + c[d]![2]) / 2 - m[2]], q = o[0] * n[0] + o[1] * n[1] + o[2] * n[2], g: V3 = [o[0] - q * n[0], o[1] - q * n[1], o[2] - q * n[2]], l = Math.hypot(...g) || 1; this.face([B[a]!, B[d]!, F[d]!, F[a]!], [g[0] / l + n[0] * 0.45, g[1] / l + n[1] * 0.45, g[2] / l + n[2] * 0.45], k, [[u0, v0], [u0 + w / S, v0], [u0 + w / S, v0 + 0.05], [u0, v0 + 0.05]], [z, z, s, s]); }
  }
  /** Pierre exposée du dessus : mousse par plaques seulement. */
  vieux(s: number, u = 0): V3 { const m = lisse(0.5, 0.72, fbm(s / 2.3 + u * 5, u, 3, 19)) * this.age * 0.7, f = 0.84 + 0.3 * fbm(s / 1.1, u, 2, 23); return [f * (1 - m * 0.5), f * (1 - m * 0.3), f * (1 - m * 0.68)]; }
  pied(s: number) { let a = this.P[0]!, b = this.P[this.P.length - 1]!; for (const p of this.P) { if (p.s <= s && p.s >= a.s) a = p; if (p.s >= s && p.s <= b.s) b = p; } const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; return a.sol + (b.sol - a.sol) * t; }
  /** Dalle pleine sous la chaussée, jamais vue : les ombres ne retiennent que les faces tournées vers le soleil, et sans elle le jour passe entre chaussée et trottoir (tests/ombre-ponts.test.ts). */
  tablier(pas: number) {
    const n = Math.max(1, Math.ceil(this.A.long / pas)), x = this.W - 0.06; for (let i = 0; i < n; i++) { const a = (this.A.long * i) / n, c = (this.A.long * (i + 1)) / n, m = (a + c) / 2; if (!this.chez(m)) continue; const ya = this.y(a) - 0.16, yc = this.y(c) - 0.16;
      this.face([this.p(a, -x, ya), this.p(a, x, ya), this.p(c, x, yc), this.p(c, -x, yc)], [0, 1, 0], this.mur, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  }
  /** Béton : coulures sous la corniche, pied humide, auréoles. */
  sale(s: number, y: number, pied: number, haut: number, u = 0): V3 { const q = this.patine(s * 0.8, y, pied, haut, u), f = fbm(s / 5 + u, y / 4, 2, 77); return [q[0] * (0.92 + 0.16 * f), q[1] * (0.92 + 0.14 * f), q[2] * (0.94 + 0.1 * f)]; }
  /** Bande continue d'une coupe (travers, hauteur) tirée entre deux abscisses. */
  bande(a: number, c: number, S: P2[], g: number, k: Skin, t: (s: number, i: number) => V3 | number) {
    const z = k.s ?? 1.6, m = (a + c) / 2; let v = 0; for (let i = 1; i < S.length; i++) { const [x0, h0] = S[i - 1]!, [x1, h1] = S[i]!, l = Math.hypot(x1 - x0, h1 - h0); if (l < 1e-4) continue; this.face([this.p(a, g * x0, this.y(a) + h0), this.p(c, g * x0, this.y(c) + h0), this.p(c, g * x1, this.y(c) + h1), this.p(a, g * x1, this.y(a) + h1)], this.d(m, 0, g * (h0 - h1), x1 - x0), k, [[a / z, v / z], [c / z, v / z], [c / z, (v + l) / z], [a / z, (v + l) / z]], [t(a, i - 1), t(c, i - 1), t(c, i), t(a, i)]); v += l; }
  }
  /** Bande dont la coupe change d'un bout à l'autre : mêmes points, autres places. */
  fondue(a: number, c: number, S: P2[], Z: P2[], g: number, k: Skin, t: (s: number, i: number) => V3 | number) {
    const z = k.s ?? 1.6; let w = 0; /* longueur suivie le long de la coupe : comptée en travers, une face verticale étirait sa texture */ for (let i = 1; i < S.length; i++) { const [x0, h0] = S[i - 1]!, [x1, h1] = S[i]!, w0 = w; w += Math.hypot(x1 - x0, h1 - h0); const [u0, e0] = Z[i - 1]!, [u1, e1] = Z[i]!, P: V3[] = [this.p(a, g * x0, this.y(a) + h0), this.p(c, g * u0, this.y(c) + e0), this.p(c, g * u1, this.y(c) + e1), this.p(a, g * x1, this.y(a) + h1)], v = this.d((a + c) / 2, 0, g * (h0 - h1 + e0 - e1), x1 - x0 + u1 - u0), at = (j: number) => (j === 0 || j === 3 ? a : c);
      for (const T of [[0, 1, 2], [0, 2, 3]]) { const [A, B, C] = T.map((j) => P[j]!) as [V3, V3, V3], n: V3 = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])], l = Math.hypot(...n); if (l < 1e-5) continue; const e = n[0] * v[0] + n[1] * v[1] + n[2] * v[2] < 0 ? -l : l;
        this.face([A, B, C], [n[0] / e, n[1] / e, n[2] / e], k, T.map((j): P2 => [at(j) / z, (j < 2 ? w0 : w) / z]), T.map((j) => t(at(j), j < 2 ? i - 1 : i))); } }
  }
  coupes(pas: number, f: (a: number, c: number, m: number) => void) { const L = this.A.long, n = Math.max(1, Math.round(L / pas)); for (let i = 0; i < n; i++) { const a = (L * i) / n, c = (L * (i + 1)) / n; if (this.chez((a + c) / 2)) f(a, c, (a + c) / 2); } }
  /** Bloc droit posé en travers de la route. */
  bloc(s: number, lat: number, w: number, e: number, y0: number, y1: number, k: Skin, t: number | ((x: number, y: number) => V3 | number) = 1, dessus = false) {
    const z = k.s ?? 1.6, f = typeof t === 'number' ? () => t : t, P = (x: number, l: number, y: number): V3 => this.p(s + l, lat + x, y), a = w / 2, c = e / 2, bois = k.l === 10, U = (l: number): P2 => (bois ? planche(this.h(), l / z) : [0, l / z]); for (const g of [1, -1]) { const [u0, u1] = U(w), [v0, v1] = U(e); this.face([P(-a, g * c, y0), P(a, g * c, y0), P(a, g * c, y1), P(-a, g * c, y1)], this.d(s, g, 0, 0), k, [[u0, -y0 / z], [u1, -y0 / z], [u1, -y1 / z], [u0, -y1 / z]], [f(-a, y0), f(a, y0), f(a, y1), f(-a, y1)]); this.face([P(g * a, -c, y0), P(g * a, c, y0), P(g * a, c, y1), P(g * a, -c, y1)], this.d(s, 0, g, 0), k, [[v0, -y0 / z], [v1, -y0 / z], [v1, -y1 / z], [v0, -y1 / z]], [f(g * a, y0), f(g * a, y0), f(g * a, y1), f(g * a, y1)]); }
    for (const [y, n] of dessus ? [[y0, -1], [y1, 1]] as const : [[y0, -1]] as const) this.face([P(-a, -c, y), P(a, -c, y), P(a, c, y), P(-a, c, y)], [0, n, 0], k, undefined, [f(-a, y), f(a, y), f(a, y), f(-a, y)].map((q) => (typeof q === 'number' ? q * (n < 0 ? 0.6 : 1) : q.map((v) => v * (n < 0 ? 0.6 : 1)) as V3)));
  }
  /** Colonne ou voile à bouts ronds : contour (travers, long) tiré du sol au chevêtre, avec un léger fruit. */
  fut(s: number, lat: number, K: P2[], y0: number, y1: number, fruit: number, k: Skin, rangs: number, pied: number) {
    const z = k.s ?? 1.6, n = K.length, at = (i: number, y: number): V3 => { const [x, l] = K[i % n]!, q = 1 + (fruit * (y1 - y)) / 10; return this.p(s + l * q, lat + x * q, y); }; let u = 0; for (let i = 0; i < n; i++) { const a = K[i]!, c = K[(i + 1) % n]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]), N = this.d(s, a[0] - c[0], c[1] - a[1], 0), m = this.d(s, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2, 0), sens = N[0] * m[0] + N[2] * m[2] < 0 ? -1 : 1;
      for (let j = 0; j < rangs; j++) { const h0 = y0 + ((y1 - y0) * j) / rangs, h1 = y0 + ((y1 - y0) * (j + 1)) / rangs; this.face([at(i, h0), at(i + 1, h0), at(i + 1, h1), at(i, h1)], [N[0] * sens, 0, N[2] * sens], k, [[u / z, -h0 / z], [(u + l) / z, -h0 / z], [(u + l) / z, -h1 / z], [u / z, -h1 / z]], [this.sale(u + lat, h0, pied, y1, s), this.sale(u + l + lat, h0, pied, y1, s), this.sale(u + l + lat, h1, pied, y1, s), this.sale(u + lat, h1, pied, y1, s)]); } u += l; }
  }
  /** Culées : mur de front, sommier, murs en retour qui suivent la pente de l'accotement. */
  culees(k: Skin, mur: Skin, dessous: number, trottoir: number) {
    const { W, half } = this, L = this.A.long, z = k.s!; for (const [p, d] of [[this.P[0]!, -1], [this.P[this.P.length - 1]!, 1]] as const) { if (!this.chez(p.s)) continue; const y = this.y(p.s), bas = p.sol - 1.5, h = y - dessous - 0.1, f = p.s - d * p.e; if (h > bas + 0.1) { const n = Math.max(1, Math.round((h - bas) / 2)); for (let j = 0; j < n; j++) { const a = bas + ((h - bas) * j) / n, c = bas + ((h - bas) * (j + 1)) / n, t = (x: number, v: number) => this.sale(x, v, p.sol, h, 9); this.face([this.p(f, -W, a), this.p(f, W, a), this.p(f, W, c), this.p(f, -W, c)], this.d(f, -d, 0, 0), k, [[0, -a / z], [(2 * W) / z, -a / z], [(2 * W) / z, -c / z], [0, -c / z]], [t(-W, a), t(W, a), t(W, c), t(-W, c)]); } this.face([this.p(f, -W, h), this.p(f, W, h), this.p(f + d * 0.6, W, h), this.p(f + d * 0.6, -W, h)], [0, 1, 0], mur, undefined, [0.7, 0.7, 0.45, 0.45]); }
      { const g0 = f + d * 0.6; this.face([this.p(g0, -W, h), this.p(g0, W, h), this.p(g0, W, y - 0.35), this.p(g0, -W, y - 0.35)], this.d(f, -d, 0, 0), mur, undefined, [0.5, 0.5, 0.4, 0.4]); }
      for (const g of [1, -1]) { const e = d < 0 ? 0 : L, t = (s: number, v: number) => this.sale(s, v, p.sol, y, g); /* joue, du front au bout du pont */ this.face([this.p(e, g * W, bas), this.p(f, g * W, bas), this.p(f, g * W, h), this.p(f + d * 0.6, g * W, y - 0.3), this.p(e, g * W, y - 0.3)], this.d(p.s, 0, g, 0), k, undefined, [t(e, bas), t(f, bas), t(f, h), t(f, y - 0.3), t(e, y - 0.3)]); this.face([this.p(e, g * (half - 0.01), y - 0.45), this.p(e, g * (W + 0.09), y - 0.45), this.p(e, g * (W + 0.09), y + trottoir), this.p(e, g * (half - 0.01), y + trottoir)], this.d(p.s, d, 0, 0), mur, undefined, [0.7, 0.7, 0.95, 0.95]);
        const z0 = (d < 0 ? 0.3 : L - 0.3) - d * 0.3, X = [half, half + 0.7, half + 3.2, half + PIERRE.retour], /* dix centimètres sous l'herbe de l'accotement : à fleur, l'arête du mur y traçait un trait blanc */ T = [-0.13, -0.19, -1.14, -1.22], fond = Math.min(p.sol - 1.5, y - 2.6); for (const [q, n] of [[z0, -d], [z0 + d * 0.55, d]] as const) for (let i = 0; i < 3; i++) { const u = [X[i]!, X[i + 1]!, X[i + 1]!, X[i]!], v = [fond, fond, y + T[i + 1]!, y + T[i]!]; this.face(u.map((w, j) => this.p(q, g * w, v[j]!)), this.d(q, n, 0, 0), k, u.map((w, j): P2 => [w / z, -v[j]! / z]), u.map((w, j) => this.sale(w, v[j]!, p.sol, y, 5))); }
        for (let i = 0; i < 3; i++) this.face([[X[i]!, T[i]!], [X[i + 1]!, T[i + 1]!], [X[i + 1]!, T[i + 1]! + 0.1], [X[i]!, T[i]! + 0.1]].map(([w, v]) => this.p(z0 + d * 0.55, g * w!, y + v!)), this.d(z0, -d, 0, 0), { l: -1, c: [0.09, 0.07, 0.05], r: 1 }); /* tranche de terre au-dessus du mur, côté vide */
        for (let i = 0; i < 3; i++) this.face([this.p(z0, g * X[i]!, y + T[i]!), this.p(z0, g * X[i + 1]!, y + T[i + 1]!), this.p(z0 + d * 0.55, g * X[i + 1]!, y + T[i + 1]!), this.p(z0 + d * 0.55, g * X[i]!, y + T[i]!)], this.d(p.s, 0, g * 0.3, 1), mur, undefined, [0.9, 0.8, 0.8, 0.9]); this.face([this.p(z0, g * X[3]!, fond), this.p(z0 + d * 0.55, g * X[3]!, fond), this.p(z0 + d * 0.55, g * X[3]!, y + T[3]!), this.p(z0, g * X[3]!, y + T[3]!)], this.d(p.s, 0, g, 0), k); } }
  }
}
