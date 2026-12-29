/**
 * Seul point de contact du serveur avec la géographie. Tout passe par une zone (point et rayon), jamais par une liste
 * mondiale : quand le monde sera généré par région, ce fichier sera le seul à changer.
 */
import type { Layout, ModuleSpec, Pose, Vec3 } from '@roader/content';
import { alongRoad, behind, yawOf, yawQuat } from '@roader/physics';
import { actif, barrePassage, BOXES, FERRY, FLATS, ground, lieuAutour, nearestRoad, niveauEau, PARKING, PONT, pontMonde, PONTS, RAILS, ROADS, SAFE, suiviPonts, surfaceY, GARAGES, type Flat, type Road } from '@roader/world';

export type { Flat };
/** Rectangle orienté au sol. */
export interface Emprise { x: number; z: number; hx: number; hz: number; yaw: number }
const d2 = (a: number, b: number, c: number, d: number) => (a - c) ** 2 + (b - d) ** 2;

const GRILLE = 32, cases = new Map<string, (Emprise & { bas: number; haut: number })[]>();
const colonnesDe = () => PONTS.flatMap((p) => [-1, 1].flatMap((i) => [-1, 1].map((k) => { const [x, y, z] = pontMonde(p, i * PONT.px, PONT.ph / 2, k * PONT.pz); return { x, y, z, hx: PONT.pc, hy: PONT.ph / 2, hz: PONT.pc, yaw: p.yaw, ghost: false }; })));
let colonnes = colonnesDe(), vues = suiviPonts.version;
/** Colonnes des ponts en service, refaites quand la région change. */
const poteaux = () => { if (vues !== suiviPonts.version) { vues = suiviPonts.version; colonnes = colonnesDe(); } return colonnes; };
/** Glissières du monde d'origine, qui ne sont pas dans BOXES ; celles du continent sont déjà dans `solides`. */
const glissieres = RAILS.flatMap((g) => { const r = ROADS[g.road]!, l: { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; ghost: boolean }[] = []; for (let i = g.from; i < g.to; i += 2) { const a = r.samples[i]!, b = r.samples[Math.min(i + 2, g.to)]!, o = (r.half + 0.75) * g.side, ax = a.x + a.tz * o, az = a.z - a.tx * o, bx = b.x + b.tz * o, bz = b.z - b.tx * o; l.push({ x: (ax + bx) / 2, y: (a.y + b.y) / 2 + 0.4, z: (az + bz) / 2, hx: 0.06, hy: 0.45, hz: Math.hypot(bx - ax, bz - az) / 2 + 0.05, yaw: Math.atan2(bx - ax, bz - az), ghost: false }); } return l; });
for (const b of [...BOXES, ...colonnes, ...glissieres]) if (!b.ghost) {
  const e = { x: b.x, z: b.z, hx: b.hx, hz: b.hz, yaw: b.yaw, bas: b.y - b.hy, haut: b.y + b.hy }, r = Math.hypot(b.hx, b.hz);
  for (let i = Math.floor((b.x - r) / GRILLE); i <= Math.floor((b.x + r) / GRILLE); i++) for (let k = Math.floor((b.z - r) / GRILLE); k <= Math.floor((b.z + r) / GRILLE); k++) { const c = i + ',' + k, a = cases.get(c); if (a) a.push(e); else cases.set(c, [e]); }
}
/** Constructions qui gênent un véhicule dont la base est à l'altitude `y`. */
export function obstacles(x: number, z: number, r: number, y: number, /** hauteur, par rapport à `y`, sous laquelle une construction ne gêne pas */ seuil = -0.5): Emprise[] {
  if (actif) return [...actif.solides(x, z, r), ...poteaux()].filter((b) => b.y + b.hy > y + seuil && b.y - b.hy < y + 3 && Math.hypot(b.x - x, b.z - z) < r + Math.hypot(b.hx, b.hz));
  const out = new Set<Emprise>();
  for (let i = Math.floor((x - r) / GRILLE); i <= Math.floor((x + r) / GRILLE); i++) for (let k = Math.floor((z - r) / GRILLE); k <= Math.floor((z + r) / GRILLE); k++)
    for (const e of cases.get(i + ',' + k) ?? []) if (e.haut > y + seuil && e.bas < y + 3) out.add(e);
  return [...out];
}
/** Murs et poteaux seulement : la dalle sur laquelle on est garé n'est pas un obstacle. */
export const murs = (x: number, z: number, r: number, y: number) => obstacles(x, z, r, y, 0.15);
export const lieu = (id: string): Flat | undefined => FLATS.find((f) => f.id === id);
export const lieuxAutour = (x: number, z: number, r: number) => FLATS.filter((f) => d2(x, z, f.x, f.z) < (f.r + r) ** 2);
export const dansLieu = (id: string, p: Vec3, marge = 0) => { const f = lieu(id); return !!f && d2(p[0], p[2], f.x, f.z) < (f.r + marge) ** 2 && Math.abs(p[1] - f.y) < 25; };
/** Aire protégée contenant le point. */
export const aireSure = (p: Vec3, marge = 0): Flat | null => SAFE.find((f) => d2(p[0], p[2], f.x, f.z) < (f.r + marge) ** 2 && Math.abs(p[1] - f.y) < 25) ?? null;
export const airesParDistance = (p: Vec3): Flat[] => [...SAFE, ...GARAGES.filter((f) => !SAFE.includes(f))].sort((a, b) => d2(p[0], p[2], a.x, a.z) - d2(p[0], p[2], b.x, b.z));
/** Place d'accès au bac depuis chaque rive. */
export const quais = (): Vec3[] => [[FERRY.west.x, FERRY.deckY, FERRY.west.z], [FERRY.east.x, FERRY.deckY, FERRY.east.z]];

