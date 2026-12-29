/** Pont entre la boucle de jeu et React. Le jeu publie au plus 10 fois par seconde ; React ne se redessine jamais à chaque image. */
import type { Nettete } from '../game/quality.ts';
import type { Flanc, PlaceCarrosserie } from '@roader/content';
import type { PosteGarniture, ZoneRevetement, VueTravaux, DonneesHumain, ItemEnt, ModuleEnt, Slot } from '@roader/content';
import type { Act, ActResult, Bac, FerryPhase, Player, PublicPlayer, Receipt, Trade } from '@roader/protocol';
import type { Quality } from '../render/api.ts';
import type { Consigne } from '../game/consignes.ts';

export type Panel = null | 'arrivee' | 'menu' | 'secours' | 'carte' | 'carnet' | 'garage' | 'vestiaire' | 'troc' | 'consigne' | 'radio' | 'reglages' | 'inviter' | 'telephone' | 'personnes' | 'credits' | 'mots' | 'compte' | 'pseudo';
/** Pont élévateur le plus proche, tel que l'atelier et le viseur le voient. */
/** Ce que l'atelier cadre de près : une pièce, ou un poste d'observation. */
export type Vise = Slot | 'dessous' | 'arriere' | 'pareChocsAR' | 'galerie' | 'phares';
export interface PontVu { id: string; /** assez près pour travailler */ pres: boolean; module: string | null; /** élément en partie sur le pont, et ce qui lui manque */ approche: { id: string; why: string } | null; /** pont pris par quelqu'un d'autre : le véhicule à soi, juste à côté, se répare au sol */ sol: string | null; /** véhicules garés dans la cour, qu'on peut faire pousser sur le pont */ cour: string[]; leve: boolean; /** au plus haut */ haut: boolean; mouvement: -1 | 0 | 1; /** flanc du véhicule tourné vers le grand côté de la halle : l'atelier s'ouvre sur lui */ large: 'gauche' | 'droite' }
export interface Hint { key: string; label: string }
export interface UiState {
  status: 'chargement' | 'jeu' | 'coupure' | 'erreur' | /** la partie a été reprise sur un autre appareil */ 'ailleurs'; progress: string; /** part chargée, de 0 à 1 */ avance: number; error: string;
  mode: 'volant' | 'passager' | 'pied' | 'bord'; panel: Panel; touch: boolean;
  speed: number; hand: boolean; convoy: string[]; /** angles d'attelage en radians */ angles: number[]; surface: string;
  hour: number; rain: number; ping: number; fps: number;
  pos: [number, number, number]; heading: number; place: string;
  /** nom de la manette qui sert en ce moment ; null : clavier, souris ou doigt */ manette: string | null; hints: Hint[]; held: ItemEnt | null; /** façon de poser ce qu'on tient ; null : rien à poser ici */ pose: 'libre' | 'alignee' | null; toast: { id: number; text: string; action?: { nom: string; faire(): void }; fil?: string; /** pièce de personnalisation gagnée : sa carte s'affiche un moment */ piece?: { cle: string; rarete: string } }[]; receipt: Receipt | null;
  /** convoi dont on lit ou laisse les mots */ motSur: string | null;
  me: Player | null; players: (PublicPlayer & { pos: [number, number, number] | null; /** ne partage pas sa place : visible dans le monde, jamais sur la carte */ tu?: boolean })[]; modules: ModuleEnt[]; items: ItemEnt[];
  /** annonces en poche et papiers proches */ courses: VueTravaux | null; /** étape de chaque travail en poche, par annonce */ consignes: Record<string, Consigne>; /** cases de carte dévoilées, clé « i,j » ; un nouvel ensemble à chaque ajout ; null : pas de voile sur ce serveur */ carteVue: Set<string> | null;
  bac: Bac | null; ferry: FerryPhase | null; trade: Trade | null; invite: string; pont: PontVu | null; /** remorque atelier garée à côté : on travaille sans pont */ roulant: boolean; /** élément montré par l'atelier : la vue le cadre */ travaux: { module: string; flanc: 'gauche' | 'droite'; /** partie travaillée, cadrée de près */ vise?: Vise | null; /** l'atelier s'allume : on choisit des teintes */ clair?: boolean; /** habitacle ou caisse vus du dedans : la partie à cadrer */ dedans?: PosteGarniture | ZoneRevetement } | null; target: string | null; waypoint: [number, number] | null;
  /** test de fluidité : étape en cours, puis son résultat */ test: { etape: string; texte: string } | null;
  /** niveau de rendu réellement en service */ qualite: Quality | null; /** taille de l'image dessinée, en points */ dessin: [number, number] | null; /** viseur de l'appareil photo sorti */ viseur: boolean; /** photos prises, pour l'éclair de l'obturateur */ photos: number; /** adresse locale de la dernière photo, pour l'aperçu */ photo: string;
}
export interface Settings { quality: Quality | 'auto'; nettete: Nettete; fov: number; sens: number; invertY: boolean; volume: number; engine: number; radio: number; ambiance: number; motion: boolean; /** recevoir les gestes à deux proposés par d'autres */ invitations: boolean; /** poussière, embruns, fumées ; traces de roues ; pluie, buée et saleté sur le pare-brise */ particules: boolean; traces: boolean; parebrise: boolean; /** finesse et cadence des glaces */ retros: 'auto' | 'legers' | 'detailles'; /** ombre douce sous les véhicules ; rafales, neige qui tombe, lune, voie lactée, arc-en-ciel */ contact: boolean; ciel: boolean; /** agrandissement du texte des planches */ texte: number; /** papiers et mots qui s'affichent d'eux-mêmes */ aides: boolean; assist: boolean; /** pose des objets : libre, ou alignée sur ce qui est à côté */ poseLibre: boolean; seat: number; keys: Record<string, string>; /** bouton de manette tenu pour parler dans la CB, parmi ceux qui ne servent à rien assis dans un véhicule */ boutonCb: number }
/** Codes physiques : ZQSD sur AZERTY, WASD sur QWERTY. */
export const DEFAULT_KEYS: Record<string, string> = {
  avant: 'KeyW', arriere: 'KeyS', gauche: 'KeyA', droite: 'KeyD', frein: 'Space', main: 'KeyX', courir: 'ShiftLeft', accroupi: 'KeyC',
  agir: 'KeyE', secondaire: 'KeyF', carte: 'KeyM', carnet: 'KeyJ', garage: 'KeyG', radio: 'KeyR', klaxon: 'KeyH', menu: 'Escape',
  telephone: 'KeyT', parler: 'KeyB', micro: 'KeyN', ecrire: 'Enter', geste: 'KeyV', aligner: 'KeyZ', sac: 'KeyI',
};
export const DEFAULT_SETTINGS: Settings = { quality: 'auto', nettete: 'auto', fov: 72, sens: 1, invertY: false, volume: 0.7, engine: 0.8, radio: 0.8, ambiance: 0.8, motion: true, invitations: true, particules: true, traces: true, parebrise: true, retros: 'auto', contact: true, ciel: true, texte: 1, aides: true, assist: true, poseLibre: false, seat: 0, keys: { ...DEFAULT_KEYS }, boutonCb: 13 };

