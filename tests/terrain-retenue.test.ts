/** Une route qui longe la limite de détail ne doit pas faire changer le sol dans un sens puis dans l'autre. */
import { expect, test } from 'vitest';
import { Relief } from '../apps/client/src/render/continent/terrain.ts';
type N = { size: number; ix: number; iz: number; kids: N[] | null };
test('le sol fendu à 200 m ne se referme qu’au-delà de 230 m', () => {
  const pret = (size: number, ix: number, iz: number, kids: N[] | null = null) => ({ size, ix, iz, kids, mailles: [], pret: true, lo: 0, hi: 0, seen: 0, y: null, asked: true }), mere = pret(512, 0, 0, [0, 1, 2, 3].map((k) => pret(256, k & 1, k >> 1)));
  const R = Object.assign(Object.create(Relief.prototype), { factor: 1, pool: { allure: 0 }, frame: 0, cam: [0, 0, 0] }) as { cam: number[]; walk(n: unknown, l: unknown[]): boolean }, tuiles = (d: number) => { R.cam = [256, 0, -d]; const l: unknown[] = []; R.walk(mere, l); return l.length; };
  expect([210, 199, 205, 225, 232, 225, 201, 199].map(tuiles)).toEqual([1, 4, 4, 4, 1, 1, 1, 4]);
});
