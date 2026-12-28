/**
 * Comptes facultatifs. La mémoire fait foi, comme pour le reste du monde ; chaque changement part dans la même transaction que les fiches.
 * Une partie n'a qu'une clé à la fois : le jeton du navigateur tant qu'elle est sans compte, puis le compte seul. Au rattachement le jeton est retiré pour toujours.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { START_CREDITS } from '@roader/content';
import type { ClefGardee, ResumePartie, Session as Profil } from '@roader/protocol';
import type { Communication } from './communication.ts';
import { Corbeille, CORBEILLE_MS } from './corbeille.ts';
import { empreinteDe, nouvelId, type Etat, type Fiche } from './etat.ts';
import { alea, hacher, type CleFournisseur, type Identite } from './fournisseurs.ts';
import { portes } from './acquis.ts';
import type { Partie } from './partie.ts';

const JOUR = 86_400_000;
/** Le cookie vit plus longtemps que la session : si le compte perd sa dernière connexion pendant une absence, il l'ouvre encore. 400 jours, le plus que les navigateurs acceptent. */
export const COOKIE_JOURS = 400;
/** Fin d'une session qui ne finit pas : la dernière clé d'un compte sans connexion. Écrite en clair dans la base, pour qu'une version d'avant ne l'efface pas non plus. */
export const SANS_FIN = Date.UTC(2100, 0, 1);
export const SESSION_JOURS = 90, SESSION_MAX_JOURS = 365, BILLET_MS = 120_000, DEPART_MS = 600_000, PARTIES_MAX = 10, SESSIONS_MAX = 20;
export interface Compte { id: string; partie: string | null; cree: number; /** connexions disparues sans que le joueur le veuille, marquées pour la corbeille */ perdus: { m: string; le: number }[] }
interface Lien { fournisseur: CleFournisseur; sujet: string; compte: string; le: number; rappel: string | null; /** dernier passage chez le fournisseur */ vu: number }
export interface SessionCompte { empreinte: string; compte: string; fournisseur: CleFournisseur; cree: number; expire: number; /** laissée de côté pendant que quelqu'un d'autre se sert du navigateur */ cote?: boolean }
/** Demande de connexion en route chez le fournisseur. */
export interface Depart { fournisseur: CleFournisseur; verifieur: string; nonce: string; /** session à laquelle ajouter ce fournisseur, sinon connexion simple */ lier: string | null; expire: number }
/** Laissez-passer pour une seule entrée en jeu. Une fois entré, il ne sert plus qu'aux photos, le temps de la liaison. */
interface Billet { joueur: string; session: string; expire: number; fermer: ((r: string) => void) | null; pris: boolean }
export type Rattachement = { etat: 'fait' | 'rien' | /** gardée de côté dans le compte, sans question */ 'cote' | 'ailleurs' | 'plein' | /** jeton que rien n'ouvre ici, pour l'instant : à garder */ 'inconnu' } | { etat: 'choix'; ici: ResumePartie; /** null : il n'en a plus */ compte: ResumePartie | null; /** plus de place dans le compte */ plein: boolean; /** compte sans connexion : ce n'est peut-être pas la même personne, on propose de ne rien rattacher */ laisser?: boolean };
/** Clé d'une partie que seul son compte ouvre : aucun jeton ne peut donner cette empreinte. */
const FERMEE = 'compte:';

export class Comptes {
  comptes = new Map<string, Compte>(); identites = new Map<string, Lien>(); sessions = new Map<string, SessionCompte>(); parties = new Map<string, { compte: string; ancien: string | null; le: number }>();
  private anciens = new Map<string, string>(); private billets = new Map<string, Billet>();
  /** chiffre les demandes en route ; neuve à chaque démarrage */ private cle = randomBytes(32); /** `state` déjà revenus, le temps qu'ils périment */ private servis = new Map<string, number>(); /** sessions qui viennent de supprimer leur compte : la même demande, répétée, reçoit la même réponse */ private finies = new Map<string, { fin: number; definitif: boolean }>(); readonly corbeille: Corbeille;
  /** connexions prouvées qui attendent une réponse du joueur, par session */ private attentes = new Map<string, { no: string; f: CleFournisseur; i: Identite; expire: number }>();
  constructor(public etat: Etat, private partie: Partie, private com: Communication, secret: string) { this.corbeille = new Corbeille(etat, partie, com, secret); }

