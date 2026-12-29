/**
 * Formes communes au dessin et à la collision des ponts : axe lissé, appuis réels, voûtes. Rien n'est à un pas théorique, tout est calé
 * sur les piles et les culées de l'ouvrage. Mêmes règles que la génération : ni sinus ni hypot, seulement + - * / sqrt.
 */
import type { Box } from '../statics.ts';
import { hash2 } from '../noise.ts';
import { atan2D, sinCos } from './maths.ts';
import type { Ouvrage, Repere3 } from './ouvrages.ts';

/** Genres écrits mais pas encore validés en jeu : coupés partout, sauf si `__PONTS_TOUS__` est défini à l'essai (define de Vite, ou globalThis sous Node). */
const A_VALIDER = ['viaduc', 'chaussee', 'treillis', 'bois', 'ponceau', 'soutenement', 'corniche', 'suspendu', 'haubans', 'levant'];
declare const __PONTS_TOUS__: boolean | undefined;
/** Genres dessinés par le client (render/continent/ponts.ts) : leurs boîtes ne servent plus qu'à la collision. Les autres gardent leurs boîtes d'avant. */
export const DESSINES: ReadonlySet<string> = new Set(['pierre', 'beton', 'superieur', ...(typeof __PONTS_TOUS__ !== 'undefined' && __PONTS_TOUS__ ? A_VALIDER : [])]);
/** Cotes communes, en mètres depuis le dessus de la chaussée. */
export const PIERRE = { cle: 0.92, dalle: 0.1, trottoir: 0.08, parapet: 0.94, mur: 0.35, culee: 1.1, pilier: 1.42, retour: 3.4 } as const;

