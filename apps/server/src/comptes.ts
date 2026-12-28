/**
 * Comptes facultatifs. La mémoire fait foi, comme pour le reste du monde ; chaque changement part dans la même transaction que les fiches.
 * Une partie n'a qu'une clé à la fois : le jeton du navigateur tant qu'elle est sans compte, puis le compte seul. Au rattachement le jeton est retiré pour toujours.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { START_CREDITS } from '@roader/content';
import type { ResumePartie, Session as Profil } from '@roader/protocol';
import type { Communication } from './communication.ts';
import { empreinteDe, nouvelId, type Etat, type Fiche } from './etat.ts';
import { alea, hacher, type CleFournisseur, type Identite } from './fournisseurs.ts';
import type { Partie } from './partie.ts';

const JOUR = 86_400_000;
export const SESSION_JOURS = 90, SESSION_MAX_JOURS = 365, BILLET_MS = 120_000, DEPART_MS = 600_000, PARTIES_MAX = 10, SESSIONS_MAX = 20;
export interface Compte { id: string; partie: string | null; cree: number }
interface Lien { fournisseur: CleFournisseur; sujet: string; compte: string; le: number; rappel: string | null; /** dernier passage chez le fournisseur */ vu: number }
export interface SessionCompte { empreinte: string; compte: string; fournisseur: CleFournisseur; cree: number; expire: number }
/** Demande de connexion en route chez le fournisseur. */
export interface Depart { fournisseur: CleFournisseur; verifieur: string; nonce: string; /** session à laquelle ajouter ce fournisseur, sinon connexion simple */ lier: string | null; expire: number }
/** Laissez-passer pour une seule entrée en jeu. Une fois entré, il ne sert plus qu'aux photos, le temps de la liaison. */
interface Billet { joueur: string; session: string; expire: number; fermer: ((r: string) => void) | null; pris: boolean }
export type Rattachement = { etat: 'fait' | 'rien' | /** gardée de côté dans le compte, sans question */ 'cote' | 'ailleurs' | 'plein' | /** jeton que rien n'ouvre ici, pour l'instant : à garder */ 'inconnu' } | { etat: 'choix'; ici: ResumePartie; compte: ResumePartie; /** plus de place dans le compte */ plein: boolean };
/** Clé d'une partie que seul son compte ouvre : aucun jeton ne peut donner cette empreinte. */
const FERMEE = 'compte:';

export class Comptes {
  comptes = new Map<string, Compte>(); identites = new Map<string, Lien>(); sessions = new Map<string, SessionCompte>(); parties = new Map<string, { compte: string; ancien: string | null; le: number }>();
  private anciens = new Map<string, string>(); private billets = new Map<string, Billet>();
  /** chiffre les demandes en route ; neuve à chaque démarrage */ private cle = randomBytes(32); /** `state` déjà revenus, le temps qu'ils périment */ private servis = new Map<string, number>(); /** sessions qui viennent de supprimer leur compte : la même demande, répétée, reçoit la même réponse */ private finies = new Map<string, number>();
  constructor(public etat: Etat, private partie: Partie, private com: Communication) {}

