/** Échanges avec le Worker du continent. Coordonnées locales : monde = local + origine, l'origine étant un multiple de 4 096 m. */
import type { GeoCoque } from '../batiments/coque-geo.ts';
import type { Allure, PlanTrajet, Pt, Troncon } from '@roader/world/gen';
import type { Biome, CantonEnvoye, Collisions, TuileLegere } from '@roader/world/gen';
import type { Plan } from '@roader/world/batiments';
import type { Roof } from '@roader/world';
import type { HabillageLieu } from '../../../../../packages/world/src/habillage.ts';
import type { Glow } from '../world/routes.ts';
import type { Req, Res } from '../world/sol.ts';

export const ORIGINE = 4096, CASE_BATI = 256;
export interface Geo { pos: Float32Array<ArrayBuffer>; nor: Float32Array<ArrayBuffer>; uv: Float32Array<ArrayBuffer>; tint: Float32Array<ArrayBuffer>; data: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer> }
export interface Panneau { x: number; y: number; z: number; yaw: number; w: number; h: number; text: string; sub?: string; bg: string; fg: string }
/** Lieu à habiller : centre et rayon. */
export interface Repere { id: string; x: number; z: number; r: number }
export type Demande = { id: number } & ({ t: 'reperes'; x: number; z: number; r: number } | { t: 'habillage'; lieu: string; x: number; z: number } | { t: 'bati'; cx: number; cz: number; fin: boolean } | { /** relief des ponts d'une cellule, vu de près */ t: 'peau'; cx: number; cz: number; size: number } | { t: 'lieu'; biome: Biome; rang: number } | { t: 'collisions'; i: number; j: number } | { t: 'canton'; i: number; j: number; /** milieu, en cases de `size` mètres : le Worker qui connaît l'endroit est préféré */ cx: number; cz: number; size: number } | { t: 'plan'; a: Pt; b: Pt; mode: Allure } | { t: 'troncon'; plan: PlanTrajet; k: number } | { t: 'acces'; x: number; z: number });
export type Lieu = { x: number; y: number; z: number; cap: number; note: number; route: string; canton: string; ox: number; oz: number; details: string };
export type Rendu = { id: number } & ({ t: 'reperes'; l: Repere[] } | { t: 'habillage'; h: HabillageLieu | null } | ({ t: 'tuile'; /** une tête de tunnel s'ouvre dans cette tuile */ tete: boolean } & TuileLegere) | { t: 'bati'; geo: Geo | null; glows: Glow[]; panneaux: Panneau[]; plans: Plan[]; /** coque de chaque plan, déjà calculée */ coques: (GeoCoque | null)[]; /** volumes couverts : ni pluie ni feuillage dedans */ toits: Roof[]; /** cellules de 32 m à détailler de près, deux par deux */ ouvrages: number[] } | { t: 'peau'; geo: Geo | null } | { t: 'lieu'; l: Lieu | null } | { t: 'collisions'; c: Collisions } | { t: 'canton'; c: CantonEnvoye } | { t: 'plan'; p: PlanTrajet | null } | { t: 'troncon'; r: Troncon | null } | { t: 'acces'; r: { i: number; j: number; points: Pt[]; long: number; horsRoute: number } | null });
/** La file d'attente est celle de Rives : seules les formes échangées diffèrent. */
export const versFile = (m: Omit<Demande, 'id'>) => m as unknown as Omit<Req, 'id'>;
export const depuisFile = (r: Res) => r as unknown as Rendu;
