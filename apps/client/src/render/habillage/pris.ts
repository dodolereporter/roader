/** Lien entre le décor et les objets : qui sait faire un exemplaire à part d'un modèle d'habillage. Vide tant que le décor n'est pas là. */
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
export const atelierDecor: { faire: ((cle: string, teinte: string | null, dedans: boolean) => Promise<Mesh | null>) | null } = { faire: null };
