/**
 * Où se porte chaque habit : genre de village, climat, régions. Les rayons des magasins et les cachettes en sont tirés.
 * Serveur seulement : le navigateur ne doit pas savoir ce que vendent les autres villages.
 */
import type { Biome } from '../../../packages/world/src/gen/biomes.ts';
import type { PIECES_HUMAIN } from '@roader/content';

export type CleHabit = keyof typeof PIECES_HUMAIN;
/** Ce dont vit le village. */
export const VILLAGES = ['port', 'montagne', 'campagne', 'ville', 'route', 'desert'] as const;
export type GenreVillage = (typeof VILLAGES)[number];
export type Climat = 'froid' | 'frais' | 'pluie' | 'doux' | 'chaud' | 'sec';
export interface FicheHabit {
  /** villages où l'habit est chez lui, le plus typique d'abord ; vide : partout pareil */ villages: GenreVillage[];
  /** climats où il se porte ; vide : tous */ climats: Climat[];
  /** régions où il se trouve surtout ; vide : toutes celles du climat */ regions: Biome[];
  /** petit fond commun à tous les magasins */ commun?: true;
}
/** Climats de chaque région, le plus marqué d'abord. */
export const CLIMATS: Record<Biome, Climat[]> = {
  haute: ['froid'], montagne: ['froid', 'frais'], bocage: ['doux', 'pluie'], plaine: ['doux', 'frais'], foret: ['pluie', 'frais'], dunes: ['chaud', 'sec'], canyon: ['chaud', 'sec'], saline: ['sec', 'chaud'], steppe: ['sec', 'doux'], mediterranee: ['chaud', 'doux'], falaises: ['pluie', 'frais'], plages: ['chaud', 'doux'], delta: ['doux', 'pluie'], volcan: ['frais', 'pluie'], toundra: ['froid'],
};
const f = (villages: string, climats = '', regions = '', commun = false): FicheHabit => ({ villages: mots(villages) as GenreVillage[], climats: mots(climats) as Climat[], regions: mots(regions) as Biome[], ...(commun && { commun: true as const }) }), mots = (x: string) => x.split(' ').filter(Boolean);