  async charger() {
    const bd = this.etat.bd, n = Number;
    for (const r of await bd.lire<{ id: string; partie: string | null; cree_le: string; perdus: Compte['perdus'] }>('select * from comptes')) this.comptes.set(r.id, { id: r.id, partie: r.partie, cree: n(r.cree_le), perdus: r.perdus });
    for (const r of await bd.lire<{ fournisseur: CleFournisseur; sujet: string; compte: string; lie_le: string; rappel: string | null; vu_le: string | null }>('select * from identites')) this.identites.set(`${r.fournisseur}:${r.sujet}`, { fournisseur: r.fournisseur, sujet: r.sujet, compte: r.compte, le: n(r.lie_le), rappel: r.rappel, vu: n(r.vu_le ?? r.lie_le) });
    for (const r of await bd.lire<{ empreinte: string; compte: string; fournisseur: CleFournisseur; cree_le: string; expire_le: string }>('select * from sessions_compte')) this.sessions.set(r.empreinte, { empreinte: r.empreinte, compte: r.compte, fournisseur: r.fournisseur, cree: n(r.cree_le), expire: n(r.expire_le) });
    for (const r of await bd.lire<{ joueur: string; compte: string; ancien: string | null; le: string }>('select * from parties_compte')) { this.parties.set(r.joueur, { compte: r.compte, ancien: r.ancien, le: n(r.le) }); if (r.ancien) this.anciens.set(r.ancien, r.joueur); }
    await this.corbeille.charger(); this.purger();
  }
  private ecrireCompte(c: Compte) { this.etat.joindre('insert into comptes (id, partie, cree_le, perdus) values ($1, $2, $3, $4::text::jsonb) on conflict (id) do update set partie = excluded.partie, perdus = excluded.perdus', [c.id, c.partie, c.cree, JSON.stringify(c.perdus)]); }
  private ecrireLien(l: Lien) { this.etat.joindre('insert into identites (fournisseur, sujet, compte, lie_le, rappel, vu_le) values ($1, $2, $3, $4, $5, $6) on conflict (fournisseur, sujet) do update set rappel = excluded.rappel, vu_le = excluded.vu_le', [l.fournisseur, l.sujet, l.compte, l.le, l.rappel, l.vu]); }
  private ecrireSession(s: SessionCompte) { this.etat.joindre('insert into sessions_compte (empreinte, compte, fournisseur, cree_le, expire_le) values ($1, $2, $3, $4, $5) on conflict (empreinte) do update set expire_le = excluded.expire_le, cree_le = excluded.cree_le', [s.empreinte, s.compte, s.fournisseur, s.cree, s.expire]); }

  // -------------------------------------------------------------- départ chez le fournisseur
  /** La demande voyage dans le cookie du navigateur, chiffrée : le serveur ne garde rien, donc personne ne peut chasser la demande d'un autre. */
  partir(d: Omit<Depart, 'expire'>): { state: string; cookie: string } {
    const state = alea(), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', this.cle, iv), b = Buffer.concat([c.update(JSON.stringify({ ...d, expire: Date.now() + DEPART_MS, state: hacher(state) }), 'utf8'), c.final()]);
    return { state, cookie: Buffer.concat([iv, c.getAuthTag(), b]).toString('base64url') };
  }
  /** Un `state` ne sert qu'une fois, dans le navigateur qui l'a reçu, avec le fournisseur prévu. */
  revenir(state: string, cookie: string | null, f: CleFournisseur): Depart | null {
    let d: Depart & { state: string }; try { const b = Buffer.from(cookie ?? '', 'base64url'), o = createDecipheriv('aes-256-gcm', this.cle, b.subarray(0, 12), { authTagLength: 16 }); o.setAuthTag(b.subarray(12, 28)); d = JSON.parse(Buffer.concat([o.update(b.subarray(28)), o.final()]).toString('utf8')); } catch { return null; }
    const t = Date.now(); for (const [k, x] of this.servis) if (x < t) this.servis.delete(k); else break; if (d.state !== hacher(state) || d.expire < t || this.servis.has(d.state)) return null; this.servis.set(d.state, t + DEPART_MS); return d.fournisseur === f ? d : null;
  }

