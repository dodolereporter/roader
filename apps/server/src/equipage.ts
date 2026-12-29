/** Groupe de route : quelques personnes qui roulent ensemble et se voient sur la carte. On y entre en acceptant, on en sort d'un geste.
 *  Entrer, c'est se montrer à ceux qui y sont ; eux ne se montrent au nouveau venu que s'ils l'ont invité, ou s'ils le veulent bien.
 *  Il s'ajoute au partage de position, sans passer par-dessus : « personne » reste « personne », et un blocage l'emporte. */
import { GROUPE_MAX, type GroupeRoute, type InvitationRoute, type TrajetRoute } from '@roader/protocol';
import type { Communication } from './communication.ts';
import { nouvelId } from './etat.ts';
import { refuser } from './valide.ts';

export interface Equipage { id: string; membres: string[]; trajet: TrajetRoute | null; /** « qui|à qui » : le premier a accepté que le second voie sa place */ accords: string[]; /** dernière présence de chacun */ vus: Record<string, number> }
const INVITE_MS = 5 * 60_000, /** absent plus longtemps, on ne roule plus avec eux */ ABSENCE_MS = 6 * 3600_000, HEURE = 3600_000;

export class Routes {
  private invites = new Map<string, number>();
  constructor(private com: Communication) {}
  private get l() { return this.com.p.etat.routes; }
  de(j: string): Equipage | null { return this.l.find((g) => g.membres.includes(j)) ?? null; }
  ensemble(a: string, b: string) { return !!this.de(a)?.membres.includes(b); }
  /** `cible` se montre-t-elle à `qui` par le groupe ? Au retour d'une longue absence, plus rien ne se montre. */
  montre(cible: string, qui: string) { const g = this.de(cible); return !!g && g.membres.includes(qui) && g.accords.includes(`${cible}|${qui}`) && Date.now() - (g.vus[cible] ?? 0) < ABSENCE_MS + HEURE; }
  private sale() { this.com.p.etat.sale('monde', 'routes'); }
  vue(j: string): GroupeRoute | null { const g = this.de(j); return g && { id: g.id, membres: g.membres.map((id) => ({ id, nom: this.com.nom(id), ...(id !== j && this.com.partage(j) === 'amis' && !this.com.p.partage.voit(id, j) && { cache: true as const }) })), ...(g.trajet && { trajet: g.trajet }) }; }
  invitations(j: string): InvitationRoute[] { const t = Date.now(), l: InvitationRoute[] = []; for (const [k, fin] of this.invites) { const [de, a] = k.split('|') as [string, string]; if (fin < t) this.invites.delete(k); else if (a === j) l.push({ de, nom: this.com.nom(de) }); } return l; }
  private publier(g: Equipage) { this.sale(); for (const j of g.membres) this.com.direRoute(j); }
  /** Les invitations envoyées ne survivent ni à un départ ni à un changement de groupe. */
  private reprendre(j: string) { for (const k of [...this.invites.keys()]) { const [de, a] = k.split('|') as [string, string]; if (de === j) { this.invites.delete(k); this.com.direRoute(a); } } }
  inviter(j: string, a: string) {
    const g = this.de(j); if (g?.membres.includes(a)) refuser(`${this.com.nom(a)} est déjà du groupe`); if (g && g.membres.length >= GROUPE_MAX) refuser('Le groupe est au complet'); if (!this.com.p.present(a)) refuser(`${this.com.nom(a)} n’est pas sur la route`);
    this.invites.set(`${j}|${a}`, Date.now() + INVITE_MS); this.com.direRoute(a);
  }
  repondre(j: string, de: string, oui: boolean) {
    const k = `${de}|${j}`, bonne = (this.invites.get(k) ?? 0) >= Date.now(); this.invites.delete(k); if (!oui || !bonne) { this.com.direRoute(j); if (oui) refuser('Cette invitation n’est plus valable'); return; }
    if (this.de(j)) refuser('Quittez d’abord votre groupe'); let g = this.de(de); if (g && g.membres.length >= GROUPE_MAX) refuser('Le groupe est au complet'); if (g?.membres.some((m) => this.com.bloque(m, j))) refuser('Vous ne pouvez pas rejoindre ce groupe');
    const t = Date.now(); this.reprendre(j); if (!g) this.l.push(g = { id: nouvelId('r_'), membres: [de], trajet: null, accords: [], vus: { [de]: t } }); for (const m of g.membres) g.accords.push(`${j}|${m}`); g.accords.push(`${de}|${j}`); g.membres.push(j); g.vus[j] = t; this.publier(g);
    for (const m of g.membres) if (m !== j) this.com.p.info(m, `${this.com.nom(j)} rejoint votre groupe de route${this.com.partage(m) === 'amis' && !this.com.p.partage.voit(j, m) ? ', sans voir votre position' : ''}`);
  }
  /** Se montrer à un membre que l'on n'a pas invité soi-même. */
  montrer(j: string, a: string) { const g = this.de(j), k = `${j}|${a}`; if (j === a || !g?.membres.includes(a)) return refuser('Cette personne n’est plus dans le groupe'); if (!g.accords.includes(k)) { g.accords.push(k); this.publier(g); } }
  /** Au retour, puis d'heure en heure : qui est resté longtemps absent ne fait plus partie du groupe. */
  revenir(j: string) { const g = this.de(j); if (!g) return; if (Date.now() - (g.vus[j] ?? 0) > ABSENCE_MS) this.quitter(j); else { g.vus[j] = Date.now(); this.sale(); } }
  passer() { for (const g of [...this.l]) for (const j of [...g.membres]) if (this.com.p.present(j)) { g.vus[j] = Date.now(); this.sale(); } else if (Date.now() - (g.vus[j] ?? 0) > ABSENCE_MS) this.quitter(j); }
  quitter(j: string) {
    this.reprendre(j); const g = this.de(j); if (!g) return; g.membres.splice(g.membres.indexOf(j), 1); g.accords = g.accords.filter((k) => !k.split('|').includes(j)); delete g.vus[j]; if (g.trajet?.par === j) g.trajet = null; const reste = [...g.membres];
    if (g.membres.length < 2) this.l.splice(this.l.indexOf(g), 1); this.sale(); for (const m of [j, ...reste]) this.com.direRoute(m); for (const m of reste) this.com.p.info(m, g.membres.length < 2 ? `${this.com.nom(j)} quitte la route. Le groupe est fini` : `${this.com.nom(j)} quitte votre groupe de route`);
  }
  trajet(j: string, t: Omit<TrajetRoute, 'par'> | null) { const g = this.de(j) ?? refuser('Vous n’êtes dans aucun groupe'); g.trajet = t && { ...t, par: j }; this.publier(g); }
  /** Deux personnes qui se bloquent ne roulent plus ensemble : celle qui bloque s'en va. */
  separer(j: string, a: string) { this.invites.delete(`${j}|${a}`); this.invites.delete(`${a}|${j}`); if (this.ensemble(j, a)) this.quitter(j); else { this.com.direRoute(j); this.com.direRoute(a); } }
  /** Partie effacée. */
  effacer(j: string) { for (const k of [...this.invites.keys()]) if (k.split('|').includes(j)) this.invites.delete(k); this.quitter(j); }
}
