/** Un meuble pris dans le décor et rempli n'est plus du décor : reposé à sa place, il reste un meuble, avec les affaires de chacun. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import { itemDef, lieuDecor, placeLibre, prenable, RANGEMENTS, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, A: Voyageur, B: Voyageur; beforeAll(async () => { b = await banc(2688); A = await Voyageur.arriver(b.port); B = await Voyageur.arriver(b.port, A.hello.invite); }, 120_000); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).find((k) => prenable(k) && !itemDef(k).wall && itemDef(k).mass < 20 && itemDef(k).size[0] < 1.2 && RANGEMENTS[k]!.places.length >= 2)!;
/** Un meuble pris là, encore dans les mains de A, et le geste qui le remet à sa place. */
function pris() {
  const s = P().sessions.get(A.id)!, id = [...E().modules.values()].find((m) => m.e.owner === A.id && !m.e.tow)!.e.id; for (const q of [A, B]) { P().sessions.get(q.id)!.siege = null; b.pres(q, id, [q === A ? 9 : 10, 0, 0]); }
  const w = P().posMonde(s), k = `${MEUBLE}@${Math.round((w[0] + 1.2) * 100)},${Math.round(w[1] * 100)},${Math.round(w[2] * 100)}`, [x, , z] = lieuDecor(k), y = P().sol([x, w[1] + 0.5, z], 1, 2) ?? w[1]; E().decor[k] = { t: 0, r: 0, y, j: A.id, s: 'essai', n: 1 };
  const m = E().creerObjet(MEUBLE, A.id, { at: 'main', player: A.id }, '#888888', 'Essai', { ramasse: k }); P().majObjet(m); return { m, k, reposer: () => A.envoyer({ k: 'poser', item: m.id, module: null, p: [x, y, z] as Vec3, yaw: 0, on: null }) };
}
const ranger = (m: ItemEnt, v: Voyageur) => { const i = E().creerObjet('tasse', v.id, { at: 'consigne', player: v.id }, '#ffffff', 'Essai'); P().deplacer(i, { at: 'meuble', meuble: m.id, rang: (placeLibre(m, i, E().objetsDe(m.id)) as { rang: number }).rang }); return i; };

it('plein des affaires de deux joueurs, il reste là avec elles ; vidé, il redevient du décor', async () => {
  const { m, k, reposer } = pris(), a = ranger(m, A), c = ranger(m, B); expect((await reposer()).ok).toBe(true); expect(E().objets.get(m.id), 'jamais supprimé plein').toBe(m); expect(m.loc.at).toBe('monde'); expect(E().decor[k], 'sa place reste prise').toBeTruthy();
  for (const i of [a, c]) expect(i.loc).toMatchObject({ at: 'meuble', meuble: m.id }); await pause(1200); expect((await A.envoyer({ k: 'prendre', item: a.id })).ok, 'on peut encore s’y servir').toBe(true); await A.faire({ k: 'consigne', item: a.id }); P().deplacer(c, { at: 'consigne', player: B.id });
  await pause(1200); await A.faire({ k: 'prendre', item: m.id }); expect((await reposer()).why).toMatch(/Remis/); expect(E().objets.has(m.id)).toBe(false); expect(E().decor[k]).toBeUndefined();
}, 60_000);
it('une sauvegarde où le meuble a déjà disparu : chacun retrouve ses affaires au dépôt', async () => {
  const { m } = pris(), a = ranger(m, A), c = ranger(m, B); E().oublier('objets', m.id); expect([a, c].every((i) => i.loc.at === 'meuble')).toBe(true); for (const v of [A, B]) await v.partir(); await b.redemarrer();
  for (const [i, v] of [[a, A], [c, B]] as const) { const n = E().objets.get(i.id)!; expect(n.owner).toBe(v.id); expect(n.loc).toEqual({ at: 'consigne', player: v.id }); }
}, 60_000);
