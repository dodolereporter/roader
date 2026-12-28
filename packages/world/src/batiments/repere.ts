/**
 * Repères du pays : clochers, églises, beffrois, tours, et les ouvrages d'un seul tenant (phare, châteaux d'eau, silos, moulin…).
 * `forme` vient du générateur : « <genre>#<nombre> ». Le nombre est commun au clocher et à sa nef, pour qu'ils sortent du même chantier.
 */
import { clamp, rng } from '../noise.ts';
import { finir, familleDe, assise, marches, percement, STYLES, type Demande, type Famille } from './maison.ts';
import { repere } from './facade.ts';
import { amenager, lampesSalle } from './salles.ts';
import { atan2D, cadre, Chantier, PI, sinCos, teinte } from './outils.ts';
import type { Corps, Facade, MatiereMur, Ouverture, Plan, Teinte, Terrain } from './types.ts';

/** Ouvrage modelé d'un bloc : côté réservé au sol, hauteur, et ce qui arrête le joueur : un fût rond, un bloc, ou quatre pieds. */
interface Ouvrage { modele: string; w: number; h: number; pied: { rond: number } | { bloc: [number, number] } | { ecart: number; e: number }; teintes?: string[]; tete?: { y: number; r: number }; lampes?: { y: number; z: number; portee: number; c: Teinte }[] }
const O: Record<string, Ouvrage> = {
  phare: { modele: 'phare', w: 6.4, h: 28.5, pied: { rond: 2.9 }, teintes: ['#e8e2d3', '#dcd6c8', '#d9cdb4'], lampes: [{ y: 24.6, z: 0, portee: 60, c: [1, 0.86, 0.6] }] },
  chateau: { modele: 'chateau_eau', w: 7, h: 25.9, pied: { rond: 2 }, teintes: ['#b9b3a5', '#c9c0ad', '#a8a79f'] },
  citerne: { modele: 'citerne_haute', w: 4.4, h: 15, pied: { ecart: 1.85, e: 0.3 }, teintes: ['#a9aca8', '#8a5a45', '#5f7a78', '#c9b48c'] },
  silo: { modele: 'silo_beton', w: 6.8, h: 24.5, pied: { bloc: [3.1, 3.1] }, teintes: ['#c4bda9', '#cfb48e', '#b5b0a2'] },
  cellule: { modele: 'silo_tole', w: 6.5, h: 15.7, pied: { rond: 3.1 }, teintes: ['#a3a8a8', '#b4b3a4'] },
  cheminee: { modele: 'cheminee_usine', w: 4.6, h: 28, pied: { bloc: [2, 2] }, teintes: ['#a65f42', '#8f5543', '#b5785a'] },
  minaret: { modele: 'minaret_eau', w: 4.8, h: 22, pied: { rond: 2.3 }, teintes: ['#d8ab7c', '#c98f62', '#dcc19a'] },
  moulin: { modele: 'moulin', w: 6.2, h: 13.5, pied: { rond: 2.9 }, teintes: ['#e8e2d3', '#cdbf9f', '#dfd3c4'] },
  eolienne: { modele: 'eolienne', w: 4, h: 16.3, pied: { ecart: 1.65, e: 0.3 } },
  radio: { modele: 'pylone_radio', w: 4, h: 31, pied: { ecart: 1.6, e: 0.3 }, lampes: [{ y: 31, z: 0, portee: 14, c: [1, 0.08, 0.04] }] },
  cable: { modele: 'pylone_cable', w: 4.2, h: 17.5, pied: { ecart: 1.7, e: 0.3 } },
  guet: { modele: 'tour_guet', w: 4.6, h: 13.1, pied: { ecart: 1.9, e: 0.2 }, teintes: ['#8a7a66', '#6b5a48', '#9a8266'] },
  grue: { modele: 'grue_quai', w: 4.6, h: 20, pied: { ecart: 1.8, e: 0.35 }, teintes: ['#d09a22', '#2f5a74', '#9c3226'] },
  ruine_a: { modele: 'ruine_a', w: 9.4, h: 4.5, pied: { bloc: [0, 0] } }, ruine_b: { modele: 'ruine_b', w: 9.4, h: 4, pied: { bloc: [0, 0] } },
  oratoire_a: { modele: 'oratoire_a', w: 2, h: 3.6, pied: { bloc: [0.85, 0.7] }, teintes: ['#d9cdb4', '#e6cfa4', '#cdbf9f'] }, oratoire_b: { modele: 'oratoire_b', w: 2.3, h: 4.4, pied: { bloc: [0.8, 0.8] } },
};
/** Murs restés debout d'une ruine, en repère du modèle : ils arrêtent, le reste se traverse à pied. */
const RUINES: Record<string, [number, number, number, number, number][]> = { // x, z, demi-largeur, demi-profondeur, hauteur
  ruine_a: [[0, 3.2, 4.65, 0.25, 2.6], [4.4, 0, 0.25, 3.2, 1.8], [-4.4, 0.8, 0.25, 2.2, 1.6], [2.8, -3.2, 1.6, 0.25, 0.9], [-2, 2.6, 0.85, 0.4, 5]],
  ruine_b: [[0, 3.2, 4.65, 0.25, 1.9], [-4.4, 0, 0.25, 3, 2.6], [4.4, 0, 0.25, 3, 1.6], [-2.7, -3.2, 1.7, 0.25, 2.6], [2.7, -3.2, 1.7, 0.25, 1.5]],
};
/** Genre d'ouvrage d'un repère de bourg, d'après son nom ; '' : bâti en murs (clocher, beffroi, tour). */
const NOMS: [RegExp, string][] = [[/silo/, 'silo'], [/château/, 'chateau'], [/cheminée/, 'cheminee'], [/minaret/, 'minaret'], [/^phare/, 'phare'], [/moulin/, 'moulin'], [/éolienne/, 'eolienne'], [/radio/, 'radio'], [/téléphérique/, 'cable'], [/guet|mirador/, 'guet'], [/grue/, 'grue'], [/bulbe/, 'bulbe'], [/clocher/, 'clocher'], [/beffroi/, 'beffroi'], [/horloge/, 'horloge'], [/génoise/, 'genoise'], [/sel/, 'sel']];
export const genreRepere = (nom: string) => NOMS.find(([e]) => e.test(nom))?.[1] ?? 'clocher';
/** Emprise et hauteur à réserver ; null pour ce qui est bâti en murs. */
export const ouvrage = (genre: string): { w: number; h: number } | null => O[genre] ?? null;
export const estRepere = (m: { tower?: boolean; usage: string }) => !!m.tower || m.usage === 'eglise' || m.usage === 'tour' || m.usage === 'phare';

