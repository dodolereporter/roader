/** La cabine, rubrique par rubrique : ce qui se choisit en images, ce qui se teinte, ce qui se règle finement. L'écran, la fabrique d'images et les essais lisent cette même table. */
import { VISAGES_DEPART } from '@roader/content';
import { DECALQUES_HUMAIN, NOMS_EMPLACEMENTS, piecesPour, type OptionHumain } from '../render/humains/donnees.ts';
import { barber, CACHE, CADRE, CADRES_FACE, clesFace, coiffer, contraste, CORPS, curseurs, DEPARTS, FACE, greffer, NEZ, HABITS, net, OPTIONS, PLAN, sans, silhouette, TEINTS, teinter, tenueDe, TENUES_PRETES, type D, type E, type F, type Face, type R as Ancien } from './habits.ts';
import type { Cadre, Presente } from './store.ts';

export type R = Ancien | 'maquillage' | 'tatouages';
/** Ce qui va par deux se choisit ensemble, ou d'un seul côté. */
export type Cote = 'deux' | 'G' | 'D';
type Plan = Extract<Presente, { genre: 'joueur' }>['plan'];
export interface Vue { plan: Plan; angle?: number; cache?: E[]; /** lèvres ouvertes : on choisit des dents */ sourire?: boolean }
export interface Image { id: string; nom: string; /** où, en dessous du nom */ note?: string; f: F; /** image toute faite, sans le « h- » */ fixe: string; flou?: boolean; cadre?: Cadre; vue?: Vue }
export interface Teinte { nom: string; cles: string[]; vide?: string }
export interface Fin { nom: string; o: OptionHumain; cles: string[] }
export interface Contexte { d: D; base: D; cote: Cote; graine: number }
export interface Rubrique {
  id: string; nom: string; cadre: Cadre; vue: Vue; cotes?: [string, string]; /** plusieurs à la fois, jusqu'à ce nombre */ plusieurs?: number;
  /** ce qu'on enlève pour comparer, sur les images seulement */ image?: F; /** options que changent les images */ cles(c: Contexte): string[];
  images(c: Contexte): Image[]; choisi(c: Contexte): string | string[]; teintes?(c: Contexte): Teinte[]; fins?(c: Contexte): Fin[];
}
/** Les teintes de peinture et de tissu ont un nom ; celles de peau aussi. */
const TEINTES: Record<string, string> = { '#8a4a32': 'Brique', '#3f5a5c': 'Canard', '#b08a4a': 'Moutarde', '#54475a': 'Prune', '#33415c': 'Marine', '#6b3432': 'Bordeaux', '#46584a': 'Sapin', '#b5a486': 'Sable', '#d8d0c0': 'Ivoire', '#2f3134': 'Charbon', '#7f8f9a': 'Gris bleu', '#94573a': 'Terre cuite', '#5a6446': 'Olive', '#8a5a60': 'Vieux rose', '#c4bbab': 'Lin', '#4a6079': 'Denim', '#6e6250': 'Taupe', '#1f2a38': 'Nuit',
  '#2f1c10': 'Brun foncé', '#4a2d17': 'Brun', '#6b4522': 'Noisette', '#7d6231': 'Ambre', '#6d7440': 'Vert olive', '#5a7a5a': 'Vert', '#5f7f92': 'Bleu gris', '#4f7ba6': 'Bleu', '#7d92a0': 'Gris', '#0f0c0b': 'Noir', '#1a1310': 'Brun noir', '#2b1d15': 'Brun foncé', '#3b2718': 'Brun', '#4e3420': 'Châtain', '#6a4728': 'Châtain clair', '#8a6236': 'Blond foncé', '#b08a4e': 'Blond', '#cfae74': 'Blond clair', '#7a2f16': 'Auburn', '#9a4420': 'Roux' };
