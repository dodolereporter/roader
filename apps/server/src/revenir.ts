/**
 * Au retour de son propriétaire, un convoi reprend sa place exacte. Si elle est prise, il reste absent quelques instants, le temps de lui en trouver une autre tout près :
 * la personne, elle, entre sans attendre. Elle retrouve son siège ou la caravane si elle n'a pas bougé, et le GPS lui dit où est son convoi.
 */
import { itemSize, type Pose, type Vec3 } from '@roader/content';
import type { Module, Position } from './etat.ts';
import { barre, caler, chaussee, chevauche, courDe, emprise, endroit, placeDans } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { placeProche } from './proche.ts';

/** Temps de recherche par tour, pour tous les convois ensemble. */ const PART = 2;
/** Recherches menées de front : chaque sol demandé reste vingt secondes en mémoire. */ const ENSEMBLE = 3;
interface Attente { /** personne n'y est garé : quelqu'un s'y tient à pied */ pied: boolean; ids: string; de: Pose[]; it: Generator<boolean | void, Pose[]> }

export class Revenirs {
  private file = new Map<string, Attente>();
  /** Assis ou à bord quand la liaison s'est coupée : sa place d'avant, tant qu'il n'a pas marché. */ private assis = new Map<string, { avant: Position; module: string; p: Vec3 }>();
  constructor(private p: Partie) {}

  /** Tout de suite si la place est libre, sinon dès qu'une autre est trouvée. Déjà demandé : rien de plus. */
  demander(c: Module[]) {
    const id = c[0]!.e.id; if (c.some((m) => m.actif)) { this.file.delete(id); this.p.activer(c); return; }
    if (this.libre(c)) { const l = this.rassis(c); this.file.delete(id); this.p.activer(c); this.asseoir(c, l); return; }
    const ids = c.map((m) => m.e.id).join(), a = this.file.get(id); if (a?.ids === ids && this.immobile(c, a)) return; const de = c.map((m): Pose => ({ p: [...m.e.pose.p], q: [...m.e.pose.q] })); this.file.set(id, { pied: !this.p.bloque(c), ids, de, it: this.place(c, de) });
  }
  cherche(module: string) { for (const a of this.file.values()) if (a.ids.split(',').includes(module)) return true; return false; }
  /** Un convoi de cette personne se cherche-t-il une place ? */
  attendu(joueur: string) { return this.p.etat.possede(joueur).some((m) => this.cherche(m.e.id)); }
  /** Sa place est-elle seulement gênée par quelqu'un à pied ? */
  gene(joueur: string) { const l = [...this.file.values()].filter((a) => a.ids.split(',').some((k) => this.p.etat.modules.get(k)?.e.owner === joueur)); return l.length > 0 && l.every((a) => a.pied); }
  /** Celui qui était dedans entre à pied ; sa place l'attend, même s'il revient avant le propriétaire. */
  retenir(s: Session, avant: Position, module: string) { this.assis.set(s.f.id, { avant, module, p: [...s.walk.p] }); }
  /** Ce qu'il faut enregistrer pour lui : coupé pendant la recherche, il reviendra encore dans son siège. */
  position(s: Session): Position | null { const a = this.assis.get(s.f.id); return a && this.surPlace(s, a.p) ? a.avant : null; }
  /** Ceux qui retrouveront leur siège ou l'intérieur : restés sur place, ou debout là où leur véhicule va reparaître. Une charge ne voyage pas ainsi, et l'on ne conduit pas les bras pleins : ceux-là restent où ils sont. */
  private rassis(c: Module[]) {
    return [...this.assis].flatMap(([j, a]) => { const s = this.p.sessions.get(j); if (!s || s.siege || s.walk.aboard || !c.some((m) => m.e.id === a.module)) return []; const i = this.p.etat.tenu(j); if (i?.fret || a.avant.s?.seat?.seat === 0 && i && Math.max(...itemSize(i)) > 0.53) return []; const w = this.p.posMonde(s), k = { x: w[0], z: w[2], hx: 0.9, hz: 0.9, yaw: 0 }; return this.surPlace(s, a.p) || c.some((m) => chevauche(emprise(m.e.pose, m.e.spec, -0.5), k)) ? [{ s, avant: a.avant }] : []; });
  }
  /** Le convoi est là : chacun remonte, les autres n'ont plus rien qui les attend. Rend tous ceux qu'il concernait. */
  private asseoir(c: Module[], l: ReturnType<Revenirs['rassis']>) { const la = [...this.assis].filter(([, q]) => c.some((m) => m.e.id === q.module)).map(([j]) => j); for (const j of la) this.assis.delete(j); for (const { s, avant } of l) this.p.rasseoir(s, avant); return la; }
  /** Sa place exacte est vide, et personne ne s'y tient à pied, sauf ceux qui vont remonter dedans. */
  private libre(c: Module[]) { if (this.p.bloque(c)) return false; const g = this.p.departs.gens(new Set(this.rassis(c).map((r) => r.s))); return !g.length || !c.some((m) => { const e = emprise(m.e.pose, m.e.spec, -0.5); return g.some((k) => chevauche(e, k)); }); }
  private surPlace(s: Session, p: Vec3) { return !s.siege && !s.walk.aboard && Math.hypot(s.walk.p[0] - p[0], s.walk.p[2] - p[2]) < 1.5; }
  private immobile(c: Module[], a: Attente) { return c.every((m, i) => m.e.pose.p.every((v, k) => Object.is(v, a.de[i]!.p[k]))); }

