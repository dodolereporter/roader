/**
 * Couche 9 : gisements à récolter. Posés après tout le reste, sur ce qui existe déjà : aucun tirage d'une autre couche n'est touché.
 * Une grappe par tronçon de route, une près des lieux de travail abandonnés, et de quoi commencer autour de chaque garage.
 * Chaque place prévue a son numéro, qu'elle soit tenue ou non : une place refusée ne décale jamais les suivantes.
 */
import type { GenreGisement } from '@roader/content';
import { hash2, rng } from '../noise.ts';
import { boise } from './flore.ts';
import type { Canton } from './canton.ts';
import type { Echantillon, Route } from './chemin.ts';
import { graine, sinCos } from './maths.ts';
import type { MondeGen } from './monde.ts';
import { pt } from './relief.ts';
import { dansQuad } from './treillis.ts';
import { NB } from './biomes.ts';

/** En coordonnées du monde ; `n` : numéro de la place dans son canton. */
export interface GisementDe { n: number; genre: GenreGisement; x: number; y: number; z: number; yaw: number }
/** Mètres de route entre deux grappes : une toutes les 3 à 5 minutes à 70 km/h, lieux et bourgs compris. */
export const TRONCON = 4600;
/** Place au sol, en mètres autour du centre. */
export const LARGEUR: Record<GenreGisement, number> = { ballots: 1.1, rebuts: 1.4, bois_mort: 2.8, cables: 1.2, carcasse: 2.2, transfo: 1.4 };
const MAX = 3; type Tirage = [GenreGisement, number][];
/** Ce qu'on s'attend à trouver là ; le premier d'une grappe suit la première liste, les autres s'y mêlent de rebuts. */
const ATTENDU: Record<string, Tirage> = {
  poste: [['cables', 0.62], ['transfo', 0.82], ['rebuts', 1]], hangar: [['carcasse', 0.4], ['cables', 0.65], ['transfo', 0.78], ['rebuts', 1]], epave: [['carcasse', 0.5], ['rebuts', 1]], cabane: [['bois_mort', 0.7], ['ballots', 1]],
  ferme: [['ballots', 0.6], ['carcasse', 0.8], ['rebuts', 1]], grange: [['ballots', 0.65], ['carcasse', 0.8], ['bois_mort', 1]], hameau: [['ballots', 0.55], ['rebuts', 1]], silos: [['carcasse', 0.45], ['cables', 0.7], ['rebuts', 1]], station: [['cables', 0.4], ['rebuts', 0.75], ['carcasse', 1]], citerne: [['rebuts', 0.6], ['cables', 1]], ruine: [['rebuts', 0.6], ['bois_mort', 1]],
  bois: [['bois_mort', 0.8], ['rebuts', 1]], friche: [['rebuts', 0.5], ['cables', 0.72], ['carcasse', 0.86], ['ballots', 1]],
};
const tirer = (l: Tirage, h: number) => (l.find((e) => h < e[1]) ?? l[l.length - 1]!)[0];
const DEPART: GenreGisement[] = ['ballots', 'rebuts', 'rebuts', 'bois_mort', 'cables'];

