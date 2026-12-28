/** D'où regarder chaque partie d'un véhicule : le même angle pour l'atelier et pour les photos de pièces. */
import { fixationsDe, layoutOf, type ModuleSpec } from '@roader/content';
import type { Vise } from '../ui/store.ts';
/** Hauteur et avancée du point visé, angle depuis l'avant, recul, et hauteur de l'œil au-dessus. */
export function viser(q: Vise, s: ModuleSpec): { y: number; z: number; a: number; r: number; up: number } | null {
  const l = s.len / 2, roue = layoutOf(s).wheels[0];
  switch (q) {
    case 'dessous': return { y: 0.4, z: 0.1, a: 0.1, r: 2.5, up: -1.3 }; case 'arriere': return { y: 1.1, z: -l + 0.3, a: 2.45, r: 3.9, up: 0.5 };
    case 'capot': return { y: 1.05, z: l - 0.6, a: 0.5, r: 2.7, up: 1.1 }; case 'moteur': return { y: 0.95, z: l - 0.75, a: 0.42, r: 2.3, up: 1.25 }; case 'pareChocs': return { y: 0.65, z: l, a: 0.45, r: 2.6, up: 0.4 };
    case 'pareChocsAR': return { y: 0.7, z: -l, a: 2.65, r: 2.6, up: 0.4 }; case 'galerie': return { y: s.hei + 0.1, z: -0.3, a: 0.85, r: 4.2, up: 1.2 }; case 'phares': return { y: fixationsDe(s).phares[1], z: l, a: 0.3, r: 1.9, up: 0.2 };
    case 'aileG': case 'aileD': return { y: 0.85, z: l - 0.75, a: 0.95, r: 2.9, up: 0.45 }; case 'roues': return { y: 0.42, z: roue?.z ?? 0, a: 1.15, r: 2.7, up: 0.35 }; case 'porteG': case 'porteD': return { y: 1.1, z: l - 1.6, a: 1.35, r: 3.2, up: 0.3 };
    case 'siege': return { y: 1.25, z: l - 1.7, a: 1.15, r: 2.4, up: 0.35 }; case 'toit': return { y: s.hei, z: 0, a: 0.8, r: 4.6, up: 1.5 }; case 'porte': case 'interieur': return { y: 1.3, z: layoutOf(s).door?.at ?? 0, a: 1.4, r: 3.3, up: 0.2 }; default: return null;
  }
}
