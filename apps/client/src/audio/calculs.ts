/** Toute la partie calculable du son, sans Web Audio : c'est elle que les tests vérifient. */
import { MOTEURS, type Vec3 } from '@roader/content';
import type { SoundState } from '../game/audio.ts';
import { clamp, lerp } from '../game/sync.ts';
import type { EtatSon, TypeMoteur } from './etat.ts';
import type { PaquetId } from './paquets.ts';

/** Vitesse du son, m/s. */
export const C_SON = 343;
/** Au-delà de 25 % d'écart, une boucle de moteur change de caractère. */
export const VITESSE_MIN = 0.75, VITESSE_MAX = 1.25;

/** Plage de régime réelle de chaque moteur : le jeu compte de 760 à 5600 pour tous. `ton` décale la hauteur d'une boucle prêtée par un moteur voisin. */
export const PROFILS: Record<TypeMoteur, { paquet: PaquetId; ralenti: number; max: number; ton: number; niveau: number; turbo: boolean }> = {
  bicylindre: { paquet: 'bicylindre', ralenti: 1000, max: 5600, ton: 1, niveau: 0.8, turbo: false },
  quatre11: { paquet: 'essence', ralenti: 880, max: 6200, ton: 1.06, niveau: 0.82, turbo: false },
  quatre16: { paquet: 'essence', ralenti: 820, max: 5800, ton: 1, niveau: 0.92, turbo: false },
  diesel21: { paquet: 'diesel', ralenti: 800, max: 3950, ton: 1, niveau: 1, turbo: false },
  turbo25: { paquet: 'diesel', ralenti: 760, max: 4100, ton: 0.96, niveau: 1.08, turbo: true },
  six30: { paquet: 'six', ralenti: 740, max: 6200, ton: 1, niveau: 1, turbo: false },
  camion60: { paquet: 'camion', ralenti: 620, max: 2300, ton: 1, niveau: 1.2, turbo: true },
  electro60: { paquet: 'electrique', ralenti: 0, max: 9000, ton: 1, niveau: 0.6, turbo: false },
};
export const RPM_JEU_MIN = 760, RPM_JEU_MAX = 5600;
export const regimeReel = (type: TypeMoteur, rpmJeu: number) => { const p = PROFILS[type]; return lerp(p.ralenti, p.max, clamp((rpmJeu - RPM_JEU_MIN) / (RPM_JEU_MAX - RPM_JEU_MIN), 0, 1)); };
/** Même échelle de vitesses que le jeu. */
export const rapportEstime = (v: number) => { v = Math.abs(v); return v <= 6.5 ? 1 : v <= 13 ? 2 : v <= 21 ? 3 : 4; };
export const rpmEstime = (v: number) => { v = Math.abs(v); return clamp(v / [0, 6.8, 13.4, 21.6, 36][rapportEstime(v)]! * 3900 + 780, RPM_JEU_MIN, RPM_JEU_MAX); };

export interface Part { i: number; gain: number; vitesse: number }
/** Mélange à puissance constante des deux boucles qui encadrent un régime. `ancres` : régimes des boucles, croissants. */
export function fonduRegime(rpm: number, ancres: readonly number[]): Part[] {
  const v = (i: number) => clamp(rpm / ancres[i]!, VITESSE_MIN, VITESSE_MAX), n = ancres.length;
  if (!n) return []; if (rpm <= ancres[0]!) return [{ i: 0, gain: 1, vitesse: v(0) }]; if (rpm >= ancres[n - 1]!) return [{ i: n - 1, gain: 1, vitesse: v(n - 1) }];
  let i = 0; while (rpm >= ancres[i + 1]!) i++;
  // le relais se fait là où les deux boucles restent dans leur plage ; à défaut, vite, au milieu
  const a = ancres[i]!, b = ancres[i + 1]!; let bas = Math.max(a, b * VITESSE_MIN), haut = Math.min(b, a * VITESSE_MAX); if (bas >= haut) { const m = Math.sqrt(a * b); bas = m * 0.96; haut = m * 1.04; }
  const x = clamp((rpm - bas) / (haut - bas), 0, 1), r: Part[] = [];
  if (x < 1) r.push({ i, gain: Math.cos(x * Math.PI / 2), vitesse: v(i) }); if (x > 0) r.push({ i: i + 1, gain: Math.sin(x * Math.PI / 2), vitesse: v(i + 1) }); return r;
}

