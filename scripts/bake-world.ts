/**
 * Trace les routes par recherche de chemin pondérée (longueur, pente, eau), lisse, puis calcule un profil en long
 * dont la pente est bornée. Le résultat est figé dans roads.baked.json : une mise à jour du bruit ne déplace pas un garage.
 */
import { writeFileSync } from 'node:fs';
import { FLATS, ROAD_PLANS } from '../packages/world/src/places.ts';
import { GEN_VERSION, lakeDistance, SEED, withFlats, WORLD_ID } from '../packages/world/src/terrain.ts';

const G = 20, R = 2600, N = Math.floor((2 * R) / G) + 1;
const H = new Float32Array(N * N), W = new Uint8Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -R + i * G, z = -R + j * G; H[j * N + i] = withFlats(x, z); W[j * N + i] = H[j * N + i]! < 2 || lakeDistance(x, z) < 8 ? 1 : 0; }
const NB: [number, number][] = [];
for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { if (!a && !b) continue; const g = (x: number, y: number): number => (y ? g(y, x % y) : Math.abs(x)); if (g(a, b) === 1) NB.push([a, b]); }

function path(ax: number, az: number, bx: number, bz: number, grade: number, used: Set<number>): [number, number][] {
  const id = (x: number, z: number) => Math.round((z + R) / G) * N + Math.round((x + R) / G);
  const s = id(ax, az), t = id(bx, bz), dist = new Float64Array(N * N).fill(Infinity), prev = new Int32Array(N * N).fill(-1);
  const heap: [number, number][] = [[0, s]]; dist[s] = 0;
  const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
  const pop = () => { const r = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return r; };
  const tx = t % N, tz = Math.floor(t / N);
  while (heap.length) {
    const [, u] = pop(); if (u === t) break;
    const ux = u % N, uz = Math.floor(u / N), du = dist[u]!;
    const p = prev[u]!, pdx = p >= 0 ? ux - (p % N) : 0, pdz = p >= 0 ? uz - Math.floor(p / N) : 0, pl = Math.sqrt(pdx * pdx + pdz * pdz);
    for (const [a, b] of NB) {
      const vx = ux + a, vz = uz + b; if (vx < 0 || vz < 0 || vx >= N || vz >= N) continue;
      const v = vz * N + vx; if (W[v] && v !== t) continue;
      const l = Math.sqrt(a * a + b * b) * G, g = Math.abs(H[v]! - H[u]!) / l, ex = Math.max(0, g - grade * 0.8) / grade;
      let c = l * (1 + 0.5 * g / grade + 9 * ex * ex + 5 * ex);
      if (pl) { const cos = (a * pdx + b * pdz) / (pl * l / G); c += (1 - cos) * 45; if (cos < -0.3) c += 90; }
      if (used.has(v)) c += 80;
      const nd = du + c;
      if (nd < dist[v]!) { dist[v] = nd; prev[v] = u; const hx = (vx - tx) * G, hz = (vz - tz) * G; push([nd + Math.sqrt(hx * hx + hz * hz), v]); }
    }
  }
  const out: [number, number][] = [];
  for (let u = t; u >= 0; u = prev[u]!) { out.push([-R + (u % N) * G, -R + Math.floor(u / N) * G]); if (u === s) break; }
  out.reverse(); out[0] = [ax, az]; out[out.length - 1] = [bx, bz];
  return out;
}
function resample(p: [number, number, number][], step: number) {
  const out: [number, number, number][] = [p[0]!]; let acc = 0, next = step;
  for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, l = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
    while (l > 0 && next <= acc + l) { const t = (next - acc) / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]]); next += step; } acc += l; }
  const e = p[p.length - 1]!, q = out[out.length - 1]!; if (Math.sqrt((e[0] - q[0]) ** 2 + (e[1] - q[1]) ** 2) > step * 0.5) out.push(e); else out[out.length - 1] = e;
  return out;
}
/** Voie déjà tracée la plus proche, mesurée sur ses segments : distance, altitude et côté. */
function voisine(x: number, z: number) {
  let best: { id: string; d: number; y: number; cote: number; t: boolean } | null = null;
  for (const [id, p] of Object.entries(roads)) for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, dx = b[0]! - a[0]!, dz = b[1]! - a[1]!, t = Math.max(0, Math.min(1, ((x - a[0]!) * dx + (z - a[1]!) * dz) / (dx * dx + dz * dz || 1))), ex = x - a[0]! - dx * t, ez = z - a[1]! - dz * t, d = Math.hypot(ex, ez); if (!best || d < best.d) best = { id, d, y: a[2]! + (b[2]! - a[2]!) * t, cote: Math.sign(ex * dz - ez * dx), t: !!a[3] || !!b[3] }; }
  return best;
}
const roads: Record<string, number[][]> = {}, used = new Set<number>(), done: number[][] = [];
for (const plan of ROAD_PLANS) {
  let pts: [number, number, number][] = [];
  for (let i = 0; i < plan.via.length - 1; i++) {
    const a = plan.via[i]!, b = plan.via[i + 1]!;
    const seg = a.t || a.straight ? [[a.x, a.z], [b.x, b.z]] as [number, number][] : path(a.x, a.z, b.x, b.z, plan.maxGrade, used);
    for (const q of seg) pts.push([q[0], q[1], a.t ? 1 : 0]);
  }
  // un couloir déjà pris par une route coûte plus cher aux suivantes
  for (const q of resample(pts, G)) used.add(Math.round((q[1] + R) / G) * N + Math.round((q[0] + R) / G));
  pts = resample(pts, 12);
  for (let k = 0; k < 14; k++) { const c = pts.map((q) => [...q] as [number, number, number]); for (let i = 1; i < pts.length - 1; i++) if (!pts[i]![2] && !pts[i - 1]![2] && !pts[i + 1]![2]) { pts[i]![0] = (c[i - 1]![0] + 2 * c[i]![0] + c[i + 1]![0]) / 4; pts[i]![1] = (c[i - 1]![1] + 2 * c[i]![1] + c[i + 1]![1]) / 4; } }
  pts = resample(pts, 12);
  // rayon minimal : on relâche localement la courbe jusqu'à ce qu'un convoi puisse tourner
  const minR = plan.id === 'corniche' ? 20 : plan.id === 'piste' ? 11 : 16;
  const radius = (i: number) => { const a = pts[i - 1]!, b = pts[i]!, c = pts[i + 1]!, A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]), ar = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; return ar < 1e-6 ? 1e9 : (A * B * C) / 4 / ar; };
  for (let k = 0; k < 900; k++) {
    const hot = new Set<number>();
    for (let i = 1; i < pts.length - 1; i++) if (radius(i) < minR) for (let j = i - 3; j <= i + 3; j++) if (j > 0 && j < pts.length - 1 && !pts[j]![2] && !pts[j - 1]![2]) hot.add(j);
    if (!hot.size) break;
    const c = pts.map((q) => [...q] as [number, number, number]);
    for (const i of hot) for (const e of [0, 1] as const) pts[i]![e] = (c[i - 1]![e] + 2 * c[i]![e] + c[i + 1]![e]) / 4;
    if (k % 10 === 9) pts = resample(pts, 12);
  }
  // une route qui coupe une voie déjà tracée dès son départ commence sur cette voie : elle s'y raccorde au lieu de passer dessous
  for (let i = 0; i < 6; i++) { const c = voisine(pts[i]![0], pts[i]![1]), d = voisine(pts[i + 1]![0], pts[i + 1]![1]); if (i && c && d && c.id === d.id && c.cote * d.cote < 0 && c.d + d.d < 14) { const t = c.d / (c.d + d.d); pts = [[pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * t, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * t, 0], ...pts.slice(i + 1)]; break; } }
  let y = pts.map((q) => Math.max(2.5, withFlats(q[0], q[1])));
  // dans le tunnel, le profil relie les deux têtes
  for (let i = 1; i < pts.length; i++) if (pts[i]![2] && !pts[i - 1]![2]) { let j = i; while (pts[j]![2]) j++; const a = y[i - 1]!, b = y[j]!; for (let k = i; k < j; k++) y[k] = a + (b - a) * (k - i + 1) / (j - i + 1); }
  const pin = new Map<number, number>();
  pts.forEach((q, i) => { for (const f of FLATS) if (plan.via.some((v) => (v.x - f.x) ** 2 + (v.z - f.z) ** 2 < f.r * f.r) && (q[0] - f.x) ** 2 + (q[1] - f.z) ** 2 < f.r * f.r) pin.set(i, f.y + 0.05); });
  const join = (i: number) => { const q = pts[i]!; let bd = 26 * 26, by: number | null = null; for (const r of done) { const d = (r[0]! - q[0]) ** 2 + (r[1]! - q[1]) ** 2; if (d < bd) { bd = d; by = r[2]!; } } if (by !== null) pin.set(i, by); };
  join(0); join(pts.length - 1);
  // croisement ou tronc commun : même altitude que la voie déjà tracée, le relief n'a qu'une hauteur par point
  if (plan.id !== 'corniche') pts.forEach((q, i) => { const v = voisine(q[0], q[1]); if (v && v.d < 8 && !v.t) pin.set(i, v.y); });
  const L = 12 * plan.maxGrade;
  for (let k = 0; k < 400; k++) {
    for (const [i, v] of pin) y[i] = v;
    if (k < 30) { const c = [...y]; for (let i = 1; i < y.length - 1; i++) y[i] = (c[i - 1]! + 2 * c[i]! + c[i + 1]!) / 4; }
    else for (let i = 1; i < y.length; i++) { const d = y[i]! - y[i - 1]!, ex = Math.abs(d) - L; if (ex > 0) { const s = Math.sign(d) * ex, pa = pin.has(i - 1), pb = pin.has(i); if (!pa) y[i - 1]! += pb ? s : s / 2; if (!pb) y[i]! -= pa ? s : s / 2; } }
  }
  for (let k = 0; k < 4; k++) { const c = [...y]; for (let i = 1; i < y.length - 1; i++) if (!pin.has(i)) y[i] = (c[i - 1]! + 2 * c[i]! + c[i + 1]!) / 4; }
  y = y.map((v) => Math.max(2.2, v));
  let gmax = 0, cut = 0, fill = 0;
  for (let i = 1; i < y.length; i++) { gmax = Math.max(gmax, Math.abs(y[i]! - y[i - 1]!) / 12); const d = y[i]! - withFlats(pts[i]![0], pts[i]![1]); if (!pts[i]![2]) { cut = Math.max(cut, -d); fill = Math.max(fill, d); } }
  roads[plan.id] = pts.map((q, i) => [+q[0].toFixed(2), +q[1].toFixed(2), +y[i]!.toFixed(2), q[2]]);
  done.push(...roads[plan.id]!);
  console.log(plan.id.padEnd(14), `${(pts.length * 12 / 1000).toFixed(2)} km`, `pente max ${(gmax * 100).toFixed(1)} %`, `déblai ${cut.toFixed(0)} m`, `remblai ${fill.toFixed(0)} m`, `alt ${Math.min(...y).toFixed(0)}–${Math.max(...y).toFixed(0)} m`);
}
writeFileSync(process.env.SORTIE ?? new URL('../packages/world/src/roads.baked.json', import.meta.url), JSON.stringify({ world: WORLD_ID, version: GEN_VERSION, seed: SEED, roads }));
