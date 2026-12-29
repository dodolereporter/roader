/**
 * Couches 3 à 5 : pôle du canton, routes principales, rues, replats, lieux et dessertes, puis sol terrassé.
 * Portée : une route principale est confinée au quadrilatère (pôle A, coin, pôle B, coin). Ces secteurs sont disjoints :
 * deux routes principales ne se croisent donc jamais ailleurs qu'à un pôle, et un canton n'a besoin que de ses quatre routes.
 */
import { planAire, solAire, type PlanAire } from './aires.ts';
import { clamp, hash2, lerp, rng, smooth, vnoise } from '../noise.ts';
import { noteSite, type Atlas, type Classe, type Rang, type Site } from './atlas.ts';
import { FICHES, type Biome } from './biomes.ts';
import type { PanneauDe } from './panneaux.ts';
import { chercher, fabriquer, lisser, mesurer, PAS, type Consigne, type Echantillon, type Route, type RangRoute, type Sol, type Sommet } from './chemin.ts';
import { atan2D, Cache, graine, PI, sinCos } from './maths.ts';
import { Numeros } from './voirie.ts';
import { batir, type Decor } from './decor.ts';
import { composer } from './quetes.ts';

/** Emprise qu'une route ajoutée après coup contourne. */ interface Tenu { x: number; z: number; r: number }
const TENUS = new Set(['eglise', 'mairie', 'tour', 'poste', 'garage', 'motel', 'phare', 'cafe', 'pension']), SALLES = new Set(['Café de la Place', 'Épicerie', 'Poste']);
import { nomAire, nomBourg, nomCol, nomLac, nomMotel, nomRue } from './noms.ts';
import { reculer } from './tunnels.ts';
import { Hydro, pt, Terrain, type Adouci, type Lac } from './relief.ts';
import { Signatures, type Signature } from './signature.ts';
import { bilin, dansQuad, type P2 } from './treillis.ts';

export interface Pole { id: string; i: number; j: number; x: number; y: number; z: number; rang: Rang; site: Site; biome: Biome; nom: string; lac: Lac | null }
/** Même forme que Flat de places.ts. */
export interface Plat { id: string; label: string; x: number; z: number; r: number; blend: number; y: number; /** aire de repos : son plan donne revêtements et terrasses, dans le repère de son côté bâti */ aire?: { p: PlanAire; lx: number; lz: number } }
export type GenreLieu = 'garage' | 'aire' | 'motel' | 'belvedere' | 'poste' | 'hangar' | 'phare' | 'epave' | 'quai' | 'embarcadere' | 'col' | 'cabane' | 'port' | 'plage' | 'oasis';
export interface Vue { id: string; label: string; x: number; y: number; z: number; dist: number; degagee: boolean }
/** Lieu nommé, accessible par la route `route`. (dx, dz) : axe du lieu, unitaire ; (lx, lz) : côté bâti. */
export interface Lieu { id: string; genre: GenreLieu; label: string; x: number; y: number; z: number; r: number; dx: number; dz: number; lx: number; lz: number; route: string; sur: boolean; vue?: Vue }
/** Bac entre deux rives du même lac. `a` : quai du bourg, `b` : embarcadère. Axe quelconque, `yaw` au sens de Box. */
export interface Bac { id: string; label: string; deckY: number; len: number; wid: number; speed: number; dwell: number; a: { x: number; z: number; lieu: string }; b: { x: number; z: number; lieu: string }; dx: number; dz: number; yaw: number; largeur: number; sousTension: false }
export interface Bilan { variante: number; echecs: string[]; repli: boolean }

/** Index spatial des échantillons de route d'un canton. */
const CI = 64, FOU = 4;
export class Index {
  private c = new Map<number, number[]>(); readonly routes: Route[] = [];
  private cle(a: number, b: number) { return (a + 1048576) * 2097152 + b + 1048576; }
  private bb: [number, number, number, number] | null;
  constructor(bb: [number, number, number, number] | null = null) { this.bb = bb; }
  ajouter(r: Route) {
    const n = this.routes.push(r) - 1, b = this.bb;
    for (let i = 0; i < r.samples.length; i += FOU) this.mettre(r, n, i, b); if ((r.samples.length - 1) % FOU) this.mettre(r, n, r.samples.length - 1, b);
  }
  private mettre(r: Route, n: number, i: number, b: Index['bb']) { const q = r.samples[i]!; if (b && (q.x < b[0] - 140 || q.z < b[1] - 140 || q.x > b[2] + 140 || q.z > b[3] + 140)) return; const ca = Math.floor(q.x / CI), cb = Math.floor(q.z / CI), v = n * 65536 + i; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const k = this.cle(ca + e, cb + f), a = this.c.get(k); if (a) a.push(v); else this.c.set(k, [v]); } }
  /** Échantillons (un sur quatre) à moins de 64 m environ. */
  autour(x: number, z: number): number[] | undefined { return this.c.get(this.cle(Math.floor(x / CI), Math.floor(z / CI))); }
  /** Distance signée au bord de chaussée le plus proche, toutes routes comparées : négative sur une chaussée. L'axe le plus proche ne suffit pas près d'une route large. */
  bord(x: number, z: number, max: number, garde?: (r: Route, q: Echantillon) => boolean): { route: Route; i: number; marge: number } | null {
    const l = this.autour(x, z); if (!l) return null; let m = max, br: Route | null = null, bi = 0;
    for (const v of l) { const r = this.routes[Math.floor(v / 65536)]!, i = v & 65535, s = r.samples, q = s[i]!, dx = q.x - x, dz = q.z - z, lim = m + r.half + 5; if (lim < 0 || dx * dx + dz * dz > lim * lim || (garde && !garde(r, q))) continue; for (let k = Math.max(0, i - 3); k <= Math.min(s.length - 1, i + 3); k++) { const e = s[k]!, a = e.x - x, b = e.z - z, d = Math.sqrt(a * a + b * b) - r.half; if (d < m) { m = d; br = r; bi = k; } } }
    return br ? { route: br, i: bi, marge: m } : null;
  }
  proche(x: number, z: number, max: number, garde?: (r: Route, q: Echantillon) => boolean): { route: Route; i: number; dist: number } | null {
    const l = this.autour(x, z); if (!l) return null; let bd = (max + 5) * (max + 5), br: Route | null = null, bi = 0;
    for (const v of l) { const r = this.routes[Math.floor(v / 65536)]!, i = v & 65535, q = r.samples[i]!, dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz; if (d < bd && (!garde || garde(r, q))) { bd = d; br = r; bi = i; } }
    if (!br) return null; const s = br.samples; let k = bi; for (let i = Math.max(0, bi - 3); i <= Math.min(s.length - 1, bi + 3); i++) { const dx = s[i]!.x - x, dz = s[i]!.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; k = i; } }
    const d = Math.sqrt(bd); return d <= max ? { route: br, i: k, dist: d } : null;
  }
}

export interface SolTerrasse { y: number; /** 1 = couloir à ciel ouvert, 2 = couloir au-dessus d'un tunnel, 0 = libre. */ zone: 0 | 1 | 2; road: number }
const COULOIR = 6, PORTEE = 58;
const JR: (Route | null)[] = new Array(48).fill(null), JK = new Int32Array(48), JI = new Int32Array(48), JD = new Float64Array(48);

export interface Socle { T: Terrain; pole: Pole; sig: Signature; noeud: Noeud }
export interface Canton {
  i: number; j: number; id: string; T: Terrain; pole: Pole; sig: Signature; noeud: Noeud; carrefour: Carrefour | null; /** routes principales touchant ce canton, puis rues et dessertes */ routes: Route[]; plats: Plat[]; lieux: Lieu[]; bacs: Bac[]; index: Index; bilan: Bilan; /** panneaux d'approche des garages : posés à la demande, ou reçus avec le canton */ panneaux?: PanneauDe[];
}
/** Bornes contractuelles. */
export const LIMITES: Record<RangRoute, { pente: number; rayon: number }> = { principale: { pente: 0.085, rayon: 24 }, bretelle: { pente: 0.095, rayon: 24 }, chemin: { pente: 0.16, rayon: 9 }, rue: { pente: 0.12, rayon: 11 }, desserte: { pente: 0.11, rayon: 15 }, piste: { pente: 0.14, rayon: 10 }, acces: { pente: 0.1, rayon: 17 } };

/** Exigences de tracé par classe ; `half` : demi-largeur roulable, bandes comprises ; `droit` : alignement gardé de part et d'autre d'un carrefour. */
export const NORMES: Record<1 | 2 | 3 | 4, { pente: number; rayon: number; vise: number; half: number; droit: number; vitesse: number }> = { 1: { pente: 0.085, rayon: 24, vise: 29, half: 2.8, droit: 44, vitesse: 60 }, 2: { pente: 0.08, rayon: 26, vise: 40, half: 3.6, droit: 80, vitesse: 80 }, 3: { pente: 0.07, rayon: 55, vise: 90, half: 5.2, droit: 130, vitesse: 100 }, 4: { pente: 0.058, rayon: 150, vise: 230, half: 10.6, droit: 390, vitesse: 120 } };
/** Géométrie d'un pôle : axe traversant (deux branches alignées) et, si une autoroute y croise d'autres routes, échangeur en losange. */
export interface Noeud { classes: [Classe, Classe, Classe, Classe]; /** branches de l'axe : `t` pointe vers la première, -t vers la seconde */ axe: { t: P2; e1: number; e2: number } | null; echangeur: { r: P2; g: [{ x: number; y: number; z: number }, { x: number; y: number; z: number }] } | null }
export type GenreCarrefour = 'fin' | 'raccord' | 'T' | 'Y' | 'croix' | 'giratoire' | 'echangeur';
/** Carrefour au pôle. Un giratoire de campagne garde un îlot plat, franchissable par un long convoi. */
export interface Carrefour { id: string; genre: GenreCarrefour; x: number; y: number; z: number; rayon: number; branches: { route: string; classe: Classe; tx: number; tz: number }[]; bretelles: string[] }
const COINS = [[1, 2], [2, 3], [3, 0], [0, 1]] as const; // côtés est, nord, ouest, sud du quadrilatère, dans le sens direct
/** Distance signée au bord du secteur (pôle, côté e) : positive à l'intérieur. */
export function secteur(q: P2[], p: P2, e: number, x: number, z: number): number { const a = q[COINS[e]![0]]!, b = q[COINS[e]![1]]!, d = (u: P2) => ((u[0] - p[0]) * (z - p[1]) - (u[1] - p[1]) * (x - p[0])) / Math.sqrt((u[0] - p[0]) * (u[0] - p[0]) + (u[1] - p[1]) * (u[1] - p[1])); return Math.min(d(a), -d(b)); }
const DG = 112;

