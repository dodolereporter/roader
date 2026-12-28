/**
 * Sous le capot : le moteur et ses organes, démontés et remontés à la main. Les chiffres viennent de mecanique.ts ; ici, ce qui est monté,
 * ce qui manque, et ce que cela change pour la conduite. Aucun montage n'est refusé : il se paie en poids, en place, en chaleur ou en boîte usée.
 */
import { adaptations, BOITES, MONTAGE_DEPART, MOTEURS, PNEUS, RADIATEURS, T_CHAUD, forceAChaud, type Adaptations, type Energie, type Boite, type Montage } from './mecanique.ts';
import type { CleModele } from './modeles.ts';
import { itemDef, overall, powerOf, type ItemEnt, type ItemKey, type ModuleEnt, type Parts } from './index.ts';

export type CleMoteur = keyof typeof MOTEURS; export type CleRadiateur = keyof typeof RADIATEURS; export type CleBoite = keyof typeof BOITES;
export type Organe = 'batterie' | 'radiateur' | 'courroie' | 'alternateur' | 'bougies';
export const ORGANES: Organe[] = ['batterie', 'radiateur', 'courroie', 'alternateur', 'bougies'];
export const ORGANE_LABEL: Record<Organe, string> = { batterie: 'la batterie', radiateur: 'le radiateur', courroie: 'la courroie', alternateur: 'l’alternateur', bougies: 'les bougies' };
/** Pièce en place. `id` : l'objet du monde qu'elle est, s'il existe déjà ; la même pièce ressort telle qu'elle est entrée. */
export interface Montee { id: string | null; cond: number }
export interface Meca {
  capot: boolean; moteur: (Montee & { cle: CleMoteur }) | null; radiateur: (Montee & { cle: CleRadiateur }) | null; /** charge, 0 à 1 */ batterie: (Montee & { charge: number }) | null;
  courroie: Montee | null; alternateur: Montee | null; bougies: Montee | null; /** `null` : déposée. Pas d'`id` sur les fiches d'avant qu'elle se démonte. */ boite: { id?: string | null; cle: CleBoite; cond: number } | null;
  /** température du moteur, arrondie : serveur et prédiction en tirent la même force */ t: number; panne: boolean; pannes: number;
  /** Ligne d'échappement, sous la caisse : `null` démontée, absent sur les véhicules d'avant qu'elle existe. */ echappement?: Montee | null;
}
/** Organes que ce moteur porte sur lui : ils partent et reviennent avec lui. */
export const PORTES: Record<CleMoteur, Organe[]> = {
  bicylindre: ['bougies'], quatre11: ['courroie', 'alternateur', 'bougies'], quatre16: ['courroie', 'alternateur', 'bougies'], six30: ['courroie', 'alternateur', 'bougies'],
  diesel21: ['courroie', 'alternateur'], turbo25: ['courroie', 'alternateur'], camion60: ['courroie', 'alternateur'], electro60: [],
};
/** Mécanique d'un véhicule qui n'a encore jamais été ouvert. */
export function mecaNeuve(p: Parts): Meca {
  const k = overall(p) < 0.6 ? 0.45 : 0.95, m = (c = k): Montee => ({ id: null, cond: c });
  return { capot: false, moteur: { ...m(p.moteur?.cond ?? k), cle: MONTAGE_DEPART.moteur }, radiateur: { ...m(Math.max(k, 0.7)), cle: MONTAGE_DEPART.radiateur }, batterie: { ...m(), charge: 1 }, courroie: m(), alternateur: m(), bougies: m(), boite: { cle: MONTAGE_DEPART.boite, cond: 1 }, t: 20, panne: false, pannes: 0, echappement: m() };
}
/** Montage sorti d'usine de chaque véhicule du garage : c'est à lui que tout le reste se compare. */
export const ORIGINE: Partial<Record<CleModele, Montage>> = {
  mini: { chassis: 'mini', moteur: 'quatre11', boite: 'quatre', pneus: 'mini', freins: 'tambours', attelage: 'boule', radiateur: 'petit', quatreRoues: false },
  pickup: { chassis: 'utilitaire', moteur: 'diesel21', boite: 'cinq', pneus: 'crampons', freins: 'tambours', attelage: 'crochet', radiateur: 'moyen', quatreRoues: true },
  camion: { chassis: 'camion', moteur: 'camion60', boite: 'huitCamion', pneus: 'camion', freins: 'air', attelage: 'sellette', radiateur: 'grand', quatreRoues: false },
  sport: { chassis: 'sport', moteur: 'six30', boite: 'six', pneus: 'sport', freins: 'renforces', attelage: 'boule', radiateur: 'grand', quatreRoues: false },
  bus: { chassis: 'utilitaire', moteur: 'quatre16', boite: 'cinq', pneus: 'route', freins: 'disques', attelage: 'bouleRenforcee', radiateur: 'moyen', quatreRoues: false },
};
const origineDe = (modele?: CleModele | null): Montage => (modele && ORIGINE[modele]) || MONTAGE_DEPART;
/** Conduite propre à chaque caisse : vitesse de pointe (m/s), angle de braquage (rad), vivacité de la direction (rad par pas), prise au vent et force de freinage face au fourgon. */
const CONDUITE: Partial<Record<CleModele, { vmax: number; braquage: number; direction: number; air: number; frein: number }>> = {
  mini: { vmax: 36, braquage: 0.64, direction: 0.055, air: 0.8, frein: 1 }, pickup: { vmax: 36, braquage: 0.58, direction: 0.042, air: 0.72, frein: 1 }, camion: { vmax: 25, braquage: 0.66, direction: 0.026, air: 1, frein: 0.86 },
  sport: { vmax: 56, braquage: 0.54, direction: 0.07, air: 0.52, frein: 1.25 }, bus: { vmax: 33, braquage: 0.6, direction: 0.04, air: 0.9, frein: 1 },
};
/** Mécanique neuve d'un modèle du garage. */
export function mecaOrigine(p: Parts, modele: CleModele): Meca { const m = mecaNeuve(p), o = origineDe(modele); m.moteur!.cle = o.moteur; m.boite!.cle = o.boite; m.radiateur!.cle = o.radiateur; return m; }
/** Les premiers véhicules du garage ont reçu la boîte et le radiateur du fourgon : on les accorde s'ils ont gardé leur moteur d'origine. Vrai si quelque chose a changé. */
export function accorder(m: Meca, modele: CleModele): boolean {
  const o = origineDe(modele); if (m.moteur?.cle !== o.moteur || !m.boite || m.boite.id || m.boite.cle === o.boite || m.boite.cle !== MONTAGE_DEPART.boite) return false;
  m.boite = { cle: o.boite, cond: 1 }; const r = m.radiateur; if (r && !r.id && r.cle === MONTAGE_DEPART.radiateur) r.cle = o.radiateur; return true;
}
export const mecaDe = (e: Pick<ModuleEnt, 'meca' | 'parts'>): Meca => e.meca ?? mecaNeuve(e.parts);
export const montageDe = (m: Meca, modele?: CleModele | null): Montage | null => m.moteur ? { ...origineDe(modele), moteur: m.moteur.cle, boite: m.boite?.cle ?? origineDe(modele).boite, radiateur: m.radiateur?.cle ?? 'petit' } : null;
export const adaptationsDe = (m: Meca, modele?: CleModele | null): Adaptations | null => { const q = montageDe(m, modele); return q && adaptations(q); };

