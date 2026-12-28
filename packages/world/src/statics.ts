import { fbm, hash2, rng, smooth } from './noise.ts';
import { FERRY, FLATS, flat } from './places.ts';
import { ground, nearestRoad, ROADS } from './roads.ts';
import { SEED } from './terrain.ts';

/** Boîte orientée (lacet seul) : sert à la fois au rendu et aux collisions. */
export interface Box { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; mat: Mat; ghost?: boolean }
export type Mat = 'pierre' | 'creme' | 'ocre' | 'rose' | 'bois' | 'beton' | 'tole' | 'metal' | 'pave' | 'vert' | 'rouge' | 'blanc' | 'lumiere';
export interface House { id: string; x: number; y: number; z: number; yaw: number; w: number; d: number; h: number; wall: Mat; tower?: boolean; lit: boolean }
export interface Roof { x: number; y: number; z: number; yaw: number; w: number; d: number; h: number; mat: 'tuile' | 'tole' }
export interface Sign { x: number; y: number; z: number; yaw: number; w: number; h: number; text: string; sub?: string; bg: string; fg: string }

export const BOXES: Box[] = [], HOUSES: House[] = [], ROOFS: Roof[] = [], SIGNS: Sign[] = [], LAMPS: { x: number; y: number; z: number }[] = [];

/** Convertit un décalage local (x à droite, z devant) en coordonnées du monde. */
export function local(ox: number, oz: number, yaw: number, x: number, z: number): [number, number] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [ox + x * c + z * s, oz - x * s + z * c];
}
function box(ox: number, oy: number, oz: number, yaw: number, x: number, y: number, z: number, w: number, h: number, d: number, mat: Mat, ghost = false) {
  const [px, pz] = local(ox, oz, yaw, x, z);
  BOXES.push({ x: px, y: oy + y + h / 2, z: pz, hx: w / 2, hy: h / 2, hz: d / 2, yaw, mat, ghost });
}
const G = flat('garage'), P = flat('pension'), Q = flat('quai'), M = flat('motel'), S = flat('poste'), E = flat('est'), B = flat('belvedere'), D = flat('depart');

