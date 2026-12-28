/** Sol allégé du continent : même emprise que la trame entière, aucune fente, au plus près de la physique là où l'on roule. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import * as G from '../packages/world/src/gen/index.ts';
const m = new G.MondeGen({ atlas: G.decoderAtlas(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))) });
test.each([[256, 4], [512, 3], [1024, 2], [4096, 1]])('tuiles de %i m : sans fente, dans les écarts, bien plus légères', (size, n) => {
  let tri = 0, plein = 0; for (const [i, j] of [[103, -56], [138, 16], [74, 145]] as const) { const [cx, cz] = m.atlas.centre(i, j); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const ix = Math.floor(cx / size) + a, iz = Math.floor(cz / size) + b, g = G.grilleSol(m, size, ix, iz), t = G.tuile(m, size, ix, iz, 0, 0, g), l = G.alleger(t, g, ...G.ecarts(g.st)); tri += l.idx.length; plein += t.idx.length;
    const aire = (T: G.TuileSol) => { let s = 0; for (let k = 0; k < T.surface; k += 3) { const p = T.idx[k]! * 3, q = T.idx[k + 1]! * 3, r = T.idx[k + 2]! * 3, P = T.pos, v = (P[q + 2]! - P[p + 2]!) * (P[r]! - P[p]!) - (P[q]! - P[p]!) * (P[r + 2]! - P[p + 2]!); expect(v).toBeGreaterThan(0); s += v / 2; } return s; }; const A = aire(t); expect(Math.abs(aire(l) - A)).toBeLessThan(A * 1e-3);
    // une arête intérieure appartient à deux triangles ; sinon elle est au bord de la tuile ou d'une découpe de tunnel
    const E = new Map<string, number>(), P = l.pos; for (let k = 0; k < l.surface; k += 3) for (let e = 0; e < 3; e++) { const u = l.idx[k + e]!, v = l.idx[k + ((e + 1) % 3)]!, c = u < v ? u + ',' + v : v + ',' + u; E.set(c, (E.get(c) ?? 0) + 1); }
    const troue = g.zone.includes(2) && size === 256; if (!troue) for (const [c, k] of E) if (k !== 2) { const [u, v] = c.split(',').map(Number) as [number, number], x0 = ix * size, z0 = iz * size, sur = (o: number, z: number) => [z, z + size].some((b) => Math.abs(P[u * 3 + o]! - b) < 0.01 && Math.abs(P[v * 3 + o]! - b) < 0.01); expect(sur(0, x0) || sur(2, z0)).toBe(true); }
    if (size === 256) for (let k = 0; k < l.surface; k += 3) { const v = [0, 1, 2].map((e) => l.idx[k + e]! * 3), M = (o: number) => v.reduce((s, q) => s + P[q + o]!, 0) / 3; expect(Math.abs(M(1) - G.hauteurGrille(g, M(0), M(2)))).toBeLessThan(0.12); } } }
  console.log(`${size} m : ${Math.round((100 * tri) / plein)} % des triangles`); expect(tri).toBeLessThan(plein * 0.85);
});