/** L'objet qui se monte et se démonte à l'arrière. Percée, la ligne reste en place : elle s'entend et elle fume. */
export const LIGNE_ECHAPPEMENT = 'silencieux' as ItemKey;
export const echappementDe = (m: Meca): Montee | null => m.echappement === undefined ? { id: null, cond: m.moteur?.cond ?? 0.7 } : m.echappement;
/** 0 : silencieux d'origine ; 1 : échappement libre. Un moteur électrique n'a rien à taire. */
export const bruitEchappement = (m: Meca): number => { if (!m.moteur || MOTEURS[m.moteur.cle].energie === 'electrique') return 0; const e = echappementDe(m); return e ? Math.max(0, Math.min(0.75, (0.6 - e.cond) * 1.35)) : 1; };
/** Ce qui sort du pot, de 0 à 1. `noire` : gazole en charge ; `bleue` : huile brûlée par un moteur usé ; `blanche` : vapeur d'un moteur froid ou d'air froid. */
export function fumeeDe(m: Meca, etatMoteur: number, charge: number, dehors: number): { noire: number; bleue: number; blanche: number } {
  if (muet(m) || !m.moteur || MOTEURS[m.moteur.cle].energie === 'electrique') return { noire: 0, bleue: 0, blanche: 0 }; const c = Math.max(0, Math.min(1, charge)), use = Math.max(0, 0.75 - etatMoteur) / 0.75;
  return { noire: MOTEURS[m.moteur.cle].energie === 'diesel' ? Math.min(1, (0.1 + 0.75 * c * c) * (0.45 + 0.9 * use)) : 0, bleue: Math.min(1, use * use * (0.25 + 0.9 * c)), blanche: Math.max(0, Math.min(1, (60 - m.t) / 60)) * Math.max(0.15, Math.min(1, (14 - dehors) / 18)) };
}

