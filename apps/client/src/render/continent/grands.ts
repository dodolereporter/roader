/**
 * Grands ouvrages : pont suspendu, pont à haubans, pont levant. Le tablier, les piles courantes et les culées sont ceux des ponts métalliques
 * et de béton ; ici, ce qui les distingue. Pylônes et tours sont à la place exacte prévue par la génération.
 */
import { sansPylones, type Pile } from '@roader/world/gen';
import type { Skin, V3 } from '../world/geometrie.ts';
import { Beton } from './beton.ts';
import { Fer } from './charpente.ts';
import type { Mode, P2, Trace } from './trace.ts';

type Args = ConstructorParameters<typeof Trace>;
const CABLE: Skin = { l: -1, c: [0.17, 0.175, 0.18], r: 0.55, m: 0.4 }, GAINE: Skin = { l: -1, c: [0.52, 0.52, 0.49], r: 0.5 }, NOIR: Skin = { l: -1, c: [0.05, 0.052, 0.055], r: 0.7 };
interface Pied { s: number; lat: number; q: Pile }
/** Paires de pylônes dans l'ordre de la route. */
const paires = (t: Trace, L: Pile[]): Pied[][] => { const F = L.map((q): Pied => { const s = t.A.s(q.x, q.z), a = t.A.en(s); return { s, lat: (q.x - a.x) * a.tz - (q.z - a.z) * a.tx, q }; }).sort((a, b) => a.s - b.s), o: Pied[][] = []; for (let i = 0; i + 1 < F.length; i += 2) o.push([F[i]!, F[i + 1]!].sort((a, b) => a.lat - b.lat)); return o; };
const tirer = (t: Trace, a: V3, c: V3, r: number, n: number, k: Skin) => { t.b.at(0, 0, 0); t.b.tube(a, c, r, r, n, k); };

