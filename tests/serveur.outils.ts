/** Voyageur d'essai : un vrai client Colyseus, en réseau, qui tient à jour ce que le serveur lui envoie. */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Client, type Room } from '@colyseus/sdk';
import { isCar, type ItemEnt, type ModuleEnt, type Vec3 } from '@roader/content';
import { PROTOCOL, ROOM, type Act, type ActResult, type Bac, type Cmd, type Ev, type FerryPhase, type Hello, type Player, type PontPhase, type PublicPlayer, type Session, type Snap, type ToClient, type Trade } from '@roader/protocol';
import { toWorld, yawQuat } from '@roader/physics';
import { PONT, pontMonde, PONTS, type Pont } from '@roader/world';
import { demarrer, type Reglages, type Serveur } from '../apps/server/src/serveur.ts';
import type { Fiche } from '../apps/server/src/etat.ts';
import { enLigne } from '../apps/server/src/lieux.ts';

export const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function jusqua<T>(f: () => T | null | undefined | false, quoi: string, ms = 8000): Promise<T> { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw new Error('Délai dépassé : ' + quoi); await pause(15); } }
/** Sur le disque : /tmp est souvent en mémoire vive. Les restes d'essais interrompus partent après trois heures. */
const essais = () => { const r = process.env.ROADER_TMP ?? join(homedir(), '.cache/roader-essais'); mkdirSync(r, { recursive: true }); for (const n of readdirSync(r)) if (n.startsWith('roader-essai-')) try { if (Date.now() - statSync(join(r, n)).mtimeMs > 108e5) rmSync(join(r, n), { recursive: true, force: true }); } catch { /* déjà parti */ } return r; };
export const dossierTemporaire = () => { const d = mkdtempSync(join(essais(), 'roader-essai-')); return { d, effacer: () => rmSync(d, { recursive: true, force: true }) }; };