export interface Axe { long: number; en(s: number): Repere3; /** abscisse du point de l'axe le plus proche */ s(x: number, z: number): number }
/** Axe passant par les points de l'ouvrage, courbe entre eux d'après leurs tangentes : la corde de 8 m s'écarterait du ruban. */
export function axeDe(o: Pick<Ouvrage, 'axe'>): Axe {
  const A = o.axe, S = [0]; for (let k = 1; k < A.length; k++) { const dx = A[k]!.x - A[k - 1]!.x, dz = A[k]!.z - A[k - 1]!.z; S.push(S[k - 1]! + Math.sqrt(dx * dx + dz * dz)); } const n = A.length, long = S[n - 1]!;
  const pente = (k: number) => { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1); return (A[b]!.y - A[a]!.y) / (S[b]! - S[a]! || 1); };
  const en = (s: number): Repere3 => {
    let k = 0; while (k < n - 2 && S[k + 1]! < s) k++; const a = A[k]!, b = A[k + 1]!, l = S[k + 1]! - S[k]! || 1, t = (s - S[k]!) / l;
    if (t < 0 || t > 1) { const e = t < 0 ? a : b, d = t < 0 ? s : s - long, p = pente(t < 0 ? 0 : n - 1); return { x: e.x + e.tx * d, y: e.y + p * d, z: e.z + e.tz * d, tx: e.tx, tz: e.tz }; }
    const t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2, f = (p: number, q: number, m: number, w: number) => h0 * p + h1 * l * m + h2 * q + h3 * l * w; let tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t; const r = Math.sqrt(tx * tx + tz * tz) || 1; tx /= r; tz /= r;
    return { x: f(a.x, b.x, a.tx, b.tx), y: f(a.y, b.y, pente(k), pente(k + 1)), z: f(a.z, b.z, a.tz, b.tz), tx, tz };
  };
  const s = (x: number, z: number) => { let m = 1e18, r = 0; for (let k = 0; k < n; k++) { const a = A[k]!, dx = x - a.x, dz = z - a.z, d = dx * dx + dz * dz; if (d < m) { m = d; r = S[k]! + dx * a.tx + dz * a.tz; } } return Math.max(0, Math.min(long, r)); };
  return { long, en, s };
}
export interface Appui { s: number; /** terrain au pied */ sol: number; /** demi-épaisseur le long de la route */ e: number; pile: number }
export interface Voute { /** nus des appuis */ s0: number; s1: number; /** naissance et clé de l'intrados */ y0: number; y1: number }
/** Appuis dans l'ordre de la route : culée, piles réelles, culée. */
export function appuisDe(o: Ouvrage, A: Axe): Appui[] {
  if (o.genre === 'ponceau') return appuisPonceau(o, A);
  const p = o.piles.map((q, pile): Appui => ({ s: A.s(q.x, q.z), sol: q.y0 + 1.5, e: q.d / 2, pile })).sort((a, b) => a.s - b.s), c = PIERRE.culee / 2;
  return [{ s: c, sol: o.culees[0]!.sol, e: c, pile: -1 }, ...p, { s: A.long - c, sol: o.culees[1]!.sol, e: c, pile: -1 }];
}
/** Ponceau : mur plein percé d'arches là où passe l'eau, au milieu s'il est à sec. Les reins appartiennent aux culées. */
function appuisPonceau(o: Ouvrage, A: Axe): Appui[] {
  const L = A.long, h = Math.max(2, o.hauteur), e = 0.5, w = o.eaux ?? [L / 2, L / 2], besoin = w[1] - w[0] + 2.4, t0 = Math.max(2.4, Math.min(7, h * 1.7)), n = Math.max(1, Math.ceil((besoin + e * 2) / (t0 + e * 2))), t = Math.max(t0, (besoin - (n - 1) * e * 2) / n), l = n * t + (n - 1) * e * 2, d = Math.max(1.1, Math.min(L - 1.1 - l, (w[0] + w[1] - l) / 2)), f = Math.min(L - 1.1, d + l);
  const bas = Math.min(A.en(L / 2).y - h, o.culees[0]!.sol, o.culees[1]!.sol), P: Appui[] = [{ s: d / 2, sol: bas, e: d / 2, pile: -1 }]; for (let k = 1; k < n; k++) P.push({ s: d + k * t + (k * 2 - 1) * e, sol: bas, e, pile: -1 }); P.push({ s: (f + L) / 2, sol: bas, e: (L - f) / 2, pile: -1 }); return P;
}
/** Une voûte par travée : plein cintre si la hauteur le permet, anse surbaissée sinon. Contre une culée, elle se perd dans le talus. */
export function voutesDe(P: Appui[], A: Axe): Voute[] {
  const o: Voute[] = []; for (let k = 1; k < P.length; k++) { const a = P[k - 1]!, b = P[k]!, s0 = a.s + a.e, s1 = b.s + b.e * -1, r = (s1 - s0) / 2; if (r < 0.8) continue; const sol = a.pile < 0 && b.pile < 0 ? Math.min(a.sol, b.sol) : a.pile < 0 ? b.sol : b.pile < 0 ? a.sol : Math.max(a.sol, b.sol);
    const y1 = Math.min(A.en((s0 + s1) / 2).y, (A.en(s0).y + A.en(s1).y) / 2 + 0.3) - PIERRE.cle, f = Math.max(r * 0.3, Math.min(r, y1 - sol - 0.5)); o.push({ s0, s1, y0: y1 - f, y1 }); } return o;
}
/** Hauteur de l'intrados ; jamais à moins de 75 cm sous la chaussée, même en pente. */
export function intrados(v: Voute, s: number, chaussee: number): number { const r = (v.s1 - v.s0) / 2, u = (s - (v.s0 + v.s1) / 2) / r, q = 1 - u * u; return Math.min(v.y0 + (v.y1 - v.y0) * (q > 0 ? Math.sqrt(q) : 0), chaussee - 0.75); }

