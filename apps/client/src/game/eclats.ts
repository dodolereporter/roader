/** Ce qui entre dans l'eau, y marche ou y roule : décide des ronds, des sillages et des gerbes que `Remous` affiche. */
import type { Vec3 } from '@roader/content';
export interface Eau { rond(x: number, z: number, force: number): void; gerbe(x: number, y: number, z: number, v: readonly [number, number, number], force: number, large: number): void }
interface Trace { p: Vec3; dedans: boolean; du: number; niv: number | null; vu: number }
export class Eclats {
  private traces = new Map<string, Trace>(); private t = 0;
  constructor(private eau: Eau, private niveau: (x: number, z: number) => number | null, /** même événement, pour l'oreille */ private bruit?: (id: string, p: Vec3, force: number, gros: number, entre: boolean) => void) {}
  pas(dt: number) { this.t += dt; if (this.traces.size > 200) for (const [k, q] of this.traces) if (this.t - q.vu > 5) this.traces.delete(k); }
  /** Un point bas (semelle, roue) à cette image. `gros` : 0,3 pour un marcheur, 1 pour une roue. */
  point(id: string, p: Vec3, dt: number, gros: number) {
    let q = this.traces.get(id); if (!q || this.t - q.vu > 0.5) { q = { p: [...p], dedans: false, du: Math.random(), niv: this.niveau(p[0], p[2]), vu: this.t }; q.dedans = q.niv !== null && p[1] < q.niv; this.traces.set(id, q); return; }
    const v: [number, number, number] = [(p[0] - q.p[0]) / dt, (p[1] - q.p[1]) / dt, (p[2] - q.p[2]) / dt], h = Math.hypot(v[0], v[2]); q.p = [...p]; q.vu = this.t; if (h > 60) return; // téléporté
    q.du -= dt * (1 + h); if (q.du <= 0) { q.du = 0.5; q.niv = this.niveau(p[0], p[2]); } const prof = q.niv === null ? -1 : q.niv - p[1], dedans = prof > 0.02;
    if (dedans && !q.dedans) { const f = Math.min(1, (Math.abs(v[1]) * 0.12 + h * 0.05) * (0.5 + gros)); this.eau.gerbe(p[0], q.niv!, p[2], v, f, 0.12 + gros * 0.25); this.eau.rond(p[0], p[2], 0.25 + f * 0.75); this.bruit?.(id, p, f, gros, true); }
    q.dedans = dedans; if (!dedans || prof > 2.2 || h < 0.25) return;
    // en mouvement : un rond tous les 45 cm au pas, plus espacé quand on file ; la gerbe grandit avec le carré de la vitesse
    const cle = id + '~', s = this.traces.get(cle), reste = (s?.du ?? 0) - h * dt; if (reste > 0) { s!.du = reste; s!.vu = this.t; return; }
    this.traces.set(cle, { p, dedans: true, du: 0.45 + h * 0.09, niv: null, vu: this.t }); const f = Math.min(1, h * h * 0.006 * (0.4 + gros) + h * 0.035 * (0.6 + gros)), av = 0.3 + h * 0.06, x = p[0] + v[0] / h * av, z = p[2] + v[2] / h * av; // la jambe et la roue poussent l'eau devant elles
    this.eau.rond(x, z, Math.min(1, 0.2 + h * 0.09 * (0.6 + gros))); this.bruit?.(id, p, f, gros, false); if (h > 0.9 && prof < 1.3) this.eau.gerbe(x, q.niv!, z, v, f, 0.1 + gros * 0.2);
  }
}
