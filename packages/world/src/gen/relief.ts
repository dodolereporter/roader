/**
 * Couche 2 (eau détaillée) puis relief naturel d'un canton, avant routes et replats.
 * Portée : nœuds de l'atlas à trois mailles au plus. Rien ici ne dépend des routes ni des bourgs voisins.
 */
import { clamp, fbm, hash2, lerp, ridged, smooth, vnoise } from '../noise.ts';
import { Atlas, DIR8, spline } from './atlas.ts';
import { BIOMES, FICHES, R, type Biome } from './biomes.ts';
import { Cache } from './maths.ts';
import { dansQuad, type P2 } from './treillis.ts';

/** Portée maximale d'un plan d'eau sur le relief, en mètres. */
export const PORTEE_EAU = 1000;
/** Tronçon de rivière entre deux nœuds : polyligne d'amont en aval, niveau décroissant. `w` : demi-largeur. */
export interface Riviere { id: string; pts: PointEau[]; long: number; source: boolean; bb: [number, number, number, number] }
export interface PointEau { x: number; y: number; z: number; w: number }
/** Lac : chapelet de disques le long de sa vallée ; `c` = x, z, rayon par point. */
export interface Lac { id: string; niveau: number; gele: boolean; biome: Biome; x: number; z: number; r: number; bras: [number, number, number][][]; prio: number; bb: [number, number, number, number] }
/** Cône volcanique, toujours contenu dans son canton. */
export interface Cone { x: number; z: number; r: number; haut: number; rc: number; rl: number; /** aplatissement orienté */ ax: number; az: number; k: number; lac: number | null }

function distBras(b: [number, number, number][], x: number, z: number): number {
  let best = 1e9;
  if (b.length === 1) { const dx = x - b[0]![0], dz = z - b[0]![1]; return Math.sqrt(dx * dx + dz * dz) - b[0]![2]; }
  for (let k = 0; k < b.length - 1; k++) {
    const p = b[k]!, q = b[k + 1]!, dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz, t = l > 0 ? clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l, 0, 1) : 0, ex = x - p[0] - dx * t, ez = z - p[1] - dz * t;
    const d = Math.sqrt(ex * ex + ez * ez) - (p[2] + (q[2] - p[2]) * t); if (d < best) best = d;
  }
  return best;
}
export function distLac(l: Lac, x: number, z: number) { let b = 1e9; for (const c of l.bras) { const d = distBras(c, x, z); if (d < b) b = d; } return b; }

