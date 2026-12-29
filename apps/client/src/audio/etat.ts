/** Ce que le jeu dit au son à chaque image : le SoundState d'origine, plus des détails facultatifs. Un champ absent garde un comportement plausible. */
import type { MOTEURS, Vec3 } from '@roader/content';
import type { SoundState } from '../game/audio.ts';

export type TypeMoteur = keyof typeof MOTEURS;
/** mer : ressac ; lac : clapot ; rivière : courant */
export type EauSon = 'mer' | 'lac' | 'riviere';
export interface VoisinSon { id: string; p: Vec3; speed: number; wear: number; typeMoteur?: TypeMoteur; /** avertisseur tenu */ klaxon?: boolean; /** famille de l'avertisseur, voir avertisseurDe */ avertisseur?: string; /** régime du jeu, 760 à 5600 ; estimé d'après la vitesse sinon */ rpm?: number; charge?: number; /** 0 en vue directe, 1 caché par le relief ou un bâtiment */ masque?: number }
export interface EtatSon extends Omit<SoundState, 'others'> {
  others: VoisinSon[]; /** réglages du joueur, 0 à 1 : tout sauf les moteurs, l'interface et la radio */ ambiance?: number; radio?: number;
  typeMoteur?: TypeMoteur; /** rapport engagé, 1 à 8 ; estimé d'après la vitesse sinon */ rapport?: number;
  /** pente dans le sens de la marche, 0,1 = 10 % de montée */ pente?: number; /** kg, remorques comprises */ masseTractee?: number; /** kg du véhicule seul */ masse?: number; nbRemorques?: number;
  /** 0 fermée, 1 ouverte */ fenetre?: number; portiere?: number; /** 0 tôle nue, 1 très isolé */ isolation?: number; pont?: boolean; turbo?: boolean;
  /** 0 à 1 */ freinage?: number; /** 0 sec, 1 détrempé ; la pluie sinon */ humidite?: number; biome?: string; /** 0 à 1 */ orage?: number; /** dernier éclair vu à l'écran ; un champ absent laisse tomber la foudre au hasard */ eclair?: { n: string; d: number; force: number } | null;
  /** on est dans une caravane : le moteur est devant, derrière deux cloisons */ caravane?: boolean; /** balayages par seconde, 0 à l'arrêt */ essuieGlaces?: number; clignotant?: boolean; ventilation?: number;
  /** 0 origine, 1 échappement libre */ echappement?: number; /** bande rugueuse sous les roues */ bande?: boolean; /** à-coup vertical de la caisse, en m/s : nid-de-poule, dos d'âne */ tasse?: number;
  /** nature de l'eau dont `water` donne la proximité */ eau?: EauSon; /** eau au-dessus des semelles, en mètres */ fond?: number; nage?: boolean; /** tête sous l'eau : 0 à 1 */ sousEau?: number;
  /** pont élévateur le plus proche ; `sens` : 1 monte, -1 descend, 0 immobile */ eleve?: { p: Vec3; sens: 1 | -1 | 0; h: number } | null;
}
