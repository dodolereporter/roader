/** Bourg de départ et ses environs, calculés d'un bloc : dans un Worker côté jeu, pour que l'écran de chargement reste vivant ; sur place ailleurs. */
import { decoderAtlas } from './atlas.ts';
import { emballer, type CantonEnvoye } from './envoi.ts';
import { MondeGen, type Arrivee } from './monde.ts';

/** Rayon des lieux et des routes connus dès l'entrée. */
export const RAYON_DEPART = 5200;
export interface Depart { d: Arrivee; /** cantons du rayon de départ, celui du bourg en tête */ cantons: CantonEnvoye[]; /** pièces de réserve du bac, en coordonnées du monde */ reserve: { x: number; y: number; z: number; yaw: number }[] | null }
export function preparerDepart(gen: MondeGen, i: number, j: number): Depart {
  const d = gen.arrivee(i, j) ?? gen.premiereSoiree().arrivee, c = gen.canton(d.i, d.j), X = d.aire.x, Z = d.aire.z, R = RAYON_DEPART, poste = c.lieux.find((l) => l.genre === 'poste') ?? d.aire;
  const src = c.bacs.length ? gen.quetes(c.i, c.j).missions.find((m) => m.genre === 'bac')?.besoins.flatMap((q) => q.sources).find((q) => q.lieu === poste.id) : undefined;
  const autres = gen.coordsDans(X - R, Z - R, X + R, Z + R).filter(([a, b]) => a !== d.i || b !== d.j);
  return { d, cantons: [[d.i, d.j] as [number, number], ...autres].map(([a, b]) => emballer(gen, a, b)), reserve: src ? src.points.slice(0, 2).map((q) => ({ x: q.x, y: q.y, z: q.z, yaw: q.yaw })) : null };
}
export const departDe = (octets: Uint8Array, i: number, j: number): Depart => preparerDepart(new MondeGen({ atlas: decoderAtlas(octets) }), i, j);
