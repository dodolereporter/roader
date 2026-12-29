/** Qui a le droit de savoir où est quelqu'un. Un choix par personne, dans son téléphone : tout le monde, ses amis, personne. Un blocage l'emporte toujours, dans les deux sens.
 *  Le monde reste commun : à portée de vue, chacun se voit. Au-delà, une position non partagée ne part jamais, ni celle du convoi, qui la dirait aussi bien. */
import type { ModuleEnt, Vec3 } from '@roader/content';
import type { Bac, PontPhase } from '@roader/protocol';
import { comDe } from './communication.ts';
import type { Partie, Session } from './partie.ts';

/** Arrivée et départ, en mètres : un véhicule y tient dans quelques points, il ne clignote pas à la limite. */ export const VUE = 800, PERTE = 900;
/** Drapeau d'un joueur vu dans le monde mais qui ne figure pas sur la carte. */ export const DISCRET = 512;
type Suivi = { liaison: Session['liaison']; /** véhicules que ce joueur ne connaît pas */ tus: Set<string> };
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export class Partage {
  private suivis = new WeakMap<Session, Suivi>();
  constructor(private p: Partie) {}
  /** `qui` peut-il connaître la place de `cible`, où qu'elle soit ? */
  voit(qui: string, cible: string): boolean {
    const com = qui === cible ? null : comDe(this.p); if (!com?.discret()) return true; if (com.bloque(qui, cible)) return false;
    const c = com.partage(cible); return c === 'tous' || c === 'amis' && (!!this.p.etat.joueurs.get(cible)?.friends.includes(qui) || com.contact(cible, qui) || com.routes.montre(cible, qui));
  }
  private suivi(s: Session) { let q = this.suivis.get(s); if (!q || q.liaison !== s.liaison) this.suivis.set(s, q = { liaison: s.liaison, tus: new Set() }); return q; }
  /** Ceux dont ce convoi dit la place : propriétaires et gens à bord. */
  private gens(id: string): Set<string> {
    const { sim, etat, sessions } = this.p, l = new Set<string>(), c = new Set(sim.chain((sim.head(id) ?? { id }).id).map((m) => m.id)); c.add(id);
    for (const m of c) { const e = etat.modules.get(m); if (e) l.add(e.e.owner); } for (const o of sessions.values()) { const m = o.siege?.module ?? o.walk.aboard; if (m && c.has(m)) l.add(o.f.id); } return l;
  }
  /** Un convoi où l'on a un bien, ou dans lequel on se trouve, reste toujours connu. */
  private permis(s: Session, id: string) { if (!comDe(this.p)?.discret()) return true; const l = this.gens(id); if (l.has(s.f.id)) return true; for (const j of l) if (!this.voit(s.f.id, j)) return false; return true; }
  private montre(s: Session, id: string, connu: boolean) { const b = this.p.corps(id); return this.permis(s, id) || !!b && plat(this.p.sim.pose(b).p, this.p.posMonde(s)) < (connu ? PERTE : VUE); }
  /** À l'arrivée : ce qui n'est pas dit est retenu comme inconnu. */
  accueillir(s: Session, l: ModuleEnt[]) { this.suivis.delete(s); const { tus } = this.suivi(s); return l.filter((e) => { const ok = this.montre(s, e.id, false); if (!ok) tus.add(e.id); return ok; }); }
  /** Le véhicule a changé, ou entre en jeu : à jour chez qui peut le connaître. */
  dire(e: ModuleEnt) { for (const s of this.p.sessions.values()) if (s.liaison) { const { tus } = this.suivi(s), tu = tus.has(e.id); if (this.montre(s, e.id, !tu)) { tus.delete(e.id); s.liaison.envoyer('mod', e); if (tu) this.rouvrir(s, e.id); } else if (!tu) this.taire(s, tus, e.id); } }
  oublier(id: string) { for (const s of this.p.sessions.values()) if (s.liaison && !this.suivi(s).tus.delete(id)) s.liaison.envoyer('moddel', id); }
  private taire(s: Session, tus: Set<string>, id: string) { tus.add(id); s.liaison!.envoyer('moddel', id); for (const f of this.p.ponts.phases()) if (f.module === id) s.liaison!.envoyer('pont', this.pont(s, f)); }
  private rouvrir(s: Session, id: string) { for (const f of this.p.ponts.phases()) if (f.module === id) s.liaison!.envoyer('pont', f); }
  /** À chaque instantané : `droit` garde la réponse d'un convoi pour ce joueur. Vrai si ses positions peuvent partir. */
  suivre(s: Session, id: string, tete: string, d: number, droit: Map<string, boolean>): boolean {
    const { tus } = this.suivi(s), tu = tus.has(id); let ok = droit.get(tete); if (ok === undefined) droit.set(tete, ok = this.permis(s, id)); ok ||= d < (tu ? VUE : PERTE);
    if (ok && tu) { const m = this.p.etat.modules.get(id); if (!m) return false; tus.delete(id); m.e.pose = this.p.sim.pose(this.p.corps(id)!); s.liaison!.envoyer('mod', m.e); this.rouvrir(s, id); } else if (!ok && !tu) this.taire(s, tus, id); return ok;
  }
  /** `cible` est-elle au loin et cachée pour ce joueur, à cet endroit ? Absent, il est loin de tout. */
  cache(qui: string, cible: string, w: Vec3) { if (this.voit(qui, cible)) return false; const s = this.p.sessions.get(qui); return !s?.liaison || plat(this.p.posMonde(s), w) > VUE; }
  /** Qui a équipé le bac était sur son quai : de qui se cache, on ne dit pas le nom. */
  bac(s: Session, b: Bac): Bac { return b.slots.some((q) => q && !this.voit(s.f.id, q.by)) ? { ...b, slots: b.slots.map((q) => q && !this.voit(s.f.id, q.by) ? { ...q, by: '', name: '' } : q) } : b; }
  connait(s: Session, module: string) { return !this.suivi(s).tus.has(module); }
  /** Un pont élévateur ne nomme pas le véhicule qu'on ne doit pas connaître. */
  pont(s: Session, f: PontPhase): PontPhase { return f.module && !this.connait(s, f.module) ? { ...f, module: null } : f; }
}