export class Reseau {
  readonly A: Atlas; readonly H: Hydro; readonly S: Signatures; readonly N: Numeros; readonly seed: number;
  private socles = new Cache<Socle>(360); private aretes = new Cache<{ r: Route; repli: number }>(220); private cantons = new Cache<Canton>(48); private fondations = new Cache<Canton>(24); private batis = new Cache<Decor>(12); private tenusC = new Cache<Tenu[]>(64);
  constructor(A: Atlas) { this.A = A; this.seed = A.seed; this.H = new Hydro(A); this.S = new Signatures(A); this.N = new Numeros(A); }

  /** Terrain naturel et pôle : le meilleur site au cœur du canton. */
  socle(i: number, j: number): Socle {
    return this.socles.get(i + ',' + j, () => {
      const A = this.A, T = new Terrain(this.H, i, j), rang = A.rang(i, j), sig = this.S.de(i, j), N = 15, cls = A.fondatrices(i, j), ro = cls.map((c) => c > 0), nro = ro.filter(Boolean).length, simple = rang === 'passage', ys: number[] = [], ea: number[] = [], la: number[] = [], P: P2[] = [];
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const ma = simple ? 0.17 : 0.24, p = bilin(T.quad, ma + a * (1 - 2 * ma) / (N - 1), ma + b * (1 - 2 * ma) / (N - 1)); T.nat(p[0], p[1]); P.push(p); ys.push(pt.y); ea.push(pt.eau); la.push(pt.lac); }
      // un simple passage se place vers les côtés qu'il relie : les angles se coupent, les carrefours deviennent des T et des Y de travers
      let vx = 0, vz = 0; if (nro) { if (ro[0]) vx++; if (ro[2]) vx--; if (ro[1]) vz++; if (ro[3]) vz--; } const cib = (e: number, k: number) => clamp(7 + e * (nro === 2 ? 6 : 3.5) + (hash2(i, j, this.seed + 1310 + k) - 0.5) * (e ? 3 : 11), 0.5, 13.5), ca = cib(vx, 0), cb = cib(vz, 1), /** canton de rivage : ses routes longent la mer, son pôle s'en approche */ rivageC = A.littoral(i, j), poidsC = rivageC ? 0.2 : simple ? 1.3 : 0.25;
      const ordre = [0, 1, 2, 3].filter((e) => cls[e]).sort((a, b) => cls[b]! - cls[a]! || a - b), auto = cls.includes(4); let e1 = ordre[0]!, e2 = -1; if (ordre.length > 1) { const mx = cls[ordre[1]!]!, l = ordre.slice(1).filter((e) => cls[e] === mx); e2 = l.find((e) => e === (e1 + 2) % 4) ?? l[0]!; }
      const droit = (e: number, ech: boolean) => (ech ? 390 : NORMES[cls[e] as 1].droit), milieu = (e: number): P2 => { const a = T.quad[COINS[e]![0]]!, b = T.quad[COINS[e]![1]]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, ech = auto && ordre.length > 2;
      const axeEn = (p: P2): Noeud['axe'] => { if (e2 < 0) return null; const a = milieu(e1), b = milieu(e2), wx = a[0] - b[0], wz = a[1] - b[1], wl = Math.sqrt(wx * wx + wz * wz), l1 = droit(e1, ech), l2 = droit(e2, ech); let bt: P2 | null = null, bs = -1e9; for (let k = 0; k < 40; k++) { const [sn, cs] = sinCos(k * PI / 20), m1 = secteur(T.quad, p, e1, p[0] + cs * l1, p[1] + sn * l1), m2 = secteur(T.quad, p, e2, p[0] - cs * l2, p[1] - sn * l2); if (m1 < Math.min(88, 0.31 * l1) || m2 < Math.min(88, 0.31 * l2)) continue; const v = (cs * wx + sn * wz) / wl + Math.min(m1 / l1, m2 / l2) * 0.5; if (v > bs) { bs = v; bt = [cs, sn]; } } return bt ? { t: bt, e1, e2 } : null; };
      const ville = rang === 'bourg' || rang === 'hameau', moy = ys.reduce((s, v) => s + v, 0) / ys.length, notes: [number, number][] = [];
      for (let b = 1; b < N - 1; b++) for (let a = 1; a < N - 1; a++) {
        const k = b * N + a, y = ys[k]!, d = Math.max(Math.abs(ys[k - 1]! - y), Math.abs(ys[k + 1]! - y), Math.abs(ys[k - N]! - y), Math.abs(ys[k + N]! - y)); if (ea[k]! < (auto ? 60 : 34)) continue;
        const l = la[k]!, rive = l > 90 && l < 290 ? 2.6 : l < 520 ? 1.1 * (1 - (l - 290) / 230) : 0, riv = ea[k]! > 40 && ea[k]! < 190 ? 0.6 : 0;
        notes.push([(auto ? 0 : ville || rivageC ? 1 : 0.35) * rive + (auto ? 0 : riv) - d / 11 - Math.abs(y - moy) / 120 - poidsC * Math.sqrt((a - ca) * (a - ca) + (b - cb) * (b - cb)) / 3 + hash2(i * N + a, j * N + b, this.seed + 1301) * 0.7, k]);
      }
      // le meilleur site dont l'axe traversant tient dans ses deux secteurs ; à défaut, le meilleur site
      notes.sort((a, b) => b[0] - a[0] || a[1] - b[1]); let bk = notes[0]?.[1] ?? (N * N - 1) / 2, axe = axeEn(P[bk]!); if (!axe && e2 >= 0) for (const [v, k] of notes) { if (!auto && v < notes[0]![0] - 2.5) break; const t = axeEn(P[k]!); if (t) { bk = k; axe = t; break; } }
      const [x, z] = P[bk]!; T.nat(x, z); const y0 = pt.y, lacPres = pt.lac < 420 && ville, niveau = lacPres ? pt.niveau : null, gm = auto ? 0.02 : 0.045, pg = (dx: number, dz: number) => clamp((T.nat(x + dx, z + dz) - T.nat(x - dx, z - dz)) / 240, -gm, gm);
      let lac: Lac | null = null; if (lacPres) { let bd = 1e9; for (const l of T.lacs) for (const b of l.bras) for (const c of b) { const dx = c[0] - x, dz = c[1] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; lac = l; } } if (lac && Math.abs(lac.niveau - niveau!) > 0.01) lac = null; }
      const echOk = ech && axe !== null, ad: Adouci = { x, z, y: y0, gx: pg(120, 0), gz: pg(0, 120), r0: rang === 'bourg' ? 270 : rang === 'hameau' ? 150 : echOk ? 400 : auto ? 160 : 30, r1: rang === 'bourg' ? 560 : rang === 'hameau' ? 360 : echOk ? 800 : auto ? 420 : 150, niveau };
      const nom = () => this.nomPole(i, j); T.adouci = ad; T.nat(x, z); const y = Math.round(pt.y * 100) / 100, biome = A.biome(x, z);
      let echangeur: Noeud['echangeur'] = null; if (echOk) { const rr: P2 = [axe!.t[1], -axe!.t[0]], g = (c: number) => { const gx = x + rr[0] * DG * c, gz = z + rr[1] * DG * c; return { x: gx, y: clamp(T.nat(gx, gz), y - 1, y + 3), z: gz }; }; echangeur = { r: rr, g: [g(1), g(-1)] }; }
      return { T, sig, noeud: { classes: [A.classe(i, j, 0), A.classe(i, j, 1), A.classe(i - 1, j, 0), A.classe(i, j - 1, 1)], axe, echangeur }, pole: { id: `pole:${i},${j}`, i, j, x, y, z, rang, site: noteSite(A, i, j).site, biome, get nom() { return nom(); }, lac } };
    });
  }
  /** Route principale du canton (i, j) vers son voisin i+1 (dir 0) ou j+1 (dir 1). Extrémités ordonnées : tracée une seule fois, à l'identique des deux côtés. */
  arete(i: number, j: number, dir: 0 | 1): { r: Route; repli: number } | null {
    if (!this.A.route(i, j, dir)) return null;
    return this.aretes.get(`${i},${j},${dir}`, () => {
      const a = this.socle(i, j), b = this.socle(dir ? i : i + 1, dir ? j + 1 : j), A = a.pole, B = b.pole, q = a.T.quad, c1 = dir ? q[3] : q[1], c2 = q[2];
      const cote = (p: P2, r: P2, x: number, z: number) => ((r[0] - p[0]) * (z - p[1]) - (r[1] - p[1]) * (x - p[0])) / Math.sqrt((r[0] - p[0]) * (r[0] - p[0]) + (r[1] - p[1]) * (r[1] - p[1]));
      const pa: P2 = [A.x, A.z], pb: P2 = [B.x, B.z], sa = cote(c1, c2, A.x, A.z) > 0, da = cote(pa, c1, c2[0], c2[1]) > 0 ? 1 : -1, db = cote(pb, c1, c2[0], c2[1]) > 0 ? 1 : -1;
      const cl = this.A.classe(i, j, dir) as 1 | 2 | 3 | 4, norme = NORMES[cl];
      // départ de chaque bout : dans l'axe du carrefour, ou depuis le giratoire de l'échangeur
      const bout = (S: Socle, e: number, p: P2): { pts: P2[]; y: number; fixe: number; ech: P2 | null; plat: number } => { const n = S.noeud, ax = n.axe, on = ax && (ax.e1 === e || ax.e2 === e); if (on) { const g = ax.e1 === e ? 1 : -1, l = n.echangeur ? 390 : norme.droit; return { pts: [p, [p[0] + ax.t[0] * g * l * 0.5, p[1] + ax.t[1] * g * l * 0.5], [p[0] + ax.t[0] * g * l, p[1] + ax.t[1] * g * l]], y: S.pole.y, fixe: n.echangeur ? l - 14 : l * 0.3, ech: null, plat: n.echangeur ? 366 : cl === 4 ? 60 : 20 }; }
        if (n.echangeur) { const m0 = S.T.quad[COINS[e]![0]]!, m1 = S.T.quad[COINS[e]![1]]!, mx = (m0[0] + m1[0]) / 2, mz = (m0[1] + m1[1]) / 2, r = n.echangeur.r, c = (mx - p[0]) * r[0] + (mz - p[1]) * r[1] > 0 ? 0 : 1, g = n.echangeur.g[c]!, sg = c ? -1 : 1, ux = mx - g.x, uz = mz - g.z, ul = Math.sqrt(ux * ux + uz * uz), vx = r[0] * sg + ux / ul, vz = r[1] * sg + uz / ul, vl = Math.sqrt(vx * vx + vz * vz); return { pts: [[g.x, g.z], [g.x + vx / vl * 36, g.z + vz / vl * 36], [g.x + vx / vl * 72, g.z + vz / vl * 72]], y: g.y, fixe: 40, ech: r, plat: 16 }; }
        return { pts: [p], y: S.pole.y, fixe: 0, ech: null, plat: 20 }; };
      const bA = bout(a, dir, pa), bB = bout(b, dir + 2, pb);
      // une route du rivage arrive dans un canton déjà bâti : elle évite ses lieux et croise ses rues à niveau
      const hotes = this.A.nouvelle(i, j, dir) ? ([[i, j], dir ? [i, j + 1] : [i + 1, j]] as const).filter(([a, b]) => !this.A.littoral(a, b)).map(([a, b]) => this.fondation(a, b)) : [];
      const tenus = hotes.flatMap((h) => this.tenus(h.i, h.j)), heurte = (r: Route) => tenus.some((t) => { const l = t.r + r.half + 2; return r.samples.some((q) => { if (q.tunnel || q.pont) return false; const dx = q.x - t.x, dz = q.z - t.z; return dx * dx + dz * dz < l * l; }); }); let ecart = 1;
      const serre = (x: number, z: number) => { let g = 0; for (const h of hotes) { const n = h.index.proche(x, z, 30); if (n && (x - h.pole.x) * (x - h.pole.x) + (z - h.pole.z) * (z - h.pole.z) > 3600) g += 3 * (1 - n.dist / 34); } return g; };
      const croise = (e: Echantillon[], k: number) => { const p = e[k]!; for (const h of hotes) { const n = h.index.proche(p.x, p.z, norme.half + 5.2, (_, t) => !t.tunnel && !t.pont); if (n && n.dist < n.route.half + norme.half + 0.8) return n.route.samples[n.i]!.y; } return NaN; };
      const permis = (strict: boolean) => (x: number, z: number) => {
        for (const t of tenus) { const l = t.r + (norme.half + 6) * ecart, ex = x - t.x, ez = z - t.z; if (ex * ex + ez * ez < l * l) return false; }
        for (const h of hotes) for (const f of h.plats) if (!f.id.endsWith(':place')) { const ex = x - f.x, ez = z - f.z; if (ex * ex + ez * ez < (f.r + 18) * (f.r + 18)) return false; }
        for (const [E, p] of [[bA, pa], [bB, pb]] as const) if (E.ech) { const dx = x - p[0], dz = z - p[1], v = Math.abs(dx * E.ech[0] + dz * E.ech[1]), u = Math.abs(dx * E.ech[1] - dz * E.ech[0]); if (u < 440 && v < 128) return false; if (u * u + v * v < 211600) return true; }
        const chezA = cote(c1, c2, x, z) > 0 === sa, p = chezA ? pa : pb, s = chezA ? da : db, dx = x - p[0], dz = z - p[1], m = strict ? Math.min(80, 0.3 * Math.sqrt(dx * dx + dz * dz)) : Math.min(70, 0.24 * Math.sqrt(dx * dx + dz * dz));
        if (cote(p, c1, x, z) * s < m || cote(p, c2, x, z) * -s < m) return false; if (strict) for (const c of (chezA ? a : b).T.cones) { const ex = x - c.x, ez = z - c.z; if (ex * ex + ez * ez < c.r * c.r * 0.5) return false; } return true;
      };
      const sol = (x: number, z: number, o: Sol) => { (cote(c1, c2, x, z) > 0 === sa ? a : b).T.nat(x, z); o.y = pt.y; o.eau = pt.eau; o.niveau = pt.niveau; };
      const lim = { pente: Math.min(LIMITES.principale.pente, norme.pente) }, id = `route:${i},${j},${dir}`, label = this.N.label(i, j, dir), index = dir ? 2 + (j & 1) : i & 1, mil: P2 = [(c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2], fb = FICHES[this.A.biome(mil[0], mil[1])], fr = fb.route, sable = fb.sol === 'sable', brut = cl === 1 && fr.desserte < 0.45, sin = fr.sinue * (cl > 2 ? 0 : cl === 2 ? 0.45 : 1), ry = cl > 2 ? Math.max(norme.vise, fr.rayon) : cl === 2 ? Math.max(norme.vise, fr.rayon * 0.8) : Math.max(norme.vise, fr.rayon * 0.6); let dern: Route | null = null, dernR = 0;
      // route de corniche ou de plage : sur ces côtes, tout trajet hors de la bande qui longe la mer coûte plus cher. `pt` vient d'être lu par `sol` au même point
      const COTE: Biome[] = ['mediterranee', 'falaises', 'plages'], bords: P2[] = [pa, mil, pb], coteau = this.A.nouvelle(i, j, dir) && bords.some((p) => this.A.rivage(p[0], p[1]) < 2400 && COTE.includes(this.A.biome(p[0], p[1])));
      const tour = sin > 0.02 ? (x: number, z: number) => { const e = vnoise(x / 330, z / 330, this.seed + 1321) * 0.7 + vnoise(x / 130, z / 130, this.seed + 1323) * 0.3; return e > 0.42 ? (e - 0.42) * 9 * sin : 0; } : null;
      const gene = coteau ? (x: number, z: number) => { const m = pt.mer; return (tour ? tour(x, z) * 0.35 : 0) + (hotes.length ? serre(x, z) : 0) + 2.6 * smooth(80, 420, m) + 0.9 * (1 - smooth(30, 52, m)); } : tour;
      let reste = tenus.length ? 5 : 0; for (let v = 0; v < 4; v++) {
        const suivi = reste > 0; if (suivi && v === 3) v = 2; /* contourner prime : d'autres écarts avant de se rabattre */ ecart = suivi ? [0.55, 2, 0.75, 1.5, 1][--reste]! : 0.55; const da0 = bA.pts[bA.pts.length - 1]!, db0 = bB.pts[bB.pts.length - 1]!, s1: Sommet[] | null = v < 3 ? chercher({ a: da0, b: db0, pente: lim.pente - 0.01 * v - 0.005, rayon: 30, maille: 32, permis: permis(v === 0), sol, ouvrages: !(coteau && v === 0), virage: cl === 4 ? 5 : cl === 3 ? 2.2 : 1, ...(gene ? { gene } : {}), rigueur: fr.rigueur + v * 1.2, marge: 1500 + v * 500 }) : [da0, mil, db0].map((p) => ({ x: p[0], z: p[1], ouvrage: false }));
        if (!s1) continue; const jal = (p: P2): Sommet => ({ x: p[0], z: p[1], ouvrage: false }), s = [...bA.pts.slice(0, -1).map(jal), ...s1, ...bB.pts.slice(0, -1).reverse().map(jal)], ray = v < 1 ? ry : v < 2 ? Math.max(norme.rayon * 1.25, Math.min(ry, 40)) : Math.max(31, norme.rayon * 1.12);
        const f = fabriquer(lisser(s, ray, bA.fixe, bB.fixe), { id, label, index, classe: cl, half: norme.half, surface: brut ? 'gravier' : 'asphalte', rang: 'principale', de: A.id, vers: B.id, pente: lim.pente, sol, ouvert: (k, n) => (bA.plat > 300 && k < 195) || (bB.plat > 300 && n - 1 - k < 195), ...(sable ? { remblai: 14, couvert: 26 } : {}), impose: (e, k) => { const n = e.length; return k * PAS < bA.plat ? bA.y : (n - 1 - k) * PAS < bB.plat ? bB.y : hotes.length ? croise(e, k) : NaN; } });
        if (suivi && heurte(f.route)) { if (!dern) dern = f.route; continue; } const m = mesurer(f.route); if (!dern || (cl > 2 && f.ok && m.boucle === 0 && m.rayon > dernR)) { dern = f.route; dernR = m.rayon; } if (v === 3 && cl > 2 && dernR >= LIMITES.principale.rayon) return { r: dern, repli: 2 }; if (v === 3 || (f.ok && m.rayon >= (v < 2 || cl > 2 ? norme.rayon : LIMITES.principale.rayon) && m.boucle === 0)) return { r: f.route, repli: v };
      }
      return { r: dern!, repli: 3 };
    });
  }
  /** Un nom par bourg ou hameau, unique sur tout le continent : le GPS et la carte n'hésitent jamais. */
  private nomsBourgs: Map<number, string> | null = null;
  private noms(): Map<number, string> {
    if (this.nomsBourgs) return this.nomsBourgs; const m = new Map<number, string>(), pris = new Set<string>(), A = this.A, H = A.h;
    for (let i = -H; i < H; i++) for (let j = -H; j < H; j++) { const g = A.rang(i, j); if (g !== 'bourg' && g !== 'hameau') continue; const c = A.centre(i, j), b = A.biome(c[0], c[1]), s = this.S.de(i, j).site; let n = ''; for (let t = 0; t < 12; t++) { n = nomBourg(i, j, this.seed + t * 7919, b, s); if (!pris.has(n)) break; } pris.add(n); m.set(A.k(i, j), n); }
    return this.nomsBourgs = m;
  }
  /** Nom d'un pôle sans générer son terrain. */
  nomPole(i: number, j: number): string { const c = this.A.centre(i, j), g = this.A.rang(i, j), v = g === 'bourg' || g === 'hameau', sg = this.S.de(i, j); return v ? this.noms().get(this.A.k(i, j))! : sg.site === 'col' ? nomCol(i, j, this.seed) : 'Carrefour de ' + nomBourg(i, j, this.seed, this.A.biome(c[0], c[1]), 'abri'); }
  nomLac(l: Lac): string { const [i, j] = l.id.slice(4).split(',').map(Number) as [number, number]; return nomLac(i, j, this.seed); }
  canton(i: number, j: number): Canton { return this.cantons.get(i + ',' + j, () => { const f = this.fondation(i, j), c = this.greffer(f); return c === f ? f : tetesLibres(c); }); }
  /** Le canton sans les routes du rivage venues s'y raccrocher : tout ce qui s'y trouve y est à sa place définitive. */
  fondation(i: number, j: number): Canton { return this.fondations.get(i + ',' + j, () => tetesLibres(construire(this, i, j))); }
  /** Décor du canton d'avant les routes du rivage, voisins compris : ne dépend d'aucune d'elles. */
  bati(i: number, j: number): Decor { const V = Object.create(this, { canton: { value: (a: number, b: number) => this.fondation(a, b) } }) as Reseau; return this.batis.get(i + ',' + j, () => batir(V, this.fondation(i, j))); }
  /** Ce qu'une route du rivage doit contourner : bâtiments d'un lieu, salles ouvertes, églises, repères, et tout point d'une quête. */
  tenus(i: number, j: number): Tenu[] {
    return this.tenusC.get(i + ',' + j, () => {
      const f = this.fondation(i, j), d = this.bati(i, j), V = Object.create(this, { canton: { value: (a: number, b: number) => this.fondation(a, b) } }) as Reseau, q = composer(V, f), ens = new Map(d.houses.map((h) => [h.id, h.enseigne ?? ''])), o: Tenu[] = [];
      for (const b of d.batiments) if (b.lieu.startsWith('lieu:') || TENUS.has(b.usage) || SALLES.has(ens.get(b.id) ?? '')) o.push({ x: b.x, z: b.z, r: Math.sqrt(b.w * b.w + b.d * b.d) / 2 + 3 });
      for (const l of f.lieux) if (l.genre !== 'col') o.push({ x: l.x, z: l.z, r: Math.min(l.r, 20) }); for (const p of d.places) o.push({ x: p.x, z: p.z, r: 5 });
      for (const p of [...q.trouvailles, ...q.cachettes, ...q.indices, ...q.missions.flatMap((m) => m.besoins.flatMap((b) => b.sources.flatMap((e) => e.points)))]) o.push({ x: p.x, z: p.z, r: 2 }); return o;
    });
  }
  /** Ajoute les routes du rivage à un canton déjà bâti : elles contournent ses lieux, rien n'est déplacé. */
  private greffer(c: Canton): Canton {
    const { i, j } = c; if (this.A.littoral(i, j)) return c; const neuves: Route[] = []; for (const [a, b, d] of [[i, j, 0], [i, j, 1], [i - 1, j, 0], [i, j - 1, 1]] as const) if (this.A.classe(a, b, d) && this.A.nouvelle(a, b, d)) neuves.push(this.arete(a, b, d)!.r); if (!neuves.length) return c;
    const routes = [...c.routes, ...neuves], index = new Index(c.T.bb); for (const r of routes) index.ajouter(r);
    return { ...c, routes, index, carrefour: carrefourDe(c.id, c.pole, c.noeud, routes.filter((r) => r.rang === 'principale'), routes, hash2(i, j, this.seed + 1800 + c.bilan.variante * 97)) };
  }
  /** Canton déjà en mémoire, ou rien : ne construit jamais. */
  vu(i: number, j: number): Canton | undefined { return this.cantons.voir(i + ',' + j); }
  /** Terrain nu et pôle : ceux déjà là, sinon ceux que `f` remonte sans rien chercher. */
  socleRecu(i: number, j: number, f: () => Socle): Socle { return this.socles.get(i + ',' + j, f); }
  /** Autant de cantons gardés qu'il en faut aux joueurs présents, jamais moins que d'ordinaire. */ garder(n: number) { this.cantons.agrandir(Math.max(48, n)); }
  /** Range un canton bâti ailleurs (envoi.ts). */
  recevoir(c: Canton) { this.cantons.mettre(c.i + ',' + c.j, c); }
  liberer(garde: (i: number, j: number) => boolean) { const g = (k: string) => { const [a, b] = k.split(',').map(Number) as [number, number]; return garde(a, b); }; this.socles.filtrer(g); this.aretes.filtrer(g); this.cantons.filtrer(g); this.fondations.filtrer(g); this.batis.filtrer(g); this.tenusC.filtrer(g); }
  get charge() { return { socles: this.socles.taille, routes: this.aretes.taille, cantons: this.cantons.taille }; }
}

