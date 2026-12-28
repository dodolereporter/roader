/**
 * Origine flottante de l'image. Le jeu entier compte en coordonnées du monde, en double précision ; la carte graphique, elle, calcule en simple
 * précision, où un point à 340 km se place à 3 cm près : véhicules et mains y trembleraient. Tout ce qui part vers les nuanceurs est donc compté
 * depuis `repere`, un point du monde proche de l'œil. Babylon retranche ce décalage des matrices, de l'œil, des lumières et des ombres ; air.ts le
 * retranche de ce que nos nuanceurs lisent. Il change tous les 256 m, sans rien recharger : à cette distance l'arrondi reste sous 0,02 mm, moins que
 * l'écart entre deux décors collés d'un habitacle. Les motifs du décor ont tous une période qui divise 4 096 m : les nuanceurs les lisent en
 * `vPositionW + reste`, où `reste` ramène à un multiple de 4 096 m, et aucun dessin ne se déplace.
 */
import { FloatingOriginCurrentScene } from '@babylonjs/core/Materials/floatingOriginMatrixOverrides';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export const PAS_REPERE = 256, PERIODE = 4096;
/** On ne change de repère qu'à cette distance de l'ancien : rouler le long d'une frontière ne le fait pas osciller. */
const LOIN = PAS_REPERE * 0.75;
export const repere = Vector3.Zero();
/** Du plus proche multiple de 4 096 m au repère. */
export const reste = (v: number) => v - Math.round(v / PERIODE) * PERIODE;

/** À appeler une fois, à la création de la scène ; sans effet si le moteur n'a pas été créé avec `useLargeWorldRendering`. */
export function installerRepere(scene: Scene): void {
  if (!scene.floatingOriginMode) return; repere.setAll(0);
  // une seule valeur pour toute l'image : rétroviseurs, reflets et ombres partagent les mêmes tampons
  Object.defineProperty(scene, 'floatingOriginOffset', { configurable: true, get: () => repere });
  // Babylon suppose l'origine placée sur l'œil et annule alors la translation de la vue ; ici l'œil garde une position, petite
  Object.defineProperty(FloatingOriginCurrentScene, 'eyeAtCamera', { configurable: true, get: () => false, set: () => {} });
}
/** Suit l'œil, avant tout calcul de l'image. Rend vrai quand le repère vient de changer. */
export function suivreRepere(scene: Scene, x: number, z: number): boolean {
  if (!scene.floatingOriginMode || (Math.abs(x - repere.x) <= LOIN && Math.abs(z - repere.z) <= LOIN)) return false;
  repere.set(Math.round(x / PAS_REPERE) * PAS_REPERE, 0, Math.round(z / PAS_REPERE) * PAS_REPERE); return true;
}
/** Matrice qui part d'un point du monde (16 réels en colonnes) : la même, partant d'un point compté depuis le repère. */
export function depuisRepere(m: ArrayLike<number>, o: number, sortie: Float32Array | number[], s: number): void {
  for (let k = 0; k < 12; k++) sortie[s + k] = m[o + k]!;
  for (let k = 0; k < 4; k++) sortie[s + 12 + k] = m[o + k]! * repere.x + m[o + 8 + k]! * repere.z + m[o + 12 + k]!;
}
