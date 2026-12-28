/** Habillage du continent : les lieux sont composés dans les Workers et arrivent en coordonnées locales, prêts à poser. */
import { noterTas } from '@roader/world';
import { tasDe, type HabillageLieu } from '../../../../../packages/world/src/habillage.ts';
import type { SourceHabillage } from '../habillage/index.ts';
import type { Pool } from '../world/pool.ts';
import { depuisFile, versFile, type Demande, type Repere } from './sol.ts';

/** Marge de recherche au-delà de la portée d'affichage : une demande sert pendant `PAS` mètres de trajet. */
const PAS = 60;
export class SourceContinent implements SourceHabillage {
  private liste: Repere[] = []; private fait: [number, number, number] = [1e9, 1e9, 0]; private voulu: [number, number, number] | null = null; private oeil: [number, number] = [0, 0];
  constructor(private pool: Pool, readonly sol: (x: number, z: number) => number) {}
  /** Vrai dès que la liste des lieux couvre les alentours de l'œil. */
  get pret() { return Math.hypot(this.oeil[0] - this.fait[0], this.oeil[1] - this.fait[1]) < PAS; }
  autour(x: number, z: number, rayon: number): Repere[] {
    this.oeil = [x, z]; if ((Math.hypot(x - this.fait[0], z - this.fait[1]) >= PAS || rayon > this.fait[2]) && !this.voulu) {
      const v: [number, number, number] = [x, z, rayon]; this.voulu = v; this.pool.ask(versFile({ t: 'reperes', x, z, r: rayon + PAS * 1.5 } as Omit<Demande, 'id'>), () => 1.2, (r) => { this.voulu = null; const d = depuisFile(r); if (d.t === 'reperes') { this.liste = d.l; this.fait = v; } }); }
    return this.liste.map((e) => ({ e, d: Math.hypot(e.x - x, e.z - z) - e.r })).filter((q) => q.d < rayon).sort((a, b) => a.d - b.d).map((q) => q.e);
  }
  lieu(id: string): Promise<HabillageLieu | null> {
    const e = this.liste.find((q) => q.id === id); if (!e) return Promise.resolve(null);
    return new Promise((ok) => this.pool.ask(versFile({ t: 'habillage', lieu: id, x: e.x, z: e.z } as Omit<Demande, 'id'>), () => 0.5 + Math.hypot(e.x - this.oeil[0], e.z - this.oeil[1]) / 420, (r) => { const d = depuisFile(r); if (d.t === 'habillage' && d.h) noterTas(id, tasDe(d.h)); ok(d.t === 'habillage' ? d.h : null); }));
  }
}
