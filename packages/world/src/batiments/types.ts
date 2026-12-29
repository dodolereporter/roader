/**
 * Plans de bâtiments et de lieux : données pures, déterministes, sans moteur de rendu.
 * Repère du monde : x, y en haut, z, en mètres ; lacet au sens de Babylon (l'axe +z local devient (sin, cos)).
 * Repère local d'une parcelle : +z s'éloigne de la voie, z = 0 est la limite sur rue, x vers la droite quand on regarde le fond.
 */
import type { NomSource, Slot } from '@roader/content';

export interface Cadre { x: number; y: number; z: number; /** direction unitaire de l'axe +z local */ fx: number; fz: number; yaw: number }
export type Teinte = readonly [number, number, number];

/** Ce qu'un plan demande au monde. Tout le reste est interne : n'importe quel générateur peut le fournir. */
export interface Terrain {
  /** altitude du sol terrassé */ sol(x: number, z: number): number;
  /** chaussée la plus proche à moins de `max` mètres : distance à l'axe, demi-largeur, altitude, tangente */ route(x: number, z: number, max: number): { id: string; dist: number; demi: number; y: number; tx: number; tz: number; x: number; z: number } | null;
  /** distance signée au bord de l'eau, négative dans l'eau, grande s'il n'y en a pas */ eau(x: number, z: number): number;
}
/** Exemplaire d'un modèle de `fiches.json`. Rotation appliquée dans l'ordre roulis, tangage, lacet. */
export interface Objet { modele: string; x: number; y: number; z: number; yaw: number; tangage?: number; roulis?: number; /** échelle par axe local */ ech?: readonly [number, number, number]; teinte?: Teinte; /** 0 neuf, 1 ruiné */ usure: number;
  /** pièce articulée : le modèle a son origine sur la charnière `p` (repère de l'objet porteur) et tourne de `a` autour de l'axe local */ charniere?: { p: readonly [number, number, number]; axe: 'x' | 'y'; a: number } }
/** Boîte orientée, mêmes champs que Box de statics.ts : collision de tout ce qui paraît solide. */
export interface Solide { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; genre: 'mur' | 'objet' | 'epave' | 'cloture' | 'sol' }
/** Rectangle au sol, orienté. */
export interface Rect { x: number; z: number; yaw: number; w: number; d: number }

/** Allée carrossable : ligne brisée au pas d'un mètre environ, en coordonnées du monde. */
export interface Voie { pts: readonly (readonly [number, number])[]; demi: number; genre: 'allee' | 'acces' | 'pieton' }
/** Surface de sol à dessiner. `cour` : terre tassée et ornières ; `gravier`, `dalle`, `chemin`. */
export interface Sol extends Rect { genre: 'cour' | 'gravier' | 'dalle' | 'enrobe' }
/** Porte qu'on franchit : la zone devant elle reste vide. */
export interface Porte { x: number; y: number; z: number; /** direction de sortie */ fx: number; fz: number; w: number; h: number }
export interface Lampe { x: number; y: number; z: number; portee: number; c: Teinte; /** allumée en permanence */ toujours?: boolean; /** source de la table commune (lumieres.ts) ; sinon devinée d'après l'usage */ s?: NomSource }
export interface Enseigne { x: number; y: number; z: number; yaw: number; w: number; h: number; texte: string; sous?: string }
export interface Place { x: number; y: number; z: number; yaw: number; long: number }

export type Vehicule = 'mini' | 'utilitaire' | 'sport' | 'camion' | 'pickup' | 'bus';
/** Pièce récupérable. `modele` : partie visible à masquer une fois la pièce prise (absent si elle fait corps avec la carcasse). */
export interface PieceEpave { id: string; slot: Slot | 'radiateur' | 'boite' | 'freins'; label: string; /** 0 à 1 */ etat: number; teinte?: Teinte; modele?: string; /** clé mécanique : MOTEURS, BOITES, PNEUS, RADIATEURS, FREINS de @roader/content */ technique?: string; /** point visé pour la démonter, en coordonnées du monde */ x: number; y: number; z: number }
/** Épave fouillable, posée au sol, accessible à pied sur tout son tour. */
export interface Epave extends Omit<Objet, 'modele' | 'ech' | 'charniere'> { id: string; vehicule: Vehicule; /** encombrement, portes fermées */ long: number; larg: number; haut: number; pose: 'roues' | 'cales'; teinte: Teinte; /** ouverture du capot et des portes, 0 à 1 */ capot: number; porteG: number; porteD: number; pieces: PieceEpave[]; /** où se tenir : devant le capot, à la porte gauche, à la porte droite */ postes: { x: number; z: number }[] }

/** Plate-forme demandée au terrain : plan incliné, raccordé au relief sur `fondu` mètres. */
export interface Terrassement { x: number; z: number; fx: number; fz: number; /** demi-largeur, profondeur avant (négative) et arrière en repère local */ hw: number; z0: number; z1: number; y: number; /** pentes selon x et z locaux */ px: number; pz: number; fondu: number; /** raccord côté voie, court pour ne jamais déformer la chaussée */ fonduAvant: number }

