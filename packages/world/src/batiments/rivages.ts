/**
 * Port, plage, oasis et col : les lieux de bout de route.
 * Repère du port et de la plage : +z vers l'eau, la voie arrive par -z. Oasis : +z vers le fond. Col : +z s'écarte de la chaussée.
 */
import { corps, meuble, mural } from './lieux.ts';
import { finir, percement } from './maison.ts';
import { cadre, Chantier, PI, teinte } from './outils.ts';
import type { Site } from './site.ts';
import type { Corps, Facade, MatiereMur, Ouverture, Plan, Terrain } from './types.ts';

const FOND = 0, RUE = PI, DR = PI / 2, vide = (): Facade => ({ ouvertures: [] }), trou = (u: number, v: number, w: number, h: number): Ouverture => ({ u, v, w, h, modele: '', genre: 'vide' });
const nu = (c: Corps) => { delete c.chaines; delete c.haut; return c; };
type Toit = Corps['toit']; const toit = (genre: Toit['genre'], h: number, couverture: Toit['couverture'], t: string, sur: Partial<Toit> = {}): Toit => ({ genre, h, faite: 'z', debord: 0.25, rive: 0.25, couverture, teinte: teinte(t), ...sur });
/** Petit volume de planches ou d'enduit, porte sur la façade voulue. */
function cabanon(k: Chantier, s: Site, id: string, x: number, z: number, w: number, d: number, h: number, porte: 0 | 2, mur: MatiereMur, t: string, tp: string, tt: Toit) {
  const f: Corps['facades'] = [vide(), vide(), vide(), vide()]; f[porte] = { ouvertures: [percement('porte_bois', 0, 0, { teinte: teinte(tp) })] };
  const c = nu(corps(k, s.biome, `${s.id}:${id}`, x, z, w, d, [h], f, { murs: mur, teinte: teinte(t), toit: tt, ep: 0.14, gouttieres: false })); finir(k, c, false); return c;
}

/** Quai : cabanes de pêcheurs, engins, pontons de part et d'autre de la cale, feu au bout. */
export function port(s: Site, t: Terrain): Plan[] {
  const v = s.variante, k = new Chantier(cadre(s.x, s.y, s.z, s.dx, s.dz), t, s.id + ':port', 'embarcadere', s.graine), P = k.plan, C = ['#9c3f34', '#33617c', '#d2a243', '#4c7560', '#e2dccd', '#7a4a52']; P.emprise = { x0: -22, z0: -4, x1: 22, z1: 80 };
  const m = v & 1 ? -1 : 1, n = 3 + (v % 2); for (let i = 0; i < n; i++) cabanon(k, s, 'cabane' + i, m * (20.4 - i * 3.9), 6.5, 3.2, 4.4, 2.5, 2, 'planches', C[(v + i) % 6]!, C[(v + i + 4) % 6]!, toit('pignon', 1.25, 'tole', '#6d6a64'));
  for (const e of [-1, 1]) { for (let q = 0; q < 5; q++) k.poser('bitte', e * 3.1, 24 + q * 9, { y: s.y + 0.3, libre: true }); let z0 = 27; while (z0 < 58 && k.sol(e * 4.85, z0) > s.y - 3.6) z0 += 1.5; /* là où il y a assez d'eau pour accoster */ for (let q = 0; q < 5; q++) k.poser('ponton', e * 4.85, z0 + q * 3, { y: s.y - 0.32, libre: true, yaw: q & 1 ? PI : 0 }); }
  if (v % 3 === 1) k.poser('grue_quai', -m * 13, 13, { yaw: FOND, teinte: teinte(C[v]!) });
  for (const [q, x, z, a] of [['futs', 9, 14.5, 0.4], ['palette', 11.2, 15, 0.1], ['palette', 11.4, 13.4, 1.4], ['conteneur', 17, 14.5, DR], ['tas_buches', 6.4, 3.4, 0]] as const) k.poser(q, -m * x, z, { yaw: a, usure: 0.7 });
  // feu d'entrée : fût de maçonnerie et lanterne
  const f = nu(corps(k, s.biome, s.id + ':feu', 0, 76.4, 2.3, 2.3, [5.2], [{ ouvertures: [percement('porte_bois', 0, 0, { teinte: teinte(C[v]!) })] }, { ouvertures: [percement('fen_t', 0, 3.4)] }, vide(), { ouvertures: [percement('fen_t', 0, 3.4)] }], { murs: 'enduit', teinte: teinte('#ece7da'), gouttieres: false, toit: toit('terrasse', 0.35, 'tole', '#b9b3a5', { debord: 0, rive: 0 }) })); f.y = s.y + 0.32; f.bas = s.y - 1; f.socle = { ...f.socle, h: 0 }; finir(k, f, false);
  meuble(k, f, 'lanternon', 0, 5.5, 0, 0, { solide: false, ech: [0.72, 0.5, 0.72], teinte: teinte(C[v]!) }); k.lampe(0, 76.4, 8.2, 30, [1, 0.35, 0.25]);
  P.portes = []; k.lampe(m * 12, 9.6, 3.2, 13, [1, 0.76, 0.48]); return [P];
}

