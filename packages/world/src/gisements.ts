/** Gisements à récolter : mêmes places pour tous, tirées de la graine, posées par-dessus le monde sans rien y déplacer (gen/gisements.ts). */
import type { GenreGisement } from '@roader/content';
import { actif } from './actif.ts';

/** `id` : `g:<i>,<j>:<n>`, stable à jamais, car le serveur retient par lui ce qui est vidé. Coordonnées locales, `y` au sol. */
export interface Gisement { id: string; genre: GenreGisement; x: number; y: number; z: number; yaw: number }
/** Gisements à moins de `r` mètres d'un point. Un canton qui n'est pas encore là répond « rien ici » ; le petit monde des Rives n'en a pas. */
export function gisements(x: number, z: number, r: number): Gisement[] { return actif ? actif.gisements(x, z, r) : []; }

/** Emprise de ce qui arrête un corps, même vidé : largeur, hauteur de l'état vide, profondeur. Le reste se franchit d'un pas. */
const PLEINS: Partial<Record<GenreGisement, readonly [number, number, number]>> = { bois_mort: [3.4, 0.6, 1], cables: [1.4, 0.87, 1.1], transfo: [1.1, 0.78, 0.9] };
const COTE = 256, ENFOUI = 0.4;
/**
 * Volumes des gisements d'une tuile physique, depuis son coin : x, y (milieu), z, lacet, demi-tailles. Même liste chez tous, quoi qu'il reste à prendre.
 * `null` : un canton de la tuile n'est pas encore là, on repassera.
 */
export function obstaclesGisements(i: number, j: number): number[] | null {
  const a = actif; if (!a) return []; const X = i * COTE, Z = j * COTE, x = X + COTE / 2, z = Z + COTE / 2, r = COTE * 0.71; if (!a.gisementsPrets(x, z, r)) return null; const o: number[] = [];
  for (const g of a.gisements(x, z, r)) { const s = PLEINS[g.genre]; if (s && Math.floor(g.x / COTE) === i && Math.floor(g.z / COTE) === j) o.push(g.x - X, g.y + (s[1] - ENFOUI) / 2, g.z - Z, g.yaw, s[0] / 2, (s[1] + ENFOUI) / 2, s[2] / 2); }
  return o;
}
