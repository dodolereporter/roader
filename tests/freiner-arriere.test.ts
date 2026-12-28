/** « Arrière » en roulant freine : feux stop vus par tous, ni chauffe ni usure, puis vrai recul une fois arrêté. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { driveOf, engage } from '@roader/physics';
import type { Cmd } from '@roader/protocol';
import { vivre } from '../apps/server/src/meca.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2634); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, C = (gaz: number, frein = 0): Cmd => [0, gaz, 0, frein, 0, 0];
async function volant() { const v = await Voyageur.arriver(b.port), u = v.voiture(); await pause(500); if (!P().sessions.get(v.id)!.siege) { b.pres(v, u.id, [-1.7, 0, 0]); await v.faire({ k: 'assoir', module: u.id, seat: 0 }); } return { v, u }; }

test('la même règle pour tous : frein en roulant, gaz arrière une fois arrêté', () => {
  expect(driveOf(C(-1), 12)).toMatchObject({ throttle: 0, brake: 1 }); expect(driveOf(C(-1), 0.3)).toMatchObject({ throttle: -1, brake: 0 }); expect(driveOf(C(1), -4)).toMatchObject({ throttle: 0, brake: 1 });
  expect(engage(C(-1), 12), 'on freine encore').toBe(false); expect(engage(C(-1), 0)).toBe(true); expect(engage(C(-1), -4)).toBe(true); expect(engage(C(0), -4), 'une pente n’allume rien').toBe(false);
});
test('freiner avec « arrière » ne chauffe ni n’use comme des gaz', async () => {
  const { v, u } = await volant(), p = P(), s = p.sessions.get(v.id)!, corps = p.corps(u.id)!, m = b.serveur.etat.modules.get(u.id)!; expect(s.siege?.seat).toBe(0); const vitesse = vi.spyOn(p.sim, 'speed').mockReturnValue(12);
  const apres = (c: Cmd) => { s.cmd = c; s.jeune = 0; p.chaleur.set(corps.id, 70); m.e.meca!.t = 70; const e0 = m.e.meca!.echappement!.cond = 0.9; vivre(p, 20); return { t: p.chaleur.get(corps.id)!, use: e0 - m.e.meca!.echappement!.cond }; };
  s.cmd = C(1); vivre(p, 1); const libre = apres(C(0)), arriere = apres(C(-1)), gaz = apres(C(1)); vitesse.mockRestore(); await v.partir();
  console.log('libre', libre, 'arrière', arriere, 'gaz', gaz); expect(gaz.t).toBeGreaterThan(libre.t + 0.5); expect(gaz.use).toBeGreaterThan(libre.use * 1.5); expect(arriere.t).toBeCloseTo(libre.t, 5); expect(arriere.use).toBeCloseTo(libre.use, 8);
});
test('les autres voient les feux stop, puis les feux de recul dès qu’on recule vraiment', async () => {
  const { v, u } = await volant(), w = await Voyageur.arriver(b.port), p = P(), corps = p.corps(u.id)!; b.pres(w, u.id, [-4, 0, 0]); const c = b.serveur.etat.convoi(u.id), pas = async (q: Cmd, ms: number) => { const vus: { v: number; f: number }[] = []; for (let t = 0; t < ms; t += 50) { v.commandes([q, q, q]); await pause(50); const s = w.snap?.mods.find((k) => k[0] === u.id); if (s) vus.push({ v: p.sim.speed(corps), f: s[15] }); } return vus; };
  await pas(C(1), 1500); const lance = p.sim.speed(corps); expect(lance, 'lancé').toBeGreaterThan(2); expect((await pas(C(1), 200)).at(-1)!.f, 'gaz : éteints').toBe(0); const r = await pas(C(-1), 6000), freine = r.filter((q) => q.v > 1.2).slice(3), recule = r.filter((q) => q.v < -0.6).slice(3);
  console.log(`lancé à ${(lance * 3.6).toFixed(0)} km/h, ${freine.length} vues en freinant, ${recule.length} en reculant, convoi de ${c.length}`); expect(freine.length).toBeGreaterThan(1); expect(recule.length).toBeGreaterThan(1); expect(freine.every((q) => q.f === 1)).toBe(true); expect(recule.every((q) => q.f === 2), 'feux de recul').toBe(true); expect((await pas(C(1), 500)).at(-1)!.f, 'éteints en repartant').not.toBe(2); await v.partir(); await w.partir();
}, 60_000);
