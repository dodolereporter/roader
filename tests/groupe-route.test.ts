/** Groupe de route : entrer, se voir, partager un trajet, sortir ; le partage de position garde le dernier mot. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { ComAnnonce, ComDemande, ComReponse, GroupeRoute, InvitationRoute } from '@roader/protocol';
import { comDe } from '../apps/server/src/communication.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const PORT = 2673; let b: Banc; beforeAll(async () => { b = await banc(PORT); }, 60_000); afterAll(async () => { await b.fermer(); });
const P = () => b.serveur.partie;
class Routier {
  groupe: GroupeRoute | null = null; invites: InvitationRoute[] = []; private n = 7000; private att = new Map<number, (r: ComReponse) => void>();
  constructor(public v: Voyageur) {}
  static async arriver(invite?: string, session?: Voyageur['session']) { const r = new Routier(await Voyageur.arriver(PORT, invite, session)); r.v.room.onMessage('com', (m: ComAnnonce) => { if (m.k === 'route') { r.groupe = m.groupe; r.invites = m.invitations; } }); r.v.room.onMessage('comres', (m: ComReponse) => r.att.get(m.n)?.(m)); await r.com({ k: 'bonjour' }); return r; }
  get id() { return this.v.id; }
  com(c: ComDemande) { const n = ++this.n; return new Promise<ComReponse>((ok) => { this.att.set(n, ok); this.v.room.send('com', { n, c }); }); }
  async ok(c: ComDemande) { const r = await this.com(c); expect(r.ok, r.why).toBe(true); }
  noms() { return this.groupe?.membres.map((m) => m.id) ?? []; }
}
const entrer = async (de: Routier, a: Routier) => { await de.ok({ k: 'route-inviter', id: a.id }); await jusqua(() => a.invites.some((i) => i.de === de.id), 'invitation'); await a.ok({ k: 'route-reponse', de: de.id, oui: true }); await jusqua(() => a.noms().includes(de.id) && de.noms().includes(a.id), 'groupe'); };
const voit = (qui: Routier, cible: Routier) => P().partage.voit(qui.id, cible.id);

test('inviter, accepter, se voir entre membres qui ne sont pas amis, puis quitter', async () => {
  const a = await Routier.arriver(), x = await Routier.arriver(a.v.hello.invite), y = await Routier.arriver(a.v.hello.invite), z = await Routier.arriver();
  expect((await z.com({ k: 'route-inviter', id: a.id })).why).toMatch(/ami ou un contact/); await x.ok({ k: 'partage', qui: 'amis' }); expect(voit(y, x)).toBe(false);
  await entrer(a, x); await entrer(a, y); expect(x.noms().sort()).toEqual([a.id, x.id, y.id].sort()); expect(voit(z, x)).toBe(false);
  // y est entré sur l'invitation de a : x ne lui a rien accordé, y si
  expect(voit(x, y)).toBe(true); expect(voit(y, x), 'x n’a pas accepté y').toBe(false); expect(x.groupe!.membres.find((m) => m.id === y.id)!.cache).toBe(true); expect(x.groupe!.membres.find((m) => m.id === a.id)!.cache).toBeUndefined();
  expect((await z.com({ k: 'route-montrer', id: x.id })).ok).toBe(false); await x.ok({ k: 'route-montrer', id: y.id }); await jusqua(() => !x.groupe!.membres.some((m) => m.cache), 'accord'); expect(voit(y, x)).toBe(true);
  await y.ok({ k: 'route-quitter' }); await jusqua(() => !x.noms().includes(y.id), 'sortie'); expect(y.groupe).toBeNull(); expect(voit(y, x)).toBe(false);
  await x.ok({ k: 'route-quitter' }); await jusqua(() => a.groupe === null, 'fin du groupe'); expect(P().etat.routes).toEqual([]); for (const r of [a, x, y, z]) await r.v.partir();
}, 90_000);

test('« personne » reste « personne » dans un groupe ; bloquer un membre en fait sortir', async () => {
  const a = await Routier.arriver(), x = await Routier.arriver(a.v.hello.invite); await x.ok({ k: 'partage', qui: 'personne' }); await entrer(a, x); expect(voit(a, x)).toBe(false); expect(voit(x, a)).toBe(true);
  await x.ok({ k: 'bloquer', id: a.id, on: true }); await jusqua(() => a.groupe === null && x.groupe === null, 'séparés'); expect(voit(x, a)).toBe(false); expect((await a.com({ k: 'route-inviter', id: x.id })).ok).toBe(false); expect((await x.com({ k: 'route-reponse', de: a.id, oui: true })).ok).toBe(false); for (const r of [a, x]) await r.v.partir();
}, 60_000);

test('un trajet proposé arrive chez tous avec le nom du lieu écrit par le serveur ; refus et invitation périmée', async () => {
  const a = await Routier.arriver(), x = await Routier.arriver(a.v.hello.invite); await a.ok({ k: 'route-inviter', id: x.id }); await jusqua(() => x.invites.length, 'invitation'); await x.ok({ k: 'route-reponse', de: a.id, oui: false }); expect(x.invites).toEqual([]); expect((await x.com({ k: 'route-reponse', de: a.id, oui: true })).why).toMatch(/plus valable/); expect((await a.com({ k: 'route-trajet', p: [1, 2] })).ok).toBe(false);
  await entrer(a, x); await a.ok({ k: 'route-trajet', p: [1200.4, -300], nom: '<b>piège</b>' } as never); await jusqua(() => x.groupe?.trajet, 'trajet'); expect(x.groupe!.trajet).toMatchObject({ p: [1200, -300], par: a.id }); expect(x.groupe!.trajet!.nom).not.toContain('piège'); for (const p of [['a', 1], [1], [NaN, 2], 'x']) expect((await a.com({ k: 'route-trajet', p } as never)).ok).toBe(false);
  await a.ok({ k: 'route-trajet', p: null }); await jusqua(() => !x.groupe!.trajet, 'trajet retiré'); for (const r of [a, x]) await r.v.partir();
}, 60_000);

test('le groupe survit à une absence et à un redémarrage ; une partie effacée le quitte', async () => {
  const a = await Routier.arriver(), x = await Routier.arriver(a.v.hello.invite), y = await Routier.arriver(a.v.hello.invite); await entrer(a, x); await entrer(a, y); const s = x.v.session; for (const r of [a, x, y]) await r.v.partir(); await pause(200);
  await b.redemarrer(); const x2 = await Routier.arriver(undefined, s); await jusqua(() => x2.groupe, 'groupe retrouvé'); expect(x2.noms().length).toBe(3); comDe(P())!.effacer(a.id); await jusqua(() => !x2.noms().includes(a.id), 'effacé'); expect(x2.noms().length).toBe(2); await x2.v.partir();
}, 90_000);

test('qui a invité s’en va : ceux qui restent ne se découvrent pas, et ses invitations ne valent plus', async () => {
  const x = await Routier.arriver(), m = await Routier.arriver(x.v.hello.invite), j = await Routier.arriver(x.v.hello.invite), n = await Routier.arriver(x.v.hello.invite); await m.ok({ k: 'partage', qui: 'amis' }); await entrer(x, m); await entrer(x, j); await x.ok({ k: 'route-inviter', id: n.id }); await jusqua(() => n.invites.length, 'invitation');
  await x.ok({ k: 'route-quitter' }); await jusqua(() => !n.invites.length && !j.noms().includes(x.id), 'reprise'); expect((await n.com({ k: 'route-reponse', de: x.id, oui: true })).why).toMatch(/plus valable/); expect(x.groupe).toBeNull(); expect(voit(j, m)).toBe(false);
  // invité avant que x n'entre dans un autre groupe : l'ancienne invitation n'y mène pas
  await x.ok({ k: 'route-inviter', id: n.id }); await jusqua(() => n.invites.length, 'invitation'); await entrer(m, x); await jusqua(() => !n.invites.length, 'reprise'); expect((await n.com({ k: 'route-reponse', de: x.id, oui: true })).ok).toBe(false); expect(voit(n, m)).toBe(false); for (const r of [x, m, j, n]) await r.v.partir();
}, 90_000);
test('après une longue absence, on ne fait plus partie du groupe', async () => {
  const a = await Routier.arriver(), x = await Routier.arriver(a.v.hello.invite), y = await Routier.arriver(a.v.hello.invite), s = x.v.session; await x.ok({ k: 'partage', qui: 'amis' }); await entrer(a, x); await entrer(a, y); await x.ok({ k: 'route-montrer', id: y.id }); expect(voit(y, x)).toBe(true); await x.v.partir(); await pause(200);
  P().etat.routes.find((q) => q.membres.includes(x.id))!.vus[x.id] = Date.now() - 8 * 3600_000; expect(voit(y, x)).toBe(false); const x2 = await Routier.arriver(undefined, s); expect(x2.groupe).toBeNull(); await jusqua(() => !y.noms().includes(x.id), 'sortie'); expect(y.noms()).toContain(a.id); for (const r of [a, x2, y]) await r.v.partir();
}, 90_000);
