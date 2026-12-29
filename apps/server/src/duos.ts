/** Gestes à deux : l'un propose, l'autre accepte ou laisse passer. Le serveur choisit la place et l'instant commun ; chacun s'y rend à pied, par ses propres commandes. */
import { DUO_MAX, GESTES_DUO, type CleDuo, type GesteDuo, type Vec3 } from '@roader/content';
import { WALK_GROUPS } from '@roader/physics';
import type { DuoPlace, Ev } from '@roader/protocol';
import { comDe } from './communication.ts';
import { nouvelId } from './etat.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

export const PORTEE_DUO = 3, DELAI_INVITATION = 10_000, APPROCHE = 1600, MARGE = 500;
const ENTRE_DEUX = 1500, REPOS_REFUS = 45_000, /** entre deux invitations montrées à la même personne, même sans réponse */ REPOS_PAIRE = 25_000, TOLERANCE_SOL = 200, DENIVELE = 0.45, VU = 60;
interface Invitation { id: string; a: string; b: string; geste: CleDuo; fin: number; /** l'autre ne la voit pas : blocage, sourdine, refus récent */ muette: boolean }
interface Duo { id: string; a: string; b: string; geste: CleDuo; debut: number; fin: number; pa: DuoPlace; pb: DuoPlace; /** où le geste a lieu */ lieu: Vec3; /** qui l'a appris : ceux-là apprennent aussi sa fin */ vus: Set<string> }
const plat = (a: Vec3 | readonly number[], b: Vec3 | readonly number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);
export class Duos {
  private inv = new Map<string, Invitation>(); private en = new Map<string, Duo>(); private envoi = new Map<string, number>(); private refus = new Map<string, number>(); private fermes = new Set<string>(); private sol = new Map<string, number>(); /** dernier geste tiré, par personne */ private dernier = new Map<string, CleDuo>();
  constructor(private p: Partie) {}
  de(j: string) { for (const d of this.en.values()) if (d.a === j || d.b === j) return d; return null; }
  /** À pied, debout, hors de tout véhicule. Un pied qui décolle un instant, sur une marche ou un cahot, ne compte pas. */
  private debout(s: Session | undefined): s is Session { if (!s?.liaison || s.siege || s.chute || s.lit || s.walk.aboard) return false; if (s.walk.ground) { this.sol.set(s.f.id, this.p.t); return true; } return this.p.t - (this.sol.get(s.f.id) ?? -1e9) < TOLERANCE_SOL; }
  /** Debout et les mains libres : rien de porté, pas de récolte, pas d'échange. */
  private libre(s: Session | undefined): s is Session { return this.debout(s) && !this.p.etat.tenu(s.f.id) && !this.p.recolte.occupe(s.f.id) && !this.p.trocs.de(s.f.id); }
  /** Rien de solide entre deux points, à hauteur de genou et de poitrine. */
  private voie(x: Vec3, y: Vec3) { const v: Vec3 = [y[0] - x[0], y[1] - x[1], y[2] - x[2]], l = Math.hypot(...v); if (l > 0.05) for (const h of [0.5, 1.2]) if (this.p.sim.rayon([x[0], x[1] + h, x[2]], [v[0] / l, v[1] / l, v[2] / l], l, WALK_GROUPS)) return false; return true; }
  /** Un corps tient-il là, au niveau du milieu ? Rend le sol, ou null : meuble, mur, véhicule ou marche. */
  private tient(x: number, y: number, z: number): number | null { const s = this.p.solPieds([x, y, z]); if (s === null || Math.abs(s - y) > DENIVELE || !this.p.debout([x, s + 0.04, z])) return null; const q: Vec3 = [x, s, z]; for (const m of this.p.sim.mods.values()) if (!m.carried && this.p.distModule(q, m) < 0.25) return null; return s; }
  /** Sol libre pour deux : d'abord là où ils sont, puis un peu à côté, et tout le tour où le geste les emmène. */
  private place(x: Vec3, y: Vec3, cap: number, g: GesteDuo): { m: Vec3; cap: number } | null {
    const c: Vec3 = [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2], R = Math.max(g.ecart / 2, g.rayon - 0.26);
    for (const r of [0, 0.4, 0.8, 1.2]) for (let k = 0; k < (r ? 8 : 1); k++) {
      const a = cap + Math.PI / 2 + k * 0.7854, mx = c[0] + Math.sin(a) * r, mz = c[2] + Math.cos(a) * r, my = this.tient(mx, c[1], mz); if (my === null) continue; const m: Vec3 = [mx, my, mz]; let ok = this.voie(x, m) && this.voie(y, m);
      for (let i = 0; ok && i < 8; i++) { const b = cap + i * 0.7854, px = mx + Math.sin(b) * R, pz = mz + Math.cos(b) * R, s = this.tient(px, my, pz); ok = s !== null && this.voie(m, [px, s, pz]); } if (ok) return { m, cap };
    } return null;
  }
  /** Geste à plusieurs versions : l'ordre dans lequel les essayer. Au hasard, celle que l'un des deux vient de faire en dernier. */
  private tirer(geste: CleDuo, a: string, b: string): CleDuo[] {
    const v = [...((GESTES_DUO[geste] as GesteDuo).tirage ?? [geste])] as CleDuo[]; for (let i = v.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [v[i], v[k]] = [v[k]!, v[i]!]; }
    const deja = (c: CleDuo) => Number(this.dernier.get(a) === c) + Number(this.dernier.get(b) === c); return v.sort((x, y) => deja(x) - deja(y));
  }
  private menace(w: Vec3) { for (const m of this.p.sim.mods.values()) { if (m.carried) continue; const v = this.p.vitesse(m.id); if (v > 0.8 && this.p.distModule(w, m) < 1.2 + v * 0.9) return true; } return false; }