/** Tablier à poutres de rive ajourées, câbles porteurs en chaînette, suspentes à chaque nœud, pylônes d'acier sur massifs de pierre. */
export class Suspendu extends Fer {
  private readonly pyl: Pied[][];
  constructor(...a: Args) { const o = a[1]; super(a[0], { ...sansPylones(o), gabarit: null }, a[2], a[3], a[4]); this.pyl = paires(this, o.piles.filter((p) => p.role === 'pylone')); }
  override dessiner(mode: Mode, leger: boolean) {
    super.dessiner(mode, true); if (mode === 'corps' && !leger) this.lisses(); if (mode === 'peau' || this.pyl.length < 2) return; const loin = mode === 'loin', [A, B] = [this.pyl[0]!, this.pyl[1]!], L = this.A.long;
    for (const p of this.pyl) this.pylone(p, loin, leger);
    for (const i of [0, 1]) {
      const a = A[i]!, b = B[i]!, g = i ? 1 : -1, m = (a.s + b.s) / 2, creux = Math.max(this.y(m) + 2.6, this.y(a.s) + 2.6), Y = (s: number) => { if (s < a.s) return this.y(1) + 0.4 + (a.q.y1 - this.y(1) - 0.4) * (s - 1) / (a.s - 1); if (s > b.s) return this.y(L - 1) + 0.4 + (b.q.y1 - this.y(L - 1) - 0.4) * (L - 1 - s) / (L - 1 - b.s); const u = (s - a.s) / (b.s - a.s), d = a.q.y1 + (b.q.y1 - a.q.y1) * u, f = (a.q.y1 + b.q.y1) / 2 - creux; return d - 4 * f * u * (1 - u); };
      const lat = (s: number) => (s < a.s ? a.lat : s > b.s ? b.lat : a.lat + (b.lat - a.lat) * (s - a.s) / (b.s - a.s)), S = [1, ...this.F.noeuds.filter((s) => s > 3 && s < L - 3 && Math.abs(s - a.s) > 2 && Math.abs(s - b.s) > 2), a.s, b.s, L - 1].sort((x, y) => x - y), pas = loin ? 2 : 1;
      for (let k = 1; k < S.length; k++) { const c = S[k - 1]!, d = S[k]!; if (this.chez((c + d) / 2)) tirer(this, this.p(c, lat(c), Y(c)), this.p(d, lat(d), Y(d)), loin ? 0.2 : 0.17, loin ? 4 : leger ? 5 : 6, CABLE); }
      for (let k = 1; k < S.length - 1; k += pas) { const s = S[k]!, h = Y(s), y = this.y(s) + (this.F.ouvert ? this.F.haut : 0.4); if (s === a.s || s === b.s || h - y < 0.4 || !this.chez(s)) continue; for (const e of loin || leger ? [0] : [-0.13, 0.13]) tirer(this, this.p(s + e, lat(s), h), this.p(s + e, g * this.F.x, y), loin ? 0.05 : 0.028, 3, CABLE); if (!loin && !leger) this.bloc(s, lat(s), 0.42, 0.42, h - 0.24, h + 0.2, this.acier, 0.8); }
      for (const s of [1, L - 1]) if (this.chez(s)) { const y = this.y(s); this.bloc(s, lat(s), 2.2, 2.6, y - 2.4, y + 0.9, this.taille, (x, h) => this.sale(x + s, h, y - 0.4, y + 0.9), true); if (!loin) this.bloc(s, lat(s), 1.3, 1.5, y + 0.9, y + 1.3, this.taille, 0.9, true); }
    }
  }
  /** Le tablier est long : assemblages simples et rivets comptés, seul le garde-corps que l'on longe garde toutes ses lisses. */
  private lisses() { const N = this.F.noeuds, x = this.F.x - 0.2, t = (q: V3) => this.rouille(q); for (let i = 1; i < N.length; i++) { const a = N[i - 1]!, c = N[i]!, m = (a + c) / 2; if (!this.chez(m)) continue; const u = this.d(m, 0, 1, 0); for (const g of [1, -1]) for (const h of [0.42, 0.74]) this.barre(this.p(a, g * x, this.y(a) + h), this.p(c, g * x, this.y(c) + h), u, 0.05, 0.09, this.acier, t, true); } }
  override details() { const r = 0.024; for (const s of this.F.noeuds) if (this.chez(s)) for (const g of [1, -1]) for (const c of [1, -1]) for (const a of [-0.22, 0, 0.22]) { const x = this.F.x * g + c * 0.188, y = this.y(s) - 0.36, o = this.p(s + a, x + c * 0.016, y), t = this.rouille(o, 0.8), Q: P2[] = [[0, r], [-r * 0.87, -r / 2], [r * 0.87, -r / 2]]; for (let k = 0; k < 3; k++) { const p = Q[k]!, q = Q[(k + 1) % 3]!; this.face([this.p(s + a + p[0], x, y + p[1]), this.p(s + a + q[0], x, y + q[1]), o], this.d(s, (p[0] + q[0]) * 22, c * 0.8, (p[1] + q[1]) * 22), this.acier, undefined, [0.6, 0.6, t]); } } }
  private pylone(p: Pied[], loin: boolean, leger: boolean) {
    const [a, b] = [p[0]!, p[1]!], s = (a.s + b.s) / 2; if (!this.chez(s)) return; const y = this.y(s), H = a.q.y1, t = (q: V3) => this.rouille(q), u = this.d(s, 0, 1, 0), v = this.d(s, 1, 0, 0), haut: V3 = [0, 1, 0], w = a.q.w, e = a.q.d;
    for (const f of p) { const pied = f.q.y0 + 1.5; this.bloc(f.s, f.lat, w + 1.1, e + 1.2, f.q.y0, y - 1.3, this.maconne, (x, h) => this.sale(x + f.lat, h, pied, y), true); this.bloc(f.s, f.lat, w + 1.5, e + 1.6, y - 1.3, y - 0.95, this.taille, 0.95, true);
      if (loin) { this.barre(this.p(f.s, f.lat, y - 1), this.p(f.s, f.lat, H), u, w * 0.9, e * 0.8, this.acier, t); continue; }
      // caisson rivé : quatre cornières, âmes pleines en retrait
      for (const x of [-1, 1]) for (const l of [-1, 1]) this.barre(this.p(f.s + l * e * 0.42, f.lat + x * w * 0.42, y - 1), this.p(f.s + l * e * 0.36, f.lat + x * w * 0.38, H - 0.3), u, w * 0.2, e * 0.16, this.acier, t);
      this.barre(this.p(f.s, f.lat, y - 1), this.p(f.s, f.lat, H - 0.3), u, w * 0.62, e * 0.74, this.acier, t); if (!leger) for (let h = y + 1.6; h < H - 1.5; h += 2.4) for (const l of [-1, 1]) this.barre(this.p(f.s + l * e * 0.42, f.lat - w * 0.44, h), this.p(f.s + l * e * 0.42, f.lat + w * 0.44, h), haut, 0.34, 0.05, this.acier, t);
      // selle du câble
      this.bloc(f.s, f.lat, w * 1.15, e * 1.25, H - 0.3, H - 0.02, this.acier, 0.95, true); this.bloc(f.s, f.lat, 0.5, e * 0.9, H - 0.02, H + 0.42, this.acier, 0.8, true); }
    // portique au-dessus du gabarit, puis croix jusqu'au sommet
    const q = (f: Pied, h: number) => this.p(f.s, f.lat, h), bas = y + 7.6, n = Math.max(1, Math.round((H - bas - 1) / 9)); for (let k = 0; k <= n; k++) { const h = bas + ((H - 1 - bas) * k) / n; this.barre(q(a, h), q(b, h), v, 0.7, 0.9, this.acier, t); if (k < n) { const i = bas + ((H - 1 - bas) * (k + 1)) / n; this.barre(q(a, h), q(b, i), v, 0.34, 0.4, this.acier, t); this.barre(q(b, h), q(a, i), v, 0.34, 0.4, this.acier, t); } }
    this.barre(q(a, y - 1.6), q(b, y - 1.6), v, 0.8, 1, this.acier, t); if (!loin && !leger) { const x = a.lat - w * 0.6; for (const l of [-0.22, 0.22]) this.barre(this.p(a.s + l, x, y - 0.8), this.p(a.s + l, x, H), u, 0.04, 0.05, this.acier, t); for (let h = y; h < H; h += 0.6) this.barre(this.p(a.s - 0.22, x, h), this.p(a.s + 0.22, x, h), u, 0.03, 0.03, this.acier, t, true); }
  }
}

