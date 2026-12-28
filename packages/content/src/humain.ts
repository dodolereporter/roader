/**
 * Humains réalistes : données d'un personnage, compactes, sérialisables et validables par le serveur.
 * Tout est adulte. Aucun choix de genre imposé : `traits` est un curseur continu, comme le reste.
 * Le bloc CATALOGUE est écrit par assets/blender/humains/catalogue_ts.py : ne pas le modifier à la main.
 */
import type { Avatar } from './index.ts';

// <CATALOGUE>
export const PIECES_HUMAIN = {
  tshirt: { nom: "T-shirt", cat: 'haut' },
  tshirt_salopette: { nom: "T-shirt ample", cat: 'haut' },
  tshirt_cintre: { nom: "T-shirt cintré", cat: 'haut' },
  manches_longues: { nom: "T-shirt à manches longues", cat: 'haut' },
  chemise_rayee: { nom: "Chemise rayée", cat: 'haut' },
  chemise_cintree: { nom: "Chemise cintrée", cat: 'haut' },
  polo: { nom: "Polo", cat: 'haut' },
  pull_marin: { nom: "Pull de pêcheur", cat: 'haut' },
  col_roule: { nom: "Pull torsadé à col montant", cat: 'haut' },
  pull_gris: { nom: "Pull à côtes", cat: 'haut' },
  debardeur: { nom: "Débardeur", cat: 'haut' },
  tunique: { nom: "Tunique brodée", cat: 'haut' },
  chemise_cravate: { nom: "Chemise et cravate", cat: 'haut' },
  blouse_lacee: { nom: "Blouse lacée", cat: 'haut' },
  parka: { nom: "Parka de travail", cat: 'veste' },
  veston: { nom: "Veston", cat: 'veste' },
  sweat_capuche: { nom: "Sweat à capuche", cat: 'veste' },
  gilet_brode: { nom: "Gilet scandinave", cat: 'veste' },
  peignoir: { nom: "Peignoir", cat: 'veste' },
  jean: { nom: "Jean", cat: 'bas' },
  jean_use: { nom: "Pantalon délavé", cat: 'bas' },
  jean_droit: { nom: "Jean droit", cat: 'bas' },
  pantalon_cuir: { nom: "Pantalon ciré", cat: 'bas' },
  pantalon_laine: { nom: "Pantalon de laine", cat: 'bas' },
  pantalon_ville: { nom: "Pantalon de ville", cat: 'bas' },
  sarouel: { nom: "Sarouel à fleurs", cat: 'bas' },
  pattes_elephant: { nom: "Pantalon pattes d'éléphant", cat: 'bas' },
  pantalon_volants: { nom: "Pantalon disco à volants", cat: 'bas' },
  short_chaine: { nom: "Bermuda à ceinture", cat: 'bas' },
  short_bain: { nom: "Short de bain", cat: 'bas' },
  bermuda: { nom: "Bermuda bleu", cat: 'bas' },
  short_jean: { nom: "Short en jean", cat: 'bas' },
  jupe_longue: { nom: "Longue jupe à fleurs", cat: 'bas' },
  jupe_pois: { nom: "Jupe à pois", cat: 'bas' },
  jupe_evasee: { nom: "Jupe évasée", cat: 'bas' },
  jupe_etages: { nom: "Jupe à étages", cat: 'bas' },
  salopette: { nom: "Salopette de travail", cat: 'combinaison' },
  bleu_travail: { nom: "Ensemble en jean", cat: 'combinaison' },
  chaussettes: { nom: "Chaussettes", cat: 'chaussettes' },
  chaussettes_hautes: { nom: "Chaussettes hautes", cat: 'chaussettes' },
  jambieres: { nom: "Jambières en accordéon", cat: 'chaussettes' },
  derbies: { nom: "Derbies en cuir", cat: 'chaussures' },
  baskets_marche: { nom: "Chaussures de marche", cat: 'chaussures' },
  souliers_noirs: { nom: "Souliers noirs", cat: 'chaussures' },
  baskets_toile: { nom: "Baskets en toile", cat: 'chaussures' },
  tennis: { nom: "Tennis", cat: 'chaussures' },
  bottes_motard: { nom: "Bottes de motard", cat: 'chaussures' },
  bottes_fourrees: { nom: "Bottes fourrées", cat: 'chaussures' },
  // `aGagner` : à acheter ou à trouver ; la cabine ne propose pas ces pièces tant que les acquis ne sont pas branchés
  combinaison_mecano: { nom: "Combinaison de mécanicien", cat: 'combinaison', aGagner: true },
  combinaison_pilote: { nom: "Combinaison de pilote", cat: 'combinaison', aGagner: true },
  veste_visible: { nom: "Veste haute visibilité", cat: 'veste', aGagner: true },
  caban: { nom: "Caban", cat: 'veste', aGagner: true },
  veste_cavalier: { nom: "Veste de cavalier", cat: 'veste', aGagner: true },
  pantalon_visible: { nom: "Pantalon de chantier", cat: 'bas', aGagner: true },
  chemise_brousse: { nom: "Chemise saharienne", cat: 'haut', aGagner: true },
  bottines_daim: { nom: "Bottines de daim", cat: 'chaussures', aGagner: true },
  bottes_cavalier: { nom: "Bottes de cavalier", cat: 'chaussures', aGagner: true },
  bottes_caoutchouc: { nom: "Bottes de caoutchouc", cat: 'chaussures', aGagner: true },
  richelieus: { nom: "Richelieus", cat: 'chaussures', aGagner: true },
  chapeau_brousse: { nom: "Chapeau de brousse", cat: 'chapeau', aGagner: true },
  bottines: { nom: "Bottines", cat: 'chaussures' },
  chaussons_lutin: { nom: "Chaussons de lutin", cat: 'chaussures' },
  tongs: { nom: "Sandales de plage", cat: 'chaussures' },
  gants: { nom: "Gants", cat: 'gants' },
  gants_longs: { nom: "Longs gants", cat: 'gants' },
  lunettes_epaisses: { nom: "Grosses lunettes", cat: 'lunettes' },
  lunettes_anguleuses: { nom: "Lunettes anguleuses", cat: 'lunettes' },
  lunettes_rondes: { nom: "Lunettes rondes", cat: 'lunettes' },
  feutre: { nom: "Chapeau de feutre", cat: 'chapeau' },
  casquette_plate: { nom: "Casquette plate", cat: 'chapeau' },
  haut_de_forme: { nom: "Haut-de-forme", cat: 'chapeau' },
  toque: { nom: "Toque de cuisine", cat: 'chapeau' },
  bonnet: { nom: "Bonnet en laine", cat: 'chapeau' },
  bonnet_peruvien: { nom: "Bonnet péruvien", cat: 'chapeau' },
  casquette_toile: { nom: "Casquette de toile", cat: 'chapeau' },
  chapeau_peche: { nom: "Chapeau de pêche", cat: 'chapeau' },
  bonnet_bain: { nom: "Bonnet de bain", cat: 'chapeau' },
  bob_grenouille: { nom: "Bob grenouille", cat: 'chapeau' },
  long_bonnet: { nom: "Très long bonnet", cat: 'chapeau' },
  cone: { nom: "Cône de chantier", cat: 'chapeau' },
  aquarium: { nom: "Casque-aquarium", cat: 'chapeau' },
  palmes: { nom: "Palmes", cat: 'chaussures' },
  chapeau_melon: { nom: "Chapeau melon", cat: 'chapeau' },
  gavroche: { nom: "Casquette gavroche", cat: 'chapeau' },
  lunettes_metal: { nom: "Lunettes à monture fine", cat: 'lunettes' },
  lunettes_soleil: { nom: "Lunettes d’aviateur", cat: 'lunettes' },
  chapeau_paille: { nom: "Chapeau de paille", cat: 'chapeau' },
  montre: { nom: "Montre à aiguilles", cat: 'montre' },
  sac_a_dos: { nom: "Sac à dos et couverture", cat: 'sac' },
  banane: { nom: "Sac banane", cat: 'sac' },
  cire: { nom: "Ciré", cat: 'veste' },
} as const;
export const CHEVEUX_HUMAIN = {
  chauve: { nom: "Chauve", fin: 0.95 },
  ras: { nom: "Rasé de près", fin: 0.85 },
  court: { nom: "Court classique", fin: 0.85 },
  degrade: { nom: "Dégradé", fin: 0.9 },
  brosse: { nom: "Brosse", fin: 0.95 },
  raie_cote: { nom: "Raie sur le côté", fin: 0.8 },
  arriere_plaque: { nom: "Peigné en arrière", fin: 0.8 },
  degarni: { nom: "Dégarni", fin: -1 },
  boucle: { nom: "Bouclé", fin: 0.55 },
  boucle_long: { nom: "Bouclé long", fin: 0.15 },
  crepu: { nom: "Crépu court", fin: 0.7 },
  afro: { nom: "Afro", fin: 0.5 },
  ondule: { nom: "Ondulé mi-long", fin: 0.35 },
  long_lisse: { nom: "Long lisse", fin: 0.2 },
  long_ondule: { nom: "Long ondulé", fin: 0.15 },
  carre: { nom: "Carré à frange", fin: 0.1 },
  queue: { nom: "Queue de cheval", fin: 0.15 },
  catogan: { nom: "Catogan", fin: 0.75 },
  chignon: { nom: "Chignon", fin: 0.15 },
  tresses: { nom: "Deux tresses", fin: 0.1 },
  dreads: { nom: "Dreadlocks", fin: 0.5 },
  dreads_courtes: { nom: "Dreadlocks courtes", fin: 0.6 },
  crete: { nom: "Crête", fin: 0.6 },
} as const;
export const PILOSITES_HUMAIN = {
  aucune: { nom: "Aucune" },
  moustache: { nom: "Moustache" },
  moustache_fine: { nom: "Moustache fine" },
  guidon: { nom: "Moustache en guidon" },
  barbe_3j: { nom: "Barbe de trois jours" },
  barbe_courte: { nom: "Barbe courte" },
  barbe: { nom: "Barbe" },
  barbe_longue: { nom: "Longue barbe" },
  bouc: { nom: "Bouc" },
  collier: { nom: "Collier" },
  favoris: { nom: "Favoris" },
} as const;
export const DECALQUES_HUMAIN = {
  bras_fleurs_G: { nom: "Fleurs, avant-bras gauche", genre: 'encre' },
  bras_vagues_G: { nom: "Vagues, avant-bras gauche", genre: 'encre' },
  bras_bandes_G: { nom: "Bandes, bras gauche", genre: 'encre' },
  bras_montagnes_G: { nom: "Montagnes, épaule gauche", genre: 'encre' },
  bras_boussole_G: { nom: "Boussole, avant-bras gauche", genre: 'encre' },
  mollet_ancre_G: { nom: "Ancre, mollet gauche", genre: 'encre' },
  mollet_poisson_G: { nom: "Poisson, mollet gauche", genre: 'encre' },
  cou_hirondelle_G: { nom: "Hirondelle, cou gauche", genre: 'encre' },
  cic_sourcil_G: { nom: "Cicatrice, sourcil gauche", genre: 'cicatrice' },
  cic_joue_G: { nom: "Cicatrice, joue gauche", genre: 'cicatrice' },
  bras_fleurs_D: { nom: "Fleurs, avant-bras droit", genre: 'encre' },
  bras_vagues_D: { nom: "Vagues, avant-bras droit", genre: 'encre' },
  bras_bandes_D: { nom: "Bandes, bras droit", genre: 'encre' },
  bras_montagnes_D: { nom: "Montagnes, épaule droite", genre: 'encre' },
  bras_boussole_D: { nom: "Boussole, avant-bras droit", genre: 'encre' },
  mollet_ancre_D: { nom: "Ancre, mollet droit", genre: 'encre' },
  mollet_poisson_D: { nom: "Poisson, mollet droit", genre: 'encre' },
  cou_hirondelle_D: { nom: "Hirondelle, cou droit", genre: 'encre' },
  cic_sourcil_D: { nom: "Cicatrice, sourcil droit", genre: 'cicatrice' },
  cic_joue_D: { nom: "Cicatrice, joue droite", genre: 'cicatrice' },
  cic_menton: { nom: "Cicatrice, menton", genre: 'cicatrice' },
} as const;
// </CATALOGUE>