/** Pourquoi le moteur ne tourne pas, en clair ; `null` s'il tourne. */
export function muet(m: Meca): string | null {
  if (!m.moteur) return 'Il n’y a pas de moteur sous le capot'; if (!m.batterie) return 'Pas de batterie : rien ne se passe'; if (m.batterie.charge <= 0.02) return 'Batterie à plat : remontez alternateur et courroie, ou posez une batterie chargée';
  if (PORTES[m.moteur.cle].includes('bougies') && !m.bougies) return 'Sans bougies, le moteur tourne dans le vide'; if (!m.boite) return 'Sans boîte de vitesses, rien ne passe aux roues'; if (m.panne) return 'Moteur en surchauffe : laissez-le refroidir, ou versez de l’eau sous le capot'; return null;
}
/** Part de refroidissement restante : sans radiateur, ou pompe à eau arrêtée faute de courroie, il n'en reste presque rien. */
export const froidDe = (m: Meca) => !m.radiateur || !m.moteur ? 0.05 : (0.7 + 0.3 * m.radiateur.cond) * (PORTES[m.moteur.cle].includes('courroie') && !m.courroie ? 0.18 : 1);
/** L'alternateur recharge s'il est entraîné ; un moteur électrique tire sur son propre pack et ne vide pas la batterie de bord. */
export const recharge = (m: Meca) => !m.moteur ? 0 : !PORTES[m.moteur.cle].includes('alternateur') ? 1 : m.alternateur && m.courroie ? 1 : -1;

