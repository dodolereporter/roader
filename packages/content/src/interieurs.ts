/** Intérieurs des modèles du garage : ce qu'on traverse, ce qui porte, ce qui gêne. Relevés dans les modèles 3D, repère du jeu, origine au sol. */
import type { CleModele } from './modeles.ts';
/** Meuble d'origine, scellé. `plan` : on pose des objets dessus. */
export interface Fixe { nom: string; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; plan?: boolean }
export interface Interieur {
  sol: number; x0: number; x1: number; z0: number; z1: number; /** hauteur sous plafond selon l'écart à l'axe : [écart, hauteur] croissants */ toit: readonly (readonly [number, number])[];
  /** absente : on charge par-dessus les ridelles, on n'entre pas */ porte?: { side: 'droite' | 'arriere'; at: number; x?: number; w: number; h: number };
  fixes: readonly Fixe[]; /** parois droites où l'on fixe des objets, percées de ces vides */ murs?: readonly { cote: 'gauche' | 'droite'; z0: number; z1: number }[];
}
const deux = (f: Fixe): Fixe[] => [f, { ...f, x0: -f.x1, x1: -f.x0 }];
export const INTERIEURS: Partial<Record<CleModele, Interieur>> = {
  serre: { sol: 0.57, x0: -0.93, x1: 0.93, z0: -1.72, z1: 1.72, toit: [[0.3, 2.4], [0.6, 2.2], [0.93, 2.03]], porte: { side: 'arriere', at: 0, w: 0.72, h: 1.8 },
    fixes: [...deux({ nom: 'Le bac de culture', x0: -0.94, x1: -0.42, y0: 0.56, y1: 1.19, z0: -1.7, z1: 1.7, plan: true }), { nom: 'L’outillage', x0: -0.32, x1: 0.35, y0: 0.56, y1: 0.92, z0: 1.24, z1: 1.8 }] },
  sauna: { sol: 0.78, x0: -0.92, x1: 0.92, z0: -1.18, z1: 1.48, toit: [[0.2, 2.44], [0.42, 2.36], [0.62, 2.22], [0.92, 1.8]], porte: { side: 'arriere', at: 0, w: 0.68, h: 1.4 },
    fixes: [...deux({ nom: 'La banquette', x0: -0.93, x1: -0.36, y0: 0.77, y1: 1.215, z0: -0.62, z1: 1.5, plan: true }), { nom: 'Le poêle', x0: -0.27, x1: 0.27, y0: 0.77, y1: 1.6, z0: 0.93, z1: 1.5 }, { nom: 'Le seau', x0: -0.52, x1: -0.36, y0: 1.2, y1: 1.6, z0: -0.45, z1: 0.02 }] },
  chambre: { sol: 0.75, x0: -0.98, x1: 0.98, z0: -2.15, z1: 2.15, toit: [[0.98, 2.6]], porte: { side: 'arriere', at: 0, x: 0.57, w: 0.68, h: 1.85 }, murs: [{ cote: 'droite', z0: -1.45, z1: 1.1 }],
    fixes: [{ nom: 'Le lit', x0: -0.99, x1: 0.99, y0: 0.74, y1: 1.365, z0: 0.68, z1: 1.76, plan: true }, { nom: 'La tête de lit', x0: -0.99, x1: 0.99, y0: 0.74, y1: 1.5, z0: 1.76, z1: 2.2 }, { nom: 'Le bureau', x0: -0.99, x1: -0.53, y0: 0.74, y1: 1.495, z0: -1.5, z1: -0.35, plan: true }, { nom: 'Le siège du bureau', x0: -0.53, x1: -0.25, y0: 0.74, y1: 1.21, z0: -1.15, z1: -0.7 }] },
  goutte: { sol: 0.595, x0: -0.62, x1: 0.62, z0: -0.7, z1: 0.86, toit: [[0.62, 1.42]], porte: { side: 'droite', at: 0.5, w: 0.7, h: 0.8 },
    fixes: deux({ nom: 'Le passage de roue', x0: -0.68, x1: -0.44, y0: 0.59, y1: 0.76, z0: -0.5, z1: 0.06 }) },
  pickup: { sol: 0.715, x0: -0.56, x1: 0.56, z0: -2.38, z1: -0.62, toit: [[0.56, 2.3]], fixes: deux({ nom: 'Le passage de roue', x0: -0.6, x1: -0.44, y0: 0.7, y1: 0.95, z0: -1.75, z1: -0.9 }) },
  camion: { sol: 0.99, x0: -0.98, x1: 0.98, z0: -3.02, z1: -0.23, toit: [[0.98, 2.74]], porte: { side: 'arriere', at: 0, w: 1.86, h: 1.74 }, murs: [], fixes: [] },
};
export const hautA = (t: Interieur['toit'], x: number): number => { const a = Math.abs(x); if (a <= t[0]![0]) return t[0]![1]; for (let i = 1; i < t.length; i++) { const [x1, y1] = t[i]!, [x0, y0] = t[i - 1]!; if (a <= x1) return y0 + (y1 - y0) * (a - x0) / (x1 - x0); } return t[t.length - 1]![1]; };
