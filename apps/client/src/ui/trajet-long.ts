/** Itinéraire hors de la région de départ : tracé dans les Workers du continent, demandé de proche en proche, jamais tout le trajet d'un coup. */
import { raccorder, type PlanTrajet, type Pt } from '@roader/world/gen';
import { service, type Acces } from '../render/continent/trajets.ts';
import type { Route } from './topo.ts';

const AVANCE = 3, /** points gardés derrière soi, à 2 m l'un de l'autre */ DERRIERE = 150, /** le plan compte à vol d'oiseau entre cantons : la route réelle est un peu plus longue */ DETOUR = 1.15;
const long = (p: Pt[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return s; };
export class TrajetLong {
  /** `null` tant que rien n'est prêt ; un objet neuf à chaque morceau ajouté. */ route: Route | null = null; echec = false; private fini = false;
  private plan: PlanTrajet | null = null; private k = 0; private pts: Pt[] = []; private voies: number[] = []; private arrivee: Pt[] = []; private off = 0; private occupe = false; private clos = false;
  /** `change` : un morceau de plus est prêt. */
  constructor(private de: Pt, private vers: Pt, private remorques: number, private change: () => void) { void this.partir(); }
  static possible = () => !!service.trajets;
  fermer() { this.clos = true; }
  private async partir() {
    const t = service.trajets!; this.occupe = true;
    try {
      const [de, vers] = await Promise.all([this.approcher(this.de), this.approcher(this.vers)]); if (this.clos) return; const a = de?.acces, b = vers?.acces, plan = de && vers ? await t.plan(de.p, vers.p, 'rapide') : null; if (this.clos) return;
      if (!plan || !a || !b) this.echec = true; else { this.plan = plan; this.off = vers!.off; this.arrivee = [...b.points].reverse(); this.pts = [...a.points]; this.voies = a.points.map(() => 0); if (plan.etapes.length < 2) this.terminer(); }
    } catch { this.echec = true; } this.occupe = false; if (this.echec) this.change(); else if (this.fini) this.publier(); else void this.remplir();
  }
  /** Le canton d'un point peut n'avoir aucune route (mer, haute montagne) : on vise alors la route la plus proche autour. */
  private async approcher(q: Pt): Promise<{ p: Pt; acces: Acces; off: number } | null> {
    const t = service.trajets!, d = await t.acces(...q); if (d) return { p: q, acces: d, off: d.horsRoute };
    for (const r of [4000, 9000, 16000]) {
      if (this.clos) return null; const l = (await Promise.all(Array.from({ length: 8 }, async (_, k) => { const p: Pt = [q[0] + Math.cos(k * Math.PI / 4) * r, q[1] + Math.sin(k * Math.PI / 4) * r], a = await t.acces(...p), o = a?.points[0]; return a && o ? { p, acces: a, off: Math.hypot(o[0] - q[0], o[1] - q[1]) } : null; }))).filter((v) => v !== null);
      if (l.length) return l.sort((u, v) => u.off - v.off)[0]!;
    }
    return null;
  }
  private coller(p: Pt[], voie: number) {
    const tete = this.pts.slice(0, -900), n = raccorder(this.pts.slice(-900), p), garde = this.voies.slice(0, tete.length + n.length); this.pts = [...tete, ...n];
    // la partie déjà là garde son numéro de route, la suite prend le sien
    const commun = Math.max(tete.length, this.pts.length - p.length); this.voies = this.pts.map((_, i) => (i < commun ? garde[i] ?? voie : voie));
  }
  private terminer() { this.coller(this.arrivee, 9999); this.fini = true; }
  private async remplir(neuf = false) {
    if (this.occupe || this.fini || this.clos || !this.plan) return; this.occupe = true; const t = service.trajets;
    try { for (let n = 0; n < AVANCE && t && !this.fini && !this.clos; n++) { const q = await t.troncon(this.plan, this.k); if (this.clos) return; this.k++; if (q) this.coller(q.points, this.k); if (!q || this.k >= this.plan.etapes.length - 1) this.terminer(); neuf = true; if (n === 0 && !this.route) this.publier(); } }
    catch { /* un Worker refait : on redemandera plus loin */ } this.occupe = false; if (neuf && !this.clos) this.publier();
  }
  private publier() {
    const p = this.plan!, E = p.etapes, bout = (a: number) => { let s = 0; for (let i = Math.max(1, a + 1); i < E.length; i++) s += Math.hypot(E[i]!.x - E[i - 1]!.x, E[i]!.z - E[i - 1]!.z); return s; }, tout = bout(0) || 1, part = this.fini ? 0 : bout(this.k) / tout;
    const ici = long(this.pts), suite = this.fini ? 0 : p.long * DETOUR * part + long(this.arrivee) + this.off, meters = ici + suite + (this.fini ? this.off : 0), allure = p.minutes ? (p.minutes * 60) / p.long : 1 / 14;
    this.route = { points: this.pts, voies: this.voies, meters, seconds: meters * allure * (1 + 0.07 * this.remorques), ferry: false, off: this.fini ? this.off : 0, suite: this.fini ? undefined : { m: suite, points: [...E.slice(this.k).map((e): Pt => [e.x, e.z]), this.vers] } }; this.change();
  }
  /** À appeler en roulant : `i` est l'indice du point le plus proche, `reste` la longueur déjà tracée devant. */
  avancer(i: number, reste: number) { if (this.fini || this.occupe || reste > 6000) return; const coupe = i > DERRIERE * 3; if (coupe) { this.pts = this.pts.slice(i - DERRIERE); this.voies = this.voies.slice(i - DERRIERE); } void this.remplir(coupe); }
}
