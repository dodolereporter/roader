/** Pose dehors, à la place exacte : même vérification sur l'écran du joueur et au serveur. */
import { itemDef, itemSize, planDe, type ItemEnt, type ModuleSpec, type Pose, type Vec3 } from '@roader/content';
import { mord, type Boite } from './aligner.ts';
import { RAPIER, yawOf, yawQuat, type Sim } from './sim.ts';

export type Rectangle = Pick<Boite, 'x' | 'z' | 'yaw' | 'hx' | 'hz'>;
/** Place occupée par un véhicule, rétrécie de 5 cm : un objet peut se serrer contre lui. */
export const placeVehicule = (p: Pose, s: ModuleSpec): Rectangle => ({ x: p.p[0], z: p.p[2], hx: s.wid / 2 + Math.max(0, s.fender) - 0.05, hz: s.len / 2 - 0.05, yaw: yawOf(p.q) });
export const boiteDe = (i: ItemEnt): Boite | null => { if (i.loc.at !== 'monde' && i.loc.at !== 'module') return null; const s = itemSize(i), l = i.loc; return { id: i.id, x: l.p[0], z: l.p[2], yaw: l.yaw, hx: s[0] / 2, hz: s[2] / 2, y0: l.p[1], y1: l.p[1] + s[1] }; };
/** Recouvrement toléré entre deux objets : l'arrondi du calcul, rien de visible. */
const JEU = 0.004;
/** `p[1]` est la hauteur visée ; la place rendue repose sur le sol ou sur le meuble visé. Rien n'est décalé : c'est libre ici, ou ça ne l'est pas. */
export function poserDehors(sim: Sim, i: ItemEnt, p: Vec3, yaw: number, objets: Iterable<ItemEnt>, vehicules: Iterable<Rectangle>): { p: Vec3 } | { non: string } {
  if (![...p, yaw].every(Number.isFinite)) return { non: 'Position invalide' };
  const h = sim.rayon([p[0], p[1] + 0.5, p[2]], [0, -1, 0], 2.1); if (!h) return { non: 'Il n’y a pas de sol ici' }; const s = itemSize(i), moi: Rectangle = { x: p[0], z: p[2], yaw, hx: s[0] / 2, hz: s[2] / 2 }; let y = p[1] + 0.5 - h.t; const pris: [ItemEnt, number, number][] = [];
  for (const q of objets) { if (q.id === i.id || q.loc.at !== 'monde' || Math.abs(q.loc.p[0] - p[0]) > 6 || Math.abs(q.loc.p[2] - p[2]) > 6) continue; const b = boiteDe(q)!; if (!mord(moi, b, JEU)) continue; const plan = q.loc.p[1] + planDe(q); if (itemDef(q.def).surface && Math.abs(p[1] - plan) < 0.12) y = Math.max(y, plan); else pris.push([q, b.y0, b.y1]); }
  for (const [q, y0, y1] of pris) if (y < y1 - 0.02 && y + s[1] > y0 + 0.02) return { non: `${itemDef(q.def).label} gêne` };
  if (s[1] > 0.2) for (const v of vehicules) if (mord(moi, v, 0)) return { non: 'Un véhicule gêne' };
  // un dénivelé de quelques centimètres sous l'objet n'est pas un obstacle
  if (sim.touche([p[0], y + s[1] / 2 + 0.07, p[2]], yawQuat(yaw), new RAPIER.Cuboid(Math.max(0.02, s[0] / 2 - 0.01), Math.max(0.02, s[1] / 2 - 0.06), Math.max(0.02, s[2] / 2 - 0.01)))) return { non: 'Pas assez de place ici' };
  return { p: [p[0], y, p[2]] };
}
