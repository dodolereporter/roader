/** Ce que chaque joueur connaît des objets du monde : ceux des environs, et toujours les siens. Personne ne reçoit toute la carte.
 *  Un objet arrive bien avant d'être visible (le plus grand se voit à 191 m) et ne repart que nettement plus loin : rien n'apparaît sous les yeux, rien ne clignote à la limite. */
import { chezAutrui, poseCache } from './prets.ts';
import { surLeDos, vehiculeDe, type ItemEnt, type Vec3 } from '@roader/content';
import type { Mod } from '@roader/physics';
import { SECTEUR, secteur } from './etat.ts';
import type { Partie, Session } from './partie.ts';

/** arrivée, départ ; au plus par passage en route, les plus proches d'abord */ export const ENTREE = 280, SORTIE = 360, LOT = 160;
/** déplacement d'un coup : tout est envoyé avant l'image suivante */ const SAUT = 60;
type Suivi = { liaison: Session['liaison']; la: Set<string>; /** siens, posés à un endroit qu'on ne lui dit pas */ tus: Set<string>; p: Vec3 };
/** Ce que ce joueur a le droit d'en savoir : qui a pris ou mis quoi dans un meuble ne se dit qu'à son propriétaire. */
const pour = (p: Partie, i: ItemEnt, j: string): ItemEnt => { const q = i.owner === j ? poseCache(p, i) : null; if (q) return { ...i, loc: { at: 'poche', player: q, rang: 0 } }; if (!i.partage?.vus || i.owner === j) return i; const { vus: _, ...partage } = i.partage; return { ...i, partage }; };
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export class Portee {
  private suivis = new WeakMap<Session, Suivi>();
  constructor(private p: Partie) {}
  /** Toujours connus : à soi, tenu ou au dépôt, confié par un travail, ou sur la table d'un échange. */
  private toujours(i: ItemEnt, j: string): boolean {
    const l = i.loc; if (i.owner === j || l.at === 'consigne' || (l.at === 'main' || l.at === 'poche' || l.at === 'dos') && l.player === j || l.at === 'installe' && l.site === 'bac') return true;
    return !!i.fret && this.p.travaux.vue(j).miens.some((t) => t.o.id === i.fret!.travail) || this.p.quetes.peutPorter(j, i) || !!this.p.trocs.offert(j)?.has(i.id);
  }
  /** Où se trouve l'objet, contenants et véhicules compris ; null : nulle part de précis. */
  private lieu(i: ItemEnt): Vec3 | null {
    const l = this.p.etat.porteur(i).loc; if (l.at === 'monde') return l.p; if (l.at === 'main' || l.at === 'poche' || l.at === 'dos') { const s = this.p.sessions.get(l.player); return s ? this.p.posMonde(s) : null; }
    const v = vehiculeDe(l), m = v ? this.p.corps(v) : l.at === 'installe' ? this.p.corps(l.site.slice(l.site.indexOf(':') + 1).split(':')[0]!) : null; return m ? this.p.sim.pose(m).p : null;
  }
  /** Un convoi compte d'un bloc : la voiture n'a pas son chargement sans la remorque, son poids ne saute pas à la limite. */
  private ecart(i: ItemEnt, w: Vec3): number | null {
    const v = vehiculeDe(this.p.etat.porteur(i).loc), m = v ? this.p.corps(v) : null; if (m) return this.convoi(m, w); const q = this.lieu(i); return q && plat(q, w);
  }
  private convoi(m: Mod, w: Vec3) { const { sim } = this.p; return Math.min(...sim.chain((sim.head(m.id) ?? m).id).map((q) => plat(sim.pose(q).p, w))); }
  private doit(i: ItemEnt, s: Session, connu: boolean, w = this.p.posMonde(s)): boolean {
    if (!this.p.visible(i, s.f.id)) return false; if (i.butin || this.toujours(i, s.f.id)) return true; const d = this.ecart(i, w); return d !== null && d < (connu ? SORTIE : ENTREE);
  }
  /** État complet à l'arrivée ou à la reconnexion : ce qui était connu avant ne compte plus. */
  ouvrir(s: Session): ItemEnt[] {
    const w = this.p.posMonde(s), l = [...this.p.etat.objets.values()].filter((i) => this.doit(i, s, false, w)); this.suivis.set(s, { liaison: s.liaison, la: new Set(l.map((i) => i.id)), tus: new Set(l.filter((i) => i.owner === s.f.id && poseCache(this.p, i)).map((i) => i.id)), p: [...w] }); return l.map((i) => pour(this.p, i, s.f.id));
  }
  private suivi(s: Session) { const q = this.suivis.get(s); return q && s.liaison && q.liaison === s.liaison ? q : null; }
  /** L'objet a changé : à jour chez qui doit le connaître, retiré chez les autres. */
  dire(i: ItemEnt, sauf?: Session) { for (const s of this.p.sessions.values()) if (s !== sauf) { const q = this.suivi(s); if (q) if (this.doit(i, s, q.la.has(i.id))) this.donner(s, i); else this.oter(s, i.id); } }
  donner(s: Session, i: ItemEnt) { this.suivi(s)?.la.add(i.id); s.liaison?.envoyer('item', pour(this.p, i, s.f.id)); }
  oter(s: Session, id: string) { if (this.suivi(s)?.la.delete(id)) s.liaison?.envoyer('itemdel', id); }
  /** Avant de lire une offre, on connaît les biens dont elle parle. */
  offrir(s: Session, ids: readonly string[]) { const q = this.suivi(s); for (const k of ids) { const i = this.p.etat.objets.get(k); if (i && q && !q.la.has(k) && this.doit(i, s, false)) this.donner(s, i); } }
  /** Retiré du monde, sauf aux yeux de son propriétaire s'il est chez un autre. */
  effacer(id: string) { const i = this.p.etat.objets.get(id); for (const s of this.p.sessions.values()) if (i && i.owner === s.f.id && chezAutrui(this.p, i)) this.donner(s, i); else this.oter(s, id); }

  /** Quatre fois par seconde, chacun à son tour, et aussitôt après un déplacement d'un coup. */
  veiller(tick: number) {
    let n = 0; for (const s of this.p.sessions.values()) { const q = this.suivi(s), tour = (tick / 3 + n++) % 5 === 0; if (!q) continue; const w = this.p.posMonde(s), saut = plat(w, q.p) > SAUT; if (tour || saut) this.voir(s, saut, w); }
  }
  voir(s: Session, tout = false, w = this.p.posMonde(s)) {
    const q = this.suivi(s); if (!q) return; const { etat, sim } = this.p, neufs: { i: ItemEnt; d: number }[] = [], moins: string[] = []; q.p = [...w];
    for (const id of q.la) { const i = etat.objets.get(id); if (!i || !this.doit(i, s, true, w)) { q.la.delete(id); moins.push(id); } else if (i.emprunt && i.owner === s.f.id || q.tus.has(id)) { const c = !!poseCache(this.p, i); if (c !== q.tus.has(id)) { if (c) q.tus.add(id); else q.tus.delete(id); this.donner(s, i); } } }
    moins.reverse(); // ce qui est dedans ou dessus part avant ce qui le porte
    const essayer = (l: ItemEnt[], d: number) => { for (const i of l) if (!i.butin && !q.la.has(i.id) && this.doit(i, s, false, w)) neufs.push({ i, d: d >= 0 ? d : this.ecart(i, w) ?? 0 }); };
    const a = Math.floor((w[0] - ENTREE) / SECTEUR), b = Math.floor((w[0] + ENTREE) / SECTEUR), c = Math.floor((w[2] - ENTREE) / SECTEUR), d = Math.floor((w[2] + ENTREE) / SECTEUR);
    for (let x = a; x <= b; x++) for (let z = c; z <= d; z++) for (const i of etat.objetsDe(secteur(x * SECTEUR, z * SECTEUR))) essayer([i, ...etat.objetsDe(i.id)], -1);
    for (const m of sim.mods.values()) { const e = this.convoi(m, w); if (e < ENTREE) essayer(etat.toutDe(m.id), e); }
    for (const o of this.p.sessions.values()) if (o !== s && o.liaison) for (const i of [etat.tenu(o.f.id), surLeDos(etat.objets.values(), o.f.id)]) if (i) essayer([i, ...etat.objetsDe(i.id)], -1);
    // un meuble part avec tout ce qu'il contient : jamais une armoire vue vide
    neufs.sort((u, v) => u.d - v.d); const plus: ItemEnt[] = []; for (const { i } of neufs) { if (!tout && plus.length >= LOT) break; for (const o of [i, ...etat.objetsDe(i.id)]) if (!q.la.has(o.id) && this.doit(o, s, false, w)) { q.la.add(o.id); plus.push(pour(this.p, o, s.f.id)); } }
    if (plus.length || moins.length) s.liaison!.envoyer('lot', { plus, moins });
  }
}
