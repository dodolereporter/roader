/**
 * Atlas du continent (couches 1 à 4, version grossière), calculé en une passe depuis la graine : biome, côte, bassins
 * versants jusqu'à la mer, débits, lacs, terres habitables, graphe des routes principales, bourgs.
 * Tout y est quantifié en entiers : l'atlas recalculé et l'atlas lu depuis un fichier sont identiques octet pour octet.
 */
import { clamp, fbm, hash2, smooth } from '../noise.ts';
import { BIOMES, FICHES, indice, NB, R, type Biome } from './biomes.ts';
import { champsContinent, SEUIL_MER } from './continent.ts';
import { Empreinte, Tas } from './maths.ts';
import { bilin, Treillis, type P2 } from './treillis.ts';

/** À augmenter dès qu'un résultat de génération change : une sauvegarde ne se lit qu'avec sa version. */
export const VERSION_GEN = 1;
export const GRAINE_PRODUCTION = 11;
/** Nombre de cantons par côté du continent : 440 x 4,096 km = 1 802 km. */
export const COTE_DEFAUT = 440;

/** Huit voisins, dans le sens direct ; les indices pairs sont les quatre voisins de maille. */
export const DIR8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
export type Rang = 'aucun' | 'passage' | 'hameau' | 'bourg';
const RANGS: Rang[] = ['aucun', 'passage', 'hameau', 'bourg'];