/** Volumes solides d'un pont de pierre : dalle, reins en gradins sous l'intrados, piles à avant-becs, parapets, piliers, murs en retour. */
export function solidesPierre(o: Ouvrage): (Box & { nu: true })[] {
  const A = axeDe(o), P = appuisDe(o, A), W = o.largeur / 2, half = W - 1.3, C = PIERRE, [B, bx] = boites(A);
  const n = Math.max(1, Math.floor(A.long / 6 + 0.5)); for (let k = 0; k < n; k++) { const s0 = (A.long * k) / n, s1 = (A.long * (k + 1)) / n, y = Math.min(A.en(s0).y, A.en(s1).y, A.en((s0 + s1) / 2).y); bx(s0, s1, 0, o.largeur, y - 0.75, y - C.dalle); for (const c of [1, -1]) { bx(s0, s1, c * (W - 0.15), C.mur, y - 0.35, y + C.parapet); trottoir(A, bx, s0, s1, c, half, 0.955, 0.35, C.trottoir); } }
  // reins : quatre gradins de chaque côté, dont l'arête touche l'intrados sans le dépasser
  for (const v of voutesDe(P, A)) { const r = (v.s1 - v.s0) / 2, T = [0, 0.05, 0.14, 0.3, 0.55]; for (let k = 0; k < 4; k++) for (const g of [0, 1]) { const u0 = T[k]! * r, u1 = T[k + 1]! * r, s0 = g ? v.s1 - u1 : v.s0 + u0, s1 = g ? v.s1 - u0 : v.s0 + u1, dedans = g ? s0 : s1, y = A.en(dedans).y; bx(s0, s1, 0, o.largeur, intrados(v, dedans, y), Math.min(A.en(s0).y, A.en(s1).y) - 0.7); } }
  for (const p of P) { const y = A.en(p.s).y - 0.7, y0 = p.sol - 1.5; bx(p.s - p.e, p.s + p.e, 0, o.largeur, Math.min(y0, y - 1.6), y, 0, p.e * 2); if (p.pile >= 0) { const c = p.e * 1.41421356, h = becDe(o, P, A, p); for (const g of [1, -1]) bx(p.s - 0.5, p.s + 0.5, g * W, c, y0, h, 0.785398163, c); } }
  for (const s of [0.3, A.long - 0.3]) { const y = A.en(s).y; for (const c of [1, -1]) bx(s - 0.3, s + 0.3, c * (W - 0.15), 0.6, y - 0.4, y + C.pilier, 0, 0.6); } retours(A, P, half, bx);
  return B;
}
/** Sommet d'un avant-bec : juste sous la naissance la plus basse des deux voûtes voisines. */
export function becDe(o: Ouvrage, P: Appui[], A: Axe, p: Appui): number { void o; const V = voutesDe(P, A).filter((v) => Math.abs(v.s0 - p.s - p.e) < 0.1 || Math.abs(v.s1 - p.s + p.e) < 0.1); return Math.max(p.sol + 0.8, Math.min(A.en(p.s).y - 1.6, ...V.map((v) => v.y0 + (v.y1 - v.y0) * 0.3))); }
/** Bout de glissière tenu par le dé d'about d'un pont : il reste à sa hauteur au lieu de plonger dans le sol. */
export interface Ancre { ancreDe?: true; ancreA?: true }
/** Tronçons de glissière à garder : ces ponts ont leur parapet ou leur garde-corps. */
export function sansParapet<T extends { route: string; from: number; to: number }>(rails: T[], O: Ouvrage[]): (T & Ancre)[] {
  let L: (T & Ancre)[] = rails; for (const o of O) { const tenu: boolean = BETON.has(o.genre); if (DESSINES.has(o.genre) && (tenu || o.genre === 'pierre' || o.genre === 'ponceau')) L = L.flatMap((g) => (g.route !== o.route || g.to <= o.de || g.from >= o.a ? [g] : [{ ...g, to: o.de, ...(tenu && { ancreA: true as const }) }, { ...g, from: o.a, ...(tenu && { ancreDe: true as const }) }].filter((e) => e.to - e.from > 3))); } return L;
}

