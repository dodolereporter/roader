import baked from './roads.baked.json' with { type: 'json' };
import { clamp, lerp, smooth } from './noise.ts';
import { ROAD_PLANS } from './places.ts';
import { withFlats } from './terrain.ts';

export interface RoadSample { x: number; y: number; z: number; tx: number; tz: number; s: number; tunnel: boolean }
export interface Road { index: number; id: string; label: string; half: number; surface: 'asphalte' | 'gravier'; length: number; samples: RoadSample[]; /** 4 autoroute à 1 communale ; absente à Rives */ classe?: number }
export const STEP = 2;
type BakedPoint = [number, number, number, number];

function cr(a: number, b: number, c: number, d: number, t: number) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}
function build(index: number): Road {
  const plan = ROAD_PLANS[index]!, pts = (baked.roads as unknown as Record<string, BakedPoint[]>)[plan.id]!;
  const dense: { x: number; y: number; z: number; t: boolean }[] = [];
  const P = (i: number) => pts[clamp(i, 0, pts.length - 1)]!;
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 8; k++) {
    const t = k / 8, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    dense.push({ x: cr(a[0], b[0], c[0], d[0], t), z: cr(a[1], b[1], c[1], d[1], t), y: cr(a[2], b[2], c[2], d[2], t), t: b[3] === 1 && c[3] === 1 });
  }
  const e = pts[pts.length - 1]!; dense.push({ x: e[0], z: e[1], y: e[2], t: false });
  const samples: RoadSample[] = [];
  let acc = 0, next = 0;
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i]!, b = dense[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz);
    while (next <= acc + l && l > 1e-9) {
      const t = (next - acc) / l;
      samples.push({ x: a.x + dx * t, z: a.z + dz * t, y: lerp(a.y, b.y, t), tx: dx / l, tz: dz / l, s: next, tunnel: a.t });
      next += STEP;
    }
    acc += l;
  }
  // tangentes lissées : le ruban reste continu dans les lacets
  const raw = samples.map((q) => [q.tx, q.tz] as const);
  samples.forEach((q, i) => {
    let x = 0, z = 0;
    for (let k = -2; k <= 2; k++) { const r = raw[clamp(i + k, 0, raw.length - 1)]!; x += r[0]; z += r[1]; }
    const l = Math.sqrt(x * x + z * z) || 1; q.tx = x / l; q.tz = z / l;
  });
  return { index, id: plan.id, label: plan.label, half: plan.half, surface: plan.surface, length: (samples.length - 1) * STEP, samples };
}
export const ROADS: Road[] = ROAD_PLANS.map((_, i) => build(i));
/** Une tête de tunnel recule jusqu'à une couverture suffisante : sinon le terrain naturel coupe le gabarit et barre la route. */
const COVER = 6.6;
for (const r of ROADS) {
  const thin = (q: RoadSample) => [-1, -0.5, 0, 0.5, 1].some((k) => { const o = k * (r.half + 2.4); return withFlats(q.x + q.tz * o, q.z - q.tx * o) - q.y < COVER; });
  for (const dir of [1, -1]) for (let i = dir > 0 ? 0 : r.samples.length - 1, cut = true; r.samples[i]; i += dir) {
    const q = r.samples[i]!; if (!q.tunnel) { cut = true; continue; }
    if (cut && thin(q)) q.tunnel = false; else cut = false;
  }
}

const CELL = 32, CORRIDOR = 6, REACH = 58;
const grid = new Map<number, { r: Road; i: number }[]>();
const key = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);
for (const r of ROADS) r.samples.forEach((q, i) => {
  const k = key(Math.floor(q.x / CELL), Math.floor(q.z / CELL)), a = grid.get(k);
  if (a) a.push({ r, i }); else grid.set(k, [{ r, i }]);
});

export interface NearRoad { road: Road; sample: RoadSample; dist: number; side: number }
export function nearestRoad(x: number, z: number, max = 40): NearRoad | null {
  const n = Math.ceil(max / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  let best: NearRoad | null = null, bd = max * max;
  for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) for (const e of grid.get(key(cx + i, cz + k)) ?? []) {
    const q = e.r.samples[e.i]!, dx = x - q.x, dz = z - q.z, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = { road: e.r, sample: q, dist: 0, side: dx * q.tz - dz * q.tx }; }
  }
  if (best) best.dist = Math.sqrt(bd);
  return best;
}

export interface Ground { y: number; /** 1 = couloir à ciel ouvert, 2 = couloir au-dessus d'un tunnel, 0 = libre. */ zone: 0 | 1 | 2; road: number }
const legs = new Map<number, { d: number; r: Road; q: RoadSample }>();
/** Terrain terrassé : c'est cette surface que l'on voit et que l'on touche. */
export function ground(x: number, z: number): Ground {
  const nat = withFlats(x, z);
  const n = Math.ceil(REACH / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  legs.clear();
  let near: { d: number; r: Road; q: RoadSample } | null = null;
  for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
    const cell = grid.get(key(cx + i, cz + k));
    if (cell) for (const e of cell) {
      const q = e.r.samples[e.i]!, dx = x - q.x, dz = z - q.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > REACH) continue;
      const lk = e.r.index * 1000 + Math.floor(q.s / 120), l = legs.get(lk);
      if (!l || d < l.d) legs.set(lk, { d, r: e.r, q });
      if (!near || d < near.d) near = { d, r: e.r, q };
    }
  }
  if (!near) return { y: nat, zone: 0, road: 1e9 };
  if (near.q.tunnel) return { y: nat, zone: near.d < 10 ? 2 : 0, road: near.d };
  let sw = 0, sy = 0, m = 0;
  for (const l of legs.values()) {
    if (l.q.tunnel) continue;
    const y = l.q.y - 0.32, edge = l.r.half + CORRIDOR, blend = clamp(Math.abs(nat - y) * 1.5, 8, REACH - edge);
    const w = 1 - smooth(edge, edge + blend, l.d);
    if (w <= 0) continue;
    const k = w / ((l.d * l.d + 0.5) * (l.d * l.d + 0.5));
    sw += k; sy += k * y; if (w > m) m = w;
  }
  return { y: sw > 0 ? lerp(nat, sy / sw, m) : nat, zone: near.d < 10 ? 1 : 0, road: near.d };
}
/** Altitude carrossable : dessus du ruban sur la route, terrain ailleurs. */
export function surfaceY(x: number, z: number): number {
  const g = ground(x, z), r = nearestRoad(x, z, 8);
  return r && r.dist < r.road.half && !r.sample.tunnel ? Math.max(g.y, r.sample.y) : g.y;
}
export const roadAt = (id: string) => ROADS.find((r) => r.id === id)!;
