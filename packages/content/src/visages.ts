/** Douze visages de départ, écrits à la main pour ne pas se ressembler : âge, os, nez, mâchoire, peau, regard. */
import type { DonneesHumain, ReglageHumain } from './humain.ts';

export type VisageDepart = Pick<DonneesHumain, 'age' | 'traits' | 'morpho' | 'peau' | 'yeux' | 'cils' | 'humeur'> & { /** forme, hauteur et angle des sourcils */ sourcil: readonly [number, number, number]; r: Partial<Record<ReglageHumain, number>> };
const peau = (teint: number, sousTon: number, rougeur: number, taches: number, grains: number, rides: number, relief: number): DonneesHumain['peau'] => ({ teint, sousTon, rougeur, taches, grains, rides, relief }), yeux = (c: string) => ({ g: c, d: c });
export const VISAGES_DEPART: readonly VisageDepart[] = [
  // vieux marin : long, creusé, nez busqué
  { age: 0.9, traits: 0.95, morpho: [0.05, 0.9, 0.05], peau: peau(0.24, 0.2, 0.5, 0, 0.4, 1, 0.9), yeux: yeux('#6f8fa6'), cils: 1, humeur: 'reveur', sourcil: [7, -0.3, -0.2], r: { ovale: 0.7, teteHaute: 0.3, jouesCreuses: 0.9, nezLong: 0.8, nezBosse: 1, nezSaillant: 0.8, arcadeSaillie: 0.6, yeuxEnfonces: 0.7, poches: 1, sillons: 1, levreHaut: -0.9, levreBas: -0.6, oreilles: 0.7, lobes: 0.7, visageAge: 0.6 } },
  // jeune, tout en rondeurs, taches de rousseur
  { age: 0.02, traits: 0.12, morpho: [0.02, 0.95, 0.03], peau: peau(0.05, -0.4, 0.55, 0.95, 0.2, 0, 0.3), yeux: yeux('#5f8f63'), cils: 3, humeur: 'souriant', sourcil: [3, 0.3, 0.1], r: { rond: 0.9, joues: 0.9, visageGras: 0.5, nezLong: -0.8, nezCourbe: 0.8, nezLarge: -0.4, yeuxTaille: 0.9, yeuxEcart: 0.4, levreBas: 0.7, mentonHaut: -0.5, mentonLarge: -0.5 } },
  // mâchoire de docker, nez écrasé
  { age: 0.4, traits: 1, morpho: [0.1, 0.85, 0.05], peau: peau(0.34, 0.3, 0.35, 0, 0.3, 0.4, 0.85), yeux: yeux('#4a3524'), cils: 1, humeur: 'grognon', sourcil: [9, -0.6, -0.4], r: { carre: 0.9, machoire: 0.9, mentonLarge: 0.9, mentonFossette: 1, nezLarge: 1, nezLong: -0.5, nezSaillant: -0.5, nezBosse: 0.8, asymetrieNez: 0.6, arcadeSaillie: 0.6, frontHaut: -0.3, yeuxTaille: -0.8, teteLarge: 0.5, levreHaut: -0.8 } },
  // peau très foncée, pommettes hautes, bouche pleine
  { age: 0.18, traits: 0.12, morpho: [0.95, 0.03, 0.02], peau: peau(0.94, 0.3, 0.05, 0, 0.1, 0.05, 0.3), yeux: yeux('#2e1d14'), cils: 4, humeur: 'neutre', sourcil: [5, 0.4, 0.4], r: { ovale: 0.7, pommettes: 0.9, jouesCreuses: 0.4, levreHaut: 0.9, levreBas: 0.9, nezLarge: 0.6, yeuxInclinaison: 0.9, yeuxOuverture: 0.4, frontHaut: 0.35, mentonLarge: -0.5 } },
  // grand-mère ronde, sourire aux yeux
  { age: 0.95, traits: 0.08, morpho: [0.05, 0.25, 0.7], peau: peau(0.3, 0.5, 0.35, 0, 0.6, 1, 0.7), yeux: yeux('#3a281b'), cils: 1, humeur: 'souriant', sourcil: [2, 0.1, -0.2], r: { rond: 0.8, visageGras: 0.8, joues: 0.7, doubleMenton: 0.7, epicanthus: 0.8, paupiere: 0.9, poches: 0.9, sillons: 0.9, nezLong: -0.5, nezLarge: 0.8, levreHaut: -0.8, lobes: 0.8, mentonHaut: -0.4, visageAge: 0.6 } },
  // traits fins et anguleux, menton pointu
  { age: 0.1, traits: 0.5, morpho: [0.03, 0.12, 0.85], peau: peau(0.16, 0.4, 0.1, 0, 0.1, 0, 0.2), yeux: yeux('#2b1c14'), cils: 2, humeur: 'reveur', sourcil: [4, 0.2, 0.3], r: { triangle: 1, epicanthus: 0.9, pommettes: 0.7, mentonLarge: -0.9, machoire: -0.8, jouesCreuses: 0.4, nezLarge: -0.8, nezArete: 0.8, yeuxInclinaison: 0.7, yeuxOuverture: -0.5, boucheLarge: -0.6 } },
  // large et plein, nez épaté
  { age: 0.5, traits: 0.9, morpho: [0.8, 0.1, 0.1], peau: peau(0.74, 0.4, 0.1, 0, 0.3, 0.45, 0.65), yeux: yeux('#3a2416'), cils: 1, humeur: 'souriant', sourcil: [8, 0, 0], r: { rond: 0.5, teteLarge: 0.7, visageGras: 0.8, nezLarge: 1, nezVolume: 0.9, narines: 1, levreBas: 0.9, levreHaut: 0.7, boucheLarge: 0.9, doubleMenton: 0.6, yeuxEcart: 0.6, oreilles: -0.3 } },
  // long nez droit, regard clair, visage étroit
  { age: 0.38, traits: 0.2, morpho: [0.05, 0.92, 0.03], peau: peau(0.2, 0.6, 0.15, 0, 0.7, 0.35, 0.45), yeux: yeux('#7a8f9c'), cils: 3, humeur: 'neutre', sourcil: [10, -0.1, -0.3], r: { ovale: 0.9, teteHaute: 0.4, teteLarge: -0.7, nezLong: 1, nezSaillant: 0.9, nezLarge: -0.7, nezPointe: -0.5, boucheLarge: 0.6, levreHaut: -0.5, mentonHaut: 0.6, paupiere: 0.8 } },
  // oreilles décollées, menton fuyant, air étonné
  { age: 0.05, traits: 0.8, morpho: [0.15, 0.7, 0.15], peau: peau(0.42, 0.6, 0.25, 0.1, 0.2, 0, 0.55), yeux: yeux('#6b4a2a'), cils: 2, humeur: 'surpris', sourcil: [1, 0.7, 0.3], r: { ovale: 0.5, teteLarge: -0.4, oreilles: 0.8, oreillesDecollees: 1, yeuxTaille: 1, yeuxEcart: -0.4, nezBout: 1, nezLong: 0.4, boucheAvancee: 0.7, mentonAvance: -0.9, machoire: -0.6 } },
  // soleil et vent : peau tannée, yeux plissés
  { age: 0.7, traits: 0.35, morpho: [0.2, 0.5, 0.3], peau: peau(0.58, 0.7, 0.2, 0.2, 0.5, 0.95, 1), yeux: yeux('#4b3a22'), cils: 1, humeur: 'neutre', sourcil: [6, -0.2, 0.2], r: { carre: 0.7, pommettes: 0.9, yeuxOuverture: -1, poches: 0.7, nezSaillant: 0.6, nezCourbe: -0.9, nezBosse: 0.7, coinsBouche: -0.7, levreHaut: -0.7, boucheLarge: 0.6, machoire: 0.5, sillons: 1, visageAge: 0.5 } },
  // menton en avant, front bas, regard serré
  { age: 0.28, traits: 0.92, morpho: [0.35, 0.55, 0.1], peau: peau(0.5, 0.1, 0.2, 0, 0.1, 0.15, 0.7), yeux: yeux('#2f2018'), cils: 1, humeur: 'grognon', sourcil: [11, -0.5, 0.3], r: { prognathe: 0.8, mentonAvance: 0.9, mentonHaut: 0.5, frontHaut: -0.4, arcadeSaillie: 0.6, yeuxEcart: -0.8, yeuxEnfonces: 0.6, nezLong: 0.4, nezArete: 0.9, levreBas: 0.8, jouesCreuses: 0.7, tempes: -0.6 } },
  // visage plein et doux, peau mate, bouche en cœur
  { age: 0.3, traits: 0.05, morpho: [0.35, 0.4, 0.25], peau: peau(0.62, 0.5, 0.15, 0, 0.8, 0.1, 0.25), yeux: yeux('#5a3b1f'), cils: 4, humeur: 'souriant', sourcil: [12, 0.2, 0], r: { rond: 0.6, joues: 0.6, arcCupidon: 1, levreHaut: 0.8, levreBas: 0.8, boucheLarge: -0.5, nezVolume: 0.7, nezBout: 0.8, yeuxTaille: 0.8, yeuxInclinaison: -0.8, mentonFossette: 0.5, frontBombe: 0.3 } },
];
