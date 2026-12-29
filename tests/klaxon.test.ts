/** Avertisseur : seul le conducteur klaxonne, et ceux qui sont autour l'entendent. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2593); }); afterAll(() => b.fermer());
test('le klaxon du conducteur parvient aux voisins, pas celui d’un piéton', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port), u = a.voiture(), recus = () => c.evs.filter((e) => e.k === 'klaxon');
  await a.faire({ k: 'klaxon', on: true }); await a.faire({ k: 'klaxon', on: false }); await jusqua(() => recus().length === 2, 'klaxon entendu'); expect(recus()).toEqual([{ k: 'klaxon', module: u.id, on: true }, { k: 'klaxon', module: u.id, on: false }]);
  await a.faire({ k: 'descendre' }); await a.faire({ k: 'klaxon', on: true }); await pause(400); expect(recus().length).toBe(2);
});
test('le relâché part même après avoir quitté le volant, et la cadence est bornée', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port), u = a.voiture(), recus = () => c.evs.filter((e) => e.k === 'klaxon' && e.module === u.id);
  await a.faire({ k: 'klaxon', on: true }); await a.faire({ k: 'descendre' }); await a.faire({ k: 'klaxon', on: false }); await jusqua(() => recus().length === 2, 'relâché entendu'); expect(recus()[1]).toMatchObject({ on: false });
  const d = await Voyageur.arriver(b.port), v = d.voiture(), coups = () => c.evs.filter((e) => e.k === 'klaxon' && e.module === v.id && e.on).length; for (let i = 0; i < 11; i++) { await d.faire({ k: 'klaxon', on: true }); await d.faire({ k: 'klaxon', on: false }); }
  await pause(400); expect(coups()).toBeGreaterThanOrEqual(5); expect(coups()).toBeLessThanOrEqual(8);
});
