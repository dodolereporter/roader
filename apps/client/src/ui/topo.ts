/** Relief et itinéraires de la carte, calculés depuis packages/world : la carte montre exactement le terrain roulé. */
import { zoneContinent } from './continent.ts';
import { tint } from './teintes.ts';
import { actif, FERRY, flat, ground, nearestRoad, ROADS, type Road } from '@roader/world';

const D = flat('depart'), R = 4600;
/** Relevé fin autour du départ : le GPS s'en sert, et la carte de Rives. */
export const ZONE = actif ? { x0: Math.round(D.x - R), x1: Math.round(D.x + R), z0: Math.round(D.z - R), z1: Math.round(D.z + R), step: 28 } : { x0: -1900, x1: 1900, z0: -2100, z1: 3000, step: 14 };
const cote = (x: number, z: number) => ground(x, z).y;
/** Feuille entière : Rives, ou les 1 800 km du continent, avec assez d'océan à l'est et à l'ouest pour remplir un écran large. */
export const MAP = actif ? (() => { const n = actif.gen.atlas.n * 4096 / 2; return { x0: -n * 1.5 - actif.ox, x1: n * 1.5 - actif.ox, z0: -n - actif.oz, z1: n - actif.oz }; })() : ZONE;
const TILE = 400;
export interface Topo { shade: HTMLCanvasElement; /** clé "tx,tz" -> courbes en coordonnées monde (x, -z) */ tiles: Map<string, { fine: Path2D; bold: Path2D; deep: Path2D; shore: Path2D }> }
let cache: Promise<Topo> | null = null, done: Topo | null = null;
export const topoNow = () => done;
export const topo = () => (cache ??= build().then((t) => (done = t)));

/** Calcul étalé en tranches de 8 ms : la conduite n'est jamais interrompue. */
async function build(): Promise<Topo> {
  const { x0, x1, z0, z1, step } = ZONE, nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, H = actif ? await zoneContinent(x0, z0, nx, nz, step) : new Float32Array(nx * nz);
  let t = performance.now();
  const breathe = async () => { if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r, 4)); t = performance.now(); } };
  if (!actif) for (let k = 0; k < nz; k++) { for (let i = 0; i < nx; i++) H[k * nx + i] = cote(x0 + i * step, z0 + k * step); await breathe(); }
  const shade = document.createElement('canvas'); shade.width = nx; shade.height = nz;
  const c = shade.getContext('2d')!, img = c.createImageData(nx, nz);
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      const h = H[k * nx + i]!, dx = H[k * nx + Math.min(nx - 1, i + 1)]! - H[k * nx + Math.max(0, i - 1)]!, dz = H[Math.min(nz - 1, k + 1) * nx + i]! - H[Math.max(0, k - 1) * nx + i]!;
      const l = h < 0 ? 1 : Math.max(0.72, Math.min(1.1, 1 + (dx - dz) / (step * 2) * 0.34)), q = tint(h), o = ((nz - 1 - k) * nx + i) * 4; // lumière venant du nord-ouest
      img.data[o] = q[0]! * l; img.data[o + 1] = q[1]! * l; img.data[o + 2] = q[2]! * l; img.data[o + 3] = 255;
    }
    await breathe();
  }
  c.putImageData(img, 0, 0);
  const tiles: Topo['tiles'] = new Map();
  for (let k = 0; k < nz - 1; k++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = H[k * nx + i]!, b = H[k * nx + i + 1]!, d = H[(k + 1) * nx + i]!, e = H[(k + 1) * nx + i + 1]!, x = x0 + i * step, z = z0 + k * step;
      const lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e);
      for (let lv = Math.ceil(lo / 10) * 10; lv <= hi; lv += 10) {
        if (lv > 0 && lv % 20) continue;
        const p: number[] = [], cut = (u: number, v: number, ax: number, az: number, bx: number, bz: number) => { if (u < lv !== v < lv) { const s = (lv - u) / (v - u); p.push(ax + (bx - ax) * s, az + (bz - az) * s); } };
        cut(a, b, x, z, x + step, z); cut(b, e, x + step, z, x + step, z + step); cut(d, e, x, z + step, x + step, z + step); cut(a, d, x, z, x, z + step);
        if (p.length < 4) continue;
        const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
        let q = tiles.get(key); if (!q) tiles.set(key, q = { fine: new Path2D(), bold: new Path2D(), deep: new Path2D(), shore: new Path2D() });
        const path = lv === 0 ? q.shore : lv < 0 ? q.deep : lv % 100 === 0 ? q.bold : q.fine;
        for (let m = 0; m + 3 < p.length; m += 4) { path.moveTo(p[m]!, -p[m + 1]!); path.lineTo(p[m + 2]!, -p[m + 3]!); }
      }
    }
    await breathe();
  }
  return { shade, tiles };
}
export function visibleTiles(t: Topo, xa: number, xb: number, za: number, zb: number) {
  const out: { fine: Path2D; bold: Path2D; deep: Path2D; shore: Path2D }[] = [];
  for (let i = Math.floor(xa / TILE); i <= Math.floor(xb / TILE); i++) for (let k = Math.floor(za / TILE); k <= Math.floor(zb / TILE); k++) { const q = t.tiles.get(i + ',' + k); if (q) out.push(q); }
  return out;
}

