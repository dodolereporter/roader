/**
 * Monde en service. Rives par défaut ; MONDE=continent (serveur) ou VITE_MONDE=continent (client) place le continent généré derrière
 * les mêmes fonctions. Tout le jeu parle en coordonnées locales : monde = local + (ox, oz), pour garder des nombres précis en 32 bits.
 */
import * as R from './roads.ts';
import * as S from './statics.ts';
import * as T from './terrain.ts';
import type { Carcasse, Garage } from './garages.ts';
import type { FicheBac } from './places.ts';
import type { CacheSherlock } from './cachettes.ts';
import type { Gisement } from './gisements.ts';
import type { MondeGen } from './gen/monde.ts';
import type { Collisions } from './gen/collisions.ts';
import type { CantonEnvoye, EpaveDe, LitDe } from './gen/envoi.ts';

export interface MondeActif {
  id: string; ox: number; oz: number; gen: MondeGen; /** atlas décompressé, à transmettre aux Workers */ octets: Uint8Array; /** côté serveur : départ déjà calculé, en paquet pour les clients */ depart?: () => Uint8Array<ArrayBuffer>;
  ground(x: number, z: number): R.Ground; nearestRoad(x: number, z: number, max?: number): R.NearRoad | null; surfaceY(x: number, z: number): number; treesIn(cx: number, cz: number): S.Tree[];
  /** distance signée à la rive, négative dans l'eau */ rive(x: number, z: number): number; /** niveau de l'eau à la verticale, null à sec */ niveau(x: number, z: number): number | null;
  /** collisions d'une tuile de 256 m ; null tant que le calcul se poursuit ailleurs, sauf si `tout de suite` */ tuile(i: number, j: number, toutDeSuite?: boolean): Collisions | null;
  /** au serveur : les cantons d'ici sont-ils bâtis ? Sinon ils sont demandés au fil à part. Toujours vrai sans lui. */ apprete(x: number, z: number): boolean;
  /** au serveur : fait bâtir d'avance, par le fil à part, les cantons proches de ces points [x, z] */ devancer(points: readonly (readonly [number, number, number?, boolean?])[]): void;
  /** commence le calcul de tuiles qui serviront bientôt ; `vite` : hors du plafond de calculs en cours */ prevoir(i: number, j: number, vite?: boolean): void;
  /** Erreur d'une tuile de sol manquée à moins de `r` : le chargement s'arrête dessus au lieu d'attendre toujours. */ ratee(x: number, z: number, r: number): Error | null;
  /** voitures bâchées et tas à fouiller des garages voisins ; `null` là où l'habillage se calcule ailleurs */ tas(x: number, z: number): Carcasse[] | null;
  /** fait bâtir ailleurs les cantons à moins de `r` mètres ; tenu quand ils sont tous là. Sans effet si le calcul se fait sur place. */ preparer(x: number, z: number, r: number): Promise<void>; /** carcasses des cours de garage dont le plan est à moins de `r` mètres */ epaves(x: number, z: number, r: number): EpaveDe[]; /** lits des chambres dont le plan est à moins de `r` mètres ; null tant qu'un canton manque */ lits(x: number, z: number, r: number): LitDe[] | null;
  /** garages à moins de `r` mètres, avec leur pont élévateur */ garages(x: number, z: number, r: number): Garage[]; /** bacs des bourgs à moins de `r` mètres, sauf celui du départ */ bacs(x: number, z: number, r: number): FicheBac[];
  /** Sherlock cachés à moins de `r` mètres : un canton habité sur trois en garde un */ cachettes(x: number, z: number, r: number): CacheSherlock[]; /** de quoi récolter à moins de `r` mètres */ gisements(x: number, z: number, r: number): Gisement[]; /** `gisements` peut répondre en entier ; sinon les cantons manquants sont demandés */ gisementsPrets(x: number, z: number, r: number): boolean;
  /** constructions solides autour d'un point */ solides(x: number, z: number, r: number): { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number }[];
}
export let actif: MondeActif | null = null;
export const activer = (m: MondeActif) => { actif = m; };
/** Calcul des collisions hors du fil principal : fourni par l'hôte (Worker du navigateur ou fil de Node). */
export const fabrique: { /** au serveur : canton bâti par le fil des collisions */ avance: ((i: number, j: number) => Promise<CantonEnvoye>) | null; /** dernière livraison de ce fil, en ms : dit s'il travaille encore */ livre?: number; collisions: ((i: number, j: number) => Promise<Collisions>) | null; /** cantons bâtis par un Worker : quand il est là, le fil d'affichage répond « rien ici » en attendant plutôt que de s'arrêter */ canton: ((i: number, j: number, /** appelé dans le temps que l'hôte accorde à chaque image */ recu: (c: CantonEnvoye) => void, /** calcul impossible */ rate: (e: Error) => void) => void) | null } = { avance: null, collisions: null, canton: null };

export function ground(x: number, z: number): R.Ground { return actif ? actif.ground(x, z) : R.ground(x, z); }
export function nearestRoad(x: number, z: number, max = 40): R.NearRoad | null { return actif ? actif.nearestRoad(x, z, max) : R.nearestRoad(x, z, max); }
export function surfaceY(x: number, z: number): number { return actif ? actif.surfaceY(x, z) : R.surfaceY(x, z); }
export function treesIn(cx: number, cz: number): S.Tree[] { return actif ? actif.treesIn(cx, cz) : S.treesIn(cx, cz); }
export function lakeDistance(x: number, z: number): number { return actif ? actif.rive(x, z) : T.lakeDistance(x, z); }
/** Niveau de l'eau à la verticale d'un point, null s'il n'y en a pas. */
export function niveauEau(x: number, z: number): number | null { return actif ? actif.niveau(x, z) : R.ground(x, z).y < 0 ? 0 : null; }
