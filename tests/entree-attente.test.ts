/** L'entrée attend que le sol soit prêt : tout ce qui peut arriver pendant cette attente. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { PROTOCOL, ROOM } from '@roader/protocol';
import { actif, fabrique } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2820, { joueursMax: 8 }); }, 120_000); afterAll(() => b.fermer());
const coin = (a: number, c: number): Vec3 => { const A = actif!, [i, j] = A.gen.coordsCanton(A.ox, A.oz), m = A.gen.atlas.centre(i + a, j + c); return [m[0] - A.ox, A.gen.naturel(m[0], m[1]) + 0.5, m[1] - A.oz]; };
/** Le sol n'arrive pas tant qu'on n'a pas relâché. */
const retenir = () => { const P = b.serveur.partie, v = P.pret; P.pret = () => false; return () => { P.pret = v; }; };
/** Un profil déjà venu, reparti pour de bon. */
async function connu() { const v = await Voyageur.arriver(b.port); await v.partir(); await jusqua(() => !b.serveur.partie.present(v.id), 'parti'); b.serveur.partie.congedier(v.id, 'essai'); b.serveur.partie.sessions.delete(v.id); return v; }
/** Liaison à la main, pour agir avant d'être entré. */
async function brute(v: Voyageur) {
  const r = await fetch(`http://localhost:${b.port}/salle/matchmake/joinOrCreate/${ROOM}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ protocol: PROTOCOL, token: v.session.token }) }), q = await r.json() as { sessionId: string; roomId: string; processId: string; code?: number; error?: string }; if (!q.sessionId) throw new Error(q.error ?? 'refus');
  const w = new WebSocket(`ws://localhost:${b.port}/salle/${q.processId}/${q.roomId}?sessionId=${q.sessionId}`); w.binaryType = 'arraybuffer'; await new Promise((ok, non) => { w.onopen = ok; w.onerror = () => non(new Error('liaison')); }); return w;
}
const la = (v: Voyageur) => b.serveur.partie.sessions.has(v.id), biens = (v: Voyageur) => ({ v: b.serveur.etat.possede(v.id).map((m) => m.e.id).sort(), o: [...b.serveur.etat.objets.values()].filter((i) => i.owner === v.id).map((i) => i.id).sort() });

test('coupure pendant l’attente : aucun fantôme, rien de changé, et l’on revient', async () => {
  const v = await connu(), t = await Voyageur.arriver(b.port), avant = JSON.stringify(b.fiche(v).position), B = biens(v), laisser = retenir(), w = await brute(v); await pause(300); expect(la(v)).toBe(false); expect(t.joueurs.get(v.id)?.online ?? false, 'invisible des autres').toBe(false);
  w.close(); await pause(400); laisser(); await pause(400); expect(la(v)).toBe(false); expect(JSON.stringify(b.fiche(v).position)).toBe(avant); expect(biens(v)).toEqual(B); await v.entrer(); expect(la(v)).toBe(true); await jusqua(() => t.joueurs.get(v.id)?.online, 'vu une fois posé'); await v.partir(); await t.partir();
}, 60_000);
test('deux écrans du même compte pendant l’attente : le dernier entre, le premier est prévenu', async () => {
  const v = await connu(), u = new Voyageur(b.port, v.session), laisser = retenir(), un = v.entrer().then(() => 'entré', (e: Error) => e.message); await pause(300); const deux = u.entrer(); await pause(300); laisser(); expect(await un).toMatch(/autre écran/); await deux; expect(la(v)).toBe(true); await pause(300); expect(u.clos).toBe(false); expect(u.hello.you).toBe(v.id); await u.partir();
}, 60_000);
test('reconnexion pendant l’attente', async () => {
  const v = await connu(), laisser = retenir(), w = await brute(v); await pause(200); w.close(); const p = v.entrer(); await pause(200); laisser(); await p; expect(la(v)).toBe(true); await v.partir();
}, 60_000);
test('messages envoyés avant d’être posé : sans effet, sans casse', async () => {
  const v = await connu(), laisser = retenir(), w = await brute(v); for (const o of [[13, 163, 97, 99, 116, 129, 161, 110, 1], [13, 165, 105, 110, 112, 117, 116, 192], [255, 1, 2], [10]]) w.send(new Uint8Array(o)); await pause(300); expect(la(v)).toBe(false); expect(w.readyState).toBe(WebSocket.OPEN); laisser(); await jusqua(() => la(v), 'entré'); w.close(); await jusqua(() => !b.serveur.partie.present(v.id), 'reparti');
}, 60_000);
test('siège pris et véhicule déplacé pendant l’attente', async () => {
  const P = b.serveur.partie, v = await Voyageur.arriver(b.port), m = v.voiture().id, ami = await Voyageur.arriver(b.port); P.sessions.get(v.id)!.siege = { module: m, seat: 0 }; await pause(100); await v.partir(); await jusqua(() => !P.present(v.id), 'parti'); P.congedier(v.id, 'essai'); P.sessions.delete(v.id); expect(b.fiche(v).position?.s.seat?.module).toBe(m);
  let laisser = retenir(), p = v.entrer(); await pause(200); const s = P.sessions.get(ami.id)!; s.siege = { module: m, seat: 0 }; laisser(); await p; const q = P.sessions.get(v.id)!; expect(q.siege).toBeNull(); expect(P.debout(P.posMonde(q))).toBe(true); expect(s.siege).toEqual({ module: m, seat: 0 });
  s.siege = null; P.mettreAPied(s, P.placeSure(P.posMonde(q))); q.siege = { module: m, seat: 0 }; await v.partir(); await jusqua(() => !P.present(v.id), 'parti'); P.congedier(v.id, 'essai'); P.sessions.delete(v.id);
  laisser = retenir(); p = v.entrer(); await pause(200); const c = b.serveur.etat.convoi(m), vers = P.trouver(P.gabarits(c), P.emprises(new Set(c.map((k) => k.e.id))), coin(0, 0), 'quai'); P.poserConvoi(c, vers); laisser(); await p; const w = P.posMonde(P.sessions.get(v.id)!); expect(P.sessions.get(v.id)!.siege).toEqual({ module: m, seat: 0 }); const o = P.sim.pose(P.corps(m)!).p; expect(Math.hypot(w[0] - o[0], w[2] - o[2])).toBeLessThan(4); await v.partir(); await ami.partir();
}, 60_000);
test('le maximum de joueurs compte ceux qui attendent, une fois, et rend leur place', async () => {
  const P = b.serveur.partie; for (const s of [...P.sessions.values()]) { P.congedier(s.f.id, 'essai'); P.sessions.delete(s.f.id); } await pause(200); const V: Voyageur[] = []; for (let k = 0; k < 9; k++) V.push(await connu());
  const tenir = P.entreePrete, A: WebSocket[] = []; P.entreePrete = (f, i) => f.id !== V[0]!.id && f.id !== V[1]!.id && tenir.call(P, f, i);
  try { A.push(await brute(V[0]!), await brute(V[1]!)); await pause(200); for (let k = 2; k < 8; k++) await V[k]!.entrer(); expect([...P.sessions.values()].filter((s) => s.liaison).length).toBe(6); await expect(V[8]!.entrer()).rejects.toThrow(/complet/); A[0]!.close(); await pause(300); await V[8]!.entrer(); expect(la(V[0]!)).toBe(false); A[1]!.close(); await pause(200); } finally { P.entreePrete = tenir; }
  for (let k = 2; k < 9; k++) await V[k]!.partir(); for (const s of [...P.sessions.values()]) { P.congedier(s.f.id, 'essai'); P.sessions.delete(s.f.id); }
}, 90_000);
test('six arrivées dans la même seconde, dans six déserts : personne n’est figé', async () => {
  const P = b.serveur.partie, V: Voyageur[] = []; for (let k = 0; k < 6; k++) V.push(await connu()); [[6, 0], [-6, 1], [0, 6], [1, -6], [5, 5], [-5, -5]].forEach(([a, c], k) => { const p = coin(a!, c!); b.fiche(V[k]!).position = { monde: p, cap: 0, s: { p, yaw: 0 } } as never; });
  const R = actif!.gen.R as unknown as { canton(i: number, j: number): unknown; vu(i: number, j: number): unknown }, vrai = R.canton, faits: string[] = [], pas = P.pas, D: number[] = [], cpu = () => { const u = (process as unknown as { threadCpuUsage(): { user: number; system: number } }).threadCpuUsage(); return (u.user + u.system) / 1000; };
  R.canton = function (i, j) { if (!R.vu(i, j)) faits.push(`${i},${j}`); return vrai.call(R, i, j); }; P.pas = function () { const t = cpu(); pas.call(P); D.push(cpu() - t); };
  try { const t = Date.now(); await Promise.all(V.map((v, k) => pause(k * 150).then(() => v.entrer()))); D.sort((x, y) => y - x); process.stderr.write(`\nsix arrivées en ${Date.now() - t} ms ; pires pas ${D.slice(0, 5).map((d) => d.toFixed(0)).join(', ')} ms de calcul ; ${D.length} pas\n`); } finally { R.canton = vrai; P.pas = pas; }
  expect(faits).toEqual([]); expect(D[0]).toBeLessThan(200); for (const v of V) { expect(P.debout(P.posMonde(P.sessions.get(v.id)!))).toBe(true); await v.partir(); }
}, 90_000);
test('fil à part muet : on entre quand même, et le journal le dit', async () => {
  const v = await connu(), p = coin(-7, -3), a = fabrique.avance, cri = vi.spyOn(console, 'warn').mockImplementation(() => {}); b.fiche(v).position = { monde: p, cap: 0, s: { p, yaw: 0 } } as never; fabrique.avance = () => new Promise(() => {});
  try { await v.entrer(); expect(la(v)).toBe(true); expect(cri.mock.calls.flat().join(' ')).toMatch(/Sol pas prêt après \d+\.\d s/); await v.partir(); } finally { fabrique.avance = a; cri.mockRestore(); }
}, 60_000);
test('fil à part lent mais vivant : on patiente au lieu de figer les autres', async () => {
  const P = b.serveur.partie, cri = vi.spyOn(console, 'warn').mockImplementation(() => {}), t = Date.now(); let pret = false; setTimeout(() => { pret = true; }, 1500);
  const bat = setInterval(() => { fabrique.livre = Date.now(); }, 50); try { expect(await P.auPret(() => pret, 300, () => false, 5000)).toBe(true); expect(cri).not.toHaveBeenCalled(); expect(await P.auPret(() => false, 100, () => false, 600)).toBe(false); expect(Date.now() - t).toBeLessThan(4000); expect(cri).toHaveBeenCalledTimes(1); } finally { clearInterval(bat); cri.mockRestore(); }
}, 20_000);
test('un sol qui n’arrive jamais ne bloque pas une remontée sans fin', async () => {
  const P = b.serveur.partie, cri = vi.spyOn(console, 'warn').mockImplementation(() => {}), laisser = retenir(), t = Date.now(); try { while (!P.pretOuTard('essai', [0, 0, 0])) { await pause(300); expect(Date.now() - t).toBeLessThan(9000); } expect(Date.now() - t).toBeGreaterThan(4800); expect(P.pretOuTard('essai', [0, 0, 0]), 'on attend de nouveau la fois d’après').toBe(false); } finally { laisser(); cri.mockRestore(); }
}, 20_000);
test('arrêt du serveur pendant l’attente : la partie se retrouve entière', async () => {
  const v = await connu(), p = coin(3, 7); b.fiche(v).position = { monde: p, cap: 0.5, s: { p, yaw: 0.5 } } as never; b.serveur.etat.sale('joueurs', v.id); const B = biens(v); expect(B.v.length + B.o.length).toBeGreaterThan(0); retenir(); const e = v.entrer().then(() => 'entré', (q: Error) => q.message); await pause(300); const t = Date.now(); await b.redemarrer(); expect(Date.now() - t).toBeLessThan(20_000); expect(await e).not.toBe('entré');
  expect(biens(v)).toEqual(B); expect(b.fiche(v).position?.monde).toEqual(p); await v.entrer(); expect(la(v)).toBe(true); await v.partir();
}, 90_000);