const MURS: Record<Famille, [MatiereMur, string][]> = {
  montagne: [['moellons', '#a59a86'], ['enduit', '#e4dccb'], ['moellons', '#b8aa90']], lac: [['enduit', '#e2d6bd'], ['pierre', '#b3a892'], ['enduit', '#dbc78f']], mediterranee: [['enduit', '#e6cfa4'], ['moellons', '#c4b08c'], ['enduit', '#ead9ba'], ['pierre', '#cbb893']],
  plaine: [['pierre', '#c0b194'], ['brique', '#a1614a'], ['moellons', '#b5a78c']], desert: [['enduit', '#dcc19a'], ['enduit', '#c98f62'], ['moellons', '#c7a57c']], littoral: [['pierre', '#a9a294'], ['enduit', '#ece6d8'], ['moellons', '#9b958a']], nord: [['bardage', '#d8d2c4'], ['bardage', '#8a2f26'], ['pierre', '#94908a'], ['bardage', '#c08a3a']],
};
const CLOCHERS: Record<Famille, number[]> = { montagne: [0, 4, 3], lac: [3, 0, 1], mediterranee: [2, 3, 5], plaine: [0, 3, 5], desert: [2, 5], littoral: [0, 5, 2], nord: [4, 0, 3] };
interface Base { q: Demande; F: Famille; n: number; genre: string; murs: MatiereMur; teinte: Teinte; y: number; bas: number; usure: number; t: Terrain }
function base(q: Demande, t: Terrain): Base { const [genre, num] = (q.forme ?? (q.usage === 'eglise' ? 'nef#0' : 'clocher#0')).split('#') as [string, string?], n = Number(num ?? 0) || 0, F = familleDe(q.biome, false), [murs, c] = MURS[F][n % MURS[F].length]!, a = q.plancher === undefined ? assise(t, q.x, q.z, q.yaw, q.w, q.d) : { y: q.plancher, bas: q.plancher - 1.5, net: q.plancher }; return { q, F, n, genre, murs, teinte: teinte(c), y: q.usage === 'eglise' ? a.net : a.y, bas: a.bas, usure: 0.3 + (n % 7) * 0.05, t }; }
const vide4 = (): [Facade, Facade, Facade, Facade] => [{ ouvertures: [] }, { ouvertures: [] }, { ouvertures: [] }, { ouvertures: [] }];
/** Corps d'un repère, en repère local de sa parcelle. */
function corps(B: Base, k: number, x: number, z: number, w: number, d: number, niveaux: number[], toit: Partial<Corps['toit']>, o: Partial<Corps> = {}, yaw = 0): Corps {
  const [s, c] = sinCos(B.q.yaw), S = STYLES[B.F], bois = B.murs === 'bardage'; const C: Corps = { id: k ? `${B.q.id}:${k}` : B.q.id, x: B.q.x + x * c + z * s, z: B.q.z - x * s + z * c, yaw: B.q.yaw + yaw, w, d, y: B.y, bas: B.bas, niveaux, ep: 0.45, murs: B.murs, teinte: B.teinte, socle: { h: (bois ? 0.8 : 0.9) - 0.045 * (k % 9), matiere: S.socle[0], teinte: teinte(S.socle[1]) },
    toit: { genre: 'pignon', h: 3, faite: 'z', debord: 0.35, rive: 0.2, couverture: S.toit[0], teinte: teinte(S.toit[1][B.n % S.toit[1].length]!), ...toit }, facades: vide4(), visitable: false, tremies: [], cloisons: [], usure: B.usure, gouttieres: false };
  if (!bois && B.murs !== 'moellons' && B.murs !== 'pierre') C.chaines = { matiere: 'pierre', teinte: teinte(S.chaines ?? '#b9ab91') }; return Object.assign(C, o);
}
const haut = (C: Corps) => C.niveaux.reduce((a, h) => a + h, 0), etages = (h: number, e = 4.6) => { const n = Math.max(1, Math.round(h / e)); return Array.from({ length: n }, () => h / n); };
interface Pose { modele: string; x: number; y: number; z: number; yaw: number; ech?: [number, number, number]; teinte?: Teinte }
interface Trace { corps: Corps[]; poses: Pose[]; portail: boolean }
const sur = (C: Corps, modele: string, y: number, e = 1, t?: Teinte): Pose => ({ modele, x: C.x, y, z: C.z, yaw: C.yaw, ech: [e, e, e], ...(t ? { teinte: t } : {}) });
/** Même objet sur chaque façade choisie, à la hauteur `v`. */
const autour = (C: Corps, modele: string, v: number, faces: number[], e = 1): Pose[] => faces.map((i) => { const r = repere(C, i); return { modele, x: r.x, y: C.y + v, z: r.z, yaw: r.yaw, ech: [e, e, e] }; });