export interface Effort { /** part de la force disponible réclamée par le terrain, peut dépasser 1 */ demande: number; /** 0 à l'aise, 1 à l'agonie */ souffrance: number; /** charge entendue, 0 à 1 */ charge: number; /** chute de régime entendue, 0 à 0,14 */ chute: number }
/** Le moteur peine quand la pente et le convoi réclament plus que ce qu'il sait donner, pied au plancher. */
export function effort(s: Pick<EtatSon, 'load' | 'speed' | 'pente' | 'masse' | 'masseTractee' | 'typeMoteur' | 'wear'>): Effort {
  const m = MOTEURS[s.typeMoteur ?? 'quatre16'], v = Math.max(2.5, Math.abs(s.speed)), total = (s.masse ?? 1500) + (s.masseTractee ?? 0), pente = Math.atan(s.pente ?? 0);
  const force = total * 9.81 * (Math.sin(pente) + 0.013 * Math.cos(pente)) + 0.9 * v * v, dispo = Math.min(m.kw * 860 / v, m.nm * 48) * (0.68 + 0.32 * (1 - clamp(s.wear, 0, 1)));
  const demande = Math.max(0, force / dispo), pied = clamp(s.load, 0, 1), souffrance = clamp((demande - 0.55) / 0.75, 0, 1) * clamp((pied - 0.35) / 0.4, 0, 1);
  return { demande, souffrance, charge: clamp(pied * (0.55 + 0.45 * clamp(demande, 0, 1)) + souffrance * 0.3, 0, 1), chute: 0.14 * souffrance };
}

/** Facteur Doppler. `vr` : vitesse de rapprochement en m/s, positive quand la source vient vers nous. */
export const doppler = (vr: number) => C_SON / (C_SON - clamp(vr, -90, 90));
export function vitesseRapprochement(src0: Vec3, src1: Vec3, ec0: Vec3, ec1: Vec3, dt: number) {
  const d = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); return dt > 0 ? (d(src0, ec0) - d(src1, ec1)) / dt : 0;
}

export interface Cloison { /** fréquence de coupure, Hz */ coupure: number; gain: number }
/** Ce que la carrosserie laisse passer du dehors. */
export function cloison(s: Pick<EtatSon, 'inside' | 'fenetre' | 'portiere' | 'isolation' | 'caravane'>): Cloison {
  if (!s.inside) return { coupure: 20000, gain: 1 }; const iso = clamp(s.isolation ?? 0.15, 0, 1), ouvert = clamp(Math.max((s.fenetre ?? 0) * 0.75, s.portiere ?? 0), 0, 1), k = Math.sqrt(ouvert);
  return { coupure: Math.exp(lerp(Math.log(lerp(1500, 420, iso)), Math.log(16000), k)), gain: lerp(lerp(0.5, 0.22, iso), 0.95, k) };
}
/** Le moteur vient par le tablier, pas par les vitres : plus présent que le dehors en cabine, bien plus lointain depuis la caravane. */
export function tablier(s: Pick<EtatSon, 'inside' | 'fenetre' | 'portiere' | 'isolation' | 'caravane'>): Cloison {
  if (!s.inside) return { coupure: 14000, gain: 0.95 }; const c = cloison(s), iso = clamp(s.isolation ?? 0.15, 0, 1);
  if (s.caravane) return { coupure: Math.min(c.coupure, lerp(340, 180, iso)), gain: lerp(0.22, 0.1, iso) };
  return { coupure: Math.max(c.coupure, lerp(3200, 900, iso)), gain: Math.max(c.gain * 0.95, lerp(0.85, 0.42, iso)) };
}
/** Un obstacle assourdit sans couper : le grave le contourne. */
export const occlusion = (masque = 0): Cloison => ({ coupure: Math.exp(lerp(Math.log(20000), Math.log(500), clamp(masque, 0, 1))), gain: lerp(1, 0.45, clamp(masque, 0, 1)) });
/** L'air mange les aigus avec la distance. */
export const airCoupure = (d: number) => clamp(20000 * Math.exp(-d / 140), 700, 20000);

export interface Tonnerre extends Cloison { retard: number; loin: boolean }
/** L'éclair se voit tout de suite, le tonnerre met trois secondes par kilomètre. */
export const tonnerre = (distance: number, force = 1): Tonnerre => ({ retard: distance / C_SON, coupure: clamp(16000 * Math.exp(-distance / 1300), 220, 16000), gain: clamp(force * 1.05 / (1 + distance / 900), 0.05, 1), loin: distance > 1400 });

