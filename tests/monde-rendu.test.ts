import { describe, expect, it } from 'vitest';
import { tileMesh } from '@roader/physics';
import { grid, LEAF, SEG } from '../apps/client/src/render/world/sol.ts';

describe('relief affiché', () => {
  // plaine, corniche, quai, et les deux têtes du tunnel, où des triangles sont retirés
  for (const [ix, iz] of [[0, 0], [-3, -3], [-2, -1], [-3, 2], [-3, 3], [-3, 4], [3, 6]] as const)
    it(`tuile ${ix},${iz} : mêmes points et mêmes triangles que la collision`, () => {
      const c = tileMesh(ix, iz, LEAF, SEG), r = grid(LEAF, ix, iz);
      expect(Array.from(r.pos.subarray(0, c.pos.length))).toEqual(Array.from(c.pos));
      expect(Array.from(r.idx.subarray(0, r.surface))).toEqual(Array.from(c.idx));
    });
});
