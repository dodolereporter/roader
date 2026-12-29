/** Contrat réseau client/serveur. Le client envoie des intentions, le serveur décide. */
import type { CleDuo, MotifFresque, CollectionSherlock, GesteRecolte, Matiere, Recette, Recolte, VueTravaux, Access, CleModele, DonneesHumain, GenrePiece, ItemEnt, ItemKey, ModuleEnt, ModuleKind, ModuleSpec, CleGarniture, CleRevetement, PlaceHabitacle, PosteGarniture, Slot, Vec3, ZoneRevetement } from '@roader/content';
import type { ComAnnonce, ComReponse } from './communication.ts';
export * from './communication.ts';

export const ROOM = 'rives';
/** À augmenter aussi quand l'atlas change : deux atlas différents ne décrivent pas les mêmes routes. */
export const PROTOCOL = 5;
export const SERVER_PORT = 2567;
export const SNAP_HZ = 20;
/** Journée de 48 minutes réelles ; l'heure se déduit de l'horloge serveur, en millisecondes. */
export const DAY_MS = 48 * 60_000;
export const START_HOUR = 17.4;
/** Ciel imposé par le serveur (essais, événements) ; `null` : le temps suit son cours. Le client le reçoit dans `Hello`. */
export interface Ciel { heure: number; pluie: number }
let cielFixe: Ciel | null = null;
export const fixerCiel = (c: Ciel | null) => { cielFixe = c; };
export const cielImpose = () => cielFixe;
export const hourAt = (serverMs: number) => cielFixe ? cielFixe.heure : (START_HOUR + (serverMs / DAY_MS) * 24) % 24;
/** Pluie 0..1, commune à tous, par vagues lentes. */
export const rainAt = (serverMs: number) => { if (cielFixe) return cielFixe.pluie; const t = serverMs / 1000; return Math.max(0, Math.min(1, (Math.sin(t / 310 + 0.6) + Math.sin(t / 127) * 0.45 - 0.55) * 1.6)); };
/** Humidité de la chaussée 0..1 : elle suit la pluie puis sèche en quelques minutes. À utiliser pour `sim.wetness` des deux côtés. */
export const wetnessAt = (serverMs: number) => { let w = 0; for (let k = 0; k < 24; k++) w = Math.max(w, rainAt(serverMs - k * 15_000) * Math.exp(-k * 15 / 140)); return w; };

// ---- HTTP : POST /api/invite -> Session (profil invité) ; GET /api/etat -> { ok, joueurs }
export interface Session { player: string; token: string }
/** Une partie en quelques chiffres, pour choisir laquelle continuer. `vu` : dernière fois, 0 si inconnu. */
export interface ResumePartie { id: string; nom: string; credits: number; vehicules: number; objets: number; notes: number; vu: number }
/** Ce que le navigateur sait de son compte. `fournisseurs` vide : connexion éteinte sur ce serveur. */
export interface EtatCompte { fournisseurs: { cle: string; nom: string }[]; compte: { /** marque de ce compte, à rendre avec chaque action : une page qui en montre un autre n'y touche pas */ qui?: string; liens: string[]; partie: ResumePartie | null; gardees: ResumePartie[]; /** effacées depuis moins de 30 jours ; `fin` : disparition pour de bon */ corbeille: PartieJetee[] } | null; /** connexion prouvée, mais ce navigateur tient la partie d'un compte sans connexion : on demande d'abord à qui elle est. `autre` : elle ouvre déjà un autre compte */ attente?: { /** numéro de la question, à rendre avec la réponse */ no: string; fournisseur: string; autre: boolean } | null }
export type PartieJetee = ResumePartie & { fin: number };
/** Ce qu'une clé rangée dans un navigateur ouvre. `inconnue` : rien ici, pour l'instant. */
export type ClefGardee = { etat: 'libre'; partie: ResumePartie } | { etat: 'corbeille'; partie: ResumePartie; fin: number } | { etat: 'compte' | 'inconnue' };
/** Options de connexion à la salle. `invite` est le code contenu dans le lien /?i=CODE. */
export interface JoinOptions { protocol: number; token: string; invite?: string }