// ---------------------------------------------------------------- emprises
export function emprise(p: Pose, s: ModuleSpec, marge = 0): Emprise { return { x: p.p[0], z: p.p[2], hx: s.wid / 2 + Math.max(0, s.fender) + marge, hz: s.len / 2 + marge, yaw: yawOf(p.q) }; }
/** Véhicule qui ferme une porte ou un portail. */
export const barre = (p: Pose, s: ModuleSpec): boolean => { const e = emprise(p, s); return barrePassage(e.x, p.p[1], e.z, e.yaw, e.hx, e.hz); };
/** Séparation des axes entre deux rectangles orientés. */
export function chevauche(a: Emprise, b: Emprise): boolean {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (Math.hypot(a.hx, a.hz) + Math.hypot(b.hx, b.hz)) ** 2) return false;
  const ax = [[Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)]] as const, bx = [[Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]] as const;
  for (const [x, z] of [...ax, ...bx]) {
    const ra = a.hx * Math.abs(ax[0][0] * x + ax[0][1] * z) + a.hz * Math.abs(ax[1][0] * x + ax[1][1] * z), rb = b.hx * Math.abs(bx[0][0] * x + bx[0][1] * z) + b.hz * Math.abs(bx[1][0] * x + bx[1][1] * z);
    if (Math.abs(dx * x + dz * z) > ra + rb) return false;
  }
  return true;
}
export interface Gabarit { spec: ModuleSpec; lay: Layout }
/** Poses d'un convoi en ligne droite. */
export function enLigne(tete: Pose, g: Gabarit[]): Pose[] { const out = [tete]; for (let i = 1; i < g.length; i++) out.push(behind(out[i - 1]!, g[i - 1]!.lay, g[i]!.lay)); return out; }
/** Un pont élévateur reste dégagé : on n'y dépose personne d'autorité, il sert à tout le monde. */
const reserve = (p: Pose, e: Emprise) => PONTS.some((q) => Math.abs(p.p[1] - q.y) < 4 && chevauche(e, { x: q.x, z: q.z, hx: PONT.hx, hz: PONT.hz, yaw: q.yaw }));
export const libre = (poses: Pose[], g: Gabarit[], autres: Emprise[], marge: number, /** faux : les collisions en service diront les murs */ murs = true) => poses.every((p, i) => {
  const e = emprise(p, g[i]!.spec, marge); return !reserve(p, e) && !autres.some((o) => chevauche(e, o)) && (!murs || !obstacles(e.x, e.z, 8, p.p[1]).some((o) => chevauche(e, o)));
});

