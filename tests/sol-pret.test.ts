/** Entrer, rentrer ou être remonté dans un coin où personne n'est : le sol se prépare à part. Ni les autres figés, ni quelqu'un posé sur un sol absent. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { actif, fabrique } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2821); }, 120_000); afterAll(() => b.fermer());
/** Une route loin de tous, dans une zone que le serveur n'a pas bâtie. */
const coin = (a: number, c: number): Vec3 => { const A = actif!, m = A.gen.atlas.centre(A.gen.coordsCanton(A.ox, A.oz)[0] + a, A.gen.coordsCanton(A.ox, A.oz)[1] + c), x = m[0] - A.ox, z = m[1] - A.oz; return [x, A.gen.naturel(m[0], m[1]) + 0.5, z]; };
/** Cantons et tuiles calculés sur le fil de jeu pendant `f`. */
async function surPlace(f: () => Promise<void>) {
  const A = actif!, R = A.gen.R as unknown as { canton(i: number, j: number): unknown; vu(i: number, j: number): unknown }, vrai = R.canton, tuile = A.tuile, faits: string[] = [];
  R.canton = function (i, j) { if (!R.vu(i, j)) faits.push(`canton ${i},${j}`); return vrai.call(R, i, j); }; A.tuile = (i, j, vite) => { const n = faits.length, t = tuile(i, j, false); if (t) return t; if (vite) faits.splice(n, 0, `tuile ${i},${j}`); return vite ? tuile(i, j, true) : null; };
  try { await f(); } finally { R.canton = vrai; A.tuile = tuile; } return faits;
}
const auSol = (id: string) => { const P = b.serveur.partie, s = P.sessions.get(id)!, p = P.posMonde(s); return P.sim.tuilesEnPlace().has(`${Math.floor(p[0] / 256)},${Math.floor(p[2] / 256)}`) && P.debout(p); };
test('entrer dans un coin désert : rien ne se calcule sur le fil de jeu, et le sol est là', async () => {
  const v = await Voyageur.arriver(b.port), e = b.serveur.etat; await v.faire({ k: 'descendre' }); await v.partir(); const f = e.joueurs.get(v.id)!, P = b.serveur.partie; P.congedier(v.id, 'essai'); const p = coin(6, 3); f.position = { monde: p, cap: 0, s: { p, yaw: 0 } } as never;
  let ou: Vec3 | null = null; const faits = await surPlace(async () => { const prets = P.auPret(() => P.entreePrete(f), 30_000); expect(await prets).toBe(true); const s = P.entrer(f, { envoyer: () => {}, fermer: () => {} }); ou = P.posMonde(s); expect(auSol(f.id)).toBe(true); });
  expect(faits).toEqual([]); expect(Math.hypot(ou![0] - p[0], ou![2] - p[2])).toBeLessThan(60); P.congedier(f.id, 'essai');
}, 60_000);
test('revenir de chez un ami : la demande attend le sol, puis pose la personne chez elle', async () => {
  const v = await Voyageur.arriver(b.port), P = b.serveur.partie; await v.faire({ k: 'descendre' }); const p = coin(-5, 4), f = b.serveur.etat.joueurs.get(v.id)!; f.retour = { monde: p, cap: 0, s: { p, yaw: 0 } } as never;
  const faits = await surPlace(async () => { const r = await v.envoyer({ k: 'revenir' }); expect(r.ok, r.why).toBe(true); expect(auSol(v.id)).toBe(true); }); expect(faits).toEqual([]); const w = P.posMonde(P.sessions.get(v.id)!); expect(Math.hypot(w[0] - p[0], w[2] - p[2])).toBeLessThan(60); expect(f.retour).toBeNull(); await v.partir();
}, 60_000);
test('charger le sol pour l’un ne calcule pas sur place celui des autres', async () => {
  const v = await Voyageur.arriver(b.port), P = b.serveur.partie, s = P.sessions.get(v.id)!; await v.faire({ k: 'descendre' }); const ici = [...P.posMonde(s)] as Vec3, loin = coin(5, -5); await jusqua(() => P.pret(ici), 'sol du départ'); await jusqua(() => actif!.apprete(loin[0], loin[2]), 'cantons', 30_000);
  const pas = P.pas; P.pas = () => {}; try { const faits = await surPlace(async () => { s.walk.p = loin; P.chargerSol(ici); s.walk.p = ici; }); expect(faits).toEqual([]); } finally { P.pas = pas; } await v.partir();
}, 60_000);
test('fil à part perdu : on entre quand même, calculé sur place comme avant', async () => {
  const c = fabrique.collisions, a = fabrique.avance; fabrique.collisions = null; fabrique.avance = null; try { const P = b.serveur.partie; expect(P.pret(coin(7, -2))).toBe(true); const v = await Voyageur.arriver(b.port); await pause(300); expect(P.sessions.has(v.id)).toBe(true); await v.partir(); } finally { fabrique.collisions = c; fabrique.avance = a; }
}, 60_000);
