/** Catalogue partagé : véhicules, remorques, mobilier, tenues. Unités : mètres, kilogrammes, radians. */

import type { Habitacle } from './habitacle.ts';
import { verifierRoues, type JeuxRoues, type Roues } from './roues.ts';
import { verifierAutocollants, type Autocollant } from './autocollants.ts';
export * from './autocollants.ts';
export * from './gestes-duo.ts';
import { verifierCarrosserie, type Carrosserie } from './carrosserie.ts';
export * from './carrosserie.ts';
import type { Revetements } from './revetements.ts';
import type { EtatPiece, Meca } from './capot.ts';
import { modeleDe, MODELES, type CleModele } from './modeles.ts';
import { INTERIEURS, type Interieur } from './interieurs.ts';
import type { Tenue } from './sherlock.ts';
import type { Lot } from './recolte.ts';
import type { Feuille } from './route.ts';
export { hautA, INTERIEURS, type Fixe, type Interieur } from './interieurs.ts';
export { modeleDe, MODELES, type CleModele, type Modele } from './modeles.ts';
export { CHARNIERE, COURSE, patin, PEDALES, type Pedales } from './pedales.ts';
export * from './echappement.ts';
import { CATALOGUE, type CatalogueDef, type CatalogueKey } from './catalogue.ts';
import { DECOR, DECOR_DEFS, type CleDecor } from './decor.ts';
export { CATALOGUE, MATIERES, catalogueDef, type CatalogueDef, type CatalogueKey } from './catalogue.ts';
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export interface Pose { p: Vec3; q: Quat }

// ---------------------------------------------------------------- peinture
/** Motifs d'une bande ; sans motif, la bande est unie. */
export const MOTIFS_BANDE = { filets: 'Filets', damier: 'Damier', chevrons: 'Chevrons', vague: 'Vague', dents: 'Crêtes', degrade: 'Dégradé', fleurs: 'Fleurs' } as const;
export type MotifBande = keyof typeof MOTIFS_BANDE;
/** Fresques du convoi. */
export const FRESQUES = { sommets: 'Sommets', vagues: 'Vagues', soleil: 'Soleil', sapins: 'Sapins', dunes: 'Dunes', prairie: 'Prairie' } as const;
export type MotifFresque = keyof typeof FRESQUES;
export interface Stripe { y: number; h: number; color: string; motif?: MotifBande; /** seconde couleur du motif ; absente, la couleur de la carrosserie */ color2?: string }
export interface Paint {
  base: string; roof: string;
  finish: 'email' | 'nacre' | 'alu' | 'satin' | 'mat';
  stripes: Stripe[];
  /** Fresque continue : `phase` est le décalage en mètres depuis le capot au moment où elle a été peinte. */
  mural: null | { motif: MotifFresque; colors: [string, string, string]; phase: number; total: number };
  text: string; /** motifs posés à la main, du dessous vers le dessus */ autocollants?: Autocollant[];
}

// ---------------------------------------------------------------- modules roulants
export type ModuleKind = 'utilitaire' | 'caravane' | 'plateau' | 'cuisine' | 'atelier' | 'terrasse';
export interface Opening { id: string; side: 'gauche' | 'droite'; z: number; y: number; w: number; h: number }
export interface ModuleSpec {
  kind: ModuleKind;
  /** Modèle entier du garage : ses cotes remplacent le plan, seuls peinture, roues et galerie se règlent. */
  modele?: CleModele;
  len: number; wid: number; hei: number;
  /** Bombé du toit, 0 à 1. */
  roof: number;
  /** Élargissement des ailes, en mètres. */
  fender: number;
  /** Inclinaison du nez (voiture) ou de la proue (remorque), 0 à 1. */
  nose: number;
  wheelR: number;
  /** Roues choisies à l'atelier ; absent, celles d'origine. */
  roues?: Roues; /** pare-chocs, galerie et phares montés à la place de ceux d'origine */ carrosserie?: Carrosserie;
  lights: 'rondes' | 'carrees' | 'escamotables';
  rack: boolean;
  openings: Opening[];
  paint: Paint;
}

export const KIND_LABEL: Record<ModuleKind, string> = {
  utilitaire: 'Utilitaire', caravane: 'Caravane', plateau: 'Plateau', cuisine: 'Cuisine roulante',
  atelier: 'Atelier', terrasse: 'Terrasse',
};
export const isCar = (k: ModuleKind) => k === 'utilitaire';
/** Une caisse fermée se visite ; un plateau reste ouvert. */
export const isBox = (k: ModuleKind) => k === 'caravane' || k === 'cuisine' || k === 'atelier';

const paint = (base: string, roof: string, extra: Partial<Paint> = {}): Paint =>
  ({ base, roof, finish: 'email', stripes: [], mural: null, text: '', ...extra });

