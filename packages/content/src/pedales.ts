/** Pédales des véhicules du garage, d'après assets/blender/garage : débrayage, frein, accélérateur. Repère du jeu ; `y` et `z` au centre du patin, au repos. */
import type { CleModele } from './modeles.ts';
export interface Pedales { x: readonly [number, number, number]; y: number; z: number }
export const PEDALES: Partial<Record<CleModele, Pedales>> = {
  mini: { x: [-0.4, -0.315, -0.225], y: 0.337, z: 0.496 }, sport: { x: [-0.43, -0.345, -0.255], y: 0.3, z: 0.296 }, pickup: { x: [-0.46, -0.37, -0.28], y: 0.625, z: 0.616 },
  camion: { x: [-0.555, -0.45, -0.34], y: 1.095, z: 0.976 }, bus: { x: [-0.52, -0.42, -0.32], y: 0.565, z: 0.736 },
};
/** Charnière au-dessus et en avant du patin ; angle à fond de course, soit 5 cm environ au patin. */
export const CHARNIERE = { y: 0.245, z: 0.104 } as const, COURSE = 0.2;
/** Centre d'un patin enfoncé de `k` (0 à 1), dans le repère du véhicule. */
export function patin(p: Pedales, i: 0 | 1 | 2, k: number): [number, number, number] { const a = -COURSE * k, c = Math.cos(a), s = Math.sin(a), y = -CHARNIERE.y, z = -CHARNIERE.z; return [p.x[i], p.y + CHARNIERE.y + y * c - z * s, p.z + CHARNIERE.z + y * s + z * c]; }