  async charger() {
    const bd = this.etat.bd, n = Number;
    for (const r of await bd.lire<{ id: string; partie: string | null; cree_le: string }>('select * from comptes')) this.comptes.set(r.id, { id: r.id, partie: r.partie, cree: n(r.cree_le) });
    for (const r of await bd.lire<{ fournisseur: CleFournisseur; sujet: string; compte: string; lie_le: string; rappel: string | null; vu_le: string | null }>('select * from identites')) this.identites.set(`${r.fournisseur}:${r.sujet}`, { fournisseur: r.fournisseur, sujet: r.sujet, compte: r.compte, le: n(r.lie_le), rappel: r.rappel, vu: n(r.vu_le ?? r.lie_le) });
    for (const r of await bd.lire<{ empreinte: string; compte: string; fournisseur: CleFournisseur; cree_le: string; expire_le: string }>('select * from sessions_compte')) this.sessions.set(r.empreinte, { empreinte: r.empreinte, compte: r.compte, fournisseur: r.fournisseur, cree: n(r.cree_le), expire: n(r.expire_le) });
    for (const r of await bd.lire<{ joueur: string; compte: string; ancien: string | null; le: string }>('select * from parties_compte')) { this.parties.set(r.joueur, { compte: r.compte, ancien: r.ancien, le: n(r.le) }); if (r.ancien) this.anciens.set(r.ancien, r.joueur); }
    this.purger();
  }
  private ecrireCompte(c: Compte) { this.etat.joindre('insert into comptes (id, partie, cree_le) values ($1, $2, $3) on conflict (id) do update set partie = excluded.partie', [c.id, c.partie, c.cree]); }
  private ecrireLien(l: Lien) { this.etat.joindre('insert into identites (fournisseur, sujet, compte, lie_le, rappel, vu_le) values ($1, $2, $3, $4, $5, $6) on conflict (fournisseur, sujet) do update set rappel = excluded.rappel, vu_le = excluded.vu_le', [l.fournisseur, l.sujet, l.compte, l.le, l.rappel, l.vu]); }
  private ecrireSession(s: SessionCompte) { this.etat.joindre('insert into sessions_compte (empreinte, compte, fournisseur, cree_le, expire_le) values ($1, $2, $3, $4, $5) on conflict (empreinte) do update set expire_le = excluded.expire_le', [s.empreinte, s.compte, s.fournisseur, s.cree, s.expire]); }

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
    let l = this.identites.get(`${f}:${i.sujet}`); if (!l) { const c: Compte = { id: nouvelId('c_'), partie: null, cree: Date.now() }; this.comptes.set(c.id, c); this.ecrireCompte(c); l = this.ajouter(c.id, f, i); } else this.revoir(l, i);
    const cookie = alea(), t = Date.now(), s: SessionCompte = { empreinte: hacher(cookie), compte: l.compte, fournisseur: f, cree: t, expire: t + SESSION_JOURS * JOUR };
    const siennes = [...this.sessions.values()].filter((x) => x.compte === l.compte).sort((a, b) => a.cree - b.cree); for (const x of siennes.slice(0, Math.max(0, siennes.length - SESSIONS_MAX + 1))) this.fermer(x, 'Vous êtes connecté sur trop d’appareils, reconnectez-vous ici');
    this.sessions.set(s.empreinte, s); this.ecrireSession(s); return cookie;
  }
  private ajouter(compte: string, f: CleFournisseur, i: Identite): Lien { const l: Lien = { fournisseur: f, sujet: i.sujet, compte, le: Date.now(), rappel: i.rappel, vu: i.le ?? Date.now() }; this.identites.set(`${f}:${i.sujet}`, l); this.ecrireLien(l); return l; }
  private revoir(l: Lien, i: Identite) { l.vu = i.le ?? Date.now(); if (i.rappel) l.rappel = i.rappel; this.ecrireLien(l); }
  /** Ajoute un fournisseur au compte ouvert. */
  lier(s: SessionCompte, f: CleFournisseur, i: Identite): 'fait' | 'pris' | 'deja' {
    const l = this.identites.get(`${f}:${i.sujet}`); if (l) { if (l.compte !== s.compte) return 'pris'; this.revoir(l, i); return 'fait'; } if (this.liens(s.compte).some((x) => x.fournisseur === f)) return 'deja'; this.ajouter(s.compte, f, i); return 'fait';
  }
  liens(compte: string) { return [...this.identites.values()].filter((l) => l.compte === compte); }
  delier(s: SessionCompte, f: string): Lien | null { const l = this.liens(s.compte), q = l.find((x) => x.fournisseur === f); if (!q || l.length < 2) return null; this.oterLien(q); for (const x of [...this.sessions.values()]) if (x.compte === s.compte && x.fournisseur === f && x !== s) this.fermer(x, 'Vous avez été déconnecté de votre compte'); return q; }
  private oterLien(l: Lien) { this.identites.delete(`${l.fournisseur}:${l.sujet}`); this.etat.joindre('delete from identites where fournisseur = $1 and sujet = $2', [l.fournisseur, l.sujet]); }
  sessionDe(cookie: string | null): SessionCompte | null { const s = cookie ? this.sessions.get(hacher(cookie)) : null; if (!s) return null; if (s.expire > Date.now()) return s; this.fermer(s, 'Votre connexion a expiré'); return null; }
  /** Repousse la fin d'une session qui sert, une fois par jour, sans jamais dépasser un an. */
  prolonger(s: SessionCompte): boolean { const e = Math.min(Date.now() + SESSION_JOURS * JOUR, s.cree + SESSION_MAX_JOURS * JOUR); if (e - s.expire < JOUR) return false; s.expire = e; this.ecrireSession(s); return true; }
  fermer(s: SessionCompte, raison: string) { this.sessions.delete(s.empreinte); this.etat.joindre('delete from sessions_compte where empreinte = $1', [s.empreinte]); for (const [k, b] of this.billets) if (b.session === s.empreinte) { this.billets.delete(k); b.fermer?.(raison); } }
  fermerTout(compte: string, raison: string) { for (const s of [...this.sessions.values()]) if (s.compte === compte) this.fermer(s, raison); }

  // -------------------------------------------------------------- parties
  resume(f: Fiche): ResumePartie { let objets = 0; for (const i of this.etat.objets.values()) if (i.owner === f.id) objets++; return { id: f.id, nom: f.name, credits: f.credits, vehicules: this.etat.possede(f.id).length, objets, notes: f.journal.filter((j) => j.done).length, vu: this.partie.present(f.id) ? Date.now() : f.vu ?? 0 }; }
  /** A-t-on commencé quelque chose : apparence, noms, peinture, meubles, contacts, conversations, trouvailles ? Alors on demandera. */
  entamee(f: Fiche): boolean { if (f.debut && f.debut !== this.etat.empreinteDebut(f) || this.com.sert(f.id)) return true; const r = this.resume(f); return r.credits !== START_CREDITS || f.mat !== 3 || r.vehicules > 2 || r.objets > 3 || !!f.friends.length || f.journal.some((j) => j.key !== 'depart' && j.key !== 'lieu-depart') || !/^Voyageur \d+$/.test(f.name) || !!f.batteries || !!f.sherlock || !!Object.keys(f.fouilles).length; }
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
    const a = this.ficheDe(c.id); if (!a) { this.prendre(c.id, f); this.jouer(c, f); return { etat: 'fait' }; }
    if (!garder && this.vierge(f)) return { etat: 'rien' }; const plein = this.gardees(c.id).length + 1 >= PARTIES_MAX;
    if (!garder && !this.entamee(f) && !plein) { this.prendre(c.id, f); return { etat: 'cote' }; } // dans le doute, jamais oubliée
    if (!garder) return { etat: 'choix', ici: this.resume(f), compte: this.resume(a), plein }; if (plein) return { etat: 'plein' };
    this.prendre(c.id, f); if (garder === 'ici') this.jouer(c, f); return { etat: 'fait' };
  }
  reprendre(s: SessionCompte, joueur: string): boolean { const f = this.etat.joueurs.get(joueur); if (!f || this.parties.get(joueur)?.compte !== s.compte) return false; this.jouer(this.comptes.get(s.compte)!, f); return true; }
  /** Efface pour de bon une partie de côté, à la demande explicite du joueur. Jamais celle qu'il joue. */
  effacerGardee(s: SessionCompte, joueur: string): boolean { if (!this.gardees(s.compte).some((f) => f.id === joueur)) return false; const p = this.parties.get(joueur)!; this.parties.delete(joueur); if (p.ancien) this.anciens.delete(p.ancien); this.etat.joindre('delete from parties_compte where joueur = $1', [joueur]); this.effacer(joueur); return true; }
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
  /**
   * Premier temps d'une suppression qui garde la partie : le jeton que le navigateur a tiré et déjà rangé devient sa clé, alors que le compte existe encore. Une coupure à n'importe quel moment laisse au moins une porte ouverte.
   * Rend faux si ce jeton sert déjà ailleurs.
   */
  preparer(s: SessionCompte, jeton: string | null): boolean {
    const f = this.ficheDe(s.compte); if (!f) return true; if (jeton) { const q = this.etat.parJeton(jeton); if (q ? q !== f : this.anciens.has(empreinteDe(jeton))) return false; if (!q) this.etat.changerCle(f, empreinteDe(jeton)); } this.etat.sale('joueurs', f.id); return true;
  }
  /**
   * Second temps. `jeton` : la partie en cours qu'il ouvre redevient celle de ce navigateur, le reste est effacé ; s'il n'ouvre pas la partie en cours, rien n'est fait et on rend null.
   * `purge` : compte où plus personne n'entre. Sans demande du joueur, une partie qu'un navigateur peut encore ouvrir lui est rendue.
   */
  supprimer(compte: string, jeton: string | null, session?: SessionCompte, purge = false): { joueur: string | null; rappels: Lien[] } | null {
    const c = this.comptes.get(compte)!, f = jeton ? this.etat.parJeton(jeton) : null, liens = this.liens(compte), siennes = [...this.parties].filter(([, p]) => p.compte === compte), t = Date.now(); let joueur: string | null = null; if (jeton && (!f || f.id !== c.partie || this.parties.get(f.id)?.compte !== compte)) return null;
    for (const [k, x] of this.finies) if (x < t) this.finies.delete(k); if (session) for (const s of this.sessions.values()) if (s.compte === compte) this.finies.set(s.empreinte, t + DEPART_MS);
    this.fermerTout(compte, 'Le compte a été supprimé'); for (const l of liens) this.identites.delete(`${l.fournisseur}:${l.sujet}`);
    for (const [j, p] of siennes) { this.parties.delete(j); if (p.ancien) this.anciens.delete(p.ancien); if (j === f?.id) joueur = j; else if (!purge || this.etat.joueurs.get(j)?.empreinte.startsWith(FERMEE)) this.effacer(j); }
    this.comptes.delete(c.id); this.etat.joindre('delete from comptes where id = $1', [c.id]); return { joueur, rappels: liens.filter((l) => l.rappel) };
  }
  /** Ce cookie vient de supprimer son compte. */
  supprime(cookie: string | null) { return !!cookie && (this.finies.get(hacher(cookie)) ?? 0) > Date.now(); }
  private effacer(joueur: string) {
    this.partie.congedier(joueur, 'Cette partie a été effacée'); this.com.effacer(joueur); const v = this.etat.anonymiser(joueur), p = this.partie, f = this.etat.joueurs.get(joueur);
    for (const i of v.objets) p.majObjet(i); for (const m of v.modules) p.majModule(m); for (const o of v.joueurs) p.moi(o); if (v.bac) p.diffuser('bac', this.etat.bac); if (f) p.diffuser('player', this.etat.public(f, false));
  }
  /** Avis d'Apple. Accès retiré : on déconnecte. Compte Apple supprimé : ce lien disparaît ; le reste vit tant qu'on peut encore y entrer. */
  avis(f: CleFournisseur, a: { genre: 'retire' | 'supprime'; sujet: string; le: number }) {
    const l = this.identites.get(`${f}:${a.sujet}`); if (!l || a.le + 1000 < l.vu) return; /* il s'est reconnecté depuis */ if (a.genre === 'supprime') this.oterLien(l); else if (l.rappel) { l.rappel = null; this.ecrireLien(l); }
    const seul = !this.liens(l.compte).length; for (const s of [...this.sessions.values()]) if (s.compte === l.compte && s.fournisseur === f && s.cree < a.le + 1000 && !(seul && a.genre === 'supprime')) this.fermer(s, 'Apple a mis fin à cette connexion'); this.purger();
  }
  /** Sessions finies, et comptes où plus personne ne peut entrer : ni fournisseur, ni session. */
  purger() { const t = Date.now(); for (const s of [...this.sessions.values()]) if (s.expire < t) this.fermer(s, 'Votre connexion a expiré'); const vivants = new Set([...this.identites.values(), ...this.sessions.values()].map((x) => x.compte)); for (const c of [...this.comptes.keys()]) if (!vivants.has(c)) this.supprimer(c, null, undefined, true); }
}