/** Plan d'un modèle du garage. Une remorque ouverte ou à usage unique se conduit comme un plateau. */
export function specModele(k: CleModele, base?: string): ModuleSpec {
  const m = modeleDe(k); return { kind: m.auto ? 'utilitaire' : 'plateau', modele: k, len: m.len, wid: m.wid, hei: m.hei, roof: 0.5, fender: 0, nose: 0.5, wheelR: m.rayon, lights: 'rondes', rack: false, openings: [], paint: paint(base ?? m.base, m.toit) };
}
export const nomSpec = (s: Pick<ModuleSpec, 'kind' | 'modele'>) => s.modele ? modeleDe(s.modele).nom : KIND_LABEL[s.kind];
export const prixSpec = (s: Pick<ModuleSpec, 'kind' | 'modele'>) => s.modele ? modeleDe(s.modele).prix : TRAILER_PRICE[s.kind];
export function defaultSpec(kind: ModuleKind, base?: string): ModuleSpec {
  const c = { roof: 0.5, fender: 0.04, nose: 0.5, wheelR: 0.3, lights: 'rondes' as const, rack: false, openings: [] as Opening[] };
  switch (kind) {
    case 'utilitaire': return { ...c, kind, len: 4.3, wid: 1.76, hei: 2.08, wheelR: 0.36, paint: paint(base ?? '#1f5a4c', '#e8dcc0', { stripes: [{ y: 1.02, h: 0.05, color: '#d9552b' }, { y: 0.96, h: 0.05, color: '#e0a030' }] }) };
    case 'caravane': return { ...c, kind, len: 3.9, wid: 2.1, hei: 2.5, roof: 0.6, openings: [
      { id: 'baie-g', side: 'gauche', z: 0.75, y: 1.65, w: 1.2, h: 0.6 },
      { id: 'baie-d', side: 'droite', z: 1.05, y: 1.65, w: 0.9, h: 0.6 },
    ], paint: paint(base ?? '#e8dfc8', '#f3eee0', { stripes: [{ y: 0.95, h: 0.16, color: '#c4562f' }] }) };
    case 'cuisine': return { ...c, kind, len: 3.6, wid: 2.1, hei: 2.45, roof: 0.3, openings: [
      { id: 'comptoir', side: 'gauche', z: 0, y: 1.6, w: 2.0, h: 0.8 },
    ], paint: paint(base ?? '#d9a441', '#f4ead2', { text: 'CUISINE' }) };
    case 'atelier': return { ...c, kind, len: 3.8, wid: 2.1, hei: 2.5, roof: 0.1, openings: [
      { id: 'jour', side: 'gauche', z: 0.6, y: 1.85, w: 1.4, h: 0.4 },
    ], paint: paint(base ?? '#5c6b57', '#3f4a3e', { text: 'ATELIER' }) };
    case 'plateau': return { ...c, kind, len: 3.8, wid: 1.95, hei: 0.95, paint: paint(base ?? '#7b3b2e', '#444444') };
    case 'terrasse': return { ...c, kind, len: 3.8, wid: 2.1, hei: 1.45, paint: paint(base ?? '#3d6f73', '#caa472') };
  }
}

export const SPEC_LIMITS = {
  utilitaire: { len: [3.7, 5.4], wid: [1.62, 2.0], hei: [1.75, 2.5] },
  remorque: { len: [2.6, 5.6], wid: [1.7, 2.4], hei: [0.9, 2.9] },
} as const;

/** Repères dérivés d'un plan : seule source pour la physique, le rendu et les interactions. */
export interface Soute { x0: number; x1: number; z0: number; z1: number; y: number; haut: number }
export interface Layout {
  /** hauteur du centre de gravité, si elle diffère du fourgon ou des remorques d'origine */ cg?: number;
  mass: number; floorY: number; wheelbase: number;
  wheels: { x: number; z: number; r: number; steer: boolean; drive: boolean }[];
  front: Vec3 | null; rear: Vec3;
  /** Porte piétonne : côté droit, `at` le long de z. Les plateaux s'ouvrent à l'arrière. */
  door: { side: 'droite' | 'arriere'; at: number; /** porte arrière décalée de l'axe */ x?: number; w: number; h: number } | null;
  inside: { x0: number; x1: number; z0: number; z1: number } | null;
  /** Petite soute que l'on charge par l'arrière, sans y entrer : `y` plancher, `haut` place libre au-dessus. */ soute?: Soute;
  /** intérieur d'un modèle du garage : son plancher n'est pas forcément celui de la cabine */ piece?: Interieur;
  seats: { id: number; x: number; y: number; z: number; yaw: number; driver: boolean; label: string; /** pavillon au-dessus de la tête, même repère que y */ plafond?: number; /** 0,19 m si absent */ rayonVolant?: number }[];
  hull: { c: Vec3; h: Vec3 }[];
}

