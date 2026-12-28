/** Revêtements d'habitation : papiers peints, lambris, carrelages, sols et peintures des caisses fermées. Aucune géométrie en plus : la paroi change de matière et de motif. L'ordre des tables est celui des menus. */
import type { Finition } from './garnitures.ts';
import { isBox, type ModuleSpec } from './index.ts';
export const ZONE_LABEL = { mur: 'Murs', soubassement: 'Bas des murs', sol: 'Sol', plafond: 'Plafond' } as const;
export type ZoneRevetement = keyof typeof ZONE_LABEL;
export type MatiereRevetement = 'papier' | 'peinture' | 'bois' | 'carrelage' | 'lino' | 'toile' | 'moquette' | 'vannerie';
export type MotifRevetement = 'rayures' | 'fleurettes' | 'cercles' | 'feuillage' | 'deux_tons' | 'lambris' | 'metro' | 'carreaux' | 'damier' | 'tomettes' | 'granito' | 'hongrie';
/** `couleurs` : le fond, puis le dessin ou le joint. */
export interface Revetement { nom: string; zone: ZoneRevetement; matiere: MatiereRevetement; finition: Finition; motif: MotifRevetement | null; couleurs: readonly [string] | readonly [string, string]; prix: number; /** matériaux */ mat: number }
const r = (zone: ZoneRevetement, nom: string, matiere: MatiereRevetement, finition: Finition, motif: MotifRevetement | null, prix: number, mat: number, ...couleurs: [string] | [string, string]): Revetement => ({ nom, zone, matiere, finition, motif, couleurs, prix, mat });
export const REVETEMENTS = {
  mur_rayures_sauge: r('mur', 'Rayures vert sauge', 'papier', 'mat', 'rayures', 16, 1, '#d9d3bb', '#8b9b80'),
  mur_rayures_brique: r('mur', 'Rayures brique', 'papier', 'mat', 'rayures', 16, 1, '#e4d6b8', '#a8583c'),
  mur_fleurettes_bleues: r('mur', 'Fleurettes bleues', 'papier', 'mat', 'fleurettes', 18, 1, '#ece3cc', '#56749a'),
  mur_fleurettes_roses: r('mur', 'Fleurettes passées', 'papier', 'use', 'fleurettes', 12, 1, '#e2d3b8', '#b27a72'),
  mur_cercles_orange: r('mur', 'Cercles années 70', 'papier', 'mat', 'cercles', 20, 1, '#d98a3a', '#7a3d1e'),
  mur_cercles_olive: r('mur', 'Cercles olive', 'papier', 'use', 'cercles', 14, 1, '#a59a5c', '#4f4c2c'),
  mur_feuillage: r('mur', 'Feuillage sapin', 'papier', 'mat', 'feuillage', 22, 1, '#d8d2b6', '#3d5f4a'),
  mur_feuillage_nuit: r('mur', 'Feuillage de nuit', 'papier', 'satine', 'feuillage', 24, 1, '#24383a', '#7d9078'),
  mur_blanc: r('mur', 'Blanc cassé', 'peinture', 'mat', null, 10, 1, '#e9e2d0'),
  mur_sauge: r('mur', 'Vert sauge', 'peinture', 'mat', null, 10, 1, '#94a289'),
  mur_ocre: r('mur', 'Ocre jaune', 'peinture', 'mat', null, 10, 1, '#c99a45'),
  mur_bleu: r('mur', 'Bleu de mer', 'peinture', 'satine', null, 12, 1, '#5f8799'),
  mur_terre: r('mur', 'Terre de Sienne', 'peinture', 'mat', null, 10, 1, '#a8633f'),
  mur_creme_vert: r('mur', 'Crème et vert wagon', 'peinture', 'deux_tons', 'deux_tons', 16, 2, '#33594b', '#e4d8ba'),
  mur_blanc_bleu: r('mur', 'Blanc et bleu', 'peinture', 'deux_tons', 'deux_tons', 16, 2, '#4d7690', '#e9e2d0'),
  mur_chaux_usee: r('mur', 'Peinture écaillée', 'peinture', 'use', null, 6, 0, '#cfc6ae'),
  mur_lambris_pin: r('mur', 'Lambris de pin', 'bois', 'satine', 'lambris', 34, 4, '#c79a62'),
  mur_lambris_blanc: r('mur', 'Lambris blanchi', 'bois', 'use', 'lambris', 30, 4, '#ddd6c4'),
  bas_lambris_miel: r('soubassement', 'Lambris miel', 'bois', 'satine', 'lambris', 28, 3, '#b98048'),
  bas_lambris_noyer: r('soubassement', 'Lambris noyer', 'bois', 'brillant', 'lambris', 38, 3, '#6b432b'),
  bas_lambris_vert: r('soubassement', 'Lambris peint vert', 'bois', 'satine', 'lambris', 30, 3, '#4c6a58'),
  bas_lambris_gris: r('soubassement', 'Lambris grisé', 'bois', 'use', 'lambris', 22, 2, '#8f897b'),
  bas_metro_blanc: r('soubassement', 'Carreaux de métro', 'carrelage', 'brillant', 'metro', 36, 3, '#ebe7da', '#8d877a'),
  bas_metro_vert: r('soubassement', 'Carreaux vert bouteille', 'carrelage', 'brillant', 'metro', 40, 3, '#2f5a48', '#c9c2ae'),
  bas_carreaux_bleu: r('soubassement', 'Petits carreaux bleus', 'carrelage', 'satine', 'carreaux', 34, 3, '#5f8a9c', '#ded7c4'),
  bas_blanc: r('soubassement', 'Blanc satiné', 'peinture', 'satine', null, 10, 1, '#e6dfcd'),
  bas_brun: r('soubassement', 'Brun tabac', 'peinture', 'satine', null, 10, 1, '#5c4433'),
  bas_toile: r('soubassement', 'Toile de jute', 'toile', 'mat', null, 16, 1, '#b39a6b'),
  sol_damier: r('sol', 'Damier noir et blanc', 'lino', 'satine', 'damier', 30, 2, '#dcd6c6', '#262626'),
  sol_damier_brique: r('sol', 'Damier brique et crème', 'lino', 'use', 'damier', 22, 2, '#d8caa8', '#94482f'),
  sol_tomettes: r('sol', 'Tomettes', 'carrelage', 'mat', 'tomettes', 44, 4, '#a9583a', '#9c8c74'),
  sol_carreaux_gris: r('sol', 'Grès gris', 'carrelage', 'mat', 'carreaux', 36, 4, '#8c8a83', '#5d5a54'),
  sol_terrazzo: r('sol', 'Granito', 'carrelage', 'satine', 'granito', 48, 4, '#cfc8b8', '#7d4a36'),
  sol_hongrie: r('sol', 'Point de Hongrie', 'bois', 'satine', 'hongrie', 56, 5, '#a9793f'),
  sol_hongrie_fume: r('sol', 'Point de Hongrie fumé', 'bois', 'mat', 'hongrie', 60, 5, '#5f4632'),
  sol_plancher_gris: r('sol', 'Plancher grisé', 'bois', 'use', null, 24, 3, '#938b7c'),
  sol_plancher_miel: r('sol', 'Plancher miel', 'bois', 'brillant', null, 38, 4, '#b87f43'),
  sol_jonc: r('sol', 'Jonc de mer', 'vannerie', 'mat', null, 24, 2, '#b59f6d'),
  sol_moquette_brune: r('sol', 'Moquette brune', 'moquette', 'mat', null, 18, 1, '#5a4433'),
  sol_moquette_verte: r('sol', 'Moquette mousse', 'moquette', 'mat', null, 18, 1, '#5c6644'),
  plafond_blanc: r('plafond', 'Blanc mat', 'peinture', 'mat', null, 10, 1, '#ece7da'),
  plafond_ciel: r('plafond', 'Bleu ciel', 'peinture', 'mat', null, 10, 1, '#a9c3c9'),
  plafond_creme_use: r('plafond', 'Crème jaunie', 'peinture', 'use', null, 6, 0, '#ddcfa8'),
  plafond_lambris: r('plafond', 'Lambris clair', 'bois', 'satine', 'lambris', 34, 4, '#d2ad78'),
  plafond_canisse: r('plafond', 'Canisse', 'vannerie', 'mat', null, 20, 2, '#c2a76f'),
  plafond_toile: r('plafond', 'Toile tendue', 'toile', 'mat', null, 16, 1, '#d8ccb0'),
} satisfies Record<string, Revetement>;
export type CleRevetement = keyof typeof REVETEMENTS;
export type Revetements = Partial<Record<ZoneRevetement, CleRevetement>>;
export const estRevetement = (k: unknown): k is CleRevetement => typeof k === 'string' && Object.hasOwn(REVETEMENTS, k);
/** Parois à habiller : celles des caisses fermées ordinaires. Les remorques modelées d'une pièce gardent leur intérieur. */
export const zonesRevetement = (s: ModuleSpec): ZoneRevetement[] => (isBox(s.kind) && !s.modele ? Object.keys(ZONE_LABEL) as ZoneRevetement[] : []);
