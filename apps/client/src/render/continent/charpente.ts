/**
 * Ponts de métal et de bois. Le treillis est assemblé nœud par nœud entre les appuis réels : membrures, montants, diagonales vers le milieu
 * de travée, pièces de pont, longerons, contreventement au-dessus de la route. Le bois : palées de pieux moisées, longerons, platelage.
 */
import { fbm } from '@roader/world/noise';
import { cotesFer, type CotesFer } from '@roader/world/gen';
import type { Skin, V3 } from '../world/geometrie.ts';
import { lisse, planche, Trace, type Mode, type P2 } from './trace.ts';

const PEINTURE: V3[] = [[0.17, 0.24, 0.20], [0.30, 0.34, 0.35], [0.22, 0.27, 0.32], [0.36, 0.34, 0.28], [0.13, 0.15, 0.15]], ROUGE: V3 = [0.36, 0.12, 0.075];
const PIERRES: V3[] = [[0.44, 0.40, 0.33], [0.38, 0.37, 0.35], [0.42, 0.35, 0.27]];

abstract class Charpente extends Trace {
  readonly maconne: Skin; readonly taille: Skin; readonly planche: Skin;
  constructor(...a: ConstructorParameters<typeof Trace>) { super(...a); const c = PIERRES[Math.floor(this.r(7) * PIERRES.length)]!, v = 0.85 + this.r(8) * 0.3; this.maconne = { l: 8, c, r: 1, s: 2.1 }; this.taille = { l: 2, c: [c[0] * 1.12, c[1] * 1.12, c[2] * 1.12], r: 0.95, s: 2.4 }; this.planche = { l: 10, c: [0.40 * v, 0.345 * v, 0.275 * v], r: 0.95, s: 1.5 }; }
  /** Barre droite entre deux points : `u` donne le sens de sa largeur w, h est l'autre côté. `plat` : deux grandes faces seulement. */
  barre(a: V3, c: V3, u: V3, w: number, h: number, k: Skin, t: (p: V3) => V3 | number, plat = false) {
    const d: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...d) || 1, e: V3 = [d[0] / l, d[1] / l, d[2] / l], q = u[0] * e[0] + u[1] * e[1] + u[2] * e[2], U: V3 = [u[0] - q * e[0], u[1] - q * e[1], u[2] - q * e[2]], m = Math.hypot(...U) || 1; for (let i = 0; i < 3; i++) U[i]! /= m; const V: V3 = [e[1] * U[2] - e[2] * U[1], e[2] * U[0] - e[0] * U[2], e[0] * U[1] - e[1] * U[0]], z = k.s ?? 1.6, ta = t(a), tc = t(c), uv = (W: number, f: number): P2[] => { if (k.l !== 10) return [[0, 0], [l / z, 0], [l / z, W / z], [0, W / z]]; const [x0, x1] = planche(this.h() + f * 0.37, W / z), v = this.h() * 3, y = v + l / z; return [[x0, v], [x0, y], [x1, y], [x1, v]]; };
    const P = (p: V3, x: number, y: number): V3 => [p[0] + U[0] * x + V[0] * y, p[1] + U[1] * x + V[1] * y, p[2] + U[2] * x + V[2] * y]; w /= 2; h /= 2;
    for (const g of [1, -1]) { this.face([P(a, g * w, -h), P(c, g * w, -h), P(c, g * w, h), P(a, g * w, h)], [U[0] * g, U[1] * g, U[2] * g], k, uv(2 * h, g), [ta, tc, tc, ta]); if (!plat) this.face([P(a, -w, g * h), P(c, -w, g * h), P(c, w, g * h), P(a, w, g * h)], [V[0] * g, V[1] * g, V[2] * g], k, uv(2 * w, g + 1), [ta, tc, tc, ta]); }
  }
}

