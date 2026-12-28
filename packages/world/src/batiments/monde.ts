/** Pont avec le générateur : seul fichier qui connaisse MondeGen. Lecture seule, rien n'est modifié chez lui. */
import type { MondeGen } from '../gen/monde.ts';
import type { Contexte } from './implantation.ts';
import type { Rect } from './types.ts';

/** Chaussée la plus proche, telle que les plans la demandent : la même pour le serveur, les objets et l'image. */
export const routeDe = (M: Pick<MondeGen, 'nearestRoad'>, x: number, z: number, max: number) => { const n = M.nearestRoad(x, z, max); return n && { id: n.road.id, dist: n.dist, demi: n.road.half, y: n.sample.y, tx: n.sample.tx, tz: n.sample.tz, x: n.sample.x, z: n.sample.z }; };
export function contexteGen(M: MondeGen): Contexte {
  return {
    sol: (x, z) => M.ground(x, z).y,
    route: (x, z, max) => routeDe(M, x, z, max),
    eau: (x, z) => M.eau(x, z)?.dist ?? 999,
    occupe: (x, z, r) => { const o: Rect[] = []; for (const c of M.cantonsDans(x - r - 60, z - r - 60, x + r + 60, z + r + 60)) { const D = M.decor(c.i, c.j); for (const b of D.batiments) if (Math.abs(b.x - x) < r + 40 && Math.abs(b.z - z) < r + 40) o.push({ x: b.x, z: b.z, yaw: b.yaw, w: b.w, d: b.d }); for (const p of D.places) if (Math.abs(p.x - x) < r + 40 && Math.abs(p.z - z) < r + 40) o.push({ x: p.x, z: p.z, yaw: p.yaw, w: 3.4, d: p.long }); for (const l of c.lieux) if (Math.abs(l.x - x) < r + 60 && Math.abs(l.z - z) < r + 60) o.push({ x: l.x, z: l.z, yaw: 0, w: l.r * 1.7, d: l.r * 1.7 }); } return o; },
  };
}