// ---- commandes à 60 Hz, envoyées par paquets de trois pas
export const BTN = { run: 1, jump: 2, crouch: 4, hand: 8 } as const;
/** [boutons, avance/gaz -1..1, côté/direction -1..1, frein 0..1, lacet, tangage] ; lacet dans le repère courant (monde, ou module si à bord). */
export type Cmd = [number, number, number, number, number, number];
export interface InputMsg { s: number; c: Cmd[] } // s = numéro du premier pas du paquet

// ---- état
export interface Player {
  id: string; name: string; avatar: DonneesHumain; online: boolean; credits: number; mat: number;
  calm: boolean; stunt: boolean; friends: string[]; /** Sherlock trouvés ; absent avant le premier */ sherlock?: CollectionSherlock; /** sac et outil ; absent avant la première récolte */ recolte?: Recolte; /** choix acquis, `famille:clé` ; absent : règle coupée, tout est libre */ acquis?: string[]; journal: JournalEntry[]; hosted: string | null; /** quelqu'un de plus ancien porte ce pseudo : invité à changer, sans blocage */ pseudoPris?: true;
  /** Demi-modules apportés au bac du départ, d'origine ou de rechange. */ batteries?: number;
  /** Biens ramenés sans payer, encore en chemin : heure d'arrivée, temps réel. */ retours?: { bien: string; arrive: number }[];
}
/** Vue publique d'un joueur ; crédits, matériaux, carnet et amis ne partent qu'à l'intéressé. */
export type PublicPlayer = Pick<Player, 'id' | 'name' | 'avatar' | 'online' | 'calm' | 'stunt'>;
/** Bien laissé dehors. `p` et `lieu` absents quand il est chez quelqu'un (`chez`) ; `arrive` : déjà en chemin ; `refus` : pourquoi il ne peut pas venir. */
export interface Dehors { id: string; type: 'item' | 'module'; nom: string; /** objet */ def?: ItemKey; color?: string; /** véhicule ou remorque, à dessiner même retiré du monde */ spec?: ModuleSpec; parts?: ModuleEnt['parts']; p?: Vec3; lieu?: string; depuis?: number; chez?: string; prix?: number; refus?: string; arrive?: number }
export interface JournalEntry { key: string; text: string; done: boolean; at: number }
export interface Bac { type: 'bac'; id: 'bac'; rev: number; slots: (null | { item: string; by: string; name: string })[]; active: boolean; since: number }
/** Pont élévateur : même forme que `PontPhase` de la physique, qui en déduit la hauteur (`pontA`). */
export interface PontPhase { id: string; de: number; vers: number; t0: number; module: string | null }
export type FerryPhase = { /** bac concerné ; absent : celui du départ */ id?: string; from: 'ouest' | 'est'; moving: boolean; /** début de la phase, horloge serveur */ t0: number };
export interface Trade {
  id: string; a: string; b: string; offers: Record<string, TradeOffer>; locked: Record<string, boolean>; confirmed: Record<string, boolean>;
}
export interface TradeOffer { items: string[]; modules: string[]; credits: number }
export interface Receipt { id: string; at: number; a: string; b: string; offers: Record<string, TradeOffer> }

export interface Hello {
  you: string; now: number; me: Player; players: PublicPlayer[]; modules: ModuleEnt[]; items: ItemEnt[]; bac: Bac; ferry: FerryPhase; /** bacs des autres bourgs en service */ traversees: FerryPhase[]; ponts: PontPhase[]; invite: string; spawn: SelfState; ciel: Ciel | null; travaux: VueTravaux;
  /** vol libre permis (VOL=1) ; absent : la touche L ne fait rien */ vol?: true; /** récolte et voile de la carte allumés sur ce serveur */ recolte: boolean; /** gisements entamés : gestes restants, 0 pour vidé ; les autres sont entiers */ gisements: Record<string, number>; /** cases de carte dévoilées par ce joueur */ carte: string[];
}
/** État autoritaire du joueur : pieds, ou siège occupé. */
export interface SelfState { p: Vec3; vy: number; ground: boolean; aboard: string | null; seat: { module: string; seat: number } | null; yaw: number; /** allongé : sous les hanches, repère du monde ou du module ; `yaw` va vers les pieds */ lit?: { p: Vec3; yaw: number; /** dans un hamac */ creux?: true } }

