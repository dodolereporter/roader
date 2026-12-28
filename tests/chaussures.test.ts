/** Chaussures : quel que soit le modèle, les deux pieds sont couverts, par la même forme et la même matière. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { humainParDefaut, piecesPour } from '@roader/content';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { creerHumains, type Humains } from '../apps/client/src/render/humains/index.ts';

let H: Humains;
beforeAll(async () => { vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(u))); H = await creerHumains(new Scene(new NullEngine()), { url: fileURLToPath(new URL('../apps/client/public/models/humains', import.meta.url)) }); }, 60_000);
afterAll(() => vi.unstubAllGlobals());
/** Étendue des triangles réellement dessinés, de chaque côté du corps. */
function cotes(m: { getVerticesData(k: string): ArrayLike<number> | null; getIndices(): ArrayLike<number> | null }) {
  const p = m.getVerticesData('position')!, t = m.getIndices()!, r = [1, -1].map(() => ({ n: 0, bas: [9, 9, 9], haut: [-9, -9, -9] }));
  for (let i = 0; i < t.length; i += 3) { const c = r[p[t[i]! * 3]! > 0 ? 0 : 1]!; c.n++; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const v = p[t[i + j]! * 3 + k]! * (k ? 1 : Math.sign(p[t[i]! * 3]!)); c.bas[k] = Math.min(c.bas[k]!, v); c.haut[k] = Math.max(c.haut[k]!, v); } }
  return r;
}
describe('chaussures', () => {
  for (const { id, nom } of piecesPour('chaussureG')) it(`${nom} : deux pieds couverts, même matière`, async () => {
    const d = humainParDefaut(); d.tenue = { haut: { id: 'tshirt' }, bas: { id: 'short_jean' }, chaussureG: { id }, chaussureD: { id } }; const h = await H.creer(d), l = h.maillages.filter((m) => m.name === 'h_' + id);
    expect(l).toHaveLength(1); const [a, b] = cotes(l[0]!) as [ReturnType<typeof cotes>[0], ReturnType<typeof cotes>[0]];
    expect(a.n).toBeGreaterThan(80); expect(Math.min(a.n, b.n) / Math.max(a.n, b.n)).toBeGreaterThan(0.8);
    for (let k = 0; k < 3; k++) { expect(Math.abs(a.bas[k]! - b.bas[k]!)).toBeLessThan(0.025); expect(Math.abs(a.haut[k]! - b.haut[k]!)).toBeLessThan(0.025); }
    expect(a.haut[2]! - a.bas[2]!).toBeGreaterThan(0.2); h.dispose();
    // dépareillées par choix : chaque pied garde la sienne
    const o = id === 'derbies' ? 'tennis' : 'derbies'; d.tenue.chaussureD = { id: o }; const q = await H.creer(d), g = q.maillages.find((m) => m.name === 'h_' + id)!, r = q.maillages.find((m) => m.name === 'h_' + o)!; const cg = cotes(g).map((x) => x.n > 0), cr = cotes(r).map((x) => x.n > 0); expect(cg).not.toEqual(cr); expect(cg.filter(Boolean)).toHaveLength(1); expect(cr.filter(Boolean)).toHaveLength(1); q.dispose();
  }, 30_000);
});
