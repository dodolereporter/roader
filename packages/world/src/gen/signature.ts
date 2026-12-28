/**
 * Signature d'un bourg : site, plan, activité, matériaux, silhouette repère, histoire et, rarement, une anomalie.
 * Activité et repère diffèrent toujours de ceux des bourgs voisins (trois cantons à la ronde) : le plus prioritaire choisit d'abord.
 */
import { hash2 } from '../noise.ts';
import { noteSite, type Atlas, type Site } from './atlas.ts';
import { FICHES, type Biome } from './biomes.ts';
import { Cache } from './maths.ts';
import type { Mat } from '../statics.ts';

export type Plan = 'anneaux' | 'peigne' | 'étoile' | 'rue longue' | 'terrasses' | 'îlots';
export interface Signature { site: Site; plan: Plan; activite: string; repere: string; histoire: string; anomalie: string | null; murs: Mat[]; toit: 'tuile' | 'tole' | 'ardoise' | 'chaume' | 'terrasse'; biome: Biome; etages: number; densite: number }
type Choix = [string, string]; // libellé, affinités (biomes et sites) ; un « ! » final exige l'une des affinités
const ACTIVITES: Choix[] = [['scierie', 'haute montagne toundra'], ['laiterie d’alpage', 'haute montagne !'], ['ateliers de ferronnerie', 'volcan canyon dunes'], ['carrière d’ocre', 'canyon dunes !'], ['treuils de fret', 'canyon dunes !'], ['conserverie', 'littoral !'], ['chantier naval', 'rive littoral !'], ['salines', 'plages falaises mediterranee delta !'], ['minoterie', 'plaine bocage steppe'], ['marché aux machines', 'plaine bocage steppe carrefour'], ['silos coopératifs', 'plaine bocage steppe'], ['thermes', 'volcan toundra !'], ['verrerie de basalte', 'volcan !'], ['pêche sous la glace', 'rive !'], ['station météo', 'toundra col'], ['vannerie de roseau', 'delta !'], ['éclusiers', 'delta confluence !'], ['batellerie', 'rive confluence delta !'], ['papeterie', 'confluence gué haute montagne'], ['relais de rouliers', 'carrefour col abri'], ['tannerie', 'gué confluence'], ['horlogerie', 'haute montagne toundra'], ['poterie', 'canyon dunes plaine bocage steppe gué'], ['cinéma de plein air', 'carrefour abri plages falaises mediterranee'], ['récupération et casse', 'abri carrefour'], ['ruchers', 'plaine bocage steppe haute montagne'], ['récolte du sel', 'saline !'], ['caravansérail', 'dunes steppe !'], ['bûcheronnage', 'foret montagne !'], ['huilerie', 'mediterranee !'], ['élevage de chevaux', 'steppe bocage'], ['école de voile', 'plages mediterranee !'], ['cidrerie', 'bocage'], ['observatoire', 'saline haute dunes'], ['secours en montagne', 'haute !']];
const REPERES: Choix[] = [['clocher à bulbe', 'haute montagne'], ['clocher carré', 'plaine bocage steppe abri'], ['beffroi', 'carrefour plaine bocage steppe'], ['silo peint', 'plaine bocage steppe'], ['château d’eau', 'plaine bocage steppe canyon dunes abri'], ['phare', 'littoral !'], ['grue de quai', 'rive littoral !'], ['cheminée d’usine', 'volcan confluence'], ['tour radio', 'toundra col'], ['moulin', 'delta plaine bocage steppe gué'], ['halle à charpente', 'carrefour abri gué'], ['tour de guet', 'col canyon dunes'], ['pylône de téléphérique', 'haute montagne canyon dunes'], ['serre géante', 'volcan delta'], ['éolienne ancienne', 'toundra plaine bocage steppe plages falaises mediterranee'], ['arche de pierre', 'canyon dunes volcan'], ['horloge de gare', 'carrefour confluence'], ['minaret d’eau', 'dunes !'], ['tour à sel', 'saline !'], ['tour génoise', 'mediterranee !'], ['mirador de garde forestier', 'foret !']];
const HISTOIRES = ['a déplacé ses maisons lors de la mise en eau du barrage', 'vivait d’une ligne de chemin de fer aujourd’hui déposée', 'a été reconstruit après l’incendie de la grande halle', 'fut une frontière pendant neuf ans', 'a gagné son quai pierre par pierre', 'servait d’étape aux convois de sel', 'a hébergé une course de côte légendaire', 'est né d’un camp de bâtisseurs de tunnel', 'gardait le seul pont de la vallée', 'exportait ses fenêtres dans tout le continent', 'a élu un âne maire suppléant', 'abritait une école de conduite sur glace', 'a survécu à trois crues, repères gravés à l’appui', 'fabriquait des caravanes en bois', 'a troqué son marché contre un cinéma'];
const ANOMALIES = ['toutes les horloges avancent de onze minutes', 'une caravane est encastrée au premier étage', 'les panneaux sont écrits à l’envers', 'un bus dort dans le lavoir', 'les toits sont peints en damier', 'une statue porte une ceinture de sécurité', 'le clocher penche nettement', 'un rond-point entoure une seule chaise', 'les lampes sont toutes bleues', 'une piste de quilles traverse la place'];
const PLANS: Record<Plan, string> = { anneaux: 'carrefour abri plaine bocage steppe', peigne: 'rive littoral delta', étoile: 'carrefour col', 'rue longue': 'gué col toundra canyon dunes saline steppe', terrasses: 'rive haute montagne volcan canyon mediterranee', îlots: 'confluence plaine bocage plages falaises' };
const MURS: Record<Biome, Mat[][]> = {
  haute: [['bois', 'pierre'], ['pierre', 'creme']], montagne: [['creme', 'bois', 'pierre'], ['creme', 'ocre', 'pierre']], bocage: [['creme', 'pierre'], ['ocre', 'creme', 'bois']], plaine: [['creme', 'ocre', 'rose'], ['pierre', 'creme'], ['ocre', 'bois', 'creme']], foret: [['bois', 'pierre'], ['bois', 'vert']],
  dunes: [['ocre', 'creme'], ['blanc', 'ocre']], canyon: [['ocre', 'rose', 'pierre'], ['ocre', 'pierre']], saline: [['blanc', 'tole'], ['blanc', 'bois']], steppe: [['ocre', 'creme'], ['bois', 'ocre']], mediterranee: [['rose', 'ocre', 'creme'], ['blanc', 'rose'], ['ocre', 'pierre']],
  falaises: [['pierre', 'blanc'], ['pierre']], plages: [['blanc', 'creme', 'bois'], ['blanc', 'bois'], ['creme', 'rose', 'blanc']], delta: [['bois', 'vert', 'blanc'], ['bois', 'creme']], volcan: [['pierre', 'creme'], ['pierre', 'rouge', 'bois']], toundra: [['rouge', 'bois', 'blanc'], ['bois', 'pierre'], ['rouge', 'ocre', 'blanc']],
};
const TOITS: Record<Biome, Signature['toit'][]> = { haute: ['ardoise'], montagne: ['ardoise', 'tuile'], bocage: ['ardoise', 'tuile', 'chaume'], plaine: ['tuile', 'tuile', 'tole'], foret: ['tole', 'ardoise'], dunes: ['terrasse'], canyon: ['tuile', 'terrasse'], saline: ['tole', 'terrasse'], steppe: ['tole', 'tuile'], mediterranee: ['tuile'], falaises: ['ardoise'], plages: ['ardoise', 'tuile'], delta: ['chaume', 'tole'], volcan: ['ardoise', 'tole'], toundra: ['tole', 'ardoise'] };
export const PORTEE_SIGNATURE = 3;

