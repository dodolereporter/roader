/** Ligne d'échappement de chaque véhicule, d'après assets/blender : elle est moulée avec le châssis, ces boîtes servent à l'en détacher. Repère du jeu. */
import type { ModuleSpec, Vec3 } from './index.ts';
import type { CleModele } from './modeles.ts';
/** Un îlot de triangles appartient à la ligne s'il tient tout entier dans la boîte et s'il est au moins aussi grand que `min` (diagonale, en mètres). */
export interface BoiteLigne { a: Vec3; b: Vec3; min: number; mats: readonly string[] }
export interface LigneMoulee { boites: BoiteLigne[]; /** bout du tube */ sortie: Vec3 }
const M = ['acier', 'chrome'] as const, une = (a: Vec3, b: Vec3, sortie: Vec3): LigneMoulee => ({ boites: [{ a, b, min: 0.06, mats: M }], sortie });
export const LIGNES: Partial<Record<CleModele, LigneMoulee>> & { origine: LigneMoulee } = {
  origine: { boites: [{ a: [-0.7, 0.28, -2.2], b: [-0.12, 0.56, 1.3], min: 2, mats: M }, { a: [-0.34, 0.25, -0.5], b: [-0.17, 0.41, 0.2], min: 0.3, mats: M }], sortie: [-0.62, 0.34, -2.1] },
  mini: une([0.07, 0.15, -1.74], [0.4, 0.29, 0.72], [0.36, 0.24, -1.69]),
  pickup: une([-0.38, 0.29, -2.52], [-0.08, 0.46, 0.86], [-0.24, 0.375, -2.45]),
  bus: une([0.08, 0.19, -2.34], [0.34, 0.34, 0.86], [0.26, 0.265, -2.27]),
  sport: une([-0.21, 0.13, -2.08], [0.385, 0.29, 0.68], [0.26, 0.23, -2.04]),
  // sortie verticale derrière la cabine ; les fentes de son pare-chaleur partent avec elle
  camion: { boites: [{ a: [-1.0, 0.55, -0.17], b: [-0.14, 2.66, 1.5], min: 0.06, mats: M }, { a: [-1.0, 1.1, -0.14], b: [-0.8, 1.72, 0.08], min: 0, mats: ['noir'] }], sortie: [-0.93, 2.6, -0.12] },
};
/** Bout de la ligne dans le repère du véhicule, à ses cotes : la fumée sort là. */
export function sortieEchappement(s: Pick<ModuleSpec, 'modele' | 'len' | 'wid'>): Vec3 { const l = s.modele && LIGNES[s.modele]; if (l) return [...l.sortie]; const [x, y, z] = LIGNES.origine.sortie; return [x * s.wid / 1.76, y, z - (s.len - 4.3) / 2]; }