export const WALL = 0.05;
/** Plancher où l'on marche et où l'on pose. */
export const solDe = (l: Layout) => l.piece?.sol ?? l.floorY;
/** Là où des objets tiennent : l'intérieur, ou la soute d'un fourgon. */
export const volumeDe = (l: Layout) => l.inside ?? l.soute ?? null;
/** Cellule fermée par une vraie porte, qu'on ouvre et qu'on ferme. */
export const aPorte = (s: Pick<ModuleSpec, 'kind' | 'modele'>) => isBox(s.kind) || !!(s.modele && INTERIEURS[s.modele]?.porte);
/** Pièce trop basse pour s'y tenir debout. */
export const basse = (l: Layout) => !!l.piece?.porte && l.piece.toit[0]![1] - l.piece.sol < 1.3;
/** Repères d'un modèle du garage : lus dans ses ancrages, jamais recalculés. */
function layoutModele(s: ModuleSpec): Layout {
  const m = modeleDe(s.modele!), hw = m.wid / 2, hl = m.len / 2, c = m.centre, r = s.wheelR, dz = (z: number) => z > 0 && m.auto;
  const wheels = m.roues.map(([x, , z]) => ({ x, z, r, steer: dz(z), drive: m.auto && (s.modele === 'pickup' || (s.modele === 'mini') === z > 0) })), rack = s.rack ? 30 : 0;
  const P = INTERIEURS[s.modele!], piece = P ? { piece: P } : {}, dans = P ? { x0: P.x0, x1: P.x1, z0: P.z0, z1: P.z1 } : null;
  if (!m.auto) {
    const y = m.plancher, av = m.avant!, top = m.ferme ? m.hei : y;
    return { mass: m.masse, cg: Math.max(0.5, y * 0.95), floorY: y, wheelbase: 0, wheels, front: av, rear: m.arriere, ...piece, door: P?.porte ? { ...P.porte } : m.ferme ? null : { side: 'arriere', at: 0, w: m.wid - 0.3, h: 2 },
      inside: dans ?? (m.ferme ? null : { x0: -hw + 0.12, x1: hw - 0.12, z0: -hl + WALL, z1: hl - WALL }), seats: [],
      hull: [{ c: [0, 0.3 + (top - 0.3) / 2, 0], h: [hw, (top - 0.3) / 2, hl] }, { c: [0, av[1], hl + (av[2] - hl) * 0.2], h: [0.27, 0.07, (av[2] - hl) * 0.2] }, { c: [0, av[1], (hl + av[2]) / 2], h: [0.09, 0.07, (av[2] - hl) * 0.45] }] };
  }
  const o = m.oeil!, assise = o[1] - 0.66 - m.places[0]![1], noms = ['Volant', 'Passager avant', 'Arrière gauche', 'Arrière droit'], bas = r + 0.06, [z0, z1] = m.cabine!;
  return {
    mass: m.masse + rack, cg: Math.min(0.85, m.plancher * 0.4 + 0.3), floorY: m.plancher, wheelbase: m.roues[0]![2] - m.roues[2]![2], wheels, front: null, rear: m.arriere, ...piece, door: P?.porte ? { ...P.porte } : null, inside: dans,
    seats: m.places.map(([x, y, z], i) => ({ id: i, x, y: y + assise - Math.min(0.05, Math.max(0, y + assise + 0.93 - m.plafonds[i]!)) /* toit bas : assise un peu plus basse */, z: i < 2 ? o[2] - 0.06 : z, yaw: 0, driver: i === 0, label: noms[i]!, plafond: m.plafonds[i]!, rayonVolant: m.rayonVolant })),
    hull: [{ c: [0, (bas + m.ceinture) / 2, c], h: [hw - 0.02, (m.ceinture - bas) / 2, hl - 0.03] }, { c: [0, (m.ceinture + m.hei) / 2, (z0 + z1) / 2], h: [hw - 0.1, (m.hei - m.ceinture) / 2, (z1 - z0) / 2] }],
  };
}
export function layoutOf(s: ModuleSpec): Layout {
  if (s.modele) return layoutModele(s);
  const hl = s.len / 2, hw = s.wid / 2;
  if (isCar(s.kind)) {
    const wb = s.len * 0.57, tx = hw - 0.13 + s.fender * 0.8;
    const f = hl - 0.78, r = f - wb, sx = s.wid * 0.235, seatY = 0.82;
    return {
      mass: 640 + s.len * s.wid * 62 + (s.rack ? 45 : 0), floorY: 0.5, wheelbase: wb,
      wheels: [
        { x: -tx, z: f, r: s.wheelR, steer: true, drive: true }, { x: tx, z: f, r: s.wheelR, steer: true, drive: true },
        { x: -tx, z: r, r: s.wheelR, steer: false, drive: true }, { x: tx, z: r, r: s.wheelR, steer: false, drive: true },
      ],
      front: null, rear: [0, 0.46, -hl - 0.16], door: null, inside: null,
      // entre le dos de la banquette et le panneau arrière ; trop court, le fourgon n'en a pas
      ...(s.len >= 3.8 && { soute: { x0: -0.55 * s.wid / 1.76, x1: 0.55 * s.wid / 1.76, z0: -hl + 0.09, z1: hl - 3.27, y: 0.5, haut: 0.8 } }),
      seats: [
        { id: 0, x: -sx, y: seatY, z: hl - 1.98, yaw: 0, driver: true, label: 'Volant' },
        { id: 1, x: sx, y: seatY, z: hl - 1.98, yaw: 0, driver: false, label: 'Passager avant' },
        { id: 2, x: -sx, y: seatY, z: hl - 2.95, yaw: 0, driver: false, label: 'Arrière gauche' },
        { id: 3, x: sx, y: seatY, z: hl - 2.95, yaw: 0, driver: false, label: 'Arrière droit' },
      ],
      hull: [
        { c: [0, 0.78, 0], h: [hw - 0.02, 0.36, hl - 0.03] },
        { c: [0, 1.1 + (s.hei - 1.1) / 2, -0.5], h: [hw - 0.12, (s.hei - 1.1) / 2, hl - 0.6] },
      ],
    };
  }
  const box = isBox(s.kind), floorY = box ? 0.52 : 0.6;
  const tandem = s.len > 4.6, tx = hw - 0.14;
  const zs = tandem ? [-0.55, 0.3] : [-0.12];
  const wheels = zs.flatMap((z) => [-1, 1].map((k) => ({ x: k * tx, z, r: s.wheelR, steer: false, drive: false })));
  const deckH = box ? s.hei : floorY;
  return {
    mass: (box ? 210 + s.len * s.wid * s.hei * 14 : 190 + s.len * s.wid * 24), floorY, wheelbase: 0,
    wheels, front: [0, 0.46, hl + 1.05], rear: [0, 0.46, -hl - 0.16],
    door: box ? { side: 'droite', at: -hl + 0.75, w: 0.72, h: 1.8 } : { side: 'arriere', at: 0, w: s.wid - 0.3, h: 2 },
    inside: { x0: -hw + WALL, x1: hw - WALL, z0: -hl + WALL, z1: hl - WALL - (box ? 0.12 : 0) },
    seats: [],
    hull: [{ c: [0, 0.3 + (deckH - 0.3) / 2, 0], h: [hw, (deckH - 0.3) / 2, hl] },
      // flèche en A : large contre la caisse, effilée vers la boule ; rien ne se glisse entre ses branches
      { c: [0, 0.46, hl + 0.2], h: [0.27, 0.07, 0.2] }, { c: [0, 0.46, hl + 0.5], h: [0.09, 0.07, 0.45] }],
  };
}

