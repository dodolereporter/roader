/** Cachettes de Sherlock : rares, à pied, derrière un lieu. Serveur et navigateur les tirent du même canton. */
import { actif, surfaceY } from './actif.ts';
import type { Canton } from './gen/canton.ts';
import { depotsDe } from './gen/quetes.ts';
import { flat } from './places.ts';
import { hash2 } from './noise.ts';
import { ground } from './roads.ts';

export interface CacheSherlock { id: string; x: number; y: number; z: number; yaw: number; /** pays froid : il y porte son écharpe */ froid: boolean; lieu: string }
/** Un canton habité sur trois, et un seul Sherlock par canton. */
export function cachetteDe(graine: number, c: Canton): Omit<CacheSherlock, 'y'> | null {
  if (c.pole.rang === 'aucun' || hash2(c.i, c.j, graine + 7301) > 0.34) return null; const l = depotsDe(graine, c).cachettes, q = l[hash2(c.i, c.j, graine + 7302) < 0.5 ? 0 : 1] ?? l[0]; if (!q) return null;
  return { id: q.id, x: q.x, z: q.z, yaw: q.yaw, froid: q.hiver, lieu: c.lieux.find((e) => e.id === q.lieu)?.label ?? '' };
}
let rives: CacheSherlock[] | null = null;
/** Le petit monde des Rives garde ses deux cachettes d'origine. */
const desRives = () => rives ??= (() => { const e = flat('est'), b = flat('belvedere'), x = e.x - 53, z = e.z + 7.35; return [{ id: 'sherlock-ponton', x, y: ground(x, z).y, z, yaw: 0.3, froid: false, lieu: e.label }, { id: 'sherlock-longue-vue', x: b.x + 9.55, y: b.y, z: b.z + 1.5, yaw: -Math.PI / 2, froid: false, lieu: b.label }]; })();
/** Sherlock cachés à moins de `r` mètres d'un point. Un canton qui n'est pas encore là répond « rien ici ». */
export function cachettes(x: number, z: number, r: number): CacheSherlock[] { return actif ? actif.cachettes(x, z, r).map((c) => ({ ...c, y: surfaceY(c.x, c.z) })) : desRives().filter((c) => Math.hypot(c.x - x, c.z - z) < r); }
