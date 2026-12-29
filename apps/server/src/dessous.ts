/** Passé sous la carte (trou, mur traversé, partie sauvée là) : on le voit par rapport au relief, et on remonte au jour, convoi compris. */
import type { Pose, Vec3 } from '@roader/content';
import { TILE } from '@roader/physics';
import { actif, ground, nearestRoad } from '@roader/world';
import type { MondeGen } from '@roader/world/gen';
import type { Module } from './etat.ts';
import { airesParDistance, chevauche, emprise, placeRoute } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { bordDeRoute, redresser } from './redresser.ts';

/** Mètres sous le relief avant de s'inquiéter ; une chaussée à cette hauteur (tunnel, tranchée) met hors de cause. */
const SOUS = 2.5, BORD = 1.6;
/** Entre deux remontées, au-delà de ce délai, on repart de la première solution. */
const OUBLI = 90_000;
interface Trace<T> { t: number; la: T }
interface Suivi<T> { vus: number; doute: number; l: Trace<T>[]; n: number; quand: number }

export class Dessous {
  private gens = new WeakMap<Session, Suivi<Vec3>>(); private dernier = new WeakMap<Session, Vec3>(); private convois = new Map<string, Suivi<{ ids: string; poses: Pose[] }>>();
  /** remontées faites, pour les essais */ faits: { quoi: 'joueur' | 'convoi'; id: string; n: number; de: Vec3; vers: Vec3 }[] = [];
  constructor(private p: Partie) {}

  /** Chaussée qui passe à cette hauteur-là, et non celle du dessus. */
  private chaussee(p: Vec3, bord = BORD) {
    const n = actif ? (actif.gen as MondeGen).nearestRoad(p[0] + actif.ox, p[2] + actif.oz, 24, p[1]) : nearestRoad(p[0], p[2], 24); if (!n || n.dist > n.road.half + bord) return null;
    const y = n.sample.y; return p[1] > y - 1.5 && p[1] < y + 5 ? n : null;
  }
  /** Sous le relief, sans ouvrage pour l'expliquer. Vu du ciel et posé sur un sol, c'est un creux, pas un trou. */
  dessous(p: Vec3, attendre = true): boolean {
    if (!p.every(Number.isFinite)) return true; const g = ground(p[0], p[2]).y; if (p[1] > g - SOUS || this.chaussee(p)) return false;
    // tuile encore en route : on marche à plat en l'attendant, rien à juger tout de suite
    if (attendre && p[1] > g - 12 && !this.p.sim.tuilesEnPlace().has(Math.floor(p[0] / TILE) + ',' + Math.floor(p[2] / TILE))) return false;
    return !(this.auJour(p, g) && this.p.sim.rayon([p[0], p[1] + 0.4, p[2]], [0, -1, 0], 4));
  }
  /** Un rayon venu du ciel arrive jusqu'ici. */
  private auJour(p: Vec3, g = ground(p[0], p[2]).y): boolean { const y = Math.max(g, p[1]) + 60, h = this.p.sim.rayon([p[0], y, p[2]], [0, -1, 0], y - p[1] + 0.3); return !!h && y - h.t < p[1] + 0.6; }
  private suivi<T>(q: Suivi<T> | undefined): Suivi<T> { return q ?? { vus: 0, doute: 0, l: [], n: 0, quand: -1e9 }; }
  /** Garde une place par seconde ; celle d'il y a une à trois secondes servira, pas le bord du trou. */
  private garder<T>(q: Suivi<T>, la: T) { const d = q.l[q.l.length - 1]; if (d && this.p.t - d.t < 1000) return; q.l.push({ t: this.p.t, la }); if (q.l.length > 4) q.l.shift(); }
  private rang<T>(q: Suivi<T>) { q.n = this.p.t - q.quand < OUBLI ? q.n + 1 : 0; q.quand = this.p.t; q.vus = 0; const l = q.l.filter((a) => this.p.t - a.t > 1500), a = l[l.length - 1] ?? q.l[0]; q.l = []; return { n: q.n, la: a?.la ?? null }; }
  private noter(quoi: 'joueur' | 'convoi', id: string, n: number, de: Vec3, vers: Vec3) { this.faits.push({ quoi, id, n, de: [...de], vers: [...vers] }); if (this.faits.length > 200) this.faits.shift(); console.log(`Remonté : ${quoi} ${id}, essai ${n + 1}, ${de.map((v) => v.toFixed(1)).join(' ')} → ${vers.map((v) => v.toFixed(1)).join(' ')}`); }