/** Caisson de béton porté par des haubans en semi-éventail, pylônes en H effilés. */
export class Haubans extends Beton {
  private readonly pyl: Pied[][];
  constructor(...a: Args) { const o = a[1]; super(a[0], sansPylones(o), a[2], a[3], a[4]); this.pyl = paires(this, o.piles.filter((p) => p.role === 'pylone')); }
  override dessiner(mode: Mode, leger: boolean) {
    super.dessiner(mode, leger); if (mode === 'peau' || this.pyl.length < 2) return; const loin = mode === 'loin', L = this.A.long, m = (this.pyl[0]![0]!.s + this.pyl[1]![0]!.s) / 2; this.pyl.forEach((p, i) => {
      this.pylone(p, loin, leger); const pas = loin ? 22 : 11; for (const f of p) { const g = f.lat < 0 ? -1 : 1, H = f.q.y1; for (const d of [-1, 1]) { const fin = d > 0 === (i === 0) ? Math.abs(m - f.s) - 4 : (d < 0 ? f.s : L - f.s) - 3; let k = 0; for (let l = 13; l <= fin; l += pas, k += pas / 11) { const s = f.s + d * l; if (!this.chez(s)) continue; const y = this.y(s), rang = Math.max(0, fin / 11 - k); tirer(this, this.p(s, g * (this.W - 0.04), y - 0.1), this.p(f.s + d * f.q.d * 0.3, f.lat, Math.max(this.y(f.s) + 12, H - 2 - rang * 1.15)), loin ? 0.12 : 0.085, loin ? 3 : leger ? 4 : 6, GAINE); if (!loin && !leger) { this.bloc(s, g * (this.W + 0.02), 0.34, 0.6, y - 0.5, y + 0.34, this.mur, 0.95, true); tirer(this, this.p(s, g * (this.W - 0.04), y + 0.2), this.p(s - d * 0.9, g * (this.W - 0.04) + (f.lat - g * (this.W - 0.04)) * (0.9 / l), y + 0.2 + (0.9 / l) * (H - 2 - rang * 1.15 - y)), 0.13, 8, NOIR); } } } } });
  }
  private pylone(p: Pied[], loin: boolean, leger: boolean) {
    const [a, b] = [p[0]!, p[1]!], s = (a.s + b.s) / 2; if (!this.chez(s)) return; const y = this.y(s), t = (h: number, x: number, pied: number, H: number) => this.sale(x + h * 0.02, h, pied, H, 3);
    for (const f of p) { const pied = f.q.y0 + 1.5, H = f.q.y1, w = f.q.w / 2, e = f.q.d / 2, c = 0.22, K: P2[] = [[-w + c, -e], [w - c, -e], [w, -e + c], [w, e - c], [w - c, e], [-w + c, e], [-w, e - c], [-w, -e + c]];
      this.fut(f.s, f.lat, loin ? [[-w, -e], [w, -e], [w, e], [-w, e]] : K, f.q.y0, H, 0.012, this.coffre, loin ? 1 : Math.max(2, Math.round((H - f.q.y0) / (leger ? 12 : 5))), pied); this.bloc(f.s, f.lat, f.q.w + 2.4, f.q.d + 2.4, f.q.y0, pied + 0.5, this.mur, (x, h) => t(h, x, pied, H), true); this.bloc(f.s, f.lat, f.q.w + 0.1, f.q.d + 0.1, H - 0.05, H + 0.3, this.mur, 1, true);
      if (!loin) for (let h = pied + 6; h < H - 2; h += 6) this.bloc(f.s, f.lat, f.q.w + 0.02, f.q.d + 0.02, h, h + 0.025, NOIR, 1); }
    // entretoises : sous le tablier, au-dessus du gabarit, au sommet
    const E = Math.abs(b.lat - a.lat), m = (a.lat + b.lat) / 2, H = a.q.y1; for (const [h, k] of [[y - this.C.bas - 1.7, 1.6], [Math.max(y + 9, y + (H - y) * 0.45), 1.3], [H - 2.2, 1.2]] as const) this.bloc(s, m, E - a.q.w * 0.8, a.q.d * 0.7, h, h + k, this.mur, (x, v) => t(v, x, h - 3, h + k), true);
  }
}