// --- Garage des Rives : halle traversante de 16 m, un convoi entre et ressort sans marche arrière
{
  const [x, z, y] = [G.x + 6, G.z, G.y], a = 0;
  box(x, y, z, a, -5, 0, 0, 0.35, 4.4, 16, 'pierre'); box(x, y, z, a, 5, 0, -5.5, 0.35, 4.4, 5, 'pierre'); box(x, y, z, a, 5, 0, 5.5, 0.35, 4.4, 5, 'pierre');
  box(x, y, z, a, 5, 3, 0, 0.35, 1.4, 6, 'pierre');
  for (const k of [-8, 8]) box(x, y, z, a, 0, 3.7, k, 10.35, 0.7, 0.35, 'bois');
  box(x, y, z, a, -4.3, 0, -4, 0.8, 0.95, 4, 'bois'); box(x, y, z, a, -4.55, 1.5, -4, 0.35, 0.08, 4, 'bois');
  box(x, y, z, a, 0, -0.42, 0, 10.4, 0.46, 16.4, 'beton');
  for (const [i, k] of [[0, -6], [-2.9, 0], [2.9, 0], [0, 6]] as const) box(x, y, z, a, i, 4.1, k, 1.4, 0.06, 0.12, 'lumiere', true); // hors de l'aplomb du pont élévateur (ponts.ts)
  ROOFS.push({ x, y: y + 4.4, z, yaw: a, w: 11.4, d: 17.4, h: 2.1, mat: 'tuile' });
  SIGNS.push({ x, y: y + 4.05, z: z - 8.2, yaw: 0, w: 4.2, h: 0.62, text: 'GARAGE DES RIVES', bg: '#d8c7a4', fg: '#8a3b23' },
    { x, y: y + 4.05, z: z + 8.2, yaw: Math.PI, w: 4.2, h: 0.62, text: 'GARAGE DES RIVES', bg: '#d8c7a4', fg: '#8a3b23' });
  // casse voisine : murets et bennes
  box(x, y, z, a, -16, 0, 12, 12, 1.1, 0.25, 'beton'); box(x, y, z, a, -22, 0, 4, 0.25, 1.1, 16, 'beton');
  SIGNS.push({ x: x - 16, y: y + 1.75, z: z + 11.8, yaw: 0, w: 3.4, h: 0.8, text: 'CASSE', sub: 'Démontez, emportez', bg: '#31443d', fg: '#e8d9b5' });
}
// --- Pension visitable au rez-de-chaussée
{
  const [x, z, y] = [P.x - 16, P.z - 8, P.y + 0.15], a = 0; // en retrait : au centre du replat, elle surplombait la route du quai
  box(x, y, z, a, 0, -1.4, 0, 9, 1.5, 7, 'beton');
  box(x, y, z, a, -4.4, 0, 0, 0.25, 6, 7, 'ocre'); box(x, y, z, a, 4.4, 0, 0, 0.25, 6, 7, 'ocre'); box(x, y, z, a, 0, 0, 3.4, 9, 6, 0.25, 'ocre');
  box(x, y, z, a, -2.7, 0, -3.4, 3.6, 2.4, 0.25, 'ocre'); box(x, y, z, a, 2.7, 0, -3.4, 3.6, 2.4, 0.25, 'ocre'); box(x, y, z, a, 0, 2.4, -3.4, 9, 3.6, 0.25, 'ocre');
  box(x, y, z, a, 0, 2.7, 0, 8.6, 0.2, 6.8, 'bois'); box(x, y, z, a, 0, 0, 1.2, 0.15, 2.7, 4.2, 'creme');
  ROOFS.push({ x, y: y + 6, z, yaw: a, w: 10, d: 8, h: 1.9, mat: 'tuile' });
  SIGNS.push({ x, y: y + 2.95, z: z - 3.56, yaw: 0, w: 2.8, h: 0.55, text: 'Pension du Lac', bg: '#f1e6cc', fg: '#2f5d50' });
}
// --- Motel du kilomètre 17 et son auvent
{
  const [x, z, y] = [M.x + 14, M.z, M.y], a = 0;
  box(x, y, z, a, 6, 0, 0, 5, 3, 22, 'rose'); ROOFS.push({ x: x + 6, y: y + 3, z, yaw: a, w: 6, d: 23, h: 1.1, mat: 'tole' });
  for (const k of [-9, -3, 3, 9]) box(x, y, z, a, 0.4, 0, k, 0.14, 2.7, 0.14, 'bois');
  box(x, y, z, a, 1.9, 2.7, 0, 3.6, 0.12, 20, 'tole');
  for (const k of [-6, 0, 6]) { box(x, y, z, a, 3.46, 0, k, 0.08, 2.1, 0.9, 'vert', true); box(x, y, z, a, 1.9, 2.62, k, 0.5, 0.06, 0.5, 'lumiere', true); }
  SIGNS.push({ x: x - 5, y: y + 3.3, z: z - 14, yaw: 0, w: 2.6, h: 1.1, text: 'MOTEL', sub: 'Chambres libres', bg: '#31443d', fg: '#f2b35d' },
    { x: x + 0.3, y: y + 1.5, z: z + 0.2, yaw: Math.PI / 2, w: 1.3, h: 0.4, text: 'Servez-vous', bg: '#efe0bd', fg: '#8a3b23' });
  box(x - 5, y, z - 14, 0, 0, 0, 0.1, 0.16, 2.8, 0.16, 'metal');
}
// --- Poste électrique
{
  const [x, z, y] = [S.x, S.z, S.y];
  box(x, y, z, 0, 8, 0, 2, 5, 3.4, 6, 'beton'); ROOFS.push({ x: x + 8, y: y + 3.4, z: z + 2, yaw: 0, w: 5.6, d: 6.6, h: 0.5, mat: 'tole' });
  for (const k of [-3, 1, 5]) { box(x, y, z, 0, -4, 0, k, 1.4, 1.9, 1.8, 'metal'); box(x, y, z, 0, -4, 1.9, k, 0.18, 1.1, 0.18, 'blanc'); }
  SIGNS.push({ x: x + 5.4, y: y + 2.4, z: z + 2, yaw: Math.PI / 2, w: 2.6, h: 0.7, text: 'POSTE 3', sub: 'Réserve de batteries', bg: '#d9b53a', fg: '#22252b' });
}
// --- Quais et rampes du bac
for (const [f, end, dir, name] of [[Q, FERRY.west, 1, 'Quai des Rives'], [E, FERRY.east, -1, 'Embarcadère de l’Est']] as const) {
  const from = f.x + dir * 34, to = end.x - dir * (FERRY.len / 2 + 0.25), len = Math.abs(to - from), mx = (from + to) / 2;
  BOXES.push({ x: mx, y: FERRY.deckY - 1.5, z: end.z, hx: len / 2 + 4, hy: 1.5, hz: 7, yaw: 0, mat: 'pave' });
  for (const k of [-6.6, 6.6]) for (let i = 0; i < 6; i++) BOXES.push({ x: from + dir * (4 + i * (len - 5) / 5), y: FERRY.deckY + 0.3, z: end.z + k, hx: 0.18, hy: 0.35, hz: 0.18, yaw: 0, mat: 'metal' });
  SIGNS.push({ x: from, y: f.y + 2.6, z: f.z + 9.5, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, w: 3, h: 0.8, text: name, sub: 'Bac · convois jusqu’à 25 m', bg: '#1f4e5f', fg: '#f0e6cf' });
  box(from, f.y, f.z + 9.6, 0, 0, 0, 0, 0.14, 2.3, 0.14, 'metal');
}
// hangar du quai, celui des images de référence
{
  const x = Q.x - 6, z = Q.z + 27, y = Q.y;
  box(x, y, z, 0, 0, 0, 4, 9, 3.6, 0.35, 'pierre'); box(x, y, z, 0, -4.4, 0, 0, 0.35, 3.6, 8, 'pierre'); box(x, y, z, 0, 4.4, 0, 0, 0.35, 3.6, 8, 'pierre');
  box(x, y, z, 0, -3, 0, -4, 3, 3.6, 0.35, 'pierre'); box(x, y, z, 0, 3, 0, -4, 3, 3.6, 0.35, 'pierre'); box(x, y, z, 0, 0, 2.7, -4, 3.2, 0.9, 0.35, 'pierre');
  ROOFS.push({ x, y: y + 3.6, z, yaw: 0, w: 10.4, d: 9.4, h: 1.9, mat: 'tuile' });
  SIGNS.push({ x, y: y + 3.15, z: z - 4.22, yaw: 0, w: 3, h: 0.7, text: 'LES RIVES', bg: '#c9bda4', fg: '#8a3b23' });
}
// aire de départ : auvent et table de pique-nique
{
  const [x, z, y] = [D.x - 16, D.z + 14, D.y];
  for (const i of [-3, 3]) for (const k of [-2, 2]) box(x, y, z, 0, i, 0, k, 0.16, 2.6, 0.16, 'bois');
  ROOFS.push({ x, y: y + 2.6, z, yaw: 0, w: 7.4, d: 5.4, h: 1.2, mat: 'tuile' });
  box(x, y, z, 0, 0, 0.7, 0, 2, 0.07, 0.8, 'bois'); box(x, y, z, 0, 0, 0, 0, 0.3, 0.7, 0.5, 'bois');
  SIGNS.push({ x: D.x - 8, y: y + 1.9, z: D.z - 20, yaw: 0, w: 2.6, h: 0.7, text: 'Aire des Tilleuls', bg: '#1f4e5f', fg: '#f0e6cf' });
  box(D.x - 8, y, D.z - 19.9, 0, 0, 0, 0, 0.12, 1.6, 0.12, 'metal');
}
{ // belvédère : muret et longue-vue
  box(B.x, B.y, B.z, 0, 10, 0, 0, 0.35, 0.8, 16, 'pierre'); box(B.x, B.y, B.z, 0, 9.2, 0, 0, 0.1, 1.2, 0.1, 'metal'); box(B.x, B.y, B.z, 0, 9.2, 1.2, 0, 0.7, 0.14, 0.16, 'metal');
  // portique bas de la piste, 2,1 m de hauteur libre
  const p = ROADS.find((r) => r.id === 'piste')!, s = p.samples[Math.floor(p.samples.length * 0.3)]!, a = Math.atan2(s.tx, s.tz);
  for (const k of [-2.5, 2.5]) box(s.x, s.y, s.z, a, k, -0.5, 0, 0.18, 2.8, 0.18, 'rouge');
  box(s.x, s.y, s.z, a, 0, 2.1, 0, 5.2, 0.18, 0.18, 'rouge');
  const [sx, sz] = local(s.x, s.z, a, 0, -0.14); SIGNS.push({ x: sx, y: s.y + 2.6, z: sz, yaw: a, w: 1.4, h: 0.5, text: '2,1 m', bg: '#f4f0e6', fg: '#b3261e' });
}

