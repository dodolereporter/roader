/** Avertisseur : seul le conducteur klaxonne, et ceux qui sont autour l'entendent. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2593); }); afterAll(() => b.fermer());
test('le klaxon du conducteur parvient aux voisins, pas celui d’un piéton', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port), u = a.voiture(), recus = () => c.evs.filter((e) => e.k === 'klaxon');
  await a.faire({ k: 'klaxon', on: true }); await a.faire({ k: 'klaxon', on: false }); await jusqua(() => recus().length === 2, 'klaxon entendu'); expect(recus()).toEqual([{ k: 'klaxon', module: u.id, on: true }, { k: 'klaxon', module: u.id, on: false }]);
  await a.faire({ k: 'descendre' }); await a.faire({ k: 'klaxon', on: true }); await pause(400); expect(recus().length).toBe(2);
});