/** Pont levant : travée mobile entre deux tours en treillis, contrepoids, poulies et câbles, cabine du pontier. */
export class Levant extends Fer {
  private readonly tours: Pied[][];
  constructor(...a: Args) { const o = a[1]; super(a[0], { ...sansPylones(o), gabarit: null }, a[2], a[3], a[4]); this.tours = paires(this, o.piles.filter((p) => p.role === 'tour')); }
  override dessiner(mode: Mode, leger: boolean) {
    super.dessiner(mode, leger); if (mode === 'peau') return; const loin = mode === 'loin', t = (q: V3) => this.rouille(q), haut: V3 = [0, 1, 0]; this.tours.forEach((p, i) => {
      const [a, b] = [p[0]!, p[1]!], s = (a.s + b.s) / 2; if (!this.chez(s)) return; const y = this.y(s), H = a.q.y1, u = this.d(s, 0, 1, 0), v = this.d(s, 1, 0, 0), sens = i ? 1 : -1;
      for (const f of p) { const w = f.q.w / 2 - 0.1, e = f.q.d / 2 - 0.1, J = (x: number, l: number, h: number) => this.p(f.s + l * e, f.lat + x * w, h), pied = f.q.y0 + 1.5; this.bloc(f.s, f.lat, f.q.w + 0.7, f.q.d + 0.7, f.q.y0, y - 0.9, this.maconne, (x, h) => this.sale(x + f.lat, h, pied, y), true); this.bloc(f.s, f.lat, f.q.w + 0.9, f.q.d + 0.9, y - 0.9, y - 0.6, this.taille, 0.95, true);
        for (const x of [-1, 1]) for (const l of [-1, 1]) this.barre(J(x, l, y - 0.6), J(x, l, H), u, 0.2, 0.2, this.acier, t); const n = Math.max(2, Math.round((H - y + 0.6) / 1.9)); for (let k = 0; k < n; k++) { const h0 = y - 0.6 + ((H - y + 0.6) * k) / n, h1 = y - 0.6 + ((H - y + 0.6) * (k + 1)) / n, z = k & 1 ? 1 : -1; for (const l of [-1, 1]) this.barre(J(-z, l, h0), J(z, l, h1), v, 0.05, 0.12, this.acier, t, loin); if (!loin) for (const x of [-1, 1]) { this.barre(J(x, -z, h0), J(x, z, h1), u, 0.05, 0.12, this.acier, t); if (!leger) this.barre(J(x, -1, h1), J(x, 1, h1), u, 0.05, 0.12, this.acier, t); } }
        // câbles vers la travée, poulie au sommet
        if (!loin) { tirer(this, this.p(f.s - 0.16, f.lat, H + 0.95), this.p(f.s + 0.16, f.lat, H + 0.95), 0.02, 4, NOIR); const P = (z: number) => this.p(f.s, f.lat + z, H + 0.95); this.b.at(0, 0, 0); this.b.tube(P(-0.14), P(0.14), 0.72, 0.72, leger ? 10 : 18, this.acier, true); this.b.tube(P(-0.2), P(0.2), 0.16, 0.16, 8, NOIR, true); for (const z of [-0.07, 0.07]) { tirer(this, this.p(f.s - sens * 0.72, f.lat + z, H + 0.95), this.p(f.s - sens * 0.72, f.lat + z, y + 0.9), 0.022, 4, CABLE); tirer(this, this.p(f.s + sens * 0.72, f.lat + z, H + 0.95), this.p(f.s + sens * 0.72, f.lat + z, H - 1.4), 0.022, 4, CABLE); } } }
      // sommiers et contrepoids en travers, côté rive
      for (const l of [-1, 1]) this.barre(this.p(s + l * 0.62, a.lat - 0.5, H + 0.12), this.p(s + l * 0.62, b.lat + 0.5, H + 0.12), v, 0.24, 0.46, this.acier, t); if (!loin) this.barre(this.p(s, a.lat, H - 0.5), this.p(s, b.lat, H - 0.5), haut, 0.3, 0.12, this.acier, t);
      const m = (a.lat + b.lat) / 2, E = b.lat - a.lat; this.bloc(s + sens * 1.15, m, E + 0.6, 0.55, H - 1.6, H - 0.45, this.taille, (x, h) => this.sale(x, h, H - 3, H - 0.4), true);
      if (i) return; // cabine : bardage de bois, vitres, toit à deux pentes de tôle, accrochée à la première tour
      const x = b.lat + b.q.w / 2 + 0.95, h = y + 1.9, k = this.planche; this.bloc(s, x, 1.8, 2.2, h, h + 0.12, k, 0.7, true); this.bloc(s, x, 1.64, 2.04, h + 0.12, h + 0.95, k, 1); this.bloc(s, x, 1.6, 2, h + 0.95, h + 1.75, { l: -1, c: [0.10, 0.13, 0.14], r: 0.15 }, 1); this.bloc(s, x, 1.66, 2.06, h + 1.75, h + 1.95, k, 1, true); if (!loin) for (const l of [-1, 0, 1]) for (const z of [-1, 1]) this.bloc(s + l * 0.98, x + z * 0.79, 0.09, 0.09, h + 0.95, h + 1.75, k, 1);
      const T = (l: number, z: number, d: number) => this.p(s + l, x + z, h + 1.95 + d); for (const z of [-1, 1]) this.face([T(-1.25, z * 1.05, 0), T(1.25, z * 1.05, 0), T(1.25, 0, 0.5), T(-1.25, 0, 0.5)], this.d(s, 0, z * 0.5, 1), this.acier, undefined, [0.7, 0.7, 0.8, 0.8]); for (const l of [-1, 1]) this.face([T(l * 1.03, -0.86, 0.02), T(l * 1.03, 0.86, 0.02), T(l * 1.03, 0, 0.42)], this.d(s, l, 0, 0), k, undefined, [1, 1, 1]);
      for (const l of [-0.8, 0.8]) this.barre(this.p(s + l, b.lat + b.q.w / 2, h - 1), this.p(s + l, x + 0.7, h), this.d(s, 1, 0, 0), 0.12, 0.12, this.acier, t); if (!loin && !leger) { for (const l of [-0.24, 0.24]) this.barre(this.p(s + 1.2, x + l, y - 0.5), this.p(s + 1.2, x + l, h + 1), u, 0.04, 0.05, this.acier, t); for (let r = y - 0.3; r < h + 0.9; r += 0.3) this.barre(this.p(s + 1.2, x - 0.24, r), this.p(s + 1.2, x + 0.24, r), v, 0.03, 0.03, this.acier, t, true); }
    });
  }
}