export type EmplacementHumain = 'haut' | 'veste' | 'bas' | 'combinaison' | 'chaussettes' | 'chaussureG' | 'chaussureD' | 'gants' | 'lunettes' | 'chapeau' | 'montre' | 'sac';
export const EMPLACEMENTS_HUMAIN: Record<EmplacementHumain, string> = {
  haut: 'haut', veste: 'veste', bas: 'bas', combinaison: 'combinaison', chaussettes: 'chaussettes', chaussureG: 'chaussures', chaussureD: 'chaussures', gants: 'gants', lunettes: 'lunettes', chapeau: 'chapeau', montre: 'montre', sac: 'sac',
};
export const MOTIFS_HUMAIN = ['uni', 'rayures', 'marin', 'carreaux', 'tartan', 'pois', 'chevrons', 'camouflage', 'damier'] as const;
export type MotifHumain = (typeof MOTIFS_HUMAIN)[number];

/** Une pièce portée. Sans couleur, la teinte d'origine du tissu est gardée. */
export interface PieceHumain { id: string; c?: string; c2?: string; m?: MotifHumain; /** taille du motif, 0,4 à 3 */ em?: number; /** usure et saleté, 0 à 1 */ u?: number }

/** Réglages de -1 à 1, 0 = moyen. */
export const REGLAGES_CORPS = ['ventre', 'tonus', 'epaules', 'carrure', 'buste', 'torse', 'hanches', 'fessier', 'couLarge', 'couLong', 'bras', 'avantBras', 'cuisses', 'mollets', 'jambes', 'mains', 'doigts', 'pieds'] as const;
export const REGLAGES_VISAGE = ['ovale', 'rond', 'carre', 'triangle', 'teteLarge', 'teteHaute', 'teteProfonde', 'visageGras', 'visageAge', 'frontHaut', 'frontBombe', 'tempes', 'arcadeHaute', 'arcadeAngle', 'arcadeSaillie',
  'yeuxTaille', 'yeuxEcart', 'yeuxHauteur', 'yeuxInclinaison', 'yeuxOuverture', 'paupiere', 'poches', 'epicanthus', 'yeuxEnfonces', 'nezLong', 'nezLarge', 'nezSaillant', 'nezBosse', 'nezPointe', 'nezBout', 'narines', 'nezCourbe', 'nezArete', 'nezVolume',
  'pommettes', 'joues', 'jouesCreuses', 'boucheLarge', 'levreHaut', 'levreBas', 'boucheHauteur', 'boucheAvancee', 'coinsBouche', 'arcCupidon', 'sillons', 'machoire', 'machoireBasse', 'mentonLarge', 'mentonHaut', 'mentonAvance', 'mentonFossette', 'prognathe', 'doubleMenton',
  'oreilles', 'oreillesDecollees', 'lobes', 'oreillesPointues', 'asymetrieMachoire', 'asymetrieNez', 'asymetrieBouche', 'asymetrieYeux'] as const;