/** Recule les entrées de tunnel dont les murs mordraient sur une autre voie du canton. */
function tetesLibres(c: Canton): Canton {
  const routes = c.routes.map((r) => reculer(r, (q, l) => c.index.bord(q.x, q.z, l, (w, t) => w.id !== r.id && !t.tunnel && t.y < q.y + 6.5 && t.y > q.y - 3) !== null)); if (routes.every((r, k) => r === c.routes[k])) return c;
  const index = new Index(c.T.bb); for (const r of routes) index.ajouter(r); return { ...c, routes, index };
}

/** Relief naturel avec replats. */
export function natPlats(T: Terrain, plats: Plat[], x: number, z: number): number {
  let h = T.nat(x, z); for (const f of plats) { const dx = x - f.x, dz = z - f.z, d = dx * dx + dz * dz, m = f.r + f.blend; if (d < m * m) h = lerp(f.y, h, smooth(f.r, m, Math.sqrt(d))); if (f.aire && d < 1521) { const a = f.aire; h += solAire(a.p, dx * a.lz - dz * a.lx, dx * a.lx + dz * a.lz); } } return h;
}
/** Un replat affleure le ruban qui le traverse : ni marche ni talus au bord de la piste, le creux reste caché sous la chaussée. */
const AFFLEURE = 0.04;
/** Part du sol remonté au ras des chaussées en un point : 1 sur un replat et ses abords, 0 en rase campagne et sur les quais. */
export function affleure(plats: Plat[], x: number, z: number): number { let o = 0; for (const f of plats) { const dx = x - f.x, dz = z - f.z, d = dx * dx + dz * dz; if (d < (f.r + 24) * (f.r + 24) && !/:(quai|embarcadere)$/.test(f.id)) o = Math.max(o, 1 - smooth(f.r + 8, f.r + 24, Math.sqrt(d))); } return o; }
/** Sol terrassé d'un canton : même principe que ground() de roads.ts, avec ponts et têtes de tunnel progressives. */
export function solCanton(c: Pick<Canton, 'T' | 'plats' | 'index'>, x: number, z: number): SolTerrasse {
  const nat = natPlats(c.T, c.plats, x, z), l = c.index.autour(x, z); if (!l) return { y: nat, zone: 0, road: 1e9 };
  let n = 0, nd = 1e9, near: Echantillon | null = null, nr: Route | null = null; const LIM = (PORTEE + 5) * (PORTEE + 5);
  for (const v of l) {
    const rn = Math.floor(v / 65536), i = v & 65535, r = c.index.routes[rn]!, q = r.samples[i]!, dx = x - q.x, dz = z - q.z, d = dx * dx + dz * dz; if (d > LIM || q.prof) continue;
    const cle = rn * 4096 + Math.floor(i / 60) * 4 + (q.tunnel ? 2 : q.pont ? 1 : 0); let k = 0; while (k < n && JK[k] !== cle) k++;
    if (k === n) { if (n === 48) continue; JK[n] = cle; JR[n] = r; JD[n] = d; JI[n] = i; n++; } else if (d < JD[k]!) { JD[k] = d; JI[k] = i; }
  }
  if (!n) return { y: nat, zone: 0, road: 1e9 };
  for (let k = 0; k < n; k++) { // affinage au pas de deux mètres, à état constant
    const s = JR[k]!.samples, i0 = JI[k]!, e = s[i0]!; let b = JD[k]!, bi = i0;
    for (let i = Math.max(0, i0 - 3); i <= Math.min(s.length - 1, i0 + 3); i++) { const q = s[i]!; if (q.tunnel !== e.tunnel || !q.pont !== !e.pont || q.prof) continue; const dx = x - q.x, dz = z - q.z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } }
    JI[k] = bi; JD[k] = Math.sqrt(b); if (JD[k]! < nd) { nd = JD[k]!; near = s[bi]!; nr = JR[k]!; }
  }
  const sousT = near!.tunnel; let sw = 0, sy = 0, m = 0, haut = 1e9, libre = 1e9;
  for (let k = 0; k < n; k++) {
    const r = JR[k]!, q = r.samples[JI[k]!]!, d = JD[k]!; if (q.tunnel || d > PORTEE) continue; if (d - r.half < libre) libre = d - r.half;
    if (q.pont) { if (d < r.half + 4) haut = Math.min(haut, q.y - 1.1); continue; }
    // altitude projetée le long de la tangente : pas de marche entre échantillons
    const s = r.samples, i = JI[k]!, al = clamp((x - q.x) * q.tx + (z - q.z) * q.tz, -1, 1), v = s[al > 0 ? Math.min(s.length - 1, i + 1) : Math.max(0, i - 1)]!, y = q.y + (v.y - q.y) * Math.abs(al) / PAS - 0.32;
    let bord = r.half + COULOIR, fondu = clamp(Math.abs(nat - y) * 1.5, 8, PORTEE - bord); if (q.mur) { const v = (x - q.x) * q.tz - (z - q.z) * q.tx > 0 ? q.mur[0] : q.mur[1]; fondu = lerp(fondu, 4, v); if (nat < y) bord -= 3.4 * v; }
    let w = 1 - smooth(bord, bord + fondu, d); if (sousT) w *= r === nr ? smooth(6, 28, nd) : Math.max(smooth(4, 11, nd), 1 - smooth(r.half + 0.8, r.half + 2.6, d)); /* le talus d'une voie voisine n'entame pas la voûte */ if (w <= 0) continue;
    const e = d * d + 0.5, p = w / (e * e); sw += p; sy += p * y; if (w > m) m = w; if (d < r.half + 0.8) haut = Math.min(haut, y + 0.12);
  }
  let y = sw > 0 ? lerp(nat, sy / sw, m) : nat;
  const fleur = sy / sw + 0.32 - AFFLEURE; /* là où la piste domine le replat (rampes d'accès), le bord descend en pente douce */ const bordure = nat >= fleur ? fleur : lerp(fleur, nat, smooth(4, 12, libre)); if (sw > 0 && libre > 0.3 && !sousT) { const a = affleure(c.plats, x, z); if (a > 0) y = lerp(y, Math.max(y, bordure), smooth(0.3, 1.3, libre) * a); }
  if ((!sousT || haut < near!.y - 4 || haut > near!.y + 5) && y > haut) y = haut;
  return { y, zone: nd < Math.max(10, nr!.half + 5) ? (sousT ? 2 : near!.pont ? 0 : 1) : 0, road: nd };
}