// --- Village : maisons à toits de tuiles entre la place haute et le lac
{
  const r = rng(SEED + 40), walls: Mat[] = ['creme', 'ocre', 'rose', 'pierre', 'creme'];
  const free = (x: number, z: number, rad: number) => {
    const n = nearestRoad(x, z, 24); if (n && n.dist < n.road.half + rad + 1.5) return false;
    for (const f of FLATS) { const k = f.id === 'quai' ? 38 : f.r * 0.8; if ((x - f.x) ** 2 + (z - f.z) ** 2 < (k + rad) ** 2) return false; }
    return HOUSES.every((h) => (h.x - x) ** 2 + (h.z - z) ** 2 > (rad + h.w * 0.62 + 2) ** 2);
  };
  const add = (x: number, z: number, w: number, d: number, h: number, tower = false) => {
    const e = ground(x, z).y; if (e < 1.5 || e > 60) return;
    let lo = e; for (const i of [-1, 1]) for (const k of [-1, 1]) lo = Math.min(lo, ground(x + i * w / 2, z + k * d / 2).y);
    if (e - lo > 4) return;
    const yaw = Math.round(r() * 3) * 0.12 - 0.18;
    HOUSES.push({ id: 'm' + HOUSES.length, x, y: lo - 0.3, z, yaw, w, d, h: h + e - lo, wall: tower ? 'pierre' : walls[Math.floor(r() * walls.length)]!, tower, lit: r() < 0.7 });
  };
  add(-352, -335, 7, 13, 7); add(-352, -324, 4.2, 4.2, 19, true);
  for (let k = 0; k < 900 && HOUSES.length < 46; k++) {
    const x = -620 + r() * 330, z = -470 + r() * 420, w = 7 + r() * 5, d = 7 + r() * 4;
    if (free(x, z, Math.max(w, d) * 0.62)) add(x, z, w, d, 5 + Math.floor(r() * 3) * 2.4);
  }
  for (const [cx, cz] of [[430, -330], [400, -60]] as const) for (let k = 0; k < 60; k++) { const x = cx + (r() - 0.5) * 120, z = cz + (r() - 0.5) * 120; if (free(x, z, 6)) add(x, z, 8, 7.5, 5.4); if (HOUSES.length > 60) break; }
  for (const h of HOUSES) { BOXES.push({ x: h.x, y: h.y + h.h / 2, z: h.z, hx: h.w / 2, hy: h.h / 2, hz: h.d / 2, yaw: h.yaw, mat: h.wall, ghost: false }); }
}
/** Les maisons fermées sont rendues à part (façades avec fenêtres). */
export const HOUSE_BOX_START = BOXES.length - HOUSES.length;