/** Place libre pour tout un convoi dans une aire, au plus près de `vers`. */
export function placeDans(f: Flat, g: Gabarit[], autres: Emprise[], vers: [number, number] = [f.x, f.z], /** voir `libre` */ murs = true): Pose[] | null {
  if (f.id === 'depart') for (const k of [...PARKING].sort((a, b) => d2(a.x, a.z, ...vers) - d2(b.x, b.z, ...vers))) {
    const poses = enLigne({ p: [k.x, k.y + 0.04, k.z], q: yawQuat(k.yaw) }, g); if (poses.every((p) => d2(p.p[0], p.p[2], f.x, f.z) < f.r ** 2) && libre(poses, g, autres, 0.25, murs)) return poses;
  }
  const pts: [number, number][] = [], r = f.r - 4;
  for (let x = -r; x <= r; x += 4) for (let z = -r; z <= r; z += 4) if (x * x + z * z < r * r) pts.push([f.x + x, f.z + z]);
  pts.sort((a, b) => d2(...a, ...vers) - d2(...b, ...vers));
  const plat = new Map<string, boolean>(), bon = (x: number, z: number) => { const k = Math.round(x) + ',' + Math.round(z); let v = plat.get(k); if (v === undefined) { const n = nearestRoad(x, z, 10); v = Math.abs(ground(x, z).y - f.y) < 0.35 && (!n || n.dist > n.road.half + 1.6); plat.set(k, v); } return v; };
  for (const [x, z] of pts) for (let a = 0; a < 8; a++) {
    const poses = enLigne({ p: [x, f.y + 0.04, z], q: yawQuat(a * Math.PI / 4) }, g);
    if (!poses.every((p) => d2(p.p[0], p.p[2], f.x, f.z) < r * r) || !libre(poses, g, autres, 0.5, murs)) continue;
    if (poses.every((p, i) => { const e = emprise(p, g[i]!.spec), s = Math.sin(e.yaw) * e.hz, c = Math.cos(e.yaw) * e.hz; return bon(e.x, e.z) && bon(e.x + s, e.z + c) && bon(e.x - s, e.z - c); })) return poses;
  }
  return null;
}
/** Sur la chaussée, bord compris : `demi` ajoute la moitié de la largeur du véhicule. */
export const chaussee = (p: Vec3, demi = 0) => { const n = nearestRoad(p[0], p[2], 12); return !!n && Math.abs(n.sample.y - p[1]) < 3 && n.dist < n.road.half + demi; };
/** Sol au bord de la route : presque à la même hauteur, au sec, et pas sur une autre chaussée. */
const bordPlat = (r: Road, x: number, z: number, y: number, pente = 0.4) => { if (Math.abs(ground(x, z).y - y) > pente) return false; const e = niveauEau(x, z); if (e !== null && e > y - 0.3) return false; const n = nearestRoad(x, z, 12); return !n || n.dist > n.road.half - 0.3 || n.road === r && n.dist > r.half - 0.6; };
/** Accotement droit, plat et libre sur `long` mètres devant : de quoi s'y ranger en roulant. */
export function accotement(r: Road, s: number, dir: 1 | -1, long: number, demi: number, autres: Emprise[]): boolean {
  const at = (d: number) => r.samples[Math.round((s + dir * d) / 2)], a = at(0), b = at(long); if (!a || !b || a.tunnel || b.tunnel || a.tx * b.tx + a.tz * b.tz < 0.988) return false;
  for (let d = 4; d <= long; d += 4) { const q = at(d)!; if (q.tunnel) return false; for (const o of [r.half + 0.35, r.half + 0.35 + demi * 2]) if (!bordPlat(r, q.x + q.tz * o * dir, q.z - q.tx * o * dir, q.y)) return false; const o = r.half + 0.35 + demi, e: Emprise = { x: q.x + q.tz * o * dir, z: q.z - q.tx * o * dir, hx: demi + 0.2, hz: 2.2, yaw: Math.atan2(q.tx, q.tz) }; if (autres.some((k) => chevauche(e, k)) || murs(e.x, e.z, 4, q.y).some((k) => chevauche(e, k))) return false; }
  return true;
}
/** Convoi rangé hors de la chaussée, au plus près d'un point. */
/** Remet un convoi à la hauteur du sol réel, d'un bloc : faux si un coin n'a pas de sol, ou si un point resterait à plus de 50 cm du sien. */
export function caler(l: Pose[], g: Gabarit[], sol: (p: Vec3) => number | null): boolean {
  let lev = -1e9, fond = 1e9; for (const [i, q] of l.entries()) { const f = emprise(q, g[i]!.spec), c = Math.cos(f.yaw), t = Math.sin(f.yaw), fy = 2 * (q.q[1] * q.q[2] - q.q[0] * q.q[3]), raide = f.hz * fy / Math.sqrt(Math.max(0.1, 1 - fy * fy)); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]] as const) { const h = sol([q.p[0] + c * x * f.hx + t * z * f.hz, q.p[1] + z * raide, q.p[2] - t * x * f.hx + c * z * f.hz]); if (h === null) return false; const d = h - z * raide - q.p[1]; lev = Math.max(lev, d + 0.06); fond = Math.min(fond, d); } }
  if (lev - fond > 0.5) return false; for (const q of l) q.p[1] += lev; return true;
}
/** Convoi plié sur lui-même : deux véhicules l'un dans l'autre, ou un attelage de plus de 60°. */
export const replie = (l: Pose[], g: Gabarit[]) => l.some((a, i) => l.some((b, k) => k > i && (chevauche(emprise(a, g[i]!.spec, -0.2), emprise(b, g[k]!.spec, -0.2)) || k === i + 1 && Math.cos(yawOf(a.q) - yawOf(b.q)) < 0.5)));
/** Prépare les murs autour de ces places, un carré de 64 m par pas. */
function* murer(l: Pose[]): Generator<void, void> { if (!actif) return; const vus = new Set<string>(); for (const { p } of l) for (let i = Math.floor((p[0] - 20) / 64); i <= Math.floor((p[0] + 20) / 64); i++) for (let k = Math.floor((p[2] - 20) / 64); k <= Math.floor((p[2] + 20) / 64); k++) { const c = i + ',' + k; if (vus.has(c)) continue; vus.add(c); const t = performance.now(); actif.solides(i * 64 + 32, k * 64 + 32, 0); if (performance.now() - t > 0.5) yield; } }
export function* chercherAccotement(p: Vec3, g: Gabarit[], autres: Emprise[], loin = 240, /** dénivelé toléré avec la chaussée */ pente = 0.4, /** collisions réellement en place : troncs d'arbres compris, que `libre` ne connaît pas */ heurte?: (q: Pose, s: ModuleSpec) => boolean, /** dévers toléré d'une roue à l'autre, en pente (0,1 : 6°) */ devers = 9, /** pas de côté essayés, au-delà du bord */ ecarts: readonly number[] = [0], /** hauteur réelle sous les roues, là où les collisions sont en place : l'accotement descend, `ground` ne le dit pas */ sol?: (p: Vec3) => number | null): Generator<void, Pose[] | null> {
  const n = nearestRoad(p[0], p[2], 30); if (!n || Math.abs(n.sample.y - p[1]) > 12) return null; const r = n.road, long = g.reduce((a, q) => a + q.spec.len + 1.3, 0), large = Math.max(...g.map((q) => q.spec.wid / 2 + Math.max(0, q.spec.fender)));
  for (let e = 0; e <= loin; e += 6) for (const [sens, dir] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) for (const cote of ecarts) {
    yield;
    const s = n.sample.s + e * sens; if (!e && sens < 0 || (dir > 0 ? s < long + 4 || s > r.length - 6 : s > r.length - long - 4 || s < 6)) continue; const poses = alongRoad(r, s, dir, g.map((q) => q.lay), r.half + large + 0.35 + cote);
    if (replie(poses, g)) continue; const dy: number[] = [], fond: number[] = []; if (!poses.every((q, i) => { const f = emprise(q, g[i]!.spec), c = Math.cos(f.yaw), t = Math.sin(f.yaw); if (r.samples[Math.round(s / 2)]?.tunnel || chaussee(q.p, g[i]!.spec.wid / 2)) return false; const fy = 2 * (q.q[1] * q.q[2] - q.q[0] * q.q[3]), raide = f.hz * fy / Math.sqrt(Math.max(0.1, 1 - fy * fy)); let haut = -1e9, creux = 1e9, bord = 0; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]] as const) { const X = q.p[0] + c * x * f.hx + t * z * f.hz, Z = q.p[2] - t * x * f.hx + c * z * f.hz; if (!bordPlat(r, X, Z, q.p[1], pente)) return false; const h = sol?.([X, q.p[1], Z]) ?? ground(X, Z).y; haut = Math.max(haut, h - z * raide); creux = Math.min(creux, h - z * raide); bord += x * h; } if (Math.abs(bord) / (4 * f.hx) > devers) return false; dy.push(haut + 0.06 - q.p[1]); fond.push(creux - q.p[1]); return true; })) continue; const lev = Math.max(...dy); if (lev - Math.min(...fond) > (sol ? 0.5 : 0.9)) continue; for (const q of poses) q.p[1] += lev; const la = !!heurte; if (!la) yield* murer(poses); if (!libre(poses, g, autres, 0.3, !la) || heurte && poses.some((q, i) => heurte(q, g[i]!.spec)) || poses.some((q, i) => barre(q, g[i]!.spec))) continue;
    return poses;
  }
  return null;
}
const finir = <T>(q: Generator<void, T>): T => { for (;;) { const r = q.next(); if (r.done) return r.value; } };
/** La même recherche, d'une traite. */
export const placeAccotement = (...a: Parameters<typeof chercherAccotement>) => finir(chercherAccotement(...a));
/** Au bord, le plus à plat possible sans partir loin : 5° de dévers tout près, puis un peu plus, et n'importe quel bord seulement si rien d'autre n'existe. Au-delà de 84 m, les collisions ne sont pas en place : la pente réelle n'y est pas connue. */
export function* chercherBord(p: Vec3, g: Gabarit[], autres: Emprise[], sol: (p: Vec3) => number | null, heurte?: (q: Pose, s: ModuleSpec) => boolean): Generator<void, Pose[] | null> {
  const pres = [0, 1, 2, 2.8, 3.8, 5], large = [...pres, 6.5, 8], c = (loin: number, pente: number, devers: number, l: number[]) => chercherAccotement(p, g, autres, loin, pente, heurte, devers, l, sol);
  return (yield* c(48, 0.8, 0.09, pres)) ?? (yield* c(84, 1.3, 0.12, large)) ?? (yield* c(84, 1.8, 0.2, large)) ?? (yield* c(84, 1.8, 0.28, large)) ?? (yield* chercherAccotement(p, g, autres, 1200, 0.8, heurte));
}
export const placeBord = (...a: Parameters<typeof chercherBord>) => finir(chercherBord(...a));
/** Cour où faire venir un véhicule : l'aire ou le lieu où l'on est. */
export function courDe(p: Vec3): Flat | null { const a = aireSure(p, 60) ?? GARAGES.find((f) => d2(p[0], p[2], f.x, f.z) < (f.r + 40) ** 2) ?? null; if (a) return a; const l = lieuAutour(p, 40); return l && { id: l.id, label: l.label, x: l.p[0], z: l.p[2], y: surfaceY(l.p[0], l.p[2]), r: l.r, blend: 20 }; }
/** Nom d'un endroit, pour s'y retrouver sans carte. */
export function endroit(p: Vec3): string { const f = lieuxAutour(p[0], p[2], 20)[0]; if (f) return f.label; const ici = lieuAutour(p, 20); if (ici) return ici.label; const pres = lieuAutour(p, 1500); if (pres) return `Près de : ${pres.label}`; const n = nearestRoad(p[0], p[2], 40); return n?.road.label ? `Au bord de : ${n.road.label}` : 'En pleine nature'; }
/** Bord de route libre près d'un point, pour rejoindre un hôte en plein trajet. */
export function placeRoute(p: Vec3, g: Gabarit[], autres: Emprise[]): Pose[] | null {
  const n = nearestRoad(p[0], p[2], 60); if (!n || Math.abs(n.sample.y - p[1]) > 12) return null;
  const long = g.reduce((a, q) => a + q.spec.len + 1.3, 0);
  for (const e of [-16, 16 + long, -28, 28 + long, -44, 44 + long, -64, 64 + long, -90, 90 + long]) {
    const s = n.sample.s + e; if (s < long + 6 || s > n.road.length - 8) continue; if (n.road.samples[Math.round(s / 2)]?.tunnel) continue;
    const poses = alongRoad(n.road, s, 1, g.map((q) => q.lay), n.road.half * 0.55); if (libre(poses, g, autres, 0.4)) return poses;
  }
  return null;
}