  // -------------------------------------------------------------- compte et session
  /** Ouvre une session pour cette identité ; crée le compte à la première visite. Rend le cookie, connu du seul navigateur. */
  connecter(f: CleFournisseur, i: Identite): string {
    let l = this.identites.get(`${f}:${i.sujet}`); if (!l) { const c = this.perdue(f, i); if (c) l = this.ajouter(c.id, f, i); } if (!l) { const c: Compte = { id: nouvelId('c_'), partie: null, cree: Date.now(), perdus: [] }; this.comptes.set(c.id, c); this.ecrireCompte(c); l = this.ajouter(c.id, f, i); } else this.revoir(l, i);
    const cookie = alea(), t = Date.now(), s: SessionCompte = { empreinte: hacher(cookie), compte: l.compte, fournisseur: f, cree: t, expire: t + SESSION_JOURS * JOUR };
    const siennes = [...this.sessions.values()].filter((x) => x.compte === l.compte).sort((a, b) => a.cree - b.cree); for (const x of siennes.slice(0, Math.max(0, siennes.length - SESSIONS_MAX + 1))) this.fermer(x, 'Vous êtes connecté sur trop d’appareils, reconnectez-vous ici');
    this.sessions.set(s.empreinte, s); this.ecrireSession(s); return cookie;
  }
  /** Compte vivant qui avait cette connexion et l'a perdue sans le vouloir : elle lui revient, sauf s'il en a repris une du même genre. */
  private perdue(f: CleFournisseur, i: Identite): Compte | null { const m = this.corbeille.marque(f, i.sujet); return [...this.comptes.values()].find((c) => c.perdus.some((q) => q.m === m) && !this.liens(c.id).some((l) => l.fournisseur === f)) ?? null; }
  /** Plus aucune connexion, et quelque chose à perdre. */
  seul(compte: string) { return this.orphelin(compte) && !!(this.siennes(compte).length || this.jetees(compte).length); }
  /** Le navigateur tient un compte sans connexion, et quelqu'un arrive par une autre : est-ce la même personne ? On demande avant de lier. */
  hesiter(s: SessionCompte, f: CleFournisseur, i: Identite): boolean {
    if (!this.seul(s.compte) || this.compteDe(f, i) === s.compte) return false; const t = Date.now(); for (const [k, a] of this.attentes) if (a.expire < t) this.attentes.delete(k); this.attentes.set(s.empreinte, { no: alea(), f, i, expire: t + DEPART_MS }); return true;
  }
  private compteDe(f: CleFournisseur, i: Identite) { return this.identites.get(`${f}:${i.sujet}`)?.compte ?? this.perdue(f, i)?.id ?? null; }
  attente(s: SessionCompte) { const a = this.attentes.get(s.empreinte); return a && a.expire > Date.now() ? { no: a.no, fournisseur: a.f, identite: a.i, /** elle ouvre déjà un autre compte */ autre: this.compteDe(a.f, a.i) !== null } : null; }
  /** Celle-là seulement : une autre question a pu arriver entre-temps. */
  oublierAttente(s: SessionCompte, no: string) { if (this.attentes.get(s.empreinte)?.no === no) this.attentes.delete(s.empreinte); }
  private ajouter(compte: string, f: CleFournisseur, i: Identite): Lien {
    const m = this.corbeille.marque(f, i.sujet), fin = Date.now() + SESSION_JOURS * JOUR; for (const c of this.comptes.values()) if (c.perdus.some((q) => q.m === m)) { c.perdus = c.perdus.filter((q) => q.m !== m); this.ecrireCompte(c); }
    for (const s of [...this.sessions.values()]) if (s.compte === compte && s.cote) this.fermer(s, 'Ce compte a retrouvé une connexion'); // le navigateur d'un autre n'a plus à le garder
    for (const s of this.sessions.values()) if (s.compte === compte && s.expire > fin) { s.cree = Date.now(); s.expire = fin; this.ecrireSession(s); } // le compte a de nouveau une porte : ses sessions finissent comme les autres
    const l: Lien = { fournisseur: f, sujet: i.sujet, compte, le: Date.now(), rappel: i.rappel, vu: i.le ?? Date.now() }; this.identites.set(`${f}:${i.sujet}`, l); this.ecrireLien(l); return l;
  }
  private revoir(l: Lien, i: Identite) { l.vu = i.le ?? Date.now(); if (i.rappel) l.rappel = i.rappel; this.ecrireLien(l); }
  /** Ajoute un fournisseur au compte ouvert. */
  lier(s: SessionCompte, f: CleFournisseur, i: Identite): 'fait' | 'pris' | 'deja' {
    const l = this.identites.get(`${f}:${i.sujet}`); if (l) { if (l.compte !== s.compte) return 'pris'; this.revoir(l, i); return 'fait'; } if (this.liens(s.compte).some((x) => x.fournisseur === f)) return 'deja'; const p = this.perdue(f, i); if (p && p.id !== s.compte && this.seul(p.id)) return 'pris'; /* ce compte-là n'a plus qu'elle */ this.ajouter(s.compte, f, i); return 'fait';
  }
  liens(compte: string) { return [...this.identites.values()].filter((l) => l.compte === compte); }
  delier(s: SessionCompte, f: string): Lien | null { const l = this.liens(s.compte), q = l.find((x) => x.fournisseur === f); if (!q || l.length < 2) return null; this.oterLien(q); for (const x of [...this.sessions.values()]) if (x.compte === s.compte && x.fournisseur === f && x !== s) this.fermer(x, 'Vous avez été déconnecté de votre compte'); return q; }
  private oterLien(l: Lien) { this.identites.delete(`${l.fournisseur}:${l.sujet}`); this.etat.joindre('delete from identites where fournisseur = $1 and sujet = $2', [l.fournisseur, l.sujet]); }
  sessionDe(cookie: string | null): SessionCompte | null { const s = cookie ? this.sessions.get(hacher(cookie)) : null; if (!s) return null; if (s.expire > Date.now()) return s; if (this.orphelin(s.compte)) { s.expire = SANS_FIN; this.ecrireSession(s); return s; } this.fermer(s, 'Votre connexion a expiré'); return null; }
  /** Repousse la fin d'une session qui sert, une fois par jour, sans jamais dépasser un an. */
  prolonger(s: SessionCompte): boolean { const e = Math.min(Date.now() + SESSION_JOURS * JOUR, s.cree + SESSION_MAX_JOURS * JOUR); if (e - s.expire < JOUR) return false; s.expire = e; this.ecrireSession(s); return true; }
  fermer(s: SessionCompte, raison: string) { this.sessions.delete(s.empreinte); this.etat.joindre('delete from sessions_compte where empreinte = $1', [s.empreinte]); for (const [k, b] of this.billets) if (b.session === s.empreinte) { this.billets.delete(k); b.fermer?.(raison); } }
  fermerTout(compte: string, raison: string) { for (const s of [...this.sessions.values()]) if (s.compte === compte) this.fermer(s, raison); }

