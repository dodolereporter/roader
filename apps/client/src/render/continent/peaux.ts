/** Relief des ponts vus de près : une maille par cellule de 32 m, demandée à l'approche et rendue en s'éloignant. Jamais en qualité « bas ». */
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { worldMaterial } from '../world/air.ts';
import { Builder } from '../world/build.ts';
import type { Pool } from '../world/pool.ts';
import { CELLULE } from './ponts.ts';
import { depuisFile, versFile, type Demande, type Rendu } from './sol.ts';

/** Mètres entre l'œil et le bord de la cellule : demande, puis retrait un peu plus loin pour ne pas clignoter à la limite. */
const PRES = 70, LOIN = 95;
interface Cellule { cx: number; cz: number; m: Mesh | null; voulue: boolean; demandee: boolean }
export class Peaux {
  private cases = new Map<string, Cellule[]>(); private x = 1e9; private z = 0;
  constructor(private scene: Scene, private mat: ReturnType<typeof worldMaterial>, private pool: Pool, private ombre: (m: AbstractMesh, on: boolean) => void) {}
  /** Une case vient d'être montrée : ses cellules à détailler, deux nombres chacune. */
  ouvrir(k: string, l: number[]) { this.fermer(k); const c: Cellule[] = []; for (let i = 0; i < l.length; i += 2) c.push({ cx: l[i]!, cz: l[i + 1]!, m: null, voulue: false, demandee: false }); this.cases.set(k, c); this.trier(false); }
  fermer(k: string) { for (const c of this.cases.get(k) ?? []) { c.voulue = false; this.oter(c); } this.cases.delete(k); }
  suivre(x: number, z: number, vite: boolean) { this.x = x; this.z = z; if (this.cases.size) this.trier(vite); }
  private d(c: Cellule) { const a = c.cx * CELLULE, b = c.cz * CELLULE; return Math.hypot(Math.max(a - this.x, 0, this.x - a - CELLULE), Math.max(b - this.z, 0, this.z - b - CELLULE)); }
  private trier(vite: boolean) { for (const l of this.cases.values()) for (const c of l) { const d = this.d(c); c.voulue = !vite && d < (c.m ? LOIN : PRES); if (!c.voulue) this.oter(c); else if (!c.m && !c.demandee) this.demander(c); } }
  private oter(c: Cellule) { if (!c.m) return; this.ombre(c.m, false); c.m.dispose(); c.m = null; }
  /** Après les cases et le sol : ce relief ne retarde jamais ce qui manque encore à l'horizon. */
  private demander(c: Cellule) {
    c.demandee = true; this.pool.ask(versFile({ t: 'peau', cx: c.cx, cz: c.cz, size: CELLULE } as Omit<Demande, 'id'>), () => (c.voulue ? 1.5 + this.d(c) / 200 : Infinity), (r) => { c.demandee = false; const g = (depuisFile(r) as Extract<Rendu, { t: 'peau' }>).geo; if (!c.voulue || !g) return; const b = new Builder(); Object.assign(b, g); const m = b.mesh(`peau ${c.cx} ${c.cz}`, this.scene, this.mat); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.isPickable = false; c.m = m; }, () => { c.demandee = false; });
  }
}
