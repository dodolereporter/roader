/**
 * Couche 1. Quinze biomes et leurs fiches : relief, routes, bourgs, végétation, sol, météo. Tout ce qu'un consommateur doit
 * savoir d'un biome est ici. Regs, mesas et canyons sont réunis dans `canyon` (un seul désert de pierre) ; steppe et savane sèche
 * dans `steppe` ; collines et bocage dans `bocage` ; plages basses et îles dans `plages`.
 */
/** Maille de l'atlas et taille moyenne d'un canton, en mètres. */
export const R = 4096;
export const BIOMES = ['haute', 'montagne', 'bocage', 'plaine', 'foret', 'dunes', 'canyon', 'saline', 'steppe', 'mediterranee', 'falaises', 'plages', 'delta', 'volcan', 'toundra'] as const;
export type Biome = (typeof BIOMES)[number];
export const NB = BIOMES.length;
export const indice = (b: Biome) => BIOMES.indexOf(b);

export interface Fiche {
  label: string; /** couleur moyenne du sol, 0..255 */ teinte: [number, number, number]; /** famille de sol pour les matières */ sol: 'herbe' | 'sable' | 'roche' | 'sel' | 'terre' | 'neige' | 'cendre' | 'vase' | 'aiguilles';
  /** amplitude des massifs, du détail (m) */ big: number; det: number; /** largeur des vallées */ val: number; /** hauteur des plateaux et mesas */ lift: number; strates: number; dune: number; falaise: number; /** irrégularité des fonds de vallée */ onde: number;
  /** probabilité de lac à un nœud */ lac: number;
  route: { /** rayon de courbure recherché : lignes droites ou lacets */ rayon: number; /** attrait de la pente douce */ rigueur: number; /** détour toléré avant d'ouvrir une route directe entre deux lieux : 1,5 = réseau dense, 5 = presque un arbre */ detour: number; /** part des sites desservis, 0..1 */ desserte: number; /** sinuosité des petites routes, 0..1 */ sinue: number };
  bourg: { /** bonus de la note de site */ note: number; /** part des hameaux gardés */ hameaux: number; /** densité bâtie */ densite: number };
  vegetation: { arbres: number; /** part de buissons, puis de feuillus parmi le reste */ buissons: number; feuillus: number };
  meteo: { pluie: number; brume: number; neige: number; vent: number; poussiere: number; orage: number };
}
type R6 = [number, number, number, number, number, number];
const f = (label: string, teinte: [number, number, number], sol: Fiche['sol'], re: { big: number; det: number; val: number; lift?: number; strates?: number; dune?: number; falaise?: number; onde: number }, lac: number, rayon: number, rigueur: number, b: [number, number, number], v: [number, number, number], m: R6): Fiche =>
  ({ label, teinte, sol, lift: 0, strates: 0, dune: 0, falaise: 0, ...re, lac, route: { rayon, rigueur, detour: 2, desserte: 1, sinue: 0 }, bourg: { note: b[0], hameaux: b[1], densite: b[2] }, vegetation: { arbres: v[0], buissons: v[1], feuillus: v[2] }, meteo: { pluie: m[0], brume: m[1], neige: m[2], vent: m[3], poussiere: m[4], orage: m[5] } });
