/**
 * Ce qui se personnalise et s'achète, ou vient avec le départ : prix, matière, rareté. Une clé est `famille:clé`.
 * Ce qui se trouve seulement n'est PAS ici : ce fichier part dans le navigateur. Seul le serveur le connaît (apps/server/src/acquis-monde.ts), et `statut` rend null comme pour une clé inconnue.
 * Une chose acquise par un joueur l'est pour toujours. Roues et carrosserie sont des pièces : elles restent avec le véhicule.
 */
import { AUTOCOLLANTS } from './autocollants.ts';
import { ficheCarrosserie, type PlaceCarrosserie } from './carrosserie.ts';
import { GARNITURES } from './garnitures.ts';
import { NOMS_MOTIFS, PIECES_HUMAIN } from './humain.ts';
import { REVETEMENTS } from './revetements.ts';
import { rareteDuPrix, type RareteJeu } from './raretes.ts';
import { ROUES } from './roues.ts';
import { CARROSSERIE } from './carrosserie.ts';
import { FRESQUES, MOTIFS_BANDE } from './index.ts';

export type FamilleAcquis = 'habit' | 'tissu' | 'teinte' | 'finition' | 'bande' | 'fresque' | 'autocollant' | 'lettrage' | 'garniture' | 'revetement' | 'roue' | 'carrosserie' | 'forme';
export type CleAcquis = `${FamilleAcquis}:${string}`;
export interface Acquis {
  cle: CleAcquis; famille: FamilleAcquis; nom: string;
  /** crédits, une fois ; null : ne s'achète pas */ prix: number | null;
  /** matériaux, à chaque pose */ mat: number;
  rarete: RareteJeu; /** se trouve aussi dans le monde */ monde: boolean;
  /** qui la garde ; « pose » : rien à acquérir, on paie la matière à chaque fois */ a: 'joueur' | 'vehicule' | 'pose';
  /** à tout le monde dès l'arrivée */ depart?: true;
}
/** Teintes nommées, communes à la carrosserie, aux jantes, aux autocollants et aux habits : nom, couleur, prix (0 : au départ). */
export const TEINTES_ACQUIS: Record<string, readonly [string, string, number]> = {
  gris_appret: ['Gris apprêt', '#8c8f8c', 0], creme: ['Crème', '#e8dcc0', 0], brun_wagon: ['Brun wagon', '#7b3b2e', 0],
  vert_sapin: ['Vert sapin', '#1f5a4c', 25], orange_route: ['Orange route', '#d9552b', 25], ocre: ['Ocre', '#e0a030', 25], blanc_casse: ['Blanc cassé', '#f3eee0', 25], noir_goudron: ['Noir goudron', '#22252b', 25], terre_cuite: ['Terre cuite', '#a34a34', 25], kaki: ['Kaki', '#5a6446', 25], sable: ['Sable', '#b5a486', 25],
  bleu_lac: ['Bleu lac', '#1f4e5f', 40], vert_eau: ['Vert d’eau', '#8fb8ad', 40], bleu_nuit: ['Bleu nuit', '#33415c', 40], bordeaux: ['Bordeaux', '#6b3432', 40], prune: ['Prune', '#54475a', 40], bleu_acier: ['Bleu acier', '#4a6079', 40], bronze: ['Bronze', '#b08a4a', 40],
};
/** Ouvre toutes les couleurs, mélangées à volonté. */
export const NUANCIER: CleAcquis = 'teinte:nuancier';

