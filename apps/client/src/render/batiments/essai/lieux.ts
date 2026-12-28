/** Décors d'essai : une route, un relief doux et un plan ; ou le vrai générateur. */
import { cadre, terrasser } from '../../../../../../packages/world/src/batiments/outils.ts';
import { ancres, GABARIT_CASSE, implanterCasse, type Contexte } from '../../../../../../packages/world/src/batiments/implantation.ts';
import { contexteGen } from '../../../../../../packages/world/src/batiments/monde.ts';
import { implanterLieu, planEmbarcadere, PLANS } from '../../../../../../packages/world/src/batiments/lieux.ts';
import { deplacer, planSite, type GenreSite } from '../../../../../../packages/world/src/batiments/site.ts';
import { demandeDe, detaillee, planMaison } from '../../../../../../packages/world/src/batiments/maison.ts';
import { ouvrage } from '../../../../../../packages/world/src/batiments/repere.ts';
import { rng } from '../../../../../../packages/world/src/noise.ts';
import { MondeGen } from '../../../../../../packages/world/src/gen/monde.ts';
import type { Objet, Plan } from '../../../../../../packages/world/src/batiments/types.ts';

export interface DecorEssai { x: number; z: number; sol(x: number, z: number): number; sorte(x: number, z: number): [number, number, number, number]; routes: { demi: number; pts: { x: number; y: number; z: number; tx: number; tz: number; s: number }[] }[]; plans: Plan[]; eau?: number; vues: Record<string, number[]> }
/** vues : x, hauteur, z, cap en degrés (0 = vers le fond), site */
const VUES: Record<string, number[]> = { entree: [-30, 1.7, -13, 22, 1], ciel: [-52, 46, -40, 42, 33], ciel2: [50, 38, 88, 218, 30], portail: [-24, 1.7, -4, 6, 1], accueil: [-22, 1.7, 14, 128, 2], allee: [-23.5, 1.7, 13, 8, 2], epaves: [-15.6, 1.7, 13.5, 6, 6], rack: [-7.4, 1.7, 15, 42, -2], pieces: [-26.5, 1.7, 5, -28, 5], portes: [-27.6, 1.7, 26, -48, 6], fond: [-24, 1.7, 41, 40, 0], hangar: [-9, 1.7, 41.5, -16, -1], grue: [6, 1.7, 42.5, 38, -4], piles: [25.5, 1.7, 12, 48, 0], epave: [-17, 1.6, 17, 30, 16] };
/** Vues des autres lieux : rue, ciel, intérieurs. */
const LIEUX: Record<string, Record<string, number[]>> = {
  garage: { entree: [-14, 1.7, -9, 32, 0], ciel: [-34, 24, -22, 42, 32], halle: [-14, 1.7, 12, 90, 0], dedans: [-7.6, 1.7, 10, 62, 3], cour: [18, 1.7, 22, -78, 2] },
  motel: { entree: [-16, 1.7, -8, 32, 0], ciel: [-32, 22, -20, 42, 30], galerie: [-15.4, 1.7, 15.6, 82, 0], chambre: [-8.2, 1.65, 17.2, 20, 10], accueil: [-14, 1.65, 17.4, 30, 8] },
  pension: { entree: [-9, 1.7, -7, 28, -8], ciel: [-22, 17, -16, 42, 26], salle: [0.4, 1.65, 7.6, -28, 6], escalier: [-4.6, 1.65, 11.4, 52, -10], palier: [4.8, 4.6, 14.6, -84, 8], chambre: [-3.4, 4.6, 12.4, 202, 8], dos: [10, 1.7, 27, 212, -8] },
  cafe: { entree: [-15, 1.7, -8, 36, 0], ciel: [-32, 22, -20, 42, 30], pompes: [-5.6, 1.7, 6, 42, 0], salle: [-1.6, 1.65, 18.4, 28, 6], salle2: [5.6, 1.65, 18.6, -52, 6] },
  poste: { entree: [-9, 1.7, -7, 26, 0], ciel: [-16, 14, -12, 38, 28], dedans: [-4, 1.7, 4, 48, -4] },
  ferme: { entree: [-13, 1.7, -7, 20, 0], ciel: [-36, 28, -24, 42, 30], cour: [-8, 1.7, 9, 48, -2], grange: [14.4, 1.7, 10.4, 62, 0], facade: [-6, 1.7, 18, 14, -6] },
  embarcadere: { entree: [-9, 1.7, -14, 42, 4], ciel: [-24, 15, -24, 36, 26], ponton: [11, 2.6, -4, 0, 6] },
};
const bosse = (x: number, z: number) => 4 * Math.sin(x / 90) * Math.cos(z / 110) + 0.7 * Math.sin(x / 23 + z / 31) + Math.max(0, z - 120) * 0.22 + Math.max(0, Math.hypot(x, z) - 500) * 0.12;
export function decor(p: URLSearchParams, fiches: Record<string, { b: number[]; f: string }>): DecorEssai {
  const quoi = p.get('quoi') ?? 'casse', graine = Number(p.get('graine') ?? 7);
  if (p.get('monde') === '1') return monde(quoi, graine);
  if (quoi === 'sites') return sites((p.get('genre') ?? 'garage') as GenreSite, graine);
  if (quoi === 'bourg') return bourg(p, graine);
  if (quoi === 'reperes') return reperes(p, graine);
  // route d'essai le long de x, légèrement courbe
  const axe = (x: number) => ({ z: 6 * Math.sin(x / 160), y: 1.5 * Math.sin(x / 120) }), demi = 3.4, pts = Array.from({ length: 401 }, (_, i) => { const x = (i - 200) * 2, a = axe(x), b = axe(x + 0.5), l = Math.hypot(0.5, b.z - a.z); return { x, y: a.y, z: a.z, tx: 0.5 / l, tz: (b.z - a.z) / l, s: i * 2 }; });
  const proche = (x: number, z: number) => { let m = 1e9, q = pts[0]!; const c = Math.round(x / 2 + 200); for (let i = Math.max(0, c - 8); i <= Math.min(400, c + 8); i++) { const e = pts[i]!, d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < m) { m = d; q = e; } } const u = Math.max(-1, Math.min(1, (x - q.x) * q.tx + (z - q.z) * q.tz)), X = q.x + q.tx * u, Z = q.z + q.tz * u; return { id: 'essai', dist: Math.hypot(x - X, z - Z), demi, y: axe(X).y, tx: q.tx, tz: q.tz, x: X, z: Z }; };
  const nat = (x: number, z: number) => { const q = proche(x, z), k = Math.min(1, Math.max(0, (q.dist - demi - 1) / 16)), s = k * k * (3 - 2 * k); return q.y + (bosse(x, z) - q.y) * s; };
  const C: Contexte = { sol: nat, route: (x, z, m) => { const q = proche(x, z); return q.dist < m ? q : null; }, eau: () => 999, occupe: () => [] };
  const sorte = (x: number, z: number): [number, number, number, number] => [Math.hypot(x, z) > 160 ? 0.5 : 0, Math.min(40, Math.max(0, proche(x, z).dist - demi)), 0, 0], base = () => ({ x: 0, z: 34, sorte, routes: [{ demi, pts }] });
  let plans: Plan[] = []; if (quoi === 'casse') { const P = implanterCasse(C, ancres({ id: 'essai', half: demi, samples: pts.slice(130, 270) }).filter((a) => a.fz > 0), 'casse', graine); if (!P) throw new Error('aucune parcelle : ' + JSON.stringify(GABARIT_CASSE)); plans = [P]; }
  else if (quoi === 'maisons') plans = rue(nat, graine, Number(p.get('n') ?? 14), p.get('biome') ?? '', axe);
  else if (quoi in PLANS) { const g = quoi as keyof typeof PLANS, P = implanterLieu(C, ancres({ id: 'essai', half: demi, samples: pts.slice(130, 270) }).filter((a) => a.fz > 0), g, quoi, graine, p.get('biome') ?? 'foret'); if (!P) throw new Error('aucune parcelle'); plans = [P]; }
  else if (quoi === 'embarcadere') { // rive d'essai : la berge descend sous le niveau de l'eau
    const berge = (x: number, z: number) => { const y = nat(x, z), k = Math.min(1, Math.max(0, (z - 26) / 60)); return z < 26 ? y : y - k * 9; }, niveau = berge(0, 34); return { ...base(), sol: berge, plans: [planEmbarcadere(cadre(0, niveau, 34, 0, 1), { ...C, sol: berge }, 'embarcadere', graine, p.get('biome') ?? 'foret', niveau)], eau: niveau, vues: LIEUX['embarcadere']! }; }
  else if (quoi === 'planche') plans = [planche(fiches, p, nat)];
  const T = plans.map((q) => q.terrassement).filter((t) => t !== null), sol = (x: number, z: number) => { let y = nat(x, z); for (const t of T) y = terrasser(t, x, z, y); const q = proche(x, z); if (q.dist < demi + 1.2) y = Math.min(y, q.y - 0.04 - Math.max(0, demi + 1.2 - q.dist) * 0.02); return y; }, c = quoi === 'maisons' ? cadre(0, 0, 0, 0, 1) : plans[0]!.cadre;
  return { x: Math.round(c.x), z: Math.round(c.z + 25), sol, sorte: (x, z) => [Math.hypot(x, z) > 160 ? 0.5 : 0, Math.min(40, Math.max(0, proche(x, z).dist - demi)), 0, 0], routes: [{ demi, pts }], plans, vues: quoi === 'maisons' ? { entree: [-2, 1.7, 0, 60, -4], ciel: [-40, 24, -30, 48, 26], dos: [0, 2, 32, 200, 0], pres: [2, 1.7, -1, 20, -6] } : quoi === 'planche' ? { entree: [0, 1.7, -4, 0, 4] } : LIEUX[quoi] ?? VUES };
}
/** Les six formes d'un lieu du continent, tous les 90 m, sur un sol plat : contre-allée à 9 m devant, route principale plus loin. Vues : v0 à v5 (de haut), d0 à d5 (à hauteur d'œil), i0 à i5 (dedans, garage). */
function sites(genre: GenreSite, graine: number): DecorEssai {
  const B = ['foret', 'mediterranee', 'montagne', 'plaine', 'dunes', 'toundra'], pas = 90, zs = 30, al = /garage|motel|poste/.test(genre), G = genre === 'garage', ligne = (z: number, demi: number) => ({ demi, pts: Array.from({ length: 351 }, (_, i) => ({ x: i * 2 - 120, y: 0, z, tx: 1, tz: 0, s: i * 2 })) }), R = al ? [ligne(0, 3.4), ligne(zs - 9, 3.2)] : [ligne(6, 3.2)];
  const route: Contexte['route'] = (x, z, m) => { let b: ReturnType<Contexte['route']> = null; for (const r of R) { const y = r.pts[0]!.z, e = Math.abs(z - y); if (e < m && (!b || e < b.dist)) b = { id: 'r' + r.demi, dist: e, demi: r.demi, y: 0, tx: 1, tz: 0, x, z: y }; } return b; }, t = { sol: () => -0.06, route, eau: () => 999 };
  const plans = B.flatMap((biome, v) => planSite({ id: 's' + v, genre, biome, graine: graine + v * 17, variante: v, x: v * pas, y: 0, z: al ? zs : 18, lx: 0, lz: 1, dx: 1, dz: 0, allee: al ? { x: v * pas, y: 0, z: zs - 9, tx: 1, tz: 0 } : null }, t)), vues: Record<string, number[]> = {};
  B.forEach((_, v) => { vues['v' + v] = [v * pas - (G ? 34 : 24), G ? 19 : 13, G ? -6 : al ? 4 : -4, 42, G ? 24 : 22]; vues['d' + v] = [v * pas - (G ? 17 : 9), 1.7, G ? 8 : al ? 12 : 0, G ? 48 : 24, -2]; vues['i' + v] = [v * pas + 7, 1.7, zs - 10.5, -92, 2]; });
  return { x: Math.round(pas * 2.5), z: 30, sol: t.sol, sorte: (_x, z) => [0, Math.max(0, Math.min(...R.map((r) => Math.abs(z - r.pts[0]!.z) - r.demi))), 0, 0], routes: R, plans, vues };
}
/** Un vrai bourg du monde généré : maisons, repères et jardins, routes comprises. Vues : v0… (rues), h0… (de haut, au même endroit), j0… (devant un jardin). */
function bourg(p: URLSearchParams, graine: number): DecorEssai {
  const M = new MondeGen({ graine }), voulu = p.get('biome'), rang = Number(p.get('rang') ?? 0); let k = 0, c = null as ReturnType<MondeGen['canton']> | null; const vus = new Set<string>(); for (let n = 0; n < 16000 && !c; n++) { const [i, j] = M.atlas.T.canton((n % 127 - 63) * 9000, (Math.floor(n / 127) - 63) * 9000), e = M.canton(i, j); if (vus.has(e.id)) continue; vus.add(e.id); if (e.pole.rang === 'bourg' && (!voulu || e.pole.biome === voulu) && k++ === rang) c = e; } if (!c) throw new Error('aucun bourg');
  const { x, z } = c.pole, ox = Math.round(x), oz = Math.round(z), /* au-delà, le relief se prolonge à plat : ne pas engendrer le pays entier */ borne = (v: number, o: number) => Math.max(o - 330, Math.min(o + 330, v)), sol = (a: number, b: number) => M.ground(borne(a, x), borne(b, z)).y, St = M.statiquesDans(x - 420, z - 420, x + 420, z + 420), plans = [...St.plans, ...St.houses.filter(detaillee).map((h) => planMaison(demandeDe(h), { sol, route: () => null, eau: () => 999 }))].map((e) => deplacer(e, -ox, -oz)), J = plans.filter((e) => e.genre === 'jardin').sort((a, b) => b.objets.length - a.objets.length), vues: Record<string, number[]> = {};
  const vise = (nom: string, a: number, h: number, b: number, X: number, Y: number, Z: number) => { const y = sol(a + ox, b + oz) + h; vues[nom] = [a, h, b, Math.atan2(X - a, Z - b) * 180 / Math.PI, Math.atan2(y - Y, Math.hypot(X - a, Z - b)) * 180 / Math.PI]; };
  J.filter((_, i) => i % 5 === 0).slice(0, 9).forEach((e, i) => { const q = e.cadre, u = -(e.emprise.z0 - 5.5), P = (l: number, m: number): [number, number] => [q.x + l * q.fz + m * q.fx, q.z - l * q.fx + m * q.fz], [a, b] = P(5, -u), [a2, b2] = P(9, -u - 8), [a3, b3] = P(8, e.emprise.z1 + 7), Y = sol(q.x + ox, q.z + oz) + 1; vise('j' + i, a, 1.7, b, q.x, Y, q.z); vise('h' + i, a2, 15, b2, q.x, Y, q.z); vise('a' + i, a3, 5, b3, q.x, Y, q.z); });
  const R = M.routesDans(x - 420, z - 420, x + 420, z + 420).map((r) => ({ demi: r.half, pts: r.samples.filter((e) => Math.hypot(e.x - x, e.z - z) < 460).map((e, i) => ({ x: e.x - ox, y: e.y, z: e.z - oz, tx: e.tx, tz: e.tz, s: i * 2 })) })).filter((r) => r.pts.length > 2);
  return { x: 0, z: 0, sol: (a, b) => sol(a + ox, b + oz), sorte: (a, b) => { const n = Math.abs(a) > 330 || Math.abs(b) > 330 ? null : M.nearestRoad(a + ox, b + oz, 40); return [0, n ? Math.max(0, n.dist - n.road.half) : 40, 0, 0]; }, routes: R, plans, vues };
}
/** Églises complètes (genre=eglise), chapelles (chapelle) ou ouvrages (liste séparée par des virgules), côte à côte. Vues : t (l'ensemble), v0… (de trois quarts), d0… (au pied), a0… (de derrière). */
function reperes(p: URLSearchParams, graine: number): DecorEssai {
  const g = p.get('genre') ?? 'eglise', egl = g === 'eglise' || g === 'chapelle', L = egl ? Array.from({ length: Number(p.get('n') ?? 8) }, (_, i) => `clocher#${graine + i * 5}`) : g.split(','), B = p.get('biome')?.split(',') ?? ['montagne', 'plaine', 'mediterranee', 'plages', 'toundra', 'foret', 'dunes'], pas = 34, t = { sol: () => 0, route: () => null, eau: () => 999 }, plans: Plan[] = [], vues: Record<string, number[]> = { t: [L.length * pas * 0.32, 16, -L.length * pas * 0.42 - 20, 0, 4] };
  L.forEach((forme, i) => { const x = i * pas, o = ouvrage(forme.split('#')[0]!), biome = B[i % B.length]!, m = (id: string, f: string, usage: string, z: number, w: number, d: number, h: number) => plans.push(planMaison({ id: id + i, x, z, yaw: 0, w, d, etages: 1, hRdc: h, hEtage: 3, biome, graine: graine + i, usage, tour: usage === 'tour', forme: f, variante: 0 }, t)), f = forme.includes('#') ? forme : `${forme}#${graine + i}`;
    if (g === 'chapelle') { m('c', f, 'tour', 18, 3.2, 3.2, 9.5); m('n', f.replace('clocher', 'nef'), 'eglise', 25.6, 7, 12, 5); } else if (egl) { m('c', f, 'tour', 18, 5.4, 5.4, 24 + (i * 7 % 9)); m('n', f.replace('clocher', 'nef'), 'eglise', 31.7, 10.5, 22, 8.5); } else m('o', f, 'tour', 18, o?.w ?? 5.4, o?.w ?? 5.4, o?.h ?? 26);
    vues['v' + i] = [x - 20, 6, -4, 40, -8]; vues['d' + i] = [x - 5, 1.7, 5, 21, -18]; vues['a' + i] = [x + 24, 9, 54, 222, 4]; });
  return { x: Math.round(L.length * pas / 2), z: 20, sol: t.sol, sorte: (_x, z) => [0, Math.max(0, Math.abs(z - 4) - 3.4), 0, 0], routes: [{ demi: 3.4, pts: Array.from({ length: 351 }, (_, i) => ({ x: i * 2 - 120, y: 0, z: 4, tx: 1, tz: 0, s: i * 2 })) }], plans, vues };
}
/** Une rue de maisons des deux côtés, familles mêlées ou un seul biome. */
function rue(sol: (x: number, z: number) => number, graine: number, n: number, biome: string, axe: (x: number) => { z: number }): Plan[] {
  const r = rng(graine), B = ['montagne', 'foret', 'mediterranee', 'plaine', 'dunes', 'plages', 'toundra', 'bocage'], o: Plan[] = [], u = [-n * 3.6, -n * 3.6]; let kb = 0;
  for (let i = 0; i < n; i++) { const c = i % 2, w = 7.4 + r() * 4.2, d = 7 + r() * 3, x = u[c]! + w / 2, s = c ? -1 : 1, dz = axe(x + 0.5).z - axe(x - 0.5).z, z = axe(x).z + s * (6.6 + d / 2); u[c]! += w + 2.2 + r() * 3; o.push(planMaison({ id: 'maison:' + i, x, z, yaw: (s > 0 ? 0 : Math.PI) - Math.atan(dz), w, d, etages: r() < 0.35 ? 1 : r() < 0.8 ? 2 : 3, hRdc: 2.9 + r() * 0.2, hEtage: 2.9, biome: biome || B[kb++ % 8]!, graine: graine * 131 + i, presEau: r() < 0.5 }, { sol, route: () => null, eau: () => 999 })); }
  return o;
}
function planche(F: Record<string, { b: number[]; f: string }>, p: URLSearchParams, sol: (x: number, z: number) => number): Plan {
  const large = Number(p.get('large') ?? 16), filtre = new RegExp(p.get('filtre') ?? '.'), o: Objet[] = [], c = cadre(0, 0, 14, 0, 1); let u = 0, rang = 0, prof = 0;
  for (const [m, f] of Object.entries(F)) { if ((p.get('famille') && f.f !== p.get('famille')) || !filtre.test(m)) continue; const b = f.b, w = b[3]! - b[0]! + 0.8, d = b[5]! - b[2]!; if (u + w > large && u) { u = 0; rang += prof + 1.4; prof = 0; } const x = -large / 2 + u + w / 2 + (b[0]! + b[3]!) / 2, z = 14 + rang + d / 2; o.push({ modele: m, x, y: sol(x, z) + (f.b[1]! < -0.6 ? 0.02 : 0), z, yaw: Math.PI, usure: Number(p.get('usure') ?? 0.55) }); u += w; prof = Math.max(prof, d); }
  return { id: 'planche', genre: 'casse', graine: 0, cadre: c, emprise: { x0: -30, z0: 0, x1: 30, z1: 60 }, objets: o, corps: [], epaves: [], solides: [], voies: [], sols: [], portes: [], lampes: [], enseignes: [], places: [], terrassement: null };
}
function monde(quoi: string, graine: number): DecorEssai {
  const M = new MondeGen({ graine }), C = contexteGen(M), a = M.premiereSoiree(), c = M.canton(a.i, a.j); let P: Plan | null = null;
  for (const r of c.routes) { if (quoi !== 'casse' || P) break; P = implanterCasse(C, ancres(r, 24), 'casse', graine); } if (!P) throw new Error('aucune parcelle dans ce canton'); const T = P.terrassement!, sol = (x: number, z: number) => terrasser(T, x, z, M.ground(x, z).y), q = P.cadre;
  const R = M.routesDans(q.x - 600, q.z - 600, q.x + 600, q.z + 600).map((r) => { let s = 0; const L = r.samples; return { demi: r.half, pts: L.map((e, i) => { if (i) s += Math.hypot(e.x - L[i - 1]!.x, e.z - L[i - 1]!.z); return { x: e.x, y: e.y, z: e.z, tx: e.tx, tz: e.tz, s }; }).filter((e) => Math.hypot(e.x - q.x, e.z - q.z) < 900) }; });
  return { x: Math.round(q.x), z: Math.round(q.z), sol, sorte: (x, z) => { const n = M.nearestRoad(x, z, 40); return [0, n ? Math.max(0, n.dist - n.road.half) : 40, 0, 0]; }, routes: R, plans: [P], vues: VUES };
}