/** 0 aucune, 1 communale ou piste, 2 départementale, 3 nationale, 4 autoroute. */
export type Classe = 0 | 1 | 2 | 3 | 4;
export interface AtlasBrut {
  version: number; graine: number; n: number;
  /** Champs climatiques sur une grille carrée du monde, (n+1)², un octet chacun. */ alt: Uint8Array; chaud: Uint8Array; humide: Uint8Array; /** indice dans BIOMES */ biome: Uint8Array;
  /** Par nœud de drainage : niveau de l'eau en décimètres. */ niveau: Uint16Array;
  /** bits 0-3 : direction aval + 1 (0 = mer) ; bit 4 : lac ; bit 5 : canton à îlot */ aval: Uint8Array; /** racine du nombre de nœuds drainés, x 4 */ debit: Uint8Array;
  /** Par canton : bits 0-1 rang ; bits 2-4 classe de la route vers (i+1, j), 0 = aucune ; bits 5-7 classe de la route vers (i, j+1). */ sol: Uint8Array;
}
/** Distance approchée au rivage selon l'altitude large, bornée, en mètres. */
const rivageDe = (alt: number) => clamp((alt / 255 - SEUIL_MER) * 26000, -2600, 2600);
export function spline(t: number, o: number[]) { const u = 1 - t; o[0] = u * u * u / 6; o[1] = (3 * t * t * t - 6 * t * t + 4) / 6; o[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6; o[3] = t * t * t / 6; return o; }
const SA = [0, 0, 0, 0], SB = [0, 0, 0, 0];

export class Atlas {
  readonly d: AtlasBrut; readonly n: number; readonly m: number; readonly seed: number; readonly h: number; readonly T: Treillis;
  /** Altitude large du fond des vallées sur la grille carrée, déduite des niveaux d'eau (non stockée). */ fond = new Float64Array(0);
  private w = new Float64Array(NB);
  constructor(d: AtlasBrut) { this.d = d; this.n = d.n; this.m = d.n + 1; this.seed = d.graine; this.h = Math.floor(d.n / 2); this.T = new Treillis(d.graine); }
  /** Indice d'un nœud ou d'un canton ; hors du continent, on retombe sur l'océan du bord. */
  k(i: number, j: number) { const m = this.m; return clamp(j + this.h, 0, m - 1) * m + clamp(i + this.h, 0, m - 1); }
  dedans(i: number, j: number) { const a = i + this.h, b = j + this.h; return a >= 0 && b >= 0 && a < this.n && b < this.n; }
  niveau(i: number, j: number) { return this.d.niveau[this.k(i, j)]! / 10; }
  mer(i: number, j: number) { return this.d.aval[this.k(i, j)] === 0; }
  aval(i: number, j: number) { return (this.d.aval[this.k(i, j)]! & 15) - 1; }
  lac(i: number, j: number) { return (this.d.aval[this.k(i, j)]! & 16) !== 0; }
  debit(i: number, j: number) { return this.d.debit[this.k(i, j)]! / 4; }
  /** Nœuds qui se déversent dans (i, j), du plus gros débit au plus petit : directions. */
  affluents(i: number, j: number): number[] {
    const o: number[] = []; for (let e = 0; e < 8; e++) { const a = i + DIR8[e]![0], b = j + DIR8[e]![1]; if (this.dedans(a, b) && this.aval(a, b) === (e + 4) % 8) o.push(e); }
    return o.sort((a, b) => this.debit(i + DIR8[b]![0], j + DIR8[b]![1]) - this.debit(i + DIR8[a]![0], j + DIR8[a]![1]) || a - b);
  }
  /** Poids des quinze biomes en un point (B-spline cubique : transition d'une dizaine de kilomètres, sans couture) ; renvoie l'indice dominant. */
  poids(x: number, z: number, out: Float64Array): number {
    const u = x / R, v = z / R, i = Math.floor(u), j = Math.floor(v), b = this.d.biome; spline(u - i, SA); spline(v - j, SB); out.fill(0); let m = 0;
    for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) out[b[this.k(i + p - 1, j + q - 1)]!]! += SA[p]! * SB[q]!; for (let k = 1; k < NB; k++) if (out[k]! > out[m]!) m = k; return m;
  }
  biome(x: number, z: number): Biome { return BIOMES[this.poids(x, z, this.w)]!; }
  private lisse(a: Uint8Array, x: number, z: number) { const u = x / R, v = z / R, i = Math.floor(u), j = Math.floor(v); spline(u - i, SA); spline(v - j, SB); let s = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += SA[p]! * SB[q]! * a[this.k(i + p - 1, j + q - 1)]!; return s / 255; }
  /** Température moyenne en degrés, à l'altitude y ; sous zéro la neige tient. */
  temperature(x: number, z: number, y: number) { return this.lisse(this.d.chaud, x, z) * 34 - 6 - y * 0.0065; }
  humidite(x: number, z: number) { return this.lisse(this.d.humide, x, z); }
  ilot(i: number, j: number) { return this.dedans(i, j) && (this.d.aval[this.k(i, j)]! & 32) !== 0; }
  /** Rivage lissé, avant découpe fine. */
  rivage(x: number, z: number) { const u = x / R, v = z / R, i = Math.floor(u), j = Math.floor(v); spline(u - i, SA); spline(v - j, SB); let s = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += SA[p]! * SB[q]! * rivageDe(this.d.alt[this.k(i + p - 1, j + q - 1)]!); return s; }
  /** Canton coupé par la côte, ouvert par les seules routes du rivage. */
  littoral(i: number, j: number) { const k = this.k(i, j); return (this.d.sol[k]! & 3) > 0 && !(this.d.aval[k]! & 32) && this.rivage(...this.centre(i, j)) <= 700; }
  /** Liaison ouverte par les routes du rivage : l'un de ses bouts au moins est un canton du littoral. */
  nouvelle(i: number, j: number, dir: 0 | 1) { return this.littoral(i, j) || this.littoral(dir ? i : i + 1, dir ? j + 1 : j); }
  /** Classes des quatre côtés telles que le canton les connaissait avant les routes du rivage : son site, son axe et son caractère n'en bougent pas. */
  fondatrices(i: number, j: number): [Classe, Classe, Classe, Classe] { const l = this.littoral(i, j), f = (a: number, b: number, d: 0 | 1): Classe => { const c = this.classe(a, b, d); return c && !l && this.nouvelle(a, b, d) ? 0 : c; }; return [f(i, j, 0), f(i, j, 1), f(i - 1, j, 0), f(i, j - 1, 1)]; }
  rivageNoeud(k: number) { return rivageDe(this.d.alt[k]!); }
  centre(i: number, j: number): P2 { return bilin(this.T.quad(i, j), 0.5, 0.5); }
  rang(i: number, j: number): Rang { return this.dedans(i, j) ? RANGS[this.d.sol[this.k(i, j)]! & 3]! : 'aucun'; }
  /** Route principale entre le canton (i, j) et (i+1, j) (dir 0) ou (i, j+1) (dir 1). */
  route(i: number, j: number, dir: 0 | 1) { return this.classe(i, j, dir) > 0; }
  /** 0 aucune, 1 petite route, 2 route départementale, 3 nationale, 4 autoroute. */
  classe(i: number, j: number, dir: 0 | 1): Classe { return (this.dedans(i, j) ? (this.d.sol[this.k(i, j)]!   >> (dir ? 5 : 2)) & 7 : 0) as Classe; }
  /** Densité d'occupation, 0..1 : pays habités et grands vides, à l'échelle de 50 km. */
  peuple(x: number, z: number) { return smooth(0.36, 0.6, fbm(x / 62000, z / 62000, 2, this.seed + 851)); }
  /** Routes d'un canton par ses côtés : i+1, j+1, i-1, j-1. */
  routes(i: number, j: number): [boolean, boolean, boolean, boolean] { return [this.route(i, j, 0), this.route(i, j, 1), this.route(i - 1, j, 0), this.route(i, j - 1, 1)]; }
  /** Fond de vallée sur la grille carrée : moyenne des niveaux d'eau voisins, pondérée par la distance. À appeler une fois les niveaux connus. */
  calculerFond() {
    const m = this.m, h = this.h, som = new Float64Array(m * m), poi = new Float64Array(m * m);
    for (let j = -h; j < m - h; j++) for (let i = -h; i < m - h; i++) {
      const [x, z] = this.T.noeud(i, j), u = Math.floor(x / R), v = Math.floor(z / R), nv = this.niveau(i, j);
      for (let q = -1; q <= 2; q++) for (let p = -1; p <= 2; p++) { const a = u + p + h, b = v + q + h; if (a < 0 || b < 0 || a >= m || b >= m) continue; const dx = x / R - u - p, dz = z / R - v - q, w = Math.max(0, 4 - dx * dx - dz * dz), k = b * m + a; som[k]! += w * w * nv; poi[k]! += w * w; }
    }
    this.fond = som.map((v, k) => (poi[k]! > 0 ? v / poi[k]! : 0)); return this;
  }
  get empreinte() { const e = new Empreinte(), d = this.d; e.entier(d.version).entier(d.graine).entier(d.n); for (const a of [d.alt, d.chaud, d.humide, d.biome, d.aval, d.debit, d.sol]) e.octets(a); for (const v of d.niveau) e.entier(v); return e.hex; }
}