export class Fer extends Charpente {
  readonly F: CotesFer; readonly mur: Skin; readonly acier: Skin; readonly tole: Skin;
  constructor(...a: ConstructorParameters<typeof Trace>) { super(...a); this.F = cotesFer(this.o, this.A, this.P); const c = this.o.materiau === 'rouge' ? ROUGE : PEINTURE[Math.floor(this.r(1) * PEINTURE.length)]!; this.acier = { l: -1, c, r: 0.62, m: 0.25 }; this.mur = this.maconne; this.tole = { l: 3, c: [0.17, 0.165, 0.155], r: 0.9, s: 2 }; }
  /** Peinture passée, rouille qui part des nœuds bas et des arêtes humides. */
  rouille(p: V3, bas = 0): V3 { const f = fbm((p[0] + p[2] * 0.7) / 1.7, p[1] / 1.3, 3, this.g % 89), m = lisse(0.62 - 0.2 * this.age - bas * 0.12, 0.8, f) * 0.9, c = this.acier.c, k = 0.82 + 0.34 * fbm(p[0] / 4, p[2] / 4 + p[1], 2, 12); return [k * (1 - m) + (m * 0.23) / c[0], k * (1 - m) + (m * 0.095) / c[1], k * (1 - m) + (m * 0.045) / c[2]]; }
  dessiner(mode: Mode, leger: boolean) {
    if (mode === 'peau') { this.details(); return; } const loin = mode === 'loin'; this.tablier(loin ? 8 : 4); this.plancher(loin, leger); this.treillis(loin, leger); if (!this.F.ouvert) this.dessus(loin, leger); this.piles(loin, leger); this.culees(this.maconne, this.taille, this.o.epaisseur + 0.35, 0.12);
  }
  /** Poutrelle en H, ou simple barre en léger. */
  poutrelle(a: V3, c: V3, u: V3, w: number, h: number, v: V3, fin: boolean, bas = 0) {
    const t = (p: V3) => this.rouille(p, bas); if (!fin) { this.barre(a, c, u, w, h, this.acier, t); return; }
    const e = h / 2 - 0.014; for (const g of [1, -1]) this.barre([a[0] + v[0] * e * g, a[1] + v[1] * e * g, a[2] + v[2] * e * g], [c[0] + v[0] * e * g, c[1] + v[1] * e * g, c[2] + v[2] * e * g], u, w, 0.028, this.acier, t); this.barre(a, c, u, 0.022, h - 0.05, this.acier, t, true);
  }
  plancher(loin: boolean, leger: boolean) {
    const { half: h, F } = this, x = F.x - 0.2, N = F.noeuds, S: P2[] = loin ? [[h - 0.01, 0.12], [F.x + 0.17, 0.12], [F.x + 0.17, -0.7], [F.x - 0.17, -0.7]] : [[h - 0.01, -0.3], [h - 0.01, 0.1], [h + 0.02, 0.12], [x, 0.12], [x, -0.3]];
    this.coupes(loin ? 8 : 4, (a, c) => { for (const g of [1, -1]) this.bande(a, c, S, g, this.tole, (s, k) => (k < 1 ? 0.8 : 1.5 + 0.5 * fbm(s / 2, k, 2, 8))); const y = -0.3; this.face([this.p(a, -x, this.y(a) + y), this.p(c, -x, this.y(c) + y), this.p(c, x, this.y(c) + y), this.p(a, x, this.y(a) + y)], [0, -1, 0], this.planche, [[a / 1.5, 0], [c / 1.5, 0], [c / 1.5, (2 * x) / 1.5], [a / 1.5, (2 * x) / 1.5]], [0.5, 0.5, 0.5, 0.5]); });
    if (loin) return; const H: V3 = [0, 1, 0]; for (const s of N) if (this.chez(s)) { const y = this.y(s) - 0.82; this.poutrelle(this.p(s, -F.x, y), this.p(s, F.x, y), this.d(s, 1, 0, 0), 0.26, 0.66, H, !leger, 1); }
    for (let i = 1; i < N.length; i++) { const a = N[i - 1]!, c = N[i]!, m = (a + c) / 2; if (!this.chez(m)) continue; for (const l of leger ? [-0.8, 0.8] : [-0.84, -0.3, 0.3, 0.84]) this.poutrelle(this.p(a, l * h, this.y(a) - 0.46), this.p(c, l * h, this.y(c) - 0.46), this.d(m, 0, 1, 0), 0.15, 0.32, H, !leger); }
  }
  /** Plan de treillis de chaque côté, et lisses de garde-corps du côté de la chaussée. */
  treillis(loin: boolean, leger: boolean) {
    const F = this.F, N = F.noeuds, n = N.length - 1, H: V3 = [0, 1, 0], pt = (i: number, g: number, h: number): V3 => this.p(N[i]!, g * F.x, this.y(N[i]!) + h), B = -0.42, T = F.haut, wo = F.ouvert ? 0.24 : 0.36, fin = !loin && !leger, t = (p: V3) => this.rouille(p);
    for (let i = 0; i < n; i++) { const m = (N[i]! + N[i + 1]!) / 2; if (!this.chez(m)) continue; const u = this.d(m, 0, 1, 0), v = this.d(m, 1, 0, 0), k = F.travees.findIndex((q) => q > i), d0 = F.travees[k - 1]!, d1 = F.travees[k]!, gauche = i < (d0 + d1) / 2;
      for (const g of [1, -1]) { this.barre(pt(i, g, B), pt(i + 1, g, B), u, 0.34, 0.44, this.acier, (p) => this.rouille(p, 1)); if (i && i < n - 1) this.barre(pt(i, g, T), pt(i + 1, g, T), u, wo, wo, this.acier, t);
        if (i === 0) this.barre(pt(0, g, B), pt(1, g, T), u, wo, wo * 0.9, this.acier, t); else if (i === n - 1) this.barre(pt(n - 1, g, T), pt(n, g, B), u, wo, wo * 0.9, this.acier, t);
        else { const a = gauche ? pt(i, g, T) : pt(i, g, B), c = gauche ? pt(i + 1, g, B) : pt(i + 1, g, T); if (!fin) this.barre(a, c, u, 0.12, 0.16, this.acier, t, loin); else for (const e of [1, -1]) { const o = e * 0.105, D = (p: V3): V3 => [p[0] + u[0] * o, p[1], p[2] + u[2] * o]; this.barre(D(a), D(c), u, 0.024, 0.15, this.acier, t); } }
        if (i && !(loin && F.ouvert)) this.poutrelle(pt(i, g, B), pt(i, g, T), v, 0.2, 0.26, u, fin);
        if (!loin) for (const h of leger ? [1.03] : [0.42, 0.74, 1.03]) this.barre(this.p(N[i]!, g * (F.x - 0.2), this.y(N[i]!) + h), this.p(N[i + 1]!, g * (F.x - 0.2), this.y(N[i + 1]!) + h), u, 0.05, 0.09, this.acier, t); } }
    if (!loin) for (let i = 0; i <= n; i++) if (this.chez(N[i]!)) for (const g of [1, -1]) { const q = F.ouvert ? 0.62 : 1; this.gousset(i, g, B + 0.08, 0.98 * q, 0.62 * q); if (i && i < n) this.gousset(i, g, T - 0.1, 0.94 * q, 0.6 * q); }
   
  }
  /** Gousset à pans coupés sur les deux faces d'un nœud. */
  gousset(i: number, g: number, h: number, w: number, e: number) { const s = this.F.noeuds[i]!, y = this.y(s) + h, a = w / 2, b = e / 2, K: P2[] = [[-a, -b], [a, -b], [a, b * 0.2], [a * 0.5, b], [-a * 0.5, b], [-a, b * 0.2]]; for (const c of [1, -1]) { const x = this.F.x * g + c * 0.187, P = K.map(([l, v]) => this.p(s + l, x, y + (h > 1 ? -v : v))); this.face(P, this.d(s, 0, c, 0), this.acier, undefined, P.map((p) => this.rouille(p, 1.6))); } }
  /** Au-dessus de la route : entretoises, croix de contreventement, portiques d'entrée. */
  dessus(loin: boolean, leger: boolean) {
    const F = this.F, N = F.noeuds, n = N.length - 1, T = F.haut, t = (p: V3) => this.rouille(p), H: V3 = [0, 1, 0]; for (let i = 1; i < n; i++) { const s = N[i]!; if (!this.chez(s)) continue; const y = this.y(s) + T, bout = i === 1 || i === n - 1; this.poutrelle(this.p(s, -F.x, y), this.p(s, F.x, y), this.d(s, 1, 0, 0), 0.2, 0.24, H, !loin && !leger);
      if (bout) { this.barre(this.p(s, -F.x, y + 0.62), this.p(s, F.x, y + 0.62), this.d(s, 1, 0, 0), 0.16, 0.16, this.acier, t); for (const g of [1, -1]) this.barre(this.p(s, g * F.x, y), this.p(s, g * F.x, y + 0.7), this.d(s, 1, 0, 0), 0.2, 0.3, this.acier, t); if (!loin) { const q = Math.max(4, Math.round(F.x * 1.3)); for (let k = 0; k < q; k++) { const a = -F.x + (2 * F.x * k) / q, c = a + (2 * F.x) / q; this.barre(this.p(s, a, y + (k & 1 ? 0.6 : 0.08)), this.p(s, c, y + (k & 1 ? 0.08 : 0.6)), this.d(s, 1, 0, 0), 0.05, 0.08, this.acier, t); } } }
      if (!loin) for (const g of [1, -1]) { const a = this.p(s, g * (F.x - 0.1), y - 0.72), c = this.p(s, g * (this.half + 0.35), y - 0.08); this.barre(a, c, this.d(s, 1, 0, 0), 0.1, 0.1, this.acier, t); }
      if (i < n - 1 && !loin) { const c = N[i + 1]!, y1 = this.y(c) + T; for (const g of [1, -1]) this.barre(this.p(s, g * F.x, y + 0.04 * g), this.p(c, -g * F.x, y1 + 0.04 * g), H, 0.05, 0.12, this.acier, t, leger); } }
  }
  /** Pile maçonnée quand elle est basse, palée d'acier sur dé quand elle est haute. */
  piles(loin: boolean, leger: boolean) {
    const D = this.o.epaisseur + 0.35, k = this.maconne; for (const p of this.P) { if (p.pile < 0 || !this.chez(p.s)) continue; const q = this.o.piles[p.pile]!, w = q.w / 2, d = q.d / 2, haut = this.y(p.s) - D - 0.1, y0 = p.sol - 1.5; if (!loin) for (const x of [-this.F.x, this.F.x]) this.bloc(p.s, x * 0.98, 0.5, 0.5, haut - 0.02, haut + 0.14, this.acier, 0.7);
      if (this.o.hauteur > 13 && haut - p.sol > 4) { const tete = haut - 0.4, dessus = p.sol + 0.7, m = Math.max(1, Math.round((tete - dessus) / 5)), t = (v: V3) => this.rouille(v, 0.6), J = (x: number, l: number, j: number): V3 => { const h = dessus + ((tete - dessus) * j) / m; return this.p(p.s + l * (d - 0.14), x * (w - 0.14), h); }, u = this.d(p.s, 0, 1, 0), v = this.d(p.s, 1, 0, 0), H: V3 = [0, 1, 0];
        this.bloc(p.s, 0, w * 2 + 0.3, d * 2 + 0.3, y0, dessus, k, (x, y) => this.sale(x, y, p.sol, 99), true); this.bloc(p.s, 0, Math.max(w * 2, this.F.x * 2 + 0.5), 0.5, tete, haut, this.acier, 1, true); for (const x of [1, -1]) for (const l of [1, -1]) this.barre(J(x, l, 0), J(x, l, m), u, 0.26, 0.26, this.acier, t);
        for (let j = 0; j < m; j++) { for (const l of [1, -1]) { this.barre(J(-1, l, j + 1), J(1, l, j + 1), H, 0.16, 0.1, this.acier, t); this.barre(J(-1, l, j), J(1, l, j + 1), v, 0.05, 0.13, this.acier, t, loin); if (!loin) this.barre(J(1, l, j), J(-1, l, j + 1), v, 0.05, 0.13, this.acier, t); } if (!loin && !leger) for (const x of [1, -1]) this.barre(J(x, -1, j), J(x, 1, j + 1), u, 0.05, 0.1, this.acier, t); } continue; }
      const r = d * 0.9, m = loin ? 1 : leger ? 3 : 5, K: P2[] = []; for (const g of [1, -1]) for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + (Math.PI * i) / m; K.push([g * (w - r + Math.cos(a) * r), g * Math.sin(a) * r]); } this.fut(p.s, 0, K, y0, haut - 0.34, 0.03, k, loin ? 1 : Math.max(2, Math.round((haut - y0) / 2)), p.sol); this.bloc(p.s, 0, Math.max(w * 2 + 0.24, this.F.x * 2 + 0.7), d * 2 + 0.2, haut - 0.36, haut, this.taille, (x) => this.vieux(x + p.s, 3), true); }
  }
  /** De près : rivets des goussets, treillis de liaison sous les membrures, plaque du constructeur, coulures sur les piles. */
  details() {
    const F = this.F, N = F.noeuds, n = N.length - 1, riv = (s: number, x: number, y: number, c: number) => { const r = 0.021, e = 0.016, o = this.p(s, x + c * e, y), t = this.rouille(o, 0.8), q: P2[] = [[-r, 0], [0, -r], [r, 0], [0, r]]; for (let k = 0; k < 4; k++) { const a = q[k]!, b = q[(k + 1) & 3]!; this.face([this.p(s + a[0], x, y + a[1]), this.p(s + b[0], x, y + b[1]), o], this.d(s, (a[0] + b[0]) * 22, c * 0.8, (a[1] + b[1]) * 22), this.acier, undefined, [0.6, 0.6, t]); } };
    for (let i = 0; i <= n; i++) if (this.chez(N[i]!)) for (const g of [1, -1]) { const q = F.ouvert ? 0.62 : 1, s = N[i]!; for (const h of i && i < n ? [-0.34, F.haut - 0.1] : [-0.34]) for (const c of [1, -1]) for (let a = 0; a < 5; a++) for (const v of [-0.2, 0]) riv(s + (a - 2) * 0.2 * q, F.x * g + c * 0.188, this.y(s) + h + (h > 1 ? -v : v) * q, c); }
    for (const [i, g] of [[1, 1], [n - 1, -1]] as const) if (this.chez(N[i]!) && !F.ouvert) { const s = N[i]!, y = this.y(s) + 1.75, x = g * (F.x - 0.145); this.face([this.p(s - 0.19, x, y - 0.13), this.p(s + 0.19, x, y - 0.13), this.p(s + 0.19, x, y + 0.13), this.p(s - 0.19, x, y + 0.13)], this.d(s, 0, -g, 0), { l: -1, c: [0.32, 0.23, 0.1], r: 0.45, m: 0.7 }); }
  }
}