export type ReglageHumain = (typeof REGLAGES_CORPS)[number] | (typeof REGLAGES_VISAGE)[number];
export const REGLAGES_HUMAIN: readonly ReglageHumain[] = [...REGLAGES_CORPS, ...REGLAGES_VISAGE];

export interface SourcilHumain { f: number; /** hauteur, -1 à 1 */ h: number; /** angle, -1 à 1 */ a: number }
export interface DonneesHumain {
  v: 1;
  /** Taille debout, en mètres. */ taille: number;
  /** 0 traits féminins, 1 traits masculins, tout l'entre-deux est permis. */ traits: number;
  /** 0 = vingtaine, 1 = grand âge. Toujours adulte. */ age: number;
  muscle: number; poids: number;
  /** Mélange de trois familles morphologiques du visage et du corps ; normalisé à l'usage. */ morpho: [number, number, number];
  r: Partial<Record<ReglageHumain, number>>;
  peau: { /** 0 très clair, 1 très foncé */ teint: number; /** -1 rosé, 1 doré */ sousTon: number; rougeur: number; taches: number; grains: number; rides: number; /** hâle inégal, imperfections */ relief: number };
  yeux: { g: string; d: string };
  sourcils: { g: SourcilHumain; d: SourcilHumain; c: string };
  cils: number; dents: number; /** 0 dents blanches, 1 dents jaunies */ dentsTeinte: number;
  maquillage: { levres?: string; levresI?: number; paupieres?: string; paupieresI?: number; liner?: number; joues?: number; ongles?: string };
  /** Tatouages et cicatrices, dans l'ordre de pose. */ marques: { id: string; c?: string; i?: number }[];
  cheveux: { id: string; c: string; /** mèches grises, 0 à 1 */ gris: number };
  pilosite: { id: string; c: string; /** ombre de barbe, 0 à 1 */ ombre: number };
  tenue: Partial<Record<EmplacementHumain, PieceHumain>>;
  /** Démarche : cadence et ampleur, -1 à 1. */ demarche: number;
  humeur: 'neutre' | 'souriant' | 'grognon' | 'surpris' | 'reveur';
}
export const HUMEURS_HUMAIN: DonneesHumain['humeur'][] = ['neutre', 'souriant', 'grognon', 'surpris', 'reveur'];

// ---------------------------------------------------------------- validation : renvoie toujours un humain correct
const num = (x: unknown, a: number, b: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(Math.min(b, Math.max(a, x)) * 1000) / 1000 : d);
const coul = (x: unknown, d: string) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : d);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const cle = (x: unknown, t: object, d: string) => (typeof x === 'string' && Object.hasOwn(t, x) ? x : d);
export const MARQUES_MAX = 8;

const sourcil = (x: unknown): SourcilHumain => { const o = obj(x); return { f: Math.round(num(o.f, 1, 12, 1)), h: num(o.h, -1, 1, 0), a: num(o.a, -1, 1, 0) }; };
/** Pièces retirées du catalogue (licence d'origine incertaine) : qui en portait une reçoit la plus proche. */
export const PIECES_REMPLACEES: Record<string, string> = { melon: 'chapeau_melon', paille: 'chapeau_paille', sorcier: 'haut_de_forme', casquette_gavroche: 'gavroche', lunettes_rectangle: 'lunettes_epaisses', lunettes_fines: 'lunettes_metal', lunettes_3d: 'lunettes_anguleuses', mitaines: 'gants', ballerines: 'souliers_noirs', pull_use: 'pull_gris', bottes_pluie: 'bottines' };
function piece(x: unknown, e: EmplacementHumain): PieceHumain | undefined {
  const o = obj(x), id = cle(PIECES_REMPLACEES[String(o.id)] ?? o.id, PIECES_HUMAIN, ''); if (!id || (PIECES_HUMAIN as Record<string, { cat: string }>)[id]!.cat !== EMPLACEMENTS_HUMAIN[e]) return undefined;
  const p: PieceHumain = { id };
  if (o.c !== undefined) p.c = coul(o.c, '#808080');
  if (o.c2 !== undefined) p.c2 = coul(o.c2, '#ffffff');
  /* « uni » se garde : sur un tissu imprimé, il efface l'impression */ if (MOTIFS_HUMAIN.includes(o.m as MotifHumain)) p.m = o.m as MotifHumain;
  if (o.em !== undefined) p.em = num(o.em, 0.4, 3, 1);
  if (o.u !== undefined) p.u = num(o.u, 0, 1, 0);
  return p;
}
/** Nettoie des données venues du réseau : bornes, listes blanches, champs inconnus retirés. Ne lève jamais d'erreur. */
export function validerHumain(x: unknown): DonneesHumain {
  const o = obj(x), d = humainParDefaut(), p = obj(o.peau), y = obj(o.yeux), s = obj(o.sourcils), m = obj(o.maquillage), c = obj(o.cheveux), b = obj(o.pilosite), t = obj(o.tenue), r = obj(o.r), w = Array.isArray(o.morpho) ? o.morpho : d.morpho;
  const h: DonneesHumain = {
    v: 1, taille: num(o.taille, 1.45, 2.1, d.taille), traits: num(o.traits, 0, 1, d.traits), age: num(o.age, 0, 1, d.age), muscle: num(o.muscle, 0, 1, d.muscle), poids: num(o.poids, 0, 1, d.poids),
    morpho: [num(w[0], 0, 1, 0), num(w[1], 0, 1, 1), num(w[2], 0, 1, 0)], r: {},
    peau: { teint: num(p.teint, 0, 1, d.peau.teint), sousTon: num(p.sousTon, -1, 1, 0), rougeur: num(p.rougeur, 0, 1, 0.3), taches: num(p.taches, 0, 1, 0), grains: num(p.grains, 0, 1, 0.2), rides: num(p.rides, 0, 1, 0.2), relief: num(p.relief, 0, 1, 0.5) },
    yeux: { g: coul(y.g, d.yeux.g), d: coul(y.d, d.yeux.d) }, sourcils: { g: sourcil(s.g), d: sourcil(s.d), c: coul(s.c, d.sourcils.c) },
    cils: Math.round(num(o.cils, 1, 4, 1)), dents: Math.round(num(o.dents, 0, 5, 0)), dentsTeinte: num(o.dentsTeinte, 0, 1, 0.2), maquillage: {}, marques: [],
    cheveux: { id: cle(c.id, CHEVEUX_HUMAIN, 'chauve'), c: coul(c.c, d.cheveux.c), gris: num(c.gris, 0, 1, 0) }, pilosite: { id: cle(b.id, PILOSITES_HUMAIN, 'aucune'), c: coul(b.c, d.pilosite.c), ombre: num(b.ombre, 0, 1, 0) },
    tenue: {}, demarche: num(o.demarche, -1, 1, 0), humeur: HUMEURS_HUMAIN.includes(o.humeur as DonneesHumain['humeur']) ? (o.humeur as DonneesHumain['humeur']) : 'neutre',
  };
  if (h.morpho[0] + h.morpho[1] + h.morpho[2] < 0.01) h.morpho = [0, 1, 0];
  for (const k of REGLAGES_HUMAIN) { const v = num(r[k], -1, 1, 0); if (v) h.r[k] = v; }
  for (const k of ['levres', 'paupieres', 'ongles'] as const) if (m[k] !== undefined) h.maquillage[k] = coul(m[k], '#a03040');
  for (const k of ['levresI', 'paupieresI', 'liner', 'joues'] as const) if (m[k] !== undefined) h.maquillage[k] = num(m[k], 0, 1, 0);
  if (Array.isArray(o.marques)) for (const q of o.marques.slice(0, MARQUES_MAX)) { const z = obj(q), id = cle(z.id, DECALQUES_HUMAIN, ''); if (id && !h.marques.some((n) => n.id === id)) h.marques.push({ id, ...(z.c !== undefined && { c: coul(z.c, '#1b2a33') }), ...(z.i !== undefined && { i: num(z.i, 0, 1, 1) }) }); }
  for (const e of Object.keys(EMPLACEMENTS_HUMAIN) as EmplacementHumain[]) { const q = piece(t[e], e); if (q) h.tenue[e] = q; }
  // ce T-shirt n'existe que sous la salopette (il est découpé sous la bavette) ; seul, il devient un T-shirt entier
  if (h.tenue.haut?.id === 'tshirt_salopette' && h.tenue.combinaison?.id !== 'salopette') h.tenue.haut.id = 'tshirt';
  // personne ne sort pieds nus : à défaut, des baskets de toile
  for (const e of ['chaussureG', 'chaussureD'] as const) h.tenue[e] ??= { id: 'baskets_toile' };
  return h;
}
/** Vrai si les données sont déjà exactement celles que le serveur garderait. */
export const humainValide = (x: unknown) => { try { return JSON.stringify(trier(x)) === JSON.stringify(trier(validerHumain(x))); } catch { return false; } };
const trier = (x: unknown): unknown => (Array.isArray(x) ? x.map(trier) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, trier(v)])) : x);

