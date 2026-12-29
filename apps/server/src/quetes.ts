/**
 * Quêtes à plusieurs. Une seule avancée pour toute l'équipe, tenue ici : le client demande, le serveur regarde où sont les caisses, qui les porte et qui conduit.
 * On entre sur invitation acceptée, on part quand on veut ; ce qu'on a fait reste acquis et se paie à la fin, même hors ligne.
 */
import { CAISSES_PAR_LOT, convoiGroupe, droitDeVol, EQUIPE_MAX, estRoute, GESTES_QUETE, INVITATION_MS, itemDef, MEMOIRE_PAIE, partsQuete, SIMULTANE_MS, toutesLa, usureDe, type CaisseQuete, type InvitationQuete, type ItemEnt, type LieuTravail, type Quete, type QueteRoute, type Vec3, type VueQuete } from '@roader/content';
import { arrivee, cantonDe } from '@roader/world';
import { comDe } from './communication.ts';
import { aPortee } from './objets.ts';
import type { Partie, Session } from './partie.ts';
import { Routes } from './route.ts';
import { refuser } from './valide.ts';

const ABANDON = 3 * 24 * 3600_000, PRES = 30, RAPPEL = 60_000, ENTRE_GESTES = 1200, DEF = 'caisse_bois' as const;
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]), dans = (p: Vec3, l: LieuTravail) => plat(p, l.p) < arrivee(l) && Math.abs(p[1] - l.p[1]) < 40;

type Groupe = Quete | QueteRoute; const effacee = (q: Groupe): q is QueteRoute => estRoute(q.o);

export class Quetes {
  private ou = new Map<string, Vec3>(); private mains = new Map<string, string>(); private invites = new Map<string, InvitationQuete[]>(); private attente = new Map<string, { par: string; lot: 0 | 1; t: number }>(); private dernier = new Map<string, number>(); private dit = new Map<string, number>(); private buts = new Map<string, string>();
  readonly routes: Routes;
  constructor(private p: Partie) { this.routes = new Routes(p, { presents: (q) => this.presents(q), dire: (q, t, sauf) => this.dire(q, t, sauf), publier: (q) => this.publier(q), nom: (j) => this.nom(j), clore: (q) => this.clore(q), sale: () => this.sale() }); }
  private get e() { return this.p.etat.quetes; }
  private sale() { this.p.etat.sale('monde', 'quetes'); }
  get prises(): string[] { return [...Object.keys(this.e.faits), ...this.toutes.map((q) => q.o.id)]; }
  private get toutes(): Groupe[] { return [...this.e.cours, ...this.e.routes]; }
  /** Quête de cette personne, quelle qu'elle soit : une seule à la fois. */ private groupe(j: string): Groupe | null { return this.toutes.find((q) => q.equipe.includes(j)) ?? null; }
  de(j: string) { return this.e.cours.find((q) => q.equipe.includes(j)) ?? null; }
  private par(id: string) { return this.toutes.find((q) => q.o.id === id) ?? null; }
  private notre(s: Session, id: string): Groupe { const q = this.groupe(s.f.id); return q?.o.id === id ? q : refuser('Vous n’êtes pas de cette équipe'); }
  private mienne(s: Session, id: string): Quete { const q = this.notre(s, id); return effacee(q) ? refuser('Rien de tel dans cette quête') : q; }
  private route(s: Session, id: string): QueteRoute { const q = this.notre(s, id); return effacee(q) ? q : refuser('Rien de tel dans cette quête'); }
  regarder(s: Session, id: string, item: string) { return this.routes.regarder(s, this.route(s, id), item); }
  comparer(s: Session, id: string, item: string) { return this.routes.comparer(s, this.route(s, id), item); }
  private nom(j: string) { return this.p.etat.joueurs.get(j)?.name ?? 'quelqu’un'; }
  private presents(q: Groupe) { return q.equipe.flatMap((j) => { const s = this.p.sessions.get(j); return s?.liaison ? [s] : []; }); }
  private dire(q: Groupe, texte: string, sauf?: string) { for (const s of this.presents(q)) if (s.f.id !== sauf) this.p.info(s.f.id, texte, 'quete'); }
  private publier(q: Groupe) { for (const s of this.presents(q)) this.p.travaux.publier(s.f.id); }
  vue(j: string): VueQuete | null { const q = this.de(j); if (!q) return null; const a = this.attente.get(q.o.id); return { q, but: this.but(q, j), noms: Object.fromEntries(q.equipe.map((k) => [k, this.nom(k)])), attente: a && this.p.t - a.t < SIMULTANE_MS ? { par: a.par, lot: a.lot } : null }; }
  invitations(j: string) { return (this.invites.get(j) ?? []).filter((i) => i.fin > this.p.t && this.par(i.id)); }
  /** Qui est de l'équipe porte les caisses ; personne d'autre. */
  peutPorter(j: string, i: ItemEnt) { return !!i.fret && !!this.par(i.fret.travail)?.equipe.includes(j); }
  /** Le véhicule d'une personne absente s'en va : les caisses restent si quelqu'un d'autre de l'équipe est en jeu. */
  poursuivie(id: string, sauf: string) { const q = this.par(id); return !!q && this.presents(q).some((s) => s.f.id !== sauf); }

