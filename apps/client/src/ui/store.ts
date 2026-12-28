/** Pont entre la boucle de jeu et React. Le jeu publie au plus 10 fois par seconde ; React ne se redessine jamais à chaque image. */
import type { VueTravaux, DonneesHumain, ItemEnt, ModuleEnt, Slot } from '@roader/content';
import type { Act, ActResult, Bac, FerryPhase, Player, PublicPlayer, Receipt, Trade } from '@roader/protocol';
import type { Quality } from '../render/api.ts';

export type Panel = null | 'arrivee' | 'menu' | 'secours' | 'carte' | 'carnet' | 'garage' | 'vestiaire' | 'troc' | 'consigne' | 'radio' | 'reglages' | 'inviter' | 'telephone' | 'personnes' | 'credits' | 'mots';
/** Pont élévateur le plus proche, tel que l'atelier et le viseur le voient. */
/** Ce que l'atelier cadre de près : une pièce, ou un poste d'observation. */
export type Vise = Slot | 'dessous' | 'arriere';
export interface PontVu { id: string; /** assez près pour travailler */ pres: boolean; module: string | null; /** élément en partie sur le pont, et ce qui lui manque */ approche: { id: string; why: string } | null; /** véhicules garés dans la cour, qu'on peut faire pousser sur le pont */ cour: string[]; leve: boolean; /** au plus haut */ haut: boolean; mouvement: -1 | 0 | 1; /** flanc du véhicule tourné vers le grand côté de la halle : l'atelier s'ouvre sur lui */ large: 'gauche' | 'droite' }
export interface Hint { key: string; label: string }
export interface UiState {
  status: 'chargement' | 'jeu' | 'coupure' | 'erreur'; progress: string; /** part chargée, de 0 à 1 */ avance: number; error: string;
  mode: 'volant' | 'passager' | 'pied' | 'bord'; panel: Panel; touch: boolean;
  speed: number; hand: boolean; convoy: string[]; /** angles d'attelage en radians */ angles: number[]; surface: string;
  hour: number; rain: number; ping: number; fps: number;
  pos: [number, number, number]; heading: number; place: string;
  hints: Hint[]; held: ItemEnt | null; toast: { id: number; text: string; action?: { nom: string; faire(): void } }[]; receipt: Receipt | null;
  /** convoi dont on lit ou laisse les mots */ motSur: string | null;
  me: Player | null; players: (PublicPlayer & { pos: [number, number, number] | null })[]; modules: ModuleEnt[]; items: ItemEnt[];
  /** annonces en poche et papiers proches */ courses: VueTravaux | null; /** cases de carte dévoilées, clé « i,j » ; un nouvel ensemble à chaque ajout ; null : pas de voile sur ce serveur */ carteVue: Set<string> | null;
  bac: Bac | null; ferry: FerryPhase | null; trade: Trade | null; invite: string; pont: PontVu | null; /** remorque atelier garée à côté : on travaille sans pont */ roulant: boolean; /** élément montré par l'atelier : la vue le cadre */ travaux: { module: string; flanc: 'gauche' | 'droite'; /** partie travaillée, cadrée de près */ vise?: Vise | null } | null; target: string | null; waypoint: [number, number] | null;
  /** niveau de rendu réellement en service */ qualite: Quality | null; /** viseur de l'appareil photo sorti */ viseur: boolean; /** photos prises, pour l'éclair de l'obturateur */ photos: number; /** adresse locale de la dernière photo, pour l'aperçu */ photo: string;
}
export interface Settings { quality: Quality | 'auto'; fov: number; sens: number; invertY: boolean; volume: number; engine: number; radio: number; ambiance: number; motion: boolean; /** poussière, embruns, fumées ; traces de roues ; pluie, buée et saleté sur le pare-brise */ particules: boolean; traces: boolean; parebrise: boolean; /** ombre douce sous les véhicules ; rafales, neige qui tombe, lune, voie lactée, arc-en-ciel */ contact: boolean; ciel: boolean; assist: boolean; seat: number; keys: Record<string, string> }
/** Codes physiques : ZQSD sur AZERTY, WASD sur QWERTY. */
export const DEFAULT_KEYS: Record<string, string> = {
  avant: 'KeyW', arriere: 'KeyS', gauche: 'KeyA', droite: 'KeyD', frein: 'Space', main: 'KeyX', courir: 'ShiftLeft', accroupi: 'KeyC',
  agir: 'KeyE', secondaire: 'KeyF', carte: 'KeyM', carnet: 'KeyJ', garage: 'KeyG', radio: 'KeyR', klaxon: 'KeyH', menu: 'Escape',
  telephone: 'KeyT', parler: 'KeyB', micro: 'KeyN', ecrire: 'Enter',
};
export const DEFAULT_SETTINGS: Settings = { quality: 'auto', fov: 72, sens: 1, invertY: false, volume: 0.7, engine: 0.8, radio: 0.8, ambiance: 0.8, motion: true, particules: true, traces: true, parebrise: true, contact: true, ciel: true, assist: true, seat: 0, keys: { ...DEFAULT_KEYS } };

