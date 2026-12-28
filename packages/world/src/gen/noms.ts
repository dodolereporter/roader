/** Noms français plausibles, composés à partir de la graine et de la case. Aucun nom n'est écrit pour un lieu particulier. */
import { graine } from './maths.ts';
import { rng } from '../noise.ts';
import type { Biome } from './biomes.ts';
import type { Site } from './atlas.ts';

const pris = <T>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
const DEBUT = ['Mont', 'Val', 'Roche', 'Ville', 'Beau', 'Clair', 'Haute', 'Font', 'Aubre', 'Chan', 'Mar', 'Sau', 'Bel', 'Ger', 'Lan', 'Ter', 'Vau', 'Cour', 'Bri', 'Esse', 'Cha', 'Lou', 'Pré', 'Séve', 'Orge', 'Mir', 'Cor', 'Ven', 'Arbo', 'Dour', 'Fre', 'Gri', 'Pla', 'Sor', 'Tre', 'Vigne'];
const MILIEU = ['', '', '', 'be', 'vi', 'mo', 'ra', 'li', 'na', 'ro', 'ce', 'ta', 'gue', 'lo', 'mi', 'se'];
const FIN = ['court', 'mont', 'ville', 'gnac', 'zac', 'lles', 'nay', 'rac', 'val', 'fort', 'brune', 'lieu', 'nges', 'vert', 'ture', 'bois', 'champ', 'gny', 'rande', 'terre', 'viers', 'zon', 'nac', 'celles', 'mière', 'sson', 'rive', 'pierre'];
const SAINTS = ['Aubin', 'Cernin', 'Donat', 'Elme', 'Ferréol', 'Gildas', 'Hilaire', 'Jory', 'Léger', 'Maixent', 'Nectaire', 'Oyen', 'Projet', 'Rambert', 'Savin', 'Thibéry', 'Urcize', 'Véran', 'Yrieix', 'Alban', 'Bonnet', 'Céré', 'Vallier'];
const SAINTES = ['Colombe', 'Énimie', 'Foy', 'Livrade', 'Maure', 'Radegonde', 'Suzanne', 'Orse', 'Eulalie'];
const SUITE: Record<Biome, string[]> = {
  haute: ['les-Cimes', 'sous-Neige', 'le-Haut', 'l’Aiguille'], montagne: ['les-Sapins', 'l’Alpe', 'la-Combe', 'en-Vallée'], bocage: ['les-Haies', 'le-Vert', 'aux-Pommes', 'la-Colline'], plaine: ['les-Blés', 'aux-Champs', 'la-Longue', 'les-Moulins', 'en-Plaine'], foret: ['sous-Bois', 'la-Forêt', 'les-Futaies', 'au-Cerf'],
  dunes: ['les-Sables', 'le-Puits', 'aux-Vents'], canyon: ['les-Ocres', 'la-Rouge', 'des-Causses', 'sur-Falaise'], saline: ['le-Sel', 'la-Blanche', 'les-Mirages'], steppe: ['le-Sec', 'les-Herbes', 'aux-Chevaux'], mediterranee: ['les-Pins', 'les-Oliviers', 'sur-Mer', 'la-Calanque'],
  falaises: ['le-Phare', 'sur-Falaise', 'l’Océan', 'aux-Embruns'], plages: ['les-Dunes', 'Plage', 'les-Bains', 'sur-Mer'], delta: ['les-Roseaux', 'l’Écluse', 'les-Digues', 'aux-Aigrettes', 'le-Marais'], volcan: ['les-Laves', 'la-Noire', 'le-Puy', 'sous-Cendre'], toundra: ['le-Froid', 'les-Neiges', 'la-Blanche', 'du-Nord'],
};
function racine(r: () => number): string {
  const a = pris(r, DEBUT), f = pris(r, FIN); let m = pris(r, MILIEU); if (a.length + m.length + f.length > 11) m = '';
  let n = a + m + f; n = n.replace(/([a-zé])\1\1/g, '$1$1').replace(/([aeé])([aeiou])/g, (t, x: string, y: string) => (x === 'e' ? y : t)); return n;
}
export function nomBourg(i: number, j: number, seed: number, biome: Biome, site: Site): string {
  const r = rng(graine(i, j, seed, 1)), k = r(); let n: string;
  if (k < 0.16) n = 'Saint-' + pris(r, SAINTS); else if (k < 0.23) n = 'Sainte-' + pris(r, SAINTES); else if (k < 0.31) n = pris(r, ['La ', 'Les ', 'Le ']).replace('Le ', 'Le ') + ''; else n = racine(r);
  if (n.endsWith(' ')) n = n === 'La ' ? 'La ' + pris(r, ['Roche', 'Chapelle', 'Ferté', 'Bastide', 'Garde', 'Fontaine', 'Verrerie', 'Combe']) + '-' + racine(r) : n === 'Les ' ? 'Les ' + pris(r, ['Aubrais', 'Granges', 'Essarts', 'Tilleuls', 'Ormes', 'Forges', 'Baraques', 'Trois-Ponts']) + '-de-' + racine(r) : 'Le ' + pris(r, ['Bourg', 'Mas', 'Pont', 'Plan', 'Fayet', 'Mesnil']) + '-' + racine(r);
  else if (r() < 0.42) n += '-' + (site === 'rive' && r() < 0.6 ? pris(r, ['du-Lac', 'les-Rives', 'sur-Rive', 'le-Port']) : site === 'confluence' && r() < 0.6 ? pris(r, ['les-Eaux', 'Deux-Rivières', 'le-Pont']) : site === 'col' && r() < 0.5 ? pris(r, ['le-Col', 'le-Pas']) : pris(r, SUITE[biome]));
  return n;
}
export function nomLac(i: number, j: number, seed: number): string { const r = rng(graine(i, j, seed, 2)), n = racine(r), k = r(); return k < 0.6 ? (/^[AEÉIOUH]/.test(n) ? 'Lac d’' : 'Lac de ') + n : k < 0.8 ? 'Lac ' + pris(r, ['Noir', 'Vert', 'Blanc', 'Bleu', 'du Milieu', 'des Truites', 'du Moine', 'aux Ours']) : 'Étang de ' + n; }
export function nomCol(i: number, j: number, seed: number): string { const r = rng(graine(i, j, seed, 3)); return 'Col ' + (r() < 0.5 ? 'de ' + racine(r) : pris(r, ['du Vent', 'des Moutons', 'de la Croix', 'du Loup', 'des Trois Bornes', 'de l’Épervier', 'du Facteur', 'des Rouliers', 'de la Brume', 'du Sabot'])); }
export function nomPiste(i: number, j: number, seed: number): string { const r = rng(graine(i, j, seed, 4)); return 'Piste ' + pris(r, ['des Caravanes', 'du Vent', 'des Trois Puits', 'du Mirage', 'des Bergers', 'du Sel', 'de l’Épervier', 'des Bornes blanches', 'du Méridien', 'des Loups', 'du Camion rouge', 'des Outardes', 'de la Soif', 'du Grand Vide', 'des Chasseurs', 'de l’Étoile']); }
export function nomRue(r: () => number): string { return pris(r, ['Rue', 'Rue', 'Ruelle', 'Chemin', 'Montée', 'Quai', 'Passage']) + ' ' + pris(r, ['du Lavoir', 'des Forges', 'de la Halle', 'du Four', 'des Tanneurs', 'du Puits', 'de l’École', 'des Tilleuls', 'du Pressoir', 'des Rouliers', 'de la Poste', 'du Moulin', 'des Remises', 'du Levant', 'des Glycines', 'du Canal']); }
export function nomAire(r: () => number): string { return 'Aire ' + pris(r, ['des Tilleuls', 'du Vieux Chêne', 'des Genêts', 'de la Source', 'des Bouleaux', 'du Grand Virage', 'des Hirondelles', 'de la Borne', 'des Noisetiers', 'du Calvaire', 'des Pèlerins', 'de la Prairie', 'du Cantonnier', 'des Mésanges']); }
export function nomMotel(r: () => number): string { return pris(r, ['Motel', 'Motel', 'Relais', 'Auberge']) + ' ' + pris(r, ['du Kilomètre', 'de l’Étape', 'du Voyageur', 'des Pins', 'du Soir', 'de la Bifurcation', 'du Dernier Virage', 'Bellevue', 'des Phares', 'de la Lune']); }