  /** Sol qui n'arrive pas : au bout de cinq secondes, on tranche sur le relief calculé. */
  private juger(q: Suivi<unknown>, l: Vec3[], patient = false): boolean {
    if (l.some((p) => this.dessous(p))) return true; if (patient || !l.some((p) => this.dessous(p, false))) { q.doute = 0; return false; }
    q.doute ||= this.p.t; return this.p.t - q.doute > 5000;
  }
  /** Sol d'arrivée pas encore prêt : tout est remis comme avant et l'on repasse au tour suivant, cinq secondes au plus. */
  private attend<T>(q: Suivi<T>, avant: Suivi<T>, but: Vec3, id: string): boolean { if (avant.doute && this.p.t - avant.doute > 5000 /* déjà attendu pour juger : pas deux fois */ || this.p.pretOuTard('dessous:' + id, but)) { q.doute = 0; return false; } Object.assign(q, avant); q.vus = 1; return true; }
  /** Trois fois par seconde, à pied. Deux vues de suite : un pas de travers ne suffit pas. */
  joueur(s: Session) {
    const q = this.suivi(this.gens.get(s)), w = s.walk; this.gens.set(s, q); if (s.siege || w.aboard || s.chute) { q.vus = q.doute = 0; return; }
    if (!this.juger(q, [w.p])) {
      q.vus = 0; if (q.doute) return; const d = q.l[q.l.length - 1]; if (d && Math.hypot(d.la[0] - w.p[0], d.la[2] - w.p[2]) > 30) q.l = [];
      if (w.ground && (this.chaussee(w.p, 0)?.sample.tunnel || this.auJour(w.p))) { this.garder(q, [...w.p]); s.sec = [...w.p]; } return;
    }
    if (++q.vus < 2) return; const avant = { ...q }, de = [...w.p] as Vec3, { n, la } = this.rang(q), aires = airesParDistance(s.sec).slice(0, 4).map((f): Vec3 => [f.x, f.y + 0.1, f.z]), bord = () => bordDeRoute(Number.isFinite(de[0] + de[2]) ? de : s.sec);
    const essais: (() => Vec3 | null)[] = [() => la ?? (s.sec.some((v) => v) && !this.dessous(s.sec) && Math.hypot(s.sec[0] - de[0], s.sec[2] - de[2]) < 300 ? s.sec : null), bord, ...aires.map((q) => () => q)];
    // jamais deux fois de suite au même endroit : une place à moins de cinq mètres de la dernière passe son tour
    const vu = n ? this.dernier.get(s) : undefined; let v: Vec3 | null = null; for (const f of essais.slice(Math.min(n, 2))) { const but = f(); if (!but) continue; const c = this.recentrer(but); if (this.attend(q, avant, c, s.f.id)) return; v = this.p.placeSure(c); if (!vu || Math.hypot(v[0] - vu[0], v[2] - vu[2]) > 5) break; } v ??= this.p.placeSure(aires[0]!); this.dernier.set(s, [...v]);
    this.p.mettreAPied(s, v); this.noter('joueur', s.f.id, n, de, v); this.p.info(s.f.id, 'Vous étiez passé sous le sol : vous revoilà au jour');
  }
  /** Dans un tunnel, sur la chaussée plutôt que contre la paroi. */
  private recentrer(p: Vec3): Vec3 {
    const n = this.chaussee(p); if (!n?.sample.tunnel) return p; const q = n.sample, ox = actif?.ox ?? 0, oz = actif?.oz ?? 0, m = Math.max(0, n.road.half - 1), o = Math.max(-m, Math.min(m, n.side)); return [q.x - ox + q.tz * o, q.y + 0.1, q.z - oz - q.tx * o];
  }

  /** Trois fois par seconde, tête de convoi : un seul élément dessous, et tout le convoi remonte, attelé et chargé. */
  convoi(tete: string) {
    const P = this.p, c = P.etat.convoi(tete); if (!c.length || c.some((m) => !P.corps(m.e.id))) return; const poses = c.map((m) => P.sim.pose(P.corps(m.e.id)!)), ids = c.map((m) => m.e.id).join(), q = this.suivi(this.convois.get(tete)); this.convois.set(tete, q);
    // garé loin de tous, sa tuile est rangée : il sera jugé quand quelqu'un approchera
    if (!this.juger(q, poses.map((o) => o.p), c.every((m) => P.corps(m.e.id)!.frozen && !P.aBord(m.e.id).length))) { q.vus = 0; if (q.doute) return; const b = P.corps(tete)!; if (b.frozen && q.l.length) return; if (c.every((m) => P.corps(m.e.id)!.wheels.some((w) => w.grounded))) this.garder(q, { ids, poses }); return; }
    if (++q.vus < 2) return; const avant = { ...q }, { n, la } = this.rang(q), de = poses.find((o) => o.p.every(Number.isFinite))?.p ?? la?.poses[0]!.p ?? this.depart(), ou = this.poses(c, n, la?.ids === ids ? la.poses : null, de, poses[0]!);
    if (this.attend(q, avant, ou[0]!.p, tete)) return; const bord = c.flatMap((m) => P.aBord(m.e.id)); P.poserConvoi(c, ou); this.noter('convoi', tete, n, poses[0]!.p, ou[0]!.p); for (const s of bord) P.info(s.f.id, 'Le convoi était passé sous le sol : le voilà remonté');
  }
  private depart(): Vec3 { const f = airesParDistance([0, 0, 0])[0]!; return [f.x, f.y, f.z]; }
  private poses(c: Module[], n: number, avant: Pose[] | null, de: Vec3, tete: Pose): Pose[] {
    const P = this.p, g = P.gabarits(c), autres = P.emprises(new Set(c.map((m) => m.e.id)));
    if (n === 0 && avant && !avant.some((q, i) => { const e = emprise(q, g[i]!.spec); return this.dessous(q.p) || autres.some((o) => chevauche(e, o)); })) return avant;
    const [x, y, z, w] = tete.q; return (n < 2 ? redresser(de, Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y)) || 0, g, autres) ?? placeRoute(de, g, autres) : null) ?? P.trouver(g, autres, de, n > 2 ? airesParDistance(de)[(n - 2) % 4]?.id : undefined);
  }
  /** Convois partis de la carte : rien à garder d'eux. */
  oublier(la: { has(id: string): boolean }) { for (const k of this.convois.keys()) if (!la.has(k)) this.convois.delete(k); }
}