const BETON: ReadonlySet<string> = new Set(['beton', 'superieur', 'viaduc', 'chaussee']);
/** Longueur du bout de trottoir qui descend en rampe jusqu'à la chaussée, pour une portion bordée longue de `l` mètres : ni roue ni pied n'y butent. */
export const rampeTrottoir = (l: number): number => Math.min(2, l / 3);
/** Cotes d'un pont de béton : poutres sous dalle, ou caisson pour un viaduc. Tout est dans le volume prévu par la génération (`epaisseur`, piles). */
export interface CotesBeton { caisson: boolean; /** sous-face de la dalle, dessous des poutres, dessous du chevêtre */ dalle: number; bas: number; chevetre: number; /** demi-largeur du bloc de poutres ou du bas du caisson */ poutres: number; /** positions des poutres */ rangs: number[]; /** un voile, ou des colonnes rondes */ colonnes: number[]; rayon: number; /** demi-largeur et demi-épaisseur du voile */ voile: number; ep: number; trottoir: number; garde: number }
export function cotesBeton(o: Ouvrage): CotesBeton {
  const W = o.largeur / 2, half = W - 1.3, caisson = o.genre === 'viaduc', bas = o.epaisseur + 0.35, m = o.axe[0]!, u = hash2(Math.floor(m.x), Math.floor(m.z), 5171), n = half > 4.2 ? 5 : half > 3.2 ? 4 : 3, poutres = caisson ? half * 0.62 : half * 0.86, p = o.piles[0], w = p ? p.w / 2 : half * 0.57;
  const rangs = caisson ? [] : Array.from({ length: n }, (_, k) => -poutres + (2 * poutres * k) / (n - 1)), ronds = !caisson && o.hauteur < 16 && u < 0.62; return { caisson, dalle: 0.46, bas, chevetre: bas + (caisson ? 0.5 : 0.95), poutres, rangs, colonnes: ronds ? (half > 3.6 && u < 0.3 ? [-w * 0.86, 0, w * 0.86] : [-w * 0.72, w * 0.72]) : [], rayon: 0.46, voile: caisson ? w * 0.62 : w * 0.8, ep: caisson ? 1.0 : 0.42, trottoir: 0.14, garde: 1.08 };
}
/** Volumes solides d'un pont de béton : dalle, poutres, chevêtres, colonnes ou voiles, garde-corps, culées et murs en retour. */
/** Portions d'un bord où courent trottoir et parapet : tout le pont, sauf devant une bretelle qui rejoint le tablier. */
export function portionsDe(o: Ouvrage, long: number, cote: 1 | -1): [number, number][] {
  let L: [number, number][] = [[0, long]]; for (const [c, a, b] of o.jours ?? []) if (c === cote) L = L.flatMap(([d, f]): [number, number][] => (b <= d || a >= f ? [[d, f]] : [[d, a], [b, f]])); return L.filter(([d, f]) => f - d > 6 || !o.jours);
}
export function solidesBeton(o: Ouvrage): (Box & { nu: true })[] {
  const A = axeDe(o), P = appuisDe(o, A), W = o.largeur / 2, half = W - 1.3, C = cotesBeton(o), [B, bx] = boites(A);
  const n = Math.max(1, Math.floor(A.long / 6 + 0.5)); for (let k = 0; k < n; k++) { const s0 = (A.long * k) / n, s1 = (A.long * (k + 1)) / n, y = Math.min(A.en(s0).y, A.en(s1).y, A.en((s0 + s1) / 2).y); bx(s0, s1, 0, o.largeur - 0.6, y - C.dalle, y - PIERRE.dalle); bx(s0, s1, 0, C.poutres * 2 + (C.caisson ? 0 : 0.5), y - C.bas, y - C.dalle + 0.05); for (const c of [1, -1] as const) for (const [d, f] of portionsDe(o, A.long, c)) { const r = rampeTrottoir(f - d), a = Math.max(s0, d + r), b = Math.min(s1, f - r), g0 = Math.max(s0, d), g1 = Math.min(s1, f); if (b - a > 0.05) trottoir(A, bx, a, b, c, half, 1.285, 0.4, C.trottoir, 0.06); if (g1 - g0 > 0.05) bx(g0, g1, c * (W - 0.12), 0.1, y, y + C.garde); } }
  // bouts en rampe : cinq marches de trois centimètres au plus, puis le dé qui reçoit la glissière
  for (const c of [1, -1] as const) for (const [e, d, l] of portionsDe(o, A.long, c).flatMap(([a, b]) => [[a, 1, rampeTrottoir(b - a) / 5], [b, -1, rampeTrottoir(b - a) / 5]] as const)) { for (let i = 0; i < 5; i++) { const a = e + d * l * i, b = a + d * l; trottoir(A, bx, Math.min(a, b), Math.max(a, b), c, half, 1.285, 0.4, (C.trottoir * (i + 0.5)) / 5); } const y = A.en(e + d * 0.24).y; bx(e + d * 0.1, e + d * 0.38, c * (half + 1.005), 0.77, y - 0.2, y + C.garde + 0.14, 0, 0.52); }
  for (const p of P) { if (p.pile < 0) { bx(p.s - p.e, p.s + p.e, 0, o.largeur, p.sol - 1.5, A.en(p.s).y - C.bas - 0.1, 0, p.e * 2); continue; } const y = A.en(p.s).y, y0 = p.sol - 1.5, t = y - C.bas - 0.12; bx(p.s - 0.5, p.s + 0.5, 0, C.poutres * 2 + 0.7, y - C.chevetre - 0.12, t, 0, 1.3);
    if (C.colonnes.length) for (const x of C.colonnes) bx(p.s - 0.5, p.s + 0.5, x, C.rayon * 1.8, y0, y - C.chevetre, 0, C.rayon * 1.8); else bx(p.s - 0.5, p.s + 0.5, 0, C.voile * 2, y0, y - C.chevetre, 0, C.ep * 2); }
  retours(A, P, half, bx); return B;
}
type Bx = (s0: number, s1: number, lat: number, w: number, y0: number, y1: number, plus?: number, e?: number) => void;
/** boîte entre deux abscisses, décalée de `lat` vers la droite */
function boites(A: Axe): [(Box & { nu: true })[], Bx] { const B: (Box & { nu: true })[] = []; return [B, (s0, s1, lat, w, y0, y1, plus = 0, e = 0) => { if (y1 - y0 < 0.03) return; const a = A.en(s0), b = A.en(s1), m = A.en((s0 + s1) / 2), dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz) || 1; B.push({ x: m.x + (dz / l) * lat, y: (y0 + y1) / 2, z: m.z - (dx / l) * lat, hx: w / 2, hy: (y1 - y0) / 2, hz: (e || l + 0.12) / 2, yaw: atan2D(dx / l, dz / l) + plus, mat: 'pierre', nu: true }); }]; }
/** Trottoir d'un tronçon : en virage, des boîtes plus courtes, pour que leur bord droit ne morde pas sur la chaussée (moins de 1,5 cm d'écart à la courbe) ; `pli` borne aussi leur dénivelé, elles sont à plat. */
function trottoir(A: Axe, bx: Bx, s0: number, s1: number, c: number, half: number, w: number, sous: number, haut: number, pli = 0) {
  const a = A.en(s0), b = A.en(s1), m = A.en((s0 + s1) / 2), l = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z)) || 1, f = Math.abs((m.x - a.x) * (b.z - a.z) - (m.z - a.z) * (b.x - a.x)) / l, n = Math.max(Math.min(4, Math.max(1, Math.ceil(Math.sqrt(f / 0.012)))), pli ? Math.min(8, Math.ceil(Math.abs(b.y - a.y) / pli)) : 1);
  for (let k = 0; k < n; k++) { const u = s0 + ((s1 - s0) * k) / n, v = s0 + ((s1 - s0) * (k + 1)) / n, y = Math.min(A.en(u).y, A.en(v).y, A.en((u + v) / 2).y); bx(u, v, c * (half + 0.015 + w / 2), w, y - sous, y + haut); }
}
/** Murs en retour des deux bouts, dessus en gradins sous la pente de l'accotement (chaussees.ts). */
function retours(A: Axe, P: Appui[], half: number, bx: Bx) { for (const [s, d] of [[0.3, -1], [A.long - 0.3, 1]] as const) { const q = A.en(s), sol = (d < 0 ? P[0]! : P[P.length - 1]!).sol, z = s + d * 0.55; for (const c of [1, -1]) for (const [d0, d1, h] of [[0, 1.3, 0.3], [1.3, 2.2, 0.65], [2.2, PIERRE.retour, 1.08]] as const) bx(z - 0.25, z + 0.25, c * (half + (d0 + d1) / 2), d1 - d0, Math.min(sol - 1.5, q.y - 2.5), q.y - h, 0, 0.5); } }