/** Clocher : six couronnements, choisis dans l'usage du pays. */
function clocher(B: Base): Trace {
  const { q, n } = B, w = q.w, H = q.hRdc, petit = w < 4, forme = B.genre === 'bulbe' ? 1 : CLOCHERS[B.F][Math.floor(n / 4) % CLOCHERS[B.F].length]!, h = H * [0.66, 0.70, 0.62, 0.74, 0.62, 0.84][forme]!, zinc = teinte(['#6f9a88', '#5b5f63', '#7d8b86'][n % 3]!), P: Pose[] = [];
  const C = corps(B, 0, 0, 0, w, w, etages(h), forme === 0 || forme === 4 ? { genre: 'croupe', h: H * 0.40, debord: 0.22, couverture: B.F === 'mediterranee' ? 'tuiles' : 'ardoise', teinte: B.F === 'mediterranee' ? teinte('#a9623f') : teinte('#565b60') } : forme === 5 ? { genre: 'croupe', h: w * 0.42, debord: 0.4 } : { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 });
  const porte = h > 4.4; if (porte) C.facades[0].ouvertures.push({ u: 0, v: 0, w: 2.4, h: 3.6, modele: 'portail_eglise', genre: 'porte', teinte: teinte(['#a8794e', '#7d9470', '#a85a48', '#6f8b9c'][n % 4]!) });
  const hs = forme === 2 ? h - 3.4 : h - 3.1; if (forme !== 2 && hs > 4.8) for (const i of [0, 1, 2, 3]) if (w > 3) C.facades[i as 0].ouvertures.push(percement('abat_son', 0, hs));
  if (!petit && hs - 3.4 > 4.6 && forme !== 4) P.push(...autour(C, 'horloge', hs - 2.7, n % 3 ? [0] : [0, 1, 3], 0.9)); else if (!petit && hs > 9) C.facades[0].ouvertures.push(percement('vitrail', 0, 5.2));
  if (forme === 4) C.haut = { depuis: h * 0.55, matiere: 'bardage', teinte: teinte(['#6b4a31', '#d8d2c4', '#4a5a48'][n % 3]!) };
  const L = [C], top = C.y + h + (C.toit.genre === 'terrasse' ? 0.5 : C.toit.h);
  if (forme === 1) P.push(sur(C, 'bulbe', C.y + h + 0.12, w / 5.75, zinc));
  else if (forme === 3) P.push(sur(C, 'lanternon', C.y + h + 0.1, w / 3.3, teinte(['#d8cfba', '#6b4a31'][n % 2]!)));
  else if (forme === 2) { // campanile : loge ouverte aux quatre vents, une cloche, un petit toit
    const e = w * 0.84, hl = petit ? 2.6 : 3.9, l = e * 0.46, T = corps(B, 1, 0, 0, e, e, [hl], B.F === 'desert' ? { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 } : { genre: 'croupe', h: w * 0.34, debord: 0.3 }, { y: C.y + h + 0.5, bas: C.y + h + 0.5, visitable: true, socle: { h: 0, matiere: B.murs, teinte: B.teinte }, ep: 0.5 }); delete T.chaines;
    T.facades = [0, 1, 2, 3].map(() => ({ ouvertures: [{ u: 0, v: 0.55, w: l, h: hl - 1.1, modele: '', genre: 'vide' } as Ouverture] })) as Corps['facades']; L.push(T); P.push(sur(C, 'cloche', T.y + hl - 1.75, petit ? 0.7 : 1), sur(C, 'croix_faitage', T.y + hl + T.toit.h - (B.F === 'desert' ? 0.05 : 0.15), petit ? 0.6 : 0.8));
  } else P.push(sur(C, n % 2 ? 'girouette' : 'croix_faitage', top - 0.25, petit ? 0.7 : 1));
  return { corps: L, poses: P, portail: porte };
}
/** Beffroi et tour d'horloge : fût, étage d'horloge, chambre des cloches en retrait. */
function beffroi(B: Base): Trace {
  const { q, n } = B, w = q.w, H = q.hRdc, h = H * 0.60, C = corps(B, 0, 0, 0, w, w, etages(h), { genre: 'terrasse', h: 0.7, debord: 0, rive: 0 }), P = autour(C, 'horloge', h - 2.5, [0, 1, 2, 3], B.genre === 'horloge' ? 1.15 : 1), e = w * 0.72, he = H * 0.17;
  C.facades[0].ouvertures.push({ u: 0, v: 0, w: 2.4, h: 3.6, modele: 'portail_eglise', genre: 'porte', teinte: teinte('#a8794e') }); for (const i of [1, 3]) C.facades[i as 1].ouvertures.push(percement('fen_a', 0, 1.2), percement('fen_a', 0, 5.4)); if (h > 11) C.facades[0].ouvertures.push(percement('fen_f', 0, 5.2));
  const T = corps(B, 1, 0, 0, e, e, [he], n % 3 === 1 ? { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 } : { genre: 'croupe', h: H * (n % 3 ? 0.16 : 0.24), debord: 0.3, couverture: 'ardoise', teinte: teinte('#565b60') }, { y: C.y + h + 0.7, bas: C.y + h + 0.7, socle: { h: 0, matiere: B.murs, teinte: B.teinte } }); if (n % 2) { T.murs = 'bardage'; T.teinte = teinte('#6b4a31'); delete T.chaines; }
  if (he > 2.9) for (const f of T.facades) f.ouvertures.push(percement('abat_son', 0, 0.4)); const top = T.y + he + T.toit.h; P.push(n % 3 === 1 ? sur(C, 'lanternon', T.y + he + 0.1, e / 3.2) : sur(C, 'girouette', top - 0.25)); return { corps: [C, T], poses: P, portail: true };
}
/** Tour génoise et tour à sel : masses pleines, l'une couronnée de pierre, l'autre bardée. */
function tour(B: Base): Trace {
  const { q, n } = B, w = q.w, H = q.hRdc, C = corps(B, 0, 0, 0, w, w, etages(H * 0.8), B.genre === 'sel' ? { genre: 'pignon', h: w * 0.55, debord: 0.5, faite: 'x', couverture: 'tole' } : { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 }); C.facades[0].ouvertures.push(percement('porte_bois', 0, 0, { teinte: teinte('#a8794e') })); for (const i of [0, 1, 2, 3]) for (let v = 5; v < H * 0.8 - 2; v += 4.5) C.facades[i as 0].ouvertures.push(percement('fen_t', i % 2 ? 0.6 : -0.5, v));
  if (B.genre === 'sel') { C.murs = 'bardage'; C.teinte = teinte(['#b7a27a', '#8f9a9c', '#d8d2c4'][n % 3]!); delete C.chaines; return { corps: [C], poses: [sur(C, 'girouette', C.y + haut(C) + C.toit.h - 0.25)], portail: false }; }
  C.murs = 'moellons'; delete C.chaines; const T = corps(B, 1, 0, 0, w * 0.78, w * 0.78, [2.6], { genre: 'terrasse', h: 0.9, debord: 0, rive: 0 }, { y: C.y + haut(C) + 0.5, bas: C.y + haut(C) + 0.5, murs: 'moellons', socle: { h: 0, matiere: 'moellons', teinte: B.teinte } }); delete T.chaines; for (const f of T.facades) f.ouvertures.push(percement('fen_t', -0.9, 1.2), percement('fen_t', 0.9, 1.2)); return { corps: [C, T], poses: [], portail: false };
}
/** Nef : quatre plans. Vaisseau à abside, bas-côtés, croix latine, vaisseau à contreforts. La façade 0 touche le clocher. */
function nef(B: Base): Trace {
  const { q, n } = B, { w, d } = q, H = q.hRdc, grand = w > 9 && H > 7, plan = grand ? n % 4 : [0, 3][n % 2]!, S = STYLES[B.F], og = B.F === 'plaine' || B.F === 'littoral' || B.F === 'montagne', vit = H > 5.2 ? (og ? 'vitrail_ogive' : 'vitrail') : 'vitrail', hv = vit === 'vitrail' ? 3 : 3.6, pl = B.F === 'desert', L: Corps[] = [], P: Pose[] = [], pente = clamp(S.pente * 1.15, 0.45, 1.05);
  const toit = (l: number, o: Partial<Corps['toit']> = {}): Partial<Corps['toit']> => pl ? { genre: 'terrasse', h: 0.7, debord: 0, rive: 0 } : { genre: 'pignon', faite: 'z', h: l / 2 * pente, debord: 0.32, rive: 0, ...o }, baies = (C: Corps, i: 1 | 3 | 0 | 2, u0: number, u1: number, v: number) => { const m = Math.max(1, Math.round((u1 - u0) / 3.7)), p = (u1 - u0) / m; for (let k = 0; k < m; k++) C.facades[i].ouvertures.push(percement(vit, u0 + (k + 0.5) * p, v)); }, v = clamp(H - hv - 1, 1.1, 2.6);
  const ab = plan === 2 ? 0 : grand ? 4.4 : 2.8, D = d - ab, z0 = -d / 2;
  if (plan === 2) { // croix latine : vaisseau, transept, chœur
    const a = w * 0.60, t = 6.4, p1 = d * 0.52, p3 = d - p1 - t, N = corps(B, 0, 0, z0 + p1 / 2, a, p1, etages(H, 9), toit(a)), T = corps(B, 1, 0, z0 + p1 + t / 2, w, t, etages(H, 9), toit(t, { faite: 'x', rive: 0.2 })), X = corps(B, 2, 0, z0 + p1 + t + p3 / 2, a * 0.92, p3, etages(H * 0.9, 9), toit(Math.min(a * 0.92, p3), { genre: 'croupe', faite: a * 0.92 > p3 ? 'x' : 'z', debord: 0.3 }));
    N.facades[0].mitoyen = N.facades[2].mitoyen = T.facades[0].mitoyen = T.facades[2].mitoyen = X.facades[0].mitoyen = true; for (const i of [1, 3] as const) { baies(N, i, -p1 / 2 + 0.4, p1 / 2 - 0.4, v); T.facades[i].ouvertures.push(H > 7 ? percement('rosace', 0, H - 3.4) : percement(vit, 0, v)); baies(X, i, -p3 / 2 + 0.3, p3 / 2 - 0.6, v * 0.8); } X.facades[2].ouvertures.push(percement(vit, 0, v * 0.8)); L.push(N, T, X); if (!pl) P.push(sur(T, 'croix_faitage', T.y + H + T.toit.h - 0.2, 0.9));
  } else {
    const cote = plan === 1 ? w * 0.22 : 0, a = w - 2 * cote - (plan === 3 ? 1.6 : 0), hb = 4.5, N = corps(B, 0, 0, z0 + D / 2, a, D, etages(H, 9), toit(a)); N.facades[0].mitoyen = true;
    const A = corps(B, 1, 0, z0 + D + ab / 2, a * 0.72, ab, etages(H * 0.78, 9), toit(Math.min(a * 0.72, ab), { genre: 'croupe', faite: a * 0.72 > ab ? 'x' : 'z', debord: 0.28 })); A.facades[0].mitoyen = true; for (const i of [1, 2, 3] as const) if (haut(A) > hv + 1.2) A.facades[i].ouvertures.push(percement(vit, 0, clamp(haut(A) - hv - 0.8, 0.9, 2)));
    L.push(N, A); if (grand && H * 0.78 + 3 < H + N.toit.h * 0.4) N.facades[2].ouvertures.push(percement('rosace', 0, H * 0.78 + A.toit.h * 0.2));
    if (plan === 1) for (const s of [-1, 1] as const) { const l = D - 1.2, K = corps(B, s > 0 ? 2 : 3, s * (a / 2 + cote / 2), z0 + D / 2 + 0.3, l, cote, [hb], pl ? { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 } : { genre: 'appentis', faite: 'x', h: Math.min(2.2, H - hb - 1), debord: 0.3, rive: 0.15 }, {}, -s * PI / 2); delete K.chaines; K.facades[2].mitoyen = true; const m = Math.round((l - 1) / 3.7), p = (l - 1) / m; for (let k = 0; k < m; k++) K.facades[0].ouvertures.push(percement('vitrail', -l / 2 + 0.5 + (k + 0.5) * p, 0.95)); L.push(K); }
    else for (const i of [1, 3] as const) baies(N, i, -D / 2 + 0.5, D / 2 - 0.5, v);
    if (plan === 3) { const m = Math.max(1, Math.round((D - 1) / 3.7)), p = (D - 1) / m; let k = 2; for (const s of [-1, 1] as const) for (let i = 0; i <= m; i++) { const z = z0 + 0.5 + i * p + (i ? i === m ? -0.35 : 0 : 0.35), K = corps(B, k++, s * (a / 2 + 0.38), z, 0.7, 0.76, [H * 0.66], { genre: 'appentis', faite: 'x', h: 0.7, debord: 0.06, rive: 0.05, couverture: S.toit[0] }, { murs: B.murs === 'bardage' ? 'bardage' : 'pierre' }, -s * PI / 2); delete K.chaines; K.facades[2].mitoyen = true; L.push(K); } }
    if (!pl) P.push({ ...sur(N, 'croix_faitage', N.y + H + N.toit.h - 0.15, 0.8), ...(() => { const [s, c] = sinCos(q.yaw), z = z0 + D - 0.2; return { x: q.x + z * s, z: q.z + z * c }; })() });
  }
  // le clocher bouche la façade : on entre par le flanc, à la place du premier vitrail
  const N = L[0]!; if (plan !== 1) { const f = N.facades[1].ouvertures, i = f.reduce((m, o, k) => (o.u < f[m]!.u ? k : m), 0), o = f[i]; const [sy, cy] = sinCos(N.yaw), e = N.w / 2 + 0.1; if (o && N.d > 7 && marches(B.t, { x: N.x + e * cy + o.u * sy, y: N.y, z: N.z - e * sy + o.u * cy, fx: cy, fz: -sy }) <= 8) { f[i] = percement('porte_ouverte', o.u, 0, { teinte: teinte('#6b4a31') }); N.visitable = true; } }
  return { corps: L, poses: P, portail: false };
}
function tracer(B: Base): Trace { return B.q.usage === 'eglise' ? nef(B) : B.genre === 'beffroi' || B.genre === 'horloge' ? beffroi(B) : B.genre === 'genoise' || B.genre === 'sel' ? tour(B) : clocher(B); }
const FUT = [0, PI / 4, PI / 2, 3 * PI / 4];
/** Volumes lointains, avant l'arrivée du plan détaillé. */
export function corpsRepere(q: Demande, t: Terrain): Corps[] {
  const B = base(q, t), o = O[B.genre]; if (!o) return tracer(B).corps; if (o.h < 5) return []; const r = 'rond' in o.pied ? o.pied.rond : 'bloc' in o.pied ? o.pied.bloc[0] : o.pied.ecart * 0.45, m = o.modele.startsWith('ruine') || o.modele.startsWith('oratoire');
  return m ? [] : [corps(B, 0, 0, 0, r * 1.7, r * 1.7, [o.h], { genre: 'terrasse', h: 0.5, debord: 0, rive: 0 }, { murs: o.teintes && B.genre !== 'cheminee' ? 'beton' : B.genre === 'cheminee' ? 'brique' : 'tole', teinte: teinte(o.teintes?.[0] ?? '#8b8f8e') })];
}
export function planRepere(q: Demande, t: Terrain): Plan {
  const [s, c] = sinCos(q.yaw), k = new Chantier(cadre(q.x - s * q.d / 2, 0, q.z - c * q.d / 2, s, c), t, q.id, 'maison', q.graine), P = k.plan, B = base(q, t), o = O[B.genre]; P.emprise = { x0: -q.w / 2 - 1, z0: -1.5, x1: q.w / 2 + 1, z1: q.d + 1 };
  if (o) { const r = rng(q.graine + 5), y = Math.min(B.y - 0.12, B.bas + 1.65), e = 0.96 + r() * 0.08, yaw = q.yaw + PI, h = o.h * e, [sn, cs] = sinCos(yaw), bloc = (x: number, z: number, hx: number, hz: number, hh: number, a = 0) => P.solides.push({ x: q.x + (x * cs + z * sn) * e, y: y + hh / 2 - 0.6, z: q.z + (-x * sn + z * cs) * e, hx: hx * e, hy: hh / 2 + 0.6, hz: hz * e, yaw: yaw + a, genre: 'mur' });
    P.objets.push({ modele: o.modele, x: q.x, y, z: q.z, yaw, usure: B.usure, ech: [e, e, e], ...(o.teintes ? { teinte: teinte(o.teintes[B.n % o.teintes.length]!) } : {}) }); const R = RUINES[o.modele];
    if (R) for (const [x, z, a, b, hh] of R) bloc(-x, z, a, b, hh); else if ('rond' in o.pied) for (const a of FUT) bloc(0, 0, o.pied.rond * 0.98, o.pied.rond * 0.406, h, a); else if ('bloc' in o.pied) bloc(0, 0, o.pied.bloc[0], o.pied.bloc[1], h); else for (const a of [-1, 1]) for (const b of [-1, 1]) bloc(a * o.pied.ecart, b * o.pied.ecart, o.pied.e, o.pied.e, Math.min(h, 5));
    for (const l of o.lampes ?? []) P.lampes.push({ x: q.x, y: y + l.y * e, z: q.z, portee: l.portee, c: l.c, toujours: true }); return P; }
  const T = tracer(B); T.corps.forEach((C, i) => finir(k, C, !i && !T.portail)); for (const p of T.poses) P.objets.push({ modele: p.modele, x: p.x, y: p.y, z: p.z, yaw: p.yaw, usure: B.usure, ...(p.ech ? { ech: p.ech } : {}), ...(p.teinte ? { teinte: p.teinte } : {}) });
  if (T.portail) for (const p of P.portes) if (p.w > 2 && p.y < B.y + 0.1) { p.w = 2.1; const n = Math.min(9, marches(t, p, 9)), pied = t.sol(p.x + p.fx * n * 0.32, p.z + p.fz * n * 0.32), yaw = atan2D(p.fx, p.fz); for (let i = 0; i < n; i++) { const u = 0.17 + i * 0.32, h = p.y - 0.17 * i, b = Math.min(p.y - 0.17 * n, pied) - 0.2, x = p.x + p.fx * u, z = p.z + p.fz * u; P.objets.push({ modele: 'marche', x, y: b, z, yaw, usure: B.usure, ech: [1.7, (h - b) / 0.17, 1] }); P.solides.push({ x, y: h - 0.3, z, hx: 1.44, hy: 0.3, hz: 0.17, yaw, genre: 'sol' }); } }
  P.portes = P.portes.filter((p) => p.y < B.y + 0.6);
  const N = T.corps[0]!, e = N.facades[1].ouvertures.find((v) => v.modele === 'porte_ouverte'); if (q.usage === 'eglise' && N.visitable && e) { const p = amenager(N, 'chapelle', 0, familleDe(q.biome, false), q.graine, N.d / 2 - N.ep + e.u + 0.8); P.pieces = [p]; P.lampes.push(...lampesSalle(p)); }
  return P;
}
