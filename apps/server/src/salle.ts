/** Salle Colyseus « rives » : traduit le réseau en appels à la partie. Une seule salle, créée par le serveur, jamais détruite. */
import { ClientState, Room, ServerError, type AuthContext, type Client } from '@colyseus/core';
import { PROTOCOL, type ToClient } from '@roader/protocol';
import { agir } from './actions.ts';
import type { Communication, Fil } from './communication.ts';
import type { Comptes } from './comptes.ts';
import { adressePrivee, cleAdresse } from './debit.ts';
import type { Liaison, Partie, Session } from './partie.ts';
import { commandes, entree, enveloppe } from './valide.ts';

interface Attache { session: Session; liaison: Liaison; fil: Fil; fautes: number; jeton: string; ip: string }
/** Une place retenue sans venir la prendre se libère vite ; une même adresse n'en retient jamais assez pour fermer le monde. Une fois entrés, `parAdresse` joueurs au plus partagent une adresse (0 : sans limite) ; une adresse privée ne dit rien de personne, elle ne limite pas. */
const PLACE_S = 8, PAR_ADRESSE = 8;
/** Places en plus du maximum, pour ceux que le monde tient encore : une coupure ne fait pas perdre sa place à un présent. */
const MARGE = 2;
export function classeSalle(partie: Partie, com: Communication, comptes: Comptes, cle: string, max: number, parAdresse = 12) {
  let dit = false; const prevenir = (m: string) => { if (!dit) { dit = true; console.warn(m); } };
  let salle: Room | null = null, attentes: { joueur: string; ip: string; fin: number }[] = []; /** entrées en cours, le temps que leur sol soit prêt : déjà comptées parmi les présents */ const enRoute = new Map<string, { ip: string }>();
  const inconnu = (token: string) => (comptes.corbeille.parJeton(token) ? new ServerError(4411, 'Cette partie est à la corbeille') : comptes.passee(token) ? new ServerError(4410, 'Cette partie est dans un compte, connectez-vous pour la retrouver') : new ServerError(4401, 'Jeton de profil inconnu'));
  return class Rives extends Room {
    attaches = new Map<string, Attache>();
    override onCreate(o: { cle?: string }) {
      if (o?.cle !== cle) throw new ServerError(4403, 'Le monde est complet pour l’instant');
      salle = this; this.autoDispose = false; this.seatReservationTimeout = PLACE_S; this.maxClients = max + MARGE; this.maxMessagesPerSecond = 120;
      this.onMessage('input', (c: Client, m: unknown) => {
        const a = this.attaches.get(c.sessionId); if (!a || a.session.liaison !== a.liaison) return; const q = commandes(m); if (!q) { this.faute(c, a); return; } partie.recevoir(a.session, q);
      });
      this.onMessage('act', (c: Client, m: unknown) => {
        const a = this.attaches.get(c.sessionId); if (!a || a.session.liaison !== a.liaison) return; const q = enveloppe(m); if (!q) { this.faute(c, a); return; }
        void agir(partie, a.session, q.n, q.a).then((r) => { if (a.session.liaison === a.liaison) a.liaison.envoyer('res', r); });
      });
      this.onMessage('com', (c: Client, m: unknown) => {
        const a = this.attaches.get(c.sessionId); if (!a || a.session.liaison !== a.liaison) return; const q = m as { n?: unknown; c?: unknown } | null; if (!q || typeof q !== 'object' || !Number.isInteger(q.n)) { this.faute(c, a); return; }
        void com.demander(a.session.f.id, q.n as number, q.c).then((r) => { if (a.session.liaison === a.liaison) a.fil.json('comres', r); });
      });
      this.onMessageBytes('voix', (c: Client, m: Uint8Array) => { const a = this.attaches.get(c.sessionId); if (a && a.session.liaison === a.liaison) com.voix(a.session.f.id, m); });
      this.onMessage('*', (c: Client) => { const a = this.attaches.get(c.sessionId); if (a) this.faute(c, a); });
      // ordre important : couper les correctifs avant d'armer le pas crée chez Colyseus un second minuteur qui vole le temps de la simulation
      this.setFixedTimestep(() => partie.pas(), 60); this.setPatchRate(null);
    }
    /** Un message illisible s'ignore ; une rafale coupe la liaison. */
    faute(c: Client, a: Attache) { if (++a.fautes > 20) c.leave(4400, 'Messages illisibles'); }
    override onUncaughtException(e: Error, ou: string) { const c = e.cause ?? e; if (!(c instanceof ServerError)) console.error(`Erreur dans ${ou} :`, c); }
    /** Avant de retenir une place : seul un voyageur connu en obtient une, et le billet n'est pas encore pris. */
    static override async onAuth(_t: string, options: unknown, x: AuthContext): Promise<{ joueur: string; ip: string }> {
      const o = entree(options); if (!o) throw new ServerError(4401, 'Jeton de profil illisible'); if (o.protocol !== PROTOCOL) throw new ServerError(4426, 'Une nouvelle version est arrivée, relance le jeu');
      const f = comptes.connaitre(o.token); if (!f) throw inconnu(o.token); const t = Date.now(), ip = cleAdresse(x.ip); attentes = attentes.filter((a) => a.fin > t);
      if ((salle?.clients.length ?? 0) + attentes.length >= max + (partie.sessions.has(f.id) ? MARGE : 0)) throw new ServerError(4403, 'Le monde est complet pour l’instant');
      if (attentes.filter((a) => a.joueur === f.id).length >= 2 || attentes.filter((a) => a.ip === ip).length >= PAR_ADRESSE) throw new ServerError(4429, 'Trop d’arrivées en même temps, on réessaie');
      if (parAdresse) {
        const la = new Set(attentes.filter((a) => a.ip === ip).map((a) => a.joueur)); for (const a of (salle as Rives | null)?.attaches.values() ?? []) if (a.ip === ip) la.add(a.session.f.id); for (const [j, a] of enRoute) if (a.ip === ip) la.add(j); la.delete(f.id);
        if (la.size >= parAdresse) { if (adressePrivee(ip)) prevenir('Beaucoup de joueurs sous une même adresse privée : si le jeu est derrière un relais, réglez RELAIS. La limite par adresse ne joue pas.'); else { prevenir(`Limite de ${parAdresse} joueurs par adresse atteinte. Trop bas, ou un relais de plus devant le jeu ? Voyez JOUEURS_PAR_ADRESSE et RELAIS.`); throw new ServerError(4429, `Déjà ${parAdresse} joueurs depuis votre connexion, c’est le maximum`); } }
      }
      attentes.push({ joueur: f.id, ip, fin: t + PLACE_S * 1000 }); return { joueur: f.id, ip };
    }
    override async onJoin(c: Client, options: unknown, qui: { joueur: string; ip: string }) {
      const k = attentes.findIndex((a) => a.joueur === qui.joueur); if (k >= 0) attentes.splice(k, 1); const jeton = entree(options)!.token, la = comptes.connaitre(jeton), invite = entree(options)?.invite; if (!la) throw inconnu(jeton);
      // son sol se prépare à part pendant son écran de chargement : les autres continuent de jouer
      const moi = { ip: qui.ip }; enRoute.set(la.id, moi); // la dernière arrivée l'emporte, comme entre deux écrans déjà entrés
      try {
        await partie.auPret(() => partie.entreePrete(la, invite), 12_000, () => c.state === ClientState.LEAVING || enRoute.get(la.id) !== moi, 40_000);
        if (partie.fermee) throw new ServerError(4503, 'Le serveur redémarre'); if (c.state === ClientState.LEAVING) throw new ServerError(4000, 'Parti avant d’entrer'); if (enRoute.get(la.id) !== moi) throw new ServerError(4409, 'Partie reprise sur un autre écran');
      } finally { if (enRoute.get(la.id) === moi) enRoute.delete(la.id); }
      const f = comptes.presenter(jeton); if (!f) throw inconnu(jeton);
      const liaison: Liaison = { envoyer: <K extends keyof ToClient>(k: K, m: ToClient[K]) => { c.send(k, m); }, fermer: (r) => { c.leave(4409, r); } };
      const session = partie.entrer(f, liaison, entree(options)?.invite); const fil: Fil = { json: (k: string, m: unknown) => { c.send(k, m); }, octets: (t) => { c.sendBytes('voix', t); } }; com.arrivee(session, fil); this.attaches.set(c.sessionId, { session, liaison, fil, fautes: 0, jeton: entree(options)!.token, ip: qui.ip }); comptes.entre(entree(options)!.token, liaison.fermer);
      partie.etat.sauver().catch((e: Error) => console.error('Sauvegarde :', e.message));
    }
    override onLeave(c: Client) { const a = this.attaches.get(c.sessionId); this.attaches.delete(c.sessionId); if (a) { comptes.parti(a.jeton); com.depart(a.session.f.id, a.fil); partie.quitter(a.session.f.id, a.liaison); } }
  };
}
