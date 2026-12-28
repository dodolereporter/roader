/**
 * Trouvailles : ce qu'un endroit peut donner. Le catalogue est lu tel quel, familles et objets à venir compris : une famille inconnue
 * garde une chance partout. Le tirage ne dépend que de la graine ; le serveur seul l'applique.
 */
import { CATALOGUE, type CatalogueDef } from './catalogue.ts';
import { estFixe, itemDef, itemSize, pieceMeca, TOUS_OBJETS, type ItemEnt, type ItemKey, type Vec3 } from './index.ts';
import { calage, rangeDe } from './rangement.ts';
import { CHANCES, RARETES, rareteObjet, type RareteJeu } from './raretes.ts';

export type LieuButin = 'garage' | 'hangar' | 'quai' | 'plage' | 'motel' | 'bourg' | 'aire' | 'hauteurs' | 'phare' | 'campagne' | 'oasis' | 'poste';
export type SerrureButin = 'outil' | 'deux' | 'cle';
/** Clé d'un autre temps : elle ouvre un contenant fermé, et reste dans la serrure. */ export const CLE = 'cle_ancienne' as ItemKey;
/** Point où quelque chose attend. `p` : pied du dos de l'objet, `yaw` : vers où il regarde. */
export interface SpotButin {
  id: string; genre: 'sol' | 'mur' | 'boite'; p: Vec3; yaw: number; /** place réservée : largeur, hauteur, profondeur */ dim: Vec3; lieu: LieuButin; ou: string; biome: string; froid: boolean;
  /** éloignement du départ, 0 à 1 (soixante kilomètres) */ loin: number; boite?: ItemKey; serrure?: SerrureButin; /** ce contenant, jamais fermé, garde la clé d'un voisin */ cle?: true; /** lieu caché : combien de fois plus de chances d'y trouver du rare, et combien d'objets en plus */ chance?: number; plus?: number;
}
/** Ce que chaque lieu garde volontiers, par famille du catalogue ; ailleurs, `RESTE`. */
const AIME: Record<LieuButin, Record<string, number>> = {
  garage: { garage: 4, atelier: 4, casse: 5, depannage: 4, equipement: 2, cabine: 1.5, mecanique: 1.5, sellerie: 4, conduite: 5, bord: 3 }, hangar: { ferme: 6, atelier: 2, casse: 2, bivouac: 1, exterieur: 1.5, garage: 1, mecanique: 0.5 },
  quai: { mer: 6, camping: 1.5, loisirs: 1, exterieur: 1.5, gare: 2 }, plage: { mer: 6, camping: 3, loisirs: 2, exterieur: 1.5, souvenirs: 1 }, motel: { salon: 3, deco: 3, confort: 3, vie: 3, souvenirs: 2, cuisine: 1.5, base: 1.5, gare: 1 },
  bourg: { bourg: 2, commerce: 2, service: 3, deco: 2.5, salon: 2.5, cuisine: 2.5, plantes: 2, fete: 2.5, vie: 2, loisirs: 1.5, base: 1 }, aire: { sellerie: 1.5, conduite: 1.5, bord: 3, camping: 3, bivouac: 3, gare: 2, municipal: 2, cabine: 2.5, souvenirs: 2, depannage: 1.5, base: 1 },
  hauteurs: { hiver: 3, bivouac: 4, souvenirs: 2, confort: 1.5, camping: 2 }, phare: { mer: 4, souvenirs: 2, atelier: 1, base: 1 }, campagne: { sellerie: 3, conduite: 3, bord: 3, casse: 3, ferme: 3, bivouac: 2, exterieur: 2, camping: 2, depannage: 2, mecanique: 0.6 },
  oasis: { souvenirs: 4, camping: 2, vie: 1.5, service: 1, plantes: 1 }, poste: { equipement: 4, atelier: 3, garage: 2, depannage: 2 },
};
const RESTE = 0.3, /** contenants vraisemblables par lieu, tous ouvrables */ BOITES: Record<LieuButin, string[]> = {
  garage: ['boite_outils', 'servante', 'armoire_metal', 'coffre_toit'], hangar: ['coffre_banc', 'boite_outils', 'bidon_lait', 'ruche', 'etabli', 'table_basse_malle'], quai: ['glaciere', 'coffre_banc', 'table_basse_malle'], plage: ['glaciere', 'panier_osier', 'coffre_banc'],
  motel: ['table_basse_malle', 'commode', 'coffre_banc', 'meuble_chaussures', 'panier_linge', 'marche_coffre'], bourg: ['commode', 'coffre_banc', 'boite_couture', 'table_basse_malle', 'pouf_coffre', 'huche_pain', 'pupitre_ecole', 'boite_livres'], aire: ['glaciere', 'panier_osier', 'bacs_tri', 'table_basse_malle', 'boite_repas'], hauteurs: ['table_basse_malle', 'coffre_banc', 'boite_repas'],
  phare: ['table_basse_malle', 'coffre_banc', 'bureau'], campagne: ['coffre_toit', 'table_basse_malle', 'boite_outils', 'commode'], oasis: ['table_basse_malle', 'pouf_coffre', 'panier_osier'], poste: ['armoire_metal', 'boite_outils', 'servante', 'bureau'],
};
export const boitesDe = (l: LieuButin): ItemKey[] => BOITES[l].filter((k) => k in CATALOGUE && rangeDe(k as ItemKey) && itemDef(k as ItemKey).open) as ItemKey[];
/** Ce qui forcera un couvercle coincé. */
export const LEVIERS = ['cle_croix', 'hache', 'pelle', 'piolet', 'boite_outils', 'coffret_douilles', 'cric', 'fourche_foin'] as string[];
/** Ce qui ne se trouve pas ainsi, et pourquoi. */
export function horsButin(k: ItemKey): string | null {
  if (k === 'sherlock') return 'il a ses propres cachettes'; if (k.startsWith('acquis_')) return 'habit, pot ou pièce : tiré à part, avec ce qu’il fait acquérir'; if (['volant_tracteur', 'carte_ecrite', 'nain_voyageur'].includes(k)) return 'hors des coffres'; if (k === 'demibatterie') return 'fret du bac, en réserve au poste'; if (k === 'carte') return 'indice du motel'; if (k === 'piece') return 'carrosserie : elle sort des épaves';
  if ((familleButin(k) as string) === 'magasin') return 'mobilier de magasin';
  if (familleButin(k) === 'origine') return 'pièce livrée : elle se démonte d’un véhicule';
  if (estFixe(k)) return 'scellé au sol, intransportable'; const m = pieceMeca(k); if (m?.genre === 'moteur') return 'moteur : sous le capot des épaves, ou à l’établi'; return null;
}
const DEFS = (CATALOGUE as Record<string, CatalogueDef>), neuf = (def: ItemKey): Pick<ItemEnt, 'def' | 'state'> => ({ def, state: { on: false, open: false, feet: true } });
export const familleButin = (k: ItemKey) => DEFS[k]?.famille ?? (pieceMeca(k) ? 'mecanique' : 'base');
/** La rareté se tire avant la chose, aux parts communes à tout le jeu. Le rare gagne avec l'éloignement et sous un couvercle coincé, sans jamais prendre toute la place. */
export function rareteIci(loin: number, chance: number, u: number): RareteJeu {
  const m = Math.min(4, (0.4 + 1.2 * loin) * chance), p = RARETES.map((r, i) => CHANCES[r] * (i > 1 ? m : i ? Math.min(1.6, chance) : 1)); let v = u * p.reduce((a, b) => a + b, 0); for (const [i, q] of p.entries()) if ((v -= q) < 0) return RARETES[i]!; return 'commun';
}
/** Cette rareté d'abord ; rien de tel ici, on descend, et l'on ne remonte qu'à défaut. */
export function parRarete<T>(r: RareteJeu, l: readonly (readonly [T, number, RareteJeu])[]): (readonly [T, number, RareteJeu])[] {
  const k = RARETES.indexOf(r); for (const i of [...Array.from({ length: k + 1 }, (_, j) => k - j), ...Array.from({ length: 4 - k }, (_, j) => k + 1 + j)]) { const q = l.filter((e) => e[2] === RARETES[i]); if (q.length) return q; } return [];
}
/** Vrai si l'objet tient à cette place. */
export function tientLa(s: Pick<SpotButin, 'genre' | 'dim' | 'boite'>, k: ItemKey): boolean {
  const d = itemDef(k); if (s.genre === 'boite') { const r = rangeDe(s.boite!); return !!r && !rangeDe(k) && d.mass <= r.kg && !!calage(neuf(k), r.dim); }
  const t = itemSize(neuf(k)); return !!d.wall === (s.genre === 'mur') && t.every((v, i) => v <= s.dim[i]! + 0.005);
}
/** Une pièce rare ne se trouve que chez elle ; le reste voyage un peu. Ce qui est propre à un ou deux pays y domine. */
const pays = (b: readonly string[] | undefined, rare: string, ici: string) => (!b?.length ? 1 : b.includes(ici) ? (b.length < 4 ? 2 : 1) : rare === 'commun' || rare === 'peu commun' ? 0.12 : 0);
const d0 = (k: ItemKey) => itemSize(neuf(k));
export function poidsButin(s: SpotButin, k: ItemKey): number {
  if (horsButin(k) || !tientLa(s, k)) return 0; const d = DEFS[k], f = familleButin(k), rare: string = rareteObjet(k) ?? 'commun', b = d?.biomes as readonly string[] | undefined;
  // une grande place attend une grande chose
  const t = d0(k), ampleur = s.genre === 'boite' ? 1 : Math.max(t[0] / s.dim[0], t[1] / s.dim[1], t[2] / s.dim[2]);
  return (ampleur < 0.35 ? 0.05 : ampleur < 0.55 ? 0.4 : 1) * (AIME[s.lieu][f] ?? RESTE) * pays(b, rare, s.biome) * (f === 'hiver' && !s.froid ? 0.25 : 1);
}
/** Suite de nombres 0..1 tirée d'un texte : la même des deux côtés du réseau. */
export function suiteButin(cle: string): () => number { let h = 2166136261; for (let i = 0; i < cle.length; i++) h = Math.imul(h ^ cle.charCodeAt(i), 16777619); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function tirerButin(s: SpotButin, u: number, chance = 1, sans?: ReadonlySet<ItemKey>): ItemKey | null {
  const tout: [ItemKey, number, RareteJeu][] = []; for (const k of TOUS()) { if (sans?.has(k)) continue; const p = poidsButin(s, k); if (p > 0) tout.push([k, p, rareteObjet(k) ?? 'commun']); }
  const h = suiteButin('r' + u), l = parRarete(rareteIci(s.loin, chance, h()), tout); let v = h() * l.reduce((a, e) => a + e[1], 0); for (const [k, p] of l) if ((v -= p) <= 0) return k; return l.at(-1)?.[0] ?? null;
}
let tous: ItemKey[] | null = null; /** au premier tirage : ce fichier se charge avant la liste */ const TOUS = () => (tous ??= [...new Set(TOUS_OBJETS)] as ItemKey[]);
/** Une à quatre choses, aux premières places du contenant ; davantage et de meilleures sous un couvercle coincé. Poids total respecté. */
export function contenuButin(s: SpotButin, cle: string): { rang: number; def: ItemKey; color: string }[] {
  const r = rangeDe(s.boite!)!, h = suiteButin(cle), n = Math.min(r.places.length, 1 + Math.floor(h() * 2.4) + (s.serrure ? 1 : 0) + (s.plus ?? 0)), o: { rang: number; def: ItemKey; color: string }[] = [], vus = new Set<ItemKey>(); let kg = 0;
  if (s.cle) { o.push({ rang: 0, def: CLE, color: itemDef(CLE).color }); vus.add(CLE); kg = itemDef(CLE).mass; }
  for (let rang = o.length; rang < Math.max(n, s.cle ? Math.min(2, r.places.length) : 1); rang++) for (let e = 0; e < 4; e++) { const def = tirerButin(s, h(), s.chance ?? (s.serrure ? 3 : 1), vus); if (!def) break; if (kg + itemDef(def).mass > r.kg) continue; kg += itemDef(def).mass; vus.add(def); o.push({ rang, def, color: teinteButin(def, h()) }); break; } return o;
}
const TEINTES = ['#c8601d', '#1f5a4c', '#e8dcc0', '#d8a13a', '#486581', '#8f2d2d', '#8fb8ad', '#b98a56'];
/** Deux fois sur trois la couleur d'origine, sinon une teinte passée par d'autres mains. */
export const teinteButin = (k: ItemKey, u: number) => (u < 0.66 || pieceMeca(k) ? itemDef(k).color : TEINTES[Math.floor((u - 0.66) / 0.34 * TEINTES.length)] ?? itemDef(k).color);

/** Pièces uniques : chacun peut les trouver, une seule fois. Le nom voyage avec l'objet. */
export const UNIQUES: { cle: string; def: string; nom: string; color: string; lieux: LieuButin[] }[] = [
  { cle: 'guitare', def: 'guitare', nom: 'Guitare du dernier bal', color: '#7a1f2b', lieux: ['bourg', 'motel'] }, { cle: 'globe', def: 'globe', nom: 'Globe aux routes corrigées', color: '#2f5d74', lieux: ['bourg', 'phare', 'poste'] },
  { cle: 'accordeon', def: 'accordeon', nom: 'Accordéon des moissons', color: '#c79a2e', lieux: ['hangar', 'bourg'] }, { cle: 'telescope', def: 'telescope', nom: 'Télescope du col fermé', color: '#b08d3e', lieux: ['hauteurs', 'phare'] },
  { cle: 'horloge', def: 'horloge', nom: 'Horloge arrêtée à 5 h 12', color: '#3a4a3f', lieux: ['quai', 'motel', 'aire'] }, { cle: 'fauteuil', def: 'fauteuil', nom: 'Fauteuil du gardien', color: '#26463d', lieux: ['phare', 'motel', 'poste'] },
  { cle: 'gramophone', def: 'gramophone', nom: 'Gramophone des sables', color: '#d9b36a', lieux: ['oasis', 'plage'] }, { cle: 'velo', def: 'velo', nom: 'Vélo du facteur des cimes', color: '#e0b62c', lieux: ['hauteurs', 'campagne'] },
  { cle: 'tapis', def: 'tapis_kilim', nom: 'Kilim aux sept caravanes', color: '#9c3a2a', lieux: ['oasis', 'campagne'] }, { cle: 'valises', def: 'valises', nom: 'Bagages jamais réclamés', color: '#5b3a24', lieux: ['aire', 'motel', 'quai'] },
];
/** Pièces d'un même esprit : les trouver toutes complète l'ensemble, une fois par joueur. */
export const ENSEMBLES: { cle: string; nom: string; pieces: string[] }[] = [
  { cle: 'cabine', nom: 'La cabine du routier', pieces: ['des_mousse', 'chien_hochant', 'pommeau', 'porte_gobelet', 'frange_cabine'] }, { cle: 'quai', nom: 'Le quai d’embarquement', pieces: ['bouee_couronne', 'ancre', 'roue_barre', 'barometre', 'hublot_miroir'] },
  { cle: 'refuge', nom: 'Le refuge', pieces: ['skis', 'raquettes_neige', 'poele_bois', 'luge', 'sonnaille'] }, { cle: 'ferme', nom: 'La vieille ferme', pieces: ['joug', 'fourche_foin', 'tonneau_bois', 'bidon_lait', 'echelle_bois'] },
  { cle: 'bistrot', nom: 'Le bistrot', pieces: ['enseigne_cafe', 'gueridon', 'chaise_bistrot', 'ardoise_menu', 'moulin_cafe'] }, { cle: 'bal', nom: 'Le grand bal', pieces: ['lampions', 'accordeon', 'boule_facettes', 'trompette', 'fanions'] },
  { cle: 'atelier', nom: 'L’atelier d’antan', pieces: ['panneau_outils', 'neon_atelier', 'enjoliveurs', 'calandre', 'boite_outils'] }, { cle: 'voyage', nom: 'Le grand voyage', pieces: ['globe', 'carte_murale', 'valises', 'appareil_photo', 'boussole'] },
];
export const PRIME_ENSEMBLE = 60;