/** Vrai modèle montré à côté d'un écran, dans la place laissée par `.scene3d`. */
export type Presente = { genre: 'joueur'; avatar: DonneesHumain; /** lèvres ouvertes, pour voir les dents */ sourire?: boolean; /** sur le tabouret, comme au volant */ assis?: boolean; /** angle voulu, en radians : 0 de face */ angle?: number; plan: 'pied' | 'visage' | 'coiffure' | 'chaussures' | 'jambes' | 'buste' | 'dos' } | { genre: 'objet'; item: ItemEnt } | { genre: 'module'; /** rien du monde autour : fond uni */ seul?: boolean; ent: ModuleEnt; /** reste de trois quarts avant, sans faire le tour */ pose?: boolean };
/** Ce qu'on photographie pour une liste, et comment on le cadre. */
/** Échantillon d'intérieur : la vraie pièce du véhicule, ou un carré de paroi, dans la matière choisie. */
export interface Matiere { type: 'matiere'; module: ModuleEnt; ou: PosteGarniture | ZoneRevetement; cle: string | null }
export type Sujet = ItemEnt | ModuleEnt | Matiere | { type: 'humain'; avatar: DonneesHumain; /** pris dans ce geste */ geste?: string };
export type Cadre = /** pièce de carrosserie seule, comme sur un étal */ `seule-${PlaceCarrosserie}` | `piece-${Vise}` | /** un seul trait du visage, de près */ 'yeux' | 'nez' | 'bouche' | 'machoire' | 'oreilles' | 'dents' | /** un bout de peau : tatouage, ongles */ `zone-${'bras' | 'epaule' | 'mollet' | 'cou' | 'main' | 'joue'}_${'G' | 'D'}` | 'matiere' | 'entier' | 'livree' | 'roue' | 'visage' | 'tete' | 'buste' | 'jambes' | 'pieds' | 'corps' | 'silhouette' | 'geste';
/** Partie désignée du doigt sur le modèle, et son cadre à l'écran, en pixels. */
export interface Touche { zone: 'roues' | 'toit' | 'caisse' | 'avant' | 'arriere' | 'cheveux' | 'visage' | 'haut' | 'bas' | 'chaussures'; x: number; y: number; l: number; h: number }
/** Fourni par le jeu, utilisé par l'interface. */
export interface GameApi {
  act(a: Act): Promise<ActResult>; open(p: Panel): void; settings(s: Partial<Settings>): void; waypoint(p: [number, number] | null): void;
  /** Aperçu local d'un plan de garage avant validation ; null annule. */
  preview(m: ModuleEnt | null): void;
  /** Un seul modèle à la fois ; null range tout. */
  presenter(p: Presente | null): void; tourner(dx: number, dy: number): void; /** au-delà de 1, on recule */ zoomer(k: number): void;
  /** Photo d'un modèle du jeu, pour les listes. Chaîne vide si elle n'a pas pu être prise. */
  /** Suit une invitation reçue : la liaison reprend avec elle. */ lier(code: string): void; vignette(q: Sujet, cadre?: Cadre): Promise<string>; /** prépare la cabine d'essayage pendant qu'on fait autre chose */ prechauffer(): void; /** Ce que désigne un point de l'écran sur le modèle montré. */ toucher(x: number, y: number): Touche | null; /** Où se trouve une pièce du véhicule à l'écran. */ /** Cotes du véhicule travaillé, à l'écran : longueur, largeur, hauteur, chacune en deux points. */ cotes(): [number, number, number, number][] | null; situer(q: Vise): Touche | null; /** L'endroit de la tôle peinte sous ce point de l'écran. */ coller(x: number, y: number, flanc?: boolean): { cote: Flanc; at: number; y: number } | null; /** Distance jusqu'à un objet posé ou rangé, en mètres ; null s'il n'est nulle part dans le monde. */ ecart(item: string): number | null; /** où il est dans le monde, meuble ou véhicule compris */ lieu(item: string): readonly [number, number, number] | null; /** pourquoi la boîte à gants ou le coffre ne s'ouvre pas d'ici, ou null */ casier(module: string, cle: 'gants' | 'coffre'): string | null;
  touch(t: Partial<{ steer: number; throttle: number; brake: number; hand: boolean; fwd: number; side: number; run: boolean; jump: boolean; crouch: boolean }>): void;
  look(dx: number, dy: number): void; press(key: 'agir' | 'secondaire' | 'klaxon' | 'geste'): void; rotateHeld(d: number): void; /** pose libre ou alignée ; le choix est gardé */ basculerPose(): void; photo(): void; resume(): void; /** mesure ce qui coûte, de jour puis de nuit ; tout est remis en place ensuite */ fluidite(avance: (part: number, etape: string) => void, arret: AbortSignal): Promise<string>;
}
let state: UiState = { status: 'chargement', test: null, progress: 'Ouverture de la route', avance: 0, error: '', mode: 'volant', panel: null, touch: false, speed: 0, hand: true, convoy: [], angles: [], surface: 'asphalte',
  hour: 17.4, rain: 0, ping: 0, fps: 0, pos: [0, 0, 0], heading: 0, place: '', manette: null, hints: [], held: null, pose: null, toast: [], receipt: null, motSur: null, me: null, players: [], modules: [], items: [], courses: null, consignes: {}, carteVue: null, bac: null, ferry: null, trade: null, invite: '', pont: null, roulant: false, travaux: null, target: null, waypoint: null, qualite: null, dessin: null, viseur: false, photos: 0, photo: '' };