// --- Éclairage public le long de la traversée et des quais
for (const r of ROADS) for (let i = 8; i < r.samples.length; i += r.id === 'corniche' ? 14 : 11) {
  const q = r.samples[i]!; if (q.tunnel || r.surface !== 'asphalte') continue;
  if (q.x > -640 && q.x < -290 && q.z > -420 && q.z < -20) LAMPS.push({ x: q.x + q.tz * (r.half + 1.1), y: ground(q.x + q.tz * (r.half + 1.1), q.z - q.tx * (r.half + 1.1)).y, z: q.z - q.tx * (r.half + 1.1) });
}
for (const [x, z, y] of [[Q.x - 8, Q.z - 16, Q.y], [Q.x + 20, Q.z + 12, Q.y], [Q.x + 20, Q.z - 16, Q.y], [E.x, E.z + 16, E.y], [D.x - 22, D.z + 4, D.y], [M.x + 6, M.z + 14, M.y]] as const) LAMPS.push({ x, y, z });
for (let i = LAMPS.length - 1; i >= 0; i--) { const n = nearestRoad(LAMPS[i]!.x, LAMPS[i]!.z, 12); if (n && !n.sample.tunnel && n.dist < n.road.half + 0.4) LAMPS.splice(i, 1); } // jamais sur la chaussée d'une autre route
for (const l of LAMPS) BOXES.push({ x: l.x, y: l.y + 2.3, z: l.z, hx: 0.09, hy: 2.3, hz: 0.09, yaw: 0, mat: 'metal', ghost: false });