const NP = 10, PG = 128;
export class Hydro {
  readonly A: Atlas; readonly seed: number;
  private lacs = new Cache<{ l: Lac | null }>(1500); private bruts = new Cache<{ l: Lac | null }>(2500); private rivs = new Cache<{ r: Riviere | null }>(2500); private axes = new Cache<{ p: P2[] }>(2500); private par = new Cache<Float64Array>(1500);
  constructor(A: Atlas) { this.A = A; this.seed = A.seed; }
  /** Paramètres de relief d'un nœud de la grille carrée : fond, massif, détail, vallée, plateau, strates, rivage, dunes, falaise, plage. */
  parametres(i: number, j: number): Float64Array {
    return this.par.get(i + ',' + j, () => { const A = this.A, k = A.k(i, j), b = BIOMES[A.d.biome[k]!]!, f = FICHES[b]; return Float64Array.from([Math.max(4, A.fond[k]! + 2), f.big, f.det, f.val, f.lift, f.strates, A.rivageNoeud(k), f.dune, f.falaise, b === 'plages' ? 1 : 0]); });
  }
  /** Tangente de l'eau à un nœud : moyenne entre l'arrivée du plus gros affluent et le départ. Les confluences sont donc lisses. */
  private tangente(i: number, j: number): P2 {
    const A = this.A, T = A.T, p = T.noeud(i, j), v = A.aval(i, j), a = A.affluents(i, j)[0]; let x = 0, z = 0;
    if (v >= 0) { const q = T.noeud(i + DIR8[v]![0], j + DIR8[v]![1]), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.sqrt(dx * dx + dz * dz); x += dx / l; z += dz / l; }
    if (a !== undefined) { const q = T.noeud(i + DIR8[a]![0], j + DIR8[a]![1]), dx = p[0] - q[0], dz = p[1] - q[1], l = Math.sqrt(dx * dx + dz * dz); x += dx / l; z += dz / l; }
    const l = Math.sqrt(x * x + z * z); return l > 0.05 ? [x / l, z / l] : [1, 0];
  }
  /** Axe du tronçon partant du nœud (i, j) : courbe cubique et méandres d'autant plus amples que la pente est faible. */
  axe(i: number, j: number, vers: number): P2[] {
    return this.axes.get(`${i},${j},${vers}`, () => {
      const A = this.A, T = A.T, i2 = i + DIR8[vers]![0], j2 = j + DIR8[vers]![1], a = T.noeud(i, j), b = T.noeud(i2, j2), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.sqrt(dx * dx + dz * dz);
      const ta = this.tangente(i, j), tb = this.tangente(i2, j2), k = L * 0.9, n = Math.max(12, Math.ceil(L / 60)), out: P2[] = [];
      const pente = Math.abs(A.niveau(i, j) - A.niveau(i2, j2)) / L, amp = (45 + 230 * (1 - smooth(0.001, 0.022, pente))) * Math.min(1, L / 3000), onde = 900 + 500 * hash2(i, j, this.seed + 733), s = this.seed + 737 + Math.floor(hash2(i, j, this.seed + 735) * 1e6);
      for (let q = 0; q <= n; q++) {
        const t = q / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
        let x = h0 * a[0] + h1 * k * ta[0] + h2 * b[0] + h3 * k * tb[0], z = h0 * a[1] + h1 * k * ta[1] + h2 * b[1] + h3 * k * tb[1];
        const g = t * (1 - t), w = Math.min(1, 9 * g * g * 2.2) * amp, o = (vnoise(t * L / onde, 3.5, s) - 0.5) * 2.6 * w + (vnoise(t * L / 330, 9.5, s) - 0.5) * 0.7 * w;
        x += -dz / L * o; z += dx / L * o; out.push([x, z]);
      }
      return { p: out };
    }).p;
  }
  /** Lac proposé à un nœud, avant arbitrage avec ses voisins. */
  private brut(i: number, j: number): Lac | null {
    return this.bruts.get(i + ',' + j, () => {
      const A = this.A, h = (k: number) => hash2(i, j, this.seed + 740 + k); if (A.mer(i, j) || !A.lac(i, j)) return { l: null };
      const [x, z] = A.T.noeud(i, j), biome = A.biome(x, z), g = h(0), taille = g * g, r = 100 + taille * 400 + h(1) * 100, bras: [number, number, number][][] = [];
      // le lac noie sa vallée : il remonte ses affluents et mord un peu sur son exutoire
      const suivre = (p: P2[], long: number, ep: number) => {
        const b: [number, number, number][] = [[p[0]![0], p[0]![1], r]]; let s = 0;
        for (let k = 1; k < p.length; k++) { const dx = p[k]![0] - p[k - 1]![0], dz = p[k]![1] - p[k - 1]![1]; s += Math.sqrt(dx * dx + dz * dz); if (s > long) break; const t = s / long; if (k % 3 === 0) b.push([p[k]![0], p[k]![1], r * ep * (1 - t * t * 0.75) * (0.75 + 0.5 * vnoise(s / 420, 1.5, this.seed + 745 + i * 7 + j * 131)) + 12]); }
        bras.push(b);
      };
      A.affluents(i, j).slice(0, 3).forEach((e, q) => { const a = i + DIR8[e]![0], b = j + DIR8[e]![1]; const l = (q ? 0.5 : 1) * (250 + (h(2 + q) * 0.5 + taille) * 1700); suivre([...this.axe(a, b, (e + 4) % 8)].reverse(), l, q ? 0.7 : 0.95); });
      const v = A.aval(i, j); suivre(this.axe(i, j, v), 120 + h(6) * 600, 0.8);
      const bb: [number, number, number, number] = [1e12, 1e12, -1e12, -1e12]; for (const b of bras) for (const c of b) { bb[0] = Math.min(bb[0], c[0] - c[2]); bb[1] = Math.min(bb[1], c[1] - c[2]); bb[2] = Math.max(bb[2], c[0] + c[2]); bb[3] = Math.max(bb[3], c[1] + c[2]); }
      return { l: { id: `lac:${i},${j}`, niveau: A.niveau(i, j), gele: biome === 'toundra' || (biome === 'haute' && A.niveau(i, j) > 420), biome, x, z, r, bras, prio: h(9), bb } };
    }).l;
  }
  /** Deux lacs trop proches n'auraient pas le même niveau : le moins prioritaire s'efface (portée : trois mailles, sans chaîne). */
  lac(i: number, j: number): Lac | null {
    return this.lacs.get(i + ',' + j, () => {
      const l = this.brut(i, j); if (!l) return { l: null };
      const marge = 330;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a || b) {
        const o = this.brut(i + a, j + b); if (!o || o.prio < l.prio || o.bb[0] > l.bb[2] + marge || o.bb[2] < l.bb[0] - marge || o.bb[1] > l.bb[3] + marge || o.bb[3] < l.bb[1] - marge) continue;
        for (const c of l.bras) for (const p of c) if (distLac(o, p[0], p[1]) < p[2] + marge) return { l: null };
      }
      return { l };
    }).l;
  }
  riviere(i: number, j: number): Riviere | null {
    return this.rivs.get(i + ',' + j, () => {
      const A = this.A, v = A.aval(i, j); if (v < 0 || !A.dedans(i, j)) return { r: null };
      const i2 = i + DIR8[v]![0], j2 = j + DIR8[v]![1], axe = this.axe(i, j, v), y0 = A.niveau(i, j), y1 = A.niveau(i2, j2), n = axe.length - 1, l0 = this.lac(i, j), l1 = this.lac(i2, j2), mer = A.mer(i2, j2);
      const [x0, z0] = A.T.noeud(i, j), larg = (p: number, q: number, x: number, z: number) => Math.min(70, 1.6 + 1.9 * A.debit(p, q)) * (A.biome(x, z) === 'delta' ? 1.6 : 1), w0 = larg(i, j, x0, z0), w1 = mer ? w0 * 1.9 : Math.max(w0, larg(i2, j2, axe[n]![0], axe[n]![1]));
      // dans un plan d'eau et à son seuil, la rivière reste à son niveau
      let a = 0, b = n; if (l0) for (let k = 0; k <= n * 0.6; k++) if (distLac(l0, axe[k]![0], axe[k]![1]) < 60) a = k + 1;
      if (l1 || mer) for (let k = n; k >= n * 0.25; k--) if (l1 ? distLac(l1, axe[k]![0], axe[k]![1]) < 60 : this.rivage(axe[k]![0], axe[k]![1]) < 60) b = k - 1;
      if (b < a + 3) b = Math.min(n, a + 3);
      const bb: [number, number, number, number] = [1e12, 1e12, -1e12, -1e12], pts = axe.map((p, k): PointEau => { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); const t = clamp((k - a) / (b - a), 0, 1); return { x: p[0], z: p[1], y: y0 + (y1 - y0) * (0.35 * t * t * (3 - 2 * t) + 0.65 * t), w: w0 + (w1 - w0) * k / n }; });
      return { r: { id: `riviere:${i},${j}`, pts, long: Math.sqrt((axe[n]![0] - axe[0]![0]) * (axe[n]![0] - axe[0]![0]) + (axe[n]![1] - axe[0]![1]) * (axe[n]![1] - axe[0]![1])), source: !A.affluents(i, j).length && !l0, bb } };
    }).r;
  }
  /** Distance approchée au rivage de la mer, côte découpée comprise (négative au large). */
  rivage(x: number, z: number): number { let d = decoupe(this.A.rivage(x, z), x, z, this.seed); if (d < 700) { const [i, j] = this.A.T.canton(x, z); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const l = this.ilot(i + a, j + b); if (l) d = Math.max(d, distIlot(l, x, z)); } } return d; }
  /** Îlot d'un canton de mer : x, z, rayon, ampleur du découpage. */
  ilot(i: number, j: number): Ilot | null { if (!this.A.ilot(i, j)) return null; const c = this.A.centre(i, j), relais = this.A.rang(i, j) !== 'aucun', h = hash2(i, j, this.seed + 841); return [c[0], c[1], relais ? 470 + h * 260 : 150 + h * h * 520, this.seed + 843 + i * 13 + j * 71]; }
}
export type Ilot = [number, number, number, number];
function distIlot(l: Ilot, x: number, z: number) { const dx = x - l[0], dz = z - l[1], d = Math.sqrt(dx * dx + dz * dz); return d > 2600 ? -1e4 : l[2] - d + (fbm(x / 420, z / 420, 3, l[3]) - 0.5) * l[2]; }
function decoupe(s: number, x: number, z: number, seed: number) { return s > 1700 || s < -1700 ? s : s + (fbm(x / 1700, z / 1700, 4, seed + 617) - 0.5) * 1200 * (1 - smooth(900, 1700, s)) * (1 - smooth(900, 1700, -s)); }