/** Percement d'une façade. u : axe horizontal vu de dehors, de gauche à droite, 0 au milieu ; v : bas, depuis le plancher du rez-de-chaussée. */
export interface Ouverture { u: number; v: number; w: number; h: number; modele: string; genre: 'fenetre' | 'porte' | 'vide'; volets?: string; balcon?: string; teinte?: Teinte; teinteVolets?: Teinte; /** encadrement saillant */ cadre?: Teinte; jardiniere?: boolean; /** hauteur de la menuiserie par rapport à son modèle */ etire?: number }
export interface Facade { ouvertures: Ouverture[]; /** percements de la première version du monde : l'habillage des rues y cale encore son butin et ses scènes, pour que rien ne change de place dans les parties en cours */ origine?: Ouverture[]; /** pas de percement ni de débord de ce côté */ mitoyen?: boolean }
export type MatiereMur = 'enduit' | 'moellons' | 'pierre' | 'brique' | 'bardage' | 'beton' | 'tole' | 'planches';
/** Corps de bâtiment : murs droits, percements réels, toit à débords. Façades : 0 = -z local (rue), 1 = +x, 2 = +z, 3 = -x. */
/** Matière et teinte d'une surface intérieure. */
export interface Peinture { m: MatiereMur | 'chene' | 'carrelage'; t: Teinte }
export interface Corps {
  /** salle publique du rez-de-chaussée : hauteur du faux plafond et matières */ salle?: { h: number; mur: Peinture; bas?: Peinture & { h: number }; sol: Peinture; plafond: Peinture };
  id: string; x: number; z: number; yaw: number; w: number; d: number; /** altitude du plancher du rez-de-chaussée */ y: number; /** le soubassement descend jusque-là, sous le terrain partout */ bas: number;
  niveaux: number[]; /** épaisseur des murs */ ep: number; murs: MatiereMur; teinte: Teinte; /** matière du rez-de-chaussée et des chaînes d'angle, si elle diffère */ socle: { h: number; matiere: MatiereMur; teinte: Teinte }; chaines?: { matiere: MatiereMur; teinte: Teinte }; haut?: { depuis: number; matiere: MatiereMur; teinte: Teinte };
  toit: { genre: 'pignon' | 'croupe' | 'appentis' | 'terrasse'; /** hauteur du comble */ h: number; /** faîtage parallèle à x ou à z */ faite: 'x' | 'z'; debord: number; rive: number; couverture: 'tuiles' | 'ardoise' | 'tole'; teinte: Teinte };
  facades: [Facade, Facade, Facade, Facade]; /** corps creux : murs intérieurs, plancher et plafond */ visitable: boolean; /** vides d'escalier dans le plancher d'un niveau */ tremies: { x0: number; z0: number; x1: number; z1: number; niveau: number }[]; cloisons: { x0: number; z0: number; x1: number; z1: number; niveau: number; portes: { t: number; w: number }[] }[]; usure: number; gouttieres: boolean; /** devanture de boutique : couleur de son bandeau de bois */ devanture?: Teinte;
}
/** Pièce ouverte au public, livrée vide : centre au plancher, dimensions intérieures, porte sur le côté -z à l'abscisse `porteU` (repère de la pièce). */
export interface Piece { usage: 'cafe' | 'epicerie' | 'poste' | 'chapelle'; x: number; y: number; z: number; yaw: number; w: number; d: number; /** sous plafond */ h: number; porteU: number; /** 0 bourg, 1 marin, 2 refuge, 3 soleil */ caractere: 0 | 1 | 2 | 3; nuance: 0 | 1 | 2; /** percements des murs de la salle, porte comprise : côté 0 = -z (la rue), 1 = +x, 2 = +z, 3 = -x ; u selon x (0, 2) ou z (1, 3) ; bas depuis le plancher */ ouvertures: { cote: 0 | 1 | 2 | 3; u: number; w: number; bas: number; h: number }[] }
export type GenrePlan = 'casse' | 'maison' | 'garage' | 'motel' | 'pension' | 'cafe' | 'embarcadere' | 'poste' | 'ferme' | 'jardin';
export interface Plan {/** volées de marches le long d'une façade : rien ne s'y pose */ volees?: { x: number; z: number; yaw: number; w: number; d: number }[]; 
  id: string; genre: GenrePlan; graine: number; cadre: Cadre; /** emprise occupée, en repère local */ emprise: { x0: number; z0: number; x1: number; z1: number };
  objets: Objet[]; corps: Corps[]; epaves: Epave[]; solides: Solide[]; voies: Voie[]; sols: Sol[]; portes: Porte[]; lampes: Lampe[]; enseignes: Enseigne[]; places: Place[]; /** ponts élévateurs à déclarer dans PONTS (ponts.ts) : centre, dessus de dalle, axe de passage, hauteur libre */ ponts?: { x: number; y: number; z: number; yaw: number; libre: number }[]; terrassement: Terrassement | null; /** pièces où l'on entre, à meubler */ pieces?: Piece[];
}