export interface ModuleState {
  door: boolean; curtain: boolean; deployed: boolean; lamp: boolean; parked: boolean;
  /** Vitres des portières avant, baissées ; absent : fermées. */ vitreG?: boolean; vitreD?: boolean; /** boîte à gants et coffre, voir casiers.ts ; absent : fermés */ gants?: boolean; coffre?: boolean; /** conducteur coupé en roulant : feux de détresse */ detresse?: true;
}
/** Marque laissée par un choc solo : zone, position le long du flanc, gravité 0..1. */
export interface Mark { id: number; side: 'avant' | 'arriere' | 'gauche' | 'droite'; at: number; y: number; force: number; keep: boolean }
// ---------------------------------------------------------------- pièces et restauration
/** On commence avec un véhicule fatigué : chaque pièce a son état, sa teinte d'origine et sa provenance. */
export type Slot = 'capot' | 'aileG' | 'aileD' | 'porteG' | 'porteD' | 'pareChocs' | 'toit' | 'moteur' | 'roues' | 'siege' | 'coque' | 'porte' | 'interieur';
export interface Part { cond: number; /** Teinte propre, null = livrée du véhicule. */ color: string | null; /** teinte voulue par son propriétaire : une réparation ne l'efface pas */ peinte?: true; origin: string }
/** Panneaux qui peuvent porter une autre couleur que la caisse. */
export const PANNEAUX = ['porteG', 'porteD', 'capot', 'aileG', 'aileD'] as const satisfies readonly Slot[];
export type Parts = Partial<Record<Slot, Part>>;
export const SLOT_LABEL: Record<Slot, string> = {
  capot: 'Capot', aileG: 'Aile avant gauche', aileD: 'Aile avant droite', porteG: 'Porte gauche', porteD: 'Porte droite', pareChocs: 'Pare-chocs',
  toit: 'Toit', moteur: 'Moteur', roues: 'Roues', siege: 'Siège conducteur', coque: 'Coque', porte: 'Porte', interieur: 'Intérieur',
};
export const slotsOf = (k: ModuleKind): Slot[] => isCar(k)
  ? ['moteur', 'roues', 'capot', 'aileG', 'aileD', 'porteG', 'porteD', 'pareChocs', 'toit', 'siege']
  : isBox(k) ? ['coque', 'toit', 'porte', 'interieur', 'roues'] : ['coque', 'roues'];
export const newParts = (k: ModuleKind, cond = 0.95, origin = 'Atelier'): Parts =>
  Object.fromEntries(slotsOf(k).map((q) => [q, { cond, color: null, origin }])) as Parts;
/** Le fourgon hérité : il roule, il tousse, et une aile vient visiblement d'un autre. */
export function tiredParts(k: ModuleKind, seed: number): Parts {
  const out = newParts(k, 0.3, 'Hérité'), keys = slotsOf(k);
  keys.forEach((q, i) => { out[q]!.cond = 0.16 + ((seed * 7 + i * 13) % 10) * 0.03; });
  if (isCar(k)) {
    out.aileD = { cond: 0.42, color: ['#8c8f8c', '#b9853a', '#7fa39a'][seed % 3]!, origin: 'Une autre vie' };
    out.porteG = { cond: 0.35, color: ['#8fb8ad', '#a34a34', '#c9b48a'][seed % 3]!, origin: 'Casse inconnue' };
    out.siege = { cond: 0.1, color: '#c23b3b', origin: 'Caisse en plastique' };
  }
  return out;
}
/** Un véhicule usé roule moins fort et accroche un peu moins, sans jamais tomber en panne. */
export const powerOf = (p: Parts) => 0.68 + 0.32 * (p.moteur?.cond ?? 1);
export const gripOf = (p: Parts) => 0.88 + 0.12 * (p.roues?.cond ?? 1);
export const overall = (p: Parts) => { const v = Object.values(p); return v.length ? v.reduce((a, b) => a + b.cond, 0) / v.length : 1; };
/** Restaurer une pièce d'un cran : matériaux récupérés et un peu de crédits pour les pièces mécaniques. */
export const restoreCost = (q: Slot, p: Part) => ({ mat: 1 + Math.round(p.cond * 3), credits: q === 'moteur' || q === 'roues' ? 15 + Math.round(p.cond * 40) : 0 });
export const RESTORE_STEP = 0.2;

export type Access = 'moi' | 'amis' | 'tous';
/** Phrases toutes faites qu'on laisse sur un convoi garé. L'ordre est sauvegardé : on ajoute à la fin, on ne retire rien. */
export const MOTS = ['Beau convoi !', 'Bonne route', 'Merci pour le coup de main', 'Je repasse par ici bientôt', 'On roule ensemble la prochaine fois ?', 'Une pièce à échanger ? Appelez à la CB', 'Votre remorque fait envie', 'Attention, la route est mauvaise plus loin'] as const;
export interface Mot { de: string; nom: string; t: number; le: number }
export interface ModuleEnt {
  id: string; type: 'module'; rev: number; owner: string; name: string;
  spec: ModuleSpec; pose: Pose; tow: string | null; state: ModuleState; access: Access; /** qui peut prendre le volant ; absent : tous ceux qui peuvent monter */ conduite?: Access; marks: Mark[]; km: number; parts: Parts;
  /** Sous le capot des véhicules à moteur ; absent tant que personne n'y a touché. */ meca?: Meca;
  /** Sièges, volant, pommeau et garnitures changés ; absent, habitacle d'origine. */ habitacle?: Habitacle;
  /** Jeux de roues démontés et gardés, avec leur état. */ acquis?: JeuxRoues;
  /** Papiers peints, sols et peintures choisis pour l'intérieur ; absent, parois d'origine. */ revetements?: Revetements;
  /** Mots glissés sous l'essuie-glace par des gens de passage : `t` est un rang de `MOTS`, jamais un texte libre. */ mots?: Mot[];
  /** Matières chargées en vrac. */ vrac?: Lot;
  /** Remorque à ramener : confiée le temps d'un travail, ni vendue ni démontée. */ travail?: string;
}