/** Pont métallique : nœuds du treillis, calés sur les appuis. `haut` : axe de la membrure supérieure au-dessus de la chaussée ; `x` : plan du treillis. */
export interface CotesFer { x: number; haut: number; ouvert: boolean; /** abscisses des nœuds, puis rang du premier nœud de chaque travée */ noeuds: number[]; travees: number[] }
export function cotesFer(o: Ouvrage, A: Axe, P: Appui[]): CotesFer {
  const ouvert = !o.gabarit, noeuds = [0.35], travees = [0], b = P.filter((p) => p.pile >= 0).map((p) => p.s).concat(A.long - 0.35); for (const f of b) { const d = noeuds[noeuds.length - 1]!, n = Math.max(2, 2 * Math.floor((f - d) / (ouvert ? 7 : 11) + 0.5)); for (let k = 1; k <= n; k++) noeuds.push(d + ((f - d) * k) / n); travees.push(noeuds.length - 1); }
  return { x: o.largeur / 2 - 0.15, haut: ouvert ? 1.8 : o.gabarit! + 0.42, ouvert, noeuds, travees };
}
/** Volumes solides d'un pont métallique ou d'un pont de bois : tablier, treillis ou garde-corps, piles, culées. */
export function solidesCharpente(o: Ouvrage): (Box & { nu: true })[] {
  const A = axeDe(o), P = appuisDe(o, A), W = o.largeur / 2, half = W - 1.3, bas = o.epaisseur + 0.35, fer = o.genre === 'treillis', [B, bx] = boites(A), haut = fer ? 0.12 : 0.05;
  const n = Math.max(1, Math.floor(A.long / 6 + 0.5)); for (let k = 0; k < n; k++) { const s0 = (A.long * k) / n, s1 = (A.long * (k + 1)) / n, y = Math.min(A.en(s0).y, A.en(s1).y, A.en((s0 + s1) / 2).y); bx(s0, s1, 0, o.largeur, y - bas, y - PIERRE.dalle); for (const c of [1, -1]) { trottoir(A, bx, s0, s1, c, half, 1.285, 0.4, haut); bx(s0, s1, c * (W - 0.15), fer ? 0.34 : 0.16, y, y + 1.08); } }
  if (fer) { const F = cotesFer(o, A, P), N = F.noeuds; for (let k = 0; k < N.length; k++) { const s = N[k]!, y = A.en(s).y, bout = k === 0 || k === N.length - 1; for (const c of [1, -1]) { if (!bout) bx(s - 0.5, s + 0.5, c * F.x, 0.32, y, y + F.haut, 0, 0.3); if (k && !(k === 1) && !bout) { const a = N[k - 1]!, y0 = Math.min(A.en(a).y, y); bx(a, s, c * F.x, 0.36, y0 + F.haut - 0.18, y0 + F.haut + 0.18); } } if (!F.ouvert && !bout) bx(s - 0.5, s + 0.5, 0, F.x * 2, y + F.haut - 0.12, y + F.haut + 0.14, 0, 0.3); } }
  for (const p of P) { const y = A.en(p.s).y, y0 = p.sol - 1.5; if (p.pile < 0) bx(p.s - p.e, p.s + p.e, 0, o.largeur, y0, y - bas - 0.1, 0, p.e * 2); else { const q = o.piles[p.pile]!; bx(p.s - 0.5, p.s + 0.5, 0, q.w, y0, y - bas - 0.08, 0, q.d); } }
  retours(A, P, half, bx); return B;
}