// ---------------------------------------------------------------- tracés de route
export interface Stretch { road: Road; chunk: number; path: Path2D; tunnel: boolean }
export const CHUNK = 60; // échantillons de 2 m, soit 120 m
export const STRETCHES: Stretch[] = [];
for (const road of ROADS) for (let i = 0; i < road.samples.length - 1; i += CHUNK) {
  let path = new Path2D(), tun = road.samples[i]!.tunnel;
  const end = Math.min(i + CHUNK, road.samples.length - 1); path.moveTo(road.samples[i]!.x, -road.samples[i]!.z);
  for (let k = i + 1; k <= end; k++) {
    const q = road.samples[k]!; path.lineTo(q.x, -q.z);
    if (q.tunnel !== tun) { STRETCHES.push({ road, chunk: i / CHUNK, path, tunnel: tun }); path = new Path2D(); path.moveTo(q.x, -q.z); tun = q.tunnel; }
  }
  STRETCHES.push({ road, chunk: i / CHUNK, path, tunnel: tun });
}

// ---------------------------------------------------------------- mémoire des routes parcourues, propre à ce navigateur
const SEEN = 'roader.parcouru';
let seen: Set<string>;
try { seen = new Set(JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[]); } catch { seen = new Set(); }
export const isSeen = (k: string) => seen.has(k);
export function explore(x: number, z: number, places: { id: string; x: number; z: number; r: number }[]) {
  const add: string[] = [], n = nearestRoad(x, z, 20);
  if (n) add.push(n.road.id + ':' + Math.floor(n.sample.s / 2 / CHUNK));
  for (const f of places) if ((f.x - x) ** 2 + (f.z - z) ** 2 < (f.r + 60) ** 2) add.push('lieu:' + f.id);
  let news = false; for (const k of add) if (!seen.has(k)) { seen.add(k); news = true; }
  if (news) try { localStorage.setItem(SEEN, JSON.stringify([...seen])); } catch { /* stockage refusé : la mémoire dure le temps de la partie */ }
}