/** id, px,py,pz, qx,qy,qz,qw, vx,vy,vz, wx,wy,wz, angle de braquage, feux : 1 frein, 2 marche arrière, 0 rien */
export type ModSnap = [string, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
/** id, x,y,z (repère monde ou module), lacet, tangage, module à bord|'' , siège|-1, drapeaux (1 sol, 2 accroupi, 4 cascade, 8 aplati, 16 marche, 32 court, 64 émote, 128 allongé, 256 au creux, 512 hors de la carte) */
export type PlaySnap = [string, number, number, number, number, number, string, number, number];
export interface Snap { t: number; ack: number; /** commandes reçues et pas encore jouées, une fois assis : trop longue, le client ralentit ses pas */ file?: number; self: SelfState; mods: ModSnap[]; pl: PlaySnap[] }

/** Événements ponctuels. */
export type Ev =
  | { k: 'chute'; player: string; module: string; v: Vec3; p: Vec3; flat: boolean; until: number }
  | { k: 'choc'; module: string; other: string | null; force: number; p: Vec3; kept: boolean }
  | { k: 'radio'; from: string; text: RadioLine; /** absent : cette personne ne partage pas sa position */ p?: Vec3; /** qualité de réception 0..1 */ force: number; voie: 'cb' | 'voix'; /** appel général : canal où répondre */ canal?: number }
  | { k: 'emote'; player: string; emote: Emote }
  | { /** à l'invité seul */ k: 'invitation'; id: string; de: string; geste: CleDuo; /** heure du serveur */ fin: number }
  | { k: 'invitation-close'; id: string; /** refusee : dit à celui qui propose, seulement si l'autre a choisi « non merci » ; un blocage ou une sourdine finit en expiree */ raison: 'expiree' | 'annulee' | 'fermee' | 'refusee' }
  | { k: 'duo'; id: string; geste: CleDuo; a: string; b: string; /** instant commun de départ, heure du serveur */ debut: number; pa: DuoPlace; pb: DuoPlace }
  | { k: 'duo-fin'; id: string }
  | { k: 'klaxon'; module: string; on: boolean }
  | { k: 'fantome'; a: string; b: string; on: boolean }
  | { k: 'recolte'; /** geste commencé : à jouer pendant `ms` */ player: string; id: string; geste: GesteRecolte; ms: number }
  | { k: 'recolte-fin'; player: string; id: string; /** geste mené au bout, sinon interrompu */ ok: boolean; matiere: Matiere | null; n: number }
  | { k: 'info'; text: string; /** les messages d'un même fil se remplacent */ fil?: string; /** le GPS y mène, puis la mission reprend sa place */ repere?: { nom: string; p: [number, number] } }
  | { /** choix acquis pour toujours, à l'intéressé seul */ k: 'acquis'; cle: string; nom: string; rarete: string }
  | { k: 'retires'; /** objets de décor pris, ou revenus : modèle@place */ l: string[]; la: boolean }
  | { k: 'couches'; /** mobilier déjà renversé alentour : place d'origine, vitesse reçue */ l: [number, number, number, number][] }
  | { k: 'fret'; /** annonce dite à la CB, à prendre sur le moment */ id: string; text: string; until: number }
  | { k: 'recu'; receipt: Receipt };
export const RADIO = ['Je vous attends', 'Prenez à gauche', 'Prenez à droite', 'Besoin d’un treuil', 'Regardez ici'] as const;
/** Appel général : tous les postes allumés à portée l'entendent, quel que soit leur canal. */
export const APPEL = 'Quelqu’un dans le coin ?', APPEL_MS = 20_000;
export type RadioLine = (typeof RADIO)[number] | typeof APPEL;
export const EMOTES = ['salut', 'recule', 'panne', 'danse', 'boire', 'dormir'] as const;
export type Emote = (typeof EMOTES)[number];
/** Place de départ d'un geste à deux : x, z du monde et cap. */
export interface DuoPlace { p: [number, number]; cap: number }

// ---- messages serveur -> client
export interface ToClient {
  hello: Hello; snap: Snap; mod: ModuleEnt; moddel: string; item: ItemEnt; itemdel: string; /** objets des environs qui arrivent, et ceux qu'on laisse derrière soi */ lot: { plus: ItemEnt[]; moins: string[] }; me: Player; player: PublicPlayer;
  bac: Bac; ferry: FerryPhase; pont: PontPhase; trade: Trade | null; travaux: VueTravaux; ev: Ev; res: ActResult;
  /** un gisement change ; `reste` null : il a repoussé */ gisement: { id: string; reste: number | null }; /** cases tout juste dévoilées */ carte: string[];
  /** proximité, CB et téléphone */ com: ComAnnonce; comres: ComReponse;
}
export interface ActResult { n: number; ok: boolean; /** explication en français, affichable telle quelle */ why?: string; data?: unknown }

// ---- actions : le client envoie 'act' { n, a } ; le serveur répond toujours 'res'. `n` sert aussi de clé d'idempotence par session.
export type Act =
  | { k: 'recolter'; gisement: string } // commence le geste ; le serveur le termine seul si l'on reste sur place
  | { k: 'vrac'; module: string; sens: 'charger' | 'reprendre' } // sac vers véhicule, ou l'inverse
  | { k: 'transformer'; quoi: Recette; n: number }
  | { k: 'assoir'; module: string; seat: number } | { k: 'descendre' }
  | { k: 'porte'; module: string; open: boolean }
  | { k: 'entrer'; module: string } // ouvre la porte si besoin et passe à l'intérieur d'une cellule
  | { k: 'module'; module: string; set: Partial<{ curtain: boolean; deployed: boolean; lamp: boolean; vitreG: boolean; vitreD: boolean; gants: boolean; coffre: boolean }> }
  | { k: 'prendre'; item: string }
  | { k: 'empocher'; item: string } // en main ou à portée, vers une poche ou le sac porté
  | { k: 'porter'; item: string } // le sac sur le dos
  | { k: 'toutranger' } // poches et sac -> meubles, coffre et boîte à gants à portée
  | { k: 'oter' } // le sac du dos vers les mains, avec ce qu'il contient
  | { k: 'ramasser'; /** objet du décor : son lieu, son modèle, sa place */ lieu: string; cle: string; x: number; y: number; z: number }
  | { k: 'embarquer'; item: string; module: string } // objet tenu -> première place libre du véhicule à côté, choisie par le serveur
  | { k: 'poser'; item: string; module: string | null; p: Vec3; yaw: number; on: string | null; /** la place montrée, ou rien : le serveur ne décale pas */ exact?: true }
  | { k: 'utiliser'; item: string; set: Partial<{ on: boolean; open: boolean; feet: boolean }> }
  | { k: 'teinter'; item: string; color: string }
  | { k: 'consigne'; item: string } | { k: 'sortir'; item: string }
  | { k: 'dehors' } // réponse : `data: Dehors[]`, mes biens laissés loin ou chez quelqu'un
  | { k: 'ramener'; biens: string[]; payer: boolean } // au dépôt ou au garage : tout de suite en payant, en 30 min sinon
  | { k: 'rappeler'; item: string } | { k: 'preter'; item: string; on: boolean } | { k: 'donner'; item: string; meuble: string } // le sien, au dépôt de groupe : le faire revenir, l'ouvrir s'il est rare, le donner pour de bon
  | { k: 'partage'; meuble: string; a: 'moi' | 'amis' | 'tous'; groupe: boolean } | { k: 'passages'; meuble: string } // qui se sert dans ce meuble ; qui y a pris ou mis quoi
  | { k: 'ranger'; item: string; meuble: string } // objet tenu ou à portée -> dans un meuble ; « prendre » l'en ressort
  | { k: 'caser'; item: string; module: string; casier: 'gants' | 'coffre' } // objet tenu ou à portée -> boîte à gants ou coffre
  | { k: 'signer'; item: string }
  | { k: 'atteler'; front: string; rear: string } | { k: 'deteler'; rear: string }
  | { k: 'plan'; module: string; rev: number; spec: ModuleSpec } // sur le pont élévateur ou près d'une remorque atelier : forme, baies, peinture
  | { k: 'fresque'; module: string; motif: MotifFresque | null; colors: [string, string, string] } // l'élément sur le pont, à sa place dans le convoi ; tout le convoi près d'une remorque atelier
  | { k: 'pont'; pont: string; ordre: 'monter' | 'baisser' | 'arreter' } // pont élévateur, au boîtier de commande
  | { k: 'amener'; pont: string; module: string } // le garage pousse sur le pont un véhicule garé dans la cour, quand on n'arrive pas à l'y conduire
  | { k: 'construire'; kind: ModuleKind; name: string; color: string; /** modèle entier du garage */ modele?: CleModele }
  | { k: 'acces'; module: string; access: Access; /** qui conduit, jamais plus large que qui monte */ conduite?: Access } | { k: 'nommer'; module: string; name: string }
  | { k: 'restaurer'; module: string; slot: Slot } | { k: 'monter'; module: string; slot: Slot; item: string }
  | { k: 'mot'; module: string; /** rang dans MOTS ; null : le propriétaire range ses mots */ t: number | null }
  | { k: 'fouiller'; spot: string } // casse : épave inerte -> matériaux et parfois une pièce
  | { k: 'reparer'; module: string; mark: number | null } // toujours gratuit ; null = tout redresser
  | { k: 'garder'; module: string; mark: number }
  | { k: 'batterie'; item: string } // installe un demi-module dans le bac
  | { k: 'examiner'; what: string } // indices : 'bac', 'carte-garage', 'carte-postale'...
  | { k: 'avatar'; avatar: DonneesHumain }
  /** refus : `data.propositions`, trois pseudos libres */
  | { k: 'pseudo'; name: string }
  | { k: 'reglage'; set: Partial<{ calm: boolean; stunt: boolean }> }
  | { k: 'degager' } // « Me dégager » : replace le convoi sur la dernière aire sûre
  | { k: 'voler'; p: Vec3 } // vol libre : se poser sous la caméra, seulement sur un serveur d'essai (VOL=1)
  | { k: 'rejoindre'; player: string } | { k: 'revenir' }
  | { k: 'radio'; text: RadioLine } | { k: 'emote'; emote: Emote } | { k: 'inviter'; joueur: string; geste: CleDuo } | { k: 'repondre'; invitation: string; oui: boolean } | { k: 'invitations'; recevoir: boolean } | { k: 'klaxon'; on: boolean } // avertisseur, au volant
  | { k: 'troc'; with: string } | { k: 'offre'; trade: string; offer: TradeOffer } | { k: 'verrou'; trade: string; on: boolean } | { k: 'confirmer'; trade: string } | { k: 'annuler'; trade: string }
  | { k: 'coucher'; /** meuble */ item?: string; /** lit de chambre */ lit?: string } | { k: 'lever' } // on se relève aussi en marchant
  | { k: 'fabriquer'; def: ItemKey }
  | { k: 'capot'; module: string; open: boolean } // sous le capot, à la main : partout, véhicule arrêté
  | { k: 'deposer'; module: string; quoi: GenrePiece | 'echappement' } // la pièce vient dans les mains ; le moteur, au bout du palan (pont ou remorque atelier)
  | { k: 'reposer'; module: string; item: string } // pièce tenue -> baie ; tout moteur va dans tout véhicule
  | { k: 'equiper'; module: string; place: PlaceHabitacle; /** pièce tenue ; null : rend celle qui est montée */ item: string | null } // siège, banquette, volant, pommeau : sur le pont élévateur
  | { k: 'teindre'; module: string; slot: Slot; /** null : comme la caisse */ color: string | null } // porte, aile ou capot d'une autre couleur
  | { k: 'garnir'; module: string; poste: PosteGarniture; /** null : comme à l'origine */ cle: CleGarniture | null }
  | { k: 'revetir'; module: string; zone: ZoneRevetement; /** null : comme à l'origine */ cle: CleRevetement | null }
  | { k: 'eau'; module: string } // moteur trop chaud
  | { k: 'travail'; ordre: 'prendre' | 'finir' | 'rendre' | 'refaire'; id: string } // annonce d'un tableau, d'une note ou de la CB ; `finir` : livrer, réparer, signer, selon le travail ; `refaire` : des colis neufs, là où on les a pris
  | { k: 'quete'; ordre: 'prendre' | 'rejoindre' | 'refuser' | 'quitter' | 'refaire'; id: string } | { k: 'quete'; ordre: 'inviter'; id: string; joueur: string } | { k: 'quete'; ordre: 'geste'; id: string; /** caisse touchée */ item: string } | { k: 'quete'; /** `feuille` : son dessin ; `comparer` : est-ce bien ici ? */ ordre: 'feuille' | 'comparer'; id: string; /** feuille de croquis */ item: string }; // quête à plusieurs
export interface ActMsg { n: number; a: Act }
export const REACH = 3.2;