// ---------------------------------------------------------------- objets
export interface ItemDef {
  label: string; size: Vec3; mass: number;
  color: string; light?: { color: string; power: number };
  /** Dimensions une fois ouvert ou déplié. */
  open?: { size: Vec3; verb: string; unverb: string };
  surface?: boolean; seat?: boolean; wall?: boolean;
  feet?: number; value: number;
}
export const ITEMS = {
  lampe: { label: 'Lampe de bivouac', size: [0.17, 0.3, 0.17], mass: 1, color: '#2f5d50', light: { color: '#ffb765', power: 1 }, value: 15 },
  banquette: { label: 'Banquette en velours', size: [1.55, 0.85, 0.75], mass: 38, color: '#c8601d', feet: 0.14, seat: true, surface: true,
    open: { size: [1.55, 0.42, 1.45], verb: 'Déplier en lit', unverb: 'Replier la banquette' }, value: 120 },
  lit: { label: 'Lit dépliant', size: [1.85, 0.45, 0.45], mass: 26, color: '#486581', surface: true, seat: true,
    open: { size: [1.85, 0.45, 1.05], verb: 'Déplier le lit', unverb: 'Relever le lit' }, value: 90 },
  placard: { label: 'Placard', size: [0.7, 1.55, 0.42], mass: 24, color: '#b98a56', surface: true,
    open: { size: [0.7, 1.55, 0.42], verb: 'Ouvrir le placard', unverb: 'Fermer le placard' }, value: 60 },
  table: { label: 'Table de bistrot', size: [0.75, 0.72, 0.6], mass: 11, color: '#a5764a', surface: true, value: 40 },
  tablette: { label: 'Tablette murale', size: [0.8, 0.05, 0.26], mass: 3, color: '#c79a63', surface: true, wall: true, value: 15 },
  chaise: { label: 'Chaise de cinéma', size: [0.45, 0.86, 0.48], mass: 6, color: '#8f2d2d', seat: true, value: 35 },
  tasse: { label: 'Tasse émaillée', size: [0.09, 0.09, 0.09], mass: 0.3, color: '#e9eef0', value: 5 },
  plante: { label: 'Pilea en pot', size: [0.22, 0.34, 0.22], mass: 2, color: '#4d8a4b', value: 12 },
  coussin: { label: 'Coussin', size: [0.42, 0.16, 0.42], mass: 0.6, color: '#d8a13a', value: 8 },
  radio: { label: 'Radio à lampes', size: [0.34, 0.22, 0.16], mass: 3, color: '#7a4a2b', value: 45 },
  carte: { label: 'Carte postale', size: [0.15, 0.1, 0.01], mass: 0.01, color: '#efe4c8', wall: true, value: 3 },
  demibatterie: { label: 'Demi-module de batterie', size: [0.5, 0.34, 0.34], mass: 34, color: '#d2b62c', value: 0 },
  pneuneige: { label: 'Pneu neige', size: [0.58, 0.2, 0.58], mass: 9, color: '#20242a', value: 40 },
  phare: { label: 'Phare de recherche', size: [0.24, 0.28, 0.24], mass: 3, color: '#b9c0c4', light: { color: '#fff3d6', power: 1.6 }, value: 55 },
  piece: { label: 'Pièce de carrosserie', size: [0.9, 0.5, 0.2], mass: 9, color: '#8fb8ad', value: 45 },
  canard: { label: 'Canard aviateur', size: [0.12, 0.15, 0.12], mass: 0.2, color: '#f2c21a', value: 20 },
  sherlock: { label: 'Sherlock', size: [0.16, 0.2, 0.15], mass: 0.3, color: '#1f6592', value: 0 },
  bouilloire: { label: 'Bouilloire émaillée', size: [0.22, 0.2, 0.18], mass: 1, color: '#efe6cf', value: 15 },
  plaid: { label: 'Plaid tricoté', size: [0.6, 0.06, 0.5], mass: 1, color: '#e6d9c0', value: 18 },
  affiche: { label: 'Affiche du col', size: [0.45, 0.62, 0.015], mass: 0.1, color: '#efe4c8', wall: true, value: 14 },
  antenne: { label: 'Antenne de CB', size: [0.12, 1.15, 0.12], mass: 1.2, color: '#1c1d20', value: 60 },
  quille: { label: 'Quille géante en mousse', size: [0.34, 1.1, 0.34], mass: 2, color: '#f1efe9', value: 10 },
  // mécanique : ce qui se démonte sous le capot, puis les moteurs, posés sur leur berceau de bois
  mec_batterie: { label: 'Batterie', size: [0.2, 0.18, 0.24], mass: 14, color: '#1d1f22', value: 45 },
  mec_courroie: { label: 'Courroie', size: [0.26, 0.03, 0.34], mass: 0.3, color: '#17181a', value: 8 },
  mec_alternateur: { label: 'Alternateur', size: [0.16, 0.15, 0.16], mass: 6, color: '#a9adb0', value: 60 },
  mec_bougies: { label: 'Jeu de bougies', size: [0.2, 0.06, 0.16], mass: 0.6, color: '#e9eef0', value: 14 },
  mec_radiateur_petit: { label: 'Petit radiateur', size: [0.48, 0.36, 0.12], mass: 6, color: '#2a2c2e', value: 30 },
  mec_radiateur_moyen: { label: 'Radiateur double rang', size: [0.58, 0.46, 0.14], mass: 10, color: '#2a2c2e', value: 60 },
  mec_radiateur_grand: { label: 'Grand radiateur et ventilateurs', size: [0.72, 0.56, 0.2], mass: 19, color: '#2a2c2e', value: 110 },
  mec_boite_quatre: { label: 'Boîte 4 légère', size: [0.36, 0.36, 0.6], mass: 28, color: '#a9adb0', value: 90 },
  mec_boite_cinq: { label: 'Boîte 5', size: [0.4, 0.39, 0.7], mass: 38, color: '#a9adb0', value: 140 },
  mec_boite_cinqCourte: { label: 'Boîte 5 courte de montagne', size: [0.42, 0.41, 0.76], mass: 46, color: '#8d9094', value: 210 },
  mec_boite_six: { label: 'Boîte 6 renforcée', size: [0.44, 0.43, 0.84], mass: 58, color: '#8d9094', value: 320 },
  mec_boite_huitCamion: { label: 'Boîte 8 de camion', size: [0.56, 0.55, 1.1], mass: 165, color: '#5b524b', value: 460 },
  mec_boite_reducteur: { label: 'Réducteur électrique', size: [0.34, 0.34, 0.4], mass: 24, color: '#b9bdbf', value: 190 },
  moteur_bicylindre: { label: 'Bicylindre 0,6 L', size: [0.66, 0.66, 0.42], mass: 62, color: '#8d9094', value: 150 },
  moteur_quatre11: { label: 'Quatre-cylindres 1,1 L', size: [0.5, 0.72, 0.6], mass: 98, color: '#2f5d86', value: 240 },
  moteur_quatre16: { label: 'Quatre-cylindres 1,6 L', size: [0.58, 0.84, 0.64], mass: 125, color: '#777b7d', value: 360 },
  moteur_diesel21: { label: 'Diesel 2,1 L', size: [0.64, 0.92, 0.66], mass: 172, color: '#6b6f70', value: 420 },
  moteur_turbo25: { label: 'Turbo diesel 2,5 L', size: [0.64, 0.8, 0.68], mass: 215, color: '#6b6f70', value: 600 },
  moteur_six30: { label: 'Six-cylindres 3,0 L', size: [0.62, 0.74, 0.9], mass: 205, color: '#777b7d', value: 750 },
  moteur_camion60: { label: 'Diesel de camion 6,0 L', size: [0.76, 1.2, 1.08], mass: 480, color: '#3f6b4c', value: 900 },
  moteur_electro60: { label: 'Moteur électrique 60 kW', size: [0.54, 0.56, 0.56], mass: 70, color: '#a9adb0', value: 660 },
} satisfies Record<string, ItemDef>;
/** Tous les objets du jeu : ceux d'origine et le catalogue. */
export type ItemKey = keyof typeof ITEMS | CatalogueKey | CleDecor;
export const itemDef = (k: ItemKey): ItemDef => (k in ITEMS ? (ITEMS as Record<string, ItemDef>)[k]! : (CATALOGUE as Record<string, ItemDef>)[k] ?? (DECOR_DEFS as Record<string, ItemDef>)[k]!);
/** Ce modèle du décor peut-il devenir un objet, et lequel ? Les pièces fixes du catalogue et le bâti restent en place. */
export const prenable = (cle: string): ItemKey | null => (cle in CATALOGUE ? estFixe(cle as ItemKey) ? null : cle as ItemKey : cle in DECOR ? cle as ItemKey : null);
/** Décor scellé au sol, trop lourd pour des bras : ni porté, ni rangé, ni cédé, ni fabriqué. */
export const estFixe = (k: ItemKey): boolean => !!(itemDef(k) as Partial<CatalogueDef>).fixe;
export const TOUS_OBJETS = [...Object.keys(ITEMS), ...Object.keys(CATALOGUE).filter((k) => !(CATALOGUE as Record<string, CatalogueDef>)[k]!.decor)] as ItemKey[];
/** Ce qui s'allume ou se met en marche. Ce qui a une porte s'éclaire en l'ouvrant, sauf une flamme. */
export const sAllume = (k: ItemKey): boolean => { const d = itemDef(k) as ItemDef & Partial<CatalogueDef>; return !!d.light || k === 'radio' || !!d.flamme || !!d.anim || !!d.son && d.son !== 'pouet' || (d.mobiles ?? []).some((m) => Math.abs(m.angle ?? 0) > 6.2); };
export const eclaireEnOuvrant = (k: ItemKey): boolean => { const d = itemDef(k) as ItemDef & Partial<CatalogueDef>; return !!d.open && !!d.light && !d.flamme; };
/** Hauteur où l'on pose quelque chose dessus : le plan de travail, pas le haut du dosseret. */
export const planDe = (i: Pick<ItemEnt, 'def' | 'state'>): number => { const d = (CATALOGUE as Record<string, CatalogueDef>)[i.def]; return d?.plan !== undefined && (!d.deplie || i.state.open) ? d.plan : itemSize(i)[1]; };

