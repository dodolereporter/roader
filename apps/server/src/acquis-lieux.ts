/**
 * Où se trouvent habits, peintures, motifs et pièces de carrosserie. Reste sur le serveur, comme la liste de ce qui se trouve seulement :
 * rien ici ne doit partir dans le navigateur.
 */
import { parRarete, rareteIci, suiteButin, type LieuButin, type SpotButin } from '@roader/content';
import { TEINTES_ACQUIS, type Acquis, type FamilleAcquis } from '../../../packages/content/src/acquis.ts';
import type { RareteJeu } from '../../../packages/content/src/raretes.ts';
import type { Biome } from '../../../packages/world/src/gen/biomes.ts';
import { A_TROUVER, TEINTES_MONDE } from './acquis-monde.ts';
import { poidsHabit, VILLAGES, type GenreVillage } from './habits-lieux.ts';

export type Porteur = 'acquis_habit' | 'acquis_pot' | 'acquis_planche' | 'acquis_rouleau' | 'acquis_piece';
type Place = Pick<SpotButin, 'genre' | 'lieu' | 'biome' | 'loin' | 'ou' | 'boite' | 'chance'>;
type Gout = Partial<Record<LieuButin, number>>;
const PEINTURE: Gout = { garage: 5, hangar: 2.5, poste: 2, quai: 1.5, campagne: 1, bourg: 0.6, aire: 0.3 }, ETOFFE: Gout = { bourg: 3, motel: 3, oasis: 3, hangar: 0.8, phare: 1, hauteurs: 0.8, quai: 0.6, campagne: 0.4 }, TOLE: Gout = { garage: 5, campagne: 3, hangar: 2, poste: 2, aire: 0.5 };
/** Une famille absente d'un lieu ne s'y trouve pas : pas de pare-chocs au motel. */
const LIEUX: Partial<Record<FamilleAcquis, Gout>> = {
  habit: { bourg: 5, motel: 4.5, hauteurs: 3, oasis: 3, plage: 2.5, quai: 2, phare: 1.5, campagne: 1, hangar: 1, aire: 1, poste: 0.8, garage: 0.4 },
  teinte: PEINTURE, finition: PEINTURE, bande: PEINTURE, lettrage: PEINTURE, fresque: PEINTURE, tissu: ETOFFE, garniture: ETOFFE, revetement: { ...ETOFFE, garage: 1, hangar: 1.5 }, autocollant: { aire: 4, garage: 3, plage: 2, motel: 1.5, campagne: 1, bourg: 1, hauteurs: 1 }, roue: TOLE, carrosserie: TOLE,
};
/** Genre de village dont un lieu a les habitudes. */
const COMME: Record<LieuButin, GenreVillage> = { quai: 'port', plage: 'port', phare: 'port', hauteurs: 'montagne', campagne: 'campagne', bourg: 'ville', oasis: 'desert', aire: 'route', motel: 'route', garage: 'route', poste: 'route', hangar: 'route' };
/** Combien un habit est chez lui ici ; un tiers des habits est la mode du village. Ce qui n'a rien à y faire reste possible, et rare, sauf en rayon. */
export function gout(cle: string, biome: string, village: string, genre: GenreVillage, ailleurs = 0): number {
  if (!cle.startsWith('habit:')) return 1; const k = cle.slice(6), p = poidsHabit(k, genre, biome as Biome) || /* le climat convient : on en porte aussi, moins */ 0.35 * Math.max(...VILLAGES.map((v) => poidsHabit(k, v, biome as Biome))) || ailleurs; return p * (suiteButin(`mode|${village}|${cle}`)() < 0.34 ? 2.4 : 0.7);
}
/** Contenants où l'on range du linge. */ const LINGE = ['commode', 'meuble_chaussures', 'panier_linge', 'armoire_metal', 'coffre_banc', 'table_basse_malle'];
/** Distance au départ (0 à 1) avant laquelle une rareté ne se trouve pas : les plus belles pièces sont loin. */
const SEUIL: Record<RareteJeu, number> = { commun: 0, 'peu commun': 0, rare: 0.12, 'épique': 0.25, 'légendaire': 0.45 };
/** L'objet qui porte cette chose, trouvé ou acheté. */
export const porteurDe = (f: FamilleAcquis): Porteur => (f === 'habit' ? 'acquis_habit' : f === 'garniture' || f === 'revetement' ? 'acquis_rouleau' : f === 'teinte' || f === 'finition' ? 'acquis_pot' : f === 'roue' || f === 'carrosserie' ? 'acquis_piece' : 'acquis_planche');
export function poidsAcquis(s: Place, q: (typeof A_TROUVER)[number]): number {
  // rien ne s'accroche au mur ; une roue n'entre pas dans une commode
  const g = LIEUX[q.famille]?.[s.lieu] ?? 0; if (!g || s.genre === 'mur' || s.genre === 'boite' && porteurDe(q.famille) === 'acquis_piece' || s.loin < SEUIL[q.rarete]) return 0;
  return g * gout(q.cle, s.biome, s.ou, COMME[s.lieu], 0.04) * (q.famille === 'habit' && s.boite && LINGE.includes(s.boite) ? 2 : 1);
}
/** Part des trouvailles qui se portent ou se posent sur un véhicule. */
export const PART_ACQUIS = { boite: 0.24, sol: 0.12, mur: 0 } as const;
/** Tirage pondéré, sans remise. */
export function choisir<T>(l: readonly T[], poids: (q: T) => number, h: () => number, n: number): T[] {
  const r = l.map((q) => [q, poids(q)] as [T, number]).filter((e) => e[1] > 0), o: T[] = []; while (o.length < n && r.length) { let v = h() * r.reduce((a, e) => a + e[1], 0), i = 0; while (i < r.length - 1 && (v -= r[i]![1]) > 0) i++; o.push(r.splice(i, 1)[0]![0]); } return o;
}
/** Chose tirée pour cette place, ou null si l'endroit n'en a pas. `eu` : ce que ce joueur a déjà, écarté tant qu'il reste autre chose. */
export function tirerAcquis(s: Place, u: number, eu?: ReadonlySet<string>): Acquis | null {
  const h = suiteButin('a' + u), r = rareteIci(s.loin, s.chance ?? 1, h()), v = h(), tire = (l: typeof A_TROUVER) => choisir(parRarete(r, l.map((q) => [q, poidsAcquis(s, q), q.rarete] as const).filter((e) => e[1] > 0)), (e) => e[1], () => v, 1)[0]?.[0] ?? null;
  return (eu?.size ? tire(A_TROUVER.filter((q) => !eu.has(q.cle))) : null) ?? tire(A_TROUVER);
}
/** Couleur de l'objet : celle du pot pour une peinture, sinon une teinte de toile ou de carton. */
export const teintePorteur = (cle: string, u: number): string => { const [f, k] = cle.split(':') as [string, string]; return (f === 'teinte' ? TEINTES_ACQUIS[k]?.[1] ?? TEINTES_MONDE[k] : undefined) ?? ['#7b3b2e', '#1f5a4c', '#b5a486', '#33415c', '#a34a34', '#5a6446', '#e8dcc0'][Math.floor(u * 7)]!; };
