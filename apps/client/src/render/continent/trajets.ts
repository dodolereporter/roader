/** Trajets du GPS et de la carte sur tout le continent, calculés hors du fil principal. Coordonnées locales, comme le reste du client. */
import type { Allure, PlanTrajet, Pt, Troncon } from '@roader/world/gen';
import type { Pool } from '../world/pool.ts';
import { depuisFile, versFile, type Demande, type Rendu } from './sol.ts';

export type Acces = { i: number; j: number; points: Pt[]; long: number; horsRoute: number };
export class Trajets {
  constructor(private pool: Pool) {}
  // après le décor proche, avant le lointain
  private demander<T extends Rendu['t']>(q: Omit<Demande, 'id'>, t: T): Promise<Extract<Rendu, { t: T }>> { return new Promise((ok) => this.pool.ask(versFile(q), () => 0.8, (r) => { const d = depuisFile(r); if (d.t === t) ok(d as Extract<Rendu, { t: T }>); })); }
  /** Suite de cantons entre deux lieux : environ 0,3 ms pour 100 km, 45 ms d'un bout à l'autre du continent. */
  async plan(a: Pt, b: Pt, mode: Allure = 'rapide'): Promise<PlanTrajet | null> { return (await this.demander({ t: 'plan', a, b, mode } as Omit<Demande, 'id'>, 'plan')).p; }
  /** Chaussée entre les étapes k et k + 1 : environ 55 ms, 300 au pire. À demander de proche en proche, quelques tronçons d'avance. */
  async troncon(plan: PlanTrajet, k: number): Promise<Troncon | null> { return (await this.demander({ t: 'troncon', plan, k } as Omit<Demande, 'id'>, 'troncon')).r; }
  /** Du point au pôle de son canton ; à retourner pour l'arrivée. */
  async acces(x: number, z: number): Promise<Acces | null> { return (await this.demander({ t: 'acces', x, z } as Omit<Demande, 'id'>, 'acces')).r; }
}
/** Rempli par la vue du continent ; `null` sur Rives et avant l'arrivée. */
export const service: { trajets: Trajets | null } = { trajets: null };
