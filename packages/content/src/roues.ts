/** Roues au choix. Les modèles sont ceux de garage/roues.glb : `roue_<clé>`, dont la matière « jante » prend la teinte voulue. */
import { prixCarrosserie, rangerCarrosserie, type PlaceCarrosserie } from './carrosserie.ts';
import type { ModuleEnt, ModuleSpec } from './index.ts';

/** Prix d'un jeu neuf. Remettre des roues mortes à neuf coûte 155 crédits et 11 matériaux : les beaux modèles ne sont jamais un détour moins cher. */
export const ROUES = {
  mini: { nom: 'Citadine', prix: 45, teinte: true },
  route: { nom: 'Route', prix: 70, teinte: true },
  crampons: { nom: 'Crampons', prix: 170, teinte: true },
  neige: { nom: 'Neige', prix: 100, teinte: false },
  sport: { nom: 'Alu sport', prix: 180, teinte: false },
  camion: { nom: 'Poids lourd', prix: 200, teinte: true },
} as const;
export type CleRoue = keyof typeof ROUES; type Jeu = CleRoue | 'origine';
export interface Roues { cle: CleRoue; /** teinte de la jante ; absente, celle d'origine */ jante?: string }
/** Jeux démontés mais gardés, avec leur état : les remonter est gratuit, et ne les répare pas. Les pièces de carrosserie payées y restent aussi. */
export type JeuxRoues = Partial<Record<Jeu | `${PlaceCarrosserie}_${string}`, number>>;
type Porteur = Pick<ModuleEnt, 'spec' | 'parts' | 'acquis'>;
const jeu = (s: ModuleSpec): Jeu => s.roues?.cle ?? 'origine';
/** État du jeu possédé, de 0 à 1 ; null s'il faut l'acheter. */
export const etatRoues = (m: Porteur, cle: CleRoue | null): number | null => { const k = cle ?? 'origine'; return k === jeu(m.spec) ? m.parts.roues?.cond ?? 1 : m.acquis?.[k] ?? (k === 'origine' ? 1 : null); };
/** Prix de tout ce qu'un essai ajoute. Peinture, teintes et formes restent offertes. */
export const prixPlan = (m: Porteur, s: ModuleSpec): number => (s.roues && etatRoues(m, s.roues.cle) === null ? ROUES[s.roues.cle].prix : 0) + prixCarrosserie(m, s);
/** Le véhicule tel qu'il sortirait de l'atelier : un jeu neuf est neuf, un jeu repris garde son usure. */
export function monter<M extends Porteur>(m: M, spec: ModuleSpec): M {
  const a = jeu(m.spec), b = jeu(spec), pieces = rangerCarrosserie(m, spec), garde = Object.keys(pieces).length ? { ...m.acquis, ...pieces } : m.acquis; if (a === b || !m.parts.roues) return { ...m, spec, ...(garde && { acquis: garde }) };
  const { [b]: _, ...reste } = garde ?? {}; void _; return { ...m, spec, parts: { ...m.parts, roues: { ...m.parts.roues, cond: etatRoues(m, spec.roues?.cle ?? null) ?? 1 } }, acquis: { ...reste, [a]: m.parts.roues.cond } };
}
export function verifierRoues(r: unknown): string | null { if (r === undefined) return null; const q = r as Partial<Roues> | null; return q && typeof q === 'object' && typeof q.cle === 'string' && Object.hasOwn(ROUES, q.cle) && (q.jante === undefined || /^#[0-9a-f]{6}$/i.test(q.jante)) ? null : 'Roues inconnues'; }