export function humainParDefaut(): DonneesHumain {
  return {
    v: 1, taille: 1.74, traits: 0.5, age: 0.2, muscle: 0.5, poids: 0.5, morpho: [0.15, 0.7, 0.15], r: {}, peau: { teint: 0.3, sousTon: 0.1, rougeur: 0.3, taches: 0, grains: 0.2, rides: 0.2, relief: 0.5 },
    yeux: { g: '#6b4a2b', d: '#6b4a2b' }, sourcils: { g: { f: 1, h: 0, a: 0 }, d: { f: 1, h: 0, a: 0 }, c: '#2e2018' }, cils: 1, dents: 0, dentsTeinte: 0.2, maquillage: {}, marques: [],
    cheveux: { id: 'chauve', c: '#3a281c', gris: 0 }, pilosite: { id: 'aucune', c: '#3a281c', ombre: 0 }, tenue: { haut: { id: 'tshirt', c: '#b5a486' }, bas: { id: 'jean' }, chaussureG: { id: 'baskets_toile' }, chaussureD: { id: 'baskets_toile' } }, demarche: 0, humeur: 'neutre',
  };
}

// ---------------------------------------------------------------- hasard crédible
/** Générateur simple et reproductible. */
export function alea(graine: number) { let s = graine >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TEINTES_CHEVEUX = ['#0f0c0b', '#1a1310', '#2b1d15', '#3b2718', '#4e3420', '#6a4728', '#8a6236', '#b08a4e', '#cfae74', '#7a2f16', '#9a4420'];
const TEINTES_YEUX = ['#2f1c10', '#4a2d17', '#6b4522', '#7d6231', '#6d7440', '#5a7a5a', '#5f7f92', '#4f7ba6', '#7d92a0'];
const TISSUS = ['#8a4a32', '#3f5a5c', '#b08a4a', '#54475a', '#33415c', '#6b3432', '#46584a', '#b5a486', '#d8d0c0', '#2f3134', '#7f8f9a', '#94573a', '#5a6446', '#8a5a60', '#c4bbab', '#4a6079', '#6e6250', '#1f2a38'];

/** Personnage au hasard : corps, visage, peau, cheveux et tenue cohérents entre eux. */
export function humainAleatoire(graine = Math.floor(Math.random() * 2 ** 31), climat?: ClimatHumain): DonneesHumain {
  const r = alea(graine), n = (s = 1) => { const x = (r() + r() + r() - 1.5) / 1.5; return Math.max(-1, Math.min(1, x * s)); }, un = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, si = (p: number) => r() < p;
  const h = humainParDefaut();
  h.traits = si(0.12) ? 0.35 + r() * 0.3 : si(0.5) ? r() * 0.25 : 1 - r() * 0.25;
  h.age = r() ** 1.5; h.taille = 1.62 + h.traits * 0.13 + n(0.17) - h.age * 0.03; h.muscle = 0.5 + n(0.42) - h.age * 0.12; h.poids = 0.52 + n(0.45);
  const a = r(), b = r(), c = r(), k = 1.8; h.morpho = [a ** k, b ** k, c ** k]; const s = h.morpho[0] + h.morpho[1] + h.morpho[2] + 1e-6; h.morpho = [h.morpho[0] / s, h.morpho[1] / s, h.morpho[2] / s];
  h.peau.teint = Math.max(0, Math.min(1, h.morpho[0] * 0.85 + h.morpho[1] * 0.2 + h.morpho[2] * 0.32 + n(0.22))); h.peau.sousTon = n(0.8) + h.morpho[2] * 0.3; h.peau.rougeur = r() * 0.6 * (1.1 - h.peau.teint);
  h.peau.taches = si(0.22) && h.peau.teint < 0.5 ? 0.3 + r() * 0.7 : 0; h.peau.grains = r() * 0.6; h.peau.rides = Math.min(1, h.age * 0.9 + r() * 0.2); h.peau.relief = 0.3 + r() * 0.5;
  // visage : beaucoup de petites variations, quelques traits marqués, une légère asymétrie
  for (const q of REGLAGES_VISAGE) h.r[q] = q.startsWith('asymetrie') ? n(0.35) : ['ovale', 'rond', 'carre', 'triangle', 'oreillesPointues', 'epicanthus', 'doubleMenton', 'prognathe', 'visageAge'].includes(q) ? 0 : n(0.5);
  h.r[un(['ovale', 'rond', 'carre', 'triangle'] as const)] = r() * 0.6; h.r.epicanthus = h.morpho[2] * 0.5 * r();
  for (let i = 0; i < 3; i++) { const q = un(['nezLong', 'nezLarge', 'nezBosse', 'nezSaillant', 'nezVolume', 'machoire', 'mentonLarge', 'mentonAvance', 'pommettes', 'joues', 'levreHaut', 'levreBas', 'boucheLarge', 'oreilles', 'oreillesDecollees', 'yeuxEcart', 'yeuxTaille', 'arcadeSaillie', 'frontHaut'] as const); h.r[q] = (si(0.5) ? 1 : -1) * (0.45 + r() * 0.35); }
  h.r.doubleMenton = Math.max(0, h.poids - 0.6) * r() * 1.5; for (const q of REGLAGES_CORPS) h.r[q] = n(0.4); h.r.ventre = Math.max(-0.2, (h.poids - 0.5) * 0.9 + h.traits * h.age * 0.4 + n(0.25)); h.r.mains = n(0.2); h.r.pieds = n(0.2);
  const roux = si(0.08) && h.peau.teint < 0.4, clair = h.peau.teint < 0.35, tc = roux ? un(TEINTES_CHEVEUX.slice(9)) : un(TEINTES_CHEVEUX.slice(0, clair ? 9 : 4)), ty = un(TEINTES_YEUX.slice(0, clair ? 9 : 3)); h.yeux = { g: ty, d: si(0.03) ? un(TEINTES_YEUX) : ty };
  const gris = h.age > 0.45 ? Math.min(1, (h.age - 0.45) * 2.2 * r() + (h.age - 0.45)) : 0, fs = 1 + Math.floor(r() * 12), sa = n(0.5); h.sourcils = { g: { f: fs, h: n(0.4), a: sa }, d: { f: fs, h: n(0.4), a: sa + n(0.15) }, c: tc };
  h.cils = 1 + Math.floor(r() * 4); h.dents = Math.floor(r() * 6); h.dentsTeinte = r() * 0.5 + h.age * 0.3;
  const ch = Object.entries(CHEVEUX_HUMAIN as Record<string, { fin?: number }>).filter(([, v]) => (v.fin ?? 0.5) >= 0).map(([k2, v]) => [k2, 0.15 + 1 - Math.min(1, Math.abs((v.fin ?? 0.5) - h.traits) * 1.3)] as const);
  if (ch.length) { let t = r() * ch.reduce((q, [, p]) => q + p, 0); h.cheveux.id = ch.find(([, p]) => (t -= p) <= 0)?.[0] ?? ch[0]![0]; }
  if (h.traits > 0.6 && si(0.1 + h.age * 0.25)) h.cheveux.id = si(0.6) ? cle('degarni', CHEVEUX_HUMAIN, 'chauve') : 'chauve';
  h.cheveux.c = tc; h.cheveux.gris = gris; h.pilosite.c = roux ? tc : TEINTES_CHEVEUX[Math.max(0, TEINTES_CHEVEUX.indexOf(tc) - 1)]!;
  if (h.traits > 0.55) { h.pilosite.ombre = si(0.6) ? r() * 0.8 : 0; if (si(0.5)) h.pilosite.id = un(Object.keys(PILOSITES_HUMAIN)) ?? 'aucune'; }
  if (h.traits < 0.55 && si(0.45)) h.maquillage = { levres: un(['#a8324a', '#b5555a', '#8c2f3f', '#c0665a']), levresI: 0.3 + r() * 0.5, liner: r() * 0.8, joues: r() * 0.5 };
  if (si(0.25)) { const l = Object.keys(DECALQUES_HUMAIN); if (l.length) h.marques = [{ id: un(l), i: 0.7 + r() * 0.3 }]; }
  h.tenue = tenueAleatoire(r, climat); h.demarche = n(0.6); h.humeur = un(HUMEURS_HUMAIN);
  return validerHumain(h);
}
export const CLIMATS_HUMAIN = ['chaud', 'tempere', 'froid', 'pluie'] as const; export type ClimatHumain = (typeof CLIMATS_HUMAIN)[number];
/** Accords de couleurs : haut, bas (hors denim), veste, accent. Tous tiennent avec du denim et du cuir brun. */
const ACCORDS: readonly (readonly [string, string, string, string])[] = [['#b5a486', '#6e6250', '#5a6446', '#8a4a32'], ['#d8d0c0', '#33415c', '#1f2a38', '#6b3432'], ['#94573a', '#2f3134', '#6e6250', '#b08a4a'], ['#c4bbab', '#6e6250', '#46584a', '#b08a4a'], ['#7f8f9a', '#2f3134', '#33415c', '#8a4a32'], ['#8a5a60', '#2f3134', '#54475a', '#c4bbab'], ['#3f5a5c', '#6e6250', '#2f3134', '#b08a4a'], ['#d8d0c0', '#46584a', '#6e6250', '#94573a']];
interface Style { climats: readonly ClimatHumain[]; poids: number; haut: string[]; bas?: string[]; combi?: string[]; veste?: [number, ...string[]]; pieds: string[]; tete?: [number, ...string[]]; motifs?: MotifHumain[]; chaussettes?: string; gants?: number; lunettes?: number; montre?: number; sac?: [number, ...string[]]; /** usure la plus forte */ u: number }
/** Ensembles crédibles sur la route. Le vestiaire, lui, laisse tout mélanger. */
export const STYLES_HUMAIN: Record<string, Style> = {
  mecano: { climats: ['tempere', 'chaud'], poids: 2, haut: ['tshirt', 'manches_longues', 'debardeur'], combi: ['salopette', 'salopette', 'bleu_travail'], pieds: ['bottines', 'baskets_marche'], tete: [0.55, 'casquette_toile', 'casquette_plate', 'gavroche'], chaussettes: 'chaussettes', gants: 0.2, montre: 0.2, u: 0.75 },
  marcheur: { climats: ['tempere', 'pluie'], poids: 2, haut: ['tshirt', 'manches_longues', 'polo', 'chemise_rayee'], bas: ['jean_use', 'jean', 'pantalon_laine'], veste: [0.55, 'parka', 'sweat_capuche'], pieds: ['baskets_marche'], tete: [0.45, 'chapeau_peche', 'casquette_toile'], chaussettes: 'chaussettes', montre: 0.4, sac: [0.4, 'sac_a_dos'], u: 0.45 },
  motard: { climats: ['tempere', 'froid'], poids: 1.2, haut: ['tshirt', 'manches_longues', 'col_roule'], bas: ['jean_droit', 'pantalon_cuir', 'jean'], veste: [0.3, 'sweat_capuche'], pieds: ['bottes_motard'], tete: [0.15, 'bonnet'], chaussettes: 'chaussettes', gants: 0.4, lunettes: 0.25, u: 0.5 },
  marin: { climats: ['tempere', 'pluie', 'froid'], poids: 1.2, haut: ['pull_marin', 'manches_longues', 'col_roule'], bas: ['jean_droit', 'jean', 'pantalon_laine'], motifs: ['marin'], veste: [0.3, 'cire', 'parka'], pieds: ['bottines', 'baskets_toile'], tete: [0.55, 'bonnet', 'casquette_plate'], chaussettes: 'chaussettes', montre: 0.2, u: 0.45 },
  ville: { climats: ['tempere', 'froid'], poids: 1.4, haut: ['chemise_cintree', 'chemise_cravate', 'polo', 'col_roule', 'chemise_rayee'], bas: ['pantalon_ville', 'pantalon_laine', 'jean_droit'], veste: [0.5, 'veston'], pieds: ['derbies', 'souliers_noirs'], tete: [0.35, 'feutre', 'casquette_plate', 'gavroche', 'chapeau_melon'], chaussettes: 'chaussettes', lunettes: 0.3, montre: 0.55, u: 0.2 },
  vacances: { climats: ['chaud'], poids: 2, haut: ['tshirt', 'debardeur', 'polo', 'tshirt_cintre'], bas: ['bermuda', 'short_jean', 'short_chaine'], motifs: ['rayures', 'marin'], pieds: ['tongs', 'baskets_toile', 'tennis'], tete: [0.6, 'chapeau_paille', 'casquette_toile', 'chapeau_peche'], lunettes: 0.4, montre: 0.2, sac: [0.25, 'banane'], u: 0.25 },
  boheme: { climats: ['chaud', 'tempere'], poids: 1.4, haut: ['blouse_lacee', 'tunique', 'debardeur', 'tshirt_cintre'], bas: ['jean', 'pattes_elephant', 'jupe_longue', 'jupe_evasee', 'short_jean', 'sarouel'], pieds: ['bottines', 'baskets_toile'], tete: [0.4, 'chapeau_paille', 'feutre'], lunettes: 0.3, u: 0.3 },
  campagne: { climats: ['tempere', 'chaud'], poids: 1.8, haut: ['chemise_rayee', 'chemise_cintree', 'manches_longues', 'tshirt'], bas: ['jean', 'jean_use', 'jean_droit'], motifs: ['carreaux', 'tartan'], pieds: ['bottines', 'derbies'], tete: [0.5, 'chapeau_paille', 'casquette_plate', 'gavroche', 'feutre'], chaussettes: 'chaussettes', montre: 0.2, u: 0.5 },
  neige: { climats: ['froid'], poids: 3, haut: ['col_roule', 'pull_gris', 'pull_marin'], bas: ['pantalon_laine', 'jean_droit', 'jean'], veste: [0.7, 'parka', 'parka', 'gilet_brode'], pieds: ['bottes_fourrees', 'bottines'], tete: [0.85, 'bonnet', 'bonnet_peruvien'], chaussettes: 'chaussettes_hautes', gants: 0.6, sac: [0.2, 'sac_a_dos'], u: 0.35 },
  averse: { climats: ['pluie'], poids: 3, haut: ['manches_longues', 'pull_gris', 'pull_marin'], bas: ['jean', 'jean_droit', 'pantalon_cuir'], veste: [1, 'cire', 'cire', 'parka'], pieds: ['bottines', 'baskets_marche'], tete: [0.6, 'chapeau_peche', 'bonnet'], chaussettes: 'chaussettes_hautes', u: 0.4 },
};
/** Pièces déjà chargées de dessins : une seule par tenue, gardée dans ses couleurs, avec de l'uni autour. */
const CHARGEES = new Set(['tunique', 'gilet_brode', 'jupe_longue', 'sarouel', 'pattes_elephant', 'bonnet_peruvien']);
/** Matières qui gardent leur teinte d'origine : denim, cuir, fourrure. */
const TELLES = new Set(['jean', 'jean_use', 'jean_droit', 'short_jean', 'bermuda', 'bleu_travail', 'pantalon_cuir', 'chapeau_paille', 'chapeau_melon', 'sac_a_dos', 'montre', 'bottines', 'bottes_motard', 'bottes_fourrees', 'derbies', 'souliers_noirs', 'baskets_marche', 'lunettes_epaisses', 'lunettes_rondes', 'lunettes_anguleuses', 'lunettes_metal', 'lunettes_soleil', 'gavroche', 'gants', 'tongs']);
/** Tenue au hasard, cohérente par style, climat et couleurs ; les deux chaussures vont toujours par paire. */
export function tenueAleatoire(r: () => number = Math.random, climat?: ClimatHumain): DonneesHumain['tenue'] {
  const un = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, ici = climat ?? un(['tempere', 'tempere', 'tempere', 'chaud', 'chaud', 'froid', 'pluie'] as const), S = Object.values(STYLES_HUMAIN).filter((s) => s.climats.includes(ici));
  let k = r() * S.reduce((s, x) => s + x.poids, 0); const s = S.find((x) => (k -= x.poids) <= 0) ?? S[0]!, [haut, bas, veste, accent] = un(ACCORDS), use = r() * s.u, t: DonneesHumain['tenue'] = {}; let charge = false;
  const met = (e: EmplacementHumain, l: readonly string[], c: string) => { const m = charge ? l.filter((x) => !CHARGEES.has(x)) : l; if (!m.length) return; const id = un(m), seul = CHARGEES.has(id); charge ||= seul; t[e] = { id, u: Math.round((e === 'lunettes' || e === 'montre' ? use * 0.4 : use) * 100) / 100, ...(!seul && !TELLES.has(id) && { c }) }; };
  const peut = (e: EmplacementHumain, l: [number, ...string[]] | undefined, c: string) => { if (l && r() < l[0]) met(e, l.slice(1) as string[], c); };
  if (s.combi) met('combinaison', s.combi, bas); if (t.combinaison?.id === 'salopette') t.combinaison.c = un(['#3b4f63', '#3b4f63', '#57543f', '#6b5138']);
  if (t.combinaison?.id !== 'bleu_travail') met('haut', s.haut, haut);
  if (s.bas) met('bas', s.bas, bas);
  if (t.haut && !charge && s.motifs && r() < 0.45 && !/pull|roule/.test(t.haut.id)) { const m = un(s.motifs); t.haut.m = m; t.haut.c = m === 'marin' ? '#d8d0c0' : haut; t.haut.c2 = m === 'marin' ? '#1f2a38' : accent; charge = true; }
  if (!t.combinaison && ici !== 'chaud') peut('veste', s.veste, veste); if (t.veste?.id === 'cire') t.veste.c = un(['#d9a91e', '#d9a91e', '#2f4a3a', '#2c3f5c']);
  met('chaussureG', s.pieds, un([accent, '#d8d0c0', '#2f3134'])); t.chaussureD = { ...t.chaussureG! };
  if (s.chaussettes) met('chaussettes', [s.chaussettes], un(['#c4bbab', '#2f3134', accent]));
  peut('chapeau', s.tete, un([veste, accent])); peut('gants', [ici === 'chaud' ? 0 : s.gants ?? 0, 'gants'], veste); peut('lunettes', [s.lunettes ?? 0.12, ...(ici === 'chaud' ? ['lunettes_soleil', 'lunettes_soleil', 'lunettes_soleil'] : ['lunettes_epaisses']), 'lunettes_rondes', 'lunettes_anguleuses', 'lunettes_metal'], accent); peut('montre', [s.montre ?? 0, 'montre'], accent); peut('sac', s.sac, accent);
  return t;
}

// ---------------------------------------------------------------- options, pour l'écran de personnalisation
const NOMS_REGLAGES: Record<ReglageHumain, string> = { ventre: 'Ventre', tonus: 'Fermeté', epaules: 'Largeur des épaules', carrure: 'Carrure', buste: 'Buste', torse: 'Longueur du torse', hanches: 'Hanches', fessier: 'Fessier', couLarge: 'Largeur du cou', couLong: 'Longueur du cou', bras: 'Bras', avantBras: 'Avant-bras', cuisses: 'Cuisses', mollets: 'Mollets', jambes: 'Longueur des jambes', mains: 'Mains', doigts: 'Doigts', pieds: 'Pieds', ovale: 'Visage ovale', rond: 'Visage rond', carre: 'Visage carré', triangle: 'Visage triangulaire', teteLarge: 'Largeur de la tête', teteHaute: 'Hauteur de la tête', teteProfonde: 'Profondeur de la tête', visageGras: 'Rondeur du visage', visageAge: 'Traits marqués', frontHaut: 'Hauteur du front', frontBombe: 'Front bombé', tempes: 'Tempes', arcadeHaute: 'Hauteur des arcades', arcadeAngle: 'Angle des arcades', arcadeSaillie: 'Saillie des arcades', yeuxTaille: 'Taille des yeux', yeuxEcart: 'Écart des yeux', yeuxHauteur: 'Hauteur des yeux', yeuxInclinaison: 'Inclinaison des yeux', yeuxOuverture: 'Ouverture des yeux', paupiere: 'Paupières', poches: 'Poches sous les yeux', epicanthus: 'Pli de la paupière', yeuxEnfonces: 'Yeux enfoncés', nezLong: 'Longueur du nez', nezLarge: 'Largeur du nez', nezSaillant: 'Saillie du nez', nezBosse: 'Bosse du nez', nezPointe: 'Hauteur de la pointe', nezBout: 'Bout du nez', narines: 'Narines', nezCourbe: 'Courbure du nez', nezArete: 'Arête du nez', nezVolume: 'Volume du nez', pommettes: 'Pommettes', joues: 'Joues', jouesCreuses: 'Joues creuses', boucheLarge: 'Largeur de la bouche', levreHaut: 'Lèvre supérieure', levreBas: 'Lèvre inférieure', boucheHauteur: 'Hauteur de la bouche', boucheAvancee: 'Avancée de la bouche', coinsBouche: 'Coins de la bouche', arcCupidon: 'Arc de Cupidon', sillons: 'Sillons du nez', machoire: 'Largeur de la mâchoire', machoireBasse: 'Mâchoire basse', mentonLarge: 'Largeur du menton', mentonHaut: 'Hauteur du menton', mentonAvance: 'Avancée du menton', mentonFossette: 'Fossette au menton', prognathe: 'Mâchoire avancée', doubleMenton: 'Double menton', oreilles: 'Taille des oreilles', oreillesDecollees: 'Oreilles décollées', lobes: 'Lobes', oreillesPointues: 'Oreilles pointues', asymetrieMachoire: 'Asymétrie de la mâchoire', asymetrieNez: 'Asymétrie du nez', asymetrieBouche: 'Asymétrie de la bouche', asymetrieYeux: 'Asymétrie des yeux' };
const ZONES: [string, RegExp][] = [['Oreilles', /^(oreilles|lobes)/], ['Yeux', /^(yeux|paupiere|poches|epicanthus|arcade)/], ['Nez', /^(nez|narines)/], ['Bouche', /^(bouche|levre|coins|arcC|sillons)/], ['Mâchoire et menton', /^(machoire|menton|prognathe|doubleM)/], ['Asymétries', /^asym/]];
export interface ChoixHumain { id: string; nom: string }
/** Une option de personnalisation. `cle` est le chemin dans la description : 'cheveux.c' se lit `d.cheveux.c`. */
export interface OptionHumain { groupe: string; cle: string; nom: string; genre: 'curseur' | 'couleur' | 'choix'; min?: number; max?: number; pas?: number; choix?: readonly ChoixHumain[]; teintes?: readonly string[]; /** peut être retirée avec null */ vide?: boolean }
const choix = (t: Record<string, { nom: string }>): ChoixHumain[] => Object.entries(t).map(([id, v]) => ({ id, nom: v.nom }));
export const NOMS_EMPLACEMENTS: Record<EmplacementHumain, string> = { haut: 'Haut', veste: 'Veste', bas: 'Bas', combinaison: 'Salopette ou ensemble', chaussettes: 'Chaussettes', chaussureG: 'Chaussure gauche', chaussureD: 'Chaussure droite', gants: 'Gants', lunettes: 'Lunettes', chapeau: 'Couvre-chef', montre: 'Montre', sac: 'Sac' };
export const NOMS_MOTIFS: Record<MotifHumain, string> = { uni: 'Uni', rayures: 'Rayures', marin: 'Marin', carreaux: 'Carreaux', tartan: 'Tartan', pois: 'Pois', chevrons: 'Chevrons', camouflage: 'Camouflage', damier: 'Damier' };
/** Pièces disponibles pour un emplacement, sans celles qui se gagnent. */
export const piecesPour = (e: EmplacementHumain): ChoixHumain[] => choix(Object.fromEntries(Object.entries(PIECES_HUMAIN as Record<string, { nom: string; cat: string; aGagner?: true }>).filter(([, v]) => v.cat === EMPLACEMENTS_HUMAIN[e] && !v.aGagner)));
export function optionsHumain(): OptionHumain[] {
  const l: OptionHumain[] = [], c = (groupe: string, cle: string, nom: string, min = 0, max = 1, pas = 0.01) => l.push({ groupe, cle, nom, genre: 'curseur', min, max, pas }), t = (groupe: string, cle: string, nom: string, teintes: readonly string[], vide = false) => l.push({ groupe, cle, nom, genre: 'couleur', teintes, ...(vide && { vide }) }), x = (groupe: string, cle: string, nom: string, ch: readonly ChoixHumain[], vide = false) => l.push({ groupe, cle, nom, genre: 'choix', choix: ch, ...(vide && { vide }) }), num1 = (n: number, nom: string) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), nom: `${nom} ${i + 1}` }));
  c('Corps', 'taille', 'Taille (m)', 1.45, 2.1); c('Corps', 'poids', 'Corpulence'); c('Corps', 'muscle', 'Musculature'); c('Corps', 'traits', 'Traits féminins à masculins'); c('Corps', 'age', 'Âge (adulte)'); for (let i = 0; i < 3; i++) c('Corps', `morpho.${i}`, `Morphologie ${i + 1}`); for (const k of REGLAGES_CORPS) c('Corps', `r.${k}`, NOMS_REGLAGES[k], -1); c('Corps', 'demarche', 'Démarche', -1); x('Corps', 'humeur', 'Humeur', HUMEURS_HUMAIN.map((id) => ({ id, nom: { neutre: 'Neutre', souriant: 'Souriant', grognon: 'Grognon', surpris: 'Surpris', reveur: 'Rêveur' }[id] })));
  for (const k of REGLAGES_VISAGE) c(ZONES.find(([, r]) => r.test(k))?.[0] ?? 'Visage', `r.${k}`, NOMS_REGLAGES[k], -1);
  for (const [k, nom, min] of [['teint', 'Teint', 0], ['sousTon', 'Sous-ton rosé à doré', -1], ['rougeur', 'Rougeurs', 0], ['taches', 'Taches de rousseur', 0], ['grains', 'Grains de beauté', 0], ['rides', 'Rides', 0], ['relief', 'Grain de peau', 0]] as const) c('Peau', `peau.${k}`, nom, min);
  t('Yeux', 'yeux.g', 'Œil gauche', TEINTES_YEUX); t('Yeux', 'yeux.d', 'Œil droit', TEINTES_YEUX); x('Yeux', 'cils', 'Cils', num1(4, 'Cils')); for (const [k, nom] of [['g', 'gauche'], ['d', 'droit']] as const) { x('Sourcils', `sourcils.${k}.f`, `Forme, sourcil ${nom}`, num1(12, 'Forme')); c('Sourcils', `sourcils.${k}.h`, `Hauteur, sourcil ${nom}`, -1); c('Sourcils', `sourcils.${k}.a`, `Angle, sourcil ${nom}`, -1); } t('Sourcils', 'sourcils.c', 'Couleur des sourcils', TEINTES_CHEVEUX);
  x('Bouche', 'dents', 'Dents', Array.from({ length: 6 }, (_, i) => ({ id: String(i), nom: `Dentition ${i + 1}` }))); c('Bouche', 'dentsTeinte', 'Dents jaunies');
  x('Cheveux', 'cheveux.id', 'Coiffure', choix(CHEVEUX_HUMAIN)); t('Cheveux', 'cheveux.c', 'Couleur des cheveux', TEINTES_CHEVEUX); c('Cheveux', 'cheveux.gris', 'Cheveux gris'); x('Pilosité', 'pilosite.id', 'Barbe et moustache', choix(PILOSITES_HUMAIN)); t('Pilosité', 'pilosite.c', 'Couleur de la barbe', TEINTES_CHEVEUX); c('Pilosité', 'pilosite.ombre', 'Ombre de barbe');
  t('Maquillage', 'maquillage.levres', 'Rouge à lèvres', TISSUS, true); c('Maquillage', 'maquillage.levresI', 'Intensité des lèvres'); t('Maquillage', 'maquillage.paupieres', 'Fard à paupières', TISSUS, true); c('Maquillage', 'maquillage.paupieresI', 'Intensité du fard'); c('Maquillage', 'maquillage.liner', "Trait d'œil"); c('Maquillage', 'maquillage.joues', 'Fard à joues'); t('Maquillage', 'maquillage.ongles', 'Vernis à ongles', TISSUS, true);
  for (const e of Object.keys(EMPLACEMENTS_HUMAIN) as EmplacementHumain[]) { const g = NOMS_EMPLACEMENTS[e]; x(g, `tenue.${e}.id`, g, piecesPour(e), !e.startsWith('chaussure')); t(g, `tenue.${e}.c`, 'Couleur', TISSUS, true); x(g, `tenue.${e}.m`, 'Motif', MOTIFS_HUMAIN.map((id) => ({ id, nom: NOMS_MOTIFS[id] }))); t(g, `tenue.${e}.c2`, 'Seconde couleur', TISSUS, true); c(g, `tenue.${e}.em`, 'Taille du motif', 0.4, 3); c(g, `tenue.${e}.u`, 'Usure et saleté'); }
  return l;
}

