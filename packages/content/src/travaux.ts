/** Travaux : annonces, courses en cours et paie. Fonctions pures, communes au serveur, au client et à la simulation d'équilibre ; le monde (packages/world/src/travaux.ts) en tire les annonces. */
import type { ItemKey, ModuleKind, Vec3 } from './index.ts';
import type { CleModele } from './modeles.ts';
import type { InvitationQuete, OffreQuete, VueQuete } from './quetes.ts';
import type { PapierRoute, VueRoute } from './route.ts';

export type GenreTravail = 'fragile' | 'lourde' | 'remorque' | 'reparer' | 'photo' | 'convoi';
export interface LieuTravail { id: string; genre: string; label: string; p: Vec3; r: number }
export interface Offre {
  id: string; genre: GenreTravail; /** d'où part la charge, ou l'annonce */ de: LieuTravail; /** où l'on finit */ vers: LieuTravail; /** chemin utile, par la route */ metres: number; minutes: number; prime: number;
  titre: string; texte: string; fret?: { def: ItemKey; n: number; kg: number; nom: string }; remorque?: { kind: ModuleKind; modele?: CleModele; nom: string }; /** matériaux à fournir */ mat?: number;
}
/** Travail pris : l'offre entière voyage avec lui, le monde peut changer sans rien lui faire. */
export interface Travail {
  o: Offre; par: string; /** état de la charge, 0..1 */ etat: number; objets: string[]; module: string | null; /** la charge est apparue */ pret: boolean; /** mètres faits depuis la prise */ parcouru: number; /** mètres faits par la charge ou la remorque ; absent des travaux pris avant cette mesure */ trajet?: number; /** mètres faits avec chaque compagnon, dont au volant d'un second véhicule */ aides: Record<string, { m: number; volant: number }>; /** étapes de réparation faites */ pas: number; /** temps de jeu restant avant que l'annonce soit rendue, ms */ reste: number;
}
/** Place marquée au sol pour ce que l'on livre : milieu, lacet, demi-largeur et demi-longueur. S'y ranger aide, sans être obligatoire. */
export interface PlaceTravail { id: string; p: Vec3; yaw: number; hx: number; hz: number }
/** Ce qu'un joueur sait des travaux. */
export interface VueTravaux { miens: Travail[]; /** annonces déjà prises ou faites */ pris: string[]; /** courses payées récemment, par canton */ usure: Record<string, number>; /** papiers du lieu où l'on est */ tableau: { lieu: string; offres: Offre[]; /** papier à plusieurs */ quete?: OffreQuete | PapierRoute } | null; /** notes trouvées dans les carcasses proches */ notes: Offre[]; /** quête à plusieurs en cours */ quete?: VueQuete | null; /** route effacée en cours */ route?: VueRoute | null; invitations?: InvitationQuete[]; /** arrivées proches des travaux auxquels on prend part */ places?: PlaceTravail[] }

/** Les tableaux changent deux fois par jour du monde. */
export const PERIODE_TRAVAUX = 24 * 60_000, PAS_REPARATION = 3, ANNONCES = 5;
export const periodeTravaux = (t: number) => Math.floor(t / PERIODE_TRAVAUX);
/** Durée de jeu laissée pour finir, et durée pendant laquelle un canton se souvient d'avoir payé. */
export const DUREE_TRAVAIL = 2 * 3600_000, MEMOIRE_PAIE = 90 * 60_000;
export const PHYSIQUES: readonly GenreTravail[] = ['fragile', 'lourde', 'remorque'];

// ---------------------------------------------------------------- argent
/** Crédits par minute de route : une charge délicate ou lourde vaut plus qu'une promenade. */
const TAUX: Record<GenreTravail, number> = { fragile: 2.7, lourde: 3.1, remorque: 2.2, reparer: 2.3, photo: 1.7, convoi: 2.4 }, FIXE: Record<GenreTravail, number> = { fragile: 10, lourde: 16, remorque: 16, reparer: 12, photo: 6, convoi: 8 };
/** Un matériau vaut ce qu'il faut de temps pour le trouver. */ export const PRIX_MATERIAU = 3;
export const rondPrime = (v: number) => Math.max(5, Math.round(v / 5) * 5);
export const primeDe = (g: GenreTravail, minutes: number, mat = 0) => rondPrime(FIXE[g] + TAUX[g] * minutes * (g === 'remorque' ? 1.7 : 1) + mat * PRIX_MATERIAU);
/** Au même endroit, deux courses au plein tarif, puis de moins en moins, jamais rien. */
export const usureDe = (n: number) => Math.max(0.4, 1 - 0.15 * Math.max(0, n - 1));
export interface Paie { preneur: number; aide: number }
/** Paie d'un travail fini. `aides` : compagnons ayant fait la moitié du chemin ; `volants` : ceux qui conduisaient un second véhicule. */
export function paieDe(o: Pick<Offre, 'genre' | 'prime'>, etat: number, usure: number, aides = 0, volants = 0): Paie {
  const soin = o.genre === 'fragile' ? 0.25 + 0.75 * etat : o.genre === 'lourde' || o.genre === 'remorque' ? 0.5 + 0.5 * etat : 1, base = o.prime * soin, duo = o.genre === 'convoi' ? volants ? 1.6 : aides ? 1.15 : 1 : aides ? 1.2 : 1;
  return { preneur: Math.max(1, Math.round(base * usure * duo)), aide: aides ? Math.max(1, Math.round(base * (o.genre === 'convoi' && volants ? 1.6 : 0.8))) : 0 };
}
/** Ce qu'un choc retire à la charge. `force` : changement brutal de vitesse, m/s. Un trottoir ou une manœuvre ratée ne casse rien, un gros choc n'emporte pas tout. */
export const casseDe = (g: GenreTravail, force: number) => g === 'fragile' ? Math.min(0.35, Math.max(0, force - 1.5) * 0.085) : g === 'lourde' || g === 'remorque' ? Math.min(0.25, Math.max(0, force - 2) * 0.03) : 0;