export const nomTeinte = (c: string) => TEINTES[c.toLowerCase()] ?? 'Teinte mélangée';
const PEAUX = ['Porcelaine', 'Claire', 'Beige', 'Dorée', 'Ambrée', 'Caramel', 'Brune', 'Ébène'];
const O = new Map(OPTIONS.map((o) => [o.cle, o])), choix = (k: string) => O.get(k)!.choix!, pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const lire = (d: D, cle: string): unknown => cle.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], d);
/** Même valeur écrite à plusieurs endroits ; `null` rend l'aspect d'origine. */
export const mettre = (cles: string[], v: unknown): F => (d) => { const n = structuredClone(d); for (const cle of cles) { const p = cle.split('.'), f = p.pop()!; let o = n as unknown as Record<string, unknown>; for (const k of p) o = (o[k] ??= {}) as Record<string, unknown>; if (v === null || v === '') delete o[f]; else o[f] = v; } return n; };
const fin = (cle: string, nom?: string, cles = [cle]): Fin => ({ o: O.get(cle)!, nom: nom ?? O.get(cle)!.nom.replace(' (m)', ''), cles }), fins = (l: OptionHumain[]) => l.map((o) => fin(o.cle)), groupe = (g: string) => OPTIONS.filter((o) => o.groupe === g && o.genre === 'curseur');
/** Les deux côtés d'accord : leur valeur ; sinon rien n'est coché. */
const commun = (d: D, cles: string[]) => { const v = cles.map((k) => lire(d, k)); return v.every((x) => pareil(x, v[0])) ? String(v[0] ?? '') : '?'; };
const VISAGE: Vue = { plan: 'visage', angle: 0, cache: ['chapeau', 'lunettes'] };
const cotes = (c: Cote, k: (s: 'g' | 'd') => string) => (c === 'deux' ? [k('g'), k('d')] : [k(c === 'G' ? 'g' : 'd')]);