// ---------------------------------------------------------------- « Lou », le personnage des images de référence
export function lou(): DonneesHumain {
  return validerHumain({
    ...humainParDefaut(), taille: 1.83, traits: 0.95, age: 0.22, muscle: 0.5, poids: 0.36, morpho: [0.05, 0.9, 0.05],
    r: { ovale: 0.4, nezSaillant: 0.35, nezLong: 0.25, nezBosse: 0.35, machoire: 0.2, mentonAvance: 0.15, jouesCreuses: 0.3, ventre: -0.1, epaules: 0.1, avantBras: 0.3, sillons: 0.3 },
    peau: { teint: 0.36, sousTon: 0.35, rougeur: 0.35, taches: 0.05, grains: 0.35, rides: 0.25, relief: 0.55 }, yeux: { g: '#4a2d17', d: '#4a2d17' }, sourcils: { g: { f: 9, h: 0.1, a: 0 }, d: { f: 9, h: 0.1, a: 0 }, c: '#33221a' },
    cheveux: { id: 'boucle', c: '#3b2719', gris: 0 }, pilosite: { id: 'moustache', c: '#3b2719', ombre: 0.55 }, marques: [{ id: 'bras_fleurs_G', i: 0.95 }, { id: 'bras_vagues_D', i: 0.9 }],
    tenue: { haut: { id: 'tshirt_salopette', c: '#cdbb9c', u: 0.35 }, combinaison: { id: 'salopette', c: '#c4561c', u: 0.65 }, chaussureG: { id: 'palmes', c: '#e8c820' }, chaussureD: { id: 'palmes', c: '#e8c820' }, chapeau: { id: 'bob_grenouille', c: '#76864c' } }, humeur: 'souriant', demarche: 0.4,
  });
}

