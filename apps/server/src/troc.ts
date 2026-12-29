/** Échanges entre joueurs : deux offres, deux verrous, deux confirmations, une seule exécution. */
import { isCar, itemDef, MAX_TRAILERS, PLAFOND_DECOR, vehiculeDe, type ItemEnt } from '@roader/content';
import type { Receipt, Trade, TradeOffer } from '@roader/protocol';
import { nouvelId, type Module } from './etat.ts';
import { incessible, descendre, nomDe } from './objets.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

interface Echange { t: Trade; /** état des biens au moment du verrou */ vu: Record<string, string> }
const vide = (): TradeOffer => ({ items: [], modules: [], credits: 0 }), PORTEE = 25, ABSENCE = 10_000;
export class Trocs {
  private en = new Map<string, Echange>(); private refus = new Map<string, number>();
  constructor(private p: Partie) {}
  /** Biens proposés dans l'échange de ce joueur : les deux les voient, où qu'ils soient. */
  offert(j: string) { const e = this.de(j); return e ? new Set([...e.t.offers[e.t.a]!.items, ...e.t.offers[e.t.b]!.items]) : null; }
  de(j: string) { for (const e of this.en.values()) if (e.t.a === j || e.t.b === j) return e; return null; }
  private trouver(id: string, j: string) { const e = this.en.get(id); return e && (e.t.a === j || e.t.b === j) ? e : null; }
  private publier(e: Echange) { this.p.dire(e.t.a, 'trade', e.t); this.p.dire(e.t.b, 'trade', e.t); }
  rappeler(j: string) { const e = this.de(j); if (e) this.p.dire(j, 'trade', e.t); }
  private rapprocher(a: Session, b: Session) { const x = this.p.posMonde(a), y = this.p.posMonde(b); return Math.hypot(x[0] - y[0], x[2] - y[2]) < PORTEE; }