/** Ce que la mécanique donne à la physique : facteurs de puissance et de poussée (1 : fourgon d'origine en bon état) et kilos en plus à l'avant. */
export interface Elan { puissance: number; force: number; kg: number; /** adhérence des pneus face à ceux du fourgon, sur route et ailleurs */ route: number; terre: number; vmax: number; braquage: number; direction: number; air: number; frein: number; /** boîte : vitesse atteinte en bout de chaque rapport, m/s ; caractère du moteur ; retenue pied levé en première, N */ etages: readonly number[]; energie: Energie; retenue: number }
const NOMBRE: Record<CleBoite, number> = { quatre: 4, cinq: 5, cinqCourte: 5, six: 6, huitCamion: 8, reducteur: 1 };
/** Rapport engagé, sans mémoire : client et serveur trouvent toujours le même. Pied au plancher on tire les rapports, pied levé la boîte retient. */
export const rapportDe = (e: Pick<Elan, 'etages'>, v: number, gaz: number) => { const a = Math.abs(v), k = 0.75 + 0.21 * Math.min(1, Math.abs(gaz)), n = e.etages.length; let i = 0; while (i < n - 1 && a > e.etages[i]! * k) i++; return i; };
/** Régime de 0 à 1 dans le rapport engagé. */
export const regimeDe = (e: Pick<Elan, 'etages'>, v: number, gaz: number) => Math.min(1.05, Math.abs(v) / e.etages[rapportDe(e, v, gaz)]!);
/** Couple disponible selon le régime, autour de 1 : l'essence veut des tours, le diesel pousse tôt puis s'essouffle, l'électrique est constant. */
export const coupleDe = (e: Pick<Elan, 'etages' | 'energie'>, v: number, gaz: number) => { if (e.energie === 'electrique') return 1; const i = rapportDe(e, v, gaz), x = Math.max(i ? 0.2 : 0.5 /* l'embrayage patine au départ */, regimeDe(e, v, gaz)); return e.energie === 'diesel' ? 0.8 + 1.05 * x - 0.95 * x * x : 0.74 + 0.72 * x - 0.42 * x * x; };
/** Frein moteur, en newtons : fort dans les petits rapports et à haut régime, nul moteur absent ou muet. */
export const retenueDe = (e: Elan, v: number) => { const a = Math.abs(v); if (e.force <= 0 || a < 0.8) return 0; if (e.energie === 'electrique') return e.retenue * Math.min(1, a / 4); const i = rapportDe(e, v, 0); return e.retenue * e.etages[0]! / e.etages[i]! * (0.1 + 0.9 * regimeDe(e, v, 0)) * Math.min(1, a / 5); };
/** Poids du chargement et son centre, dans le repère du véhicule. Un meuble compte avec ce qu'il contient, à sa place. */
export function chargement(l: Iterable<{ kg: number; p: ArrayLike<number> | null }>): { kg: number; c: [number, number, number] } { let kg = 0, x = 0, y = 0, z = 0; for (const o of l) { kg += o.kg; if (o.p) { x += o.p[0]! * o.kg; y += o.p[1]! * o.kg; z += o.p[2]! * o.kg; } } return { kg, c: kg ? [x / kg, y / kg, z / kg] : [0, 0, 0] }; }
export function elanDe(parts: Parts, m?: Meca, modele?: CleModele | null): Elan {
  const o = origineDe(modele), pn = PNEUS[o.pneus], p0 = PNEUS[MONTAGE_DEPART.pneus], caisse = { route: pn.sec / p0.sec, terre: pn.terre / p0.terre, ...((modele && CONDUITE[modele]) || { vmax: 34, braquage: 0.6, direction: 0.045, air: 1, frein: 1 }) };
  const boite = (cle: CleBoite, mot: CleMoteur, vmax: number) => { const b: Boite = BOITES[cle], n = NOMBRE[cle], v1 = vmax * b.longue / b.courte, el = MOTEURS[mot].energie === 'electrique'; return { etages: Array.from({ length: n }, (_, i) => n > 1 ? v1 * Math.pow(vmax / v1, i / (n - 1)) : vmax), energie: MOTEURS[mot].energie as Energie, retenue: (el ? 0.22 : 0.36) * MOTEURS[mot].nm * b.courte / 0.33 }; };
  const dOrigine = boite(o.boite, o.moteur, caisse.vmax);
  const etat = powerOf(parts); if (!m) return { puissance: etat, force: etat, kg: 0, ...caisse, ...dOrigine };
  const e = m.moteur ? MOTEURS[m.moteur.cle] : null, base = MOTEURS[MONTAGE_DEPART.moteur], a = adaptationsDe(m, modele);
  const kg = (e?.kg ?? 0) + (a?.kg ?? 0) - MOTEURS[o.moteur].kg + (m.radiateur ? RADIATEURS[m.radiateur.cle].kg : 0) - RADIATEURS[o.radiateur].kg + (m.batterie ? 0 : -14) + (m.boite ? BOITES[m.boite.cle].kg : 0) - BOITES[o.boite].kg; if (!e || !a || muet(m)) return { puissance: 0, force: 0, kg, ...caisse, ...dOrigine };
  // des bougies à bout de souffle et une boîte qui craque coûtent un peu ; un moteur trop chaud prévient avant de caler
  const k = etat * (m.bougies ? Math.min(1, 0.8 + m.bougies.cond * 0.67) : 1) * (0.75 + 0.25 * m.boite!.cond) * forceAChaud({ t: m.t, panne: false, pannes: 0 });
  const r = rapports(m, modele); return { puissance: k * a.rendement * e.kw * (0.35 + 0.65 * a.nm / e.nm) / base.kw, force: k * Math.max(0.72, a.rendement * a.nm / base.nm) * r.force, kg, ...caisse, vmax: caisse.vmax * r.vmax, ...boite(m.boite!.cle, m.moteur!.cle, caisse.vmax * r.vmax) };
}
/** Ce que l'étagement change face à la boîte d'origine : une première courte tire, une dernière longue file. */
export const rapports = (m: Meca, modele?: CleModele | null) => { const b: Boite | null = m.boite && BOITES[m.boite.cle], o: Boite = BOITES[origineDe(modele).boite]; return b ? { force: Math.max(0.7, Math.min(1.35, Math.sqrt(b.courte / o.courte))), vmax: Math.max(0.7, Math.min(1.12, o.longue / b.longue)) } : { force: 0, vmax: 1 }; };
/** Ce que cette boîte ferait de ce véhicule, dit avant de la poser. */
export const prevenirBoite = (m: Meca, cle: CleBoite, modele?: CleModele | null): string => { const r = rapports({ ...m, boite: { cle, cond: 1 } }, modele), l: string[] = []; if (m.moteur && MOTEURS[m.moteur.cle].nm > BOITES[cle].nmMax) l.push('trop faible pour ce moteur, elle s’usera'); if (r.force > 1.05) l.push('tirera mieux en côte'); else if (r.force < 0.95) l.push('peinera en côte'); if (r.vmax > 1.04) l.push('ira plus vite'); else if (r.vmax < 0.96) l.push('ira moins vite'); return l.join(', '); };
/** Le couple dépasse ce que la boîte admet : part en trop, 0 si elle tient. */
export const boiteForcee = (m: Meca) => m.moteur && m.boite ? Math.max(0, MOTEURS[m.moteur.cle].nm / BOITES[m.boite.cle].nmMax - 1) : 0;
/** Le moteur dépasse la ligne du capot : il reste entrouvert, sanglé. Hauteurs au-dessus du vilebrequin, d'après les modèles. */
export const HAUT_MOTEUR: Record<CleMoteur, number> = { bicylindre: 0.33, quatre11: 0.44, quatre16: 0.56, diesel21: 0.62, turbo25: 0.49, six30: 0.44, camion60: 0.84, electro60: 0.26 };
export const capotForce = (m: Meca, modele?: CleModele | null) => !!m.moteur && !(modele && m.moteur.cle === origineDe(modele).moteur) && HAUT_MOTEUR[m.moteur.cle] > 0.7;
export const chaud = (m: Meca) => m.t > T_CHAUD || m.panne;

