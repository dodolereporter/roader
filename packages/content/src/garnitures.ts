/** Garnitures d'habitacle : tissus, peaux, bois et peintures posés sur les pièces déjà là. Aucune géométrie en plus, seulement une teinte et un grain. L'ordre des tables est celui des menus. */
export const POSTE_LABEL = { siege: 'Sièges', tapis: 'Plancher', ciel: 'Ciel de toit', porte: 'Portes', planche: 'Planche de bord', volant: 'Volant' } as const;
export type PosteGarniture = keyof typeof POSTE_LABEL;
export const FINITION_LABEL = { mat: 'Mat', satine: 'Satiné', brillant: 'Brillant', use: 'Usé', deux_tons: 'Deux tons' } as const;
export type Finition = keyof typeof FINITION_LABEL;
/** Grain au contact : le rendu en tire le motif de surface. */
export type MatiereGarniture = 'velours' | 'toile' | 'cuir' | 'skai' | 'moquette' | 'laine' | 'caoutchouc' | 'bois' | 'peinture' | 'vannerie';
export interface Garniture { nom: string; poste: PosteGarniture; matiere: MatiereGarniture; finition: Finition; couleurs: readonly [string] | readonly [string, string]; prix: number; /** matériaux */ mat: number }
const g = (poste: PosteGarniture, nom: string, matiere: MatiereGarniture, finition: Finition, prix: number, mat: number, ...couleurs: [string] | [string, string]): Garniture => ({ nom, poste, matiere, finition, couleurs, prix, mat });
export const GARNITURES = {
  siege_velours_brique: g('siege', 'Velours brique', 'velours', 'mat', 24, 2, '#a84a2a'), siege_velours_sapin: g('siege', 'Velours sapin', 'velours', 'mat', 24, 2, '#2f5a45'), siege_velours_nuit: g('siege', 'Velours bleu nuit', 'velours', 'mat', 24, 2, '#26364f'),
  siege_cuir_cognac: g('siege', 'Cuir cognac', 'cuir', 'satine', 48, 3, '#8a4f2a'), siege_cuir_noir: g('siege', 'Cuir noir', 'cuir', 'satine', 48, 3, '#242322'), siege_cuir_patine: g('siege', 'Cuir patiné', 'cuir', 'use', 38, 3, '#6e4a33'),
  siege_skai_creme: g('siege', 'Skaï crème et rouge', 'skai', 'deux_tons', 32, 2, '#dfd2b4', '#9c2f27'), siege_skai_turquoise: g('siege', 'Skaï turquoise', 'skai', 'deux_tons', 32, 2, '#3f8f8b', '#e6dcc2'),
  siege_toile_kaki: g('siege', 'Toile kaki', 'toile', 'mat', 16, 1, '#66664a'), siege_toile_denim: g('siege', 'Denim', 'toile', 'use', 18, 1, '#48607c'), siege_laine_grise: g('siege', 'Laine chinée', 'laine', 'mat', 28, 2, '#8a867d'), siege_ocre: g('siege', 'Toile ocre et brun', 'toile', 'deux_tons', 22, 2, '#c08a34', '#5a3a26'),

  tapis_moquette_brune: g('tapis', 'Moquette brune', 'moquette', 'mat', 18, 1, '#4d3a2c'), tapis_moquette_rouge: g('tapis', 'Moquette grenat', 'moquette', 'mat', 18, 1, '#6b2424'), tapis_moquette_verte: g('tapis', 'Moquette mousse', 'moquette', 'mat', 18, 1, '#4b5a38'), tapis_moquette_bleue: g('tapis', 'Moquette marine', 'moquette', 'mat', 18, 1, '#26374d'),
  tapis_caoutchouc: g('tapis', 'Caoutchouc strié', 'caoutchouc', 'mat', 12, 1, '#232425'), tapis_bois: g('tapis', 'Lattes de pin', 'bois', 'satine', 30, 3, '#b98a56'), tapis_bois_use: g('tapis', 'Vieux plancher', 'bois', 'use', 22, 2, '#7a634a'), tapis_jonc: g('tapis', 'Jonc tressé', 'vannerie', 'mat', 20, 2, '#b59a66'),

  ciel_ivoire: g('ciel', 'Skaï ivoire', 'skai', 'mat', 16, 1, '#e4dac2'), ciel_sable: g('ciel', 'Toile sable', 'toile', 'mat', 16, 1, '#c9b48c'), ciel_noir: g('ciel', 'Toile noire', 'toile', 'mat', 16, 1, '#2a2a2b'), ciel_bleu: g('ciel', 'Velours bleu', 'velours', 'mat', 24, 2, '#2c4263'),
  ciel_bordeaux: g('ciel', 'Velours bordeaux', 'velours', 'mat', 24, 2, '#5e2028'), ciel_pin: g('ciel', 'Lambris de pin', 'bois', 'satine', 34, 3, '#c49a63'), ciel_vannerie: g('ciel', 'Canisse', 'vannerie', 'mat', 20, 2, '#c2a76f'), ciel_jauni: g('ciel', 'Skaï jauni', 'skai', 'use', 8, 1, '#cdb888'),

  porte_cuir_cognac: g('porte', 'Cuir cognac', 'cuir', 'satine', 34, 2, '#8a4f2a'), porte_cuir_noir: g('porte', 'Cuir noir', 'cuir', 'satine', 34, 2, '#262524'), porte_velours_sapin: g('porte', 'Velours sapin', 'velours', 'mat', 20, 1, '#2f5a45'), porte_velours_brique: g('porte', 'Velours brique', 'velours', 'mat', 20, 1, '#a84a2a'),
  porte_skai_creme: g('porte', 'Skaï crème et rouge', 'skai', 'deux_tons', 26, 2, '#dfd2b4', '#9c2f27'), porte_skai_turquoise: g('porte', 'Skaï turquoise', 'skai', 'deux_tons', 26, 2, '#3f8f8b', '#e6dcc2'), porte_noyer: g('porte', 'Noyer et toile', 'bois', 'deux_tons', 40, 3, '#6b432b', '#c9b48c'), porte_toile: g('porte', 'Toile kaki', 'toile', 'mat', 14, 1, '#66664a'),

  planche_noyer: g('planche', 'Noyer verni', 'bois', 'brillant', 44, 3, '#6b432b'), planche_pin: g('planche', 'Pin huilé', 'bois', 'mat', 30, 3, '#b98a56'), planche_bois_use: g('planche', 'Bois usé', 'bois', 'use', 24, 2, '#7a634a'), planche_noir: g('planche', 'Noir mat', 'peinture', 'mat', 14, 1, '#232425'),
  planche_creme: g('planche', 'Peinture crème', 'peinture', 'satine', 16, 1, '#e4d8ba'), planche_rouge: g('planche', 'Peinture rouge', 'peinture', 'brillant', 18, 1, '#9c2f27'), planche_sauge: g('planche', 'Vert sauge', 'peinture', 'satine', 16, 1, '#7d9078'), planche_cuir: g('planche', 'Cuir tendu', 'cuir', 'satine', 46, 3, '#4a3226'), planche_ecaillee: g('planche', 'Peinture écaillée', 'peinture', 'use', 10, 1, '#5e7f86'),

  volant_noir: g('volant', 'Noir satiné', 'peinture', 'satine', 10, 1, '#1f2021'), volant_ivoire: g('volant', 'Ivoire', 'peinture', 'brillant', 14, 1, '#e6dcc2'), volant_rouge: g('volant', 'Rouge', 'peinture', 'brillant', 14, 1, '#9c2f27'), volant_cuir_havane: g('volant', 'Gaine havane', 'cuir', 'satine', 26, 1, '#7a4a2b'),
  volant_cuir_use: g('volant', 'Gaine usée', 'cuir', 'use', 16, 1, '#4a382c'), volant_noyer: g('volant', 'Noyer', 'bois', 'satine', 30, 2, '#6b432b'), volant_laine: g('volant', 'Housse de laine', 'laine', 'mat', 12, 1, '#b8ab90'),
} satisfies Record<string, Garniture>;
export type CleGarniture = keyof typeof GARNITURES;
export const estGarniture = (k: unknown): k is CleGarniture => typeof k === 'string' && Object.hasOwn(GARNITURES, k);