// ---------------------------------------------------------------- itinéraire
export interface Route { points: [number, number][]; /** numéro de la route de chaque point */ voies: number[]; meters: number; seconds: number; ferry: boolean; /** À vol d'oiseau entre la route et le repère. */ off: number; /** trajet long : ce qui reste après les points tracés, et par où il passe */ suite?: { m: number; points: [number, number][] } }
interface Node { x: number; z: number; to: { n: number; s: number; m: number; f?: boolean }[] }
const START: number[] = [], NODES: Node[] = [];
for (const r of ROADS) { START.push(NODES.length); for (const q of r.samples) NODES.push({ x: q.x, z: q.z, to: [] }); }
const kmh = (r: Road) => (r.surface === 'gravier' ? 24 : r.half < 3 ? 42 : 52);
const link = (a: number, b: number, m: number, s: number, f?: boolean) => { NODES[a]!.to.push({ n: b, m, s, f }); NODES[b]!.to.push({ n: a, m, s, f }); };
ROADS.forEach((r, i) => { for (let k = 0; k < r.samples.length - 1; k++) link(START[i]! + k, START[i]! + k + 1, 2, 7.2 / kmh(r)); });
ROADS.forEach((r, i) => {
  for (const k of [0, r.samples.length - 1]) ROADS.forEach((o, j) => {
    if (i === j) return;
    const e = r.samples[k]!; let bd = 48 ** 2, bi = -1;
    o.samples.forEach((q, m) => { const d = (q.x - e.x) ** 2 + (q.z - e.z) ** 2; if (d < bd) { bd = d; bi = m; } });
    if (bi >= 0) link(START[i]! + k, START[j]! + bi, Math.sqrt(bd), Math.sqrt(bd) / 4);
  });
});
{
  // chaque rive : le bout de sa route le plus proche de l'embarquement
  const w = ROADS.findIndex((r) => (actif ? r.id.endsWith(':quai') : r.id === 'quai')), e = ROADS.findIndex((r) => (actif ? r.id.endsWith(':embarcadere') : r.id === 'corniche')), bout = (i: number, p: { x: number; z: number }) => { const S = ROADS[i]!.samples, d = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z); return START[i]! + (d(S[0]!) < d(S[S.length - 1]!) ? 0 : S.length - 1); };
  if (w >= 0 && e >= 0 && FERRY.deckY > -300) { const m = Math.hypot(FERRY.east.x - FERRY.west.x, FERRY.east.z - FERRY.west.z); link(bout(w, FERRY.west), bout(e, FERRY.east), m, m / FERRY.speed + FERRY.dwell, true); }
}
const nodeAt = (x: number, z: number) => { let b = 0, bd = Infinity; NODES.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return { n: b, d: Math.sqrt(bd) }; };

/** Les deux bouts sont-ils sur le réseau de la région chargée au départ ? Sinon le trajet passe par le continent. */
export const danslaRegion = (...l: [number, number][]) => l.every((p) => nodeAt(...p).d < 150);
export function route(from: [number, number], to: [number, number], ferry: boolean, trailers: number): Route | null {
  const a = nodeAt(...from), b = nodeAt(...to), cost = new Float64Array(NODES.length).fill(Infinity), prev = new Int32Array(NODES.length).fill(-1), heap: [number, number][] = [[0, a.n]];
  cost[a.n] = 0;
  const pop = () => { const top = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m]!, heap[i]!]; i = m; } } return top; };
  const push = (v: [number, number]) => { heap.push(v); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[i], heap[p]] = [heap[p]!, heap[i]!]; i = p; } };
  while (heap.length) {
    const [c, n] = pop(); if (n === b.n) break; if (c > cost[n]!) continue;
    for (const e of NODES[n]!.to) { if (e.f && !ferry) continue; const v = c + e.s; if (v < cost[e.n]!) { cost[e.n] = v; prev[e.n] = n; push([v, e.n]); } }
  }
  if (!Number.isFinite(cost[b.n]!)) return null;
  const voie = (n: number) => { let i = START.length - 1; while (START[i]! > n) i--; return i; }, voies = [voie(b.n)], points: [number, number][] = [], end = NODES[b.n]!; let meters = 0, boat = false; points.push([end.x, end.z]);
  for (let n = b.n; prev[n]! >= 0; n = prev[n]!) { const p = prev[n]!, e = NODES[p]!.to.find((q) => q.n === n && (ferry || !q.f))!; meters += e.m; if (e.f) boat = true; points.push([NODES[p]!.x, NODES[p]!.z]); voies.push(voie(p)); }
  points.reverse(); voies.reverse();
  // un convoi long roule moins vite ; les bouts hors route se comptent au pas
  return { points, voies, meters: meters + a.d + b.d, seconds: cost[b.n]! * (1 + 0.07 * trailers) + a.d / 5 + (b.d > 25 ? b.d / 1.6 : b.d / 5), ferry: boat, off: b.d };
}
export const km = (m: number) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
export const mins = (s: number) => (s < 50 ? 'moins d’une minute' : s >= 5400 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : `${Math.max(1, Math.round(s / 60))} min`);
