import { clamp, fbm, lerp, ridged, smooth } from './noise.ts';
import { FLATS } from './places.ts';

export const SEED = 11;
export const WORLD_ID = 'rives-01';
export const GEN_VERSION = 1;
export const WATER_Y = 0;

/** Axe du lac : x, z, demi-largeur. */
const LAKE: [number, number, number][] = [[-60, -2100, 90], [60, -1500, 260], [30, -800, 330], [0, -200, 290], [-40, 500, 330], [40, 1200, 300], [160, 1750, 140]];

export function lakeDistance(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < LAKE.length - 1; i++) {
    const [ax, az, ar] = LAKE[i]!, [bx, bz, br] = LAKE[i + 1]!;
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const ex = x - ax - dx * t, ez = z - az - dz * t;
    const d = Math.sqrt(ex * ex + ez * ez) - lerp(ar, br, t);
    if (d < best) best = d;
  }
  return best;
}

/** Relief brut, avant terrassement des routes. */
export function natural(x: number, z: number): number {
  const wob = (fbm(x / 210, z / 210, 3, SEED + 5) - 0.5) * 90;
  const sd = lakeDistance(x, z) + wob;
  if (sd < 0) { const d = -sd; return Math.max(-42, -0.35 * d - 0.002 * d * d) + 0.4; }
  // la bande habitée des Rives, à l'ouest, monte doucement
  const vx = (x + 480) / 330, vz = (z + 210) / 330, village = 1 - smooth(0.55, 1.25, Math.sqrt(vx * vx + vz * vz));
  const shore = 0.4 + (sd < 40 ? sd * 0.1 : 4 + (sd - 40) * 0.14);
  const m = smooth(30, 1050, sd) * (1 - 0.85 * village);
  const big = ridged(x / 1500 + 3.1, z / 1500 + 7.7, 5, SEED);
  const detail = (fbm(x / 95, z / 95, 4, SEED + 9) - 0.5) * 34 * smooth(20, 260, sd) * (1 - village);
  let h = shore + m * (40 + big * 560) + detail;
  // éperon rocheux traversé par le tunnel, à l'ouest du lac
  const sx = x + 640, sz = z - 930;
  const spur = (1 - smooth(60, 210, Math.abs(sz))) * (1 - smooth(260, 560, Math.abs(sx)));
  if (spur > 0) h += spur * (62 + 26 * fbm(x / 60, z / 60, 3, SEED + 21));
  // les plaines s'aplatissent très loin
  return h;
}

/** Relief avec replats aménagés (aires, quais, cour). */
export function withFlats(x: number, z: number): number {
  let h = natural(x, z);
  for (const f of FLATS) {
    const dx = x - f.x, dz = z - f.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < f.r + f.blend) h = lerp(f.y, h, smooth(f.r, f.r + f.blend, d));
  }
  return h;
}
