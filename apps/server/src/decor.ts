/**
 * Le décor que les joueurs emportent. Tant que personne n'y touche, rien n'existe ici : l'objet est dessiné depuis la graine.
 * Pris, il devient un objet comme un autre, à qui l'a pris ; on retient seulement sa place, pour le retirer chez tous et le remettre plus tard.
 */
import { apresArret, aRendre, heureRetour, plancherDe, presentsDe, estScelle, itemDef, itemSize, lieuDecor, PLAFOND_DECOR, prenable, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { decorAilleurs, type DecorTrouve } from '@roader/world/annonces';
import { chevauche } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const RETOUR_H = 72, LOIN = 400, APPROCHE = 700, OUBLI = 900, PAR_ENVOI = 400;
/** Place vidée : quand, par qui, quand elle revient ; la hauteur où l'objet reposait ; son lieu et ce qu'il compte d'objets prenables. */
export type Emportes = Record<string, { t: number; r: number; y: number; j: string; s: string; n: number }>;
export type Ramasser = { lieu: string; cle: string; x: number; y: number; z: number };

export class Decor {
  private sus = new WeakMap<NonNullable<Session['liaison']>, Set<string>>(); private pret = false; /** essais : horloge */ maintenant = () => Date.now();
  constructor(private p: Partie) {}
  /** Décor effacé devant l'objet d'un joueur, avec cet objet : recalculé à chaque ouverture, jamais écrit. */ readonly effaces = new Map<string, string>();
  private get l() { return this.p.etat.decor; }
  /** Avant la première tuile : le sol se charge sans les volumes de ce qui a été emporté. */
  preparer() { if (this.pret || !this.p.etat.recolteOuverte) return; this.pret = true; const vu = this.p.etat.butin.vu, t = this.maintenant(); for (const k in this.l) { const q = this.l[k]!; if (vu && t - vu > 20 * 60_000) q.r = apresArret(k, 0, q.r, vu, t); } for (const k in this.l) this.p.sim.retirer(k, ...lieuDecor(k)); }

  /** La graine confirme que l'objet existe. Calculé hors de la simulation : un bourg jamais visité peut coûter 350 ms. */
  chercher(a: Ramasser): Promise<DecorTrouve | null> { if (!this.p.etat.recolteOuverte) refuser('On ne prend pas encore le décor'); if (!prenable(a.cle)) refuser('Ça ne se prend pas'); return decorAilleurs(a.lieu, a.cle, a.x, a.y, a.z); }
  prendre(s: Session, o: DecorTrouve | null): string | void {
    const P = this.p, e = P.etat, f = s.f; if (!o) return refuser('Cet objet n’est plus là'); const place = o.place, def = prenable(o.cle)!; if (this.effaces.has(place)) refuser('Cet objet n’est plus là'); if (this.l[place]) refuser('Quelqu’un l’a déjà emporté');
    if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (s.chute || s.lit) refuser('Relevez-vous d’abord'); if (e.tenu(f.id)) refuser('Vous avez déjà les mains pleines'); const w = P.posMonde(s), T = itemDef(def).size, r = Math.hypot(T[0], T[2]) / 2;
    // renversé, il a pu rouler à quelques mètres de sa place
    const couche = [...P.sim.couches.values()].some((q) => Math.hypot(q.x - o.p[0], q.z - o.p[2]) < r + 0.3); if (Math.hypot(w[0] - o.p[0], w[2] - o.p[2]) > 3.4 + r + (couche ? 8 : 0) || Math.abs(w[1] - o.p[1]) > 3.2) refuser('Trop loin');
    if (o.dessus.some((k) => !this.l[k])) refuser('Débarrassez d’abord ce qui est posé dessus');
    // l'affaire d'un joueur posée dessus resterait en l'air
    for (const i of e.objets.values()) if (i.loc.at === 'monde' && Math.hypot(i.loc.p[0] - o.p[0], i.loc.p[2] - o.p[2]) < Math.max(T[0], T[2]) / 2 && i.loc.p[1] > o.p[1] + 0.1 && i.loc.p[1] < o.p[1] + T[1] + 0.1) refuser('Débarrassez d’abord ce qui est posé dessus');
    let n = 0; for (const i of e.objets.values()) if (i.ramasse && i.owner === f.id) n++; if (n >= PLAFOND_DECOR) refuser(`Vous avez déjà ${PLAFOND_DECOR} objets pris dans le décor : reposez-en un à sa place`);
    if (estScelle(o.cle) && !P.butin.levier(s)) refuser('Scellé : il faut un outil solide, posé à côté ou dans un véhicule tout près'); P.butin.assezForts(s, itemDef(def).mass);
    const i = e.creerObjet(def, f.id, { at: 'main', player: f.id }, o.teinte ?? itemDef(def).color, o.ou, { ramasse: place }); const t = this.maintenant(), ici = Object.values(this.l).filter((q) => q.s === o.lieu); this.l[place] = { t, r: heureRetour(place, 0, t, /* ils guident le premier trajet : vite revenus */ o.cle.startsWith('panneau_garage') ? 2 : RETOUR_H, presentsDe([...ici, { j: f.id, t }], t), ici.map((q) => q.r)), y: Math.round(o.p[1] * 100) / 100, j: f.id, s: o.lieu, n: o.total }; e.sale('monde', 'decor'); e.mouvement({ genre: 'trouvaille', joueur: f.id, bien: i.id, vers: f.id });
    s.origine = null; this.dire([place], true); P.sim.retirer(place, ...lieuDecor(place)); P.majObjet(i);
  }
  /** Reposé là où il était : il redevient du décor, et la place n'est plus à regarnir. Plein, il reste un meuble posé, avec les affaires de chacun. */
  rendre(i: ItemEnt): string | void {
    const k = i.ramasse, l = i.loc; if (!k || !this.l[k] || l.at !== 'monde' || i.state.open || i.tag.restored || i.tag.signed.length || this.p.etat.objetsDe(i.id).length) return; const [x, , z] = lieuDecor(k); if (Math.hypot(l.p[0] - x, l.p[2] - z) > 0.35 || Math.abs(l.p[1] - this.l[k]!.y) > 0.4) return;
    this.p.etat.oublier('objets', i.id); this.p.sim.objet(i.id, null); this.p.portee.effacer(i.id); this.revenir(k); return 'Remis à sa place';
  }
  private revenir(k: string) { delete this.l[k]; this.p.etat.sale('monde', 'decor'); if (this.effaces.has(k)) return; this.p.sim.remettre(k); this.dire([k], false); }
  /** Une mise à jour a mis du décor là où un joueur avait posé quelque chose : le décor cède la place. */
  effacer(l: readonly string[], objet: string) { const n = l.filter((k) => !this.effaces.has(k)); for (const k of n) { this.effaces.set(k, objet); this.p.sim.retirer(k, ...lieuDecor(k)); } if (n.length) this.dire(n, true); }
  /** L'objet est parti et personne n'est là pour le voir : le décor reprend sa place. */
  private restituer(l: readonly Vec3[]) { for (const [k, id] of this.effaces) { const [x, , z] = lieuDecor(k), q = this.p.etat.objets.get(id)?.loc; if (q?.at === 'monde' && Math.hypot(q.p[0] - x, q.p[2] - z) < 6 || l.some((w) => Math.hypot(w[0] - x, w[2] - z) < LOIN) || !this.libre(k, x, z)) continue; this.effaces.delete(k); if (this.l[k]) continue; this.p.sim.remettre(k); this.dire([k], false); } }
  private dire(l: string[], la: boolean) { for (const s of this.p.sessions.values()) { const c = s.liaison; if (!c) continue; let su = this.sus.get(c); if (!su) this.sus.set(c, su = new Set()); const [x, , z] = this.p.posMonde(s), q = l.filter((k) => { if (!la) return su!.delete(k); const [a, , b] = lieuDecor(k); return !su!.has(k) && Math.hypot(a - x, b - z) < APPROCHE && !!su!.add(k); }); if (q.length) c.envoyer('ev', { k: 'retires', l: q, la }); } }

  /** Une fois par seconde : ce que chacun approche. Une fois sur vingt : ce qui revient. */
  private tour = 0;
  veiller() {
    this.tour++; if (this.effaces.size) { if (!this.p.etat.recolteOuverte) for (const s of this.p.sessions.values()) this.annoncer(s); if (this.tour % 20 === 9) this.restituer([...this.p.sessions.values()].filter((s) => s.liaison).map((s) => this.p.posMonde(s))); }
    if (!this.p.etat.recolteOuverte) return; let vide = true; for (const k in this.l) { vide = !k; break; } if (vide && !this.effaces.size) return;
    for (const s of this.p.sessions.values()) this.annoncer(s); if (this.tour % 20) return;
    const t = this.maintenant(), l = [...this.p.sessions.values()].filter((s) => s.liaison).map((s) => this.p.posMonde(s)); let n = 0; const lieux = new Map<string, { id: string; depuis: number; r: number }[]>(); for (const k in this.l) { const q = this.l[k]!, e = { id: k, depuis: q.t, r: q.r }, L = lieux.get(q.s); if (L) L.push(e); else lieux.set(q.s, [e]); } const tot = new Set<string>(); for (const [s, L] of lieux) for (const k of aRendre(L, this.l[L[0]!.id]!.n, plancherDe(s, 1), t)) tot.add(k);
    for (const k in this.l) { if (this.l[k]!.r > t && !tot.has(k) || n >= 20) continue; const [x, , z] = lieuDecor(k); if (l.some((w) => Math.hypot(w[0] - x, w[2] - z) < LOIN) || !this.libre(k, x, z)) continue; n++; this.revenir(k); }
  }
  annoncer(s: Session) {
    const c = s.liaison; if (!c || !this.p.etat.recolteOuverte && !this.effaces.size) return; let su = this.sus.get(c); if (!su) this.sus.set(c, su = new Set()); const [x, , z] = this.p.posMonde(s), q: string[] = [], loin: string[] = [];
    for (const k of new Set([...(this.p.etat.recolteOuverte ? Object.keys(this.l) : []), ...this.effaces.keys()])) { if (q.length >= PAR_ENVOI) break; const [a, , b] = lieuDecor(k), d = Math.hypot(a - x, b - z); if (d < APPROCHE && !su.has(k)) { su.add(k); q.push(k); } else if (d > OUBLI && su.delete(k)) loin.push(k); } /* trop loin pour suivre cette place : on la rend chez ce joueur, elle sera redite à son approche si elle est toujours vide */ if (loin.length) c.envoyer('ev', { k: 'retires', l: loin, la: false }); if (q.length) c.envoyer('ev', { k: 'retires', l: q, la: true });
  }
  /** Ni véhicule, ni objet posé là. Personne n'est à moins de 400 m, mais un convoi garé ou un meuble peut y être. */
  private libre(k: string, x: number, z: number) {
    const def = k.slice(0, k.indexOf('@')) as ItemKey, T = itemDef(def).size, r = Math.hypot(T[0], T[2]) / 2 + 0.1, e = { x, z, hx: r, hz: r, yaw: 0 }; if (this.p.emprises(new Set(), 0.2).some((v) => chevauche(v, e))) return false;
    for (const i of this.p.etat.objets.values()) if (i.loc.at === 'monde' && !i.butin && Math.hypot(i.loc.p[0] - x, i.loc.p[2] - z) < r + Math.hypot(itemSize(i)[0], itemSize(i)[2]) / 2) return false; return true;
  }
}