export class Bois extends Charpente {
  readonly mur: Skin; readonly pieu: Skin;
  constructor(...a: ConstructorParameters<typeof Trace>) { super(...a); this.mur = this.maconne; const c = this.planche.c; this.pieu = { l: 10, c: [c[0] * 0.8, c[1] * 0.78, c[2] * 0.76], r: 1, s: 1.8 }; }
  gris(p: V3): V3 { const f = 0.76 + 0.42 * fbm((p[0] + p[2]) / 1.3, p[1] / 1.1, 3, this.g % 83); return [f, f, f * 1.02]; }
  dessiner(mode: Mode, leger: boolean) {
    const { W, half: h } = this, L = this.A.long, loin = mode === 'loin', pl = this.planche, t = (p: V3) => this.gris(p), H: V3 = [0, 1, 0], x = W - 0.15; if (mode === 'peau') { this.lames(); return; }
    this.tablier(loin ? 8 : 4); this.coupes(loin ? 8 : 4, (a, c, m) => { const f = (s: number) => 0.8 + 0.4 * fbm(s, m, 2, 6); for (const g of [1, -1]) this.bande(a, c, [[h - 0.01, 0.05], [W + 0.02, 0.05], [W + 0.02, -0.1], [h * 0.8, -0.1]], g, pl, f); this.face([this.p(a, -h, this.y(a) - 0.12), this.p(c, -h, this.y(c) - 0.12), this.p(c, h, this.y(c) - 0.12), this.p(a, h, this.y(a) - 0.12)], [0, -1, 0], pl, [[0, a / 1.5], [0, c / 1.5], [(2 * h) / 1.5, c / 1.5], [(2 * h) / 1.5, a / 1.5]], [0.5, 0.5, 0.5, 0.5]);
      for (const l of loin ? [-1, 1] : leger ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1]) this.barre(this.p(a, l * h * 0.92, this.y(a) - 0.42), this.p(c, l * h * 0.92, this.y(c) - 0.42), this.d(m, 0, 1, 0), 0.26, 0.6, this.pieu, t); });
    // garde-corps : potelets, main courante, lisse, jambes de force tournées vers le vide
    const n = Math.max(2, Math.round(L / (loin ? 8 : 2))); for (let i = 0; i <= n; i++) { const s = 0.2 + ((L - 0.4) * i) / n, c = 0.2 + ((L - 0.4) * (i + 1)) / n; for (const g of [1, -1]) { if (i < n && this.chez((s + c) / 2)) for (const [k, w, e] of loin ? [[1.03, 0.14, 0.1]] as const : [[1.03, 0.15, 0.09], [0.56, 0.06, 0.15]] as const) this.barre(this.p(s, g * x, this.y(s) + k), this.p(c, g * x, this.y(c) + k), this.d(s, 0, 1, 0), w, e, pl, t); if (loin || !this.chez(s)) continue; const y = this.y(s); this.bloc(s, g * (x + 0.1), 0.13, 0.13, y - 0.5, y + 1.0, pl, 0.9); if (!leger) this.barre(this.p(s, g * (x + 0.14), y + 0.62), this.p(s, g * (W + 0.42), y - 0.12), this.d(s, 1, 0, 0), 0.09, 0.09, pl, t); } }
    this.palees(loin, leger); this.culees(this.maconne, this.taille, this.o.epaisseur + 0.35, 0.05);
  }
  /** Palée : quatre pieux ronds, ceux de rive inclinés, chapeau, moises en croix boulonnées. */
  palees(loin: boolean, leger: boolean) {
    const D = this.o.epaisseur + 0.35, k = this.pieu, t = (p: V3) => this.gris(p); for (const p of this.P) { if (p.pile < 0 || !this.chez(p.s)) continue; const q = this.o.piles[p.pile]!, w = q.w / 2, haut = this.y(p.s) - D + 0.2, tete = haut - 0.34, y0 = p.sol - 1.5, lat = (f: number, y: number) => w * f * (Math.abs(f) > 0.6 ? 0.82 + 0.18 * Math.min(1, (tete - y) / Math.max(3, tete - p.sol)) : 1);
      for (const f of loin ? [-0.94, 0.94] : [-0.94, -0.32, 0.32, 0.94]) { const n = loin ? 5 : leger ? 6 : 9, m = loin ? 1 : Math.max(1, Math.round((tete - y0) / 3)); for (let j = 0; j < m; j++) { const a = y0 + ((tete - y0) * j) / m, c = y0 + ((tete - y0) * (j + 1)) / m, i = this.b.tint.length; this.b.tube(this.p(p.s, lat(f, a), a), this.p(p.s, lat(f, c), c), 0.165, 0.155, n, k); const hu = a < p.sol + 0.6 ? 0.6 : 0.95; for (let e = i; e < this.b.tint.length; e++) this.b.tint[e]! *= hu; } }
      this.barre(this.p(p.s, -w - 0.35, haut - 0.17), this.p(p.s, w + 0.35, haut - 0.17), [0, 1, 0], 0.34, 0.34, k, t); for (const g of [1, -1]) this.face([[-0.17, haut - 0.34], [0.17, haut - 0.34], [0.17, haut], [-0.17, haut]].map(([l, y]) => this.p(p.s + l!, g * (w + 0.35), y!)), this.d(p.s, 0, g, 0), pale(k), undefined, [1, 1, 1, 1]);
      if (loin) continue; const h = tete - p.sol; if (h < 1.6) continue; const m = Math.max(1, Math.round(h / 3.6)); for (let j = 0; j < m; j++) { const a = p.sol + 0.25 + ((h - 0.35) * j) / m, c = p.sol + 0.25 + ((h - 0.35) * (j + 1)) / m; for (const e of [1, -1]) { const l = p.s + e * 0.2; this.barre(this.p(l, e * lat(-1.05, a), a), this.p(l, e * lat(1.05, c), c), this.d(p.s, 1, 0, 0), 0.065, 0.22, this.planche, t); if (j) this.barre(this.p(l, -w * 1.02, a - 0.05), this.p(l, w * 1.02, a - 0.05), this.d(p.s, 1, 0, 0), 0.06, 0.2, this.planche, t); } } }
  }
  /** De près : bouts de lames irréguliers, têtes de clous, boulons des moises. */
  lames() { const { half: h, W } = this, n = Math.floor(this.A.long / 0.24); for (let i = 0; i < n; i++) { const s = (i + 0.5) * 0.24; const u = this.h(), v = this.h(), f = 0.66 + u * 0.55; if (!this.chez(s)) continue; for (const g of [1, -1]) { const x0 = h + 0.02, x1 = W + 0.05 + 0.08 * v, y = this.y(s), z = 0.062 + 0.014 * u, a = 0.111; this.face([this.p(s - a, g * x0, y + z), this.p(s + a, g * x0, y + z), this.p(s + a, g * x1, y + z), this.p(s - a, g * x1, y + z)], [0, 1, 0], this.planche, [[u * 7, 0], [u * 7, 0.15], [u * 7 + 0.9, 0.15], [u * 7 + 0.9, 0]], [f, f, f, f]); this.face([this.p(s - a, g * x1, y - 0.08), this.p(s + a, g * x1, y - 0.08), this.p(s + a, g * x1, y + z), this.p(s - a, g * x1, y + z)], this.d(s, 0, g, 0), pale(this.planche), undefined, [f, f, f, f]); } } }
}
/** Bois de bout, plus clair et sans fil. */
const pale = (k: Skin): Skin => ({ ...k, c: [k.c[0] * 1.15, k.c[1] * 1.08, k.c[2] * 0.95] });