/** Résultat de la dernière évaluation de `Terrain.nat`. `eau` : distance signée au bord de l'eau la plus proche ; `lac` : idem pour les lacs et la mer seuls. */
export const pt = { y: 0, eau: 0, niveau: 0, lac: 0, /** distance au rivage de la mer, 1e4 au-delà d'environ 1 700 m */ mer: 0 };
/** Site aménagé d'un bourg : le relief s'y adoucit en rampe régulière vers l'eau. */
export interface Adouci { x: number; z: number; r0: number; r1: number; y: number; gx: number; gz: number; niveau: number | null }
interface Maille { lacs: Lac[]; /** par rivière, dix nombres par segment : ax az dx dz ya dy wa dw, puis ampleur de la vallée (réduite aux sources) */ riv: Float64Array[] }
const CM = 256;
/** Dunes transversales au vent d'ouest-sud-ouest : dos long au vent, face d'éboulement courte sous le vent ; grands ergs par-dessus. */
function dunes(x: number, z: number, s: number): number {
  const u = x * 0.93 + z * 0.36, v = z * 0.93 - x * 0.36, profil = (p: number) => { const f = p - Math.floor(p); return f < 0.7 ? smooth(0, 0.7, f) : 1 - smooth(0.7, 1, f); };
  const w = fbm(u / 900, v / 1500, 3, s + 651), erg = vnoise(u / 2600, v / 2600, s + 653);
  return profil(u / 210 + w * 7) * (5 + 21 * erg) + profil(u / 1150 + w * 2.2) * 46 * erg;
}

