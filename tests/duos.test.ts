/** Gestes à deux, en réseau : jamais imposés, départ commun, rupture nette, et un refus qui ne se distingue pas du silence. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { GESTES_DUO } from '@roader/content';
import type { Ev } from '@roader/protocol';
import { flat } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2573); }); afterAll(() => b.fermer());
const G = flat('depart'); type E<K extends Ev['k']> = Extract<Ev, { k: K }>;
const ev = <K extends Ev['k']>(v: Voyageur, k: K) => v.evs.filter((e) => e.k === k) as E<K>[];
const S = (v: Voyageur) => b.serveur.partie.sessions.get(v.id)!;
async function debout(n: number, x = 0) { const l: Voyageur[] = []; for (let i = 0; i < n; i++) { const v = await Voyageur.arriver(b.port); b.placer(v, [G.x - 12 + x + i * 1.4, G.y, G.z + 16]); l.push(v); } await jusqua(() => l.every((v) => S(v).walk.ground && !v.snap.self.seat), 'debout'); return l; }
/** Chacun rejoint sa place à pied, comme le fera le client. */
async function rejoindre(v: Voyageur, d: E<'duo'>) {
  const q = d.a === v.id ? d.pa : d.pb, but = () => { const p = S(v).walk.p, dx = q.p[0] - p[0], dz = q.p[1] - p[2], l = Math.hypot(dx, dz); return { l, yaw: Math.atan2(dx, dz) }; };
  const t0 = Date.now(); while (but().l > 0.1 && Date.now() - t0 < 1500) await v.tenir(() => { const u = but(); return [0, Math.min(1, u.l * 2), 0, 0, u.yaw, 0]; }, 50); await v.tenir([0, 0, 0, 0, q.cap, 0], 50);
}
test('proposer, accepter, jouer ensemble, un troisième regarde', async () => {
  const [a, c, x] = await debout(3) as [Voyageur, Voyageur, Voyageur]; const r = await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); expect(r.data).toMatchObject({ id: expect.any(String) });
  const i = await jusqua(() => ev(c, 'invitation')[0], 'invitation'); expect(i).toMatchObject({ de: a.id, geste: 'danse_duo' }); expect(ev(x, 'invitation')).toHaveLength(0); expect(ev(c, 'duo')).toHaveLength(0);
  expect((await x.envoyer({ k: 'repondre', invitation: i.id, oui: true })).ok).toBe(false); await c.faire({ k: 'repondre', invitation: i.id, oui: true });
  const d = await jusqua(() => ev(a, 'duo')[0], 'duo'), e = await jusqua(() => ev(x, 'duo')[0], 'duo vu par le troisième'); expect(e).toEqual(d); expect(await jusqua(() => ev(c, 'duo')[0], 'duo chez l’autre')).toEqual(d); expect(d.debut).toBeGreaterThan(b.serveur.partie.t);
  expect(Math.hypot(d.pa.p[0] - d.pb.p[0], d.pa.p[1] - d.pb.p[1])).toBeCloseTo(GESTES_DUO[d.geste].ecart, 2); expect(Math.abs(Math.cos(d.pa.cap - d.pb.cap) + 1)).toBeLessThan(1e-6);
  await Promise.all([rejoindre(a, d), rejoindre(c, d)]); await jusqua(() => b.serveur.partie.t > d.debut + 1500, 'en danse'); expect(ev(a, 'duo-fin')).toHaveLength(0); expect(b.serveur.partie.duos.de(a.id)).not.toBeNull();
  // qui arrive pendant la danse la voit au même instant ; qui était là apprend la fin
  const y = (await debout(1, 5))[0]!; expect(await jusqua(() => ev(y, 'duo')[0], 'duo vu par un arrivant')).toEqual(d); await a.tenir([0, 1, 0, 0, 0, 0], 500); for (const v of [a, c, x, y]) await jusqua(() => ev(v, 'duo-fin')[0]?.id === d.id, 'fin chez tous'); await y.partir(); for (const v of [a, c, x]) await v.partir();
}, 30000);
test('un pas de côté, une déconnexion ou un départ en voiture coupent net', async () => {
  for (const cas of ['pas', 'coupure', 'assis'] as const) {
    const [a, c, x] = await debout(3, 6) as [Voyageur, Voyageur, Voyageur]; await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); const i = await jusqua(() => ev(c, 'invitation')[0], 'invitation'); await c.faire({ k: 'repondre', invitation: i.id, oui: true }); const d = await jusqua(() => ev(a, 'duo')[0], 'duo');
    await Promise.all([rejoindre(a, d), rejoindre(c, d)]); await jusqua(() => b.serveur.partie.t > d.debut + 700, 'commencé'); expect(ev(x, 'duo-fin')).toHaveLength(0);
    if (cas === 'pas') await c.tenir([0, 1, 0, 0, 0, 0], 500); else if (cas === 'coupure') await c.partir(); else { S(c).siege = { module: c.voiture().id, seat: 0 }; }
    await jusqua(() => ev(a, 'duo-fin')[0]?.id === d.id && ev(x, 'duo-fin')[0], 'rupture : ' + cas, 2000); expect(b.serveur.partie.duos.de(a.id)).toBeNull(); await a.partir(); await x.partir(); if (cas !== 'coupure') await c.partir();
  }
}, 60000);
test('un refus se dit à celui qui propose ; après, plus rien n’arrive pendant un moment', async () => {
  const [a, c] = await debout(2, 12) as [Voyageur, Voyageur]; await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); expect((await a.envoyer({ k: 'inviter', joueur: c.id, geste: 'danse_duo' })).ok).toBe(false); const i = await jusqua(() => ev(c, 'invitation')[0], 'invitation'); await c.faire({ k: 'repondre', invitation: i.id, oui: false }); await pause(400);
  expect(ev(a, 'invitation-close').map((e) => e.raison)).toEqual(['refusee']); expect((await c.envoyer({ k: 'repondre', invitation: i.id, oui: true })).ok).toBe(false); await pause(1200);
  expect((await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' })).ok).toBe(true); await pause(500); expect(ev(c, 'invitation')).toHaveLength(1);
  await a.faire({ k: 'invitations', recevoir: false }); await pause(200); await c.faire({ k: 'inviter', joueur: a.id, geste: 'danse_duo' }); await pause(400); expect(ev(a, 'invitation')).toHaveLength(0);
  await a.faire({ k: 'invitations', recevoir: true }); await pause(1500); await c.faire({ k: 'inviter', joueur: a.id, geste: 'danse_duo' }); await jusqua(() => ev(a, 'invitation')[0], 'de nouveau ouvert'); await a.partir(); await c.partir();
}, 40000);
test('l’invité s’éloigne : qu’il ait bloqué ou non, celui qui propose reçoit exactement la même chose', async () => {
  const suites: string[] = []; for (const ferme of [false, true]) {
    const [a, c] = await debout(2, 24) as [Voyageur, Voyageur]; if (ferme) await c.faire({ k: 'invitations', recevoir: false }); await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); await pause(300); expect(ev(c, 'invitation')).toHaveLength(ferme ? 0 : 1); b.placer(c, [G.x + 25, G.y, G.z + 16]);
    const t0 = Date.now(); if (!ferme) await jusqua(() => ev(c, 'invitation-close')[0]?.raison === 'fermee', 'retirée chez l’invité'); await pause(1500); expect(ev(a, 'invitation-close')).toHaveLength(0); await jusqua(() => ev(a, 'invitation-close')[0], 'expiration', 12000); expect(Date.now() - t0).toBeGreaterThan(8000);
    suites.push(JSON.stringify(a.evs.filter((e) => e.k.startsWith('invitation')).map((e) => ({ ...e, id: '' })))); await a.partir(); await c.partir();
  } expect(suites[0]).toBe(suites[1]);
}, 60000);
test('sans réponse, relancer ne remontre rien et laisse la place aux autres', async () => {
  const [a, c, x] = await debout(3, -8) as [Voyageur, Voyageur, Voyageur]; await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); await jusqua(() => ev(c, 'invitation')[0], 'première'); await pause(1600); await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); await pause(300); expect(ev(c, 'invitation')).toHaveLength(1);
  b.placer(x, b.serveur.partie.posMonde(S(c)).map((v, i) => i === 2 ? v + 1.2 : v) as [number, number, number]); await jusqua(() => S(x).walk.ground, 'posé'); await x.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); const i = await jusqua(() => ev(c, 'invitation')[1], 'celle d’un autre'); expect(i.de).toBe(x.id); for (const v of [a, c, x]) await v.partir();
}, 30000);
test('emmené au loin en plein geste : les deux et le témoin l’apprennent', async () => {
  const [a, c, x] = await debout(3, -16) as [Voyageur, Voyageur, Voyageur]; await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); const i = await jusqua(() => ev(c, 'invitation')[0], 'invitation'); await c.faire({ k: 'repondre', invitation: i.id, oui: true }); const d = await jusqua(() => ev(a, 'duo')[0], 'duo'); await Promise.all([rejoindre(a, d), rejoindre(c, d)]);
  await jusqua(() => b.serveur.partie.t > d.debut + 300, 'commencé'); const g = flat('garage'); b.placer(a, [g.x, g.y, g.z]); for (const v of [a, c, x]) await jusqua(() => ev(v, 'duo-fin')[0]?.id === d.id, 'fin'); for (const v of [a, c, x]) await v.partir();
}, 30000);
test('un mur ou un véhicule entre les deux : pas la place', async () => {
  const [a, c] = await debout(2, -24) as [Voyageur, Voyageur], P = b.serveur.partie, vrai = P.sim.rayon; await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); const i = await jusqua(() => ev(c, 'invitation')[0], 'invitation');
  // cloison simulée à mi-chemin : tout rayon horizontal la rencontre
  P.sim.rayon = (o, d, m, g) => Math.abs(d[1]) < 0.5 ? { t: m / 2, n: [0, 0, 1] } : vrai.call(P.sim, o, d, m, g); const r = await c.envoyer({ k: 'repondre', invitation: i.id, oui: true }); P.sim.rayon = vrai; expect(r).toMatchObject({ ok: false, why: 'Il n’y a pas la place' }); expect(ev(a, 'duo')).toHaveLength(0); await a.partir(); await c.partir();
}, 20000);
test('trop loin, assis, geste seul ou inconnu : refusé', async () => {
  const [a, c] = await debout(2, 18) as [Voyageur, Voyageur]; expect((await a.envoyer({ k: 'inviter', joueur: c.id, geste: 'danse' })).ok).toBe(false); expect((await a.envoyer({ k: 'inviter', joueur: a.id, geste: 'danse_duo' })).ok).toBe(false); expect((await a.envoyer({ k: 'emote', emote: 'danse_duo' })).ok).toBe(false); expect((await a.envoyer({ k: 'emote', emote: 'danse' })).ok).toBe(true);
  b.placer(c, [G.x + 25, G.y, G.z + 16]); await pause(200); expect((await a.envoyer({ k: 'inviter', joueur: c.id, geste: 'danse_duo' })).ok).toBe(false); await a.partir(); await c.partir();
}, 20000);
test('deux danses tirées au hasard : la même pour les trois et pour qui arrive, jamais deux fois de suite', async () => {
  const [a, c, x] = await debout(3, -4) as [Voyageur, Voyageur, Voyageur], P = b.serveur.partie.duos as unknown as { refus: Map<string, number>; envoi: Map<string, number>; dernier: Map<string, string> }, vues: string[] = [];
  for (let n = 0; n < 4; n++) {
    P.refus.clear(); P.envoi.clear(); await a.faire({ k: 'inviter', joueur: c.id, geste: 'danse_duo' }); const i = await jusqua(() => ev(c, 'invitation')[n], 'invitation'); expect(i.geste).toBe('danse_duo'); await c.faire({ k: 'repondre', invitation: i.id, oui: true });
    const d = await jusqua(() => ev(a, 'duo')[n], 'duo'); for (const v of [c, x]) expect(await jusqua(() => ev(v, 'duo')[n], 'duo chez chacun')).toEqual(d); vues.push(d.geste); await Promise.all([rejoindre(a, d), rejoindre(c, d)]); await jusqua(() => b.serveur.partie.t > d.debut + 900, 'commencé');
    const y = (await debout(1, 1))[0]!; expect(await jusqua(() => ev(y, 'duo')[0], 'vu par un arrivant')).toEqual(d); await y.partir(); await a.tenir([0, 1, 0, 0, 0, 0], 500); await jusqua(() => ev(a, 'duo-fin')[n] && ev(x, 'duo-fin')[n], 'fin');
  }
  expect(new Set(vues)).toEqual(new Set(['danse_duo', 'danse_capt'])); for (let n = 1; n < 4; n++) expect(vues[n]).not.toBe(vues[n - 1]);
  // au premier tirage, les deux sortent ; la version cachée ne se propose pas
  const T = b.serveur.partie.duos as unknown as { tirer(g: string, a: string, b: string): string[] }; expect(new Set(Array.from({ length: 60 }, () => T.tirer('danse_duo', 'neuf', 'neuve')[0])).size).toBe(2); P.envoi.clear(); expect((await a.envoyer({ k: 'inviter', joueur: c.id, geste: 'danse_capt' as never })).ok).toBe(false); for (const v of [a, c, x]) await v.partir();
}, 60000);
