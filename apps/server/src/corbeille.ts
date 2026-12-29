/**
 * Corbeille : une partie effacée quitte le monde sur-le-champ, son nom avec elle, mais attend 30 jours avant de disparaître pour de bon.
 * On la rend à qui tient encore sa clé de navigateur, ou au compte qui l'a jetée. Ce compte supprimé, à qui se reconnecte par une connexion qu'il avait encore à ce moment-là.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ResumePartie } from '@roader/protocol';
import type { Communication, CopieCom } from './communication.ts';
import { empreinteDe, type Copie, type Etat, type Fiche } from './etat.ts';
import type { Partie } from './partie.ts';

export const CORBEILLE_JOURS = 30, CORBEILLE_MS = CORBEILLE_JOURS * 86_400_000;
interface Rebut { joueur: string; le: number; cle: string | null; /** compte vivant à qui elle appartient ; null : les `liens` seuls la rendent */ compte: string | null; liens: string[]; rendue: boolean; donnees: { resume: ResumePartie; monde: Copie; com: CopieCom } }

/** Secret du serveur : SECRET_CORBEILLE, sinon un fichier à côté des données, tiré une fois. S'il change, seule la reprise par connexion est perdue, jamais celle par la clé du navigateur. */
export function secretCorbeille(dossier: string, regle = process.env.SECRET_CORBEILLE): string {
  if (regle) { if (regle.length < 32) throw new Error('SECRET_CORBEILLE est trop court : 32 caractères au moins'); return regle; }
  const f = join(dossier, 'secret-corbeille'), lire = () => { const v = readFileSync(f, 'utf8').trim(); if (v.length < 32) throw new Error('illisible'); return v; };
  try { return lire(); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error(`${f} est illisible : réparez-le, ou réglez SECRET_CORBEILLE`, { cause: e }); }
  const v = randomBytes(32).toString('base64url'); mkdirSync(dossier, { recursive: true }); try { writeFileSync(f, v + '\n', { mode: 0o600, flag: 'wx' }); return v; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') return lire(); console.warn('Secret de la corbeille impossible à garder : réglez SECRET_CORBEILLE, sinon une partie effacée ne se récupère plus par connexion après un redémarrage'); return v; }
}

export class Corbeille {
  private l = new Map<string, Rebut>(); private parCle = new Map<string, string>();
  constructor(private etat: Etat, private partie: Partie, private com: Communication, private secret: string) {}
  /** Reconnaît une connexion sans garder de quoi la deviner. `sujet` est déjà un hachage. */
  marque(fournisseur: string, sujet: string) { return createHmac('sha256', this.secret).update(`${fournisseur}:${sujet}`).digest('hex'); }
  async charger() {
    for (const r of await this.etat.bd.lire<{ joueur: string; le: string; cle: string | null; compte: string | null; liens: string[]; rendue: boolean; donnees: Rebut['donnees'] }>('select * from corbeille')) this.ranger({ ...r, le: Number(r.le) });
    // arrêt au milieu : un effacement finit de s'effacer, un retour finit de revenir
    for (const r of this.l.values()) if (!r.rendue) { if (this.com.sert(r.joueur)) this.com.effacer(r.joueur); } else { this.com.rendre(r.joueur, r.donnees.com); await this.finir(r.joueur); }
    for (const f of this.etat.joueurs.values()) if (f.parti && !this.l.has(f.id) && this.com.reste(f.id)) this.com.effacer(f.id); // « pour toujours », coupé avant les messages
  }
  private ranger(r: Rebut) { this.l.set(r.joueur, r); if (r.cle) this.parCle.set(r.cle, r.joueur); }
  private oter(r: Rebut) { this.l.delete(r.joueur); if (r.cle) this.parCle.delete(r.cle); }
  private ecrire(r: Rebut) { this.etat.joindre('insert into corbeille (joueur, le, cle, liens, rendue, donnees, compte) values ($1, $2, $3, $4::text::jsonb, $5, $6::text::jsonb, $7) on conflict (joueur) do update set le = excluded.le, cle = excluded.cle, liens = excluded.liens, rendue = excluded.rendue, donnees = excluded.donnees, compte = excluded.compte', [r.joueur, r.le, r.cle, JSON.stringify(r.liens), r.rendue, JSON.stringify(r.donnees), r.compte]); }

  /** Fait quitter le monde à une partie. `a` : le compte à qui elle reste, ou les marques des connexions qui pourront la rendre ; `null` : pour de bon, rien n'est gardé. */
  jeter(f: Fiche, resume: ResumePartie, cle: string | null, a: { compte: string } | { liens: string[] } | null) {
    const id = f.id; this.partie.congedier(id, a ? 'Cette partie a été effacée. Vous avez 30 jours pour la récupérer' : 'Cette partie a été effacée');
    if (a) { const r: Rebut = { joueur: id, le: Date.now(), cle, compte: 'compte' in a ? a.compte : null, liens: 'liens' in a ? a.liens : [], rendue: false, donnees: { resume, monde: this.etat.copier(id), com: this.com.copier(id) } }; this.ranger(r); this.ecrire(r); this.com.cachees.add(id); }
    this.partie.quetes.effacer(id); this.com.effacer(id); this.partie.montrerNoms(this.etat.anonymiser(id)); this.partie.retirer(id); this.partie.diffuser('player', this.etat.public(f, false)); if (!a) this.epurer(id);
  }
  /** Une partie effacée pour de bon ne survit pas non plus dans la copie d'une autre. */
  private epurer(id: string) {
    for (const r of this.l.values()) { const c = r.donnees.com, avant = JSON.stringify(r.donnees); if (r.joueur === id || !avant.includes(id)) continue; for (const v of c.convs) { delete v.membres[id]; v.messages = v.messages.filter((m) => m.de !== id); } c.ailleurs = c.ailleurs.filter((a) => a.j !== id); if (c.tel) for (const k of ['contacts', 'coupes', 'bloques'] as const) c.tel[k] = c.tel[k].filter((q) => q !== id); const m = r.donnees.monde; m.amis = m.amis.filter((q) => q !== id); m.fiche.friends = m.fiche.friends.filter((q) => q !== id); if (JSON.stringify(r.donnees) !== avant) this.ecrire(r); }
  }
  /** Efface pour de bon ce qui attendait ici. */
  detruire(joueur: string): boolean { const r = this.l.get(joueur); if (!r || r.rendue) return false; this.oter(r); this.etat.joindre('delete from corbeille where joueur = $1', [joueur]); this.com.oublierPhotos(joueur); this.epurer(joueur); return true; }
  purger() { const t = Date.now(); for (const r of [...this.l.values()]) if (r.le + CORBEILLE_MS < t) this.detruire(r.joueur); }

  private vivant(r: Rebut | undefined) { return r && !r.rendue && r.le + CORBEILLE_MS >= Date.now() ? r : null; }
  private vue(r: Rebut) { return { ...r.donnees.resume, fin: r.le + CORBEILLE_MS }; }
  /** Ce que ce compte peut reprendre : ce qu'il a jeté, et ce qu'un compte disparu a laissé à ses connexions. */
  de(compte: string, marques: string[]) { return [...this.l.values()].filter((r) => this.vivant(r) && (r.compte === compte || !r.compte && r.liens.some((m) => marques.includes(m)))).map((r) => this.vue(r)); }
  /** Le compte disparaît : ce qu'il avait jeté revient aux connexions qu'il a encore. */
  leguer(compte: string, liens: string[]) { for (const r of this.l.values()) if (r.compte === compte) { r.compte = null; r.liens = liens; this.ecrire(r); } }
  /** Ce que ce jeton de navigateur peut rendre. */
  parJeton(jeton: string) { const r = this.vivant(this.l.get(this.parCle.get(empreinteDe(jeton)) ?? '')); return r ? this.vue(r) : null; }
  /** Remet la partie au monde. L'appelant lui donne sa clé, puis `finir` une fois tout écrit. */
  rendre(joueur: string): Fiche | null {
    const r = this.vivant(this.l.get(joueur)); if (!r) return null; const f = this.etat.joueurs.get(joueur)!; if (r.cle) this.parCle.delete(r.cle);
    r.rendue = true; this.ecrire(r); this.partie.montrerNoms(this.etat.restituer(joueur, r.donnees.monde)); this.com.rendre(joueur, r.donnees.com); this.partie.diffuser('player', this.etat.public(f, false)); return f;
  }
  /** La fiche d'abord, les messages ensuite, la copie en dernier : une coupure n'importe où se reprend. */
  async finir(joueur: string) { await this.etat.sauver(); await this.com.sauver(); const r = this.l.get(joueur); if (!r?.rendue) return; this.oter(r); this.etat.joindre('delete from corbeille where joueur = $1', [joueur]); await this.etat.sauver(); }
}
