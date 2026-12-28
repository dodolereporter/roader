/** Zones du monde vues par le rendu et la physique : où l'herbe pousse, et tout ce qui est solide. */
import { fbm } from '../noise.ts';
import { solidesHabillage } from '../habillage.monde.ts';
import { revetAire } from './aires.ts';
import type { Plat } from './canton.ts';
import { solidesTunnel } from './tunnels.ts';
import { FICHES, type Biome, type Fiche } from './biomes.ts';
import type { MondeGen } from './monde.ts';
import { pt } from './relief.ts';
import { atan2D as atan, sinCos } from './maths.ts';

const HERBE: Record<Fiche['sol'], number> = { herbe: 1, terre: 0.6, aiguilles: 0.55, vase: 0.7, sable: 0.04, roche: 0.12, neige: 0.08, cendre: 0.12, sel: 0 };
const PAVES = new Set(['garage', 'motel', 'quai', 'embarcadere', 'port', 'poste', 'hangar', 'aire', 'place']);

/** Densité d'herbe admise, 0..1. Nulle sur les chaussées, les replats revêtus, la roche, dans l'eau et dans les murs. Prépare la zone une fois, puis répond vite. */
export function herbier(m: MondeGen, x0: number, z0: number, x1: number, z1: number): (x: number, z: number) => number {
  const cs = m.cantonsDans(x0, z0, x1, z1), murs: { x: number; z: number; s: number; c: number; a: number; b: number }[] = [], plats: Plat[] = [];
  for (const c of cs) { for (const f of c.plats) if (PAVES.has(f.id.slice(f.id.lastIndexOf(':') + 1)) && f.x > x0 - f.r && f.x < x1 + f.r && f.z > z0 - f.r && f.z < z1 + f.r) plats.push(f); const d = m.decor(c.i, c.j), v = (x: number, z: number, yaw: number, a: number, b: number) => { const e = a + b; if (x > x0 - e && x < x1 + e && z > z0 - e && z < z1 + e) { const [s, k] = sinCos(yaw); murs.push({ x, z, s, c: k, a: a + 0.25, b: b + 0.25 }); } }; for (const b of d.boxes) if (!b.ghost) v(b.x, b.z, b.yaw, b.hx, b.hz); for (const b of d.batiments) v(b.x, b.z, b.yaw, b.w / 2, b.d / 2); }
  return (x, z) => {
    for (const f of plats) if ((x - f.x) * (x - f.x) + (z - f.z) * (z - f.z) < f.r * f.r) { if (!f.aire) return 0; const a = f.aire, dx = x - f.x, dz = z - f.z; if (Math.abs(revetAire(a.p, dx * a.lz - dz * a.lx, dx * a.lx + dz * a.lz, fbm(x / 14, z / 14, 2, m.graine + 77) - 0.5)) > 0.35) return 0; } for (const b of murs) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.a && Math.abs(dx * b.s + dz * b.c) < b.b) return 0; }
    const c = m.cantonEn(x, z); if (c.index.bord(x, z, 1.6, (_, q) => !q.tunnel && !q.pont)) return 0; const y = m.ground(x, z).y, px = m.ground(x + 1.5, z).y - m.ground(x - 1.5, z).y, pz = m.ground(x, z + 1.5).y - m.ground(x, z - 1.5).y, p = Math.sqrt(px * px + pz * pz) / 3; if (p > 0.8) return 0;
    c.T.nat(x, z); if (pt.eau < 0.8) return 0; const f = FICHES[m.biome(x, z) as Biome], t = m.atlas.temperature(x, z, y); if (t < -1) return 0; return HERBE[f.sol] * Math.min(1, (0.8 - p) * 4) * Math.min(1, (t + 1) / 3);
  };
}
/** Tout ce qui est solide dans une zone, ouvrages, lampadaires, poteaux, glissières et têtes de tunnel compris. Rien de visible et d'aspect solide n'en est absent. */
export function solidesDans(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const o: number[] = [], s = m.statiquesDans(x0, z0, x1, z1); for (const b of s.boxes) if (!b.ghost) o.push(b.x, b.y, b.z, b.yaw, b.hx, b.hy, b.hz); for (const l of s.lamps) if (!/^lampe:ouvrage.*:(tunnel|tunnelcol|galerie):/.test(l.id)) o.push(l.x, l.y + 2.2, l.z, 0, 0.09, 2.2, 0.09);
  const g = glissieres(m, x0, z0, x1, z1); for (let k = 0; k < g.length; k += 5) o.push(g[k]!, g[k + 1]! + 0.4, g[k + 2]!, g[k + 3]!, 0.06, 0.45, g[k + 4]!); for (const v of solidesTunnel(m, x0, z0, x1, z1)) o.push(v); for (const v of solidesHabillage(m, x0, z0, x1, z1)) o.push(v); return o;
}
function glissieres(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const o: number[] = []; for (const { g, road } of m.glissieresDans(x0, z0, x1, z1)) for (let k = g.from; k < g.to; k += 2) { const a = road.samples[k]!, b = road.samples[Math.min(k + 2, g.to)]!, e = (road.half + 0.75) * g.side, ax = a.x + a.tz * e, az = a.z - a.tx * e, bx = b.x + b.tz * e, bz = b.z - b.tx * e, mx = (ax + bx) / 2, mz = (az + bz) / 2; if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue; const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz) || 1; o.push(mx, (a.y + b.y) / 2, mz, atan(dx / l, dz / l), l / 2 + 0.05); } return o;
}