  // -------------------------------------------------------------- l'équipe
  prendre(s: Session, id: string): string {
    const p = this.p, o = p.travaux.queteLue(s.f.id, id) ?? refuser('Cette annonce n’est plus là. Les tableaux changent deux fois par jour'), w = p.posMonde(s); if (s.siege || s.walk.aboard) refuser('Descendez lire l’annonce'); if (!dans(w, o.de)) refuser('Approchez-vous du tableau');
    if (this.groupe(s.f.id)) refuser('Une quête à plusieurs à la fois. Finissez l’autre, ou quittez-la depuis le carnet'); if (this.prises.includes(id)) refuser('Une autre équipe s’en est déjà chargée'); if (estRoute(o)) return this.routes.prendre(s, o);
    const D = droitDeVol(o), q: Quete = { o, equipe: [s.f.id], caisses: ([0, 1] as const).flatMap((lot) => Array.from({ length: CAISSES_PAR_LOT }, () => ({ id: '', lot, m: 0, charge: null, livre: null, la: false }))), lots: [{ proche: D, volants: {}, arrive: null }, { proche: D, volants: {}, arrive: null }], pas: 0, gestes: {}, vu: p.rangement.maintenant() };
    this.garnir(q, q.caisses, s); this.e.cours.push(q); this.sale(); p.travaux.publier(); return `${o.titre}. Les caisses sont à vos pieds. Il faudra être au moins deux à l’arrivée`;
  }
  /** Pose des caisses au départ, toutes ou aucune. */
  private garnir(q: Quete, l: CaisseQuete[], s: Session) {
    const p = this.p, places = p.travaux.places(p.posMonde(s), l.length, s.yaw); if (places.length < l.length) refuser('Pas assez de place ici pour les caisses. Faites quelques pas');
    p.travaux.oterCharge(l.map((c) => c.id)); l.forEach((c, k) => { this.oublier(c.id); const i = p.etat.creerObjet(DEF, null, { at: 'monde', p: places[k]!, yaw: s.yaw }, itemDef(DEF).color, q.o.de.label, { fret: { travail: q.o.id, kg: q.o.kg, nom: q.o.lots[c.lot] } }); c.id = i.id; c.m = 0; c.la = false; p.majObjet(i); });
  }
  private oublier(id: string) { this.ou.delete(id); this.mains.delete(id); }
  inviter(s: Session, id: string, j: string): string {
    const p = this.p, q = this.notre(s, id), a = p.sessions.get(j); if (!a?.liaison || j === s.f.id) return refuser('Cette personne n’est pas en jeu'); if (!s.f.friends.includes(j) && plat(p.posMonde(a), p.posMonde(s)) > PRES) refuser('Invitez vos contacts, ou quelqu’un tout près');
    if (comDe(p)?.bloque(s.f.id, j)) refuser('Invitation impossible'); if (q.equipe.includes(j)) refuser(`${a.f.name} est déjà de l’équipe`); if (q.equipe.length >= EQUIPE_MAX) refuser('L’équipe est au complet'); if (this.groupe(j)) refuser(`${a.f.name} a déjà une quête en cours`);
    const l = this.invitations(j); if (l.some((i) => i.id === id)) refuser('L’invitation est déjà partie'); if (l.length >= 3) refuser(`${a.f.name} a déjà plusieurs invitations`);
    this.invites.set(j, [...l, { id, titre: q.o.titre, de: s.f.id, nom: s.f.name, fin: p.t + INVITATION_MS }]); p.travaux.publier(j); p.info(j, `${s.f.name} vous propose « ${q.o.titre} »`, 'quete'); return `Invitation envoyée à ${a.f.name}`;
  }
  repondre(s: Session, id: string, oui: boolean): string {
    const j = s.f.id, i = this.invitations(j).find((k) => k.id === id) ?? refuser('Cette invitation n’est plus valable'), q = this.par(id)!; if (oui) { if (this.groupe(j)) refuser('Vous avez déjà une quête en cours'); if (q.equipe.length >= EQUIPE_MAX) refuser('L’équipe est au complet'); }
    this.invites.set(j, this.invitations(j).filter((k) => k.id !== id)); if (!oui) { this.p.travaux.publier(j); this.p.info(i.de, `${s.f.name} préfère ne pas venir`); return 'Invitation déclinée'; }
    q.equipe.push(j); this.sale(); this.p.portee.voir(s, true); this.publier(q); this.dire(q, `${s.f.name} rejoint l’équipe`, j); return `Vous êtes de l’équipe : ${q.o.titre}`;
  }
  quitter(s: Session, id: string): string {
    const q = this.notre(s, id), j = s.f.id, i = this.p.etat.tenu(j); if (i?.fret?.travail === id) { this.p.poserCharge(i, this.p.posMonde(s)); s.origine = null; } q.equipe.splice(q.equipe.indexOf(j), 1); this.buts.delete(j); const a = this.attente.get(id); if (a?.par === j) this.attente.delete(id);
    if (!q.equipe.length) { this.clore(q); this.p.travaux.publier(); return 'L’équipe est dissoute, l’annonce repart au tableau'; } this.sale(); this.publier(q); this.p.travaux.publier(j); this.dire(q, `${s.f.name} quitte l’équipe`); return 'Vous quittez l’équipe. Votre part sera versée si les autres vont au bout';
  }
  private clore(q: Groupe) { if (effacee(q)) { this.routes.vider(q); this.routes.oublier(q.o.id); for (const j of q.equipe) this.buts.delete(j); this.e.routes.splice(this.e.routes.indexOf(q), 1); this.sale(); return; } for (const c of q.caisses) this.oublier(c.id); this.p.travaux.oterCharge(q.caisses.map((c) => c.id)); this.attente.delete(q.o.id); this.dernier.delete(q.o.id); this.dit.delete(q.o.id); for (const j of q.equipe) this.buts.delete(j); this.e.cours.splice(this.e.cours.indexOf(q), 1); this.sale(); }
  /** Compte effacé : la personne sort de toutes les équipes. */
  effacer(j: string) { this.invites.delete(j); const q = this.groupe(j); if (!q) return; q.equipe.splice(q.equipe.indexOf(j), 1); this.buts.delete(j); if (!q.equipe.length) this.clore(q); this.sale(); }
  /** Caisse perdue, partie avec un véhicule rangé, ou arrivée sans avoir fait la route : une neuve au départ. */
  refaire(s: Session, id: string): string {
    const p = this.p, g = this.notre(s, id); if (effacee(g)) return this.routes.refaire(s, g); const q = g; if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (!dans(p.posMonde(s), q.o.de)) refuser(`Les neuves sont à ${q.o.de.label}`);
    const l = q.caisses.filter((c) => !c.la && this.perdue(q, c)); if (!l.length) refuser('Aucune caisse ne manque'); this.garnir(q, l, s); this.sale(); this.publier(q); return l.length > 1 ? `${l.length} caisses neuves. Leur route est à refaire` : 'Une caisse neuve. Sa route est à refaire';
  }
  private perdue(q: Quete, c: CaisseQuete) { const w = this.place(c); return !w || dans(w, q.o.vers) && c.m < this.requis(q); }
  private requis = (q: Quete) => droitDeVol(q.o) * 0.5;