/** Rangée de cabines, buvette ouverte sur le large. */
export function plage(s: Site, t: Terrain): Plan[] {
  const v = s.variante, k = new Chantier(cadre(s.x, s.y, s.z, s.dx, s.dz), t, s.id + ':plage', 'embarcadere', s.graine), P = k.plan, m = v & 1 ? -1 : 1, C = ['#d8a54a', '#3f7d95', '#c9574a', '#e6ded0', '#5f9a86', '#d98f7a']; P.emprise = { x0: -17, z0: 2, x1: 17, z1: 15 };
  const n = 4 + (v % 3); for (let i = 0; i < n; i++) cabanon(k, s, 'cabine' + i, m * (3.4 + i * 2.35), 8.6 + (i % 2) * 0.35, 1.9, 1.9, 2.3, 2, 'planches', C[(i + v) % 6]!, '#f1ece0', toit('pignon', 0.75, 'tole', i % 2 ? '#e9e2d2' : C[(i + v) % 6]!));
  const b = nu(corps(k, s.biome, s.id + ':buvette', -m * 8.4, 8.6, 6.2, 3.8, [2.75], [vide(), vide(), { ouvertures: [trou(-1.2, 0.95, 3, 1.35), trou(1.9, 0, 1.1, 2.15)] }, { ouvertures: [percement('fen_c', 0, 0.95)] }], { visitable: true, murs: 'planches', teinte: teinte(['#e6ded0', '#7fa3a5', '#e2c58a', '#c9d3c4', '#d9b3a0', '#b7c7cf'][v]!), gouttieres: false, toit: toit('appentis', 0.8, 'tole', '#8d9693', { faite: 'x', debord: 0.5 }) })); finir(k, b, false);
  meuble(k, b, 'comptoir', 1.2, 0, 1.1, FOND); meuble(k, b, 'etagere_bar', 1.2, 0, -1.5, FOND); mural(k, b, 'store', 2, -1.2, 2.42, teinte(C[v]!)); for (const [x, z, a] of [[-m * 10.6, 13, 0.3], [-m * 7, 13.6, 1.2]] as const) k.poser('table_cafe', x, z, { yaw: a }); k.lampe(-m * 8.4, 11, 2.5, 11, [1, 0.8, 0.55]); P.portes = []; return [P];
}

