/** Les cinq véhicules du garage ont trois vraies pédales, détachées de l'habitacle et articulées. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { patin, PEDALES, type CleModele } from '@roader/content';
import { Glb } from '../apps/client/src/render/entities/models';
import { pedales, pieces } from '../apps/client/src/render/entities/garage';

for (const [k, P] of Object.entries(PEDALES) as [CleModele, NonNullable<(typeof PEDALES)[CleModele]>][]) test(k, () => {
  const b = readFileSync(new URL(`../apps/client/public/models/garage/${k}.glb`, import.meta.url)), it = pieces(Glb.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), (n) => n === 'commandes'); let r = it.next(); while (!r.done) r = it.next();
  const l = r.value.get('commandes')!.groups, d = pedales(l, P), tri = (g: typeof l) => g.reduce((s, q) => s + q.idx.length / 3, 0); expect(tri(d.reste) + d.p.reduce((s, g) => s + tri(g), 0)).toBe(tri(l));
  const n = d.p.map(tri); expect(n[0]).toBeGreaterThan(80); expect(n[1]).toBe(n[0]); expect(n[2]).toBe(n[0]);
  // patins de caoutchouc centrés là où les pieds se poseront ; enfoncés, ils avancent de 4 à 6 cm sans toucher le plancher
  d.p.forEach((g, i) => { const c = g.find((q) => q.mat === 'caoutchouc')!; let a = [9, 9, 9], z = [-9, -9, -9]; for (let j = 0; j < c.pos.length; j++) { a[j % 3] = Math.min(a[j % 3]!, c.pos[j]!); z[j % 3] = Math.max(z[j % 3]!, c.pos[j]!); } [P.x[i]!, P.y, P.z].forEach((v, j) => expect(Math.abs((a[j]! + z[j]!) / 2 - v)).toBeLessThan(0.012)); });
  const h = patin(P, 1, 0), e = patin(P, 1, 1); expect(h[2]).toBeCloseTo(P.z); expect(e[2] - h[2]).toBeGreaterThan(0.04); expect(e[2] - h[2]).toBeLessThan(0.06); expect(Math.abs(e[1] - h[1])).toBeLessThan(0.03);
});
