/** Rendus du monde et des entités, chargés à la demande pour que l'interface s'affiche d'abord. */
import { actif } from '@roader/world';
import type { Renderers } from './game.ts';
export const renderers: Renderers = {
  world: async (s, q) => { void import('../render/entities/index.ts').then((m) => m.devancerPieces()); return actif ? (await import('../render/continent/index.ts')).createContinentView(s, q) : (await import('../render/world/index.ts')).createWorldView(s, q); },
  entities: async (s, w, q) => (await import('../render/entities/index.ts')).createEntityView(s, w, q) as ReturnType<Renderers['entities']>,
};