/** Point d'eau : puits, abreuvoirs, maison de terre et sa treille, éolienne de pompage une fois sur deux. */
export function oasis(s: Site, t: Terrain): Plan[] {
  const v = s.variante, k = new Chantier(cadre(s.x, s.y, s.z, s.lx, s.lz), t, s.id + ':oasis', 'ferme', s.graine), P = k.plan, m = v & 1 ? -1 : 1, T = ['#c9a071', '#d3b080', '#b98a5e', '#dcc39a', '#c69566', '#d0a87a'][v]!; P.emprise = { x0: -16, z0: 0, x1: 16, z1: 22 };
  k.poser('puits', 0, 9.5, { yaw: RUE, ech: [1.35, 1.1, 1.35] }); for (const x of [-3.4, 3.2]) k.poser('abreuvoir', x, 10.6, { yaw: x < 0 ? 0.12 : -0.2, usure: 0.8 });
  const c = nu(corps(k, s.biome, s.id + ':maison', m * 9.5, 15, 7.4, 5.6, [3], [{ ouvertures: [percement('porte_ouverte', -1.6, 0, { teinte: teinte('#3f7383') }), percement('fen_p', 1.7, 1.2)] }, { ouvertures: [percement('fen_p', 0, 1.2)] }, vide(), vide()], { visitable: true, murs: 'enduit', teinte: teinte(T), gouttieres: false, toit: toit('terrasse', 0.6, 'tuiles', T, { debord: 0, rive: 0 }) })); finir(k, c, false); meuble(k, c, 'tapis', 0.3, 0, 0.2, 0, { solide: false }); meuble(k, c, 'lit', -2.4, 0, 1.4, RUE);
  const a = nu(corps(k, s.biome, s.id + ':ombre', m * 9.5, 9.8, 6.8, 4.2, [2.7], [{ ouvertures: [trou(-1.65, 0, 2.7, 2.35), trou(1.65, 0, 2.7, 2.35)] }, { ouvertures: [trou(0, 0, 3.2, 2.35)] }, { ouvertures: [trou(0, 0, 6, 2.35)] }, { ouvertures: [trou(0, 0, 3.2, 2.35)] }], { visitable: true, murs: 'enduit', teinte: teinte(T), gouttieres: false, toit: toit('terrasse', 0.3, 'tuiles', T, { debord: 0.2, rive: 0.2 }) })); finir(k, a, false); meuble(k, a, 'table_cafe', 0.6, 0, 0.2, 0.3);
  if (v % 2 === 0) k.poser('eolienne', -m * 9.5, 16.5, { yaw: 0.6 + v }); else k.poser('tour_guet', -m * 9.5, 16.5, { yaw: RUE, teinte: teinte(T) });
  for (const [q, x, z, r] of [['futs', -m * 5.6, 14.6, 0.5], ['palette', -m * 6, 12.6, 1.1]] as const) k.poser(q, x, z, { yaw: r, usure: 0.85 }); k.lampe(m * 9.5, 9.8, 2.3, 10, [1, 0.74, 0.44]); P.portes = []; return [P];
}

/** Bord d'un col : oratoire, bois rangé, abreuvoir, là où le bas-côté est assez plat. */
export function col(s: Site, t: Terrain): Plan[] {
  const v = s.variante, k = new Chantier(cadre(s.x, s.y, s.z, s.lx, s.lz), t, s.id + ':col', 'ferme', s.graine), P = k.plan; P.emprise = { x0: -9, z0: -10, x1: 9, z1: 10 };
  const plat = (x: number, z: number) => { const y = k.sol(x, z); if (Math.abs(y - s.y) > 1.2) return false; for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) if (Math.abs(k.sol(x + a, z + b) - y) > 0.4) return false; const [X, Z] = k.m(x, z), q = t.route(X, Z, 20); return !q || q.dist > q.demi + 2.4; };
  const pose = (q: string, l: readonly (readonly [number, number])[]) => { for (const [x, z] of l) if (plat(x, z) && k.poser(q, x, z, { yaw: z > 0 ? RUE : FOND, usure: 0.6 })) return; };
  pose(v % 2 ? 'oratoire_a' : 'oratoire_b', [[-6, 7.2], [6, 7.2], [-6, -7.2], [6, -7.2], [-9, 8.4], [9, -8.4]]); if (v % 3) pose('tas_buches', [[3, 7.4], [-3, -7.4], [3, -7.4]]); pose('abreuvoir', [[8.5, 7.4], [-8.5, -7.4]]); return P.objets.length ? [P] : [];
}
