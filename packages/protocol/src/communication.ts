/** Se parler dans le monde : voix et mots de proximité, CB, téléphone. Le client demande, le serveur décide qui entend et qui lit. */

// ---------------------------------------------------------------- limites communes
export const DIRE_MAX = 120, SMS_MAX = 400, GROUPE_MAX = 8, NOM_GROUPE_MAX = 28, CONTACTS_MAX = 100;
/** Proximité, en mètres : dehors, avec une paroi entre deux, avec deux. */
export const PORTEE_VOIX = 25, PORTEE_CLOISON = 14, PORTEE_DEUX_CLOISONS = 8, PORTEE_NUMERO = 4;
export const CANAUX = 40, CANAL_DEPART = 17;
/** Durée maximale d'une prise de parole à la CB : personne ne bloque un canal. */
export const CB_TENUE_MS = 30_000;
/** Photo envoyée : JPEG simple, produit par l'appareil du jeu. */
export const PHOTO_MAX = { octets: 300_000, cote: 1280, coteMin: 64 } as const;
/** Conservation, en jours et en nombre. Voir docs/COMMUNICATION.md. */
export const GARDE = { messagesJours: 90, messagesParConversation: 300, photosJours: 30, photosParJoueur: 60 } as const;

// ---------------------------------------------------------------- voix : trames binaires sur le message « voix »
export const VOIX = { proche: 0, cb: 1 } as const;
export type CanalVoix = (typeof VOIX)[keyof typeof VOIX];
/** Codage : Opus 48 kHz mono, ou µ-law 8 kHz quand le navigateur ne sait pas coder en Opus. */
export const CODEC = { opus: 0, mulaw: 1 } as const;
export const VOIX_TRAME_MAX = 700, VOIX_FIN = 0x80;
/** Client vers serveur : [canal, codec | fin, numéro, sons...]. */
export function trameMontante(canal: CanalVoix, codec: number, n: number, son: Uint8Array, fin = false): Uint8Array {
  const t = new Uint8Array(3 + son.length); t[0] = canal; t[1] = codec | (fin ? VOIX_FIN : 0); t[2] = n & 255; t.set(son, 3); return t;
}
export interface TrameVoix { canal: CanalVoix; codec: number; fin: boolean; n: number; /** qualité de réception 0..1, utile à la CB */ force: number; de: string; son: Uint8Array }
/** Serveur vers client : [canal, codec | fin, numéro, force, longueur du nom, identifiant, sons...]. */
export function trameDescendante(montante: Uint8Array, force: number, de: string): Uint8Array {
  const t = new Uint8Array(5 + de.length + montante.length - 3); t[0] = montante[0]!; t[1] = montante[1]!; t[2] = montante[2]!; t[3] = Math.round(Math.max(0, Math.min(1, force)) * 255); t[4] = de.length;
  for (let i = 0; i < de.length; i++) t[5 + i] = de.charCodeAt(i); t.set(montante.subarray(3), 5 + de.length); return t;
}
export function lireTrame(t: Uint8Array): TrameVoix | null {
  if (t.length < 5 || t.length < 5 + t[4]! || t[0]! > 1) return null; let de = ''; for (let i = 0; i < t[4]!; i++) de += String.fromCharCode(t[5 + i]!);
  return { canal: t[0] as CanalVoix, codec: t[1]! & 0x7f, fin: !!(t[1]! & VOIX_FIN), n: t[2]!, force: t[3]! / 255, de, son: t.subarray(5 + t[4]!) };
}

// ---------------------------------------------------------------- CB
/** Poste posé dans un véhicule : ses réglages sont ceux du poste, donc communs à tout l'équipage. */
export interface PosteCb { module: string; allume: boolean; canal: number; /** 0..1 */ volume: number; antenne: boolean }
/** Portée en mètres entre deux postes : l'antenne de chacun compte, la hauteur du plus haut aussi. */
export function porteeCb(a: { antenne: boolean; y: number }, b: { antenne: boolean; y: number }): number {
  return 3000 * (a.antenne ? 1.5 : 1) * (b.antenne ? 1.5 : 1) * (1 + Math.min(1, Math.max(0, Math.max(a.y, b.y) - 20) / 300));
}
/** Qualité 0..1 : franche jusqu'à la moitié de la portée, puis de plus en plus de souffle, rien au-delà. */
export const forceCb = (distance: number, portee: number) => distance >= portee ? 0 : Math.min(1, Math.max(0.02, (1 - distance / portee) * 2));