  // -------------------------------------------------------------- parties
  resume(f: Fiche): ResumePartie { let objets = 0; for (const i of this.etat.objets.values()) if (i.owner === f.id) objets++; return { id: f.id, nom: f.name, credits: f.credits, vehicules: this.etat.possede(f.id).length, objets, notes: f.journal.filter((j) => j.done).length, vu: this.partie.present(f.id) ? Date.now() : f.vu ?? 0 }; }
  /** A-t-on commencé quelque chose : apparence, noms, peinture, meubles, contacts, conversations, trouvailles ? Alors on demandera. */
  entamee(f: Fiche): boolean { if (f.debut && f.debut !== this.etat.empreinteDebut(f) || this.com.sert(f.id)) return true; const r = this.resume(f); return r.credits !== START_CREDITS || f.mat !== 3 || r.vehicules > 2 || r.objets > 3 || !!f.friends.length || f.journal.some((j) => j.key !== 'depart' && j.key !== 'lieu-depart') || this.trouvailles(f) || !/^Voyageur \d+$/.test(f.name) || !!f.batteries || !!f.sherlock || !!Object.keys(f.fouilles).length; }
  /** Acquis au-delà de ce qu'elle porte depuis le départ, récolte, secrets, objets pris. */
  private trouvailles(f: Fiche) { const d = f.acquis?.length ? portes(this.partie, f) : null, r = f.recolte; return !!f.acquis?.some((k) => !d!.has(k)) || !!f.secrets && f.secrets.c.length + f.secrets.o.length > 0 || !!f.trouve || !!f.uniques?.length || Object.values(f.ensembles ?? {}).some((l) => l.length) || Object.values(f.butin ?? {}).some((k) => k.p.length) || !!r && (r.outil > 0 || Object.values(r.sac).some(Boolean)); }
  /** Rien fait du tout, et on en est sûr : dotation connue, à peine roulé, aucune bosse. */
  private vierge(f: Fiche) { return !this.entamee(f) && (!f.dote || !!f.debut && this.etat.possede(f.id).every((m) => m.e.km < 1 && !m.e.marks.length)); }
  ficheDe(compte: string) { const p = this.comptes.get(compte)?.partie; return p ? this.etat.joueurs.get(p) ?? null : null; }
  gardees(compte: string): Fiche[] { const a = this.comptes.get(compte)?.partie; return [...this.parties].flatMap(([j, p]) => { const f = p.compte === compte && j !== a ? this.etat.joueurs.get(j) : null; return f ? [f] : []; }); }
  /** La partie entre dans le compte et son jeton de navigateur meurt, avec la liaison qu'il tenait ouverte : seul le hachage en reste, pour reconnaître une demande répétée. */
  private prendre(compte: string, f: Fiche) { this.partie.sessions.get(f.id)?.liaison?.fermer('Cette partie est passée dans un compte'); const v = this.parties.get(f.id)?.ancien; if (v) this.anciens.delete(v); const p = { compte, ancien: f.empreinte, le: Date.now() }; this.parties.set(f.id, p); this.anciens.set(f.empreinte, f.id); this.etat.changerCle(f, FERMEE + alea()); this.etat.joindre('insert into parties_compte (joueur, compte, ancien, le) values ($1, $2, $3, $4) on conflict (joueur) do update set compte = excluded.compte, ancien = excluded.ancien', [f.id, compte, p.ancien, p.le]); }
  private jouer(c: Compte, f: Fiche) { if (c.partie === f.id) return; const avant = c.partie; c.partie = f.id; this.ecrireCompte(c); if (avant) this.partie.sessions.get(avant)?.liaison?.fermer('Vous avez choisi une autre partie sur un autre écran'); }
  /**
   * Rattache la partie de ce navigateur. Tout se décide d'un trait, sans attente : deux demandes simultanées ne peuvent pas se croiser, et répéter la même ne change rien.
   * `garder` : réponse du joueur quand les deux parties ont avancé. L'autre reste dans le compte.
   */
  rattacher(s: SessionCompte, jeton: string, garder?: 'ici' | 'compte'): Rattachement {
    const c = this.comptes.get(s.compte)!, f = this.etat.parJeton(jeton); if (!f) { const j = this.anciens.get(empreinteDe(jeton)); return j ? { etat: this.parties.get(j)?.compte === c.id ? 'fait' : 'ailleurs' } : { etat: 'inconnu' }; }
    const deja = this.parties.get(f.id); if (deja) { if (deja.compte !== c.id) return { etat: 'ailleurs' }; this.prendre(c.id, f); return { etat: 'fait' }; } // suppression commencée puis abandonnée : la partie n'a jamais quitté le compte
    const a = this.ficheDe(c.id), laisser = this.orphelin(c.id); if (laisser && !garder) return { etat: 'choix', ici: this.resume(f), compte: a && this.resume(a), plein: this.siennes(c.id).length >= PARTIES_MAX, laisser }; if (!a) { this.prendre(c.id, f); this.jouer(c, f); return { etat: 'fait' }; }
    if (!garder && this.vierge(f)) return { etat: 'rien' }; const plein = this.gardees(c.id).length + 1 >= PARTIES_MAX;
    if (!garder && !this.entamee(f) && !plein) { this.prendre(c.id, f); return { etat: 'cote' }; } // dans le doute, jamais oubliée
    if (!garder) return { etat: 'choix', ici: this.resume(f), compte: this.resume(a), plein }; if (plein) return { etat: 'plein' };
    this.prendre(c.id, f); if (garder === 'ici') this.jouer(c, f); return { etat: 'fait' };
  }
  reprendre(s: SessionCompte, joueur: string): boolean { const f = this.etat.joueurs.get(joueur); if (!f || this.parties.get(joueur)?.compte !== s.compte) return false; this.jouer(this.comptes.get(s.compte)!, f); return true; }
  /** Ce jeton de navigateur appartenait à une partie passée dans un compte. */
  passee(jeton: string) { const f = this.etat.parJeton(jeton); return f ? this.parties.has(f.id) : this.anciens.has(empreinteDe(jeton)); }
  /** Partie sans compte que ce jeton de navigateur ouvre. */
  libre(jeton: string): Fiche | null { const f = this.etat.parJeton(jeton); return f && !this.parties.has(f.id) ? f : null; }