// ---------------------------------------------------------------- pièces en objets
export type GenrePiece = Organe | 'moteur' | 'boite';
export const pieceMeca = (k: ItemKey): { genre: GenrePiece; cle: string } | null => { const r = /^mec_(batterie|radiateur|courroie|alternateur|bougies|boite)(?:_(\w+))?$/.exec(k); if (r) return { genre: r[1] as Organe | 'boite', cle: r[2] ?? '' }; const q = /^moteur_(\w+)$/.exec(k); return q && q[1]! in MOTEURS ? { genre: 'moteur', cle: q[1]! } : null; };
export const objetDe = (m: Meca, g: GenrePiece): ItemKey => (g === 'moteur' ? `moteur_${m.moteur!.cle}` : g === 'boite' ? `mec_boite_${m.boite!.cle}` : g === 'radiateur' ? `mec_radiateur_${m.radiateur!.cle}` : `mec_${g}`) as ItemKey;
/** État d'une pièce mécanique posée quelque part ; un moteur emporte ses organes. */
export interface EtatPiece { cond: number; charge?: number; organes?: Partial<Record<Organe, Montee | null>> }
export const etatNeuf = (k: ItemKey): EtatPiece | undefined => { const q = pieceMeca(k); if (!q) return undefined; const n = 0.9; return q.genre === 'moteur' ? { cond: n, organes: Object.fromEntries(PORTES[q.cle as CleMoteur].map((o) => [o, { id: null, cond: n }])) } : { cond: n, ...(q.genre === 'batterie' ? { charge: 1 } : {}) }; };
export const nomPiece = (i: Pick<ItemEnt, 'def'>) => itemDef(i.def).label;
/** Ce que ce moteur ferait de ce véhicule, dit avant de le poser. */
export const prevenir = (m: Meca, cle: CleMoteur, modele?: CleModele | null): string => { const origine = modele ? origineDe(modele).moteur : null, a = adaptationsDe({ ...m, moteur: { id: null, cond: 1, cle } }, modele)!, l: string[] = []; if (cle !== origine && HAUT_MOTEUR[cle] > 0.7) l.push('le capot ne fermera plus'); else if (cle !== origine && a.capot) l.push('il faudra bomber le capot'); if (m.boite && MOTEURS[cle].nm > BOITES[m.boite.cle].nmMax) l.push('la boîte va souffrir'); if (m.radiateur && MOTEURS[cle].chaleur > RADIATEURS[m.radiateur.cle].kw * 0.95) l.push('radiateur trop petit'); return l.join(', '); };
/** Où se trouve chaque pièce sous le capot, dans le repère du véhicule : assez juste pour viser sans devoir la toucher au centimètre. */
export const placeOrgane = (g: GenrePiece, len: number): [number, number, number] => { const z = len / 2; return g === 'batterie' ? [0.42, 0.9, z - 0.97] : g === 'radiateur' ? [0, 0.8, z - 0.29] : g === 'moteur' ? [0, 0.86, z - 0.73] : g === 'boite' ? [0, 0.42, z - 1.5] : [0, 0.8, z - 0.5]; };
