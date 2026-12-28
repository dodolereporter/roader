/** Récolte : matières, gisements, gestes et outil. Tous les nombres de la boucle sont ici ; le serveur seul les applique. */
import type { ModuleKind } from './index.ts';

export const RECOLTABLES = ['ferraille', 'bois', 'cuivre', 'tissu'] as const;
export type Matiere = (typeof RECOLTABLES)[number];
/** Kilos par unité : c'est le poids qui remplit le sac, puis la remorque. */
export const MATIERE: Record<Matiere, { label: string; kg: number }> = { ferraille: { label: 'Ferraille', kg: 3 }, bois: { label: 'Bois', kg: 2 }, cuivre: { label: 'Cuivre', kg: 1 }, tissu: { label: 'Tissu', kg: 0.5 } };
export type Lot = Partial<Record<Matiere, number>>;
export const poidsLot = (l: Lot | undefined) => RECOLTABLES.reduce((s, m) => s + (l?.[m] ?? 0) * MATIERE[m].kg, 0);

export const GESTES_RECOLTE = ['ramasser', 'scier', 'demonter'] as const;
export type GesteRecolte = (typeof GESTES_RECOLTE)[number];
/** Durée du geste en ms, selon l'outil : mains nues, premier outil, outil amélioré. Sans outil tout reste possible, en plus lent. */
export const DUREE_GESTE: Record<GesteRecolte, readonly [number, number, number]> = { ramasser: [1600, 1600, 1300], scier: [7000, 4000, 2600], demonter: [8000, 4500, 2800] };

export const GISEMENTS = ['ballots', 'rebuts', 'bois_mort', 'cables', 'carcasse', 'transfo'] as const;
export type GenreGisement = (typeof GISEMENTS)[number];
export interface FicheGisement { label: string; verbe: string; geste: GesteRecolte; matiere: Matiere; /** unités par geste réussi */ gain: readonly [number, number]; /** gestes avant épuisement */ charges: number; /** niveau d'outil sans lequel il résiste */ outil: 0 | 1 | 2; /** heures réelles avant de repousser */ repousse: number }
export const GISEMENT: Record<GenreGisement, FicheGisement> = {
  ballots: { label: 'Ballots de chiffons', verbe: 'Ramasser du tissu', geste: 'ramasser', matiere: 'tissu', gain: [2, 3], charges: 3, outil: 0, repousse: 1.25 },
  rebuts: { label: 'Rebuts de tôle', verbe: 'Ramasser de la ferraille', geste: 'ramasser', matiere: 'ferraille', gain: [1, 2], charges: 3, outil: 0, repousse: 1.25 },
  bois_mort: { label: 'Arbre tombé', verbe: 'Scier du bois', geste: 'scier', matiere: 'bois', gain: [2, 3], charges: 4, outil: 0, repousse: 1.75 },
  cables: { label: 'Câbles abandonnés', verbe: 'Dénuder le cuivre', geste: 'demonter', matiere: 'cuivre', gain: [1, 2], charges: 3, outil: 0, repousse: 1.75 },
  carcasse: { label: 'Machine rouillée', verbe: 'Démonter la machine', geste: 'demonter', matiere: 'ferraille', gain: [3, 4], charges: 4, outil: 1, repousse: 2 },
  transfo: { label: 'Transformateur déposé', verbe: 'Vider le transformateur', geste: 'demonter', matiere: 'cuivre', gain: [4, 6], charges: 4, outil: 2, repousse: 3 },
};
/** Trousse de récupération : 0 aucune, 1 trouvée dans la première épave, 2 améliorée au garage. */
export type NiveauOutil = 0 | 1 | 2;
export const OUTIL_LABEL = ['Mains nues', 'Trousse de récupération', 'Trousse d’atelier'] as const;
export const dureeGeste = (g: GenreGisement, n: NiveauOutil) => DUREE_GESTE[GISEMENT[g].geste][n];

/** Porté sur soi, puis ce que chaque véhicule prend dans ses bacs, en kilos. */
export const SAC_KG = 24;
export const VRAC_KG: Record<ModuleKind, number> = { utilitaire: 60, caravane: 90, atelier: 160, terrasse: 90, plateau: 240, cuisine: 90 };

/** Ce que l'établi fait des matières. `mat` : les matériaux d'avant, toujours valables partout. */
export const RECETTES = {
  materiaux_fer: { label: 'Tôle redressée', de: { ferraille: 4 }, credits: 0, mat: 2, outil: 0 },
  materiaux_bois: { label: 'Planches rabotées', de: { bois: 5 }, credits: 0, mat: 2, outil: 0 },
  trousse: { label: 'Trousse d’atelier', de: { ferraille: 6, cuivre: 3, bois: 2, tissu: 2 }, credits: 20, mat: 0, outil: 2 },
} as const satisfies Record<string, { label: string; de: Lot; credits: number; mat: number; outil: NiveauOutil }>;
export type Recette = keyof typeof RECETTES;
/** Carnet de récolte d'un joueur. Absent tant qu'il n'a rien ramassé. */
export interface Recolte { sac: Lot; outil: NiveauOutil }
/** Carte dévoilée : carrés de 1 024 m du continent, clé « i,j » en coordonnées du monde. On découvre celui où l'on passe et ses voisins à moins de 900 m. */
export const CASE_CARTE = 1024, VUE_CARTE = 900;
/** Poids du vrac et sa place dans le véhicule : client et serveur l'ajoutent au même chargement. */
export const chargeVrac = (l: Lot | undefined): { kg: number; p: [number, number, number] }[] => { const kg = poidsLot(l); return kg ? [{ kg, p: [0, 0.7, 0] }] : []; };
/** Ce qui tient encore, au plus près de la limite de poids. Rend ce qui passe. */
export function tient(deja: Lot | undefined, plus: Lot, max: number): Lot { let libre = max - poidsLot(deja) + 1e-6; const o: Lot = {}; for (const m of [...RECOLTABLES].reverse()) { const n = Math.min(plus[m] ?? 0, Math.max(0, Math.floor(libre / MATIERE[m].kg))); if (n) { o[m] = n; libre -= n * MATIERE[m].kg; } } return o; }
/** Somme, ou différence avec `signe` -1, sans jamais garder de ligne vide. */
export function ajouterLot(a: Lot | undefined, b: Lot, signe: 1 | -1 = 1): Lot { const o: Lot = {}; for (const m of RECOLTABLES) { const n = (a?.[m] ?? 0) + signe * (b[m] ?? 0); if (n < 0) throw new Error('Lot négatif'); if (n) o[m] = n; } return o; }
export const direLot = (l: Lot) => RECOLTABLES.filter((m) => l[m]).map((m) => `${l[m]} ${MATIERE[m].label.toLowerCase()}`).join(', ');