// ---------------------------------------------------------------- reprise des anciens avatars
const proche = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** Convertit l'ancien type Avatar ; `graine` (identifiant du joueur, par exemple) fixe un visage propre à chacun. */
export function humainDepuisAvatar(a: Avatar, graine = 1): DonneesHumain {
  const h = humainAleatoire(graine), s = '#000000';
  h.taille = 1.74 * num(a.height, 0.8, 1.2, 1); h.poids = 0.4 + num(a.belly, 0, 1, 0.3) * 0.45; h.r.ventre = num(a.belly, 0, 1, 0.3) * 1.3 - 0.3; h.peau.teint = Math.max(0, Math.min(1, 1.12 - proche(coul(a.skin, '#d9a07a')) * 1.25));
  h.cheveux.c = h.pilosite.c = h.sourcils.c = coul(a.hair, '#3a2a1e'); h.sourcils.g.h = h.sourcils.d.h = num(a.brow, 0, 1, 0.5) - 0.5; h.pilosite.id = { aucune: 'aucune', moustache: 'moustache', barbe: 'barbe' }[a.beard] ?? 'aucune';
  const ch = { aucun: '', bonnet: 'long_bonnet', aquarium: 'aquarium', cone: 'cone', melon: 'chapeau_melon', yeux: 'bob_grenouille' }[a.hat];
  h.tenue = { haut: { id: a.tie ? 'chemise_cravate' : 'tshirt', c: coul(a.top, s) }, bas: { id: 'jean', c: coul(a.bottom, s) }, chaussureG: { id: 'baskets_toile', c: coul(a.shoeL, s) }, chaussureD: { id: 'baskets_toile', c: coul(a.shoeR, s) }, ...(ch && { chapeau: { id: ch, c: coul(a.hatColor, s) } }) };
  return validerHumain(h);
}