/** Un pan de mur continu, un nœud tous les deux mètres environ (y = dessus du couronnement). */
export interface Pan {
  axe: Repere3[]; /** bas des fondations, terrain au pied visible, largeur de la risberme derrière le mur */ bas: number[]; pied: number[]; fond: number[];
  /** côté visible (+1 : à droite de la route) */ face: 1 | -1; genre: 'contreforts' | 'cordons' | 'beton'; h: number; /** nœud, largeur, saillie, dessus */ appuis: { k: number; w: number; e: number; y1: number }[];
}
const styleMur = (o: Ouvrage): [Pan['genre'], number] => { const m = o.axe[0]!, h = hash2(Math.floor(m.x), Math.floor(m.z), 6203), r = o.route.startsWith('route:') ? 0.36 : 0.16; return [h < r ? 'beton' : h < r + 0.26 ? 'cordons' : 'contreforts', h]; };
/**
 * Tronçons successifs réunis ; un tronçon manquant (route voisine) coupe le mur. Un soutènement ne dépasse pas la terre qu'il retient :
 * le terrain remonte en talus derrière lui, le couronnement s'arrête à sa hauteur trois mètres en arrière, et les deux bouts descendent jusqu'au sol.
 */
export function pansDe(o: Ouvrage, sol: (x: number, z: number) => number): Pan[] {
  const [genre, h] = styleMur(o), aval = o.genre === 'corniche', face = ((aval ? 1 : -1) * (o.cote || 1)) as 1 | -1, L: Pan[] = [], b = genre === 'beton'; let M: Ouvrage['murs'] = [];
  const clore = () => {
    if (!M.length) return; const N: Repere3[] = [], Y: number[] = [], pt = (m: (typeof M)[number], d: number) => { const [tx, tz] = sinCos(m.yaw); N.push({ x: m.x + tx * d, y: m.y1, z: m.z + tz * d, tx, tz }); Y.push(m.y0); }, l = (M[0]!.long - 0.5) / 2; pt(M[0]!, -l); for (const m of M) pt(m, 0); pt(M[M.length - 1]!, l); M = [];
    const A = axeDe({ axe: N }), S = N.map((q) => A.s(q.x, q.z)), n = Math.max(3, Math.floor(A.long / 2 + 0.5)), axe: Repere3[] = [], bas: number[] = [], pied: number[] = [], fond: number[] = [], haut: number[] = [], bout = Math.min(7, A.long * 0.35);
    for (let i = 0, k = 0; i <= n; i++) { const s = (A.long * i) / n, q = A.en(s); while (k < S.length - 2 && S[k + 1]! < s) k++; const t = Math.max(0, Math.min(1, (s - S[k]!) / (S[k + 1]! - S[k]! || 1))), y0 = Y[k]! + (Y[k + 1]! - Y[k]!) * t, au = (d: number) => sol(q.x + q.tz * d * face, q.z - q.tx * d * face), p = Math.max(y0, Math.min(q.y - 0.1, au(0.65)));
      axe.push(q); bas.push(y0); pied.push(p); let y = aval ? q.y : Math.max(p + 0.45, Math.min(q.y, au(-3) + 0.25)); const e = Math.min(s, A.long - s) / bout; if (!aval && e < 1) y = p + 0.45 + (y - p - 0.45) * e; haut.push(y); }
    for (let i = 0; i <= n; i++) { const q = axe[i]!; q.y = aval || !i || i === n ? haut[i]! : (haut[i - 1]! + haut[i]! * 2 + haut[i + 1]!) / 4; let d = 0; if (!aval) for (d = 0.25; d < 3.2 && sol(q.x - q.tz * d * face, q.z + q.tx * d * face) < q.y - 0.1; d += 0.25); fond.push(d); }
    const appuis: Pan['appuis'] = []; if (genre !== 'cordons') for (let k = b ? 1 : 3; k < n; k += b ? 4 : 7) { const y = Math.min(axe[k - 1]!.y, axe[k]!.y, axe[k + 1]!.y); if (y - pied[k]! > (b ? 2 : 3.6)) appuis.push({ k, w: b ? 0.5 : 1, e: b ? 0.14 : 0.42, y1: y - (b ? 0.24 : 1.1) }); }
    L.push({ axe, bas, pied, fond, face, genre, h, appuis });
  };
  for (const m of o.murs) { const p = M[M.length - 1]; if (p) { const dx = m.x - p.x, dz = m.z - p.z; if (dx * dx + dz * dz > m.long * m.long * 1.7) clore(); } M.push(m); } clore(); return L;
}
/** Volumes solides d'un mur : le nu par tronçons d'égale hauteur, la risberme, les contreforts. */
export function solidesMur(o: Ouvrage): (Box & { nu: true })[] {
  const B: (Box & { nu: true })[] = []; for (const p of o.pans ?? []) {
    const f = p.face, X = p.axe, pose = (a: Repere3, c: Repere3, lat: number, w: number, y0: number, y1: number, e = 0) => { if (y1 - y0 < 0.05) return; const dx = c.x - a.x, dz = c.z - a.z, l = Math.sqrt(dx * dx + dz * dz) || 1; B.push({ x: (a.x + c.x) / 2 + (dz / l) * lat, y: (y0 + y1) / 2, z: (a.z + c.z) / 2 - (dx / l) * lat, hx: w / 2, hy: (y1 - y0) / 2, hz: (e || l + 0.1) / 2, yaw: atan2D(dx / l, dz / l), mat: 'pierre', nu: true }); };
    for (let i = 0; i < X.length - 1;) { let j = i + 1, lo = Math.min(X[i]!.y, X[j]!.y), hi = Math.max(X[i]!.y, X[j]!.y); while (j < X.length - 1 && j - i < 4 && Math.max(hi, X[j + 1]!.y) - Math.min(lo, X[j + 1]!.y) < 0.4) { j++; lo = Math.min(lo, X[j]!.y); hi = Math.max(hi, X[j]!.y); }
      let y0 = 1e9, d = 0; for (let k = i; k <= j; k++) { y0 = Math.min(y0, p.bas[k]!); d = Math.max(d, p.fond[k]!); } pose(X[i]!, X[j]!, 0, 0.5, y0, (lo + hi) / 2); if (d > 0.4) pose(X[i]!, X[j]!, -f * (0.2 + d / 2), d, lo - 0.7, lo - 0.05); i = j; }
    for (const c of p.appuis) pose(X[c.k - 1]!, X[c.k + 1]!, f * (0.25 + c.e / 2), c.e, p.bas[c.k]!, c.y1, c.w);
  } return B;
}