/** Une rangée simple : chaque image écrit une valeur. */
const simple = (id: string, nom: string, cadre: Cadre, vue: Vue, cle: string, l: [string, string][], plus: Partial<Rubrique> = {}): Rubrique => { const nombre = O.get(cle)!.genre === 'curseur' || typeof lire({} as D, cle) === 'number'; return { id, nom, cadre, vue, cles: () => [cle], images: ({ d }) => l.map(([v, n]) => ({ id: v, nom: n, fixe: `${id}-${v || 'sans'}`, f: mettre([cle], v === '' ? null : nombre || typeof lire(d, cle) === 'number' ? Number(v) : v) })), choisi: ({ d }) => String(lire(d, cle) ?? (nombre ? 0 : '')), ...plus }; };
const partie = (f: Face, i: number): Rubrique => {
  const nom = f === 'Visage' ? 'Entier' : f === 'Mâchoire et menton' ? 'Menton' : f, entier = f === 'Visage';
  const g = (id: string, base: D): F => (id === 'base' ? (q) => { const r = { ...q.r }; for (const k of clesFace(f)) r[k] = base.r[k] ?? 0; return { ...q, r, ...(entier && { sourcils: base.sourcils, cils: base.cils, morpho: base.morpho, age: base.age, traits: base.traits, peau: base.peau, yeux: base.yeux, humeur: base.humeur }) }; } : greffer(f, Number(id)));
  return { id: `visage-${i}`, nom, cadre: CADRES_FACE[i]!, vue: VISAGE, image: entier ? undefined : net, cles: () => clesFace(f).map((k) => `r.${String(k)}`),
    images: ({ base }) => ['base', ...VISAGES_DEPART.map((_, k) => String(k))].map((id, k) => ({ id, nom: !k ? 'Le vôtre' : f === 'Nez' ? NEZ[k - 1]![0] : `${entier ? 'Visage' : 'Forme'} ${k}`, f: g(id, base), fixe: `visage-${i}-${k ? id : 0}`, flou: !k /* un visage tout fait se montre d'emblée ; seul le sien attend sa photo */ })),
    choisi: ({ d, base }) => ['base', ...VISAGES_DEPART.map((_, k) => String(k))].find((id) => pareil(clesFace(f).map((k) => g(id, base)(d).r[k] ?? 0), clesFace(f).map((k) => d.r[k] ?? 0))) ?? '',
    ...(f === 'Yeux' && { cotes: ['Œil gauche', 'Œil droit'] as [string, string], teintes: ({ cote }) => [{ nom: 'Yeux', cles: cotes(cote, (s) => `yeux.${s}`) }] }),
    fins: () => [...fins(curseurs(f)), ...(entier ? [fin('traits'), fin('age', 'Âge'), ...fins(groupe('Asymétries'))] : [])] };
};
const NIVEAUX: [string, string][] = [['0', 'Sans'], ['0.35', 'Léger'], ['0.7', 'Net'], ['1', 'Marqué']];
const fard = (id: string, nom: string, cadre: Cadre, vue: Vue, force?: string): Rubrique => { const cle = `maquillage.${id}`; return { id, nom, cadre, vue, image: net, cles: () => [cle], images: () => [{ id: '', nom: 'Sans', fixe: `${id}-sans`, f: mettre([cle], null) }, ...O.get(cle)!.teintes!.map((c) => ({ id: c, nom: nomTeinte(c), fixe: `${id}-${c.slice(1)}`, f: mettre([cle], c) }))], choisi: ({ d }) => String(lire(d, cle) ?? ''), teintes: () => [{ nom, cles: [cle], vide: 'Sans' }], fins: ({ d }) => (force && lire(d, cle) ? [fin(force, 'Force')] : []) }; };
const zoneDe = (id: string): { cadre: Cadre; vue: Vue } => {
  const s = /_G$/.test(id) ? 'G' : 'D', k = s === 'G' ? 1 : -1, bras: E[] = ['veste', 'combinaison', 'haut', 'gants', 'montre', 'sac'];
  if (/^mollet/.test(id)) return { cadre: `zone-mollet_${s}`, vue: { plan: 'jambes', angle: k * 1.9, cache: ['combinaison', 'veste', 'bas', 'chaussettes', 'chaussureG', 'chaussureD'] } };
  if (/^cou/.test(id)) return { cadre: `zone-cou_${s}`, vue: { plan: 'visage', angle: k * 0.9, cache: ['chapeau', 'veste', 'combinaison', 'sac'] } };
  if (/^cic_sourcil/.test(id)) return { cadre: 'yeux', vue: VISAGE }; if (/^cic_joue/.test(id)) return { cadre: `zone-joue_${s}`, vue: { ...VISAGE, angle: k * 0.6 } }; if (/^cic/.test(id)) return { cadre: 'machoire', vue: VISAGE };
  return { cadre: /montagnes|bandes/.test(id) ? `zone-epaule_${s}` : `zone-bras_${s}`, vue: { plan: 'buste', angle: k * 1.1, cache: bras } };
};
const encres = (id: string, nom: string, genre: 'encre' | 'cicatrice', max: number): Rubrique => {
  const l = Object.entries(DECALQUES_HUMAIN as Record<string, { nom: string; genre: string }>).filter(([, q]) => q.genre === genre), z = zoneDe(l[0]![0]);
  return { id, nom, cadre: z.cadre, vue: z.vue, plusieurs: max, image: net, cles: () => ['marques'], choisi: ({ d }) => d.marques.map((m) => m.id), fins: () => [],
    images: ({ d }) => l.map(([k, q]) => ({ id: k, ...((m) => ({ nom: m[0]!, note: m[1] }))(q.nom.replace('Cicatrice, ', '').replace(/^./, (c) => c.toUpperCase()).split(', ')), fixe: `marque-${k}`, ...zoneDe(k), f: (p) => (d.marques.some((m) => m.id === k) ? { ...p, marques: p.marques.filter((m) => m.id !== k) } : p.marques.length >= max ? p : { ...p, marques: [...p.marques, { id: k, i: 0.9 }] }) })) };
};
const vueDe = (e: E): Vue => { const c = CADRE[e] ?? 'buste'; return { plan: PLAN[c] ?? 'buste', cache: CACHE[e] }; };
const champs = (e: E, cote: Cote): E[] => (e !== 'chaussureG' ? [e] : cote === 'deux' ? ['chaussureG', 'chaussureD'] : cote === 'G' ? ['chaussureG'] : ['chaussureD']);
/** Une pièce posée garde sa teinte et son motif ; une seconde teinte ne reste que s'il y a un motif. */
export const porter = (l: E[], q: Record<string, string> | null): F => (d) => { const tenue = { ...d.tenue }; for (const e of l) { if (!q) { delete tenue[e]; continue; } const h = { ...(tenue[e] ?? {}), ...q } as Record<string, unknown>; for (const c of Object.keys(h)) if (h[c] === '') delete h[c]; if (!h.m || h.m === 'uni') { delete h.c2; delete h.em; } tenue[e] = h as never; } return { ...d, tenue }; };
/** Un autre habit s'enfile dans sa matière et sa couleur à lui, comme sur son image ; celui qu'on porte garde ce qu'on lui a fait. */
export const enfiler = (l: E[], id: string): F => (d) => ({ ...d, tenue: { ...d.tenue, ...Object.fromEntries(l.map((e) => [e, d.tenue[e]?.id === id ? d.tenue[e] : { id }])) } as D['tenue'] });
/** Plusieurs motifs dans une même rubrique : chacun dit de quoi. */ const MOTIF_DE: Partial<Record<E, string>> = { haut: 'Motif du haut', veste: 'Motif de la veste', bas: 'Motif du bas', combinaison: 'Motif de la salopette', chaussettes: 'Motif des chaussettes', chaussureG: 'Motif des chaussures', gants: 'Motif des gants', lunettes: 'Motif des lunettes', chapeau: 'Motif du chapeau', montre: 'Motif de la montre', sac: 'Motif du sac' };
const NOM: Partial<Record<E, string>> = { combinaison: 'Salopette', chapeau: 'Chapeau', chaussureG: 'Modèle' };
const habit = (e: E): Rubrique[] => {
  const paire = e === 'chaussureG', c2 = paire ? { cotes: ['Pied gauche', 'Pied droit'] as [string, string] } : {}, cadre = CADRE[e] ?? 'buste', k = (c: Contexte, x: string) => champs(e, c.cote).map((q) => `tenue.${q}.${x}`), motif = (c: Contexte) => { const m = lire(c.d, k(c, 'm')[0]!); return !!m && m !== 'uni'; };
  const teintes = (c: Contexte): Teinte[] => (lire(c.d, k(c, 'id')[0]!) ? [{ nom: 'Tissu', cles: k(c, 'c'), vide: 'D’origine' }, ...(motif(c) ? [{ nom: 'Motif', cles: k(c, 'c2'), vide: 'D’origine' }] : [])] : []);
  const usure = (c: Contexte) => (lire(c.d, k(c, 'id')[0]!) ? [fin(`tenue.${champs(e, c.cote)[0]}.u`, 'Usure', k(c, 'u'))] : []);
  return [{ id: e, nom: NOM[e] ?? NOMS_EMPLACEMENTS[e], cadre, vue: vueDe(e), ...c2, cles: (c) => k(c, 'id'), images: (c) => [...(paire ? [] : [{ id: '', nom: 'Rien', f: porter([e], null), fixe: `${e}-rien` }]), /* sous une salopette seulement : porté seul, le jeu le change en t-shirt */ ...piecesPour(e).filter((p) => p.id !== 'tshirt_salopette' || c.d.tenue.combinaison?.id === 'salopette').map((p) => ({ id: p.id, nom: p.nom, f: enfiler(champs(e, c.cote), p.id), fixe: `${e}-${p.id}` }))], choisi: (c) => commun(c.d, k(c, 'id')), teintes, fins: usure },
    { id: `motif-${e}`, nom: MOTIF_DE[e] ?? 'Motif', cadre, vue: vueDe(e), ...c2, cles: (c) => k(c, 'm'), images: (c) => { const p = c.d.tenue[champs(e, c.cote)[0]!]; return [{ id: '', nom: 'D’origine', f: porter(champs(e, c.cote), { m: '' }), fixe: `motif-${e}-` }, ...choix(`tenue.${e}.m`).map((m) => ({ id: m.id, nom: m.nom, fixe: `motif-${e}-${m.id}`, f: porter(champs(e, c.cote), { m: m.id, ...(m.id !== 'uni' && !p?.c2 && { c2: contraste(p?.c) }) }) }))]; }, choisi: (c) => commun(c.d, k(c, 'm')), teintes, fins: (c) => [...(motif(c) ? [fin(`tenue.${champs(e, c.cote)[0]}.em`, 'Taille du motif', k(c, 'em'))] : []), ...usure(c)] }];
};
/** Un motif ne se propose que sur une pièce portée. */
export const porte = (r: Rubrique, c: Contexte) => !r.id.startsWith('motif-') || champs(r.id.slice(6) as E, c.cote).every((e) => !!c.d.tenue[e]);

