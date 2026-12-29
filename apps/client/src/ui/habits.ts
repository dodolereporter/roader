/** Ce que chaque image de la cabine d'essayage change au personnage. */
import { VISAGES_DEPART } from '@roader/content';
import { alea, optionsHumain, tenueAleatoire, type DonneesHumain, type EmplacementHumain } from '../render/humains/donnees.ts';
import type { Cadre } from './store.ts';

export type D = DonneesHumain; export type E = EmplacementHumain; type Piece = NonNullable<D['tenue'][E]>; export type F = (d: D) => D;
export type R = 'tenues' | 'visage' | 'corps' | 'cheveux' | 'haut' | 'bas' | 'pieds' | 'acces';
export const OPTIONS = optionsHumain();
/** Ce qui cache un vêtement : retiré le temps de le choisir, remis dès qu'on change de rayon. */
export const CACHE: Partial<Record<E, E[]>> = { haut: ['veste', 'combinaison', 'sac'], veste: ['sac'], bas: ['combinaison', 'veste'], chaussettes: ['combinaison', 'bas'], lunettes: ['chapeau'] };
export const HABITS: Partial<Record<R, E[]>> = { haut: ['haut', 'veste', 'combinaison'], bas: ['bas', 'chaussettes'], pieds: ['chaussureG'], acces: ['chapeau', 'lunettes', 'gants', 'montre', 'sac'] };
export const CADRE: Partial<Record<E, Cadre>> = { bas: 'jambes', chaussettes: 'jambes', chaussureG: 'pieds', chaussureD: 'pieds', chapeau: 'tete', lunettes: 'tete', combinaison: 'corps', gants: 'corps', montre: 'corps', sac: 'corps' }, PLAN: Partial<Record<Cadre, 'pied' | 'visage' | 'chaussures' | 'buste' | 'jambes'>> = { jambes: 'jambes', pieds: 'chaussures', tete: 'visage', corps: 'pied', silhouette: 'pied' };
export const sans = (l: E[]): F => (d) => { const tenue = { ...d.tenue }; for (const e of l) delete tenue[e]; return { ...d, tenue }; };
/** Une pièce changée ; les deux chaussures vont par paire. `null` la retire, une valeur vide rend l'aspect d'origine. */
export const vetir = (e: E, q: Partial<Record<'id' | 'c' | 'c2' | 'm', string>> | null): F => (d) => {
  const tenue = { ...d.tenue }; for (const k of e === 'chaussureG' ? ['chaussureG', 'chaussureD'] as E[] : [e]) { if (!q) { delete tenue[k]; continue; } const h = { ...(tenue[k] ?? {}), ...q } as Record<string, unknown>; for (const c of Object.keys(h)) if (h[c] === '') delete h[c]; if (!h.m || h.m === 'uni') delete h.c2; tenue[k] = h as unknown as Piece; }
  return { ...d, tenue };
};
/** Seconde teinte d'un motif tout neuf : elle doit se voir sur le tissu. */
export const contraste = (c?: string) => { if (!c) return '#33415c'; const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) > 105 ? '#33415c' : '#d8d0c0'; };
export const coiffer = (id: string): F => (d) => ({ ...d, cheveux: { ...d.cheveux, id } }), barber = (id: string): F => (d) => ({ ...d, pilosite: { ...d.pilosite, id } });
/** Parties du visage : chacune a ses variantes toutes faites, puis ses réglages. */
export const FACE = ['Visage', 'Yeux', 'Nez', 'Bouche', 'Mâchoire et menton', 'Oreilles'] as const; export type Face = (typeof FACE)[number];
/** cadre des images de chaque partie : le trait réglé remplit la vignette */ export const CADRES_FACE = ['visage', 'yeux', 'nez', 'bouche', 'machoire', 'oreilles'] as const;
export const curseurs = (g: string) => OPTIONS.filter((o) => o.groupe === g && o.genre === 'curseur' && o.cle.startsWith('r.')), clesFace = (f: Face) => (f === 'Visage' ? [...FACE.flatMap(curseurs), ...curseurs('Asymétries')] : curseurs(f)).map((o) => o.cle.slice(2) as keyof D['r']);
export const CORPS: [string, string, Partial<D>, D['r']][] = [['fin', 'Fin', { poids: 0.22, muscle: 0.35 }, { ventre: -0.2 }], ['elance', 'Élancé', { poids: 0.35, muscle: 0.45, taille: 1.86 }, { jambes: 0.4 }], ['moyen', 'Moyen', { poids: 0.5, muscle: 0.5 }, {}], ['sportif', 'Sportif', { poids: 0.45, muscle: 0.82 }, { epaules: 0.3 }], ['costaud', 'Costaud', { poids: 0.7, muscle: 0.88 }, { epaules: 0.5, carrure: 0.4 }], ['rond', 'Rond', { poids: 0.8, muscle: 0.35 }, { ventre: 0.5 }], ['fort', 'Fort', { poids: 1, muscle: 0.45 }, { ventre: 0.8 }], ['trapu', 'Trapu', { poids: 0.65, muscle: 0.65, taille: 1.6 }, { jambes: -0.3 }]];
/** Formes de nez, franches exprès : reprises des visages de départ, plusieurs se confondaient en image. Autant que de visages. */
export const NEZ: readonly [string, Partial<D['r']>][] = [
  ['Busqué', { nezLong: 0.7, nezBosse: 1, nezSaillant: 0.8, nezPointe: -0.4 }],
  ['Retroussé', { nezLong: -0.8, nezCourbe: 1, nezPointe: 0.8, nezLarge: -0.4 }],
  ['Écrasé', { nezLarge: 1, nezLong: -0.5, nezSaillant: -0.7, nezBosse: 0.7 }],
  ['Rond', { nezBout: 1, nezVolume: 0.8, nezLong: -0.2, narines: 0.3 }],
  ['Court et large', { nezLong: -0.9, nezLarge: 0.9, nezSaillant: -0.3, narines: 0.6 }],
  ['Fin', { nezLarge: -1, nezArete: 1, nezVolume: -0.8, narines: -0.7, nezSaillant: 0.4 }],
  ['Épaté', { nezLarge: 1, nezVolume: 0.9, narines: 1, nezBout: 0.5 }],
  ['Long et droit', { nezLong: 1, nezSaillant: 0.9, nezLarge: -0.7, nezPointe: -0.5 }],
  ['Pointu', { nezSaillant: 1, nezBout: -1, nezVolume: -0.6, nezPointe: 0.5, narines: -0.4 }],
  ['Tombant', { nezLong: 0.5, nezCourbe: -0.7, nezPointe: -0.6, nezVolume: 0.3 }],
  ['Petit', { nezLong: -0.7, nezSaillant: -0.8, nezVolume: -0.8, nezLarge: -0.6 }],
  ['Fort', { nezLong: 0.5, nezArete: -0.9, nezVolume: 1, nezSaillant: 0.6, nezBosse: 0.5 }],
];
/** Un visage de départ, avec son âge, sa peau et son regard ; ou une seule de ses parties. */
export const greffer = (f: Face, i: number): F => (d) => { const s = VISAGES_DEPART[i]!, r = { ...d.r }; for (const k of clesFace(f)) r[k] = (f === 'Nez' ? NEZ[i]![1] : s.r)[k] ?? 0; if (f !== 'Visage') return { ...d, r }; const [n, h, a] = s.sourcil; return { ...d, r, age: s.age, traits: s.traits, morpho: [...s.morpho], peau: { ...s.peau }, yeux: { ...s.yeux }, cils: s.cils, humeur: s.humeur, sourcils: { g: { f: n, h, a }, d: { f: n, h, a }, c: d.sourcils.c } }; };
export const silhouette = (id: string): F => (d) => { const [, , p, r] = CORPS.find((c) => c[0] === id)!; return { ...d, ...p, r: { ...d.r, ventre: 0, jambes: 0, epaules: 0, carrure: 0, ...r } }; };
export const TEINTS = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.85, 1], teinter = (id: string): F => (d) => ({ ...d, peau: { ...d.peau, teint: Number(id) } });
/** Pour comparer deux visages : ni cheveux ni barbe devant, sur l'image seulement. */
export const net = (q: D): D => ({ ...q, cheveux: { ...q.cheveux, id: 'chauve' }, pilosite: { ...q.pilosite, id: 'aucune' } });
/** Tenues de la première arrivée : seulement ce que chacun possède en arrivant (DEPART, acquis.ts). */
const simple = (haut: string, c: string, bas: string, pieds: string, u = 0.15): D['tenue'] => ({ haut: { id: haut, c, u }, bas: { id: bas, u }, chaussettes: { id: 'chaussettes' }, chaussureG: { id: pieds }, chaussureD: { id: pieds } });
export const DEPARTS: D['tenue'][] = [simple('tshirt', '#e8dcc0', 'jean', 'baskets_toile'), simple('manches_longues', '#7b3b2e', 'jean', 'tennis'), simple('tshirt', '#8c8f8c', 'jean_use', 'tennis', 0.35), simple('manches_longues', '#e8dcc0', 'jean_use', 'baskets_toile', 0.3), simple('tshirt', '#7b3b2e', 'jean_use', 'baskets_toile', 0.25), simple('manches_longues', '#8c8f8c', 'jean', 'baskets_toile')];
/** Tenues proposées, dix par tirage ; les premiers tirages ont leurs images toutes faites. */
export const TENUES_PRETES = 3, tenueDe = (tirage: number, i: number) => tenueAleatoire(alea(tirage * 1009 + 17 + i * 7919));