export function gisementsDe(m: MondeGen, c: Canton): GisementDe[] {
  if (c.pole.rang === 'aucun') return []; const s = m.graine, d = m.decor(c.i, c.j), out: GisementDe[] = [], W = new Float64Array(NB);
  // tout ce qui se touche, en rectangles : cloisons, murs, bâtiments, jardins
  const R: { x: number; z: number; s: number; c: number; a: number; b: number; r: number }[] = [], rect = (x: number, z: number, yaw: number, a: number, b: number) => { const [sn, cs] = sinCos(yaw); R.push({ x, z, s: sn, c: cs, a, b, r: a + b }); };
  for (const b of d.boxes) if (!b.ghost) rect(b.x, b.z, b.yaw, b.hx, b.hz); for (const b of d.batiments) rect(b.x, b.z, b.yaw, b.w / 2, b.d / 2); for (const b of d.jardins) rect(b.x, b.z, b.yaw, b.w / 2, b.d / 2);
  const autour = (x: number, z: number, r: number) => R.filter((b) => (x - b.x) * (x - b.x) + (z - b.z) * (z - b.z) < (r + b.r) * (r + b.r));
  const heurte = (l: typeof R, x: number, z: number, r: number) => l.some((b) => { const u = x - b.x, v = z - b.z, p = u * b.c - v * b.s, q = u * b.s + v * b.c; return (p < 0 ? -p : p) < b.a + r && (q < 0 ? -q : q) < b.b + r; });
  const sec = (x: number, z: number, e: number) => { c.T.nat(x, z); return pt.eau > e; }, ici = (x: number, z: number) => dansQuad(c.T.quad, x, z) >= 0;
  /** De la chaussée à la place, à pied : pas de mur, pas d'eau, pas de talus raide. */
  const libre = (x: number, z: number, r: number): number | null => {
    if (!ici(x, z) || !ici(x + r, z + r) || !ici(x - r, z - r) || c.index.bord(x, z, 7 + r)) return null; const n = c.index.proche(x, z, 64); if (!n) return null; const q = n.route.samples[n.i]!; if (q.tunnel || q.pont || n.dist - n.route.half > 60) return null;
    for (const f of c.plats) { const e = f.r + r + 1.5; if ((x - f.x) * (x - f.x) + (z - f.z) * (z - f.z) < e * e) return null; } for (const f of d.jalons) { const e = f.r + r + 1.5; if ((x - f.x) * (x - f.x) + (z - f.z) * (z - f.z) < e * e) return null; }
    for (const g of out) if ((x - g.x) * (x - g.x) + (z - g.z) * (z - g.z) < (LARGEUR[g.genre] + r + 1) * (LARGEUR[g.genre] + r + 1)) return null;
    const dx = q.x - x, dz = q.z - z, l = Math.sqrt(dx * dx + dz * dz), pres = autour((x + q.x) / 2, (z + q.z) / 2, l / 2 + r + 1); if (heurte(pres, x, z, r + 0.6) || !sec(x, z, 4)) return null;
    const y = m.ground(x, z).y; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) { const e = m.ground(x + a, z + b).y - y; if ((e < 0 ? -e : e) > 0.26 * r) return null; }
    let y0 = y; const pas = Math.floor((l - n.route.half) / 2); for (let k = 1; k <= pas; k++) { const t = (k * 2) / l, u = x + dx * t, v = z + dz * t, yk = m.ground(u, v).y, e = yk - y0; if ((e < 0 ? -e : e) > 1.5 || heurte(pres, u, v, 0.45) || !sec(u, v, 0.4)) return null; y0 = yk; }
    const a0 = Math.floor((x - r - 3) / 128), a1 = Math.floor((x + r + 3) / 128), b0 = Math.floor((z - r - 3) / 128), b1 = Math.floor((z + r + 3) / 128);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const t of m.treesIn(a, b)) { const e = r + (t.kind === 2 ? 0.4 : 0.9); if ((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < e * e) return null; }
    return y; };
  const poser = (n: number, genre: GenreGisement, x: number, z: number, h: number): boolean => { const y = libre(x, z, LARGEUR[genre]); if (y === null) return false; out.push({ n, genre, x, y, z, yaw: h * 6.28318 }); return true; };
  /** Grappe serrée autour d'un point : `ou(t)` propose un cœur, chaque voisin tombe à moins de 12 m. */
  const grappe = (n0: number, liste: Tirage, k: number, ou: (t: number, r: () => number) => [number, number]) => {
    const r = rng(graine(c.i, c.j, s, 6100 + k)), nb = 1 + Math.floor(r() * r() * MAX * 1.15), G = Array.from({ length: Math.min(MAX, nb) }, (_, e) => (e && r() < 0.45 ? 'rebuts' as const : tirer(liste, r()))); if (G.filter((e) => e === 'transfo').length > 1) G[G.lastIndexOf('transfo')] = 'cables'; let X = 0, Z = 0, tenu = false;
    G.forEach((genre, e) => { for (let t = 0; t < (tenu ? 10 : 26); t++) { const h = r(); let x: number, z: number; if (tenu) { const [a, b] = sinCos(r() * 6.28318), l = 4.5 + r() * 7; x = X + a * l; z = Z + b * l; } else [x, z] = ou(t, r); if (poser(n0 + e, genre, x, z, h)) { if (!tenu) { X = x; Z = z; tenu = true; } return; } } }); };
  const bordDe = (e: Route, k: number, r: () => number): [number, number] => { const q = e.samples[Math.max(0, Math.min(e.samples.length - 1, k))]!, o = (e.half + 9 + r() * r() * 24) * (r() < 0.5 ? 1 : -1); return [q.x + q.tz * o, q.z - q.tx * o]; };
  const enRond = (x: number, z: number, a: number, b: number, r: () => number): [number, number] => { const [u, v] = sinCos(r() * 6.28318), l = a + r() * (b - a); return [x + u * l, z + v * l]; };

  // --- 0 à 9 : de quoi commencer autour de chaque garage, à moins de 600 m
  const g = c.lieux.find((l) => l.genre === 'garage'); if (g) { const r = rng(graine(c.i, c.j, s, 6001)); DEPART.forEach((genre, n) => { for (let t = 0; t < 160; t++) { const h = r(), [x, z] = enRond(g.x, g.z, g.r + 5, t < 110 ? 120 + t * 1.6 : 300 + (t - 110) * 5, r); if (poser(n, genre, x, z, h)) return; } }); }
  // --- 10 à 99 : lieux de travail délaissés
  c.lieux.forEach((l, k) => { const A = l.genre === 'poste' || l.genre === 'hangar' || l.genre === 'epave' || l.genre === 'cabane' ? ATTENDU[l.genre]! : null; if (A && k < 22 && hash2(c.i * 37 + k, c.j, s + 6002) < 0.32) grappe(10 + k * 4, A, 100 + k, (t, r) => enRond(l.x, l.z, l.r + 4, l.r + 10 + t * 1.5, r)); });
  // --- 100 et plus : le long des grandes routes ; les tronçons se comptent depuis le bout de la route, chaque canton pose ceux qui sont chez lui
  const pr = c.routes.filter((e) => e.rang === 'principale'); pr.forEach((e, k) => {
    const S = e.samples, L = S[S.length - 1]!.s, a = S[0]!, sel = Math.floor(a.x) * 7 + Math.floor(a.z), [u, v, w0] = e.id.slice(6).split(',').map(Number) as [number, number, number], pres = m.atlas.rang(u, v) === 'bourg' || m.atlas.rang(u + 1 - w0, v + w0) === 'bourg', N = pres ? Math.max(1, Math.floor(L / 4000 + 0.7)) : L < 6500 && hash2(u * 3 + w0, v, s + 6005) < 0.85 && ((u + v) & 1) === 0 ? 0 : Math.max(1, Math.floor(L / TRONCON + 0.5)), pas = L / (N || 1); // plus serré au départ des bourgs, où l'on commence ; ailleurs un peu moins d'une route courte sur deux n'a rien, jamais deux de suite en ligne droite
    for (let w = 0; w < N && w < 24; w++) { const but = pas * (w + 0.28 + 0.44 * hash2(sel, w, s + 6003)); let q = 0; while (q < S.length - 1 && S[q]!.s < but) q++; const p: Echantillon = S[q]!; if (!ici(p.x, p.z) || out.some((f) => f.n >= 10 && (f.x - p.x) * (f.x - p.x) + (f.z - p.z) * (f.z - p.z) < 640000)) continue; // déjà une trouvaille à moins de 800 m
      // une ferme ou une ruine toute proche attire la grappe : on cherche là où il s'est passé quelque chose
      const J = d.jalons.filter((f) => f.route === e.id && ATTENDU[f.genre] && f.s > but - 1100 && f.s < but + 1100).sort((u, v) => (u.s - but) * (u.s - but) - (v.s - but) * (v.s - but))[0], n0 = 100 + k * 100 + w * 4;
      if (J && hash2(sel, w, s + 6004) < 0.62) { grappe(n0, ATTENDU[J.genre]!, 200 + k * 30 + w, (t, r) => enRond(J.x, J.z, J.r + 3, J.r + 9 + t * 1.5, r)); if (out.some((f) => f.n >= n0 && f.n < n0 + 4)) continue; }
      // pente ou eau : on s'écarte jusqu'à un kilomètre le long de la route
      m.atlas.poids(p.x, p.z, W); grappe(n0, boise(p.x, p.z, s, W) > 0.4 ? ATTENDU.bois! : ATTENDU.friche!, 2000 + k * 30 + w, (t, r) => bordDe(e, q + Math.floor((r() - 0.5) * (8 + t * 6 + (t > 12 ? (t - 12) * 70 : 0))), r)); } });
  return out;
}
