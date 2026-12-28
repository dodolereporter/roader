import { expect, it } from 'vitest';
import { boite, deuxMains, flancs } from '../apps/client/src/render/entities/prises.ts';
/** Pavé fermé, en triangles. */
const pave = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { const pos: number[] = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pos.push(x, y, z); return { pos, idx: [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3] }; };
it('les paumes se posent sur les flancs réels, pas sur ceux de la boîte', () => {
  const p = flancs([pave(-0.1, 0.2, 0, 0.5, -0.2, 0.2)], [0.52, 0.5, 0.4]); expect(p.g[0]).toBeCloseTo(0.2); expect(p.d[0]).toBeCloseTo(-0.1); expect(p.g[1]).toBeCloseTo(0.21);
  // vide à mi-hauteur : la main descend là où il y a de la matière
  const q = flancs([pave(-0.25, 0.25, 0, 0.13, -0.2, 0.2)], [0.5, 0.5, 0.4]); expect(q.g[1]).toBeLessThan(0.13); expect(q.g[0]).toBeCloseTo(0.25);
  expect(flancs([], [0.4, 0.4, 0.4])).toEqual(boite([0.4, 0.4, 0.4]));
});
it('une main ou deux', () => { expect(deuxMains('tasse')).toBe(false); expect(deuxMains('gourde')).toBe(false); expect(deuxMains('lampe_torche')).toBe(false); expect(deuxMains('colis')).toBe(true); expect(deuxMains('chaise')).toBe(true); });
