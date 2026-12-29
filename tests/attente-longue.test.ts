/** Une entrée qui dure : la liaison reste vivante, même derrière un relais qui coupe les liaisons muettes. */
import net from 'node:net';
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { actif, fabrique } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc, relais: net.Server, coupes = 0; const SILENCE = 6000;
beforeAll(async () => { b = await banc(2823); relais = net.createServer((c) => { const s = net.connect(2823, '127.0.0.1'), fin = () => { c.destroy(); s.destroy(); }; let t = Date.now(); const m = setInterval(() => { if (Date.now() - t > SILENCE) { coupes++; fin(); } }, 200); for (const [x, y] of [[c, s], [s, c]] as const) { x.on('data', (d) => { t = Date.now(); y.write(d); }); x.on('error', fin); x.on('close', () => { clearInterval(m); fin(); }); } }); await new Promise<void>((ok) => { relais.listen(2824, '127.0.0.1', ok); }); }, 120_000);
afterAll(async () => { relais.close(); await b.fermer(); });
const reparti = async (v: Voyageur) => { await v.partir(); await jusqua(() => !b.serveur.partie.present(v.id), 'parti'); b.serveur.partie.congedier(v.id, 'essai'); b.serveur.partie.sessions.delete(v.id); };
test('trente-huit secondes d’attente à travers un relais qui coupe après six secondes de silence', async () => {
  const v = await Voyageur.arriver(b.port); await reparti(v); const P = b.serveur.partie, vrai = P.entreePrete; P.entreePrete = () => false; const bat = setInterval(() => { fabrique.livre = Date.now(); }, 500), t = Date.now(); setTimeout(() => { P.entreePrete = vrai; }, 38_000);
  try { coupes = 0; const u = new Voyageur(2824, v.session); await u.entrer(); expect(Date.now() - t).toBeGreaterThan(37_900); await pause(1000); expect(u.clos).toBe(false); expect(P.present(v.id)).toBe(true); process.stderr.write(`\nentrée après ${Date.now() - t} ms, ${coupes} liaisons muettes coupées (celles des demandes HTTP)\n`); await reparti(u); } finally { clearInterval(bat); P.entreePrete = vrai; }
}, 90_000);
test('durée d’une arrivée seule', async () => {
  const A = actif!, [i, j] = A.gen.coordsCanton(A.ox, A.oz), coin = (a: number, c: number): Vec3 => { const m = A.gen.atlas.centre(i + a, j + c); return [m[0] - A.ox, A.gen.naturel(m[0], m[1]) + 0.5, m[1] - A.oz]; }, T: Record<string, number[]> = { neuf: [], départ: [], désert: [] };
  for (let k = 0; k < 5; k++) { const s = await Voyageur.profil(b.port), t = Date.now(), v = await Voyageur.arriver(b.port, undefined, s); T.neuf!.push(Date.now() - t); await reparti(v); const t2 = Date.now(); await v.entrer(); T.départ!.push(Date.now() - t2); await reparti(v); }
  for (const [a, c] of [[7, 0], [-7, 2], [1, 8], [2, -8], [6, 6], [-6, -6]]) { const v = await Voyageur.arriver(b.port); await reparti(v); const p = coin(a!, c!); b.fiche(v).position = { monde: p, cap: 0, s: { p, yaw: 0 } } as never; await pause(1500); const t = Date.now(); await v.entrer(); T.désert!.push(Date.now() - t); await reparti(v); }
  process.stderr.write(`\narrivées seules, en ms : ${JSON.stringify(T)}\n`); expect(Math.max(...T.désert!)).toBeLessThan(12_000);
}, 120_000);