export type ItemLoc =
  | { at: 'monde'; p: Vec3; yaw: number }
  | { at: 'main'; player: string }
  | { at: 'module'; module: string; p: Vec3; yaw: number; on: string | null }
  | { at: 'consigne'; player: string }
  | { at: 'installe'; site: string }
  | { at: 'poche'; player: string; rang: number }
  | { at: 'dos'; /** sac porté par ce joueur, voir sac.ts */ player: string }
  | { at: 'casier'; /** véhicule dont c'est la boîte à gants ou le coffre, voir casiers.ts */ module: string; casier: 'gants' | 'coffre'; rang: number }
  | { at: 'meuble'; /** objet qui le contient, voir rangement.ts */ meuble: string; rang: number };
/** Qui se sert dans un meuble de rangement. Sans réglage : les amis, qui rendent ce qu'ils empruntent. `groupe` : chacun y met ses objets, qui restent à lui. */
export type AccesMeuble = 'moi' | 'amis' | 'tous';
export interface PartageMeuble { a: AccesMeuble; groupe?: true; /** derniers passages : joueur, objet, pris (-1) ou mis (1), quand */ vus?: { q: string; o: string; s: 1 | -1; t: number }[] }
export const PASSAGES_MAX = 20;
export interface ItemEnt {
  id: string; type: 'item'; rev: number; def: ItemKey; owner: string | null; loc: ItemLoc;
  state: { on: boolean; open: boolean; feet: boolean }; color: string;
  /** Étiquette : région d'origine, distance réellement transportée, restaurations. Aucune donnée privée. */
  tag: { origin: string; km: number; restored: number; signed: string[]; /** qui a signé, au même rang ; vide : signature d'avant, auteur inconnu */ signataires?: string[] };
  /** Pièce de carrosserie récupérée. */
  part?: { slot: Slot; cond: number; color: string };
  /** Pièce mécanique : état, charge, organes restés sur le moteur. */ meca?: EtatPiece;
  /** Ce que cet objet fait acquérir, `famille:clé` (acquis.ts) : habit plié, pot, planche, rouleau. */ acquis?: string;
  /** Sherlock : tenue de cet exemplaire. */ tenue?: Tenue; /** pièce unique */ nom?: string;
  /** Trouvaille encore à sa place : `s` la place, `boite` le contenant, `pour` à qui ce contenu se montre. Disparaît dès la prise. */ butin?: { s: string; boite?: true; pour?: string; serrure?: 'outil' | 'deux' | 'cle' };
  /** Meuble de rangement partagé. */ partage?: PartageMeuble;
  /** Prêté : à qui, quand ; `m` le meuble partagé où il se rend, sinon `de` la place d'où il vient. */ emprunt?: { q: string; t: number; m?: string; de?: ItemLoc }; /** objet rare que son propriétaire a ouvert au groupe */ prete?: true;
  /** Pris dans le décor : la place qu'il occupait. Sans valeur, hors des styles et des primes. */ ramasse?: string;
  /** Charge confiée pour un travail : elle n'est à personne, son poids est celui de ce qu'elle contient. */ fret?: { travail: string; kg: number; nom: string; /** feuille de croquis d'une route effacée */ feuille?: Feuille };
}
/** Poids réel d'un objet, contenu confié compris. */
export const masseDe = (i: Pick<ItemEnt, 'def' | 'fret'>) => i.fret?.kg ?? itemDef(i.def).mass;
export function itemSize(i: Pick<ItemEnt, 'def' | 'state'>): Vec3 {
  const d = itemDef(i.def);
  const s = i.state.open && d.open ? d.open.size : d.size;
  return !i.state.feet && d.feet && !i.state.open ? [s[0], s[1] - d.feet, s[2]] : s;
}
/** Un meuble passe si ses deux plus petites dimensions entrent dans l'ouverture (on le bascule). */
export function fitsThrough(size: Vec3, w: number, h: number): boolean {
  const [a, b] = [...size].sort((x, y) => x - y) as Vec3;
  return a <= w - 0.01 && b <= h - 0.01;
}
/** Emprise au sol d'un objet tourné, dans le repère de son support. */
export function footprint(size: Vec3, yaw: number): [number, number] {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return [(size[0] * c + size[2] * s) / 2, (size[0] * s + size[2] * c) / 2];
}