export class Signatures {
  private c = new Cache<Signature>(4000); private A: Atlas;
  constructor(A: Atlas) { this.A = A; }
  private prio(i: number, j: number) { return hash2(i, j, this.A.seed + 1201); }
  de(i: number, j: number): Signature {
    return this.c.get(i + ',' + j, () => {
      const A = this.A, s = A.seed, rang = A.rang(i, j), cen = A.centre(i, j), biome = A.biome(cen[0], cen[1]), site = noteSite(A, i, j).site, h = (k: number) => hash2(i, j, s + 1210 + k), p = this.prio(i, j);
      const prisA = new Set<string>(), prisR = new Set<string>();
      for (let b = -PORTEE_SIGNATURE; b <= PORTEE_SIGNATURE; b++) for (let a = -PORTEE_SIGNATURE; a <= PORTEE_SIGNATURE; a++) if ((a || b) && A.rang(i + a, j + b) === rang && rang === 'bourg' && this.prio(i + a, j + b) > p) { const v = this.de(i + a, j + b); prisA.add(v.activite); prisR.add(v.repere); }
      const choisir = (l: Choix[], k: number, pris: Set<string>) => { let b = '', bs = -1; l.forEach(([n, af], q) => { if (pris.has(n) || (af.endsWith('!') && !af.includes(biome) && !af.includes(site))) return; const v = h(k + q) + (af.includes(biome) ? 0.36 : 0) + (af.includes(site) ? 0.24 : 0); if (v > bs) { bs = v; b = n; } }); return b; };
      const plan = choisir(Object.entries(PLANS), 100, new Set()) as Plan, mu = MURS[biome], to = TOITS[biome];
      return { site, plan, biome, activite: choisir(ACTIVITES, 20, prisA), repere: choisir(REPERES, 60, prisR), histoire: HISTOIRES[Math.floor(h(1) * HISTOIRES.length)]!, anomalie: h(2) < 0.13 ? ANOMALIES[Math.floor(h(3) * ANOMALIES.length)]! : null,
        murs: mu[Math.floor(h(4) * mu.length)]!, toit: to[Math.floor(h(5) * to.length)]!, etages: 1 + Math.floor(h(6) * 3), densite: (0.55 + h(7) * 0.45) * FICHES[biome].bourg.densite };
    });
  }
}