export type Couches = Record<'asphalte' | 'mouille' | 'gravier' | 'terre' | 'vent' | 'derapage' | 'ripe', number>;
/** Dosage des couches de roulement et de vent. */
export function roulement(s: Pick<EtatSon, 'speed' | 'surface' | 'rain' | 'humidite' | 'slip'>): Couches {
  const v = Math.abs(s.speed), k = clamp(v / 28, 0, 1), eau = clamp(s.humidite ?? s.rain, 0, 1), mou = ['herbe', 'terre', 'sable', 'neige', 'boue'].includes(s.surface), meuble = s.surface === 'gravier', dur = !mou && !meuble;
  const g = Math.pow(k, 0.7), glisse = clamp((s.slip - 0.92) * 2.2, 0, 1) * clamp(v / 4, 0, 1);
  return { asphalte: dur ? g * (1 - eau * 0.55) : 0, mouille: dur ? g * eau : 0, gravier: meuble ? Math.pow(clamp(v / 14, 0, 1), 0.7) : 0, terre: mou ? Math.pow(clamp(v / 14, 0, 1), 0.7) : 0, vent: Math.min(1.2, (v / 32) ** 2), derapage: dur ? glisse * (1 - eau * 0.7) : 0, ripe: dur ? 0 : glisse };
}

/** Ce que la synthèse d'origine doit encore jouer : tout ce dont le paquet n'est pas arrivé, et rien d'autre. */
/** Réception de la radio de bord : perdue sous terre, hachée par l'orage, affaiblie en haute montagne, au volcan et sous les falaises. */
export const receptionDe = (tunnel: boolean, orage: number, biome?: string) => tunnel ? 0.05 : clamp(1 - orage * 0.55 - (biome === 'haute' || biome === 'volcan' || biome === 'falaises' ? 0.3 : 0), 0.2, 1);
export function pourRepli(s: EtatSon, a: { base: boolean; moteur: boolean; meteo: boolean; monde: boolean; voisins: boolean }): SoundState {
  return { volume: s.volume, engine: a.moteur ? 0 : s.engine, running: a.moteur ? false : s.running, rpm: s.rpm, load: s.load, wear: s.wear, speed: a.base ? 0 : s.speed, slip: a.base ? 0 : s.slip, surface: a.base ? 'asphalte' : s.surface, rain: a.meteo ? 0 : s.rain, inside: s.inside, tunnel: s.tunnel,
    water: a.monde ? 0 : s.water, night: s.night, walk: a.base ? 0 : s.walk, hitch: a.base ? 0 : s.hitch, listener: s.listener, reception: receptionDe(s.tunnel, s.orage ?? 0, s.biome), others: a.voisins ? [] : s.others.map(({ id, p, speed, wear }) => ({ id, p, speed, wear })) };
}
/** Une voix peut-elle entrer ? Rend l'index à sacrifier, -1 s'il reste de la place, null si elle est refusée. */
export function placeVoix(voix: readonly { priorite: number; debut: number }[], max: number, priorite: number): number | null {
  if (voix.length < max) return -1; let k = 0; voix.forEach((v, i) => { const w = voix[k]!; if (v.priorite < w.priorite || v.priorite === w.priorite && v.debut < w.debut) k = i; }); return voix[k]!.priorite <= priorite ? k : null;
}