/** Baie contre mobilier : renvoie le premier meuble haut qui masque l'ouverture. */
export function openingConflict(spec: ModuleSpec, o: Opening, items: ItemEnt[], moduleId: string): ItemEnt | null {
  const hw = spec.wid / 2 - WALL, side = o.side === 'gauche' ? -1 : 1;
  for (const it of items) {
    if (it.loc.at !== 'module' || it.loc.module !== moduleId) continue;
    const s = itemSize(it), [fx, fz] = footprint(s, it.loc.yaw), [x, y, z] = it.loc.p;
    if (hw - (x * side + fx) > 0.18) continue;
    if (y + s[1] <= o.y - o.h / 2 + 0.02 || y >= o.y + o.h / 2) continue;
    if (Math.abs(z - o.z) < fz + o.w / 2 - 0.02) return it;
  }
  return null;
}
export function validateSpec(s: ModuleSpec): string | null {
  const M = s.modele ? (Object.hasOwn(MODELES, s.modele) ? modeleDe(s.modele) : null) : undefined; if (M === null) return 'Modèle inconnu';
  if (M) { const q = specModele(s.modele!); if (s.kind !== q.kind || s.len !== q.len || s.wid !== q.wid || s.hei !== q.hei || s.openings.length) return 'Ce modèle garde ses cotes d’origine'; if (!(s.wheelR >= M.rayon * 0.8 && s.wheelR <= M.rayonMax + 1e-6)) return 'Ces roues ne tiennent pas dans les ailes'; }
  const L = isCar(s.kind) ? SPEC_LIMITS.utilitaire : SPEC_LIMITS.remorque;
  const ok = (v: unknown, [a, b]: readonly [number, number]) => typeof v === 'number' && v >= a - 1e-6 && v <= b + 1e-6;
  if (!(s.kind in KIND_LABEL)) return 'Modèle inconnu';
  if (!M && (!ok(s.len, L.len) || !ok(s.wid, L.wid) || !ok(s.hei, L.hei))) return 'Dimensions hors gabarit';
  if (!ok(s.roof, [0, 1]) || !ok(s.nose, [0, 1]) || !ok(s.fender, [0, 0.28]) || !ok(s.wheelR, M ? [0.2, 0.6] : [0.24, 0.42])) return 'Réglage hors limites';
  if (!Array.isArray(s.openings) || s.openings.length > 8) return 'Huit ouvertures au maximum';
  const l = layoutOf(s);
  for (const o of s.openings) {
    if (![o.z, o.y, o.w, o.h].every(Number.isFinite) || o.w < 0.2 || o.h < 0.2) return 'Ouverture invalide';
    if (Math.abs(o.z) + o.w / 2 > s.len / 2 - 0.2) return 'La baie dépasse du flanc';
    if (o.y - o.h / 2 < l.floorY + 0.15 || o.y + o.h / 2 > s.hei - 0.15) return 'La baie touche le plancher ou le toit';
    if (o.side === 'droite' && l.door?.side === 'droite' && Math.abs(o.z - l.door.at) < (o.w + l.door.w) / 2 + 0.04) return 'La baie traverse la porte';
    for (const q of s.openings) if (q !== o && q.side === o.side && Math.abs(q.z - o.z) < (q.w + o.w) / 2 + 0.04 && Math.abs(q.y - o.y) < (q.h + o.h) / 2 + 0.04) return 'Deux baies se chevauchent';
  }
  const roue = verifierRoues(s.roues) ?? verifierCarrosserie(s.carrosserie, s); if (roue) return roue;
  const hex = /^#[0-9a-f]{6}$/i, p = s.paint;
  if (!hex.test(p.base) || !hex.test(p.roof) || p.stripes.length > 6 || p.stripes.some((q) => !hex.test(q.color) || (q.color2 !== undefined && !hex.test(q.color2)) || (q.motif !== undefined && !Object.hasOwn(MOTIFS_BANDE, q.motif)) || !Number.isFinite(q.y) || !Number.isFinite(q.h))) return 'Peinture invalide';
  if (p.mural && (!p.mural.colors.every((c) => hex.test(c)) || !Number.isFinite(p.mural.phase) || !Number.isFinite(p.mural.total))) return 'Fresque invalide';
  const colle = verifierAutocollants(p.autocollants); if (colle) return colle;
  if (typeof p.text !== 'string' || p.text.length > 24) return 'Texte trop long';
  return null;
}

