/**
 * Seul point de contact du serveur avec la géographie. Tout passe par une zone (point et rayon), jamais par une liste
 * mondiale : quand le monde sera généré par région, ce fichier sera le seul à changer.
 */
import type { Layout, ModuleSpec, Pose, Vec3 } from '@roader/content';
import { alongRoad, behind, yawOf, yawQuat } from '@roader/physics';
import { actif, BOXES, FERRY, FLATS, ground, nearestRoad, PARKING, PONT, pontMonde, PONTS, SAFE, suiviPonts, GARAGES, type Flat } from '@roader/world';

export type { Flat };
/** Rectangle orienté au sol. */
export interface Emprise { x: number; z: number; hx: number; hz: number; yaw: number }
const d2 = (a: number, b: number, c: number, d: number) => (a - c) ** 2 + (b - d) ** 2;

const GRILLE = 32, cases = new Map<string, (Emprise & { bas: number; haut: number })[]>();
const colonnesDe = () => PONTS.flatMap((p) => [-1, 1].flatMap((i) => [-1, 1].map((k) => { const [x, y, z] = pontMonde(p, i * PONT.px, PONT.ph / 2, k * PONT.pz); return { x, y, z, hx: PONT.pc, hy: PONT.ph / 2, hz: PONT.pc, yaw: p.yaw, ghost: false }; })));
let colonnes = colonnesDe(), vues = suiviPonts.version;
/** Colonnes des ponts en service, refaites quand la région change. */
const poteaux = () => { if (vues !== suiviPonts.version) { vues = suiviPonts.version; colonnes = colonnesDe(); } return colonnes; };
for (const b of [...BOXES, ...colonnes]) if (!b.ghost) {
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
const libre = (poses: Pose[], g: Gabarit[], autres: Emprise[], marge: number) => poses.every((p, i) => {
  const e = emprise(p, g[i]!.spec, marge); return !reserve(p, e) && !autres.some((o) => chevauche(e, o)) && !obstacles(e.x, e.z, 8, p.p[1]).some((o) => chevauche(e, o));
});

/** Place libre pour tout un convoi dans une aire, au plus près de `vers`. */
export function placeDans(f: Flat, g: Gabarit[], autres: Emprise[], vers: [number, number] = [f.x, f.z]): Pose[] | null {
  if (f.id === 'depart') for (const k of [...PARKING].sort((a, b) => d2(a.x, a.z, ...vers) - d2(b.x, b.z, ...vers))) {
    const poses = enLigne({ p: [k.x, k.y + 0.04, k.z], q: yawQuat(k.yaw) }, g); if (poses.every((p) => d2(p.p[0], p.p[2], f.x, f.z) < f.r ** 2) && libre(poses, g, autres, 0.25)) return poses;
  }
  const pts: [number, number][] = [], r = f.r - 4;
  for (let x = -r; x <= r; x += 4) for (let z = -r; z <= r; z += 4) if (x * x + z * z < r * r) pts.push([f.x + x, f.z + z]);
  pts.sort((a, b) => d2(...a, ...vers) - d2(...b, ...vers));
  const plat = new Map<string, boolean>(), bon = (x: number, z: number) => { const k = Math.round(x) + ',' + Math.round(z); let v = plat.get(k); if (v === undefined) { const n = nearestRoad(x, z, 10); v = Math.abs(ground(x, z).y - f.y) < 0.35 && (!n || n.dist > n.road.half + 1.6); plat.set(k, v); } return v; };
  for (const [x, z] of pts) for (let a = 0; a < 8; a++) {
    const poses = enLigne({ p: [x, f.y + 0.04, z], q: yawQuat(a * Math.PI / 4) }, g);
    if (!poses.every((p) => d2(p.p[0], p.p[2], f.x, f.z) < r * r) || !libre(poses, g, autres, 0.5)) continue;
    if (poses.every((p, i) => { const e = emprise(p, g[i]!.spec), s = Math.sin(e.yaw) * e.hz, c = Math.cos(e.yaw) * e.hz; return bon(e.x, e.z) && bon(e.x + s, e.z + c) && bon(e.x - s, e.z - c); })) return poses;
  }
  return null;
}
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