export class Voyageur {
  room!: Room; hello!: Hello; me!: Player; modules = new Map<string, ModuleEnt>(); items = new Map<string, ItemEnt>(); joueurs = new Map<string, PublicPlayer>(); bac!: Bac; ferry!: FerryPhase; ponts = new Map<string, PontPhase>(); trade: Trade | null = null; travaux: ToClient['travaux'] | null = null; snap!: Snap; evs: Ev[] = []; clos = false;
  private n = 0; private s = 0; private attente = new Map<number, (r: ActResult) => void>();
  constructor(public port: number, public session: Session) {}
  static async profil(port: number): Promise<Session> { const r = await fetch(`http://localhost:${port}/api/invite`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); if (!r.ok) throw new Error('profil ' + r.status); return await r.json() as Session; }
  static async arriver(port: number, invite?: string, session?: Session) { const v = new Voyageur(port, session ?? await Voyageur.profil(port)); await v.entrer(invite); return v; }
  async entrer(invite?: string) {
    this.clos = false; const room = await new Client(`ws://localhost:${this.port}/salle`).joinOrCreate(ROOM, { protocol: PROTOCOL, token: this.session.token, invite }); this.room = room; room.reconnection.enabled = false; let vu = false;
    const sur = <K extends keyof ToClient>(k: K, f: (m: ToClient[K]) => void) => room.onMessage(k as string, f as (m: unknown) => void);
    sur('hello', (h) => { this.hello = h; this.me = h.me; this.modules = new Map(h.modules.map((m) => [m.id, m])); this.items = new Map(h.items.map((i) => [i.id, i])); this.joueurs = new Map(h.players.map((p) => [p.id, p])); this.bac = h.bac; this.ferry = h.ferry; this.ponts = new Map(h.ponts.map((p) => [p.id, p])); vu = true; });
    sur('snap', (m) => { this.snap = m; }); sur('mod', (m) => { this.modules.set(m.id, m); }); sur('moddel', (m) => { this.modules.delete(m); }); sur('item', (m) => { this.items.set(m.id, m); }); sur('itemdel', (m) => { this.items.delete(m); }); sur('lot', (m) => { for (const k of m.moins) this.items.delete(k); for (const i of m.plus) this.items.set(i.id, i); }); sur('me', (m) => { this.me = m; }); sur('player', (m) => { this.joueurs.set(m.id, m); });
    sur('bac', (m) => { this.bac = m; }); sur('ferry', (m) => { this.ferry = m; }); sur('pont', (m) => { this.ponts.set(m.id, m); }); sur('trade', (m) => { this.trade = m; }); sur('travaux', (m) => { this.travaux = m; }); sur('ev', (m) => { this.evs.push(m); }); sur('res', (m) => { this.attente.get(m.n)?.(m); });
    room.onLeave(() => { this.clos = true; }); await jusqua(() => vu && this.snap, 'premier instantané'); return this;
  }
  get id() { return this.session.player; }
  envoyer(a: Act | object, n = ++this.n) { return new Promise<ActResult>((ok, non) => { const t = setTimeout(() => non(new Error('sans réponse : ' + JSON.stringify(a))), 8000); this.attente.set(n, (r) => { clearTimeout(t); ok(r); }); this.room.send('act', { n, a }); }); }
  /** Action qui doit réussir. */
  async faire(a: Act) { const r = await this.envoyer(a); if (!r.ok) throw new Error(`${a.k} refusé : ${r.why}`); return r; }
  commandes(c: Cmd[]) { this.room.send('input', { s: this.s + 1, c }); this.s += c.length; }
  /** Tient une commande pendant un moment, au rythme du vrai client. */
  async tenir(c: Cmd | (() => Cmd), ms: number) { const t0 = performance.now(); let k = 0; while (k * 50 < ms) { this.commandes(Array.from({ length: 3 }, () => typeof c === 'function' ? c() : c)); k++; await pause(Math.max(0, t0 + k * 50 - performance.now())); } }
  voiture() { return [...this.modules.values()].find((m) => m.owner === this.id && isCar(m.spec.kind))!; }
  caravane() { return [...this.modules.values()].find((m) => m.owner === this.id && m.spec.kind === 'caravane')!; }
  objet(def: string, owner?: string | null) { return [...this.items.values()].find((i) => i.def === def && (owner === undefined || i.owner === owner)); }
  tenu() { return [...this.items.values()].find((i) => i.loc.at === 'main' && i.loc.player === this.id); }
  partir() { return this.room.leave(); }
}
export interface Banc { serveur: Serveur; port: number; dossier: string; redemarrer(): Promise<void>; fermer(): Promise<void>; fiche(v: Voyageur): Fiche; placer(v: Voyageur, p: Vec3): void; aBord(v: Voyageur, module: string, p?: Vec3): void; pres(v: Voyageur, module: string, local?: Vec3): void; /** pose le convoi pour que `module` soit calé sur le pont élévateur du garage, décalé de (x, z) au besoin */ surPont(module: string, x?: number, z?: number, k?: Pont): void; /** à pied, devant le boîtier de commande */ auBoitier(v: Voyageur, k?: Pont): void }
/** Serveur réel sur un port d'essai. `placer` évite seulement les longs trajets : toutes les règles passent par le réseau. */
export async function banc(port: number, o: Reglages = {}): Promise<Banc> {
  const { d, effacer } = dossierTemporaire(), r = { port, hote: '127.0.0.1', dossier: d, profilsParMinute: 1000, /* PostgreSQL vide à fournir pour rejouer les essais dessus */ url: process.env.ROADER_ESSAI_PG, ...o };
  const b: Banc = { serveur: await demarrer(r), port, dossier: d,
    async redemarrer() { await b.serveur.fermer(); b.serveur = await demarrer(r); }, async fermer() { await b.serveur.fermer(); effacer(); },
    fiche: (v) => b.serveur.etat.joueurs.get(v.id)!,
    placer(v, p) { const j = b.serveur.partie, s = j.sessions.get(v.id)!; j.chargerSol(p); j.mettreAPied(s, j.placeLibre(p) ?? p); },
    aBord(v, module, p = [0, 0.52, 0]) { const s = b.serveur.partie.sessions.get(v.id)!; s.siege = null; s.walk = { p: [...p], vy: 0, ground: true, crouch: false, aboard: module }; },
    pres(v, module, l = [2, 0, 0]) { const j = b.serveur.partie, q = toWorld(j.sim.pose(j.corps(module)!), l); b.placer(v, q); },
    surPont(module, x = 0, z = 0, k = PONTS[0]!) {
      // les convois des voyageurs partis libèrent la halle
      const P = b.serveur.partie, c = b.serveur.etat.convoi(module); for (const s of P.sessions.values()) if (!s.liaison) s.depart = -1e9; for (const o of P.convoisActifs()) if (o[0] !== c[0] && !o.some((m) => P.present(m.e.owner)) && o.some((m) => { const q = P.sim.pose(P.corps(m.e.id)!).p; return Math.hypot(q[0] - k.x, q[2] - k.z) < 30; })) P.ranger(o);
      const g = P.gabarits(c), i = c.findIndex((m) => m.e.id === module);
      // le convoi est dessiné en ligne derrière sa tête, puis glissé pour amener le bon élément au centre
      const l = enLigne({ p: [0, 0, 0], q: [0, 0, 0, 1] }, g), dz = l[i]!.p[2]; P.poserConvoi(c, l.map((q) => ({ p: pontMonde(k, x + q.p[0], PONT.bas + 0.03, z + q.p[2] - dz), q: yawQuat(k.yaw) })));
    },
    auBoitier(v, k = PONTS[0]!) { b.placer(v, pontMonde(k, PONT.cx - 0.6, 0, PONT.cz)); } };
  return b;
}
