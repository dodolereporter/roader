/** Soute du fourgon : deux batteries ou deux colis, chargés par l'arrière, qui comptent dans la masse et suivent la forme. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { defaultSpec, itemDef, layoutOf, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { checkPlace, yawQuat } from '@roader/physics';
import { aLaSoute, placeInSoute } from '../apps/client/src/game/placement.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

const spec = defaultSpec('utilitaire'), pose = { p: [10, 0, 20] as Vec3, q: yawQuat(0.7) }, e = { id: 'u', spec } as Parameters<typeof placeInSoute>[0];
const objet = (def: ItemKey, id: string): ItemEnt => ({ id, type: 'item', rev: 1, def, owner: 'j', loc: { at: 'main', player: 'j' }, state: { on: false, open: false, feet: true }, color: '#fff', tag: { origin: '', km: 0, restored: 0, signed: [] } });
const remplir = (def: ItemKey) => { const l: ItemEnt[] = []; for (let n = 0; n < 9; n++) { const i = objet(def, def + n), s = placeInSoute(e, pose, l, i, pose.p); if (s.why) return { l, why: s.why }; expect(checkPlace(spec, l, i, s.p, s.yaw, null)).toBeNull(); l.push({ ...i, loc: { at: 'module', module: 'u', p: s.p, yaw: s.yaw, on: null } }); } return { l, why: '' }; };

test('deux batteries ou deux colis au moins, puis elle est pleine ; un meuble n’y entre pas', () => {
  for (const d of ['demibatterie', 'colis'] as const) { const r = remplir(d); expect(r.l.length, d).toBeGreaterThanOrEqual(2); expect(r.l.length, d).toBeLessThanOrEqual(4); expect(r.why).toMatch(/pleine/); }
  expect(placeInSoute(e, pose, [], objet('lit', 't'), pose.p).why).toMatch(/Trop/); expect(itemDef('demibatterie').mass).toBe(34);
});
test('on la charge debout derrière, pas depuis le côté ni l’avant ; un fourgon court n’en a pas', () => {
  const en = (x: number, z: number): Vec3 => { const c = Math.cos(0.7), s = Math.sin(0.7); return [10 + x * c + z * s, 1.6, 20 - x * s + z * c]; };
  expect(aLaSoute(e, pose, en(0, -2.9))).toBe(true); expect(aLaSoute(e, pose, en(1.6, -1.5))).toBe(false); expect(aLaSoute(e, pose, en(0, 3))).toBe(false); expect(aLaSoute(e, pose, en(0, -6))).toBe(false);
  expect(layoutOf({ ...spec, len: 3.7 }).soute).toBeUndefined(); expect(layoutOf(spec).inside).toBeNull();
});
let b: Banc; beforeAll(async () => { b = await banc(2584); }); afterAll(() => b.fermer());
test('au serveur : deux batteries posées, roulées, reprises ; la soute ne disparaît pas avec sa charge', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie, u = a.voiture(), c = a.caravane(); await pause(800); await a.faire({ k: 'descendre' }); b.pres(a, u.id, [1.6, 0, -2.3]); await a.faire({ k: 'deteler', rear: c.id }); const masse = P.corps(u.id)!.load, ids: string[] = [];
  for (let n = 0; n < 2; n++) { const i = P.etat.creerObjet('demibatterie', a.id, { at: 'main', player: a.id }, '#d2b62c', 'Essai'), q = P.sim.pose(P.corps(u.id)!); b.pres(a, u.id, [1.3, 0, -2.4]); const s = placeInSoute(u, q, P.etat.objetsDe(u.id), i, q.p); expect(s.why).toBeNull(); await a.faire({ k: 'poser', item: i.id, module: u.id, p: s.p, yaw: s.yaw, on: null }); ids.push(i.id); }
  expect(P.corps(u.id)!.load - masse).toBeCloseTo(68, 0); expect(P.etat.objetsDe(u.id).filter((i) => ids.includes(i.id)).length).toBe(2); b.surPont(u.id); await pause(900); b.pres(a, u.id, [1.6, 0, 0]);
  expect((await a.envoyer({ k: 'plan', module: u.id, rev: 1e6, spec: { ...u.spec, len: 3.7 } })).why).toMatch(/soute/); await a.faire({ k: 'plan', module: u.id, rev: 1e6, spec: { ...u.spec, len: 4.6 } });
  for (const id of ids) { const i = P.etat.objets.get(id)!; expect(checkPlace(P.etat.modules.get(u.id)!.e.spec, P.etat.objetsDe(u.id), i, i.loc.at === 'module' ? i.loc.p : [0, 0, 0], i.loc.at === 'module' ? i.loc.yaw : 0, null)).toBeNull(); }
  b.pres(a, u.id, [1.3, 0, -2.4]); await a.faire({ k: 'prendre', item: ids[0]! }); expect(P.etat.objets.get(ids[0]!)!.loc.at).toBe('main'); await a.partir();
}, 40_000);