export class Terrain {
  readonly i: number; readonly j: number; readonly H: Hydro; readonly quad: [P2, P2, P2, P2]; readonly bb: [number, number, number, number];
  readonly ilots: Ilot[] = []; /** couloirs de col : segments ax az dx dz le long des liaisons de l'atlas */ private cols: number[][] = [];
  readonly cones: Cone[] = []; readonly lacs: Lac[] = []; readonly rivieres: Riviere[] = [];
  adouci: Adouci | null = null;
  private g: Float64Array; private gx: number; private gz: number; private gn: number; private gm: number;
  private mx: number; private mz: number; private mn: number; private mailles: (Maille | undefined)[];
  constructor(H: Hydro, i: number, j: number) {
    this.H = H; this.i = i; this.j = j; const q = this.quad = H.A.T.quad(i, j), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
    const bb = this.bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    // grille de paramètres alignée sur le monde : deux cantons voisins y lisent les mêmes valeurs
    this.gx = Math.floor(bb[0] / PG); this.gz = Math.floor(bb[1] / PG); this.gn = Math.floor(bb[2] / PG) + 2 - this.gx; this.gm = Math.floor(bb[3] / PG) + 2 - this.gz;
    const g = this.g = new Float64Array(this.gn * this.gm * NP), a = [0, 0, 0, 0], b = [0, 0, 0, 0], r = R / PG, i0 = Math.floor(this.gx / r) - 1, j0 = Math.floor(this.gz / r) - 1, ni = Math.floor((this.gx + this.gn) / r) + 4 - i0, nj = Math.floor((this.gz + this.gm) / r) + 4 - j0, P: Float64Array[] = [];
    for (let v = 0; v < nj; v++) for (let u = 0; u < ni; u++) P.push(H.parametres(i0 + u, j0 + v));
    for (let v = 0; v < this.gm; v++) { const wz = (this.gz + v) / r, jz = Math.floor(wz); spline(wz - jz, b);
      for (let u = 0; u < this.gn; u++) { const wx = (this.gx + u) / r, ix = Math.floor(wx); spline(wx - ix, a); const o = (v * this.gn + u) * NP;
        for (let m = 0; m < 16; m++) { const w = a[m & 3]! * b[m >> 2]!, p = P[(jz - 1 + (m >> 2) - j0) * ni + ix - 1 + (m & 3) - i0]!; for (let e = 0; e < NP; e++) g[o + e]! += w * p[e]!; } } }
    const pres = (o: [number, number, number, number], d: number) => o[0] < bb[2] + d && o[2] > bb[0] - d && o[1] < bb[3] + d && o[3] > bb[1] - d;
    for (let v = -2; v <= 3; v++) for (let u = -2; u <= 3; u++) { const l = H.lac(i + u, j + v); if (l && pres(l.bb, PORTEE_EAU + 200)) this.lacs.push(l); const w = H.riviere(i + u, j + v); if (w && pres(w.bb, PORTEE_EAU + 80)) this.rivieres.push(w); }
    this.mx = Math.floor(bb[0] / CM); this.mz = Math.floor(bb[1] / CM); this.mn = Math.floor(bb[2] / CM) + 1 - this.mx; this.mailles = new Array(this.mn * (Math.floor(bb[3] / CM) + 1 - this.mz));
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const l = H.ilot(i + u, j + v); if (l) this.ilots.push(l);
      // en haute montagne, chaque liaison du réseau suit une vallée de col : le massif s'écarte, les routes le contournent ou le franchissent là
      const A = H.A, c = A.centre(i + u, j + v), p = A.T.quad(i + u, j + v), o = A.routes(i + u, j + v), neuve = (e: number) => A.nouvelle(e === 2 ? i + u - 1 : i + u, e === 3 ? j + v - 1 : j + v, (e & 1) as 0 | 1); /* les routes du rivage suivent le relief, elles ne le creusent pas */ for (let e = 0; e < 4; e++) if (o[e] && !neuve(e)) { const a = p[e === 0 ? 1 : e === 1 ? 3 : e === 2 ? 0 : 0]!, b = p[e === 0 ? 2 : e === 1 ? 2 : e === 2 ? 3 : 1]!; this.cols.push([c[0], c[1], (a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1]]); }
    }
    // volcans : cônes, dômes et cratères, de tailles très inégales
    const h = (k: number) => hash2(i, j, H.seed + 900 + k), c = H.A.centre(i, j);
    if (H.A.biome(c[0], c[1]) === 'volcan' && H.A.rang(i, j) !== 'bourg') for (let k = 0, n = Math.floor(h(0) * 2.6); k < n; k++) {
      const u = (e: number) => h(10 + k * 12 + e), big = k ? 0 : u(0), r0 = 330 + big * 760 + u(1) * 110, e = 0.52 * (1 - big * 0.8), s = 0.5 + (u(2) - 0.5) * e, t = 0.5 + (u(3) - 0.5) * e, x = lerp(lerp(q[0][0], q[1][0], s), lerp(q[3][0], q[2][0], s), t), z = lerp(lerp(q[0][1], q[1][1], s), lerp(q[3][1], q[2][1], s), t);
      if (dansQuad(q, x, z) < r0 * 1.25 + 40 || this.cones.some((o) => (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < (o.r + r0) * (o.r + r0) * 1.7)) continue;
      this.nat(x, z); if (pt.eau < 90) continue; const y0 = pt.y, l = Math.sqrt(1 + (u(4) * 2 - 1) * (u(4) * 2 - 1)), dome = u(5) < 0.25, rc = dome ? 30 : r0 * (0.14 + u(6) * 0.2), haut = y0 + r0 * (0.36 + u(7) * 0.2);
      this.cones.push({ x, z, r: r0, haut, rc, rl: rc * 0.55, ax: 1 / l, az: (u(4) * 2 - 1) / l, k: 1 + u(8) * 0.25, lac: !dome && rc > 70 && u(9) < 0.6 ? Math.round((haut - rc * 0.32) * 10) / 10 : null });
    }
  }
  /** Eaux utiles à une maille de 256 m : seuls les segments qui peuvent être les plus proches y sont gardés, la distance reste donc exacte. */
  private maille(k: number): Maille {
    const x = (this.mx + (k % this.mn) + 0.5) * CM, z = (this.mz + Math.floor(k / this.mn) + 0.5) * CM, D = CM * 0.7072, riv: Float64Array[] = [];
    for (const r of this.rivieres) {
      const p = r.pts, d = new Float64Array(p.length - 1); let lo = 1e9;
      for (let q = 0; q < p.length - 1; q++) { const a = p[q]!, b = p[q + 1]!, dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t; d[q] = Math.sqrt(ex * ex + ez * ez) - Math.max(a.w, b.w); if (d[q]! < lo) lo = d[q]!; }
      if (lo > PORTEE_EAU + D) continue; const o: number[] = [];
      for (let q = 0; q < d.length; q++) if (d[q]! <= lo + 2 * D + 12) { const a = p[q]!, b = p[q + 1]!; const e = (h: number) => r.source ? 0.16 + 0.84 * smooth(0, 0.5, h / d.length) : 1; o.push(a.x, a.z, b.x - a.x, b.z - a.z, a.y, b.y - a.y, a.w, b.w - a.w, e(q), e(q + 1) - e(q)); }
      riv.push(Float64Array.from(o));
    }
    return this.mailles[k] = { lacs: this.lacs.filter((l) => distLac(l, x, z) < PORTEE_EAU + D + 200), riv };
  }
  /** Relief naturel au point (x, z), qui doit appartenir au canton (à quelques centaines de mètres près). Écrit `pt` et renvoie la hauteur. */
  nat(x: number, z: number): number {
    const g = this.g, s = this.H.seed, N = this.gn, fx = clamp(x / PG - this.gx, 0, N - 1.000001), fz = clamp(z / PG - this.gz, 0, this.gm - 1.000001), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = (b * N + a) * NP, o2 = o + N * NP;
    const k00 = (1 - u) * (1 - v), k10 = u * (1 - v), k01 = (1 - u) * v, k11 = u * v;
    const fond = g[o]! * k00 + g[o + NP]! * k10 + g[o2]! * k01 + g[o2 + NP]! * k11, big = g[o + 1]! * k00 + g[o + NP + 1]! * k10 + g[o2 + 1]! * k01 + g[o2 + NP + 1]! * k11, det = g[o + 2]! * k00 + g[o + NP + 2]! * k10 + g[o2 + 2]! * k01 + g[o2 + NP + 2]! * k11;
    const val = g[o + 3]! * k00 + g[o + NP + 3]! * k10 + g[o2 + 3]! * k01 + g[o2 + NP + 3]! * k11, lift = g[o + 4]! * k00 + g[o + NP + 4]! * k10 + g[o2 + 4]! * k01 + g[o2 + NP + 4]! * k11, str = g[o + 5]! * k00 + g[o + NP + 5]! * k10 + g[o2 + 5]! * k01 + g[o2 + NP + 5]! * k11, mer0 = g[o + 6]! * k00 + g[o + NP + 6]! * k10 + g[o2 + 6]! * k01 + g[o2 + NP + 6]! * k11;
    const dune = g[o + 7]! * k00 + g[o + NP + 7]! * k10 + g[o2 + 7]! * k01 + g[o2 + NP + 7]! * k11, fal = g[o + 8]! * k00 + g[o + NP + 8]! * k10 + g[o2 + 8]! * k01 + g[o2 + NP + 8]! * k11, plage = g[o + 9]! * k00 + g[o + NP + 9]! * k10 + g[o2 + 9]! * k01 + g[o2 + NP + 9]! * k11;
    const mk = clamp(Math.floor(z / CM) - this.mz, 0, this.mailles.length / this.mn - 1) * this.mn + clamp(Math.floor(x / CM) - this.mx, 0, this.mn - 1), M = this.mailles[mk] ?? this.maille(mk);
    // --- eau : m = éloignement (0 au bord, 1 loin des vallées), F = niveau moyen pondéré des eaux proches
    let m = 1, ml = 1, sw = 0, sf = 0, d0 = 1e4, dl = 1e4, niv = 0, lit = 1e9, dmer = 1e4;
    const LV = Math.min(PORTEE_EAU, val * 1.15 + 90);
    if (M.lacs.length) {
      const ride = (fbm(x / 520, z / 520, 4, s + 613) - 0.5) * 2;
      for (const l of M.lacs) {
        const d = distLac(l, x, z) + ride * Math.min(190, l.r * 0.75); if (d < dl) dl = d; if (d >= LV) continue;
        const e = d < 0 ? 0 : d, w = 1 - e / LV, k = w * w / (e * e + 0.01); sw += k; sf += k * l.niveau; m *= smooth(6, LV, d); ml *= smooth(50, 300, d); if (d < d0) { d0 = d; niv = l.niveau; }
        if (d < 0) lit = Math.min(lit, l.niveau + 0.4 - Math.min(42, 0.35 * -d + 0.002 * d * d));
      }
    }
    if (mer0 < 1700) {
      let d = decoupe(mer0, x, z, s); for (const l of this.ilots) { const e = distIlot(l, x, z); if (e > d) d = e; } dmer = d; if (d < dl) dl = d;
      if (d < LV) { const e = d < 0 ? 0 : d, w = 1 - e / LV, k = w * w / (e * e + 0.01); sw += k; m *= smooth(6, LV, d) * (1 - plage) + smooth(120, LV + 200, d) * plage; ml *= smooth(50, 300, d); if (d < d0) { d0 = d; niv = 0; } if (d < 0) lit = Math.min(lit, 0.4 - Math.min(55, 0.12 * -d)); }
    }
    for (const r of M.riv) {
      let bd = 1e9, by = 0, be = 1;
      for (let q = 0; q < r.length; q += 10) { const px = x - r[q]!, pz = z - r[q + 1]!, dx = r[q + 2]!, dz = r[q + 3]!; let t = (px * dx + pz * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ez = pz - dz * t, d = Math.sqrt(ex * ex + ez * ez) - r[q + 6]! - r[q + 7]! * t; if (d < bd) { bd = d; by = r[q + 4]! + r[q + 5]! * t; be = r[q + 8]! + r[q + 9]! * t; } }
      const d = bd, dv = d > 0 ? d / be : d; if (d < d0 && dl > 0 && d < 400) { d0 = d; niv = by; } if (dv >= val) continue;
      const e = d < 0 ? 0 : d, w = 1 - (d < 0 ? 0 : dv) / val, k = w * w / (e * e + 0.01); sw += k; sf += k * by; m *= smooth(6, val, dv); ml *= smooth(36, 230, dv);
      if (d < 0) lit = Math.min(lit, by + 0.4 - Math.min(5, 0.42 * -d));
    }
    let y: number;
    if (lit < 1e8) y = lit;
    else {
      const F = sw > 0 ? sf / sw : fond, dr = d0 > 380 ? 380 : d0, rive = 0.4 + 0.1 * dr / (1 + dr / 130); // plafonné : aucune marche à la limite de portée d'une eau
      let gb = 0; if (m > 0.002 && big > 0.5) { const qx = x + (vnoise(x / 2300, z / 2300, s + 603) - 0.5) * 900, qz = z + (vnoise(x / 2300, z / 2300, s + 609) - 0.5) * 900; gb = ridged((qx * 0.53 + qz * 0.848) / 2600, (qz * 0.53 - qx * 0.848) / 1700, 5, s + 31); }
      let am = big; if (big > 150) { const wx = x + (vnoise(x / 1300, z / 1300, s + 641) - 0.5) * 760, wz = z + (vnoise(x / 1300, z / 1300, s + 643) - 0.5) * 760; let c = 1; for (const l of this.cols) { const px = wx - l[0]!, pz = wz - l[1]!, q = clamp((px * l[2]! + pz * l[3]!) / (l[2]! * l[2]! + l[3]! * l[3]!), 0, 1), ex = px - l[2]! * q, ez = pz - l[3]! * q, d2 = ex * ex + ez * ez; if (d2 < 2250000) c *= 0.06 + 0.94 * smooth(170, 1500, Math.sqrt(d2)); } am = big * lerp(1, c < 0.05 ? 0.05 : c, smooth(150, 900, big)); }
      const fin = (fbm((x * 0.6 - z * 0.8) / 190, (z * 0.6 + x * 0.8) / 190, 4, s + 9) - 0.5) * 2;
      const mesa = str > 0.02 ? 0.22 + 0.78 * smooth(0.5, 0.57, vnoise(x / 1150, z / 1150, s + 17) * 0.7 + 0.3 * vnoise(x / 420, z / 420, s + 19)) : 1;
      let relief = m * am * gb + lift * ml * (0.8 + 0.2 * fin * m) * mesa;
      // versants élevés : éperons et ravins, d'autant plus creusés que la paroi est haute ; les vallées, où passent les routes, restent intactes
      if (relief > 140 && str < 0.5) { const e = ridged((x * 0.8 + z * 0.6) / 620 + fin * 0.12, (z * 0.8 - x * 0.6) / 620, 4, s + 71); relief += smooth(140, 520, relief) * Math.min(210, relief * 0.3) * (e - 0.42) * 1.5; if (relief > 620) relief = 620 + (relief - 620) * 0.66; } // cimes larges plutôt qu'en aiguille
      if (str > 0.02 && relief > 0) { const st = 23 + 5 * vnoise(x / 700, z / 700, s + 13), q = relief / st, f = Math.floor(q); relief = lerp(relief, (f + smooth(0.52, 1, q - f)) * st, str); }
      y = lerp(F, fond, m) + rive + relief + (dune > 0.01 ? dune * dunes(x, z, s) * smooth(30, 260, d0) : 0) + fal * smooth(4, 46 + 30 * fin, dmer) * (1 - smooth(500, 1700, dmer)) + fin * det * smooth(14, 240, d0) * (0.4 + 0.6 * m);
      for (const c of this.cones) {
        const dx = x - c.x, dz = z - c.z, p = dx * c.ax + dz * c.az, w = (dz * c.ax - dx * c.az) * c.k, q0 = Math.sqrt(p * p + w * w); if (q0 >= c.r) continue;
        const q = q0 + fin * 0.06 * c.r * smooth(0, c.rc, q0) * (1 - smooth(c.r * 0.7, c.r, q0));
        if (q >= c.rc) { const t = clamp((q - c.rc) / (c.r - c.rc), 0, 1); y = lerp(c.haut, y, smooth(0, 1, 1 - (1 - t) * (1 - t))); }
        else { const nl = c.lac ?? c.haut - c.rc * 0.25; if (q < c.rl) y = nl + 0.4 - (c.lac !== null ? Math.min(26, 0.5 * (c.rl - q)) : 0); else y = lerp(nl + 0.4, c.haut, smooth(c.rl, c.rc, q)); }
        if (c.lac !== null && q - c.rl < d0) { d0 = q - c.rl; dl = Math.min(dl, d0); niv = c.lac; }
      }
      const pied = sw > 0 ? F + 0.4 - m * 300 : -1e9; if (y < pied) y = pied;
      const t = this.adouci;
      if (t) { const dx = x - t.x, dz = z - t.z, q = Math.sqrt(dx * dx + dz * dz); if (q < t.r1) {
        const w = (1 - smooth(t.r0, t.r1, q)) * (t.niveau === null ? smooth(10, 70, d0) : 1);
        const but = t.niveau !== null ? t.niveau + 0.4 + (dl < 18 ? dl * 0.09 : 1.62 + (dl - 18) * 0.058) : t.y + t.gx * dx + t.gz * dz; y = Math.max(lerp(y, but, w), pied);
      } }
    }
    pt.y = y; pt.eau = d0; pt.niveau = niv; pt.lac = dl; pt.mer = dmer; return y;
  }
}
