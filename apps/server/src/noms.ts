/** Noms donnés d'office aux véhicules : deux voyageurs ne partent jamais avec le même, on ne confond pas son fourgon avec celui du voisin. */
import type { ModuleKind } from '@roader/content';
const VOITURE = ['L’Increvable', 'Le Têtu', 'La Tortue', 'Le Vaillant', 'La Bourrique', 'Le Grondeur', 'La Mule', 'Le Vieux Loup', 'La Marmotte', 'Le Bon Gros', 'La Sauterelle', 'Le Tousseux', 'La Patience', 'Le Hibou', 'La Débrouille', 'Le Cabossé', 'La Vagabonde', 'Le Rouspéteur', 'La Biscotte', 'Le Marcheur', 'La Grenouille', 'Le Bourdon', 'La Cadette', 'Le Dormeur', 'La Fidèle', 'Le Sanglier', 'La Pie', 'Le Trimardeur', 'La Bouilloire', 'Le Brave', 'La Fugueuse', 'Le Blaireau'];
const CAISSE = ['La Bosselée', 'La Coquille', 'La Roulotte', 'Le Nid', 'La Cabane', 'Le Cocon', 'La Noisette', 'La Guérite', 'Le Refuge', 'La Bonbonnière', 'La Veilleuse', 'Le Terrier', 'La Boîte à thé', 'La Dormeuse', 'Le Grenier', 'La Lanterne', 'La Cagna', 'Le Pigeonnier', 'La Couette', 'La Ritournelle', 'Le Bivouac', 'La Paillote', 'La Valise', 'Le Perchoir'];
const AUTRES: Partial<Record<ModuleKind, string[]>> = { plateau: ['Le Plateau', 'La Planche', 'Le Radeau', 'La Civière', 'Le Porteur', 'La Table'], cuisine: ['La Cuisine', 'La Marmite', 'La Popote', 'Le Fourneau', 'La Cocotte', 'Le Bouillon'], atelier: ['L’Atelier', 'L’Établi', 'La Forge', 'Le Bricoleur', 'La Boîte à outils', 'Le Dépanneur'], terrasse: ['La Terrasse', 'La Véranda', 'Le Balcon', 'La Tonnelle', 'Le Perron', 'La Guinguette'] };
const SUITES = ['du matin', 'du soir', 'des cols', 'du lac', 'des bois', 'de la côte', 'du détour', 'sans phare', 'des grands jours', 'du dimanche', 'à trois vitesses', 'des pluies', 'du bout du monde', 'de minuit', 'des chemins', 'de la Saint-Jean'];
/** Premier nom libre à partir du rang `n`. `pris` : tous les noms en service. */
export function nomLibre(kind: ModuleKind, n: number, pris: ReadonlySet<string>): string {
  const l = kind === 'utilitaire' ? VOITURE : kind === 'caravane' ? CAISSE : AUTRES[kind] ?? CAISSE, L = l.length, a = Math.abs(Math.trunc(n));
  for (let i = 0; i < L; i++) { const s = l[(a + i) % L]!; if (!pris.has(s)) return s; }
  for (let i = 0; i < L * SUITES.length; i++) { const k = (a + i) % (L * SUITES.length), s = `${l[k % L]!} ${SUITES[Math.floor(k / L)]!}`; if (!pris.has(s)) return s; }
  for (let i = 2; ; i++) { const s = `${l[a % L]!} ${i}`; if (!pris.has(s)) return s; }
}
