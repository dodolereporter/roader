/**
 * Ponts élévateurs à quatre colonnes. Rien ici ne dépend d'un garage en particulier : une halle, bâtie ou générée, n'a qu'à
 * ajouter un `Pont` à `PONTS`. Physique, règles du serveur, rendu et écran d'atelier se servent tous de cette seule donnée.
 */
import { flat } from './places.ts';

export interface Pont {
  id: string; /** centre du plateau, `y` au-dessus de la dalle */ x: number; y: number; z: number; /** cap de l'axe de passage */ yaw: number;
  /** hauteur libre au-dessus de la dalle, à l'aplomb du plateau : charpente, luminaires, entraits */ libre: number; /** côté du bureau dans la halle, 1 vers les x positifs ; l'établi est en face */ cote?: 1 | -1;
}
/** Cotes communes, dans le repère du pont : x à droite, z dans l'axe. Le modèle `garage/pont.glb` les respecte. */
export const PONT = {
  /** chemins de roulement */ len: 7, int: 0.4, ext: 1.36, /** dessus des chemins, pont baissé */ bas: 0.09, /** rampes d'accès, au bout des chemins */ rampe: 0.6,
  /** axes des quatre colonnes, demi-côté, hauteur */ px: 1.87, pz: 3.1, pc: 0.12, ph: 2.6,
  /** boîtier de commande, sur la colonne gauche arrière, tourné vers la gauche */ cx: -2.06, cy: 1.3, cz: -3.1,
  /** course la plus longue, en mètres, et vitesse */ course: 1.8, vitesse: 0.24, /** jeu gardé sous la charpente */ jeu: 0.15,
  /** place à garder libre autour du pont pour marcher : demi-largeur et demi-longueur */ hx: 3, hz: 5.1,
} as const;
const G = flat('garage');
/** La dalle de la halle dépasse le replat de 4 cm. */
export const PONTS: Pont[] = [{ id: 'garage', x: G.x + 6, y: G.y + 0.04, z: G.z, yaw: 0, libre: 5.4 }];
/** Repère du pont vers le monde. */
export function pontMonde(p: Pont, x: number, y: number, z: number): [number, number, number] { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c]; }
/** Monde vers le repère du pont. */
export function pontLocal(p: Pont, w: ArrayLike<number>): [number, number, number] { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = w[0]! - p.x, dz = w[2]! - p.z; return [dx * c - dz * s, w[1]! - p.y, dx * s + dz * c]; }
/** Pont le plus proche d'un point, dans un rayon donné. */
export function pontProche(w: ArrayLike<number>, r: number): Pont | null { let b: Pont | null = null, d = r; for (const p of PONTS) { const e = Math.hypot(w[0]! - p.x, w[2]! - p.z); if (e < d && Math.abs(w[1]! - p.y) < 8) { d = e; b = p; } } return b; }