  // -------------------------------------------------------------- entrée en jeu
  /** Billet d'entrée pour la partie du compte ; un compte tout neuf en commence une. */
  billet(s: SessionCompte): Profil {
    const t = Date.now(); for (const [k, b] of this.billets) if (!b.pris && b.expire < t) this.billets.delete(k); let n = 0; for (const [k, b] of this.billets) if (b.session === s.empreinte && !b.pris && ++n > 4) this.billets.delete(k);
    let f = this.ficheDe(s.compte); if (!f) { f = this.etat.creerJoueur().fiche; this.prendre(s.compte, f); this.jouer(this.comptes.get(s.compte)!, f); }
    const token = alea(); this.billets.set(hacher(token), { joueur: f.id, session: s.empreinte, expire: t + BILLET_MS, fermer: null, pris: false }); return { player: f.id, token };
  }
  private valable(token: string): Billet | null { const b = this.billets.get(hacher(token)); if (!b || b.pris || b.expire < Date.now()) return null; const s = this.sessions.get(b.session); return !s || s.expire < Date.now() || this.comptes.get(s.compte)?.partie !== b.joueur ? null : b; }
  /** Qui demande une place, billet ou jeton de navigateur ? Ne consomme rien. */
  connaitre(token: string): Fiche | null { const b = this.valable(token); return b ? this.etat.joueurs.get(b.joueur) ?? null : this.libre(token); }
  /** Entrée pour de bon : le billet est pris aussitôt et ne rouvrira plus la porte. */
  presenter(token: string): Fiche | null { const b = this.valable(token); if (!b) return this.libre(token); b.pris = true; return this.etat.joueurs.get(b.joueur) ?? null; }
  entre(token: string, fermer: (r: string) => void) { const b = this.billets.get(hacher(token)); if (b?.pris) b.fermer = fermer; }
  parti(token: string) { const k = hacher(token); if (this.billets.get(k)?.pris) this.billets.delete(k); }
  /** Joueur derrière un jeton de navigateur ou un billet en cours d'usage. */
  joueurDe(token: string): Fiche | null { const b = this.billets.get(hacher(token)); return b ? b.fermer ? this.etat.joueurs.get(b.joueur) ?? null : null : this.libre(token); }