/** Liaisons du rivage écartées : relevé de toutes celles dont le tracé échoue ou emporterait un bâtiment utile. La côte se raccroche alors ailleurs. */
const REFUS = new Set('-32,-185,0 59,-185,1 54,-183,1 -33,-182,0 -66,-174,1 55,-167,1 175,-167,0 -110,-155,1 -107,-155,1 182,-151,0 69,-147,0 169,-143,0 -40,-135,1 -34,-134,1 -46,-132,1 -39,-128,0 90,-124,1 184,-123,0 102,-111,0 -181,-107,0 -178,-106,0 -86,-101,0 -80,-101,1 130,-88,0 -114,-87,0 -103,-86,0 -110,-85,0 -105,-85,0 93,-85,0 -114,-84,0 -91,-84,0 -102,-79,0 193,-79,1 -102,-78,0 128,-77,1 96,-75,0 53,-72,1 -184,-59,1 119,-58,1 -184,-55,1 154,-53,0 155,-52,0 157,-49,0 -175,-45,0 124,-42,1 -164,-37,0 -180,33,0 113,43,0 114,43,1 -190,44,0 128,44,0 -189,48,1 155,48,0 -186,52,1 -186,57,0 78,58,0 185,58,0 77,59,0 -176,60,1 99,61,1 105,65,0 78,74,1 -201,76,0 -63,78,0 -65,80,0 -62,80,0 -56,80,0 -56,80,1 -75,83,0 72,86,0 -173,88,0 157,93,1 -153,97,0 178,109,0 179,111,0 178,133,1 -162,175,1 -165,177,1 -167,178,1 50,178,1 51,183,1 -34,-133,0 125,-93,1 194,-78,1 50,-64,0 187,23,1 187,24,0 -32,-185,1 -110,-86,1 -104,-86,1 -164,-38,1'.split(' '));
/** Calcule l'atlas complet : une à deux secondes sur un PC. Un téléphone préférera lire le fichier. */
export function construireAtlas(graine = GRAINE_PRODUCTION, n = COTE_DEFAUT): Atlas {
  const m = n + 1, M = m * m, h = Math.floor(n / 2), s = graine;
  const u8 = () => new Uint8Array(M), { alt, chaud, humide, biome, mont, dm } = champsContinent(graine, n), d: AtlasBrut = { version: VERSION_GEN, graine, n, niveau: new Uint16Array(M), alt, chaud, humide, biome, aval: u8(), debit: u8(), sol: u8() };
  const A = new Atlas(d), W = new Float64Array(NB), en = (a: Float64Array, x: number, z: number) => a[A.k(Math.floor(x / R + 0.5), Math.floor(z / R + 0.5))]!;
  // --- Eau : inondation par priorité depuis la mer, en huit directions. Chaque nœud reçoit un aval strictement plus bas :
  // aucun cycle, toute rivière atteint la mer. Deux diagonales d'une même maille ne se croisent jamais.
  const brut = new Int32Array(M), mer = u8(), dom = u8();
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const k = j * m + i, [x, z] = A.T.noeud(i - h, j - h); if (A.rivage(x, z) < 60) { mer[k] = 1; continue; }
    dom[k] = A.poids(x, z, W); let onde = 0; for (let e = 0; e < NB; e++) onde += W[e]! * FICHES[BIOMES[e]!].onde;
    // fond de vallée : plaine côtière, puis plateaux intérieurs, puis hautes vallées des chaînes
    const loin = en(dm, x, z) * R / 1000, mt = en(mont, x, z); brut[k] = Math.floor((2 + 26 * smooth(2, 40, loin) + 120 * smooth(25, 260, loin) + 620 * mt * mt * smooth(6, 60, loin) + onde * (fbm(x / 11000, z / 11000, 2, s + 503) * 85 * smooth(4, 30, loin) + hash2(i - h, j - h, s + 721) * 9)) * 10);
  }
  const tas = new Tas(), vu = u8(), ordre = new Int32Array(M), diag = u8(), OFF = DIR8.map(([a, b]) => b * m + a); let no = 0;
  for (let k = 0; k < M; k++) if (mer[k]) { vu[k] = 1; tas.pousser(k / M * 0.5, k); }
  while (tas.n) {
    const k = tas.tirer(); ordre[no++] = k; const i = k % m, j = Math.floor(k / m);
    for (let e = 0; e < 8; e++) {
      const a = i + DIR8[e]![0], b = j + DIR8[e]![1]; if (a < 0 || b < 0 || a >= m || b >= m) continue;
      const q = k + OFF[e]!; if (vu[q]) continue;
      if (e & 1) { if (hash2(i * 8 + e - h, j - h, s + 724) < 0.42) continue; const cell = Math.min(j, b) * m + Math.min(i, a), t = e === 1 || e === 5 ? 1 : 2; if (diag[cell] && diag[cell] !== t) continue; diag[cell] = t; }
      vu[q] = 1; const lv = Math.max(brut[q]!, d.niveau[k]! + 2); d.niveau[q] = lv; d.aval[q] = ((e + 4) % 8) + 1;
      // une cuvette profonde se remplit jusqu'à son seuil : lac ; ailleurs, le biome décide
      if (lv - brut[q]! > 40 || hash2(a - h, b - h, s + 720) < FICHES[BIOMES[dom[q]!]!].lac) d.aval[q] = d.aval[q]! | 16;
      tas.pousser(lv + hash2(a - h, b - h, s + 723) * 160 + q / M, q); // part de hasard : affluents en arbre plutôt qu'en peigne
    }
  }
  const surf = new Float64Array(M).fill(1);
  for (let p = no - 1; p >= 0; p--) { const k = ordre[p]!, a = (d.aval[k]! & 15) - 1; if (a >= 0) surf[k + OFF[a]!] = surf[k + OFF[a]!]! + surf[k]!; d.debit[k] = Math.min(255, Math.floor(Math.sqrt(surf[k]!) * 4)); }
  // --- Deltas : là où un grand fleuve atteint une côte basse, le pays devient marais sur une vingtaine à une quarantaine de kilomètres.
  const large = indice('delta'), rocheux = [indice('haute'), indice('volcan')]; const bouches: number[] = []; for (let k = 0; k < M; k++) { const a = (d.aval[k]! & 15) - 1; if (a >= 0 && mer[k + OFF[a]!] && surf[k]! >= 240) bouches.push(k); }
    bouches.sort((a, b) => surf[b]! - surf[a]! || a - b); const pris: number[] = []; for (const k of bouches) { if (pris.length >= 14 || pris.some((q) => { const x = q % m - k % m, z = Math.floor(q / m) - Math.floor(k / m); return x * x + z * z < 1225; })) continue; pris.push(k);
    const i0 = k % m, j0 = Math.floor(k / m), ray = 4 + Math.min(6, Math.sqrt(surf[k]!) / 6); for (let j = Math.max(1, j0 - 12); j <= Math.min(n - 1, j0 + 12); j++) for (let i = Math.max(1, i0 - 12); i <= Math.min(n - 1, i0 + 12); i++) { const q = j * m + i, dx = i - i0, dz = j - j0; if (d.niveau[q]! < 450 && !rocheux.includes(biome[q]!) && Math.sqrt(dx * dx + dz * dz) < ray * (0.65 + 0.7 * fbm(i / 5, j / 5, 2, s + 611))) biome[q] = large; } }
  A.calculerFond();

  // --- Terres habitables : le cœur du canton est émergé.
  const hab = u8(), cen: P2[] = new Array(M), coin: P2[] = new Array(M);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) coin[j * m + i] = A.T.coin(i - h, j - h);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * m + i, q = [coin[k]!, coin[k + 1]!, coin[k + m + 1]!, coin[k + m]!]; cen[k] = bilin(q, 0.5, 0.5); if (A.rivage(cen[k]![0], cen[k]![1]) > 700) hab[k] = 1; }
  // --- Archipels : une île habitable séparée du continent par un ou deux cantons de mer y reçoit des îlots-relais, réunis par des ponts.
  // Quelques îlots sauvages s'y ajoutent près des côtes, sans route.
  const ilot = u8(), iles = new Map<number, number[]>(); {
    const co = new Int32Array(M).fill(-1), tailles = new Map<number, number>(), pile: number[] = []; let gros = -1;
    for (let k = 0; k < M; k++) if (hab[k] && co[k]! < 0) { let t = 0; co[k] = k; pile.push(k); while (pile.length) { const p = pile.pop()!; t++; for (const e of [1, m, -1, -m]) if (hab[p + e] && co[p + e]! < 0) { co[p + e] = k; pile.push(p + e); } } tailles.set(k, t); if (gros < 0 || t > tailles.get(gros)!) gros = k; }
    const lie = new Set<number>([gros]); for (let tour = 0; tour < 4; tour++) for (let j = 4; j < n - 4; j++) for (let i = 4; i < n - 4; i++) { const k = j * m + i; if (!hab[k] || !lie.has(co[k]!)) continue; for (const e of [1, m, -1, -m]) for (let l = 2; l <= 4; l++) { const q = k + e * l; if (hab[q] && !lie.has(co[q]!) && (tailles.get(co[q]!) ?? 0) >= 2) { for (let w = 1; w < l; w++) { ilot[k + e * w] = 1; hab[k + e * w] = 1; co[k + e * w] = co[k]!; } lie.add(co[q]!); iles.set(co[q]!, []); break; } if (hab[q]) break; } }
    for (let k = 0; k < M; k++) if (hab[k] && !ilot[k]) iles.get(co[k]!)?.push(k);
    for (let j = 4; j < n - 4; j++) for (let i = 4; i < n - 4; i++) { const k = j * m + i; if (hab[k] || ilot[k] || hash2(i - h, j - h, s + 840) > 0.16) continue; const v = A.rivage(cen[k]![0], cen[k]![1]); if (v < -900 && v > -2500) ilot[k] = 2; }
  }
  // --- Réseau : on part des voisinages de mailles et l'on retire, autour de chaque coin, l'arête la plus coûteuse du cycle.
  // L'arête la plus chère d'un cycle n'appartient jamais à l'arbre couvrant minimal : la connexité est conservée par construction.
  const cout = [new Float64Array(M), new Float64Array(M)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const e of [0, 1]) {
    const k = j * m + i, q = e ? k + m : k + 1; if (!hab[k] || (e ? j + 1 : i + 1) >= n || !hab[q]) { cout[e]![k] = Infinity; continue; }
    const p1 = coin[e ? k + m : k + 1]!, p2 = coin[k + m + 1]!, mx = (p1[0] + p2[0]) / 2, mz = (p1[1] + p2[1]) / 2, dx = cen[k]![0] - cen[q]![0], dz = cen[k]![1] - cen[q]![1];
    const big = FICHES[A.biome(mx, mz)].big, rv = Math.max(0, 900 - A.rivage(mx, mz));
    const f1 = d.niveau[k]! + d.niveau[k + 1]! + d.niveau[k + m]! + d.niveau[k + m + 1]!, f2 = d.niveau[q]! + d.niveau[q + 1]! + d.niveau[q + m]! + d.niveau[q + m + 1]!;
    cout[e]![k] = Math.sqrt(dx * dx + dz * dz) * 0.5 + (ilot[k] || ilot[q] ? 9000 : 0) + rv * 6 - (rv === 0 && A.rivage(mx, mz) < 4600 ? 4200 : 0) + Math.abs(f1 - f2) * 0.5 + big * 1.6 + hash2(i - h, j - h, s + 800 + e) * 1500 + (k * 2 + e) / M / 1000;
  }
  for (let k = 0; k < M - m; k++) for (const e of [0, 1]) if (cout[e]![k]! < Infinity) cout[e]![k] = cout[e]![k]! - Math.min(1800, d.debit[e ? k + m : k + 1]! * 60); // les routes suivent volontiers l'eau
  let mini = 0; for (const c of cout) for (const v of c) if (v < mini) mini = v; if (mini < 0) for (const c of cout) for (let k = 0; k < M; k++) c[k] = c[k]! - mini + 1;
  const garde = [u8(), u8()], vals = [cout[0]!, cout[1]!], OFFR = [1, m];
  // Notes des sites, une fois pour toutes
  const nt = new Float64Array(M); for (let k = 0; k < M; k++) if (hab[k]) nt[k] = noteSite(A, k % m - h, Math.floor(k / m) - h).note + 9;
  // --- Autoroutes d'abord : une vingtaine de métropoles éloignées, reliées de proche en proche. Un tracé n'en croise jamais un autre,
  // évite bourgs et hautes montagnes ; ses deux bouts redeviennent nationales avant la ville.
  const voie = u8(), arbre = [u8(), u8()]; {
    const FUIT: Partial<Record<Biome, number>> = { haute: 14, dunes: 5, canyon: 5, toundra: 5, saline: 4, volcan: 4, montagne: 2.2 }, peine = new Float64Array(M); for (let k = 0; k < M; k++) if (hab[k]) peine[k] = (FUIT[A.biome(cen[k]![0], cen[k]![1])] ?? 0) + (ilot[k] ? 30 : 0) + Math.max(0, 1400 - A.rivage(cen[k]![0], cen[k]![1])) / 300;
    const cand: number[] = []; for (let k = 0; k < M; k++) if (hab[k] && peine[k]! < 1 && !ilot[k]) cand.push(k); const val = (k: number) => nt[k]! + 3 * A.peuple(cen[k]![0], cen[k]![1]); cand.sort((a, b) => val(b) - val(a) || a - b);
    const met: number[] = [], d2 = (a: number, b: number) => { const x = a % m - b % m, z = Math.floor(a / m) - Math.floor(b / m); return x * x + z * z; }; for (const k of cand) { if (met.length >= 24) break; if (met.every((q) => d2(q, k) > 1300)) met.push(k); }
    const pr: [number, number, number][] = []; met.forEach((a, p) => met.forEach((b, q) => { if (q > p && d2(a, b) < 14400) pr.push([d2(a, b), a, b]); })); pr.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const fam = new Map(met.map((k) => [k, k])), tete = (k: number): number => (fam.get(k) === k ? k : tete(fam.get(k)!)), t = new Tas();
    for (const [, a, b] of pr) { if (tete(a) === tete(b)) continue; const co = new Float64Array(M).fill(Infinity), av = new Int32Array(M).fill(-1); t.vider(); co[a] = 0; t.pousser(0, a); let ok = false;
      while (t.n) { const k = t.tirer(); if (t.cout > co[k]! + 1e-9 + Math.sqrt(d2(k, b))) continue; if (k === b) { ok = true; break; } for (const o of [1, m, -1, -m]) { const q = k + o; if (!hab[q] || (q !== b && (voie[q] || met.includes(q)))) continue; const droit = av[k]! >= 0 && k - av[k]! !== o ? 0.35 : 0, g = co[k]! + 1 + peine[q]! + (nt[q]! > 12.4 ? 1.6 : 0) + hash2(q % m, Math.floor(q / m), s + 861) * 0.6 + droit + ([1, m, -1, -m].some((w) => voie[q + w]) ? 3 : 0); if (g < co[q]! - 1e-9) { co[q] = g; av[q] = k; t.pousser(g + Math.sqrt(d2(q, b)), q); } } }
      if (!ok) continue; const ch: number[] = []; for (let k = b; k >= 0; k = av[k]!) ch.push(k); if (ch.length < 8 || co[b]! > ch.length * 5) continue; fam.set(tete(a), tete(b));
      for (let p = 1; p < ch.length; p++) { const u = Math.min(ch[p]!, ch[p - 1]!), e = Math.abs(ch[p]! - ch[p - 1]!) === 1 ? 0 : 1; garde[e]![u] = p === 1 || p === ch.length - 1 ? 3 : 4; arbre[e]![u] = 1; } for (let p = 1; p < ch.length - 1; p++) voie[ch[p]!] = 1; }
    for (let k = m; k < M - m; k++) for (const e of [0, 1]) if (!garde[e]![k] && (voie[k] || voie[k + OFFR[e]!])) vals[e]![k] = vals[e]![k]! + 7000; // un échangeur se mérite
  }
  { // Du plus proche au plus lointain, une route s'ouvre entre deux lieux si le détour par le réseau existant dépasse ce que le pays tolère.
    // Son tracé emprunte de préférence les routes déjà là : les embranchements naissent de ces reprises, pas d'une grille.
    const dt = new Float64Array(M), dess = new Float64Array(M), but = u8(), lieux: number[] = []; for (let k = 0; k < M; k++) if (hab[k]) { const r = FICHES[A.biome(cen[k]![0], cen[k]![1])].route, p = A.peuple(cen[k]![0], cen[k]![1]); dt[k] = r.detour * (1.5 - 0.6 * p); dess[k] = r.desserte * (0.12 + 0.98 * p); }
    // la mer est une destination : sur les côtes hospitalières, des lieux se suivent au bord de l'eau et la route les enfile
    const COTES: Biome[] = ['mediterranee', 'falaises', 'plages'], cotier = (k: number) => { const [x, z] = cen[k]!; return A.rivage(x, z) < 3600 && COTES.includes(A.biome(x, z)) ? 0.16 + 0.24 * A.peuple(x, z) : 0; };
    for (let k = m + 1; k < M - m - 1; k++) if (hab[k] && !voie[k]) { let max = true; for (const o of [1, -1, m, -m, m + 1, m - 1, -m + 1, -m - 1]) if (nt[k + o]! >= nt[k]!) max = false; if (ilot[k] === 0 && hash2(k % m - h, Math.floor(k / m) - h, s + 859) < Math.max(max ? dess[k]! : dess[k]! > 0.45 ? 0.1 * dess[k]! : 0, cotier(k))) { but[k] = 1; lieux.push(k); } }
    for (const l of iles.values()) { let b = -1; for (const k of l) if (!voie[k] && (b < 0 || nt[k]! > nt[b]!)) b = k; if (b >= 0 && !but[b]) { but[b] = 1; lieux.push(b); } } lieux.sort((a, b) => a - b); // une île reliée a toujours une raison d'y aller
    const pairs: [number, number, number][] = []; for (const k of lieux) { const l: [number, number][] = [], i = k % m, j = Math.floor(k / m); for (let v = 0; v <= 18; v++) for (let u = v ? -18 : 1; u <= 18; u++) { if (i + u < 0 || i + u >= m || j + v >= m) continue; const q = k + v * m + u; if (but[q]) l.push([Math.sqrt(u * u + v * v), q]); } l.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [x, q] of l.slice(0, 5)) pairs.push([x, k, q]); }
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const marque = new Int32Array(M).fill(-1), prof = new Float64Array(M), av = new Int32Array(M), file = new Int32Array(M), clos = new Int32Array(M).fill(-1), t2 = new Tas(), lien = (k: number, e: number): [number, number, number] => (e === 0 ? [k + 1, 0, k] : e === 1 ? [k + m, 1, k] : e === 2 ? [k - 1, 0, k - 1] : [k - m, 1, k - m]);
    const joint = (a: number, b: number, max: number, t: number) => { let i0 = 0, i1 = 1; file[0] = a; marque[a] = t; prof[a] = 0; while (i0 < i1) { const k = file[i0++]!, p = prof[k]! + 1; if (p > max) return false; for (let e = 0; e < 4; e++) { const [q, g, c] = lien(k, e), v = garde[g]![c]!; if (!v || v === 4 || marque[q] === t) continue; if (q === b) return true; marque[q] = t; prof[q] = p; file[i1++] = q; } } return false; };
    let tour = 0; for (const [x, a, b] of pairs) { tour++; const tol = Math.min(dt[a]!, dt[b]!); if (joint(a, b, Math.max(x + 1.5, x * 1.2 * tol), tour)) continue;
      tour++; t2.vider(); marque[a] = tour; prof[a] = 0; av[a] = -1; t2.pousser(0, a); let ok = false; const lim = x * 2.6 + 6; while (t2.n) { const k = t2.tirer(); if (clos[k] === tour) continue; clos[k] = tour; if (k === b) { ok = true; break; } if (prof[k]! > lim) break;
        for (let e = 0; e < 4; e++) { const [q, g, c] = lien(k, e); if (!hab[q] || !(vals[g]![c]! < Infinity)) continue; const v = garde[g]![c]!; if (v === 4) continue; const w = prof[k]! + (v ? 0.42 : 0.55 + vals[g]![c]! / 9000 + (av[k]! >= 0 && k - av[k]! === q - k ? 0.12 : 0)); if (marque[q] !== tour || w < prof[q]! - 1e-9) { marque[q] = tour; prof[q] = w; av[q] = k; const dx = q % m - b % m, dz = Math.floor(q / m) - Math.floor(b / m); t2.pousser(w + Math.sqrt(dx * dx + dz * dz) * 0.42, q); } } }
      if (ok) for (let k = b; av[k]! >= 0; k = av[k]!) { const q = av[k]!, u = Math.min(k, q), e = Math.abs(k - q) === 1 ? 0 : 1; if (!garde[e]![u]) garde[e]![u] = 1; } }
    // connexité par construction : ce qui reste séparé est relié par l'arbre couvrant minimal des liaisons restantes ; l'élagage ôte le superflu
    const pere = new Int32Array(M).map((_, k) => k), rac = (k: number) => { while (pere[k] !== k) { pere[k] = pere[pere[k]!]!; k = pere[k]!; } return k; }, L: number[] = [], G: number[] = []; for (let k = 0; k < M; k++) for (const e of [0, 1]) if (vals[e]![k]! < Infinity && hab[k]) (garde[e]![k] ? G : L).push(k * 2 + e); const tri = (a: number, b: number) => vals[a & 1]![a >> 1]! - vals[b & 1]![b >> 1]! || a - b; G.sort((a, b) => garde[b & 1]![b >> 1]! - garde[a & 1]![a >> 1]! || tri(a, b)); L.sort(tri);
    for (const v of [...G, ...L]) { const k = v >> 1, e = v & 1, a = rac(k), b = rac(k + OFFR[e]!); if (a !== b) { pere[a] = b; arbre[e]![k] = 1; if (!garde[e]![k]) garde[e]![k] = 1; } else arbre[e]![k] = 0; }
    // tout cul-de-sac qui ne mène à aucun site disparaît, de proche en proche : restent des axes, des détours et du vide
    const deg = (k: number) => +(garde[0]![k]! > 0) + +(garde[1]![k]! > 0) + +(garde[0]![k - 1]! > 0) + +(garde[1]![k - m]! > 0), pile: number[] = []; for (let k = m; k < M; k++) if (hab[k]) pile.push(k);
    while (pile.length) { const k = pile.pop()!; if (!hab[k] || but[k] || voie[k] || deg(k) > 1) continue; for (const [q, g] of [[k + 1, garde[0]![k]], [k + m, garde[1]![k]], [k - 1, garde[0]![k - 1]], [k - m, garde[1]![k - m]]] as const) if (g) pile.push(q); garde[0]![k] = garde[1]![k] = garde[0]![k - 1] = garde[1]![k - m] = 0; arbre[0]![k] = arbre[1]![k] = arbre[0]![k - 1] = arbre[1]![k - m] = 0; hab[k] = 0; }
    // classes : trafic mesuré par le nombre de sites que la liaison sépare dans l'arbre ; les boucles restent de petites routes
    const ordreA: number[] = [], par = new Int32Array(M).fill(-2), nb = new Int32Array(M); for (let r0 = 0; r0 < M; r0++) if (hab[r0] && par[r0] === -2) { let i0 = ordreA.length; ordreA.push(r0); par[r0] = -1; const deb = i0; while (i0 < ordreA.length) { const k = ordreA[i0++]!; for (const [q, g] of [[k + 1, arbre[0]![k]!], [k + m, arbre[1]![k]!], [k - 1, arbre[0]![k - 1]!], [k - m, arbre[1]![k - m]!]] as const) if (g && par[q] === -2) { par[q] = k; ordreA.push(q); } }
      for (let p = ordreA.length - 1; p >= deb; p--) { const k = ordreA[p]!; nb[k] = nb[k]! + but[k]!; if (par[k]! >= 0) nb[par[k]!] = nb[par[k]!]! + nb[k]!; } const tot = nb[r0]!; for (let p = deb + 1; p < ordreA.length; p++) { const k = ordreA[p]!, q = par[k]!, f = Math.min(nb[k]!, tot - nb[k]!), c = f >= 65 ? 3 : f >= 4 ? 2 : 1, a = Math.min(k, q), e = Math.abs(k - q) === 1 ? 0 : 1; if (garde[e]![a]! < 3) garde[e]![a] = c; } }
  }
  // --- Composante principale : une île sans route reste sauvage, elle n'est pas annoncée comme habitée.
  const comp = new Int32Array(M).fill(-1), pile: number[] = []; let best = -1, bn = 0;
  for (let k = 0; k < M; k++) if (hab[k] && comp[k]! < 0) {
    let c0 = 0; comp[k] = k; pile.push(k);
    while (pile.length) { const p = pile.pop()!; c0++; for (const [q, ok] of [[p + 1, garde[0]![p]], [p + m, garde[1]![p]], [p - 1, garde[0]![p - 1]], [p - m, garde[1]![p - m]]] as const) if (ok && comp[q]! < 0) { comp[q] = k; pile.push(q); } }
    if (c0 > bn) { bn = c0; best = k; }
  }
  for (let k = 0; k < M; k++) if (comp[k] === best && best >= 0) d.sol[k] = 1 | (garde[0]![k]! << 2) | (garde[1]![k]! << 5);
  for (let k = 0; k < M; k++) if (ilot[k]) d.aval[k] = d.aval[k]! | 32;
  // --- Bourgs : chaque canton note sa raison d'être ; un maximum local sur ses huit voisins devient bourg, un maximum plus modeste hameau.
  const note = new Float64Array(M);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d.sol[j * m + i]! & 3 && !voie[j * m + i]) note[j * m + i] = noteSite(A, i - h, j - h).note;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * m + i; if (!(d.sol[k]! & 3) || voie[k]) continue; let grand = true, moyen = true;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) { const v = note[k + b * m + a] ?? 0; if (v >= note[k]!) { grand = false; if (!a || !b) moyen = false; } }
    const fb = FICHES[A.biome(cen[k]![0], cen[k]![1])].bourg, hz = hash2(i - h, j - h, s + 830); // pays vides et pays peuplés
    d.sol[k] = (d.sol[k]! & 252) | (grand ? (fb.note < -0.4 && hz < 0.35 ? 2 : 3) : (moyen && hz < fb.hameaux) || hz < 0.12 * fb.hameaux ? 2 : 1);
  }
  // --- Routes du rivage, ajoutées en dernier : rien de ce qui précède n'en dépend. Les cantons coupés par la côte s'enfilent en chaîne, et chaque
  // chaîne se raccroche au réseau par ses deux bouts : une corniche est un détour, jamais un cul-de-sac.
  {
    const COTES: Biome[] = ['mediterranee', 'falaises', 'plages'], riv = u8(), g = [u8(), u8()], anc = (k: number) => (d.sol[k]! & 3) > 0 && !voie[k], sec = (k: number, e: number) => { if (graine === GRAINE_PRODUCTION && REFUS.has(`${k % m - h},${Math.floor(k / m) - h},${e}`)) return false; const p1 = coin[e ? k + m : k + 1]!, p2 = coin[k + m + 1]!; return A.rivage((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2) > 160; };
    for (let j = 3; j < n - 3; j++) for (let i = 3; i < n - 3; i++) { const k = j * m + i, [x, z] = cen[k]!, v = A.rivage(x, z); if (!(d.sol[k]! & 3) && !ilot[k] && v > 130 && v <= 700 && COTES.includes(A.biome(x, z))) riv[k] = 1; }
    const deg = (k: number) => g[0]![k]! + g[1]![k]! + g[0]![k - 1]! + g[1]![k - m]!, vois = (k: number) => [[k + 1, 0, k], [k + m, 1, k], [k - 1, 0, k - 1], [k - m, 1, k - m]] as const;
    for (let k = m; k < M - m; k++) if (riv[k]) for (const e of [0, 1]) if (riv[k + OFFR[e]!] && sec(k, e)) g[e]![k] = 1;
    // les bouts, puis les cantons isolés, rejoignent une route existante
    const attache = (k: number) => { let mieux = -1, c = 1e9; vois(k).forEach(([q, e, u], o) => { if (!anc(q) || g[e]![u] || !sec(u, e)) return; const v = A.rivage(cen[q]![0], cen[q]![1]) + 400 * hash2(k, o, s + 871) + 1500 * ((d.sol[q]! & 3) - 1); if (v < c) { c = v; mieux = o; } }); if (mieux >= 0) { const [, e, u] = vois(k)[mieux]!; g[e]![u] = 1; } return mieux >= 0; };
    for (let t = 0; t < 2; t++) for (let k = m; k < M - m; k++) if (riv[k] && deg(k) < 2) attache(k);
    const file: number[] = []; for (let k = m; k < M - m; k++) if (riv[k]) file.push(k);
    while (file.length) { const k = file.pop()!; if (!riv[k] || deg(k) > 1) continue; riv[k] = 0; for (const [q, e, u] of vois(k)) if (g[e]![u]) { g[e]![u] = 0; if (riv[q]) file.push(q); } }
    // une chaîne qui boucle sur elle-même sans toucher au réseau reste sauvage
    const vu = u8(); for (let k0 = 0; k0 < M; k0++) if (riv[k0] && !vu[k0]) { const l = [k0]; let tient = false; vu[k0] = 1; for (let p = 0; p < l.length; p++) for (const [q, e, u] of vois(l[p]!)) if (g[e]![u]) { if (!riv[q]) tient = true; else if (!vu[q]) { vu[q] = 1; l.push(q); } } if (!tient) for (const k of l) { riv[k] = 0; for (const [, e, u] of vois(k)) g[e]![u] = 0; } }
    for (let k = 0; k < M; k++) { if (riv[k]) d.sol[k] = d.sol[k]! | 1; if (g[0]![k]) d.sol[k] = d.sol[k]! | 2 << 2; if (g[1]![k]) d.sol[k] = d.sol[k]! | 2 << 5; }
  }
  return A;
}
export type Site = 'rive' | 'littoral' | 'confluence' | 'gué' | 'carrefour' | 'col' | 'abri';
/** Raison d'être d'un bourg, lue sur l'atlas seul (portée : un canton). */
export function noteSite(A: Atlas, i: number, j: number): { note: number; site: Site } {
  const cen = A.centre(i, j); let lac = 0, deb = 0, conf = 0, lo = 1e9, hi = 0;
  for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) {
    const p = i + a, q = j + b; if (A.mer(p, q)) continue; const c = A.T.noeud(p, q), dx = c[0] - cen[0], dz = c[1] - cen[1], r = Math.sqrt(dx * dx + dz * dz); if (r > 2600) continue;
    const v = A.niveau(p, q); lo = Math.min(lo, v); hi = Math.max(hi, v); if (A.lac(p, q)) lac++; deb = Math.max(deb, A.debit(p, q)); conf = Math.max(conf, A.affluents(p, q).length);
  }
  if (hi < lo) lo = hi = 0;
  const deg = A.fondatrices(i, j).filter(Boolean).length, h = hash2(i, j, A.seed + 820), fic = FICHES[A.biome(cen[0], cen[1])], rude = Math.min(1.4, fic.big / 470), mer = A.rivage(cen[0], cen[1]) < 1900;
  const cand: [Site, number][] = [['rive', lac ? 2.4 + lac * 0.25 : 0], ['littoral', mer ? 2.2 : 0], ['confluence', conf > 1 && deb > 2.5 ? 1.7 + Math.min(1, deb / 16) : 0], ['carrefour', deg > 2 ? 1.1 + deg * 0.2 : 0],
    ['col', hi - lo > 45 && rude > 0.4 ? 1.2 : 0], ['gué', deb > 2 ? 1 + Math.min(1, deb / 20) : 0], ['abri', 0.6]];
  let b = cand[0]!; for (const c of cand) if (c[1] > b[1]) b = c;
  return { site: b[0], note: b[1] + deg * 0.15 - Math.min(1.2, (hi - lo) / 220) + fic.bourg.note + h * 1.1 };
}