const l: Acquis[] = [], met = (famille: FamilleAcquis, cle: string, nom: string, prix: number | null, plus: Partial<Acquis> = {}) => { l.push({ cle: `${famille}:${cle}`, famille, nom, prix: prix === 0 ? null : prix, mat: 0, rarete: rareteDuPrix(prix ?? 0), monde: !!prix, a: 'joueur', ...(prix === 0 && { depart: true as const }), ...plus }); };
const table = (famille: FamilleAcquis, noms: Record<string, string | { nom: string }>, prix: Record<string, number>) => { for (const [k, p] of Object.entries(prix)) { const n = noms[k]!; met(famille, k, typeof n === 'string' ? n : n.nom, p); } };
table('habit', PIECES_HUMAIN, {
  tshirt: 0, manches_longues: 0, tshirt_salopette: 25, tshirt_cintre: 25, debardeur: 20, polo: 35, chemise_rayee: 40, chemise_cintree: 40, chemise_cravate: 55, pull_marin: 45, pull_gris: 45, col_roule: 60, blouse_lacee: 70,
  sweat_capuche: 70, parka: 130, veston: 120, cire: 110, jean: 0, jean_use: 0, jean_droit: 35, short_jean: 25, short_bain: 20, bermuda: 30, short_chaine: 40, pantalon_laine: 50, sarouel: 45, jupe_longue: 40, jupe_pois: 45, jupe_evasee: 45, pantalon_volants: 60, pantalon_ville: 70, pantalon_cuir: 130, pattes_elephant: 55,
  salopette: 80, bleu_travail: 60, chaussettes: 0, chaussettes_hautes: 15, jambieres: 20, baskets_toile: 0, tennis: 0, tongs: 15, baskets_marche: 45, derbies: 60, souliers_noirs: 70, bottines: 85, bottes_fourrees: 80, bottes_motard: 150,
  gants: 30, gants_longs: 45, lunettes_epaisses: 30, lunettes_rondes: 35, lunettes_metal: 35, lunettes_anguleuses: 40, lunettes_soleil: 60, bonnet: 25, casquette_toile: 25, casquette_plate: 40, bonnet_bain: 15, chapeau_peche: 35, chapeau_paille: 40, gavroche: 45, bonnet_peruvien: 40, feutre: 90, montre: 180, banane: 40, sac_a_dos: 80,
  combinaison_mecano: 90, combinaison_pilote: 145, veste_visible: 75, caban: 140, veste_cavalier: 130, pantalon_visible: 55, chemise_brousse: 50, bottines_daim: 90, bottes_cavalier: 140, bottes_caoutchouc: 45, richelieus: 75, chapeau_brousse: 60,
});
table('tissu', NOMS_MOTIFS, { uni: 0, rayures: 25, carreaux: 30, pois: 30, marin: 35, damier: 40, chevrons: 40 });
for (const [k, [nom, , prix]] of Object.entries(TEINTES_ACQUIS)) met('teinte', k, nom, prix); met('teinte', 'nuancier', 'Nuancier du carrossier', 420);
table('finition', { email: 'Émail', mat: 'Mat', satin: 'Satiné', nacre: 'Nacré' }, { email: 0, mat: 40, satin: 60, nacre: 320 });
table('bande', { uni: 'Bande unie', ...MOTIFS_BANDE }, { uni: 0, filets: 30, damier: 60, chevrons: 60, vague: 60, dents: 60, degrade: 90 });
table('fresque', FRESQUES, { sommets: 220, vagues: 220, sapins: 220, prairie: 220 });
table('autocollant', AUTOCOLLANTS, { soleil: 20, montagne: 20, sapin: 20, vague: 20, etoile: 20, eclair: 20, fleche: 20, coeur: 20, fleur: 20, roue: 20, damier: 20, patte: 20 });
met('lettrage', 'texte', 'Lettres à peindre', 50);
// ---- intérieur : le motif s'acquiert, chaque pose coûte sa matière
for (const [k, g] of Object.entries(GARNITURES)) met('garniture', k, g.nom, g.prix, { mat: g.mat, rarete: rareteDuPrix(g.prix * 2) });
for (const [k, r] of Object.entries(REVETEMENTS)) met('revetement', k, r.nom, r.prix, { mat: r.mat, rarete: rareteDuPrix(r.prix * 2) });
// ---- pièces, avec le véhicule
for (const [k, r] of Object.entries(ROUES)) met('roue', k, r.nom, r.prix, { a: 'vehicule' });
for (const p of Object.keys(CARROSSERIE) as PlaceCarrosserie[]) for (const k of Object.keys(CARROSSERIE[p])) { const c = ficheCarrosserie(p, k)!; met('carrosserie', `${p}:${k}`, c.nom, c.prix, { a: 'vehicule' }); }
// ---- formes : de la tôle et du bois, payés à chaque changement
for (const [k, nom, mat] of [['len', 'Longueur', 8], ['wid', 'Largeur', 6], ['hei', 'Hauteur', 6], ['roof', 'Toit', 5], ['nose', 'Nez', 5], ['fender', 'Ailes', 4], ['wheelR', 'Passage de roue', 4], ['lights', 'Optiques', 3], ['rack', 'Support de galerie', 3], ['openings', 'Fenêtre', 5]] as const) met('forme', k, nom, null, { mat, a: 'pose' });

/** Tout ce qui peut s'afficher sans rien avoir trouvé. */
export const REGISTRE: ReadonlyMap<string, Acquis> = new Map(l.map((q) => [q.cle, q]));
/** Acquis de tous dès l'arrivée : à ne pas placer dans le monde. */
export const DEPART: ReadonlySet<string> = new Set(l.filter((q) => q.depart).map((q) => q.cle));
export type Statut = { a: 'moi' } | { a: 'acheter'; credits: number; mat: number } | { a: 'pose'; mat: number };
/** Pour l'écran et pour le serveur. `rayon` : ce que vend le magasin où l'on se tient, vide ailleurs. null : ne rien montrer, que la clé n'existe pas, ne soit pas trouvée ou se vende dans un autre village. */
export function statut(acquis: ReadonlySet<string>, rayon: ReadonlySet<string>, cle: string): Statut | null {
  if (acquis.has(cle) || DEPART.has(cle)) return { a: 'moi' }; const q = REGISTRE.get(cle); return !q ? null : q.a === 'pose' ? { a: 'pose', mat: q.mat } : q.prix !== null && rayon.has(cle) ? { a: 'acheter', credits: q.prix, mat: q.mat } : null;
}
/** Clé d'une couleur ; hors de la liste, elle demande le nuancier, ou d'être déjà portée. */
export const cleTeinte = (hex: string): CleAcquis => { const k = Object.entries(TEINTES_ACQUIS).find(([, v]) => v[1] === hex.toLowerCase())?.[0]; return k ? `teinte:${k}` : `teinte:${hex.toLowerCase()}`; };