// ---------------------------------------------------------------- personnages
export * from './humain.ts';
export * from './visages.ts';
/** Ancienne description, gardée pour convertir les comptes d’avant les humains réalistes. */
export interface Avatar {
  height: number; belly: number; skin: string; top: string; bottom: string; shoeL: string; shoeR: string;
  hat: 'aucun' | 'bonnet' | 'aquarium' | 'cone' | 'melon' | 'yeux'; hatColor: string;
  beard: 'aucune' | 'moustache' | 'barbe'; brow: number; hair: string; tie: boolean;
}
export const HATS: Avatar['hat'][] = ['aucun', 'bonnet', 'aquarium', 'cone', 'melon', 'yeux'];
export const BEARDS: Avatar['beard'][] = ['aucune', 'moustache', 'barbe'];
export const defaultAvatar = (n = 0): Avatar => ({
  height: [1, 0.9, 1.1, 0.96][n % 4]!, belly: [0.3, 0.8, 0.1, 0.5][n % 4]!, skin: ['#d9a07a', '#8a5a3c', '#f0c8a8', '#b57a52'][n % 4]!,
  top: ['#c4562f', '#2f6f73', '#d9a441', '#6b4c7a'][n % 4]!, bottom: ['#33415c', '#4a3b2f', '#3d5a45', '#22252b'][n % 4]!,
  shoeL: ['#f2f2ee', '#c23b3b', '#2a2a2a', '#e0b23c'][n % 4]!, shoeR: ['#f2f2ee', '#3b6fc2', '#2a2a2a', '#4aa564'][n % 4]!,
  hat: HATS[1 + (n % 5)]!, hatColor: ['#1f4e5f', '#cfe8ee', '#e2711d', '#1d1d20'][n % 4]!, beard: BEARDS[n % 3]!, brow: 0.5, hair: '#3a2a1e', tie: n % 2 === 1,
});

// ---------------------------------------------------------------- pièces de l'atelier : prix de fabrication
export const TRAILER_PRICE: Record<ModuleKind, number> = { utilitaire: 200, caravane: 120, plateau: 40, cuisine: 110, atelier: 110, terrasse: 70 };
/** Fabriquer un objet à l'établi. Même règle que `coutFabrication` côté serveur. */
export const craftCost = (k: ItemKey) => { const v = itemDef(k).value; return { credits: Math.ceil(v / 3), mat: 1 + Math.floor(v / 30) }; };
export * from './roues.ts';
export * from './capot.ts';
export * from './butin.ts';
export * from './decor.ts';
export * from './retours.ts';
export * from './rangement.ts';
export * from './couchages.ts';
export * from './travaux.ts';
export * from './quetes.ts';
export * from './route.ts';
export * from './sherlock.ts';
export * from './recolte.ts';
export * from './lumieres.ts';
export * from './garnitures.ts';
export * from './habitacle.ts';
export * from './revetements.ts';
export * from './pseudo.ts';
export { BOITES, chauffer, MOTEURS, RADIATEURS, T_CHAUD, T_PANNE, verserEau } from './mecanique.ts';
export const START_CREDITS = 150;
export const MAX_TRAILERS = 8;
export * from './sac.ts';
export * from './casiers.ts';
export { precieux } from './raretes.ts';
