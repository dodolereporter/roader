/**
 * Calage des cartes d'ombre près de l'œil. Babylon aligne leurs points sur l'origine du monde : à 50 km de là, les 0,002° que le soleil parcourt
 * à chaque image déplacent la grille de près de deux mètres, et tous les bords d'ombre retombent au hasard. On l'aligne ici sur un point du monde
 * proche de l'œil : la grille tourne autour de lui et ne bouge presque plus.
 * Le point ne change qu'avec la direction du soleil, et garde alors sa place exacte dans la grille : ni la marche ni le changement de point ne font sauter une ombre.
 */
import type { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';

interface Zones { _numCascades: number; _transformMatrices: Matrix[]; _projectionMatrices: Matrix[]; _transformMatricesAsArray: Float32Array; _computeMatrices(): void }
interface Point { x: number; y: number; z: number }
/** Écart à l'entier le plus proche ; un calcul raté compte pour zéro, sinon il resterait dans toutes les images suivantes. */
const fraction = (v: number) => Number.isFinite(v) ? v - Math.round(v) : 0;
/** Place d'un point du monde dans la carte, comptée en points d'ombre, sur l'axe `a` (0 ou 1). */
export const placeDans = (m: ArrayLike<number>, p: Point, a: number, carte: number) => (p.x * m[a]! + p.y * m[4 + a]! + p.z * m[8 + a]! + m[12 + a]!) * carte / 2;

/** `oeil` : position de l'œil en coordonnées du monde. Rend faux si Babylon a changé : les ombres gardent alors leur calage d'origine. */
export function calerOmbres(g: CascadedShadowGenerator, oeil: () => Point | null | undefined): boolean {
  const z = g as unknown as Zones, base = z._computeMatrices; if (typeof base !== 'function') return false;
  const L = g.getLight(), appui = { x: NaN, y: 0, z: 0 }, phase: number[] = []; let dx = NaN, dy = NaN, dz = NaN, zones = 0, taille = 0;
  z._computeMatrices = function (this: Zones) {
    const d = L.getShadowDirection(0), o = oeil(), n = this._numCascades, t = g.mapSize;
    if (o && (d.x !== dx || d.y !== dy || d.z !== dz || n !== zones || t !== taille)) {
      // la grille d'avant dit où l'œil se trouve entre deux points d'ombre : la suivante l'y remet
      const suite = n === zones && t === taille; for (let k = 0; k < n; k++) for (let a = 0; a < 2; a++) phase[k * 2 + a] = suite ? fraction(placeDans(this._transformMatrices[k]!.m, o, a, t)) : 0;
      appui.x = o.x; appui.y = o.y; appui.z = o.z; dx = d.x; dy = d.y; dz = d.z; zones = n; taille = t;
    }
    base.call(this); if (!zones) return;
    for (let k = 0; k < n; k++) {
      const m = this._transformMatrices[k]!, p = this._projectionMatrices[k]!;
      for (let a = 0; a < 2; a++) { const e = fraction(phase[k * 2 + a]! - placeDans(m.m, appui, a, t)) * 2 / t; p.addAtIndex(12 + a, e); m.addAtIndex(12 + a, e); this._transformMatricesAsArray[k * 16 + 12 + a] = m.m[12 + a]!; }
    }
  };
  return true;
}