const noms = (k: string): [string, string][] => choix(k).map((c) => [c.id, c.nom]), PREMIERS = ['taille', 'poids', 'muscle', 'traits', 'age', 'demarche'];
export const RUBRIQUES: Record<R, Rubrique[]> = {
  tenues: [{ id: 'tenue', nom: 'Tenues', cadre: 'corps', vue: { plan: 'pied' }, cles: () => Object.values(HABITS).flat().map((e) => `tenue.${e}.id`), images: ({ base, graine }) => [{ id: 'base', nom: 'La vôtre', f: (q) => ({ ...q, tenue: base.tenue }), fixe: 'corps-moyen', flou: true }, ...Array.from({ length: 10 }, (_, i): Image => ({ id: String(i), nom: `Tenue ${i + 1}`, f: (q) => ({ ...q, tenue: tenueDe(graine, i) }), fixe: `tenue-${graine}-${i}`, flou: graine >= TENUES_PRETES }))], choisi: ({ d, base, graine }) => (pareil(d.tenue, base.tenue) ? 'base' : String(Array.from({ length: 10 }, (_, i) => tenueDe(graine, i)).findIndex((q) => pareil(q, d.tenue)))) }],
  haut: HABITS.haut!.flatMap(habit), bas: HABITS.bas!.flatMap(habit), pieds: habit('chaussureG'), acces: HABITS.acces!.flatMap(habit),
  cheveux: [
    { id: 'cheveux', nom: 'Coupe', cadre: 'tete', vue: { plan: 'coiffure', angle: 0, cache: ['chapeau'] }, cles: () => ['cheveux.id'], images: () => noms('cheveux.id').map(([id, nom]) => ({ id, nom, f: coiffer(id), fixe: `cheveux-${id}` })), choisi: ({ d }) => d.cheveux.id, teintes: () => [{ nom: 'Cheveux', cles: ['cheveux.c'] }], fins: () => [fin('cheveux.gris')] },
    { id: 'barbe', nom: 'Barbe', cadre: 'tete', vue: { plan: 'coiffure', angle: 0, cache: ['chapeau'] }, cles: () => ['pilosite.id'], images: () => noms('pilosite.id').map(([id, nom]) => ({ id, nom, f: barber(id), fixe: `barbe-${id}` })), choisi: ({ d }) => d.pilosite.id, teintes: () => [{ nom: 'Barbe', cles: ['pilosite.c'] }], fins: () => [fin('pilosite.ombre')] }],
  visage: [partie('Visage', 0), partie('Yeux', 1),
    { id: 'sourcil', nom: 'Sourcils', cadre: 'yeux', vue: VISAGE, image: net, cotes: ['Sourcil gauche', 'Sourcil droit'], cles: ({ cote }) => cotes(cote, (s) => `sourcils.${s}.f`), images: ({ d, cote }) => noms('sourcils.g.f').map(([id, nom]) => ({ id, nom, fixe: `sourcil-${id}`, f: mettre(cotes(cote, (s) => `sourcils.${s}.f`), typeof d.sourcils.g.f === 'number' ? Number(id) : id) })), choisi: ({ d, cote }) => commun(d, cotes(cote, (s) => `sourcils.${s}.f`)), teintes: () => [{ nom: 'Sourcils', cles: ['sourcils.c'] }], fins: ({ cote }) => ['h', 'a'].map((x) => { const k = cotes(cote, (s) => `sourcils.${s}.${x}`); return fin(k[0]!, x === 'h' ? 'Hauteur' : 'Inclinaison', k); }) },
    simple('cils', 'Cils', 'yeux', VISAGE, 'cils', noms('cils'), { image: net }), partie('Nez', 2), partie('Bouche', 3),
    simple('dents', 'Dents', 'dents', { ...VISAGE, sourire: true }, 'dents', noms('dents'), { image: net, fins: () => [fin('dentsTeinte')] }),
    partie('Mâchoire et menton', 4), partie('Oreilles', 5), simple('humeur', 'Humeur', 'visage', VISAGE, 'humeur', noms('humeur'))],
  maquillage: [fard('levres', 'Lèvres', 'bouche', VISAGE, 'maquillage.levresI'), fard('paupieres', 'Paupières', 'yeux', VISAGE, 'maquillage.paupieresI'), simple('liner', 'Trait d’œil', 'yeux', VISAGE, 'maquillage.liner', NIVEAUX, { image: net, fins: () => [fin('maquillage.liner', 'Force')] }), simple('joues', 'Joues', 'visage', VISAGE, 'maquillage.joues', NIVEAUX, { fins: () => [fin('maquillage.joues', 'Force')] }), fard('ongles', 'Ongles', 'zone-main_D', { plan: 'pied', cache: ['gants'] })],
  tatouages: [encres('tatouage', 'Tatouages', 'encre', 8), encres('cicatrice', 'Cicatrices', 'cicatrice', 8)],
  corps: [
    { id: 'corps', nom: 'Silhouette', cadre: 'silhouette', vue: { plan: 'pied', cache: ['veste', 'combinaison', 'sac'] }, cles: () => ['poids', 'muscle'], images: () => CORPS.map(([id, nom]) => ({ id, nom, f: silhouette(id), fixe: `corps-${id}` })), choisi: ({ d }) => CORPS.find(([id]) => pareil(silhouette(id)(d), d))?.[0] ?? '', fins: () => { const l = groupe('Corps'); return fins([...PREMIERS.map((k) => O.get(k)!), ...l.filter((o) => !PREMIERS.includes(o.cle))]); } },
    { id: 'teint', nom: 'Peau', cadre: 'buste', vue: { plan: 'buste', cache: ['veste', 'combinaison', 'sac'] }, cles: () => ['peau.teint'], images: () => TEINTS.map((t, i) => ({ id: String(t), nom: PEAUX[i]!, f: teinter(String(t)), fixe: `teint-${i}` })), choisi: ({ d }) => String(d.peau.teint), fins: () => fins(groupe('Peau')) }],
};
/** Première arrivée : les tenues que chacun possède, rien d'autre. */
export const TENUE_DEPART: Rubrique = { id: 'depart', nom: 'Tenue', cadre: 'corps', vue: { plan: 'pied' }, cles: () => [], images: () => DEPARTS.map((t, i) => ({ id: String(i), nom: `Tenue ${i + 1}`, f: (q) => ({ ...q, tenue: structuredClone(t) }), fixe: `depart-${i}` })), choisi: ({ d }) => String(DEPARTS.findIndex((q) => pareil(q, d.tenue))) };
export const enlever = (l: E[] | undefined): F => sans(l ?? []);
/** Toutes les options qu'on atteint depuis la cabine. */
export function atteintes(base: D): Set<string> {
  const s = new Set<string>(), plein: D = structuredClone(base); for (const l of Object.values(HABITS)) for (const e of l!) for (const q of champs(e, 'deux')) plein.tenue[q] = { ...(plein.tenue[q] ?? { id: piecesPour(e)[0]!.id }), m: 'rayures', c2: '#ffffff' } as never; plein.maquillage = { ...plein.maquillage, levres: '#a03030', paupieres: '#305080' };
  for (const l of Object.values(RUBRIQUES)) for (const r of l) for (const cote of (r.cotes ? ['deux', 'G', 'D'] : ['deux']) as Cote[]) { const c: Contexte = { d: plein, base: plein, cote, graine: 0 }; for (const k of [...r.cles(c), ...(r.teintes?.(c) ?? []).flatMap((t) => t.cles), ...(r.fins?.(c) ?? []).flatMap((t) => t.cles)]) s.add(k); }
  return s;
}