// ---------------------------------------------------------------- téléphone
export interface Contact { id: string; nom: string; numero: string }
export interface Conversation { id: string; /** nom choisi, vide à deux */ nom: string; groupe: boolean; membres: { id: string; nom: string }[]; /** horloge murale, en ms */ maj: number; lu: number }
export interface PhotoRef { id: string; w: number; h: number }
export interface LieuPartage { x: number; z: number; nom: string }
/** `attente` : pas encore parti, faute de réseau. `remis` : arrivé sur au moins un téléphone. */
export type EtatMessage = 'attente' | 'envoye' | 'remis';
export interface Message { id: string; conv: string; de: string; le: number; texte: string; photo?: PhotoRef; lieu?: LieuPartage; etat: EtatMessage }

/** Qui voit ma place sur sa carte. À portée de vue, on se voit toujours dans le monde. */
export type PartagePosition = 'tous' | 'amis' | 'personne'; export const PARTAGES: readonly PartagePosition[] = ['tous', 'amis', 'personne'];
/** Pour qui n'a rien choisi. Un choix fait reste écrit, même s'il est égal à celui-ci. */ export const PARTAGE_DEFAUT: PartagePosition = 'tous';
export type RaisonSignalement = 'propos' | 'photo' | 'harcelement' | 'autre';
/** Ce que le client peut demander. Chaque demande reçoit un `ComReponse` portant le même numéro. */
export type ComDemande =
  | { k: 'bonjour' }
  | { k: 'dire'; texte: string }
  | { k: 'cb'; allume?: boolean; canal?: number; volume?: number }
  /** Pose l'antenne tenue en main sur le véhicule voisin, ou la démonte. */
  | { k: 'antenne'; module: string; poser: boolean }
  | { k: 'sortir'; on: boolean }
  | { k: 'numero'; a: string } | { k: 'numero-reponse'; de: string; oui: boolean }
  | { k: 'contact'; numero: string } | { k: 'oublier'; id: string }
  | { k: 'ouvrir'; avec: string[]; nom?: string } | { k: 'renommer'; conv: string; nom: string } | { k: 'ajouter'; conv: string; id: string } | { k: 'quitter'; conv: string }
  | { k: 'ecrire'; conv: string; texte: string; photo?: string; lieu?: boolean }
  | { k: 'lu'; conv: string }
  | { k: 'couper'; id: string; on: boolean } | { k: 'bloquer'; id: string; on: boolean }
  | { k: 'partage'; qui: PartagePosition }
  /** Groupe de route. `p` : destination proposée à tous, en mètres ; null la retire. */
  | { k: 'route-inviter'; id: string } | { k: 'route-reponse'; de: string; oui: boolean } | { k: 'route-quitter' } | /** montrer sa place à un membre entré sans qu'on l'invite */ { k: 'route-montrer'; id: string } | { k: 'route-trajet'; p: [number, number] | null }
  | { k: 'signaler'; id: string; raison: RaisonSignalement; message?: string };
export interface ComMsg { n: number; c: ComDemande }
export interface ComReponse { n: number; ok: boolean; why?: string; data?: unknown }

export interface EtatTelephone { numero: string; contacts: Contact[]; conversations: Conversation[]; messages: Message[]; coupes: { id: string; nom: string }[]; bloques: { id: string; nom: string }[]; /** absent : PARTAGE_DEFAUT */ partage?: PartagePosition }
/** Personnes qui roulent ensemble et se voient sur la carte. */
export interface GroupeRoute { id: string; membres: { id: string; nom: string; /** ne voit pas ma place, je ne l'ai pas encore accepté */ cache?: true }[]; trajet?: TrajetRoute }
export interface TrajetRoute { p: [number, number]; nom: string; /** qui l'a proposé */ par: string }
export interface InvitationRoute { de: string; nom: string }
/** Ce que le serveur annonce. */
export type ComAnnonce =
  | { k: 'tel'; tel: EtatTelephone; barres: number; postes: PosteCb[]; sortis: string[] }
  | { k: 'gens'; contacts: Contact[]; coupes: EtatTelephone['coupes']; bloques: EtatTelephone['bloques']; partage?: PartagePosition }
  | { k: 'conv'; conv: Conversation } | { k: 'conv-fin'; id: string }
  | { k: 'message'; m: Message; /** arrivé à l'instant : à signaler */ neuf: boolean }
  | { k: 'route'; groupe: GroupeRoute | null; invitations: InvitationRoute[] }
  | { k: 'barres'; barres: number }
  | { k: 'dit'; de: string; texte: string }
  | { k: 'cb'; poste: PosteCb }
  /** Le canal est pris, ou la prise de parole est trop longue. */
  | { k: 'cb-refus'; why: string }
  | { k: 'demande'; de: string; nom: string }
  | { k: 'sorti'; id: string; on: boolean };
