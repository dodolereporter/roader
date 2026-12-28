/** Salle Colyseus « rives » : traduit le réseau en appels à la partie. Une seule salle, créée par le serveur, jamais détruite. */
import { Room, ServerError, type Client } from '@colyseus/core';
import { PROTOCOL, type ToClient } from '@roader/protocol';
import { agir } from './actions.ts';
import type { Communication, Fil } from './communication.ts';
import type { Fiche } from './etat.ts';
import type { Liaison, Partie, Session } from './partie.ts';
import { commandes, entree, enveloppe } from './valide.ts';

interface Attache { session: Session; liaison: Liaison; fil: Fil; fautes: number }
export function classeSalle(partie: Partie, com: Communication, cle: string, max: number) {
  return class Rives extends Room {
    attaches = new Map<string, Attache>();
    override onCreate(o: { cle?: string }) {
      if (o?.cle !== cle) throw new ServerError(4403, 'Le monde est complet pour l’instant');
      this.autoDispose = false; this.maxClients = max; this.maxMessagesPerSecond = 120;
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
    override onAuth(_c: Client, options: unknown): Fiche {
      const o = entree(options); if (!o) throw new ServerError(4401, 'Jeton de profil illisible');
      if (o.protocol !== PROTOCOL) throw new ServerError(4426, 'Une nouvelle version est arrivée, relance le jeu');
      const f = partie.etat.parJeton(o.token); if (!f) throw new ServerError(4401, 'Jeton de profil inconnu'); return f;
    }
    override onJoin(c: Client, options: unknown, f: Fiche) {
      const liaison: Liaison = { envoyer: <K extends keyof ToClient>(k: K, m: ToClient[K]) => { c.send(k, m); }, fermer: (r) => { c.leave(4409, r); } };
      const session = partie.entrer(f, liaison, entree(options)?.invite); const fil: Fil = { json: (k: string, m: unknown) => { c.send(k, m); }, octets: (t) => { c.sendBytes('voix', t); } }; com.arrivee(session, fil); this.attaches.set(c.sessionId, { session, liaison, fil, fautes: 0 });
      partie.etat.sauver().catch((e: Error) => console.error('Sauvegarde :', e.message));
    }
    override onLeave(c: Client) { const a = this.attaches.get(c.sessionId); this.attaches.delete(c.sessionId); if (a) { com.depart(a.session.f.id, a.fil); partie.quitter(a.session.f.id, a.liaison); } }
  };
}
