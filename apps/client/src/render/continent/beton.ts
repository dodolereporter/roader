/**
 * Ponts de béton : pont courant à poutres, passage supérieur, chaussée maritime, viaduc à caisson. Cotes dans gen/voutes.ts (`cotesBeton`),
 * lues aussi par la collision. Trois âges de garde-corps, colonnes ou voiles : deux ponts voisins ne se ressemblent pas.
 */
import { fbm } from '@roader/world/noise';
import { cotesBeton, portionsDe, rampeTrottoir, type CotesBeton } from '@roader/world/gen';
import type { Skin, V3 } from '../world/geometrie.ts';
import { lisse, Trace, type Mode, type P2 } from './trace.ts';

const TON: V3[] = [[0.42, 0.405, 0.37], [0.37, 0.37, 0.355], [0.45, 0.42, 0.365], [0.335, 0.33, 0.315]];
const RAMBARDE: Skin[] = [{ l: -1, c: [0.33, 0.35, 0.35], r: 0.5, m: 0.6 }, { l: -1, c: [0.16, 0.24, 0.22], r: 0.6 }, { l: -1, c: [0.40, 0.17, 0.10], r: 0.8 }, { l: -1, c: [0.50, 0.49, 0.44], r: 0.6 }];
const ROUILLE: V3 = [1.0, 0.62, 0.36];
export class Beton extends Trace {
  /** portions bordées, à droite puis à gauche */ readonly bords: Record<1 | -1, [number, number][]>; readonly C: CotesBeton; readonly mur: Skin; readonly coffre: Skin; readonly fer: Skin; readonly plein: boolean;
  constructor(...a: ConstructorParameters<typeof Trace>) {
    super(...a); this.bords = { 1: portionsDe(this.o, this.A.long, 1), [-1]: portionsDe(this.o, this.A.long, -1) }; this.C = cotesBeton(this.o); const c = TON[Math.floor(this.r(1) * TON.length)]!; /* grain minéral : la couche de gravier, ramenée au gris, a le granulat fin, sans fissure, d'un béton lavé par la pluie */ this.mur = { l: 3, c, r: 0.95, s: 0.85 }; this.coffre = { l: 3, c: [c[0] * 0.95, c[1] * 0.95, c[2] * 0.96], r: 0.95, s: 1.05 };
    this.fer = RAMBARDE[Math.floor(this.r(2) * RAMBARDE.length)]!; this.plein = this.r(5) < 0.34;
  }
  dessiner(mode: Mode, leger: boolean) {
    const loin = mode === 'loin', fin = mode === 'peau'; if (fin) { this.details(); return; }
    const pas = loin ? 8 : leger ? 6 : 4; this.tablier(loin ? 8 : 4); this.profil(pas, loin); this.poutres(pas, loin, leger); this.appuis(loin, leger); this.culees(this.coffre, this.mur, this.C.bas, loin ? this.C.trottoir : -0.015); this.garde(loin ? 8 : 2, loin, leger);
  }
  /** Trottoir, bordure, corniche et sous-face de la dalle, d'un seul tenant de chaque côté. */
  profil(pas: number, loin: boolean) {
    const { half: h, W, C } = this, i = C.caisson ? C.poutres * 1.16 : C.poutres, S: P2[] = loin ? [[h - 0.01, C.trottoir], [W + 0.06, C.trottoir], [W + 0.06, -0.3], [i, -C.dalle]] : [[h - 0.01, -0.3], [h - 0.01, C.trottoir - 0.02], [h + 0.03, C.trottoir], [W + 0.06, C.trottoir + 0.03], [W + 0.09, C.trottoir], [W + 0.09, -0.16], [W + 0.05, -0.2], [W - 0.1, -0.2], [W - 0.13, -0.36], [i, -C.dalle]], n = S.length;
    const teinte = (g: number) => (s: number, k: number): V3 | number => { if (loin) return k === n - 1 ? 0.6 : 0.95; if (k === 0) return 0.6; if (k < 4) return this.vieux(s, g); const q = this.sale(s, 0, -9, k < 6 ? 0.4 : 1.6, g), f = k < 7 ? 1 : k === n - 1 ? 0.5 : 0.72; return [q[0] * f, q[1] * f, q[2] * f]; }, L = this.A.long, rampe = !loin;
    this.coupes(pas, (a, c) => { for (const g of [1, -1] as const) this.bordees(a, c, g, rampe, (u, v) => this.bande(u, v, S, g, this.mur, teinte(g))); });
    // devant une bretelle, la dalle continue nue, au ras de la chaussée
    if (this.o.jours) { const N = S.map(([x, y]): P2 => [x, Math.min(y, -0.03)]); this.coupes(pas, (a, c) => { for (const g of [1, -1] as const) for (const [d, e] of this.nus(g)) { const u = Math.max(a, d), v = Math.min(c, e); if (v > u) this.bande(u, v, N, g, this.mur, teinte(g)); } }); }
    // au bout, tout le trottoir descend en rampe au niveau de la chaussée, comme les marches solides de gen/voutes.ts
    if (rampe) { const Z = S.map(([x, y]): P2 => [x, Math.min(y, -0.015)]); for (const g of [1, -1] as const) for (const [d, e] of this.bords[g]) for (const [a, c] of [[d, d + rampeTrottoir(e - d)], [e, e - rampeTrottoir(e - d)]] as const) if (this.chez((a + c) / 2)) this.fondue(a, c, Z, S, g, this.mur, teinte(g)); }
  }
  /** Morceaux d'un tronçon qui portent trottoir et parapet, avec ou sans les rampes des bouts. */
  bordees(a: number, c: number, g: 1 | -1, sansRampe: boolean, f: (u: number, v: number) => void) { for (const [d, e] of this.bords[g]) { const b = sansRampe ? rampeTrottoir(e - d) : 0, u = Math.max(a, d + b), v = Math.min(c, e - b); if (v - u > 1e-3) f(u, v); } }
  nus(g: 1 | -1): [number, number][] { let s = 0; const N: [number, number][] = []; for (const [d, e] of this.bords[g]) { if (d > s) N.push([s, d]); s = e; } if (s < this.A.long) N.push([s, this.A.long]); return N; }
  /** Poutres à talon, ou caisson aux âmes inclinées, sous-face comprise. */
  poutres(pas: number, loin: boolean, leger: boolean) {
    const C = this.C, d = -C.dalle, b = -C.bas, k = this.mur; if (C.caisson) { const S: P2[] = [[C.poutres * 1.16, d], [C.poutres, b + 0.12], [C.poutres - 0.12, b], [0, b]]; this.coupes(pas, (a, c) => { for (const g of [1, -1]) this.bande(a, c, S, g, this.coffre, (s, i) => { const q = this.sale(s, -i, -9, 1 + i, g), f = [0.62, 1, 0.8, 0.7][i]!; return [q[0] * f, q[1] * f, q[2] * f]; }); }); return; }
    const R = C.rangs, S: P2[] = loin || leger ? [[0.24, d], [0.24, b], [0, b]] : [[0.3, d], [0.26, d - 0.09], [0.11, d - 0.17], [0.11, b + 0.24], [0.27, b + 0.13], [0.27, b], [0, b]], n = S.length;
    this.coupes(pas, (a, c) => { for (const x of loin ? [R[0]!, R[R.length - 1]!] : R) for (const g of [1, -1]) this.bande(a, c, S.map(([u, h]): P2 => [g * x + u, h]), g, k, (s, i) => { const f = (0.62 + 0.36 * (i / (n - 1))) * (0.86 + 0.24 * fbm(s / 3 + x * 7, i, 2, 41)); return Math.abs(x) >= C.poutres - 0.01 && g * x > 0 ? f * 1.08 : f * 0.86; });
      for (let i = 1; i < R.length; i++) { const u = R[i - 1]!, v = R[i]!; this.face([this.p(a, u, this.y(a) + d), this.p(c, u, this.y(c) + d), this.p(c, v, this.y(c) + d), this.p(a, v, this.y(a) + d)], [0, -1, 0], this.coffre, [[a / 3.2, u / 3.2], [c / 3.2, u / 3.2], [c / 3.2, v / 3.2], [a / 3.2, v / 3.2]], [0.5, 0.5, 0.5, 0.5]); } });
    // entretoises : aux appuis et au milieu de chaque travée
    if (!loin) for (let i = 0; i < this.P.length; i++) { const p = this.P[i]!, q = this.P[i + 1]; for (const s of q ? [p.s, (p.s + q.s) / 2] : [p.s]) if (this.chez(s)) this.bloc(s, 0, C.poutres * 2 - 0.1, 0.24, this.y(s) + b + 0.18, this.y(s) + d, k, 0.7); }
  }
  appuis(loin: boolean, leger: boolean) {
    const C = this.C; for (const p of this.P) { if (p.pile < 0 || !this.chez(p.s)) continue; const y = this.y(p.s), haut = y - C.chevetre, y0 = p.sol - 1.5, t = haut + C.chevetre - C.bas - 0.12, r = C.poutres + 0.35, rangs = loin ? 1 : Math.max(2, Math.round((haut - y0) / (leger ? 3.4 : 2.2)));
      // chevêtre : bouts relevés, tranche plus claire que le dessous
      const S: P2[] = [[-r, haut + 0.42], [-r, t], [r, t], [r, haut + 0.42], [r * 0.62, haut - 0.12], [-r * 0.62, haut - 0.12]], k = this.mur, e = 0.65; for (const g of [1, -1]) this.face(S.map(([x, h]) => this.p(p.s + g * e, x, h)), this.d(p.s, g, 0, 0), k, S.map(([x, h]): P2 => [x / 2.8, -h / 2.8]), S.map(([x, h]) => this.sale(x + p.s, h, -99, t + 0.2, g))); for (let i = 0; i < 6; i++) { const a = S[i]!, c = S[(i + 1) % 6]!, dx = c[0] - a[0], dy = c[1] - a[1], f = i === 1 ? 0.8 : i === 0 || i === 2 ? 0.95 : 0.6; this.face([this.p(p.s - e, a[0], a[1]), this.p(p.s + e, a[0], a[1]), this.p(p.s + e, c[0], c[1]), this.p(p.s - e, c[0], c[1])], this.d(p.s, 0, -dy, dx), k, undefined, [f, f, f, f]); }
      if (C.colonnes.length) { const n = loin ? 6 : leger ? 9 : 14; for (const x of C.colonnes) this.fut(p.s, x, Array.from({ length: n }, (_, i): P2 => [Math.cos((2 * Math.PI * i) / n) * C.rayon, Math.sin((2 * Math.PI * i) / n) * C.rayon]), y0, haut - 0.02, 0, k, rangs, p.sol); if (!loin) this.semelle(p.s, C.colonnes[C.colonnes.length - 1]!, 0.72, y0, p.sol, leger); }
      else { const v = C.voile - C.ep, q = C.ep, m = loin ? 1 : leger ? 3 : 5, K: P2[] = []; for (const g of [1, -1]) for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + (Math.PI * i) / m; K.push([g * (v + Math.cos(a) * q), g * Math.sin(a) * q]); } this.fut(p.s, 0, K, y0, haut - 0.02, C.caisson ? 0.045 : 0.02, this.coffre, rangs, p.sol); if (!loin) this.semelle(p.s, C.voile - C.ep, C.ep + 0.45, y0, p.sol, leger); }
      if (!loin) for (const x of C.caisson ? [-C.poutres * 0.7, C.poutres * 0.7] : C.rangs) for (const l of C.caisson ? [0] : [-0.28, 0.28]) this.bloc(p.s + l, x, 0.4, 0.3, t, t + 0.12, { l: -1, c: [0.05, 0.05, 0.05], r: 0.9 }, 1); }
  }
  /** Semelle arrondie au pied d'une pile : arête cassée, béton sali de terre, un peu de mousse au ras du sol seulement. */
  semelle(s: number, v: number, q: number, y0: number, sol: number, leger: boolean) {
    const m = leger ? 3 : 6, K = (r: number): P2[] => [1, -1].flatMap((g) => Array.from({ length: m + 1 }, (_, i): P2 => { const a = -Math.PI / 2 + (Math.PI * i) / m; return [g * (v + Math.cos(a) * r), g * Math.sin(a) * r]; })), A = K(q), B = K(q - 0.07), n = A.length, haut = sol + 0.2, k = this.mur, z = k.s!, terre = (x: number, h: number): V3 => { const f = 0.62 + 0.3 * fbm(x * 0.9 + s, h * 2, 3, 61), g = lisse(0.45, 0.8, fbm(x * 1.7, s + h, 3, 37)) * this.age * (1 - lisse(0, 0.24, h - sol)); return [f * (0.96 - 0.26 * g), f * (0.92 - 0.08 * g), f * (0.82 - 0.34 * g)]; };
    const P = (c: P2, y: number): V3 => this.p(s + c[1], c[0], y); for (let i = 0; i < n; i++) { const a = A[i]!, c = A[(i + 1) % n]!, e = B[i]!, f = B[(i + 1) % n]!, dx = c[0] - a[0], dl = c[1] - a[1], l = Math.hypot(dx, dl); if (l < 1e-4) continue; let N = this.d(s, -dx / l, dl / l, 0); if ((a[0] + c[0]) * dl - (a[1] + c[1]) * dx < 0) N = [-N[0], 0, -N[2]]; const u = a[0] / z;
      this.face([P(a, y0), P(c, y0), P(c, haut - 0.07), P(a, haut - 0.07)], N, k, [[u, -y0 / z], [u + l / z, -y0 / z], [u + l / z, -haut / z], [u, -haut / z]], [terre(a[0], sol - 1), terre(c[0], sol - 1), terre(c[0], haut), terre(a[0], haut)]);
      this.face([P(a, haut - 0.07), P(c, haut - 0.07), P(f, haut), P(e, haut)], [N[0] * 0.7, 0.7, N[2] * 0.7], k, [[u, 0], [u + l / z, 0], [u + l / z, 0.05], [u, 0.05]], [a, c, f, e].map((o) => terre(o[0], haut))); }
    this.face(B.map((c) => P(c, haut)), [0, 1, 0], k, B.map((c): P2 => [c[0] / z, c[1] / z]), B.map((c) => terre(c[0] + c[1], haut)));
  }
  /** Garde-corps : muret de béton ajouré par ses dés, ou rambarde d'acier ; il finit sur un dé, jamais dans le vide. */
  garde(pas: number, loin: boolean, leger: boolean) {
    const { C, W } = this, x = W - 0.12, h0 = -0.02 /* pris dans le trottoir, rampe comprise */, H = C.garde; if (this.plein) this.coupes(loin ? 8 : 4, (a, c) => { for (const g of [1, -1] as const) this.bordees(a, c, g, false, (a, c) => this.bande(a, c, loin ? [[x - 0.09, H], [x + 0.09, H], [x + 0.09, h0]] : [[x - 0.09, h0], [x - 0.07, H - 0.14], [x - 0.13, H - 0.12], [x - 0.13, H - 0.02], [x - 0.1, H], [x + 0.1, H], [x + 0.13, H - 0.02], [x + 0.13, H - 0.12], [x + 0.07, H - 0.14], [x + 0.09, h0]], g, this.mur, (s) => this.vieux(s, g))); });
    else { const t = 0.03; this.coupes(pas, (a, c, m) => { for (const g of [1, -1] as const) { for (const [h, e] of loin ? [[H, 0.05]] as const : leger ? [[H, 0.04], [0.6, 0.03]] as const : [[H, 0.036], [0.86, 0.02], [0.62, 0.02], [0.38, 0.02]] as const) { const S: P2[] = [[x - e, h - e], [x - e, h + e], [x + e, h + e], [x + e, h - e], [x - e, h - e]]; this.bordees(a, c, g, false, (a, c) => this.bande(a, c, loin ? S.slice(1, 4) : S, g, this.fer, (s) => 0.8 + 0.3 * fbm(s, g, 2, 3))); } if (!loin && this.bords[g].some(([d, e]) => m > d && m < e)) this.bloc(m, g * x, t * 1.6, t * 2.2, this.y(m) + h0, this.y(m) + H, this.fer, 0.9); } }); }
    if (!loin) for (const g of [1, -1] as const) for (const s of this.bords[g].flatMap(([d, e]) => [d + 0.22, e - 0.22])) if (this.chez(s)) this.bloc(s, g * (this.half + 1.005), 0.77, 0.52, this.y(s) - 0.5 /* descendu dans le mur en retour, sinon un trait noir les sépare */, this.y(s) + H + 0.14, this.mur, (_x, h) => (h > this.y(s) + 0.5 ? 1 : 0.78), true); /* le dé reçoit la glissière de la route, qui s'y arrête */
  }
  /** De près : joints de tablier, gargouilles et leurs coulures, éclats où le fer affleure, trous de coffrage, repères peints. */
  details() {
    const { C, W } = this, noir: Skin = { l: -1, c: [0.03, 0.03, 0.03], r: 1 }, fer: Skin = { l: -1, c: [0.34, 0.16, 0.08], r: 0.95 }; for (const p of this.P) { if (!this.chez(p.s)) continue; for (const g of [1, -1] as const) { if (!this.bords[g].some(([d, e]) => p.s > d && p.s < e)) continue; const [d, e] = this.bords[g].find(([d, e]) => p.s > d && p.s < e)!, t = C.trottoir * Math.min(1, (p.s - d) / rampeTrottoir(e - d), (e - p.s) / rampeTrottoir(e - d)); this.plaque(p.s, g * (W + 0.093), 0.035, -0.16, t, g, noir); this.bloc(p.s, g * (this.half + 0.62), 1.2, 0.06, this.y(p.s) + t - 0.03, this.y(p.s) + t + 0.012, fer, 0.8, true);
        if (p.pile >= 0) { const s = p.s + 0.9, y = this.y(s), x = g * (C.poutres + (C.caisson ? 0.75 : 0.42)), tuyau: Skin = { l: -1, c: [0.17, 0.16, 0.15], r: 0.8 }; this.b.tube(this.p(s, x, y - 0.4), this.p(s, x, y - C.dalle - 0.42), 0.05, 0.05, 9, tuyau, true); if (!C.colonnes.length) for (let j = 0; j < 40; j++) { const h = p.sol + 0.9 + j * 1.25; if (h > y - C.chevetre - 0.4) break; for (const e of [1, -1]) { for (const x of [-0.55, 0.55]) this.trou(p.s, x * C.voile, h, e); this.joint(p.s, h + 0.62, e); } } } } }
    const n = Math.floor(this.A.long / 3.1); for (let i = 0; i < n; i++) { const s = (i + 0.2 + this.h() * 0.6) * 3.1, g = this.h() < 0.5 ? 1 : -1, l = 0.12 + this.h() * 0.4, y = -0.02 - this.h() * 0.08, t = this.h(); if (t > 0.42 * this.age || !this.chez(s)) continue; this.plaque(s, g * (W + 0.094), l, y - 0.07 - this.h() * 0.06, y, g, { l: 2, c: [0.25, 0.22, 0.19], r: 1, s: 0.8 }, ROUILLE); this.b.tube(this.p(s - l * 0.42, g * (W + 0.1), this.y(s) + y - 0.05), this.p(s + l * 0.42, g * (W + 0.1), this.y(s) + y - 0.045), 0.007, 0.007, 5, fer); }
  }
  /** Petite face plaquée sur la tranche de la dalle, à bords irréguliers. */
  plaque(s: number, lat: number, l: number, h0: number, h1: number, g: number, k: Skin, t: V3 | number = 1) { const j = () => (l > 0.1 ? (this.h() - 0.5) * 0.05 : 0), y = this.y(s), P: P2[] = [[-l / 2, h0 + j()], [0, h0 - Math.abs(j())], [l / 2, h0 + j()], [l / 2 + j(), h1], [0, h1 + j()], [-l / 2 + j(), h1]]; this.face(P.map(([a, h]) => this.p(s + a, lat, y + h)), this.d(s, 0, g, 0), k, undefined, P.map(() => t)); }
  /** Joint de banche : la ligne où l'on a repris le coulage. */
  joint(s: number, y: number, e: number) { const f = this.C.caisson ? 0.045 : 0.02, q = 1 + (f * (this.y(s) - this.C.chevetre - y)) / 10, l = e * (this.C.ep * q + 0.005), v = (this.C.voile - this.C.ep) * q; if (y > this.y(s) - this.C.chevetre - 0.3) return; this.face([this.p(s + l, -v, y - 0.012), this.p(s + l, v, y - 0.012), this.p(s + l, v, y + 0.012), this.p(s + l, -v, y + 0.012)], this.d(s, e, 0, 0), { l: -1, c: [0.17, 0.165, 0.15], r: 1 }); }
  /** Trou de banche rebouché, sur les grandes faces d'un voile. */
  trou(s: number, x: number, y: number, e: number) { const f = this.C.caisson ? 0.045 : 0.02, q = 1 + (f * (this.y(s) - this.C.chevetre - y)) / 10, r = 0.035, l = e * (this.C.ep * q + 0.006), P: V3[] = []; for (let i = 0; i < 7; i++) { const a = (2 * Math.PI * i) / 7; P.push(this.p(s + l, x + Math.cos(a) * r, y + Math.sin(a) * r)); } this.face(P, this.d(s, e, 0, 0), { l: -1, c: [0.16, 0.155, 0.145], r: 1 }); }
}