const subs = new Set<() => void>();
let toastId = 0;
/** Cartes de trouvaille en attente, et vrai tant qu'une est à l'écran. */ const trouvailles: { text: string; piece: { cle: string; rarete: string } }[] = []; let carte = false;
function suivante() { const t = trouvailles.shift(); carte = !!t; if (!t) return; const id = ++toastId; ui.set({ toast: [...state.toast.slice(-2), { id, ...t }] }); setTimeout(() => { ui.set({ toast: state.toast.filter((q) => q.id !== id) }); suivante(); }, trouvailles.length ? 3600 : 6000); }
/** Instant du dernier geste sur la grande carte : le monde caché derrière elle attend qu'il finisse. */
export const surCarte = { geste: -1e9 };
export const ui = {
  get: () => state,
  set(p: Partial<UiState>) { state = { ...state, ...p }; for (const f of subs) f(); },
  sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Une pièce vient d'être gagnée. Plusieurs d'un coup : leurs cartes passent l'une après l'autre. */
  gagne(cle: string, text: string, rarete: string) { trouvailles.push({ text, piece: { cle, rarete } }); if (!carte) suivante(); },
  /** Retire les messages d'un fil devenus faux. */
  taire(fil: string) { if (state.toast.some((t) => t.fil === fil)) ui.set({ toast: state.toast.filter((t) => t.fil !== fil) }); },
  /** `fil` : les messages d'un même fil se remplacent, un seul à l'écran. */
  toast(text: string, action?: { nom: string; faire(): void }, fil?: string) { const id = ++toastId; ui.set({ toast: [...state.toast.filter((t) => t.text !== text && (!fil || t.fil !== fil)).slice(-2), { id, text, action, fil }] }); setTimeout(() => ui.set({ toast: state.toast.filter((t) => t.id !== id) }), action ? 9000 : 5200); },
};
export const loadSettings = (): Settings => { try { const s = JSON.parse(localStorage.getItem('roader.reglages') ?? '{}'); return { ...DEFAULT_SETTINGS, ...s, keys: { ...DEFAULT_KEYS, ...s.keys } }; } catch { return { ...DEFAULT_SETTINGS }; } };
export let settings = loadSettings();
export const setSettings = (s: Settings) => { settings = s; localStorage.setItem('roader.reglages', JSON.stringify(s)); };
/** Planche d'où l'on vient : Échap et Fermer y ramènent avant de rendre la route. Tenu par l'interface à chaque changement de planche. */
/** Meuble dont on vient de demander le contenu : le rangement s'ouvre dessus. */
export const casierVise: { id: string | null; /** ouvert par la touche du sac */ soi?: boolean } = { id: null };
export const retour: { vers: Panel } = { vers: null };