  // -------------------------------------------------------------- fin
  /** Marques des connexions du compte, celles qu'il vient de perdre sans le vouloir comprises. Une connexion retirée par le joueur n'en est plus. */
  private marques(compte: string): string[] { const t = Date.now() - CORBEILLE_MS; return [...this.liens(compte).map((l) => this.corbeille.marque(l.fournisseur, l.sujet)), ...(this.comptes.get(compte)?.perdus ?? []).filter((q) => q.le > t || this.orphelin(compte)).map((q) => q.m)]; }
  private jeter(f: Fiche, a: { compte: string } | { liens: string[] } | null) { this.corbeille.jeter(f, this.resume(f), f.empreinte.startsWith(FERMEE) ? null : f.empreinte, a); }
  private oublierPartie(joueur: string) { const p = this.parties.get(joueur); this.parties.delete(joueur); if (p?.ancien) this.anciens.delete(p.ancien); this.etat.joindre('delete from parties_compte where joueur = $1', [joueur]); }
  /** Partie de côté, à la demande explicite du joueur : à la corbeille, ou pour de bon. Jamais celle qu'il joue. */
  effacerGardee(s: SessionCompte, joueur: string, definitif = false): boolean { const f = this.gardees(s.compte).find((q) => q.id === joueur); if (!f) return false; this.oublierPartie(joueur); this.jeter(f, definitif ? null : { compte: s.compte }); return true; }
  /** Parties effacées que ce compte peut encore reprendre. */
  jetees(compte: string) { return this.corbeille.de(compte, this.marques(compte)); }
  /** Efface pour de bon une partie de la corbeille. */
  detruire(s: SessionCompte, joueur: string): boolean { return this.jetees(s.compte).some((r) => r.id === joueur) && this.corbeille.detruire(joueur); }
  /** Reprend une partie de la corbeille et la joue ; l'autre reste de côté. */
  async recuperer(s: SessionCompte, joueur: string): Promise<'fait' | 'plein' | 'rien'> {
    await this.com.sauver(); if (!this.sessions.has(s.empreinte) || !this.jetees(s.compte).some((r) => r.id === joueur)) return 'rien'; if (this.siennes(s.compte).length >= PARTIES_MAX) return 'plein';
    const f = this.corbeille.rendre(joueur)!; this.prendre(s.compte, f); this.jouer(this.comptes.get(s.compte)!, f); await this.corbeille.finir(joueur); return 'fait';
  }
  /** Reprend une partie avec la clé de navigateur qui l'ouvrait : elle ouvre à nouveau. */
  async recupererIci(jeton: string): Promise<boolean> { await this.com.sauver(); const r = this.corbeille.parJeton(jeton); if (!r) return false; const f = this.corbeille.rendre(r.id)!; this.etat.changerCle(f, empreinteDe(jeton)); await this.corbeille.finir(r.id); return true; }
  detruireIci(jeton: string): boolean { const r = this.corbeille.parJeton(jeton); return !!r && this.corbeille.detruire(r.id); }
  /** Ce qu'une clé rangée dans un navigateur ouvre ici. */
  reconnaitre(jeton: string): ClefGardee { const f = this.libre(jeton), r = this.corbeille.parJeton(jeton); return f ? { etat: 'libre', partie: this.resume(f) } : r ? { etat: 'corbeille', partie: r, fin: r.fin } : { etat: this.passee(jeton) ? 'compte' : 'inconnue' }; }
  siennes(compte: string) { return [...this.parties].filter(([, p]) => p.compte === compte).map(([j]) => j); }

