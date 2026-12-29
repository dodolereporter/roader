/** Interfaces entre le cœur du jeu et le rendu. Unités : mètres ; x à droite, y en haut, z devant (repère main gauche de Babylon). */
import type { AbstractMesh, Camera, Scene, ShadowGenerator } from '@babylonjs/core';
import type { CleDuo, DonneesHumain, GenrePiece, ItemEnt, ModuleEnt, Pose, Vec3 } from '@roader/content';

import type { Poussieres } from './world/poussieres.ts';
import type { Traces } from './world/traces.ts';
import type { Assises } from './world/assises.ts';

export type Quality = 'bas' | 'moyen' | 'haut';
/** Ce que vise le regard : posé dans `mesh.metadata.pick` sur tout maillage interactif ou servant de support. */
export type Pick =
  | { t: 'item'; id: string } | { t: 'porte'; module: string; /** portière avant d'un véhicule */ cote?: 'G' | 'D' } | { t: 'siege'; module: string; seat: number } | { t: 'rideau'; module: string } | { t: 'casier'; module: string }
  | { t: 'attelage'; module: string; end: 'avant' | 'arriere' } | { t: 'module'; module: string } | { t: 'capot'; module: string } | { t: 'organe'; module: string; quoi: GenrePiece } | { t: 'sol' } | { t: 'lieu'; what: string };

export interface Env { hour: number; rain: number; wetness: number; /** 0 nuit, 1 plein jour */ day: number; time: number; camera: Vec3; quality: Quality; /** 0 : il pleut ; 1 : il neige ; -1 : rafales et neige coupées */ froid?: number; /** 0 nouvelle lune, 0,5 pleine lune ; négatif : ciel simple */ lune?: number; /** couleurs du pays : chaleur de la lumière (−1 froide, 1 chaude), puis vivacité */ region?: readonly [number, number] }
export interface WorldView {
  shadows: ShadowGenerator | null;
  /** Baladeuse d'atelier : éclaircit ce qu'on répare, 1 au repos. */
  lampe: number;
  /** Prêt quand la zone autour du point est affichable. */
  ready(p: Vec3, avance?: (part: number, quoi: string) => void): Promise<void>;
  /** Dernier éclair visible : le tonnerre le suit, d'autant plus tard qu'il est loin. */
  readonly foudre?: { n: string; d: number; force: number } | null;
  /** Ronds, sillages et gerbes d'eau. */
  remous?: { rond(x: number, z: number, force: number): void; gerbe(x: number, y: number, z: number, v: readonly [number, number, number], force: number, large: number): void };
  /** Poussière, embruns, fumées et gravillons ; traces au sol. */
  poussieres?: Poussieres; traces?: Traces; assises?: Assises; /** ombres dans les recoins, selon le réglage */ recoins?(oui: boolean): void;
  /** Mobilier léger heurté en (x, z) à la vitesse (vx, vz) : il part et reste couché. */
  renverser?: (x: number, z: number, vx: number, vz: number) => boolean;
  /** décor que l'on emporte : retirer ou remettre, viser */ decor?: { retirer(l: readonly string[], la: boolean): void; toutRendre(): void; viser(o: readonly number[], d: readonly number[], max: number): { lieu: string; cle: string; x: number; y: number; z: number; t: number; p: [number, number, number] } | null };
  /** Panneaux d'affichage du décor chargé : pied et lacet de la face. */ panneaux?(): readonly { x: number; y: number; z: number; yaw: number }[]; /** Armoires électriques des postes chargés. */ coffrets?(): readonly { x: number; y: number; z: number; yaw: number }[];
  /** Morceaux de la zone de départ déjà posés ; null si le monde ne les compte pas. */
  avancement?(): { fait: number; total: number; quoi: string } | null;
  update(dt: number, env: Env): void;
  setFerry(id: string, p: { x: number; z: number }, active: boolean): void;
  /** Pont élévateur : hauteur du plateau, et place de la roue jockey à soutenir. */
  setPont(id: string, h: number, bequille: number | null): void;
  setQuality(q: Quality): void;
  stats(): { tiles: number; draws: number };
  dispose(): void;
}
export type CreateWorldView = (scene: Scene, quality: Quality) => Promise<WorldView>;

/** Rendu des entités : reconstruit un module seulement si sa révision change. */
export interface EntityView {
  setModule(e: ModuleEnt): void; removeModule(id: string): void;
  poseModule(id: string, pose: Pose, motion: { speed: number; steer: number; brake: boolean; /** marche arrière engagée */ recul?: boolean; /** gaz de 0 à 1, connu du seul poste local */ gaz?: number | undefined; lights: boolean; wheelSpin: number[]; wheelComp: number[]; /** rapport engagé, à partir de 1 */ rapport?: number; /** avertisseur tenu : la main vient au centre du volant */ corne?: boolean }): void;
  setItem(e: ItemEnt): void; removeItem(id: string): void;
  setPlayer(id: string, avatar: DonneesHumain, name: string): void; removePlayer(id: string): void; /** bâti mais hors de vue, jusqu'à la prochaine pose */ masquerJoueur(id: string): void; /** se bâtit caché, avant d'être posé */ batirJoueur(id: string): void;
  /** corps complet et affiché */ corpsParu(id: string): boolean;
  posePlayer(id: string, s: { p: Vec3; yaw: number; /** lacet de la tête par rapport au buste */ tete?: number; /** portrait : regarde droit devant */ droit?: boolean; /** montre ses dents */ sourire?: boolean; pitch: number; /** allongé dans un hamac */ creux?: boolean; speed: number; crouch: boolean; seated: boolean; driver: boolean; emote: string | null; /** geste à deux : lequel, avec qui, quel rôle, secondes écoulées */ duo?: { geste: CleDuo; avec: string; role: 'a' | 'b'; t: number } | null; ragdoll: null | { t: number; flat: boolean; v: Vec3 }; holding: boolean; visible: boolean; /** allongé : `p` sur le matelas, `yaw` vers les pieds */ couche?: boolean; /** en l'air */ saut?: boolean; /** profondeur des pieds sous la surface */ eau?: number; nage?: boolean; vy?: number }): void;
  /** Fait jouer un geste au joueur le plus proche de ce point, s'il y en a un à portée. */
  gesteProche?(p: Vec3, rayon: number, geste: 'capot' | 'pont' | 'reparer' | 'porte' | 'pousser_porte' | 'bouton'): void;
  /** Bras et mains du conducteur local, aiguilles, rétroviseurs. `module` null = à pied. */
  setCockpit(module: string | null, seat: number, d: { speed: number; rpm: number; steer: number; fuel: number; temp: number }): void;
  /** Silhouette translucide de l'objet tenu ; ok colore en vert ou en rouge. */
  /** `reperes` : bords alignés, dans le monde */ ghost(item: ItemEnt | null, pose: Pose | null, ok: boolean, reperes?: readonly (readonly [Vec3, Vec3])[]): void;
  highlight(p: Pick | null): void;
  update(dt: number, env: Env, camera: Camera): void;
  meshesOf(id: string): AbstractMesh[];
}
export type CreateEntityView = (scene: Scene, world: WorldView, quality: Quality) => Promise<EntityView>;