// ------------------------------------------------------------------ construction d'un canton
interface Bord { r: Route; i: number; cote: 1 | -1; note: number; dh: number }
function construire(R: Reseau, i: number, j: number): Canton {
  let c: Canton | null = null; const echecs: string[] = [];
  for (let v = 0; v < 4; v++) { c = essai(R, i, j, v); echecs.push(...c.bilan.echecs.map((e) => `v${v}:${e}`)); if (!c.bilan.echecs.length) { c.bilan = { variante: v, echecs, repli: false }; return c; } }
  c!.bilan = { variante: 3, echecs, repli: true }; return c!; // repli sûr : routes principales et lieux valides seulement ; ce qui a échoué est absent, jamais bancal
}
/** Largeur d'emprise d'une contre-allée : décalage latéral et demi-longueur, en mètres. */
const DEC = 27, DEMI = 104, RAMPE = 68;
function essai(R: Reseau, i: number, j: number, variante: number): Canton {
  const { T, pole, sig, noeud } = R.socle(i, j), s = R.seed, id = `${i},${j}`, h = (k: number) => hash2(i, j, s + 1400 + variante * 97 + k), r = rng(graine(i, j, s, 40 + variante)), q = T.quad, plats: Plat[] = [], lieux: Lieu[] = [], bacs: Bac[] = [], routes: Route[] = [], echecs: string[] = [];
  const index = new Index(T.bb), princ: Route[] = [], fond = R.A.fondatrices(i, j), ar = [fond[0] ? R.arete(i, j, 0) : null, fond[1] ? R.arete(i, j, 1) : null, fond[2] ? R.arete(i - 1, j, 0) : null, fond[3] ? R.arete(i, j - 1, 1) : null];
  for (const a of ar) if (a) { routes.push(a.r); princ.push(a.r); index.ajouter(a.r); }
  const bourg = pole.rang === 'bourg', hameau = pole.rang === 'hameau', o: Sol = { y: 0, eau: 0, niveau: 0 };
  const sol = (x: number, z: number, e: Sol) => { e.y = natPlats(T, plats, x, z); e.eau = pt.eau; e.niveau = pt.niveau; };
  if (pole.rang === 'aucun') return { i, j, id, T, pole, sig, noeud, carrefour: carrefourDe(id, pole, noeud, princ, routes, h(400)), routes, plats, lieux, bacs, index, bilan: { variante, echecs, repli: false } };
  plats.push({ id: `plat:${id}:place`, label: 'Place', x: pole.x, z: pole.z, r: bourg ? 21 : 15, blend: bourg ? 26 : 22, y: pole.y - 0.3 });
  const depuis = (e: Route) => (e.de === pole.id ? 1 : -1), ech = (e: Route, d: number) => e.samples[clamp(depuis(e) > 0 ? Math.floor(d / PAS) : e.samples.length - 1 - Math.floor(d / PAS), 0, e.samples.length - 1)]!;
  /** Altitude des chaussées déjà posées, là où la nouvelle les recouvre. */
  const raccord = (half: number, sauf?: string) => (e: Echantillon[], k: number) => { const p = e[k]!, n = index.proche(p.x, p.z, half + 5.2, (w, t) => w.id !== sauf && !t.tunnel); return n && n.dist < n.route.half + half + 0.8 ? n.route.samples[n.i]!.y : NaN; };
  const bon = (f: { route: Route; ok: boolean }) => { const m = mesurer(f.route), l = LIMITES[f.route.rang]; return f.ok && m.pente <= l.pente + 1e-6 && m.rayon >= l.rayon && m.boucle === 0; };
  /** Un tracé qui longe une chaussée de trop près à une autre hauteur : le ruban devrait la rattraper d'une marche. */
  const frotte = (r: Route): boolean => { for (let k = 0; k < r.samples.length; k += 2) { const p = r.samples[k]!; if (p.pont || p.tunnel) continue; const n = index.proche(p.x, p.z, r.half + 12, (w, t) => !t.tunnel && !t.pont); if (n && n.dist - n.route.half - r.half < 3.5) { const e = Math.abs(n.route.samples[n.i]!.y - p.y); if (e > 0.45 && e < 2.6) return true; } } return false; };
  let nr = 0; const poser = (e: Route) => { routes.push(e); index.ajouter(e); };
  // --- Échangeur en losange : un pont relie deux giratoires de part et d'autre ; quatre bretelles à sens unique, dans le sens de la marche
  if (noeud.echangeur && noeud.axe) { const [g0, g1] = noeud.echangeur.g, rr = noeud.echangeur.r, t = noeud.axe.t, au = (u: number, v: number): P2 => [pole.x + t[0] * u + rr[0] * v, pole.z + t[1] * u + rr[1] * v]; plats.length = 0;
    for (const [k, g] of [g0, g1].entries()) plats.push({ id: `plat:${id}:giratoire${k}`, label: 'Giratoire', x: g.x, z: g.z, r: 21, blend: 26, y: g.y - 0.3 });
    const gy = (x: number, z: number) => { for (const g of [g0, g1]) if ((x - g.x) * (x - g.x) + (z - g.z) * (z - g.z) < 196) return g.y; return NaN; }, base = { label: 'Bretelle', surface: 'asphalte' as const, rang: 'bretelle' as const, pente: LIMITES.bretelle.pente, sol, remblai: 9, couvert: 99 };
    const pont = fabriquer([-DG, -DG * 0.66, -DG * 0.33, 0, DG * 0.33, DG * 0.66, DG].map((v) => au(0, v)), { ...base, id: `bretelle:${id}:pont`, label: 'Pont de l’échangeur', index: 9, half: 4, de: `gir:${id}:1`, vers: `gir:${id}:0`, impose: (e, k) => gy(e[k]!.x, e[k]!.z), dessus: (x, z) => { const v = (x - pole.x) * rr[0] + (z - pole.z) * rr[1]; return Math.abs(v) < 14.5 ? pole.y : null; } }); if (!bon(pont)) echecs.push('échangeur'); poser(pont.route);
    for (const [k, sg, cote] of [[0, 1, 1], [1, -1, 1], [2, 1, -1], [3, -1, -1]] as const) { // cote : rive droite (1) ou gauche ; sortie avant le pont, entrée après, selon le sens de la rive
      const e = sg > 0 === cote > 0 ? noeud.axe.e1 : noeud.axe.e2, cl = noeud.classes[sg > 0 ? noeud.axe.e1 : noeud.axe.e2] as 1, e0 = Math.max(2, NORMES[cl].half - 2.6), pts = ([[356, 0], [280, 3], [215, 10], [150, 25], [90, 51], [42, 84], [0, DG - e0]] as const).map(([u, v]) => au(u * sg, (e0 + v) * cote)), entree = sg * cote > 0; if (entree) pts.reverse(); void e;
      const f = fabriquer(lisser(pts.map((p) => ({ x: p[0], z: p[1], ouvrage: false })), 40), { ...base, label: entree ? 'Entrée' : 'Sortie', id: `bretelle:${id}:${entree ? 'entree' : 'sortie'}${cote > 0 ? 'D' : 'G'}`, index: 8 + (k & 3), half: 3.2, de: entree ? `gir:${id}:${cote > 0 ? 0 : 1}` : ar[sg > 0 ? noeud.axe.e1 : noeud.axe.e2]!.r.id, vers: entree ? ar[sg > 0 ? noeud.axe.e1 : noeud.axe.e2]!.r.id : `gir:${id}:${cote > 0 ? 0 : 1}`, impose: (q, w) => { const v = gy(q[w]!.x, q[w]!.z); if (v === v) return v; const n = index.proche(q[w]!.x, q[w]!.z, 16, (x) => x.rang === 'principale' && (x.classe >= 3)); return n && n.dist < n.route.half + 4 ? n.route.samples[n.i]!.y : NaN; } });
      if (!bon(f)) echecs.push('bretelle'); poser(f.route); } }

  // --- Rues : selon le plan, des anneaux entre routes entrantes et des ruelles perpendiculaires
  if (bourg || hameau) {
    const eauLibre = (x: number, z: number, m: number) => { T.nat(x, z); return pt.eau > m; };
    const rue = (p: P2[], half: number) => {
      if (p.some((e) => !eauLibre(e[0], e[1], 13))) return false;
      const f = fabriquer(lisser(p.map((e) => ({ x: e[0], z: e[1], ouvrage: false })), 14), { id: `rue:${id}:${nr}`, label: nomRue(r), index: 4 + (nr & 1), half, surface: 'asphalte', rang: 'rue', de: pole.id, vers: pole.id, pente: LIMITES.rue.pente, sol, impose: raccord(half), sansOuvrage: true });
      if (!bon(f) || f.route.samples.some((e, k) => k % 6 === 0 && !eauLibre(e.x, e.z, 7))) return false; nr++; poser(f.route); return true;
    };
    const cap = princ.map((e) => { const p = ech(e, 90); return atan2D(p.z - pole.z, p.x - pole.x); });
    const anneau = (rho: number) => { for (let k = 0; k < princ.length; k++) {
      const b = (k + 1) % princ.length; if (princ.length === 1) break; let da = cap[b]! - cap[k]!; while (da <= 0.05) da += 2 * PI; const n = Math.max(1, Math.ceil(da / 0.75) - 1), a0 = ech(princ[k]!, rho), a1 = ech(princ[b]!, rho), p: P2[] = [[a0.x, a0.z]];
      if (da < 0.7) continue; for (let e = 1; e <= n; e++) { const [sn, cs] = sinCos(cap[k]! + da * e / (n + 1)), l = rho * (0.92 + r() * 0.16); p.push([pole.x + cs * l, pole.z + sn * l]); } p.push([a1.x, a1.z]); rue(p, 2.8);
    } };
    const ruelle = (e: Route, d: number, cote: number, long: number) => { const p = ech(e, d), nx = p.tz * cote, nz = -p.tx * cote, cx = p.tx * (r() - 0.5) * 0.5, cz = p.tz * (r() - 0.5) * 0.5; const pts: P2[] = [0, 0.35, 0.7, 1].map((t) => [p.x + nx * long * t + cx * long * t * t, p.z + nz * long * t + cz * long * t * t]); if (pts.slice(1).some((w) => index.proche(w[0], w[1], 26))) return; rue(pts, 2.5); };
    const g = bourg ? 1 : 0.62, pl = sig.plan;
    if (pl === 'anneaux' || pl === 'îlots' || pl === 'terrasses') { anneau(118 * g + r() * 24); if (bourg && pl !== 'îlots') anneau(214 + r() * 30); }
    if (pl === 'rue longue' && bourg) anneau(150 + r() * 30);
    if (pl !== 'anneaux') for (const e of princ) for (const d of pl === 'peigne' ? [62, 108, 158, 212] : pl === 'étoile' ? [70, 150] : pl === 'rue longue' ? [90, 180, 270] : [66, 172]) if (d * PAS < e.length * 2 && (bourg || d < 160)) for (const k of [1, -1]) if (r() < 0.8) ruelle(e, d * g + r() * 14, k, (60 + r() * 70) * g);
  }

  // --- Lieux au bord des routes principales, desservis par une contre-allée qu'un long convoi traverse sans manœuvre
  const bords: Bord[] = [], dedans = (x: number, z: number) => dansQuad(q, x, z);
  for (const e of princ) for (let k = 60; k < e.samples.length - 60; k += 10) {
    const m = e.samples[k]!; if (dedans(m.x, m.z) < 190 || (noeud.echangeur && (m.x - pole.x) * (m.x - pole.x) + (m.z - pole.z) * (m.z - pole.z) < 384400)) continue; const a = e.samples[k - 52]!, b = e.samples[k + 52]!, dot = a.tx * b.tx + a.tz * b.tz; if (dot < 0.93 || a.tx * m.tx + a.tz * m.tz < 0.95) continue; const pe = Math.abs(b.y - a.y) / 208; if (pe > 0.055 || Math.abs(m.y - (a.y + b.y) / 2) > 2.2) continue;
    let libre = true; for (let w = k - 54; w <= k + 54; w += 6) if (e.samples[w]!.tunnel || e.samples[w]!.pont) { libre = false; break; } if (!libre) continue;
    for (const cote of [1, -1] as const) { let dh = 0; for (const [u, v] of [[0, 34], [-26, 30], [26, 30], [0, 62]] as const) { T.nat(m.x + m.tx * u + m.tz * v * cote, m.z + m.tz * u - m.tx * v * cote); dh = Math.max(dh, Math.abs(pt.y - m.y)); if (pt.eau < 22) dh = 99; } if (dh < 15) bords.push({ r: e, i: k, cote, dh, note: dh / 8 + pe * 22 + (1 - dot) * 6 + r() * 0.5 }); }
  }
  const pris = (x: number, z: number, d: number) => plats.some((f) => { const dx = f.x - x, dz = f.z - z; return dx * dx + dz * dz < (f.r + d) * (f.r + d); });
  const auBord = (genre: GenreLieu, label: string, dMin: number, dMax: number): Lieu | null => {
    const L = bords.map((b) => ({ b, d: b.r.de === pole.id ? b.i * PAS : b.r.length - b.i * PAS })).filter((e) => e.d >= dMin && e.d <= dMax).sort((a, b) => a.b.note - b.b.note); let essais = 0;
    for (const { b } of L) {
      if (b.r.classe === 4 && genre !== 'aire') continue; const A4 = b.r.classe === 4, gr = A4 ? 11 : b.r.classe === 3 ? 2 : 0, w0 = A4 ? 7.6 : 0; const m = b.r.samples[b.i]!, nx = m.tz * b.cote, nz = -m.tx * b.cote, x = m.x + nx * (36 + gr), z = m.z + nz * (36 + gr); if (pris(x, z, 78) || index.proche(m.x + nx * 40, m.z + nz * 40, 46, (w) => w !== b.r)) continue; if (++essais > 6) break;
      const p: number[][] = []; for (let u = -DEMI; u <= DEMI; u += 8) { const e = b.r.samples[b.i + u / PAS]!, w = w0 + (DEC + gr - w0) * smooth(0, RAMPE, DEMI - Math.abs(u)); p.push([e.x + e.tz * b.cote * w, e.z - e.tx * b.cote * w]); }
      const plat: Plat = { id: `plat:${id}:${genre}`, label, x, z, r: 40, blend: 30, y: m.y - AFFLEURE }; plats.push(plat);
      const f = fabriquer(p, { id: `acces:${id}:${genre}`, label, index: 7, half: 3.2, surface: 'asphalte', rang: 'acces', de: b.r.id, vers: `lieu:${id}:${genre}`, pente: LIMITES.acces.pente, sol, sansOuvrage: true, impose: (e, k) => { const v = raccord(3.2)(e, k); if (v === v) return v; const dx = e[k]!.x - x, dz = e[k]!.z - z; return dx * dx + dz * dz < 26 * 26 ? m.y : NaN; } });
      if (!bon(f) || frotte(f.route)) { plats.pop(); continue; }
      poser(f.route); const l: Lieu = { id: `lieu:${id}:${genre}`, genre, label, x, y: plat.y, z, r: 40, dx: m.tx, dz: m.tz, lx: nx, lz: nz, route: f.route.id, sur: true }; lieux.push(l); return l;
    }
    return null;
  };
  const interdit = noeud.classes.includes(4);
  /** Relie un replat au réseau : la recherche s'arrête à la première chaussée, elle n'en croise donc aucune. */
  const relier = (f: Plat, genre: string, label: string, rang: 'desserte' | 'piste' | 'chemin', sortie: P2 | null): Route | null => {
    const lim = LIMITES[rang], half = rang === 'chemin' ? 1.7 : rang === 'piste' ? 2.2 : 3, dep: P2 = sortie ? [f.x + sortie[0] * (f.r + 8), f.z + sortie[1] * (f.r + 8)] : [f.x, f.z], ouvert = (w: Route, e: Echantillon) => !e.tunnel && !e.pont && w.rang !== 'acces' && w.rang !== 'bretelle' && w.classe < 4;
    const cs: Consigne = { a: dep, b: [pole.x, pole.z], pente: lim.pente - 0.012, rayon: 20, maille: 30, sol, ouvrages: false, marge: 900, rigueur: 1 + variante * 0.5, permis: (x, z) => { if (dedans(x, z) < 82 || (interdit && index.proche(x, z, 46, (w) => w.classe === 4 || w.rang === 'bretelle'))) return false; for (const g of plats) if (g !== f) { const dx = x - g.x, dz = z - g.z; if (dx * dx + dz * dz < (g.r + 9) * (g.r + 9) && !g.id.endsWith(':place')) return false; } return true; }, but: (x, z) => index.proche(x, z, 34, ouvert) !== null };
    const p = chercher(cs); if (!p || p.length < 2) return null; const fin = p[p.length - 1]!, n = index.proche(fin.x, fin.z, 40, ouvert); if (!n) return null;
    // on rejoint la chaussée le plus droit possible, sur un échantillon ouvert et loin d'une tête d'ouvrage
    let k = n.i; const sm = n.route.samples; for (const d of [0, 8, -8, 16, -16]) { const e = sm[n.i + d]; if (e && [-12, -6, 0, 6, 12].every((w) => !sm[n.i + d + w]?.pont && !sm[n.i + d + w]?.tunnel)) { k = n.i + d; break; } }
    p.push({ x: sm[k]!.x, z: sm[k]!.z, ouvrage: false }); if (sortie) p.unshift({ x: f.x, z: f.z, ouvrage: false }); const rac = raccord(half), rp = Math.max(8, f.r * 0.7);
    const g = fabriquer(lisser(p, lim.rayon + 4), { id: `${rang}:${id}:${genre}`, label, index: 8 + (nr++ & 3), half, surface: rang === 'desserte' ? 'asphalte' : 'gravier', rang, de: `lieu:${id}:${genre}`, vers: n.route.id, pente: lim.pente, sol, ...(FICHES[pole.biome].sol === 'sable' ? { remblai: 14, couvert: 26 } : {}), impose: (e, w) => { const dx = e[w]!.x - f.x, dz = e[w]!.z - f.z; if (dx * dx + dz * dz < rp * rp) return f.y + (genre === 'quai' || genre === 'embarcadere' ? 0.3 : AFFLEURE); return w > e.length / 2 || w * PAS > f.r + 30 ? rac(e, w) : NaN; } });
    const bout = g.route.samples[g.route.samples.length - 1]!; if (Math.abs(bout.y - sm[k]!.y) > 0.12) return null; // une marche au raccord : autre site
    return bon(g) && !frotte(g.route) && !g.route.samples.slice(-16).some((q) => q.pont || q.tunnel) && !g.route.samples.slice(0, 8).some((q) => q.tunnel) ? g.route : null;
  };

  // --- Bac : deux rives qui se font face, près du bourg
  if ((bourg || hameau) && pole.lac) {
    let best: { a: P2; b: P2; n: P2; note: number }[] = [];
    for (let u = -10; u <= 10; u++) for (let v = -10; v <= 10; v++) {
      const x = pole.x + u * 42, z = pole.z + v * 42, dp = Math.sqrt(u * u + v * v) * 42; if (dp < 80 || dp > 430) continue; T.nat(x, z); if (pt.lac < 28 || pt.lac > 72 || Math.abs(pt.niveau - pole.lac.niveau) > 0.01 || pt.eau < 26) continue;
      const l0 = pt.lac; T.nat(x + 8, z); const gx = pt.lac - l0; T.nat(x, z + 8); const gz = pt.lac - l0, gl = Math.sqrt(gx * gx + gz * gz); if (gl < 1) continue;
      for (const t of [0, 0.45, -0.45]) { let nx = -gx / gl - t * gz / gl, nz = -gz / gl + t * gx / gl; const nl = Math.sqrt(nx * nx + nz * nz); nx /= nl; nz /= nl;
        let e0 = -1, e1 = -1; for (let d = 6; d < 1000; d += 12) { T.nat(x + nx * d, z + nz * d); if (e0 < 0) { if (pt.lac < 0) e0 = d; else if (d > 120) break; } else if (pt.lac > 4) { e1 = d; break; } }
        if (e1 < 0 || e1 - e0 < 130) continue; const bx = x + nx * (e1 + 36), bz = z + nz * (e1 + 36); T.nat(bx, bz); if (pt.lac < 18 || pt.y > pole.lac.niveau + 16 || dedans(bx, bz) < 150 || index.proche(bx, bz, 40)) continue;
        best.push({ a: [x + nx * e0, z + nz * e0], b: [x + nx * e1, z + nz * e1], n: [nx, nz], note: dp / 200 + Math.abs(e1 - e0 - 380) / 300 + r() * 0.3 }); }
    }
    best = best.sort((a, b) => a.note - b.note).slice(0, 5); let fait = false;
    // place de la coque : assez loin du quai pour flotter de bout en bout, berge et remblai compris
    const flotte = (p: P2, n: P2): number => { for (let d = 31; d <= 58; d += 3) { let ok = true; for (const u of [-13, -7, 0, 7, 13]) for (const v of [-4.5, 0, 4.5]) { T.nat(p[0] + n[0] * (d + u) - n[1] * v, p[1] + n[1] * (d + u) + n[0] * v); if (pt.y > pole.lac!.niveau - 1) ok = false; } if (ok) return d; } return 0; };
    for (const c of best) {
      const da = flotte(c.a, c.n), db = flotte(c.b, [-c.n[0], -c.n[1]]); if (!da || !db) continue; const y = pole.lac.niveau + 2.2, mk = (p: P2, sg: number, genre: 'quai' | 'embarcadere', label: string): Plat => ({ id: `plat:${id}:${genre}`, label, x: p[0] - c.n[0] * 34 * sg, z: p[1] - c.n[1] * 34 * sg, r: 27, blend: 24, y }), n0 = plats.length, ni = nr;
      const A = mk(c.a, 1, 'quai', bourg ? `Quai de ${pole.nom}` : `Cale de ${pole.nom}`), B = mk(c.b, -1, 'embarcadere', `Embarcadère de la rive ${Math.abs(c.n[0]) > Math.abs(c.n[1]) ? (c.n[0] > 0 ? 'est' : 'ouest') : c.n[1] > 0 ? 'nord' : 'sud'}`); if (pris(A.x, A.z, 24)) continue;
      plats.push(A, B); const ra = relier(A, 'quai', 'Descente du quai', 'desserte', [-c.n[0], -c.n[1]]); if (!ra) { plats.length = n0; nr = ni; continue; }
      // le second embarcadère s'accroche au réseau après le premier ; s'il échoue, rien n'est gardé
      const rb = relier(B, 'embarcadere', 'Route du bac', 'desserte', c.n); if (!rb) { plats.length = n0; nr = ni; continue; } poser(ra); poser(rb);
      const lieu = (f: Plat, g: 'quai' | 'embarcadere', sg: number, rt: string): Lieu => ({ id: `lieu:${id}:${g}`, genre: g, label: f.label, x: f.x, y: f.y, z: f.z, r: f.r, dx: c.n[0] * sg, dz: c.n[1] * sg, lx: c.n[1] * sg, lz: -c.n[0] * sg, route: rt, sur: true });
      lieux.push(lieu(A, 'quai', 1, ra.id), lieu(B, 'embarcadere', -1, rb.id)); const ex = c.b[0] - c.a[0], ez = c.b[1] - c.a[1];
      bacs.push({ id: `bac:${id}`, label: `Bac de ${pole.nom}`, deckY: y, len: 26, wid: 9, speed: 7, dwell: 25, a: { x: c.a[0] + c.n[0] * da, z: c.a[1] + c.n[1] * da, lieu: `lieu:${id}:quai` }, b: { x: c.b[0] - c.n[0] * db, z: c.b[1] - c.n[1] * db, lieu: `lieu:${id}:embarcadere` }, dx: c.n[0], dz: c.n[1], yaw: atan2D(-c.n[1], c.n[0]), largeur: Math.sqrt(ex * ex + ez * ez), sousTension: false }); fait = true; break;
    }
    if (best.length && !fait) echecs.push('bac');
  }

  // --- Lieux isolés, au bout d'une desserte ou d'une piste
  interface Coin { x: number; z: number; y: number; eau: number; lac: number; rude: number }
  const coins: Coin[] = []; { const N = 13, ys: Coin[] = []; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const p = bilin(q, 0.13 + (a + r() * 0.6 - 0.3) * 0.74 / (N - 1), 0.13 + (b + r() * 0.6 - 0.3) * 0.74 / (N - 1)); T.nat(p[0], p[1]); ys.push({ x: p[0], z: p[1], y: pt.y, eau: pt.eau, lac: pt.lac, rude: 0 }); }
    for (const c of ys) { if (dedans(c.x, c.z) < 210 || c.eau < 45 || T.cones.some((k) => (k.x - c.x) * (k.x - c.x) + (k.z - c.z) * (k.z - c.z) < k.r * k.r * 1.1)) continue; const dx = c.x - pole.x, dz = c.z - pole.z; if (dx * dx + dz * dz < 620 * 620) continue; let d = 0; for (const [a, b] of [[34, 0], [-34, 0], [0, 34], [0, -34]] as const) d = Math.max(d, Math.abs(T.nat(c.x + a, c.z + b) - c.y)); c.rude = d; if (d < 17) coins.push(c); } }
  const mont = coins.reduce((m, c) => Math.max(m, c.y), 0), bas = coins.reduce((m, c) => Math.min(m, c.y), 1e9);
  const cibles: Omit<Vue, 'dist' | 'degagee'>[] = []; // promesses visibles de loin
  for (const c of T.cones) cibles.push({ id: `cone:${id}`, label: 'Cratère', x: c.x, y: c.haut, z: c.z }); for (const l of T.lacs) if (dedans(l.x, l.z) > -900) cibles.push({ id: l.id, label: R.nomLac(l), x: l.x, y: l.niveau, z: l.z }); if (bourg || hameau) cibles.push({ id: pole.id, label: pole.nom, x: pole.x, y: pole.y + 18, z: pole.z });
  const vueDe = (x: number, y: number, z: number): Vue | undefined => { let b: Vue | undefined, bs = -1e9; for (const c of cibles) { const dx = c.x - x, dz = c.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d < 350) continue; let ok = true; for (let k = 1; k < 20; k++) { const t = k / 20.5; if (dedans(x + dx * t, z + dz * t) < -200) break; if (T.nat(x + dx * t, z + dz * t) > y + 3 + (c.y + 4 - y) * t) { ok = false; break; } } const v = (ok ? 5 : 0) - d / 2500 + (y - c.y) / 120; if (v > bs) { bs = v; b = { ...c, dist: d, degagee: ok }; } } return b; };
  /** Le terrain se dérobe devant : 6 m plus bas à 60 m dans l'axe de la vue, et ne remonte sur aucun côté de l'éventail. */
  const tombe = (c: Coin, v: Vue): boolean => { const ux = (v.x - c.x) / v.dist, uz = (v.z - c.z) / v.dist; for (const [s, k, bas0] of [[0, 1, 6], [0.42, 0.907, 3], [-0.42, 0.907, 3]] as const) { const a = ux * k - uz * s, b = uz * k + ux * s; if (T.nat(c.x + a * 60, c.z + b * 60) > c.y - bas0 || T.nat(c.x + a * 110, c.z + b * 110) > c.y - bas0) return false; } return true; };
  const isole = (genre: GenreLieu, label: string, rang: 'desserte' | 'piste' | 'chemin', note: (c: Coin) => number, rayon = 30): Lieu | null => {
    const L = coins.filter((c) => !pris(c.x, c.z, rayon + 90) && !index.proche(c.x, c.z, 58)).map((c) => ({ c, n: note(c) - c.rude / 9 + r() * 0.8 })).sort((a, b) => b.n - a.n).slice(0, genre === 'belvedere' ? 60 : 5);
    for (const { c } of L) {
      const f: Plat = { id: `plat:${id}:${genre}`, label, x: c.x, z: c.z, r: rayon, blend: 34, y: Math.round((c.y + 0.2) * 100) / 100 }, vue = genre === 'belvedere' ? vueDe(c.x, c.y, c.z) : undefined; if (genre === 'belvedere' && (!vue?.degagee || !tombe(c, vue))) continue;
      plats.push(f); const e = relier(f, genre, label, rang, null); if (!e) { plats.pop(); continue; }
      const a = e.samples[Math.min(e.samples.length - 1, Math.floor(f.r / PAS))]!, l = Math.sqrt((a.x - f.x) * (a.x - f.x) + (a.z - f.z) * (a.z - f.z)) || 1;
      if (vue && ((a.x - f.x) * (vue.x - f.x) + (a.z - f.z) * (vue.z - f.z)) / l / vue.dist > 0.35) { plats.pop(); continue; } // la piste arriverait par le côté de la vue
      poser(e); let dx = (f.x - a.x) / l, dz = (f.z - a.z) / l; if (vue) { dx = (vue.x - f.x) / vue.dist; dz = (vue.z - f.z) / vue.dist; }
      const w: Lieu = { id: `lieu:${id}:${genre}`, genre, label, x: f.x, y: f.y, z: f.z, r: f.r, dx, dz, lx: dz, lz: -dx, route: e.id, sur: rang === 'desserte', ...(vue ? { vue } : {}) }; lieux.push(w); return w;
    }
    return null;
  };
  // --- Vieille route de contournement autour d'un long tunnel, passage supérieur vers un replat dominant la route
  { let v = 0; for (const e of princ) if (e.classe < 4) for (let k = 40; k < e.samples.length - 40; k++) if (e.samples[k]!.tunnel) { let f = k; while (e.samples[f]?.tunnel) f++; const a = e.samples[k - 22], b = e.samples[f + 22], k0 = k, f0 = f; k = f; if (f0 - k0 < 110 || !a || !b || a.tunnel || b.tunnel || a.pont || b.pont || v > 0 || h(300 + v) > 0.7) continue; let dans = true; for (let w = k0 - 22; w <= f0 + 22; w += 10) if (dedans(e.samples[w]!.x, e.samples[w]!.z) < 120) dans = false; if (!dans) continue;
      const cs: Consigne = { a: [a.x, a.z], b: [b.x, b.z], pente: 0.125, rayon: 16, maille: 26, sol, ouvrages: false, marge: 700, rigueur: 1.6, permis: (x, z) => { if (dedans(x, z) < 84) return false; const da = (x - a.x) * (x - a.x) + (z - a.z) * (z - a.z), db = (x - b.x) * (x - b.x) + (z - b.z) * (z - b.z); return (da < 1600 || db < 1600) || !index.proche(x, z, 30, (_, q) => !q.prof); } };
      const p = chercher(cs); if (!p || p.length < 4) continue; const rac = raccord(2.4), g = fabriquer(lisser(p, 14), { id: `piste:${id}:vieille${v}`, label: 'Ancienne route', index: 8 + (nr++ & 3), half: 2.4, surface: 'gravier', rang: 'piste', de: e.id, vers: e.id, pente: 0.14, sol, impose: (q, w) => w * PAS < 60 || (q.length - 1 - w) * PAS < 60 ? rac(q, w) : NaN }); if (bon(g) && !g.route.samples.some((q) => q.tunnel)) { poser(g.route); v++; } } }
  if (h(310) < 0.2) { let fait = false; for (const e of princ) { if (e.classe > 2) continue; for (let k = 110; k < e.samples.length - 110 && !fait; k += 8) for (const c of [1, -1]) { const m = e.samples[k]!; if (fait || dedans(m.x, m.z) < 230) continue; const g0 = e.samples[k + 56]!, au = (q: Echantillon, d: number): P2 => [q.x + q.tz * d * c, q.z - q.tx * d * c]; if (g0.tx * m.tx + g0.tz * m.tz < 0.97) continue; const A1 = au(m, 62), hA = T.nat(A1[0], A1[1]) - m.y; if (hA < 4.5 || hA > 12 || pt.eau < 40) continue; const B1 = au(m, -40), hB = T.nat(B1[0], B1[1]) - m.y; if (hB < -9 || hB > 7 || pt.eau < 40) continue;
      let ok = true; for (let w = k - 14; w <= k + 70; w += 4) { const q = e.samples[w]!; if (q.tunnel || q.pont || index.proche(...au(q, -34), 20, (t) => t !== e)) { ok = false; break; } } if (!ok || pris(A1[0], A1[1], 60) || index.proche(A1[0], A1[1], 40)) continue;
      const f: Plat = { id: `plat:${id}:cabane`, label: 'Maison du pont', x: A1[0], z: A1[1], r: 17, blend: 26, y: Math.round((m.y + clamp(hA, 6.4, 10)) * 100) / 100 }, pts: P2[] = [[g0.x, g0.z], au(e.samples[k + 55]!, -14), au(e.samples[k + 50]!, -28), au(e.samples[k + 40]!, -35), au(e.samples[k + 27]!, -36), au(e.samples[k + 15]!, -36), au(e.samples[k + 5]!, -32), au(m, -20), au(m, 0), au(m, 22), A1];
      plats.push(f); const rac = raccord(3), g = fabriquer(lisser(pts.map((p) => ({ x: p[0], z: p[1], ouvrage: false })), 16), { id: `desserte:${id}:cabane`, label: 'Pont haut', index: 8 + (nr++ & 3), half: 3, surface: 'asphalte', rang: 'desserte', de: e.id, vers: `lieu:${id}:cabane`, pente: LIMITES.desserte.pente, sol, impose: (q, w) => { const dx = q[w]!.x - f.x, dz = q[w]!.z - f.z; return dx * dx + dz * dz < 144 ? f.y + AFFLEURE : w * PAS < 30 ? rac(q, w) : NaN; }, dessus: (x, z) => { const n = index.proche(x, z, 11.5, (t) => t === e), dx = x - g0.x, dz = z - g0.z; return n && dx * dx + dz * dz > 3000 ? n.route.samples[n.i]!.y : null; } });
      if (!bon(g) || !g.route.samples.some((q) => q.pont && Math.abs(q.x - m.x) + Math.abs(q.z - m.z) < 12)) { plats.pop(); continue; } poser(g.route); lieux.push({ id: `lieu:${id}:cabane`, genre: 'cabane', label: 'Maison du pont', x: f.x, y: f.y, z: f.z, r: 17, dx: m.tz * c, dz: -m.tx * c, lx: m.tx, lz: m.tz, route: g.route.id, sur: false }); fait = true; } if (fait) break; } }
  // un poste électrique précède tout bac : la mission de remise sous tension en dépend
  const sente = (k: number): 'piste' | 'chemin' => (h(k) < 0.45 ? 'chemin' : 'piste'), posteReq = bacs.length > 0, dens = bourg ? 1 : 0.12 + 1.35 * R.A.peuple(pole.x, pole.z) * (0.45 + 0.55 * FICHES[pole.biome].route.desserte); // un canton de passage peut ne rien offrir du tout
  if (posteReq || h(1) < 0.2 * dens) { const p = isole('poste', `Poste électrique ${1 + Math.floor(h(2) * 89)}`, 'desserte', (c) => 1.2 - Math.abs(Math.sqrt((c.x - pole.x) * (c.x - pole.x) + (c.z - pole.z) * (c.z - pole.z)) - 1100) / 700) ?? auBord('poste', `Poste électrique ${1 + Math.floor(h(2) * 89)}`, 500, 3500); if (!p && posteReq) echecs.push('poste'); }
  // la mer est une destination : port de bourg, plage au bout d'une piste ; au désert, un point d'eau
  const litt = T.quad.some((p) => R.A.rivage(p[0], p[1]) < 900), bord0 = (genre: GenreLieu, label: string, rang: 'desserte' | 'piste' | 'chemin', min: number, max: number, ray: number) => { const g: Coin[] = []; for (let b = 0; b < 15; b++) for (let a = 0; a < 15; a++) { const p = bilin(q, 0.08 + a * 0.06, 0.08 + b * 0.06); if (dedans(p[0], p[1]) < 170) continue; const w = R.H.rivage(p[0], p[1]); if (w > 260 || w < -120) continue; T.nat(p[0], p[1]); const l0 = pt.lac; T.nat(p[0] + 10, p[1]); const gx = (pt.lac - l0) / 10; T.nat(p[0], p[1] + 10); const gz = (pt.lac - l0) / 10, gg = gx * gx + gz * gz; if (gg < 0.2) continue; const k = ((min + max) / 2 - l0) / gg, x = p[0] + gx * k, z = p[1] + gz * k; if (dedans(x, z) < 170) continue; T.nat(x, z); if (pt.lac < min - 8 || pt.lac > max + 14 || pt.niveau > 0.01 || pt.y > 12) continue; g.push({ x, z, y: pt.y, eau: pt.eau, lac: pt.lac, rude: 0 }); } const s0 = coins.splice(0); coins.push(...g); const l = isole(genre, label, rang, (c) => 2 - Math.sqrt((c.x - pole.x) * (c.x - pole.x) + (c.z - pole.z) * (c.z - pole.z)) / 900, ray); coins.length = 0; coins.push(...s0); if (l) { T.nat(l.x + 12, l.z); const e = pt.lac; T.nat(l.x - 12, l.z); const gx = e - pt.lac; T.nat(l.x, l.z + 12); const f = pt.lac; T.nat(l.x, l.z - 12); const gz = f - pt.lac, n = Math.sqrt(gx * gx + gz * gz) || 1; l.dx = -gx / n; l.dz = -gz / n; l.lx = l.dz; l.lz = -l.dx; } return l; };
  if (litt) { const plage = pole.biome === 'plages' || pole.biome === 'mediterranee' || pole.biome === 'delta'; if ((bourg || hameau) && !bacs.length) bord0('port', `Port de ${pole.nom}`, 'desserte', 34, 54, 26); if (plage || h(12) < 0.4) bord0('plage', `Plage ${['des Coques', 'du Couchant', 'des Baigneurs', 'aux Mouettes', 'du Naufrage', 'Longue'][Math.floor(h(13) * 6)]!}`, 'piste', 38, 60, 20); }
  if (pole.biome === 'dunes' && h(14) < 0.4) isole('oasis', 'Puits des caravanes', 'piste', (c) => (mont - c.y) / 20, 30);
  if (bourg) { if (!auBord('garage', `Garage de ${pole.nom}`, 170, 900) && !auBord('garage', `Garage de ${pole.nom}`, 170, 2600) && !isole('garage', `Garage de ${pole.nom}`, 'desserte', (c) => -Math.sqrt((c.x - pole.x) * (c.x - pole.x) + (c.z - pole.z) * (c.z - pole.z)) / 600, 38)) echecs.push('garage'); }
  if (bourg || h(3) < (hameau ? 0.6 : 0.26) * dens) { const n = nomAire(r); if (!auBord('aire', n, 450, 3200) && !isole('aire', n, 'desserte', (c) => (mont - c.y) / 200, 38) && bourg) echecs.push('aire'); }
  if (h(4) < (bourg ? 0.62 : hameau ? 0.4 : 0.2 * dens)) { const n = nomMotel(r), k = n.endsWith('Kilomètre') ? n + ' ' + (2 + Math.floor(r() * 96)) : n; auBord('motel', k, 380, 3200); }
  if (T.quad.some((p) => R.H.rivage(p[0], p[1]) < 500) && h(5) < 0.6) isole('phare', `Phare de ${pole.nom.replace(/^Carrefour de /, '')}`, 'piste', (c) => (R.H.rivage(c.x, c.z) < 420 ? 3 : -3) + c.y / 40, 24);
  if (h(6) < (pole.biome === 'plaine' || pole.biome === 'saline' || pole.biome === 'delta' ? 0.15 : 0.6) * dens) isole('belvedere', `Belvédère de ${pole.nom.replace(/^Carrefour de /, '')}`, sente(320), (c) => (c.y - bas) / Math.max(30, mont - bas) * 3, 22);
  if (h(7) < 0.32 * dens) isole('hangar', pole.biome === 'plaine' ? 'Hangar des moissons' : 'Hangar isolé', 'desserte', (c) => (c.lac < 260 ? 0.8 : 0));
  if (h(8) < 0.36 * dens) isole('epave', 'Clairière de l’épave', sente(321), () => 0, 20); if (lieux.length < 2 && h(9) < 0.3 + 0.4 * dens && !lieux.some((l) => l.genre === 'cabane')) isole('cabane', pole.biome === 'toundra' || pole.biome === 'haute' ? 'Refuge' : 'Cabane de cantonnier', sente(322), (c) => (c.lac < 200 ? 1.5 : 0) + (c.y - bas) / 200, 20);
  // --- Col : point haut intérieur d'une route principale
  for (const e of princ) { let k = -1; for (let w = 100; w < e.samples.length - 100; w += 5) { const y = e.samples[w]!.y; if ((k < 0 || y > e.samples[k]!.y) && !e.samples[w]!.tunnel) k = w; } if (k < 0) continue; const m = e.samples[k]!; if (dedans(m.x, m.z) < 60 || m.y < e.samples[0]!.y + 32 || m.y < e.samples[e.samples.length - 1]!.y + 32 || m.pont) continue;
    if (!lieux.some((l) => l.genre === 'col')) lieux.push({ id: `lieu:${id}:col`, genre: 'col', label: nomCol(i, j, s + 5), x: m.x, y: m.y, z: m.z, r: 12, dx: m.tx, dz: m.tz, lx: m.tz, lz: -m.tx, route: e.id, sur: false }); }
  // le relief de l'aire s'ajoute en dernier : nul sur la contre-allée et les places, il ne déplace aucun raccord
  for (const l of lieux) if (l.genre === 'aire') { const f = plats.find((e) => e.id === `plat:${id}:aire`); if (f) f.aire = { p: planAire(R.A, i, j), lx: l.lx, lz: l.lz }; }
  void o; return { i, j, id, T, pole, sig, noeud, carrefour: carrefourDe(id, pole, noeud, princ, routes, h(400)), routes, plats, lieux, bacs, index, bilan: { variante, echecs, repli: false } };
}
function carrefourDe(id: string, p: Pole, n: Noeud, princ: Route[], routes: Route[], u: number): Carrefour | null {
  if (!princ.length) return null; const br = princ.map((r) => { const a = r.de === p.id, q = r.samples[a ? 10 : r.samples.length - 11]!; return { route: r.id, classe: r.classe as Classe, tx: a ? q.tx : -q.tx, tz: a ? q.tz : -q.tz }; }), d = br.length, max = Math.max(...br.map((b) => b.classe)); let genre: GenreCarrefour = d === 1 ? 'fin' : d === 2 ? 'raccord' : d === 4 ? 'croix' : 'T';
  if (n.echangeur) genre = 'echangeur'; else if (d > 2 && max >= 2 && (p.rang === 'bourg' || max === 3 || u < 0.3)) genre = 'giratoire'; else if (d === 3) { let m = 1; for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) m = Math.min(m, br[a]!.tx * br[b]!.tx + br[a]!.tz * br[b]!.tz); const s = br.reduce((e, b) => Math.max(e, br.filter((c) => c !== b).reduce((f, c) => Math.max(f, c.tx * b.tx + c.tz * b.tz), -1)), -1); genre = m < -0.9 && s < 0.45 ? 'T' : 'Y'; }
  return { id: `carrefour:${id}`, genre, x: p.x, y: p.y, z: p.z, rayon: genre === 'giratoire' ? 21 : genre === 'echangeur' ? DG : 12, branches: br, bretelles: routes.filter((r) => r.rang === 'bretelle').map((r) => r.id) };
}
