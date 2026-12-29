/** Gestes que l'on fait avec quelqu'un d'autre, sur invitation. L'animation porte le même nom dans models/humains/emotes/, un fichier par rôle. */
export interface GesteDuo {
  nom: string; /** dans l'invitation : « Lou vous propose de … » */ propose: string; /** secondes ; pour une boucle, la durée d'un tour */ duree: number;
  /** recommence jusqu'à ce que l'un des deux bouge */ tenu?: boolean; /** les jambes restent plantées, seul le buste joue */ buste?: boolean;
  /** mètres entre les deux au départ, face à face */ ecart: number; /** place à laisser libre autour du milieu, en mètres */ rayon: number; /** instant de la vignette, secondes */ pose: number;
  /** le serveur en tire une au hasard à chaque fois, la même pour tous */ tirage?: readonly string[]; /** version d'un autre geste : ni dans la roue, ni proposée seule */ cache?: boolean;
}
export const GESTES_DUO = {
  danse_duo: { nom: 'Danser à deux', propose: 'danser', duree: 9.6, tenu: true, ecart: 0.58, rayon: 0.95, pose: 1.2, tirage: ['danse_duo', 'danse_capt'] },
  danse_capt: { nom: 'Danser à deux', propose: 'danser', duree: 8.97, tenu: true, ecart: 1.1, rayon: 1.35, pose: 1, cache: true },
} as const satisfies Record<string, GesteDuo>;
export type CleDuo = keyof typeof GESTES_DUO;
/** Ceux que l'on peut proposer. */
export const CLES_DUO = (Object.keys(GESTES_DUO) as CleDuo[]).filter((c) => !(GESTES_DUO[c] as GesteDuo).cache);
/** Une danse tenue s'arrête d'elle-même au bout de ce temps, en secondes. */
export const DUO_MAX = 300;
