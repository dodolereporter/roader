/** Volume d'ombre des véhicules en « bas » : léger, fidèle en encombrement, normales vers l'extérieur. */
import { expect, test } from 'vitest';
import { box, dUnTrait } from '../apps/client/src/render/entities/geo.ts';
import { CASE, fondre } from '../apps/client/src/render/entities/volume.ts';

const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], en = (g: ReturnType<typeof box>, M = ID) => ({ P: g.pos, N: g.nor, I: g.idx, M });
test('une caisse garde son encombrement et perd ses petits détails', () => {
  const caisse = box('peinture', [1.8, 1.4, 4], [0, 1, 0], 0.01), vis = Array.from({ length: 40 }, (_, i) => box('acier', [0.01, 0.01, 0.01], [0.9, 1, -1.9 + i * 0.09], 0.002)), v = dUnTrait(fondre([caisse, ...vis].map((g) => en(g))));
  expect(v.idx.length).toBeLessThan(caisse.idx.length); for (const [k, h] of [[0, 0.9], [2, 2]] as const) { const l = v.pos.filter((_, i) => i % 3 === k); expect(Math.max(...l)).toBeGreaterThan(h - CASE / 2); expect(Math.max(...l)).toBeLessThanOrEqual(h + CASE / 2); }
  for (let i = 0; i < v.pos.length; i += 3) expect(v.nor[i]! * v.pos[i]! + v.nor[i + 1]! * (v.pos[i + 1]! - 1) + v.nor[i + 2]! * v.pos[i + 2]!).toBeGreaterThan(0);
});
test('les deux faces d’une tôle mince ne font qu’une surface, et la pièce suit sa matrice', () => {
  const p = box('peinture', [0.004, 1, 1], [0, 0, 0], 0), v = dUnTrait(fondre([en(p, [...ID.slice(0, 12), 5, 0, 0, 1])])); expect(v.idx.length / 3).toBeLessThanOrEqual(4); expect(v.pos[0]).toBeCloseTo(5, 2);
});
