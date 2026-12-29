/**
 * Ouvrages d'art. Aucun n'est posé : chacun est lu sur une route déjà tracée (tablier, tunnel, versant raide, gué, lacets), puis typé
 * selon portée, hauteur, eau, biome et rang de la route. Portée : le canton et les voisins où tombent des piles.
 */
import { hash2 } from '../noise.ts';
import type { Box, Mat } from '../statics.ts';
import type { Biome } from './biomes.ts';
import { solCanton, type Canton, type Reseau } from './canton.ts';
import { PAS, type Echantillon, type Route } from './chemin.ts';
import { atan2D } from './maths.ts';
import { pt } from './relief.ts';
import { DESSINES, solidesBeton, solidesCharpente, pansDe, solidesGrand, solidesMur, solidesPierre, type Pan } from './voutes.ts';

export type GenreOuvrage = 'ponceau' | 'pierre' | 'bois' | 'beton' | 'treillis' | 'viaduc' | 'suspendu' | 'haubans' | 'chaussee' | 'levant' | 'superieur' | 'tunnel' | 'tunnelcol' | 'roche' | 'galerie' | 'corniche' | 'soutenement' | 'lacets' | 'gue' | 'bac';
export const OUVRAGE_LABEL: Record<GenreOuvrage, string> = { ponceau: 'Ponceau', pierre: 'Pont de pierre à arches', bois: 'Pont de bois', beton: 'Pont de béton', treillis: 'Pont à treillis', viaduc: 'Grand viaduc', suspendu: 'Pont suspendu', haubans: 'Pont à haubans', chaussee: 'Chaussée maritime', levant: 'Pont levant', superieur: 'Passage supérieur', tunnel: 'Tunnel court', tunnelcol: 'Tunnel de col', roche: 'Tunnel brut', galerie: 'Galerie pare-avalanche', corniche: 'Corniche', soutenement: 'Mur de soutènement', lacets: 'Lacets étagés', gue: 'Gué', bac: 'Bac' };
export interface Repere3 { x: number; y: number; z: number; tx: number; tz: number }
export interface Pile { x: number; z: number; /** pied, enfoncé sous le sol */ y0: number; /** tête, sous le tablier ; sommet pour un pylône */ y1: number; yaw: number; /** en travers, puis le long de la route */ w: number; d: number; role: 'pile' | 'pylone' | 'tour' }
export interface Ouvrage {
  id: string; genre: GenreOuvrage; nom: string | null; /** rare et remarquable : nommé sur la carte */ repere: boolean; biome: Biome; route: string; /** échantillons de la route, bornes comprises */ de: number; a: number;
  /** tracé de la chaussée tous les 8 m environ, extrémités comprises */ axe: Repere3[]; longueur: number; /** largeur du tablier ou du gabarit */ largeur: number; /** hauteur libre au-dessus de la chaussée ; null à ciel ouvert */ gabarit: number | null; /** plus grande hauteur au-dessus du sol, ou couverture d'un tunnel */ hauteur: number;
  /** hauteur libre sous le tablier au-dessus de l'eau, null hors d'eau */ tirant: number | null; materiau: Mat; epaisseur: number; piles: Pile[]; /** appuis de rive */ culees: (Repere3 & { sol: number })[]; /** entrées de tunnel, tangente vers l'intérieur */ tetes: Repere3[];
  eclairage: { x: number; y: number; z: number }[]; /** ouvertures sur la vallée, côté +1 droite, -1 gauche */ fenetres: (Repere3 & { cote: 1 | -1 })[]; /** côté du vide ou du mur */ cote: 1 | -1 | 0; /** murs : pied et tête tous les 8 m */ /** pans continus d'un mur dessiné : dessus, pied, risberme (voutes.ts) */ pans?: Pan[]; murs: { x: number; z: number; y0: number; y1: number; yaw: number; long: number }[];
  /** ponceau dessiné : abscisses de l'eau le long de l'ouvrage, où s'ouvrent les arches */ eaux?: [number, number];
  /** côté droit (1) ou gauche (-1), abscisses où une autre chaussée rejoint le tablier : ni trottoir ni parapet */ jours?: [1 | -1, number, number][];
}
const TIR = 4, EP: Partial<Record<GenreOuvrage, [number, number, Mat]>> = { ponceau: [0, 0.6, 'pierre'], pierre: [12, 1.1, 'pierre'], bois: [8, 0.6, 'bois'], beton: [24, 0.85, 'beton'], treillis: [36, 0.9, 'metal'], viaduc: [44, 1.6, 'beton'], suspendu: [40, 0.8, 'metal'], haubans: [44, 1.1, 'beton'], chaussee: [24, 0.95, 'beton'], levant: [20, 0.8, 'metal'], superieur: [18, 0.85, 'beton'] };
const court = (n: string) => n.replace(/^Carrefour de /, '');

