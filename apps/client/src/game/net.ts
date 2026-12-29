/** Liaison avec le serveur : profil invité conservé, invitation, reconnexion automatique, actions numérotées. */
import { Client, type Room } from '@colyseus/sdk';
import { compte, ecarterLocale, garderLocale, partieLocale, retenterLocale } from './compte.ts';
import { PROTOCOL, ROOM, type Act, type ActResult, type Cmd, type InputMsg, type Session, type ToClient } from '@roader/protocol';

const INV = 'roader.invitation';
type Handlers = { [K in keyof ToClient]?: (m: ToClient[K]) => void };
const KINDS: (keyof ToClient)[] = ['hello', 'snap', 'mod', 'moddel', 'item', 'itemdel', 'lot', 'me', 'player', 'bac', 'ferry', 'pont', 'trade', 'travaux', 'gisement', 'carte', 'ev', 'res'];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Le code d'invitation survit au chargement, à un rechargement et à la création du profil. */
export function takeInvite(): string | undefined {
  const u = new URL(location.href), c = u.searchParams.get('i');
  if (c && /^[\w-]{3,64}$/.test(c)) sessionStorage.setItem(INV, c);
  return sessionStorage.getItem(INV) ?? undefined;
}
const clearInvite = () => { sessionStorage.removeItem(INV); const u = new URL(location.href); if (u.searchParams.has('i')) { u.searchParams.delete('i'); history.replaceState(null, '', u); } };

export class Net {
  private room: Room | null = null; private n = 0; private wait = new Map<number, { ok: (r: ActResult) => void; timer: ReturnType<typeof setTimeout> }>();
  private closed = false; private pinger: ReturnType<typeof setInterval> | null = null; online = false; session: Session | null = null; /** prévenu à chaque nouvelle liaison */ surSalle: ((r: Room) => void) | null = null;
  constructor(private on: Handlers, private status: (s: 'jeu' | 'coupure' | 'erreur' | 'perime' | 'ailleurs', why: string) => void, private rtt: (ms: number) => void) {}

  /** clé refusée la dernière fois, essayée d'abord à l'ouverture */ private retentee: string | null | undefined;
  private async profile(): Promise<Session> {
    const c = await compte.entrer(); if (c) return c; if (this.retentee === undefined) this.retentee = retenterLocale(); const l = partieLocale(); if (l) return l;
    const r = await fetch('/api/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    if (!r.ok) throw new Error('Le serveur ne répond pas encore');
    const s = await r.json() as Session, v = partieLocale(); if (v) return v; /* un autre onglet a été plus rapide */ garderLocale(s); return s;
  }
  /** Boucle de connexion : n'abandonne jamais, espace seulement ses essais. */
  async connect(): Promise<void> {
    let tries = 0, refused = 0;
    while (!this.closed) {
      try {
        this.session = await this.profile();
        const c = new Client(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/salle`);
        const room = await c.joinOrCreate(ROOM, { protocol: PROTOCOL, token: this.session.token, invite: takeInvite() });
        if (this.retentee && this.session.token === this.retentee) compte.dire('Votre partie d’avant est retrouvée. Celle commencée entre-temps reste gardée sur ce navigateur.'); this.attach(room); return;
      } catch (e) {
        const m = String((e as Error)?.message ?? e); if ((e as { code?: number })?.code === 4426 || /nouvelle version/i.test(m)) { this.closed = true; this.status('perime', m); return; } /* réessayer ne sert à rien : il faut la page neuve */ const sienne = !!this.session && partieLocale()?.token === this.session.token, retente = sienne && this.session!.token === this.retentee; if ((e as { code?: number })?.code === 4409 || /autre écran/.test(m)) { this.closed = true; this.status('ailleurs', m); return; } /* un autre écran est entré pendant l'attente : revenir d'office lui reprendrait la main */ if (/corbeille/.test(m)) { if (sienne) ecarterLocale(); if (!retente) compte.dire('La partie de ce navigateur a été effacée. Vous pouvez encore la récupérer, dans Compte.'); continue; } if (/dans un compte/.test(m)) { if (sienne) ecarterLocale(); if (!retente) compte.dire('La partie de ce navigateur est passée dans un compte. Connectez-vous pour la retrouver.'); continue; }
        if (/jeton|token|profil|auth/i.test(m) && (++refused >= 2 || retente)) { refused = 0; if (sienne) ecarterLocale(); if (retente) continue; }
        this.status(tries ? 'coupure' : 'erreur', m || 'Serveur injoignable'); await wait(Math.min(6000, 600 * 1.6 ** tries++));
      }
    }
  }
  private attach(room: Room) {
    this.room = room; room.reconnection.enabled = false;
    for (const k of KINDS) room.onMessage(k, (m: never) => {
      if (this.room !== room) return;
      if (k === 'res') this.answer(m as ActResult);
      if (k === 'hello') { this.online = true; clearInvite(); this.status('jeu', ''); }
      (this.on[k] as ((v: never) => void) | undefined)?.(m);
    });
    this.surSalle?.(room);
    room.onError(() => { /* la fermeture qui suit relance la connexion */ });
    room.onLeave((code, raison) => {
      if (this.room !== room) return; this.room = null; this.online = false; if (this.pinger) clearInterval(this.pinger);
      for (const [n, w] of this.wait) { clearTimeout(w.timer); w.ok({ n, ok: false, why: 'Connexion interrompue' }); } this.wait.clear();
      if (code === 4409) { this.closed = true; this.status('ailleurs', raison || 'Partie reprise sur un autre écran'); return; } /* revenir d'office reprendrait la main à l'autre appareil, sans fin */ if (!this.closed) { this.status('coupure', 'La liaison est coupée, on la rétablit'); void wait(400).then(() => this.connect()); }
    });
    const ping = () => { if (this.room === room) room.ping((ms) => this.rtt(ms)); };
    if (this.pinger) clearInterval(this.pinger); this.pinger = setInterval(ping, 2000); ping();
  }
  private answer(r: ActResult) { const w = this.wait.get(r.n); if (!w) return; clearTimeout(w.timer); this.wait.delete(r.n); w.ok(r); }
  act(a: Act): Promise<ActResult> {
    const n = ++this.n, room = this.room; if (!room || !this.online) return Promise.resolve({ n, ok: false, why: 'Hors connexion' });
    return new Promise((ok) => {
      this.wait.set(n, { ok, timer: setTimeout(() => { this.wait.delete(n); ok({ n, ok: false, why: 'Le serveur n’a pas répondu' }); }, 6000) });
      room.send('act', { n, a });
    });
  }
  input(s: number, c: Cmd[]) { if (this.online) this.room?.send('input', { s, c } satisfies InputMsg); }
  /** Coupe la liaison sans la clore : sert aux essais de reconnexion. */
  /** Suit une invitation en cours de partie : la liaison reprend aussitôt, avec elle. */
  lier(code: string) { sessionStorage.setItem(INV, code); this.drop(); }
  drop() { void this.room?.leave(false); }
  close() { this.closed = true; void this.room?.leave(); }
}
