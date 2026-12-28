/**
 * Mobilier renversé. La simulation retient ce qui est couché tant que quelqu'un est à moins de 400 m (400 objets au plus) ;
 * ici, chacun apprend en approchant ce qui l'a été avant son arrivée ou hors de sa vue.
 */
import type { Partie, Session } from './partie.ts';

const APPROCHE = 260, OUBLI = 380, PAR_ENVOI = 60;

export class Renverses {
  /** par liaison : après une reconnexion, on redit tout */ private sus = new WeakMap<NonNullable<Session['liaison']>, Set<string>>();
  constructor(private p: Partie) {}
  annoncer() {
    const { sim } = this.p; sim.renverses.length = 0; if (!sim.couches.size) return;
    for (const s of this.p.sessions.values()) { if (!s.liaison) continue; const [x, , z] = this.p.posMonde(s), l: [number, number, number, number][] = []; let su = this.sus.get(s.liaison); if (!su) this.sus.set(s.liaison, su = new Set());
      for (const k of su) { const r = sim.couches.get(k); if (!r || Math.hypot(r.x - x, r.z - z) > OUBLI) su.delete(k); }
      for (const [k, r] of sim.couches) if (l.length < PAR_ENVOI && !su.has(k) && Math.hypot(r.x - x, r.z - z) < APPROCHE) { su.add(k); l.push([r.x, r.z, Math.round(r.vx * 10) / 10, Math.round(r.vz * 10) / 10]); }
      if (l.length) s.liaison.envoyer('ev', { k: 'couches', l }); }
  }
}