  /** À chaque pas. Vrai si le temps du tour a servi : le rangement des autres convois attend le suivant. */
  avancer(): boolean {
    for (const [j, a] of this.assis) { const m = this.p.etat.modules.get(a.module), s = this.p.sessions.get(j); if (!m || m.actif || this.p.departs.enRoute(a.module) || !s || s.siege || s.walk.aboard) this.assis.delete(j); } // parti, monté ailleurs, ou véhicule ramené autrement
    if (!this.file.size) return false; const p = this.p, fin = performance.now() + PART; let n = 0, travail = false;
    for (const [id, a] of [...this.file]) {
      if (n++ >= ENSEMBLE || performance.now() > fin) break; const c = p.etat.modules.has(id) ? p.etat.convoi(id) : [];
      // dételé, ramené, vendu ou déjà revenu entre-temps
      if (!c.length || c.map((m) => m.e.id).join() !== a.ids || c.some((m) => m.actif || p.departs.enRoute(m.e.id)) || !this.immobile(c, a)) { this.file.delete(id); this.reprendre(a.ids.split(',')); continue; }
      if (!p.resteDehors(c)) { this.file.delete(id); p.departs.descendreCharges(c); continue; } // reparti sans attendre : le convoi garde sa place enregistrée
      if (this.libre(c)) { this.poser(id, c, a, null); travail = true; continue; } // la place s'est libérée
      let r = a.it.next(); while (!r.done && !r.value && performance.now() < fin) r = a.it.next(); if (r.done) this.poser(id, c, a, r.value); travail ||= !r.value || !!r.done;
    }
    return travail;
  }
  /** L'attelage a changé pendant l'attente : chaque morceau encore absent cherche sa place à son tour. */
  private reprendre(ids: string[]) {
    const p = this.p, vus = new Set<string>(); for (const id of ids) { if (vus.has(id) || !p.etat.modules.has(id)) continue; const c = p.etat.convoi(id); for (const m of c) vus.add(m.e.id); if (c.some((m) => m.actif || p.departs.enRoute(m.e.id))) continue; if (p.resteDehors(c)) this.demander(c); else p.departs.descendreCharges(c); }
  }
  private poser(id: string, c: Module[], a: Attente, l: Pose[] | null) {
    const p = this.p, dedans = this.rassis(c); this.file.delete(id); p.activer(c, l ?? undefined); const w = c[0]!.e.pose.p, d = Math.hypot(w[0] - a.de[0]!.p[0], w[2] - a.de[0]!.p[2]), loin = d > 30, la = this.asseoir(c, dedans);
    if (!l) return; const ou = d < 3 ? 'juste à côté' : `à ${loin ? Math.round(d / 10) * 10 : Math.round(d)} m`, pris = a.pied ? 'Quelqu’un se tenait sur votre place' : 'Votre place était prise', texte = `${pris}. Votre convoi vous attend ${ou}. ${endroit(w)}`, siens = new Set(c.map((m) => m.e.owner)), chez = p.etat.joueurs.get(c[0]!.e.owner)?.name;
    for (const j of la) if (!siens.has(j) && p.present(j)) p.info(j, `La place était prise : le convoi${chez ? ' de ' + chez : ''} est garé ${ou}. ${endroit(w)}`);
    for (const j of siens) { const f = p.etat.joueurs.get(j); if (!f) continue; if (!p.present(j)) { p.departs.noter(f, (b) => { (b.missions ??= []).push({ texte }); }); continue; } p.info(j, texte); if (loin && p.etat.noter(f, `convoi-${id}-${Date.now().toString(36)}`, `${texte}.`)) p.moi(f); }
  }

  /** Du plus près au plus loin : juste à côté, l'aire où l'on était garé, puis le bord des routes voisines. Jugée sur le sol réel, à poser dans le même tour. */
  private *place(c: Module[], de: Pose[]): Generator<boolean | void, Pose[]> {
    const p = this.p, g = p.gabarits(c), q = de[0]!.p, id = c[0]!.e.id, siens = new Set(c.map((m) => m.e.id)), non: ReturnType<typeof emprise>[] = []; if (!q.every(Number.isFinite)) return p.trouver(g, p.emprises(siens), q);
    const autres = () => [...p.emprises(siens), ...p.departs.gens(), ...non], sol = (w: Vec3) => p.sol(w, 1.5, 2.5);
    const juger = (l: Pose[]) => { const h = autres(); return l.every((o, i) => !h.some((k) => chevauche(emprise(o, g[i]!.spec, /* de quoi ouvrir une porte */ 0.5), k)) && !chaussee(o.p, g[i]!.spec.wid / 2)) && caler(l, g, sol) && l.every((o, i) => { const v = p.sim.niveau(o.p[0], o.p[2]); return (v === null || v < o.p[1] - 0.2) && !p.surPont(o.p) && !p.ponts.encombre(emprise(o, g[i]!.spec, 0.1)) && !p.heurte(o, g[i]!.spec) && !barre(o, g[i]!.spec); }); };
    while (!p.pretOuTard('retour:' + id, q)) yield true;
    for (let r = 2; r <= 24; r += r < 8 ? 1.5 : 3) for (let k = 0; k < 12; k++) { const x = Math.sin(k * Math.PI / 6) * r, z = Math.cos(k * Math.PI / 6) * r, l = de.map((o): Pose => ({ p: [o.p[0] + x, o.p[1], o.p[2] + z], q: [...o.q] })); if (juger(l)) return l; yield; }
    const a = courDe(q); if (a) for (let k = 0; k < 8; k++) { yield; const l = placeDans(a, g, autres(), [q[0], q[2]], false); if (!l) break; while (!p.pretOuTard(`retour:${id}:${k}`, l[0]!.p)) yield true; if (juger(l)) return l; non.push(...l.map((o, i) => emprise(o, g[i]!.spec, 0.1))); }
    return yield* placeProche(p, c, de);
  }
}
