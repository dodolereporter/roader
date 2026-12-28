/** Un ancien client face à un nouveau serveur est refusé avec un message que même son interface d'origine sait montrer. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Client } from '@colyseus/sdk';
import { PROTOCOL, ROOM } from '@roader/protocol';
import { banc, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2601); }, 60_000); afterAll(() => b.fermer());
test('version ancienne : refus propre, profil intact, le bon client entre ensuite', async () => {
  const s = await Voyageur.profil(b.port), dire = await new Client(`ws://localhost:${b.port}/salle`).joinOrCreate(ROOM, { protocol: PROTOCOL - 1, token: s.token }).then(() => '', (e: Error) => e.message);
  expect(dire).toMatch(/^Une nouvelle version est arrivée, relance le jeu$/); expect(dire, 'filtre de l’interface d’avant').toMatch(/[éàê]|liaison/);
  const v = await Voyageur.arriver(b.port, undefined, s); expect(v.id).toBe(s.player); await v.partir();
});