/** Ce qu'on entend autour de soi dans chaque biome. Les chiffres sont des dosages, de 0 à 1 ; `jour` et `nuit` : cris isolés, tirés au hasard et placés autour de l'oreille. */
export interface Ambiance { vent: number; siffle: number; feuilles: number; herbes: number; oiseaux: number; grillons: number; cigales: number; grenouilles: number; jour: readonly string[]; nuit: readonly string[]; echo: number }
const a = (vent: number, siffle: number, feuilles: number, herbes: number, oiseaux: number, grillons: number, cigales: number, grenouilles: number, jour: string, nuit: string, echo = 0): Ambiance => ({ vent, siffle, feuilles, herbes, oiseaux, grillons, cigales, grenouilles, jour: jour ? jour.split(' ') : [], nuit: nuit ? nuit.split(' ') : [], echo });
export const AMBIANCES: Record<string, Ambiance> = {
  //              vent  siffle feuil. herbes oiseaux grillons cigales grenou. le jour, la nuit, écho
  haute:        a(0.36, 0.12, 0,    0.05, 0,    0,    0,    0,    'corbeau', '', 0.5),
  montagne:     a(0.26, 0.05, 0.1,  0.08, 0.14, 0.1,  0,    0,    'corbeau merle', 'chouette', 0.5),
  bocage:       a(0.16, 0,    0.16, 0.08, 0.24, 0.28, 0,    0.1,  'merle merle corbeau', 'chouette'),
  plaine:       a(0.2,  0,    0.03, 0.2,  0.2,  0.32, 0,    0,    'merle corbeau', 'chouette'),
  foret:        a(0.14, 0,    0.26, 0,    0.28, 0.12, 0,    0.05, 'merle merle pic', 'chouette'),
  dunes:        a(0.34, 0.06, 0,    0,    0,    0.03, 0,    0,    '', ''),
  canyon:       a(0.28, 0.1,  0,    0,    0,    0.12, 0.05, 0,    'troglodyte corbeau', 'chouette', 0.6),
  saline:       a(0.34, 0.04, 0,    0,    0,    0,    0,    0,    '', ''),
  steppe:       a(0.28, 0.02, 0,    0.24, 0.06, 0.3,  0.08, 0,    'corbeau', ''),
  mediterranee: a(0.16, 0,    0.1,  0.05, 0.1,  0.3,  0.3,  0,    'merle', 'chouette'),
  falaises:     a(0.34, 0.05, 0,    0.14, 0.03, 0.05, 0,    0,    'mouette mouette corbeau', ''),
  plages:       a(0.24, 0,    0.04, 0.05, 0.06, 0.14, 0,    0,    'mouette', ''),
  delta:        a(0.14, 0,    0.05, 0.2,  0.22, 0.24, 0,    0.32, 'grue merle', 'grue'),
  volcan:       a(0.34, 0.08, 0,    0,    0,    0,    0,    0,    'corbeau', '', 0.3),
  toundra:      a(0.36, 0.08, 0,    0.05, 0,    0,    0,    0,    'grue corbeau', ''),
};
/** Chaque famille a son avertisseur enregistré ; sans modèle du garage, c'est un fourgon. */
const AVERTISSEURS = new Set(['mini', 'sport', 'pickup', 'bus', 'camion']);
/** Klaxons trouvés puis montés : ils remplacent celui d'origine, sur n'importe quel véhicule. */
const MONTES: Record<string, string> = { klaxon_poire: 'poire', klaxon_deux_tons: 'deux-tons', klaxon_ancien: 'ancien', corne_camion: 'camion', klaxon_musique: 'musique', corne_locomotive: 'locomotive' };
export const avertisseurDe = (modele?: string, monte?: string) => (monte && MONTES[monte]) || (modele && AVERTISSEURS.has(modele) ? modele : 'fourgon');
/** Deux véhicules du même modèle ne sonnent pas tout à fait pareil : 4 % au plus, la famille reste reconnaissable. */
export const tonAvertisseur = (id: string) => 1 + (tonDe(id) - 1.01) * 0.23;
/** Un avertisseur porte bien plus loin qu'un moteur : il perd moins avec la distance au-delà de 20 m. Percer une cabine fermée est son métier. */
export const porteeAvertisseur = (d: number, dedans: boolean) => (dedans ? 4.5 : 2.4) * clamp(Math.sqrt(d / 20), 1, 3.5);
/** Un coup bref reste audible, en secondes. */
export const COUP_BREF = 0.22;
export const tonDe = (id: string) => { let h = 7; for (let i = 0; i < id.length; i++) h = Math.imul(h, 31) + id.charCodeAt(i) | 0; return 0.84 + ((h >>> 0) % 1000) / 1000 * 0.34; };
/** Meubles tendres, garnitures en bon état : la cellule s'assourdit vraiment. `mous` : tapis, coussins, rideaux et plaids à bord. */
export const isolationDe = (garniture: number, mous: number) => clamp(0.05 + garniture * 0.25 + (1 - Math.exp(-mous / 4)) * 0.6, 0, 1);
export const ambianceDe = (biome?: string): Ambiance => AMBIANCES[biome ?? 'bocage'] ?? AMBIANCES['bocage']!;
/** Sous l'eau, tout s'étouffe et s'éloigne. */
export const noyade = (k = 0): Cloison => ({ coupure: Math.exp(lerp(Math.log(20000), Math.log(420), clamp(k, 0, 1))), gain: lerp(1, 0.6, clamp(k, 0, 1)) });
