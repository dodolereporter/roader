/** Un objet posé par terre se prend sans viser au centimètre : le regard qui passe tout près suffit, s'il ne s'arrête sur rien d'autre. */
import { itemSize, type ItemEnt, type Vec3 } from '@roader/content';

/** marge autour de l'objet, en mètres, à portée de bras ; elle rétrécit de près, où l'on vise bien */ const MARGE = 0.32;
/** Objet posé dehors le plus près du regard. `loin` : distance de ce que le regard touche, au-delà de quoi tout est caché. */
export function presDuRegard(items: Iterable<ItemEnt>, o: Vec3, d: Vec3, loin: number, portee: number): { item: ItemEnt; p: Vec3; dist: number } | null {
  let mieux: { item: ItemEnt; p: Vec3; dist: number } | null = null, note = 1;
  for (const item of items) {
    if (item.loc.at !== 'monde') continue; const q = item.loc.p, x = q[0] - o[0], z = q[2] - o[2]; if (Math.abs(x) > portee + 1 || Math.abs(z) > portee + 1) continue;
    const v = itemSize(item), y = q[1] + v[1] / 2 - o[1], t = x * d[0] + y * d[1] + z * d[2], r = Math.hypot(v[0], v[2]) / 2; if (t <= 0 || t - r > portee || t - r > loin + 0.1) continue;
    const e = Math.hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) / (r + MARGE * Math.min(1, t / 1.5)); if (e < note) { note = e; mieux = { item, p: [q[0], q[1] + v[1], q[2]], dist: Math.min(t, portee) }; }
  }
  return mieux;
}