// --- Glissières côté vide
export interface Rail { road: number; from: number; to: number; side: 1 | -1 }
export const RAILS: Rail[] = [];
for (const r of ROADS) for (const side of [1, -1] as const) {
  let from = -1;
  for (let i = 0; i <= r.samples.length; i++) {
    const q = r.samples[i]; let need = false;
    if (q && !q.tunnel && i > 6 && i < r.samples.length - 6) {
      const o = r.half + 15, drop = q.y - ground(q.x + q.tz * o * side, q.z - q.tx * o * side).y;
      need = drop > 3.2;
      if (need) for (const h of ROADS) if (h !== r) { const n = h.samples; for (let k = 0; k < n.length; k += 3) if ((n[k]!.x - q.x) ** 2 + (n[k]!.z - q.z) ** 2 < 260) { need = false; break; } }
    }
    if (need && from < 0) from = i;
    if (!need && from >= 0) { if (i - from > 5) RAILS.push({ road: r.index, from, to: i - 1, side }); from = -1; }
  }
}

// --- Végétation
export interface Tree { x: number; y: number; z: number; s: number; yaw: number; kind: 0 | 1 | 2 } // sapin, feuillu, buisson
export const TREE_CELL = 128;
const treeCache = new Map<string, Tree[]>();
export function treesIn(cx: number, cz: number): Tree[] {
  const k = cx + ',' + cz, hit = treeCache.get(k); if (hit) return hit;
  const out: Tree[] = [], n = 15, st = TREE_CELL / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = cx * n + i, b = cz * n + j, h1 = hash2(a, b, SEED + 61);
    const x = cx * TREE_CELL + (i + h1) * st, z = cz * TREE_CELL + (j + hash2(a, b, SEED + 62)) * st;
    const dens = fbm(x / 170, z / 170, 3, SEED + 63), h2 = hash2(a, b, SEED + 64);
    if (h2 > smooth(0.3, 0.62, dens)) continue;
    const g = ground(x, z); if (g.y < 1.6 || g.y > 430 || g.road < 8.5) continue;
    if (FLATS.some((f) => (x - f.x) ** 2 + (z - f.z) ** 2 < (f.r + 3) ** 2)) continue;
    if (HOUSES.some((q) => (x - q.x) ** 2 + (z - q.z) ** 2 < (q.w + 1) ** 2)) continue;
    const sl = Math.abs(ground(x + 3, z).y - g.y) + Math.abs(ground(x, z + 3).y - g.y); if (sl > 5) continue;
    const h3 = hash2(a, b, SEED + 65), low = g.y < 90;
    out.push({ x, y: g.y - 0.15, z, s: 0.75 + h3 * 0.7, yaw: h1 * 6.28, kind: h3 < 0.22 ? 2 : low && hash2(a, b, SEED + 66) < 0.55 ? 1 : 0 });
  }
  if (treeCache.size > 600) treeCache.delete(treeCache.keys().next().value!);
  treeCache.set(k, out); return out;
}
export const PARKING = (() => { // places de l'aire de départ, côte à côte, face au nord
  const out: { x: number; z: number; y: number; yaw: number }[] = [];
  for (let i = 0; i < 12; i++) out.push({ x: D.x - 34 + (i % 6) * 5.2, z: D.z - 8 - Math.floor(i / 6) * 13, y: D.y, yaw: 0 });
  return out;
})();
/** Aires sûres pour les retrouvailles et le redressement. */
export const SAFE = [flat('depart'), flat('garage'), flat('quai'), flat('motel'), flat('est'), flat('col')];