  /**
   * Premier temps d'une suppression qui garde des parties : les jetons que le navigateur a tirés et déjà rangés deviennent leurs clés, alors que le compte existe encore. Une coupure à n'importe quel moment laisse au moins une porte ouverte.
   * Rend faux, sans rien changer, si un jeton sert déjà ailleurs. `aussi` : jetons des parties de côté.
   */
  preparer(s: SessionCompte, jeton: string | null, aussi = new Map<string, string>()): boolean {
    const f = this.ficheDe(s.compte); if (!f && !aussi.size) return true; const l = [...(jeton && f ? [[f.id, jeton] as const] : []), ...aussi]; if (new Set(l.map(([, j]) => j)).size < l.length) return false;
    for (const [id, j] of l) { if (this.parties.get(id)?.compte !== s.compte) return false; const q = this.etat.parJeton(j); if (q ? q.id !== id : this.anciens.has(empreinteDe(j)) || !!this.corbeille.parJeton(j)) return false; }
    for (const [id, j] of l) { const g = this.etat.joueurs.get(id)!; if (this.etat.parJeton(j) !== g) this.etat.changerCle(g, empreinteDe(j)); } if (f) this.etat.sale('joueurs', f.id); return true;
  }
  /**
   * Second temps. `jeton` : la partie en cours qu'il ouvre redevient celle de ce navigateur ; s'il n'ouvre pas la partie en cours, rien n'est fait et on rend null. Pareil pour `aussi`, et les parties de côté.
   * Le reste va à la corbeille, ou disparaît si `definitif`. `purge` : compte où plus personne n'entre. Sans demande du joueur, une partie qu'un navigateur peut encore ouvrir lui est rendue.
   */
  supprimer(compte: string, jeton: string | null, session?: SessionCompte, purge = false, o: { definitif?: boolean; aussi?: Map<string, string> } = {}): { joueur: string | null; rappels: Lien[] } | null {
    const c = this.comptes.get(compte)!, f = jeton ? this.etat.parJeton(jeton) : null, liens = this.liens(compte), t = Date.now(), definitif = !!o.definitif; if (jeton && (!f || f.id !== c.partie || this.parties.get(f.id)?.compte !== compte)) return null;
    const gardees = new Set(f ? [f.id] : []); for (const [id, j] of o.aussi ?? []) { if (this.etat.parJeton(j)?.id !== id || this.parties.get(id)?.compte !== compte) return null; gardees.add(id); }
    const marques = this.marques(compte), jetees = definitif ? this.jetees(compte) : [];
    for (const [k, x] of this.finies) if (x.fin < t) this.finies.delete(k); if (session) for (const s of this.sessions.values()) if (s.compte === compte) this.finies.set(s.empreinte, { fin: t + DEPART_MS, definitif });
    this.fermerTout(compte, 'Le compte a été supprimé'); for (const l of liens) this.identites.delete(`${l.fournisseur}:${l.sujet}`);
    for (const j of this.siennes(compte)) { const g = this.etat.joueurs.get(j)!; this.oublierPartie(j); if (!gardees.has(j) && (!purge || g.empreinte.startsWith(FERMEE))) this.jeter(g, definitif ? null : { liens: marques }); }
    for (const r of jetees) this.corbeille.detruire(r.id); this.corbeille.leguer(c.id, marques); this.comptes.delete(c.id); this.etat.joindre('delete from comptes where id = $1', [c.id]); return { joueur: f?.id ?? null, rappels: liens.filter((l) => l.rappel) };
  }
  /** Ce cookie vient de supprimer son compte : comment, ou null. */
  supprime(cookie: string | null) { const x = cookie ? this.finies.get(hacher(cookie)) : null; return x && x.fin > Date.now() ? x : null; }
  /** Avis d'Apple. Accès retiré : on déconnecte. Compte Apple supprimé : ce lien disparaît ; le reste vit tant qu'on peut encore y entrer. */
  avis(f: CleFournisseur, a: { genre: 'retire' | 'supprime'; sujet: string; le: number }) {
    for (const [k, q] of this.attentes) if (q.f === f && q.i.sujet === a.sujet) this.attentes.delete(k);
    const l = this.identites.get(`${f}:${a.sujet}`); if (!l || a.le + 1000 < l.vu) return; /* il s'est reconnecté depuis */ if (a.genre === 'supprime') { const c = this.comptes.get(l.compte)!; c.perdus.push({ m: this.corbeille.marque(l.fournisseur, l.sujet), le: Date.now() }); this.ecrireCompte(c); this.oterLien(l); } else if (l.rappel) { l.rappel = null; this.ecrireLien(l); }
    const seul = this.orphelin(l.compte); for (const s of [...this.sessions.values()]) if (s.compte === l.compte) { if (seul) { s.expire = SANS_FIN; this.ecrireSession(s); } else if (s.fournisseur === f && s.cree < a.le + 1000) this.fermer(s, 'Apple a mis fin à cette connexion'); }
    if (seul && ![...this.sessions.values()].some((s) => s.compte === l.compte)) this.supprimer(l.compte, null, undefined, true); // plus aucune porte : à la corbeille
  }
  /** Plus aucune connexion n'ouvre ce compte : seules ses sessions encore ouvertes le tiennent. */
  orphelin(compte: string) { return !this.liens(compte).length; }
  /**
   * Ménage : sessions finies et parties jamais commencées. Ne pas jouer n'efface jamais une partie, même un an plus tard, même sans connexion liée ; la corbeille, elle, se vide au bout de 30 jours.
   * La session d'un compte sans connexion ne finit pas : c'est sa dernière clé.
   */
  purger() {
    const t = Date.now(); for (const s of [...this.sessions.values()]) if (s.expire < t && !this.orphelin(s.compte)) this.fermer(s, 'Votre connexion a expiré'); const vivants = new Set([...this.identites.values(), ...this.sessions.values()].map((x) => x.compte));
    for (const c of [...this.comptes.values()]) if (!vivants.has(c.id)) {
      let reste = 0; for (const j of this.siennes(c.id)) { const f = this.etat.joueurs.get(j)!, ferme = f.empreinte.startsWith(FERMEE); if (ferme && !this.vierge(f)) { reste++; continue; } if (c.partie === j) { c.partie = null; this.ecrireCompte(c); } this.oublierPartie(j); if (ferme) this.jeter(f, null); } // une partie qu'un navigateur ouvre lui est rendue
      if (!reste) { this.corbeille.leguer(c.id, this.marques(c.id)); this.comptes.delete(c.id); this.etat.joindre('delete from comptes where id = $1', [c.id]); }
    }
    for (const c of this.comptes.values()) if (!this.orphelin(c.id) /* sinon c'est ce qui la rouvrira */ && c.perdus.some((q) => q.le <= t - CORBEILLE_MS)) { c.perdus = c.perdus.filter((q) => q.le > t - CORBEILLE_MS); this.ecrireCompte(c); } this.corbeille.purger();
  }
}