/** Le même ouvrage sans ses pylônes ni ses tours : ce que portent les piles courantes. */
export const sansPylones = (o: Ouvrage): Ouvrage => ({ ...o, piles: o.piles.filter((p) => p.role === 'pile') });
/** Volumes solides d'un grand ouvrage : son tablier, puis pylônes ou tours et leur entretoise haute. Câbles et haubans ne heurtent rien. */
export function solidesGrand(o: Ouvrage): (Box & { nu: true })[] {
  const nu = sansPylones(o), B = o.genre === 'haubans' ? solidesBeton(nu) : solidesCharpente({ ...nu, genre: 'treillis', gabarit: null }), P = o.piles.filter((p) => p.role !== 'pile'), bx = (x: number, z: number, w: number, d: number, y0: number, y1: number, yaw: number) => { B.push({ x, y: (y0 + y1) / 2, z, hx: w / 2, hy: (y1 - y0) / 2, hz: d / 2, yaw, mat: 'pierre', nu: true }); };
  for (const p of P) bx(p.x, p.z, p.w, p.d, p.y0, p.y1, p.yaw); const A = axeDe(o), T = P.map((p) => ({ p, s: A.s(p.x, p.z) })).sort((a, b) => a.s - b.s); for (let k = 0; k + 1 < T.length; k += 2) { const a = T[k]!.p, b = T[k + 1]!.p; bx((a.x + b.x) / 2, (a.z + b.z) / 2, o.largeur + 1, 1.4, a.y1 - (o.genre === 'levant' ? 1.6 : 2.2), a.y1 - (o.genre === 'levant' ? 0 : 1), a.yaw); } return B;
}