export const FICHES: Record<Biome, Fiche> = {
  haute: f('Haute montagne', [146, 148, 146], 'roche', { big: 2500, det: 34, val: 940, onde: 1 }, 0.5, 31, 1.3, [-0.6, 0.35, 0.7], [0.42, 0.2, 0.05], [0.4, 0.3, 0.8, 0.7, 0, 0.3]),
  montagne: f('Moyenne montagne boisée', [104, 134, 86], 'aiguilles', { big: 720, det: 26, val: 800, onde: 1 }, 0.6, 31, 1.1, [0, 0.8, 0.85], [1, 0.16, 0.35], [0.5, 0.4, 0.3, 0.4, 0, 0.4]),
  bocage: f('Collines et bocage', [142, 176, 96], 'herbe', { big: 120, det: 9, val: 460, onde: 0.7 }, 0.35, 45, 1, [0.35, 1, 1], [0.42, 0.4, 0.95], [0.5, 0.3, 0.1, 0.3, 0, 0.3]),
  plaine: f('Grande plaine', [198, 200, 112], 'terre', { big: 5, det: 1, val: 320, onde: 0.1 }, 0.14, 150, 1, [0.2, 0.75, 0.95], [0.07, 0.4, 1], [0.35, 0.2, 0.15, 0.5, 0.1, 0.7]),
  foret: f('Forêt profonde', [66, 104, 62], 'aiguilles', { big: 170, det: 12, val: 520, onde: 0.8 }, 0.45, 40, 1, [-0.1, 0.5, 0.8], [1.45, 0.12, 0.55], [0.7, 0.6, 0.15, 0.1, 0, 0.3]),
  dunes: f('Désert de sable', [228, 190, 122], 'sable', { big: 14, det: 1.4, val: 260, dune: 1, onde: 0.35 }, 0.05, 140, 0.8, [-0.5, 0.2, 0.8], [0.015, 0.9, 1], [0.01, 0, 0, 0.7, 0.8, 0.03]),
  canyon: f('Désert de pierre', [206, 128, 80], 'roche', { big: 46, det: 6, val: 330, lift: 170, strates: 1, onde: 0.6 }, 0.12, 50, 1, [-0.2, 0.4, 0.85], [0.09, 0.9, 0.5], [0.05, 0, 0.05, 0.6, 0.5, 0.25]),
  saline: f('Salines', [236, 232, 222], 'sel', { big: 0, det: 0.15, val: 240, onde: 0 }, 0.3, 300, 0.8, [-0.7, 0.15, 0.6], [0, 1, 0], [0.02, 0.05, 0, 0.6, 0.4, 0.1]),
  steppe: f('Steppe et savane sèche', [204, 178, 104], 'terre', { big: 58, det: 4, val: 420, onde: 0.5 }, 0.12, 110, 1, [-0.1, 0.5, 0.85], [0.1, 0.62, 1], [0.12, 0.05, 0.05, 0.6, 0.4, 0.5]),
  mediterranee: f('Côte méditerranéenne', [186, 176, 116], 'terre', { big: 260, det: 12, val: 460, falaise: 14, onde: 0.8 }, 0.2, 31, 1, [0.5, 1, 1.05], [0.42, 0.6, 0.3], [0.15, 0.1, 0, 0.4, 0.05, 0.25]),
  falaises: f('Falaises océaniques', [130, 166, 98], 'herbe', { big: 60, det: 7, val: 420, falaise: 64, onde: 0.6 }, 0.25, 45, 1, [0.4, 0.9, 0.95], [0.1, 0.7, 0.5], [0.6, 0.6, 0.05, 0.9, 0, 0.2]),
  plages: f('Plages et îles', [226, 212, 158], 'sable', { big: 14, det: 2.5, val: 380, dune: 0.22, onde: 0.25 }, 0.3, 80, 1, [0.5, 0.9, 1], [0.34, 0.45, 0.1], [0.3, 0.35, 0, 0.7, 0, 0.2]),
  delta: f('Delta et marais', [112, 150, 104], 'vase', { big: 1.5, det: 0.8, val: 260, onde: 0.04 }, 0.6, 90, 1, [0.3, 0.8, 0.8], [0.32, 0.82, 0.9], [0.45, 0.75, 0.02, 0.3, 0, 0.3]),
  volcan: f('Volcans', [92, 82, 82], 'cendre', { big: 210, det: 16, val: 540, lift: 14, onde: 1 }, 0.4, 35, 1.1, [-0.2, 0.55, 0.8], [0.3, 0.45, 0.35], [0.4, 0.4, 0.2, 0.5, 0.2, 0.3]),
  toundra: f('Toundra et grand nord', [206, 214, 216], 'neige', { big: 130, det: 8, val: 620, onde: 0.8 }, 0.62, 70, 1, [-0.1, 0.5, 0.75], [0.16, 0.6, 0.05], [0.2, 0.35, 0.9, 0.7, 0, 0.02]),
};
const RESEAU: Record<Biome, [number, number, number]> = { haute: [3.4, 0.35, 0.3], montagne: [2.5, 0.7, 0.5], bocage: [1.25, 1, 1], plaine: [2, 0.6, 0.12], foret: [2.7, 0.45, 0.7], dunes: [4.5, 0.16, 0], canyon: [3.2, 0.32, 0.3], saline: [5, 0.12, 0], steppe: [3, 0.32, 0.1], mediterranee: [1.7, 1, 0.7], falaises: [1.8, 0.85, 0.6], plages: [1.9, 0.85, 0.4], delta: [2.1, 0.6, 0.5], volcan: [2.6, 0.5, 0.5], toundra: [4, 0.22, 0.2] };
for (const b of BIOMES) { const r = FICHES[b].route; [r.detour, r.desserte, r.sinue] = RESEAU[b]; }
export const BIOME_LABEL = Object.fromEntries(BIOMES.map((b) => [b, FICHES[b].label])) as Record<Biome, string>;
