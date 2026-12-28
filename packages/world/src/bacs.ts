/**
 * Bacs en service. Celui du départ (`FERRY`) est toujours là, à réparer. Sur le continent, chaque bourg qui a un quai a le sien, déjà en
 * service : il entre et sort de `BACS` par région, comme les ponts élévateurs (garages.ts). Seules les phases de traversée se transmettent.
 */
import { actif } from './actif.ts';
import { FERRY, type FicheBac } from './places.ts';

export const BACS: FicheBac[] = [FERRY];
/** Change à chaque entrée ou sortie : physique et rendu s'y comparent. */
export const suiviBacs = { version: 0 };
const ENTREE = 700, SORTIE = 1100;
/** Distance d'un point à la ligne de traversée. */
export const loinDuBac = (b: FicheBac, x: number, z: number) => { const ex = b.east.x - b.west.x, ez = b.east.z - b.west.z, t = Math.max(0, Math.min(1, ((x - b.west.x) * ex + (z - b.west.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - b.west.x - ex * t, z - b.west.z - ez * t); };
/** Met `BACS` à jour autour de `points`. `tenu` : un bac en route ou chargé ne disparaît jamais. */
export function suivreBacs(points: Iterable<readonly [number, number]>, tenu: (id: string) => boolean = () => false): boolean {
  if (!actif) return false; const l = [...points]; let change = false;
  for (const [x, z] of l) for (const b of actif.bacs(x, z, ENTREE)) if (loinDuBac(b, x, z) < ENTREE && !BACS.some((q) => q.id === b.id)) { BACS.push(b); change = true; }
  for (let i = BACS.length - 1; i > 0; i--) { const b = BACS[i]!; if (tenu(b.id) || l.some(([x, z]) => loinDuBac(b, x, z) < SORTIE)) continue; BACS.splice(i, 1); change = true; }
  if (change) suiviBacs.version++; return change;
}