/** Vrai modèle montré à côté d'un écran, dans la place laissée par `.scene3d`. */
export type Presente = { genre: 'joueur'; avatar: DonneesHumain; plan: 'pied' | 'visage' | 'chaussures' | 'buste' | 'dos' } | { genre: 'objet'; item: ItemEnt } | { genre: 'module'; ent: ModuleEnt };
/** Fourni par le jeu, utilisé par l'interface. */
export interface GameApi {
  act(a: Act): Promise<ActResult>; open(p: Panel): void; settings(s: Partial<Settings>): void; waypoint(p: [number, number] | null): void;
  /** Aperçu local d'un plan de garage avant validation ; null annule. */
  preview(m: ModuleEnt | null): void;
  /** Un seul modèle à la fois ; null range tout. */
  presenter(p: Presente | null): void; tourner(dx: number, dy: number): void; /** au-delà de 1, on recule */ zoomer(k: number): void;
  /** Photo d'un modèle du jeu, pour les listes. Chaîne vide si elle n'a pas pu être prise. */
  vignette(q: ItemEnt | ModuleEnt): Promise<string>; /** Distance jusqu'à un objet posé ou rangé, en mètres ; null s'il n'est nulle part dans le monde. */ ecart(item: string): number | null;
  touch(t: Partial<{ steer: number; throttle: number; brake: number; hand: boolean; fwd: number; side: number; run: boolean; jump: boolean; crouch: boolean }>): void;
  look(dx: number, dy: number): void; press(key: 'agir' | 'secondaire' | 'klaxon'): void; rotateHeld(d: number): void; photo(): void; resume(): void;
}
let state: UiState = { status: 'chargement', progress: 'Ouverture de la route', avance: 0, error: '', mode: 'volant', panel: null, touch: false, speed: 0, hand: true, convoy: [], angles: [], surface: 'asphalte',
  hour: 17.4, rain: 0, ping: 0, fps: 0, pos: [0, 0, 0], heading: 0, place: '', hints: [], held: null, toast: [], receipt: null, motSur: null, me: null, players: [], modules: [], items: [], courses: null, carteVue: null, bac: null, ferry: null, trade: null, invite: '', pont: null, roulant: false, travaux: null, target: null, waypoint: null, qualite: null, viseur: false, photos: 0, photo: '' };
const subs = new Set<() => void>();
let toastId = 0;
export const ui = {
  get: () => state,
  set(p: Partial<UiState>) { state = { ...state, ...p }; for (const f of subs) f(); },
  sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  toast(text: string, action?: { nom: string; faire(): void }) { const id = ++toastId; ui.set({ toast: [...state.toast.filter((t) => t.text !== text).slice(-2), { id, text, action }] }); setTimeout(() => ui.set({ toast: state.toast.filter((t) => t.id !== id) }), action ? 9000 : 5200); },
};
export const loadSettings = (): Settings => { try { const s = JSON.parse(localStorage.getItem('roader.reglages') ?? '{}'); return { ...DEFAULT_SETTINGS, ...s, keys: { ...DEFAULT_KEYS, ...s.keys } }; } catch { return { ...DEFAULT_SETTINGS }; } };
export let settings = loadSettings();
export const setSettings = (s: Settings) => { settings = s; localStorage.setItem('roader.reglages', JSON.stringify(s)); };
/** Planche d'où l'on vient : Échap et Fermer y ramènent avant de rendre la route. Tenu par l'interface à chaque changement de planche. */
/** Meuble dont on vient de demander le contenu : le rangement s'ouvre dessus. */
export const casierVise: { id: string | null } = { id: null };
export const retour: { vers: Panel } = { vers: null };
