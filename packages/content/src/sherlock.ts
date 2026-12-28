/** Sherlock, trouvaille cachée : tenues, collection et place sur une planche de bord. Rien ne l'annonce avant la première découverte. */
import { montageHabitacle } from './habitacle.ts';
import type { ModuleSpec, Vec3 } from './index.ts';

export const TENUES = ['base', 'hiver', 'valise', 'lanterne', 'parapluie'] as const;
export type Tenue = (typeof TENUES)[number];
export const TENUE_LABEL: Record<Tenue, string> = { base: 'À la loupe', hiver: 'Écharpe de laine', valise: 'Grand voyageur', lanterne: 'Veilleur de nuit', parapluie: 'Jour d’averse' };
/** `vus` : cachettes déjà vidées par ce joueur ; `tenues` : exemplaires reçus. Absent tant que rien n'est trouvé. */
export interface CollectionSherlock { vus: string[]; tenues: Tenue[] }
/** Tenue qui attend ce joueur dans une cachette. `null` : il les a toutes. Même réponse des deux côtés, et pour chacun la sienne. */
export function tenueCachee(id: string, froid: boolean, c?: CollectionSherlock): Tenue | null {
  const a = c?.tenues ?? []; if (froid && !a.includes('hiver')) return 'hiver'; if (!a.includes('base')) return 'base';
  const l = TENUES.filter((t) => t !== 'hiver' && !a.includes(t)); if (!l.length) return null; let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return l[h % l.length]!;
}
/** Dessus de la planche de bord, repère du module, pour la carrosserie de base : le client suit la forme réelle. Les creux laissent le navigateur et le canard. */
export const PLANCHE = { y: 1.292, z: 0.885, places: [[0.22, 0.33], [0.6, 0.7]] as const };
/** Crochets du rétroviseur central : le point est celui de l'attache, pas du dessous de l'objet. */
export const CROCHETS = { y: 1.6, z: 0.8, x: [-0.045, 0.045] } as const;
/** Où l'objet se met à l'avant d'une voiture : sur la planche, pendu au rétroviseur, ou nulle part. */
export const posteBord = (def: string): 'planche' | 'retro' | null => { if (def === 'sherlock') return 'planche'; const q = montageHabitacle(def)?.poste; return q === 'planche' || q === 'retro' ? q : null; };
/** Vrai si l'objet est à sa place à l'avant d'une voiture : planche de bord, ou crochet du rétroviseur. */
export function surPlanche(kind: ModuleSpec['kind'], def: string, p: Vec3): boolean {
  if (kind !== 'utilitaire') return false; const q = posteBord(def); if (q === 'retro') return Math.abs(p[1] - CROCHETS.y) < 0.005 && Math.abs(p[2] - CROCHETS.z) < 0.005 && CROCHETS.x.some((x) => Math.abs(x - p[0]) < 0.001);
  return q === 'planche' && Math.abs(p[1] - PLANCHE.y) < 0.005 && Math.abs(p[2] - PLANCHE.z) < 0.03 && PLANCHE.places.some(([a, b]) => p[0] > a - 0.001 && p[0] < b + 0.001);
}
/** Deux objets à l'avant se gênent : même étage, trop proches. */
export const gene = (a: Vec3, b: Vec3) => Math.abs(a[1] - b[1]) < 0.05 && Math.abs(a[0] - b[0]) < (Math.abs(a[1] - CROCHETS.y) < 0.05 ? 0.04 : 0.15);
/** Place de la planche la plus proche de l'abscisse visée ; un crochet du rétroviseur pour ce qui pend. */
export const placePlanche = (x: number, def = 'sherlock'): Vec3 => { if (posteBord(def) === 'retro') return [x < 0 ? CROCHETS.x[0] : CROCHETS.x[1], CROCHETS.y, CROCHETS.z]; let b: number = PLANCHE.places[0][0]; for (const [a, c] of PLANCHE.places) { const q = Math.min(c, Math.max(a, x)); if (Math.abs(q - x) < Math.abs(b - x)) b = q; } return [b, PLANCHE.y, PLANCHE.z]; };