  inviter(s: Session, avec: string, geste: CleDuo) {
    const g: GesteDuo = GESTES_DUO[geste], a = s.f.id, o = this.p.sessions.get(avec); if (!g) refuser('Geste inconnu'); if (!o?.liaison || o === s) return refuser('Ce joueur n’est pas là');
    if (!this.libre(s)) refuser(this.debout(s) ? 'Il faut avoir les mains libres' : 'Il faut être debout, à pied'); if (this.de(a)) refuser('Finissez d’abord ce geste'); const x = this.p.posMonde(s), y = this.p.posMonde(o); if (plat(x, y) > PORTEE_DUO || Math.abs(x[1] - y[1]) > 1.5) refuser('Rapprochez-vous');
    if ((this.envoi.get(a) ?? 0) > this.p.t) refuser('Doucement, une chose à la fois'); this.envoi.set(a, this.p.t + ENTRE_DEUX);
    for (const i of [...this.inv.values()]) if (i.a === a) this.clore(i, 'annulee');
    // un blocage ou une sourdine ne se distingue pas d'une distraction : l'invitation s'éteint d'elle-même. Seul un « non merci » choisi se dit
    const muette = this.fermes.has(avec) || !!comDe(this.p)?.bloque(a, avec) || this.repose(avec, a) || !this.libre(o) || !!this.de(avec) || [...this.inv.values()].some((i) => i.b === avec && !i.muette);
    const i: Invitation = { id: nouvelId('d_'), a, b: avec, geste, fin: this.p.t + DELAI_INVITATION, muette }; this.inv.set(i.id, i); if (!muette) { this.refus.set(avec + ' ' + a, this.p.t + REPOS_PAIRE); this.p.dire(avec, 'ev', { k: 'invitation', id: i.id, de: a, geste, fin: i.fin }); } return { id: i.id, fin: i.fin };
  }
  /** Celui-ci laisse-t-il l'autre tranquille en ce moment ? */ private repose(b: string, a: string) { return (this.refus.get(b + ' ' + a) ?? 0) > this.p.t; }
  /** L'invitation disparaît chez l'invité seul ; celui qui propose attend l'expiration, sans rien apprendre. */
  private taire(i: Invitation) { if (i.muette) return; i.muette = true; this.p.dire(i.b, 'ev', { k: 'invitation-close', id: i.id, raison: 'fermee' }); }
  repondre(s: Session, id: string, oui: boolean) {
    const i = this.inv.get(id); if (!i || i.b !== s.f.id || i.muette) return refuser('Trop tard'); if (!oui) { this.taire(i); this.inv.delete(id); this.refus.set(i.b + ' ' + i.a, this.p.t + REPOS_REFUS); this.p.dire(i.a, 'ev', { k: 'invitation-close', id, raison: 'refusee' }); return; } if (comDe(this.p)?.bloque(i.a, i.b)) { this.taire(i); return refuser('Trop tard'); }
    const a = this.p.sessions.get(i.a); if (!this.libre(s)) return refuser(this.debout(s) ? 'Il faut avoir les mains libres' : 'Il faut être debout, à pied'); if (!this.libre(a) || this.de(i.a) || this.de(i.b)) { this.clore(i, 'annulee'); return refuser('Ce n’est plus possible'); }
    const pa = this.p.posMonde(a), ps = this.p.posMonde(s), l = plat(pa, ps); if (l > PORTEE_DUO + 1 || Math.abs(pa[1] - ps[1]) > DENIVELE + l * 0.35) { this.clore(i, 'annulee'); return refuser('Le terrain ne s’y prête pas'); } if (this.menace(pa) || this.menace(ps)) { this.clore(i, 'annulee'); return refuser('Un véhicule arrive'); }
    // le plus grand lève le bras, l'autre tourne dessous
    const [A, B] = a.f.avatar.taille >= s.f.avatar.taille ? [a, s] : [s, a], x = this.p.posMonde(A), y = this.p.posMonde(B), cap = l > 0.05 ? Math.atan2(y[0] - x[0], y[2] - x[2]) : A.yaw, libre = this.voie(x, y); let o: { m: Vec3; cap: number } | null = null, geste = i.geste; if (libre) for (geste of this.tirer(i.geste, i.a, i.b)) if ((o = this.place(x, y, cap, GESTES_DUO[geste]))) break; if (!o) { this.clore(i, 'annulee'); return refuser('Il n’y a pas la place'); }
    this.dernier.set(i.a, geste); this.dernier.set(i.b, geste); const g: GesteDuo = GESTES_DUO[geste], d = g.ecart / 2;
    const u = [Math.sin(cap), Math.cos(cap)] as const, debut = this.p.t + APPROCHE, m = o.m, duo: Duo = { id: nouvelId('d_'), a: A.f.id, b: B.f.id, geste, debut, fin: debut + (g.tenu ? DUO_MAX : g.duree) * 1000, pa: { p: [m[0] - u[0] * d, m[2] - u[1] * d], cap }, pb: { p: [m[0] + u[0] * d, m[2] + u[1] * d], cap: Math.atan2(-u[0], -u[1]) }, lieu: m, vus: new Set() };
    this.inv.delete(id); for (const k of [...this.inv.values()]) if ([k.a, k.b].some((j) => j === i.a || j === i.b)) this.clore(k, 'annulee'); this.p.dire(i.a, 'ev', { k: 'invitation-close', id, raison: 'fermee' }); this.p.dire(i.b, 'ev', { k: 'invitation-close', id, raison: 'fermee' }); this.en.set(duo.id, duo); this.montrer(duo);
  }
  /** Le geste s'annonce à ceux qui sont là, puis à qui arrive ou revient pendant qu'il dure : tous le voient au même instant du mouvement. */
  private montrer(d: Duo) {
    const e: Ev = { k: 'duo', id: d.id, geste: d.geste, a: d.a, b: d.b, debut: d.debut, pa: d.pa, pb: d.pb };
    for (const [j, s] of this.p.sessions) { if (!s.liaison) { d.vus.delete(j); continue; } if (!d.vus.has(j) && (j === d.a || j === d.b || plat(this.p.posMonde(s), d.lieu) < VU)) { d.vus.add(j); this.p.dire(j, 'ev', e); } }
  }
  /** Quelqu'un vient d'entrer, ou de recharger sa page : il ne sait plus rien. */
  oublier(j: string) { for (const d of this.en.values()) if (d.a === j || d.b === j) this.rompre(d); else d.vus.delete(j); }
  recevoir(s: Session, on: boolean) { if (on) this.fermes.delete(s.f.id); else { this.fermes.add(s.f.id); for (const i of [...this.inv.values()]) if (i.b === s.f.id) this.taire(i); } }
  private clore(i: Invitation, raison: 'expiree' | 'annulee') { this.inv.delete(i.id); this.p.dire(i.a, 'ev', { k: 'invitation-close', id: i.id, raison }); if (!i.muette) this.p.dire(i.b, 'ev', { k: 'invitation-close', id: i.id, raison }); }
  private rompre(d: Duo) { this.en.delete(d.id); for (const j of new Set([d.a, d.b, ...d.vus])) this.p.dire(j, 'ev', { k: 'duo-fin', id: d.id }); }
  /** À chaque pas : expirations, éloignement, et rupture nette dès que l'un des deux n'y est plus. */
  veiller() {
    for (const i of [...this.inv.values()]) {
      if (this.p.t >= i.fin) { this.clore(i, 'expiree'); continue; } const a = this.p.sessions.get(i.a), b = this.p.sessions.get(i.b); if (!this.libre(a)) { this.clore(i, 'annulee'); continue; }
      if (!i.muette && (!this.libre(b) || plat(this.p.posMonde(a), this.p.posMonde(b)) > PORTEE_DUO + 1)) this.taire(i);
    }
    for (const d of [...this.en.values()]) {
      if (this.p.t > d.fin) { this.rompre(d); continue; } const a = this.p.sessions.get(d.a), b = this.p.sessions.get(d.b); if (!this.libre(a) || !this.libre(b)) { this.rompre(d); continue; }
      const x = this.p.posMonde(a), y = this.p.posMonde(b); if (this.menace(x) || this.menace(y)) { this.rompre(d); continue; } const e = Math.max(plat(x, [d.pa.p[0], 0, d.pa.p[1]]), plat(y, [d.pb.p[0], 0, d.pb.p[1]]));
      // pendant l'approche on peut encore renoncer en s'éloignant ; une fois commencé, un pas suffit
      if (this.p.t < d.debut + MARGE ? e > PORTEE_DUO + 0.5 : e > 0.35) this.rompre(d); else this.montrer(d);
    }
    if (this.sol.size > 400) this.sol.clear(); if (this.dernier.size > 400) this.dernier.clear(); if (this.refus.size > 400) for (const [k, t] of this.refus) if (t < this.p.t) this.refus.delete(k); if (this.envoi.size > 400) for (const [k, t] of this.envoi) if (t < this.p.t) this.envoi.delete(k);
  }
}