// ------------------------------------------------------------------ fichier
/** Écrit l'atlas en octets, prêt à être compressé (gzip) : écarts de proche en proche, plan par plan. */
export function encoderAtlas(A: Atlas): Uint8Array {
  const d = A.d, M = A.m * A.m, out = new Uint8Array(16 + M * 9), v = new DataView(out.buffer);
  v.setUint32(0, 0x52444741); v.setUint32(4, d.version); v.setInt32(8, d.graine); v.setUint32(12, d.n);
  let o = 16; const ecart = (f: (k: number) => number, w: number) => { for (let p = 0; p < w; p++) for (let k = 0; k < M; k++) { const e = f(k) - (k % A.m ? f(k - 1) : 0); out[o++] = (p ? e >> 8 : e) & 255; } };
  ecart((k) => d.niveau[k]!, 2); for (const a of [d.alt, d.chaud, d.humide, d.biome]) ecart((k) => a[k]!, 1);
  for (const a of [d.aval, d.debit, d.sol]) { out.set(a, o); o += M; }
  return out;
}
export function decoderAtlas(b: Uint8Array): Atlas {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.length < 16 || v.getUint32(0) !== 0x52444741) throw new Error('Atlas illisible');
  const version = v.getUint32(4), graine = v.getInt32(8), n = v.getUint32(12), m = n + 1, M = m * m; if (version !== VERSION_GEN) throw new Error(`Atlas de version ${version}, attendu ${VERSION_GEN}`);
  if (b.length !== 16 + M * 9) throw new Error('Atlas tronqué');
  let o = 16; const niveau = new Uint16Array(M);
  for (let k = 0; k < M; k++) niveau[k] = (b[o + k]! | (b[o + M + k]! << 8)) + (k % m ? niveau[k - 1]! : 0); o += 2 * M;
  const u = () => { const a = new Uint8Array(M); for (let k = 0; k < M; k++) a[k] = b[o + k]! + (k % m ? a[k - 1]! : 0); o += M; return a; }, br = () => { const a = b.slice(o, o + M); o += M; return a; };
  return new Atlas({ version, graine, n, niveau, alt: u(), chaud: u(), humide: u(), biome: u(), aval: br(), debit: br(), sol: br() }).calculerFond();
}
