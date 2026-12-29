/** Les objets identiques tiennent dans une case à l'écran, sans jamais se confondre. */
import { expect, test } from 'vitest';
import type { ItemEnt } from '@roader/content';
import { piles } from '../apps/client/src/ui/piles.ts';

const o = (id: string, plus: Partial<ItemEnt> = {}) => ({ type: 'item', id, rev: 1, def: 'gourde', color: '#fff', owner: 'moi', loc: { at: 'main', player: 'moi' }, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] }, ...plus }) as ItemEnt;
test('trois pareils font une case, chacun reste compté ; celui qu’on a choisi la représente', () => {
  const l = [o('a'), o('b'), o('c')]; expect(piles(l)).toEqual([{ i: l[0], n: 3 }]); expect(piles(l, 'b')[0]!.i.id).toBe('b'); expect(piles([]).length).toBe(0);
});
test('ce qui diffère reste à part', () => {
  const l = [o('a'), o('b', { color: '#000' }), o('c', { owner: 'ami' }), o('d', { nom: 'Lou' }), o('e', { tag: { origin: '', km: 0, restored: 0, signed: ['x'] } }), o('f', { acquis: 'habit:pull' }), o('g', { meca: {} as never }), o('h', { def: 'sac_dos' }), o('i', { def: 'sac_dos' })];
  expect(piles(l).map((p) => p.n)).toEqual(l.map(() => 1)); expect(piles([o('a', { acquis: 'habit:pull' }), o('b', { acquis: 'habit:pull' })])[0]!.n).toBe(2);
});