  proposer(s: Session, avec: string) {
    const o = this.p.sessions.get(avec); if (!o?.liaison || o === s) return refuser('Ce joueur n’est pas là'); if (!this.rapprocher(s, o)) refuser('Rapprochez-vous pour échanger');
    if (s.siege && this.p.vitesse(s.siege.module) > 1 || o.siege && this.p.vitesse(o.siege.module) > 1) refuser('Un échange se fait à l’arrêt');
    const deja = this.de(s.f.id); if (deja) { if (deja.t.a === avec || deja.t.b === avec) return deja.t; refuser('Vous avez déjà un échange en cours'); } if (this.de(avec)) refuser(`${o.f.name} est déjà en plein échange`);
    if ((this.refus.get(avec + ' ' + s.f.id) ?? 0) > this.p.t) refuser(`${o.f.name} a décliné. Laissez-lui un moment`);
    const a = s.f.id, t: Trade = { id: nouvelId('e_'), a, b: avec, offers: { [a]: vide(), [avec]: vide() }, locked: { [a]: false, [avec]: false }, confirmed: { [a]: false, [avec]: false } }, e = { t, vu: {} };
    this.en.set(t.id, e); this.publier(e); this.p.info(avec, `${s.f.name} vous propose un échange`); return t;
  }
  annuler(id: string, j: string) { const e = this.trouver(id, j); if (!e) return refuser('Cet échange est déjà terminé'); if (j === e.t.b) this.refus.set(e.t.b + ' ' + e.t.a, this.p.t + 30_000); this.fermer(e, `${nomDe(this.p, j)} a quitté l’échange`, j); }
  private fermer(e: Echange, texte: string, sauf = '') { this.en.delete(e.t.id); for (const j of [e.t.a, e.t.b]) { this.p.dire(j, 'trade', null); if (j !== sauf) this.p.info(j, texte); } }
  /** Toute modification annule les deux validations. */
  private rouvrir(e: Echange) { for (const j of [e.t.a, e.t.b]) { e.t.locked[j] = false; e.t.confirmed[j] = false; } e.vu = {}; }
  private verifier(j: string, o: TradeOffer): { items: ItemEnt[]; modules: Module[] } {
    const f = this.p.etat.joueurs.get(j)!; if (o.credits > f.credits) refuser('Pas assez de crédits');
    const items = o.items.map((k) => {
      const i = this.p.etat.objets.get(k); if (!i || i.owner !== j) return refuser('Un objet de l’offre n’est plus à son propriétaire'); { const q = this.p.etat.porteur(i), v = vehiculeDe(q.loc); this.p.departs.arrive(q.id); if (v) this.p.departs.arrive(v); } const d = itemDef(i.def);
      if (incessible(i)) refuser(`${d.label} ne s’échange pas`);
      const porte = this.p.etat.porteur(i); if (porte !== i && porte.loc.at === 'main' && porte.loc.player !== j) refuser(`${d.label} est dans un meuble que porte ${nomDe(this.p, porte.loc.player)}`);
      if (i.loc.at === 'main' && i.loc.player !== j) refuser(`${d.label} est dans les mains de ${nomDe(this.p, i.loc.player)}`); return i;
    });
    const modules = o.modules.map((k) => {
      const m = this.p.etat.modules.get(k); if (!m?.actif || m.e.owner !== j) return refuser('Un module de l’offre n’est plus à son propriétaire'); if (m.e.travail) refuser(`${m.e.name} vous est confiée : elle se ramène, elle ne s’échange pas`);
      if (this.p.vitesse(k) > 0.4) refuser(`${m.e.name} roule encore`); if (this.p.bac.enTraversee(k)) refuser('Attendez l’accostage'); return m;
    });
    return { items, modules };
  }
  private empreinte(o: TradeOffer) {
    return JSON.stringify([o, o.items.map((k) => { const i = this.p.etat.objets.get(k)!; return [i.owner, i.def, i.color, i.part, i.tag.signed, i.tag.restored]; }), o.modules.map((k) => { const m = this.p.etat.modules.get(k)!; return [m.e.owner, m.revPlan, m.e.marks.length]; })]);
  }
  offrir(id: string, j: string, o: TradeOffer) {
    const e = this.trouver(id, j) ?? refuser('Cet échange est terminé'); this.verifier(j, o); e.t.offers[j] = o; this.rouvrir(e); for (const k of [e.t.a, e.t.b]) { const s = this.p.sessions.get(k); if (s) this.p.portee.offrir(s, o.items); } this.publier(e);
  }
  verrouiller(id: string, j: string, on: boolean) {
    const e = this.trouver(id, j) ?? refuser('Cet échange est terminé'); if (on) { this.verifier(j, e.t.offers[j]!); e.vu[j] = this.empreinte(e.t.offers[j]!); } e.t.locked[j] = on; for (const k of [e.t.a, e.t.b]) e.t.confirmed[k] = false; this.publier(e);
  }
  /** Renvoie le reçu si les deux ont confirmé. Répéter la demande relit le reçu sans rien rejouer. */
  confirmer(id: string, j: string): Receipt | null {
    const fait = this.p.etat.recus.get(id); if (fait && (fait.a === j || fait.b === j)) return fait;
    const e = this.trouver(id, j) ?? refuser('Cet échange est terminé'), { a, b } = e.t; if (!e.t.locked[a] || !e.t.locked[b]) refuser('Les deux offres doivent être verrouillées');
    e.t.confirmed[j] = true; if (!e.t.confirmed[a] || !e.t.confirmed[b]) { this.publier(e); return null; }
    try { return this.executer(e); } catch (x) { if (this.en.has(id)) { this.rouvrir(e); this.publier(e); } throw x; }
  }
  private executer(e: Echange): Receipt {
    const p = this.p, { a, b } = e.t, sa = p.sessions.get(a), sb = p.sessions.get(b); if (!sa?.liaison || !sb?.liaison) return refuser('L’autre joueur est absent'); if (!this.rapprocher(sa, sb)) refuser('Rapprochez-vous pour conclure');
    const oa = e.t.offers[a]!, ob = e.t.offers[b]!; if (![oa, ob].some((o) => o.items.length || o.modules.length || o.credits)) refuser('Les deux offres sont vides');
    // tout est vérifié avant la première écriture : ensuite plus rien ne peut échouer
    const ba = this.verifier(a, oa), bb = this.verifier(b, ob); for (const [j, recoit, donne] of [[a, bb, ba], [b, ba, bb]] as const) { const r = recoit.items.filter((i) => i.ramasse).length; if (!r) continue; let n = r - donne.items.filter((i) => i.ramasse).length; for (const i of this.p.etat.objets.values()) if (i.ramasse && i.owner === j) n++; if (n > PLAFOND_DECOR) refuser(`${nomDe(this.p, j)} aurait trop d’objets pris dans le décor`); } for (const j of [a, b]) if (this.empreinte(e.t.offers[j]!) !== e.vu[j]) refuser('Un bien a changé depuis l’accord. Relisez l’échange');
    for (const m of [...ba.modules, ...bb.modules]) if (p.aBord(m.e.id).length) refuser(`Il y a encore quelqu’un dans ${m.e.name}`);
    for (const [j, plus, moins] of [[a, bb, ba], [b, ba, bb]] as const) for (const auto of [true, false]) {
      const n = (l: Module[]) => l.filter((m) => isCar(m.e.spec.kind) === auto).length; if (n(plus.modules) && n(p.etat.possede(j).filter((m) => !m.e.travail)) + n(plus.modules) - n(moins.modules) > (auto ? 3 : MAX_TRAILERS)) refuser(`${nomDe(p, j)} n’a plus de place pour ce module`);
    }
    const net = ob.credits - oa.credits, donnes = new Set([...oa.items, ...ob.items]); this.en.delete(e.t.id);
    const ordre = net > 0 ? [[b, -net], [a, net]] as const : [[a, net], [b, -net]] as const; if (net) for (const [j, c] of ordre) p.etat.solde(p.etat.joueurs.get(j)!, c, 0, { genre: 'echange', reference: e.t.id });
    for (const [de, vers, l] of [[a, b, ba], [b, a, bb]] as const) {
      const livres = new Set(l.modules.map((m) => m.e.id)), cedes = new Set(l.items.map((i) => i.id)); // ce qui part dans ce sens-ci, et lui seul, voyage ensemble
      for (const m of l.modules) {
        const s = p.etat.suivant(m.e.id); if (m.e.tow) { p.sim.unhitch(m.e.id); m.e.tow = null; } if (s) { p.sim.unhitch(s.e.id); s.e.tow = null; p.majModule(s); }
        // ce qui n'est pas dans l'offre retourne au dépôt à son propriétaire
        for (const i of p.etat.objetsDe(m.e.id)) if (!donnes.has(i.id) && i.owner && i.owner !== vers) { descendre(p, i); p.deplacer(i, { at: 'consigne', player: i.owner }); }
        for (const i of p.etat.toutDe(m.e.id)) if (i.emprunt && i.owner === vers) { delete i.emprunt; p.majObjet(i); } // le sien, prêté à bord : il est rentré
        m.e.owner = vers; m.e.access = 'amis'; delete m.e.conduite; p.corps(m.e.id)!.owner = vers; p.dernierPilote.delete(m.e.id); p.majModule(m, true); p.etat.mouvement({ genre: 'echange', bien: m.e.id, de, vers, reference: e.t.id });
      }
      for (const i of l.items) {
        i.owner = vers; delete i.partage; delete i.emprunt; delete i.prete; p.etat.mouvement({ genre: 'echange', bien: i.id, de, vers, reference: e.t.id });
        // un meuble cédé ne garde que ce qui est aussi dans l'offre ; le reste revient au dépôt de l'ancien propriétaire
        for (const q of p.etat.objetsDe(i.id)) if (!cedes.has(q.id)) p.deplacer(q, { at: 'consigne', player: donnes.has(q.id) ? de : q.owner ?? de });
        if (i.loc.at === 'meuble' && cedes.has(i.loc.meuble)) { p.majObjet(i); continue; }
        if (livres.has(vehiculeDe(i.loc) ?? '')) { p.majObjet(i); continue; } // livré avec sa caravane, à sa place
        descendre(p, i); const main = p.etat.tenu(vers); p.deplacer(i, i.loc.at === 'main' && (!main || donnes.has(main.id)) ? { at: 'main', player: vers } : { at: 'consigne', player: vers });
      }
    }
    for (const s of [sa, sb]) s.origine = null;
    const r: Receipt = { id: e.t.id, at: Date.now(), a, b, offers: { [a]: oa, [b]: ob } }; p.etat.recu(r); for (const s of [sa, sb]) p.moi(s.f); p.chocs.regler(); return r;
  }
  livrer(r: Receipt) { for (const j of [r.a, r.b]) { this.p.dire(j, 'trade', null); this.p.dire(j, 'ev', { k: 'recu', receipt: r }); const f = this.p.etat.joueurs.get(j); if (f && !this.p.present(j)) this.p.departs.noter(f, (b) => { (b.missions ??= []).push({ par: j === r.a ? r.b : r.a, texte: 'a conclu l’échange avec vous' }); }); } }
  surveiller() {
    for (const e of [...this.en.values()]) { const a = this.p.sessions.get(e.t.a), b = this.p.sessions.get(e.t.b), parti = [a, b].some((s) => !s || !s.liaison && this.p.t - s.depart > ABSENCE);
      if (parti) this.fermer(e, 'Échange abandonné, chacun garde ses affaires'); else if (!this.rapprocher(a!, b!)) this.fermer(e, 'Vous vous êtes éloignés, l’échange est annulé'); }
    if (this.refus.size > 200) this.refus.clear();
  }
}