  // -------------------------------------------------------------- les caisses
  private place(c: CaisseQuete): Vec3 | null { const p = this.p, i = p.etat.objets.get(c.id); if (!i) return null; if (i.loc.at === 'main') { const s = p.sessions.get(i.loc.player); return s ? p.posMonde(s) : null; } return p.posObjet(i); }
  /** Convoi qui emporte la caisse, dans la soute ou dans des mains. */
  private convoi(c: CaisseQuete): string | null { const p = this.p, l = p.etat.objets.get(c.id)?.loc, s = l?.at === 'main' ? p.sessions.get(l.player) : null, m = l?.at === 'module' ? l.module : s?.siege?.module ?? s?.walk.aboard ?? null; return m && p.corps(m) ? (p.sim.head(m)?.id ?? m) : null; }
  private but(q: Quete, j: string): 'de' | 'vers' {
    if (toutesLa(q)) return 'vers'; const s = this.p.sessions.get(j), mod = s?.siege?.module ?? s?.walk.aboard ?? null, tete = mod && this.p.corps(mod) ? (this.p.sim.head(mod)?.id ?? mod) : null, reste = q.caisses.filter((c) => !c.la);
    if (reste.some((c) => { const l = this.p.etat.objets.get(c.id)?.loc; return l?.at === 'main' && l.player === j || !!tete && this.convoi(c) === tete; })) return 'vers'; return reste.some((c) => { const w = this.place(c); return !w || dans(w, q.o.de); }) ? 'de' : 'vers';
  }
  private avancer(q: Quete) {
    const p = this.p, bord = new Map<string, Set<number>>(); let change = false; for (const c of q.caisses) { const t = this.convoi(c); if (t) (bord.get(t) ?? bord.set(t, new Set()).get(t)!).add(c.lot); }
    for (const c of q.caisses) {
      const i = p.etat.objets.get(c.id), w = this.place(c); if (!i || !w || !w.every(Number.isFinite)) { this.ou.delete(c.id); continue; } const l = i.loc; if (l.at === 'main') this.mains.set(c.id, l.player);
      const main = this.mains.get(c.id) ?? null, tete = this.convoi(c); if (!c.charge && main && l.at === 'module') { c.charge = main; change = true; }
      const a = this.ou.get(c.id), d = a ? plat(a, w) : 0; if (!a || d >= 0.3) this.ou.set(c.id, [...w]); 
      if (a && d >= 0.3 && !c.la) { const lot = q.lots[c.lot], r = plat(w, q.o.vers.p), melange = !!tete && bord.get(tete)!.size > 1, volant = tete ? [...p.sessions.values()].find((s) => s.liaison && s.siege?.seat === 0 && s.siege.module === tete)?.f.id : l.at === 'main' ? l.player : undefined;
        if (d > 25) lot.proche = Math.min(lot.proche, r); // un saut n'est pas un trajet, et ce qu'il a franchi ne se paie plus
        else if (melange) { if (volant && p.t - (this.dit.get(q.o.id) ?? -1e9) > RAPPEL) { this.dit.set(q.o.id, p.t); p.info(volant, 'Les deux lots sont dans le même convoi : cette route ne compte pas', 'quete'); } }
        else { c.m += d; if (r < lot.proche) { if (volant && q.equipe.includes(volant)) lot.volants[volant] = (lot.volants[volant] ?? 0) + lot.proche - r; lot.proche = r; } if (p.tick % 600 < 20) this.sale(); } }
      if (!c.la && l.at === 'monde' && dans(w, q.o.vers) && c.m >= this.requis(q)) { c.la = true; c.livre ??= main; change = true; const lot = q.lots[c.lot]; if (lot.arrive === null && q.caisses.every((k) => k.lot !== c.lot || k.la)) { lot.arrive = p.t; this.dire(q, `Le lot « ${q.o.lots[c.lot]} » est arrivé`); } if (toutesLa(q)) this.dire(q, 'Tout est là. Une personne à chaque lot, et rebranchez ensemble'); }
    }
    if (change) { this.sale(); this.publier(q); }
  }
  /** Geste à deux : une personne à chaque lot, presque au même instant. */
  geste(s: Session, id: string, item: string): string {
    const p = this.p, q = this.mienne(s, id), j = s.f.id, c = q.caisses.find((k) => k.id === item) ?? refuser('Cette caisse n’est pas à votre équipe'), i = p.etat.objets.get(item), w = i && p.posObjet(i); if (!toutesLa(q)) refuser('Il manque encore des caisses'); if (!i || i.loc.at !== 'monde' || !w || !dans(w, q.o.vers)) refuser(`La caisse doit être posée à ${q.o.vers.label}`);
    if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (p.etat.tenu(j)) refuser('Il faut les mains libres'); if (!aPortee(p, s, i!, 3.2)) refuser('Trop loin'); if (p.t - (this.dernier.get(id) ?? -1e9) < ENTRE_GESTES) refuser('Un instant');
    const a = this.attente.get(id), libre = !a || p.t - a.t >= SIMULTANE_MS; if (!libre && a.par !== j && a.lot === c.lot && q.equipe.includes(a.par)) return `${this.nom(a.par)} tient déjà ce lot. Prenez l’autre : ${q.o.lots[c.lot ? 0 : 1]}`;
    if (libre || a.par === j || a.lot === c.lot || !q.equipe.includes(a.par)) { this.attente.set(id, { par: j, lot: c.lot, t: p.t }); this.publier(q); return `Vous tenez le contact. À l’autre lot, maintenant : ${q.o.lots[c.lot ? 0 : 1]}`; }
    this.attente.delete(id); this.dernier.set(id, p.t); q.pas++; for (const k of [a.par, j]) q.gestes[k] = (q.gestes[k] ?? 0) + 1; this.sale(); if (q.pas < GESTES_QUETE) { this.publier(q); this.dire(q, `Contact ${q.pas} sur ${GESTES_QUETE}`, j); return `Contact ${q.pas} sur ${GESTES_QUETE}`; } return this.payer(q, j);
  }
  /** Clôture et paie d'un seul tenant : rien ne se paie deux fois. */
  private payer(q: Quete, qui: string): string {
    const p = this.p, e = p.etat, c = cantonDe(q.o.de), parts = partsQuete(q), groupe = convoiGroupe(q), gens = new Set([...q.equipe, ...Object.keys(parts)]); this.clore(q); this.e.faits[q.o.id] = p.t; let dit = 'La ligne est rallumée';
    for (const j of gens) {
      const f = e.joueurs.get(j); if (!f || e.parti(j)) continue; const n = parts[j] ? Math.max(1, Math.round(parts[j]! * usureDe(p.travaux.usure(f, c)))) : 0, texte = n ? `La ligne est rallumée : ${n} crédits${groupe ? ', prime de convoi comprise' : ''}` : 'La ligne est rallumée. Rien à vous verser : aucune part du travail';
      if (n) { e.solde(f, n, 0, { genre: 'quete', reference: q.o.id }); f.paies = [...(f.paies ?? []).filter((k) => p.t - k.t < MEMOIRE_PAIE), { c, t: p.t }]; e.noter(f, 'quete-ligne', 'La ligne est rallumée. Il fallait être plusieurs.'); p.moi(f); }
      if (j === qui) dit = texte; else if (p.present(j)) p.info(j, texte, 'quete'); else if (n) p.departs.noter(f, (b) => { (b.missions ??= []).push({ texte: `« ${q.o.titre} » est finie, votre part : ${n} crédits` }); });
    }
    p.travaux.publier(); return dit;
  }

  // -------------------------------------------------------------- trois fois par seconde
  suivre() {
    const p = this.p, h = p.rangement.maintenant(), dt = this.routes.pas(); for (const q of this.toutes) {
      const l = this.presents(q); if (!l.length) { if (h - q.vu > ABANDON) { this.clore(q); p.travaux.publier(); } continue; } if (h - q.vu > 600_000) { q.vu = h; this.sale(); }
      if (effacee(q)) { this.routes.suivre(q, l, dt); continue; } this.avancer(q); const a = this.attente.get(q.o.id); if (a && p.t - a.t >= SIMULTANE_MS) { this.attente.delete(q.o.id); this.publier(q); } for (const s of l) { const b = this.but(q, s.f.id); if (this.buts.get(s.f.id) !== b) { this.buts.set(s.f.id, b); p.travaux.publier(s.f.id); } }
    }
    for (const [j, l] of this.invites) { const n = this.invitations(j); if (n.length === l.length) continue; if (n.length) this.invites.set(j, n); else this.invites.delete(j); p.travaux.publier(j); }
    if (p.tick % 1200 < 20) for (const [k, t] of Object.entries(this.e.faits)) if (p.t - t > 3600_000) { delete this.e.faits[k]; this.sale(); }
  }
}
