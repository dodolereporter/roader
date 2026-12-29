/** « Tout ranger » : poches et sac se vident dans ses propres rangements à portée ; rien ne se perd, rien ne part chez les autres. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { dedans, itemDef, POCHES, RANGEMENTS, specModele, type ItemEnt, type ItemKey, type ItemLoc } from '@roader/content';
import { banc, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2637); }, 60_000); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, S = (v: Voyageur) => P().sessions.get(v.id)!, tete = (v: Voyageur) => [...E().modules.values()].find((m) => m.e.owner === v.id && !m.e.tow)!;
const donner = (v: Voyageur, def: ItemKey, loc: ItemLoc) => { const i = E().creerObjet(def, v.id, loc, itemDef(def).color, 'Essai'); P().majObjet(i); return i; };
const pied = async () => { const v = await Voyageur.arriver(b.port), s = S(v); if (s.siege) await v.faire({ k: 'descendre' }); return v; };
const pose = (v: Voyageur, def: ItemKey, dx: number) => { const p = P().posMonde(S(v)); return donner(v, def, { at: 'monde', p: [p[0] + dx, p[1], p[2]], yaw: 0 }); };
const dans = (m: ItemEnt) => dedans(E().objets.values(), m.id), poche = (v: Voyageur, n: number, def: ItemKey = 'tasse') => [...Array(n).keys()].map((rang) => donner(v, def, { at: 'poche', player: v.id, rang }));
const MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).filter((k) => !['sac_dos', 'cache'].includes(k) && RANGEMENTS[k]!.places.length >= 4 && RANGEMENTS[k]!.dim.every((d) => d > 0.12))[0]!;
const loin = async (v: Voyageur) => { const m = tete(v); b.pres(v, m.e.id, [9, 0, 0]); };

test('va d’abord là où se trouve déjà le même objet, sinon au plus près', async () => {
  const v = await pied(); await loin(v); const pres = pose(v, MEUBLE, 1), autre = pose(v, MEUBLE, 1.8); donner(v, 'gourde', { at: 'meuble', meuble: autre.id, rang: 0 }); const [t] = poche(v, 1), g = donner(v, 'gourde', { at: 'poche', player: v.id, rang: 1 }), n = E().objets.size;
  expect((await v.faire({ k: 'toutranger' })).why).toBe(`1 objet dans ${itemDef(MEUBLE).label}, 1 dans ${itemDef(MEUBLE).label}`); expect(t!.loc).toMatchObject({ at: 'meuble', meuble: pres.id }); expect(g.loc).toMatchObject({ at: 'meuble', meuble: autre.id }); expect(E().objets.size).toBe(n); expect((await v.envoyer({ k: 'toutranger' })).why).toMatch(/rien à ranger/); await v.partir();
});
test('meuble plein : le reste ne bouge pas, le compte est dit', async () => {
  const v = await pied(); await loin(v); const m = pose(v, MEUBLE, 1), N = RANGEMENTS[MEUBLE]!.places.length; for (let rang = 0; rang < N - 1; rang++) donner(v, 'tasse', { at: 'meuble', meuble: m.id, rang }); const l = poche(v, POCHES), n = E().objets.size;
  expect((await v.faire({ k: 'toutranger' })).why).toBe(`1 objet dans ${itemDef(MEUBLE).label}, ${POCHES - 1} restent sur vous`); expect(dans(m)).toHaveLength(N); expect(new Set(dans(m).map((q) => (q.loc as { rang: number }).rang)).size).toBe(N); expect(l.filter((q) => q.loc.at === 'poche')).toHaveLength(POCHES - 1); expect(E().objets.size).toBe(n); await v.partir();
});
test('jamais dans le meuble d’un autre, ni dans le sac qu’on porte ; le coffre sert, à pied derrière', async () => {
  const v = await pied(), w = await pied(); await loin(v); const p = P().posMonde(S(v)), sien = E().creerObjet(MEUBLE, w.id, { at: 'monde', p: [p[0] + 1, p[1], p[2]], yaw: 0 }, '#fff', 'Essai'); P().majObjet(sien); const sac = donner(v, 'sac_dos', { at: 'dos', player: v.id }), t = donner(v, 'tasse', { at: 'meuble', meuble: sac.id, rang: 0 });
  expect((await v.envoyer({ k: 'toutranger' })).why).toMatch(/Aucun de vos rangements/); expect(t.loc).toMatchObject({ meuble: sac.id }); const m = tete(v); m.e.spec = specModele('mini'); P().reconstruire(m); P().majModule(m, true); b.pres(v, m.e.id, [0, 0, -m.e.spec.len / 2 - 1]);
  await v.faire({ k: 'toutranger' }); expect(t.loc).toMatchObject({ at: 'casier', casier: 'coffre' }); expect(sac.loc.at).toBe('dos'); await w.partir(); await v.partir();
});
test('deux demandes d’un coup : rien en double', async () => {
  const v = await pied(); await loin(v); const m = pose(v, MEUBLE, 1), l = poche(v, POCHES), n = E().objets.size; await Promise.all([v.envoyer({ k: 'toutranger' }), v.envoyer({ k: 'toutranger' })]); expect(dans(m)).toHaveLength(l.length); expect(E().objets.size).toBe(n); await v.partir();
});