export function ouvragesDe(R: Reseau, c: Canton): Ouvrage[] {
  const out: Ouvrage[] = [], A = R.A, s0 = R.seed;
  const terrain = (x: number, z: number) => { const [i, j] = A.T.canton(x, z); return i === c.i && j === c.j ? c.T : R.socle(i, j).T; }, sol = (x: number, z: number) => { const [i, j] = A.T.canton(x, z), v = i === c.i && j === c.j ? c : R.canton(i, j); return solCanton(v, x, z).y; };
  const nat = (x: number, z: number) => terrain(x, z).nat(x, z), ici = (q: Echantillon) => { const [i, j] = A.T.canton(q.x, q.z); return i === c.i && j === c.j; }, P = (q: Echantillon): Repere3 => ({ x: q.x, y: q.y, z: q.z, tx: q.tx, tz: q.tz });
  const neuf = (rt: Route, genre: GenreOuvrage, de: number, a: number, o: Partial<Ouvrage>): Ouvrage => { const s = rt.samples, axe: Repere3[] = []; for (let k = de; k < a; k += TIR) axe.push(P(s[k]!)); axe.push(P(s[a]!)); const m = s[(de + a) >> 1]!, e: Ouvrage = { id: `ouvrage:${rt.id}:${genre}:${de}`, genre, nom: null, repere: false, biome: A.biome(m.x, m.z), route: rt.id, de, a, axe, longueur: (a - de) * PAS, largeur: rt.half * 2 + 2.6, gabarit: null, hauteur: 0, tirant: null, materiau: 'beton', epaisseur: 0, piles: [], culees: [], tetes: [], eclairage: [], fenetres: [], cote: 0, murs: [], ...o }; out.push(e); return e; };
  /** Une pile ne doit tomber ni sur une chaussée plus basse, ni sur son gabarit. */
  const gene = (x: number, z: number, ray: number, haut: number) => { const [i, j] = A.T.canton(x, z), v = i === c.i && j === c.j ? c : R.canton(i, j); return v.index.proche(x, z, ray + 13, (r, q) => q.y < haut - 2.5 && !q.prof && (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (r.half + ray + 1) * (r.half + ray + 1)) !== null; };

  /** Un mur ou un poteau de versant s'interrompt devant un embranchement. */
  const libre = (x: number, z: number, rt: Route, m: number) => { const p = c.index.proche(x, z, 14, (r, q) => (r !== rt || Math.abs(q.x - x) + Math.abs(q.z - z) < 0) && !q.prof); return !p || p.dist > p.route.half + m; };
  for (const rt of c.routes) {
    const s = rt.samples, n = s.length, h = (k: number, e: number) => hash2(Math.floor(s[k]!.x), Math.floor(s[k]!.z), s0 + 1700 + e);
    for (let i = 0; i < n; i++) if (s[i]!.pont) {
      let f = i; while (f + 1 < n && s[f + 1]!.pont) f++; const de = Math.max(0, i - 1), a = Math.min(n - 1, f + 1); i = f; const m = s[(de + a) >> 1]!; if (!ici(m)) continue;
      const L = (a - de) * PAS; let haut = 0, eau = 0, mer = 0, tirant = 1e9, croise = false, w0 = -1, w1 = -1; for (let k = de; k <= a; k++) { const q = s[k]!, y = nat(q.x, q.z), sec = pt.eau >= 0; haut = Math.max(haut, q.y - y); if (!sec) { eau += PAS; w1 = (k - de) * PAS; if (w0 < 0) w0 = w1; tirant = Math.min(tirant, q.y - pt.niveau); if (pt.niveau < 0.01) mer += PAS; } if ((rt.rang === 'desserte' || rt.rang === 'bretelle') && k % 3 === 0 && c.index.proche(q.x, q.z, 5, (r, t) => r !== rt && q.y - t.y > 5 && !t.tunnel)) croise = true; }
      const b = A.biome(m.x, m.z), sec = b === 'dunes' || b === 'canyon' || b === 'steppe' || b === 'saline' || b === 'toundra' || b === 'delta', vieux = !sec && b !== 'plaine' && b !== 'plages', u = h(de, 1);
      const littoral = R.H.rivage(m.x, m.z) < 2600; let g: GenreOuvrage;
      if (croise) g = 'superieur'; else if (rt.rang === 'bretelle') g = 'beton'; else if (rt.classe === 4) g = mer > 90 && L >= 520 ? 'chaussee' : mer > 120 && L >= 170 ? 'haubans' : haut > 20 && L >= 150 ? 'viaduc' : 'beton'; else if (eau <= 10 && haut < 6 && L <= 56) g = 'ponceau'; else if (rt.rang === 'piste' || rt.rang === 'chemin') g = L < 70 || haut < 9 ? 'bois' : 'treillis';
      else if (mer > 90 && L >= 520) g = 'chaussee'; else if (mer > 120 && L >= 170) g = 'haubans'; else if (haut > 42 && L >= 150 && L <= 460 && u < 0.6) g = b === 'canyon' || b === 'haute' || u < 0.3 ? 'suspendu' : 'haubans'; else if (haut > 20 && L >= 150) g = 'viaduc'; else if (mer > 200) g = 'chaussee';
      else if (littoral && eau >= 24 && L < 130 && haut < 14 && u < 0.6) g = 'levant'; else if (sec) g = L > 34 ? 'treillis' : b === 'delta' || b === 'toundra' ? 'bois' : 'beton'; else if (vieux && rt.classe < 3 && L <= 120 && haut < 24) g = 'pierre'; else g = L > 90 && u < 0.4 ? 'treillis' : 'beton';
      const [pas, ep, mat] = EP[g]!, grand = g === 'suspendu' || g === 'haubans', repere = grand || (g === 'viaduc' && (L > 520 || haut > 52)) || (g === 'chaussee' && L > 600), o = neuf(rt, g, de, a, { hauteur: haut, tirant: eau ? tirant - ep - 0.35 : null, epaisseur: ep, materiau: g === 'treillis' && b === 'canyon' ? 'rouge' : mat, gabarit: g === 'treillis' && L > 60 ? 5.8 : grand ? 7 : g === 'levant' ? 6.2 : null, repere });
      if (g === 'ponceau' && w0 >= 0 && DESSINES.has(g)) o.eaux = [w0, w1];
      if ((g === 'beton' || g === 'superieur' || g === 'viaduc' || g === 'chaussee') && DESSINES.has(g)) for (const sg of [1, -1] as const) { let d = -1; for (let k = de; k <= a + 1; k++) { const q = s[Math.min(k, a)]!, w = (rt.half + 0.65) * sg, r = k <= a ? c.index.proche(q.x + q.tz * w, q.z - q.tx * w, 10, (r, t) => r !== rt && !t.prof && Math.abs(t.y - q.y) < 1.6) : null; if (r && r.dist < r.route.half + 2.6) { if (d < 0) d = k; } else if (d >= 0) { (o.jours ??= []).push([sg, (d - de - 1) * PAS, (k - de) * PAS]); d = -1; } } }
      if (repere) o.nom = `${{ viaduc: 'Viaduc', suspendu: 'Pont suspendu', haubans: 'Grand pont', chaussee: 'Chaussée' }[g as 'viaduc']} de ${court(c.pole.nom)}`;
      for (const [k, sg] of [[de, 1], [a, -1]] as const) { const q = s[k]!; o.culees.push({ ...P(q), tx: q.tx * sg, tz: q.tz * sg, sol: nat(q.x, q.z) }); }
      // appuis : pas régulier, décalés de quelques mètres s'ils gênent une route ; hauteurs lues sur le vrai sol
      const appui = (d: number, role: Pile['role'], w: number, e: number, plus: number) => { for (const t of [0, 4, -4, 8, -8, 12, -12]) { const k = Math.floor(de + (d + t) / PAS + 0.5); if (k <= de + 1 || k >= a - 1) continue; const q = s[k]!, y1 = q.y - ep - 0.35 + plus, lat = role === 'pile' ? [0] : [rt.half + 1.9, -rt.half - 1.9]; if (lat.some((l) => gene(q.x + q.tz * l, q.z - q.tx * l, Math.max(w, e) / 2, q.y))) continue;
        for (const l of lat) { const x = q.x + q.tz * l, z = q.z - q.tx * l, y0 = Math.min(nat(x, z), sol(x, z)) - 1.5; if (role === 'pile' && y1 - y0 < 3.2) return; o.piles.push({ x, z, y0, y1, yaw: atan2D(q.tx, q.tz), w, d: e, role }); } return; } };
      if (pas) { const t = L / Math.max(1, Math.floor(L / pas + 0.5)); for (let d = t; d < L - pas * 0.4; d += t) { if (grand && d > L * 0.24 && d < L * 0.76) continue; if (g === 'levant' && Math.abs(d - L / 2) < 13) continue; appui(d, 'pile', rt.half * (g === 'pierre' ? 2 : 1.15), g === 'pierre' ? 2.4 : g === 'bois' ? 0.5 : g === 'viaduc' ? 2.2 : 1.3, 0); } }
      if (grand) for (const t of [0.22, 0.78]) appui(L * t, 'pylone', 1.5, 2, Math.max(14, L * 0.16)); if (g === 'levant') for (const t of [-13, 13]) appui(L / 2 + t, 'tour', 1.2, 1.6, 9);
      if (g !== 'ponceau' && g !== 'bois' && (repere || rt.rang !== 'piste' && L > 120)) for (let k = de + 6, v = 0; k < a - 4; k += 16, v++) { const q = s[k]!, w = (rt.half + 0.9) * (v & 1 ? 1 : -1); o.eclairage.push({ x: q.x + q.tz * w, y: q.y, z: q.z - q.tx * w }); }
    }
    for (let i = 0; i < n; i++) if (s[i]!.tunnel) {
      let f = i; while (f + 1 < n && s[f + 1]!.tunnel) f++; const de = i, a = f; i = f; const m = s[(de + a) >> 1]!; if (!ici(m)) continue; const L = (a - de) * PAS; let couv = 0; for (let k = de; k <= a; k += 3) couv = Math.max(couv, nat(s[k]!.x, s[k]!.z) - s[k]!.y);
      const g: GenreOuvrage = rt.rang === 'piste' || rt.rang === 'chemin' ? 'roche' : L >= 420 && couv > 45 ? 'tunnelcol' : 'tunnel', o = neuf(rt, g, de, a, { hauteur: couv, largeur: rt.half * 2 + 2.4, gabarit: rt.rang === 'piste' ? 5.2 : 5.6, materiau: g === 'tunnelcol' ? 'beton' : 'pierre', repere: g === 'tunnelcol' });
      const e = s[de]!, x = s[a]!; o.tetes.push(P(e), { ...P(x), tx: -x.tx, tz: -x.tz }); if (o.repere) { const col = c.lieux.find((l) => l.genre === 'col'); o.nom = `Tunnel ${col ? 'du ' + col.label.replace(/^(Le |le )/, '').replace(/^Col/, 'col') : 'de ' + court(c.pole.nom)}`; }
      if (g !== 'roche') for (let k = de + 4; k < a; k += 9) o.eclairage.push({ x: s[k]!.x, y: s[k]!.y + 5.2, z: s[k]!.z });
      // fenêtre : à quinze mètres de l'axe, le versant est déjà plus bas que la chaussée
      for (let k = de + 12; k < a - 12; k += 7) for (const cote of [1, -1] as const) { const q = s[k]!, w = (rt.half + 15) * cote; if (nat(q.x + q.tz * w, q.z - q.tx * w) < q.y - 0.5) o.fenetres.push({ ...P(q), cote }); }
    }
    for (let i = 0; i < n; i++) if (s[i]!.gue) { let f = i; while (s[f + 1]?.gue) f++; if (ici(s[(i + f) >> 1]!)) neuf(rt, 'gue', i, f, { largeur: rt.half * 2, materiau: 'pave', nom: null, hauteur: 0 }); i = f; }
    // versants : mur aval = corniche, mur amont seul = soutènement ; sous un couloir raide et froid, une galerie couvre la corniche
    for (const cote of [1, -1] as const) { const c0 = cote > 0 ? 0 : 1; for (let i = 0; i < n; i++) if ((s[i]!.mur?.[c0] ?? 0) > 0.5) {
      const lat = (q: Echantillon, d: number): [number, number] => [q.x + q.tz * d * cote, q.z - q.tx * d * cote], bas = (k: number) => nat(...lat(s[k]!, rt.half + 10)) < s[k]!.y, aval = bas(i); let f = i; while ((s[f + 1]?.mur?.[c0] ?? 0) > 0.5 && bas(f + 1) === aval) f++; const de = i, a = f; i = f; if (a - de < 10) continue; const m = s[(de + a) >> 1]!; if (!ici(m)) continue;
      const murs: Ouvrage['murs'] = []; let haut = 0; for (let k = de + 2; k <= a - 2; k += TIR) { const q = s[k]!, [x, z] = lat(q, rt.half + (aval ? 2.3 : 6.2)), y = nat(...lat(q, rt.half + (aval ? 6.5 : 10.5))), y0 = aval ? Math.max(y - 0.6, q.y - 14) : q.y - 0.8, y1 = aval ? q.y + 0.05 : Math.min(y + 0.4, q.y + 11); if (y1 - y0 < 1 || !libre(x, z, rt, 5)) continue; haut = Math.max(haut, y1 - y0); murs.push({ x, z, y0, y1, yaw: atan2D(q.tx, q.tz), long: TIR * PAS + 0.5 }); }
      if (!murs.length) continue; const q = m, am = nat(...lat(q, -(rt.half + 60))) - q.y, b = A.biome(m.x, m.z), froid = b === 'haute' || b === 'toundra' || b === 'montagne'; const mur = neuf(rt, aval ? 'corniche' : 'soutenement', de, a, { cote, murs, hauteur: haut, materiau: 'pierre' }); if (DESSINES.has(mur.genre)) mur.pans = pansDe(mur, sol);
      if (aval && froid && am > 26 && a - de >= 20 && rt.rang === 'principale' && s.slice(de, Math.min(a, de + 90) + 1).every((e, k) => k % 4 > 0 || libre(e.x, e.z, rt, 13))) { const g1 = Math.min(a, de + 90), o = neuf(rt, 'galerie', de, g1, { cote, gabarit: 5.4, hauteur: am, epaisseur: 0.6, largeur: rt.half * 2 + 3 }); for (let k = de + 2; k < g1; k += 3) { const e = s[k]!, [x, z] = lat(e, rt.half + 1.4); o.piles.push({ x, z, y0: e.y - 1.5, y1: e.y + 5.4, yaw: atan2D(e.tx, e.tz), w: 0.5, d: 0.7, role: 'pile' }); } o.nom = null; }
    } }
    // lacets : au moins trois demi-tours en moins d'un kilomètre
    if (rt.rang !== 'rue' && rt.rang !== 'acces') { const v: number[] = []; for (let k = 45; k < n - 45; k++) { const p = s[k - 45]!, q = s[k + 45]!; if (p.tx * q.tx + p.tz * q.tz < -0.35 && (!v.length || k - v[v.length - 1]! > 45)) v.push(k); } for (let p = 0; p + 2 < v.length; p++) { let q = p + 2; if (v[q]! - v[p]! > 500) continue; while (q + 1 < v.length && v[q + 1]! - v[q]! < 260) q++; const de = Math.max(0, v[p]! - 40), a = Math.min(n - 1, v[q]! + 40); if (ici(s[(de + a) >> 1]!)) neuf(rt, 'lacets', de, a, { hauteur: Math.abs(s[a]!.y - s[de]!.y), nom: q - p > 3 ? `Lacets de ${court(c.pole.nom)}` : null, repere: q - p > 3 && rt.rang === 'principale' }); p = q; } }
  }
  for (const b of c.bacs) out.push({ id: `ouvrage:${b.id}`, genre: 'bac', nom: b.label, repere: true, biome: c.pole.biome, route: c.lieux.find((l) => l.id === b.a.lieu)!.route, de: 0, a: 0, axe: [{ x: b.a.x, y: b.deckY, z: b.a.z, tx: b.dx, tz: b.dz }, { x: b.b.x, y: b.deckY, z: b.b.z, tx: b.dx, tz: b.dz }], longueur: b.largeur, largeur: b.wid, gabarit: null, hauteur: 0, tirant: null, materiau: 'metal', epaisseur: 0, piles: [], culees: [], tetes: [], eclairage: [], fenetres: [], cote: 0, murs: [] });
  return out;
}

/** Géométrie simple d'un ouvrage, utilisable pour le rendu provisoire et les collisions. Le ruban de chaussée reste celui de la route. */
export function boitesOuvrage(o: Ouvrage): (Box & { nu?: true })[] {
  if (DESSINES.has(o.genre)) return o.genre === 'soutenement' || o.genre === 'corniche' ? solidesMur(o) : o.genre === 'suspendu' || o.genre === 'haubans' || o.genre === 'levant' ? solidesGrand(o) : o.genre === 'pierre' || o.genre === 'ponceau' ? solidesPierre(o) : o.genre === 'treillis' || o.genre === 'bois' ? solidesCharpente(o) : solidesBeton(o); // dessinés par le client
  const B: Box[] = [], seg = (f: (x: number, y: number, z: number, yaw: number, l: number, tx: number, tz: number, k: number) => void) => { for (let k = 1; k < o.axe.length; k++) { const a = o.axe[k - 1]!, b = o.axe[k]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz); if (l > 0.2) f((a.x + b.x) / 2, Math.min(a.y, b.y), (a.z + b.z) / 2, atan2D(dx, dz), l, dx / l, dz / l, k); } };
  const bx = (x: number, y0: number, z: number, w: number, h: number, d: number, yaw: number, mat: Mat, ghost = false) => { if (h > 0.02) B.push({ x, y: y0 + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, yaw, mat, ghost }); };
  for (const m of o.murs) bx(m.x, m.y0, m.z, 0.5, m.y1 - m.y0, m.long, m.yaw, o.materiau); for (const p of o.piles) bx(p.x, p.y0, p.z, p.w, p.y1 - p.y0, p.d, p.yaw, o.genre === 'galerie' ? 'beton' : o.materiau === 'rouge' ? 'metal' : o.materiau);
  if (o.epaisseur && o.genre !== 'galerie') seg((x, y, z, yaw, l, tx, tz, k) => { bx(x, y - o.epaisseur - 0.35, z, o.largeur, o.epaisseur, l + 0.3, yaw, o.materiau); const w = o.largeur / 2 - 0.15;
    for (const c of [1, -1]) { const X = x + tz * w * c, Z = z - tx * w * c; if (o.genre === 'pierre' || o.genre === 'ponceau') bx(X, y - 0.35, Z, 0.35, 1.15, l + 0.3, yaw, 'pierre'); else if (o.genre === 'treillis' && o.gabarit) { bx(X, y + 5.8, Z, 0.35, 0.4, l + 0.3, yaw, o.materiau); bx(X, y - 0.3, Z, 0.3, 6.1, 0.3, yaw, o.materiau); } } if (o.genre === 'treillis' && o.gabarit && k & 1) bx(x, y + 5.9, z, o.largeur, 0.25, 0.3, yaw, o.materiau); });
  if (o.genre === 'galerie') seg((x, y, z, yaw, l, tx, tz) => { bx(x, y + 5.4, z, o.largeur + 1.6, o.epaisseur, l + 0.4, yaw, 'beton'); const w = o.largeur / 2 + 0.5; bx(x - tz * w * o.cote, y - 0.4, z + tx * w * o.cote, 0.6, 5.9, l + 0.4, yaw, 'beton'); });
  if (o.genre === 'suspendu' || o.genre === 'haubans') { const py = o.piles.filter((p) => p.role === 'pylone'); for (let k = 0; k + 1 < py.length; k += 2) { const a = py[k]!, b = py[k + 1]!; bx((a.x + b.x) / 2, a.y1 - 1.6, (a.z + b.z) / 2, o.largeur + 1, 1.2, 1.4, a.yaw, o.materiau); } }
  for (const t of o.tetes) { const yaw = atan2D(t.tx, t.tz), w = o.largeur / 2 + 0.7; for (const c of [1, -1]) bx(t.x + t.tz * w * c, t.y - 0.6, t.z - t.tx * w * c, 1, 6.6, 1.2, yaw, o.materiau); bx(t.x, t.y + Math.max(5.7, o.gabarit!) + 0.1, t.z, o.largeur + 2, 1.1, 1.2, yaw, o.materiau); }
  return B;
}