export const HABITS_LIEUX: Record<CleHabit, FicheHabit> = {
  // hauts
  tshirt: f('', '', '', true), tshirt_salopette: f('', '', '', true), manches_longues: f('', '', '', true), tshirt_cintre: f('ville route', 'doux chaud'), debardeur: f('desert port', 'chaud sec'), polo: f('ville port', 'doux chaud'),
  chemise_rayee: f('campagne ville', 'doux frais'), chemise_cintree: f('ville', 'doux'), chemise_cravate: f('ville'), pull_marin: f('port', 'frais pluie froid', 'falaises plages delta'), pull_gris: f('campagne montagne', 'frais froid pluie'), col_roule: f('montagne port', 'froid frais', 'haute montagne toundra falaises'), blouse_lacee: f('campagne', 'doux chaud', 'bocage mediterranee steppe'), tunique: f('desert', 'chaud sec', 'dunes canyon steppe'),
  // vestes
  parka: f('montagne', 'froid', 'haute montagne toundra'), veston: f('ville', 'doux frais'), sweat_capuche: f('route', 'frais doux'), gilet_brode: f('montagne', 'froid', 'montagne toundra'), peignoir: f('ville port', 'chaud doux', 'plages mediterranee'), cire: f('port', 'pluie', 'falaises delta plages'),
  // bas
  jean: f('', '', '', true), jean_use: f('', '', '', true), jean_droit: f('', '', '', true), pantalon_cuir: f('route', 'frais doux'), pantalon_laine: f('montagne campagne', 'froid frais'), pantalon_ville: f('ville'), sarouel: f('desert', 'chaud sec', 'dunes canyon steppe'), pattes_elephant: f('ville route'), pantalon_volants: f('ville'), short_chaine: f('route', 'chaud doux'), short_bain: f('port', 'chaud', 'plages mediterranee'), bermuda: f('port desert', 'chaud doux'), short_jean: f('desert port', 'chaud sec'),
  jupe_longue: f('campagne desert', 'doux chaud'), jupe_pois: f('ville', 'doux chaud'), jupe_evasee: f('ville campagne', 'doux'), jupe_etages: f('campagne', 'chaud doux', 'mediterranee steppe'),
  salopette: f('campagne route', '', 'bocage plaine delta foret'), bleu_travail: f('route campagne'),
  // pieds
  chaussettes: f('', '', '', true), chaussettes_hautes: f('', '', '', true), jambieres: f('montagne ville', 'froid frais'), derbies: f('ville'), baskets_marche: f('montagne campagne desert'), souliers_noirs: f('ville'), baskets_toile: f('', '', '', true), tennis: f('', '', '', true), bottes_motard: f('route'), bottes_fourrees: f('montagne', 'froid', 'haute montagne toundra'), bottines: f('ville campagne'), chaussons_lutin: f('montagne', 'froid', 'foret toundra'), tongs: f('port desert', 'chaud', 'plages mediterranee'), palmes: f('port', 'chaud doux', 'plages mediterranee'),
  // tenues de métier
  combinaison_mecano: f('route'), combinaison_pilote: f('route desert'), veste_visible: f('route montagne', 'froid frais pluie doux'), pantalon_visible: f('route'), caban: f('port', 'froid frais pluie', 'falaises delta toundra'), veste_cavalier: f('campagne montagne', 'frais doux', 'steppe bocage plaine'), chemise_brousse: f('desert', 'chaud sec', 'dunes canyon steppe saline'), chapeau_brousse: f('desert campagne', 'chaud sec', 'dunes canyon steppe'),
  bottines_daim: f('desert ville', 'sec chaud doux'), bottes_cavalier: f('campagne montagne', '', 'steppe bocage plaine'), bottes_caoutchouc: f('port campagne', 'pluie frais doux', 'delta falaises bocage'), richelieus: f('ville'),
  // accessoires
  gants: f('montagne route', 'froid frais'), gants_longs: f('ville'), lunettes_epaisses: f('ville'), lunettes_anguleuses: f('ville'), lunettes_rondes: f('ville campagne'), lunettes_metal: f('ville'), lunettes_soleil: f('desert route', 'chaud sec doux'),
  feutre: f('ville desert', 'doux sec'), casquette_plate: f('campagne', 'frais doux pluie'), haut_de_forme: f('ville'), toque: f('ville route'), bonnet: f('montagne port', 'froid frais'), bonnet_peruvien: f('montagne', 'froid', 'haute montagne'), casquette_toile: f('', '', '', true), chapeau_peche: f('port campagne', '', 'delta foret plages'), bonnet_bain: f('port', 'chaud', 'plages mediterranee'), bob_grenouille: f('campagne', 'pluie', 'delta foret'), long_bonnet: f('montagne', 'froid', 'foret toundra'), cone: f('route'), aquarium: f('port', '', 'plages falaises'), chapeau_melon: f('ville'), gavroche: f('ville campagne', 'frais pluie doux'), chapeau_paille: f('campagne desert', 'chaud doux', 'mediterranee plaine delta steppe'),
  montre: f('ville route'), sac_a_dos: f('montagne campagne'), banane: f('route port', 'doux chaud'),
};
/** Poids d'un habit dans un village : 0, il n'y est pas ; 3, il en est l'image. */
export function poidsHabit(cle: string, village: GenreVillage, biome: Biome): number {
  const h = (HABITS_LIEUX as Record<string, FicheHabit | undefined>)[cle]; if (!h) return 0; if (h.commun) return 1; const i = h.villages.indexOf(village), c = !h.climats.length || h.climats.some((x) => CLIMATS[biome].includes(x)), r = !h.regions.length || h.regions.includes(biome);
  if (i < 0 || !c) return 0; return (i === 0 ? 2 : 1) * (h.regions.length ? (r ? 1.5 : 0.25) : 1);
}
