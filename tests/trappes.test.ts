/** Chaque planche de bord a une trappe de boîte à gants qui se détache entière, côté passager, sans rien arracher d'autre. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { dispoCoffre, type CleModele, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { bounds, type Grp } from '../apps/client/src/render/entities/geo';
import { Glb } from '../apps/client/src/render/entities/models';
import { niche, percer, pieces, trappe, TRAPPES } from '../apps/client/src/render/entities/garage';

const lire = (f: string, nom: string) => { const b = readFileSync(new URL(`../apps/client/public/models/${f}`, import.meta.url)), it = pieces(Glb.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), (n) => n === nom); let r = it.next(); while (!r.done) r = it.next(); return r.value; };
for (const k of ['mini', 'sport', 'bus', 'pickup', 'camion'] as CleModele[]) test(k, () => {
  const l = lire(`garage/${k}.glb`, 'tableau_de_bord').get('tableau_de_bord')!.groups, T = TRAPPES[k]!, [x0, x1, y0, y1, z0, z1] = T.r, d = trappe(l, [x0, y0, z0], [x1, y1, z1]), tri = (g: typeof l) => g.reduce((s, q) => s + q.idx.length / 3, 0);
  expect(tri(d.reste) + tri(d.porte), 'rien de perdu').toBe(tri(l)); expect(tri(d.reste)).toBeGreaterThan(tri(l) * 0.6);
  const a: Vec3 = [9, 9, 9], b: Vec3 = [-9, -9, -9]; for (const g of d.porte) g.pos.forEach((v, i) => { a[i % 3] = Math.min(a[i % 3]!, v); b[i % 3] = Math.max(b[i % 3]!, v); });
  if (T.plus) expect(tri(d.porte), 'serrure et lettres suivent').toBeGreaterThan(50); else { expect(b[0] - a[0], 'le panneau entier').toBeGreaterThan((x1 - x0) * 0.9); expect(b[1] - a[1]).toBeGreaterThan((y1 - y0) * 0.9); }
});
test('les voitures à coffre ont un hayon à part', () => { for (const k of ['mini', 'sport', 'bus']) expect(lire(`garage/${k}.glb`, 'hayon').get('hayon')?.groups.length, k).toBeGreaterThan(0); });
/** Profondeurs où une ligne de vue, droit devant, rencontre la tôle. */
const touches = (l: Grp[], x: number, y: number, a: number, b: number) => l.flatMap((g) => { const h: number[] = []; for (let t = 0; t < g.idx.length; t += 3) { const [A, B, C] = [0, 1, 2].map((k) => g.pos.slice(g.idx[t + k]! * 3, g.idx[t + k]! * 3 + 3)) as [number[], number[], number[]], D = (B[0]! - A[0]!) * (C[1]! - A[1]!) - (C[0]! - A[0]!) * (B[1]! - A[1]!); if (Math.abs(D) < 1e-12) continue; const u = ((x - A[0]!) * (C[1]! - A[1]!) - (C[0]! - A[0]!) * (y - A[1]!)) / D, v = ((B[0]! - A[0]!) * (y - A[1]!) - (x - A[0]!) * (B[1]! - A[1]!)) / D, z = A[2]! + u * (B[2]! - A[2]!) + v * (C[2]! - A[2]!); if (u >= 0 && v >= 0 && u + v <= 1 && z > a && z < b) h.push(z); } return h; });
for (const k of ['mini', 'sport', 'bus', 'pickup', 'camion', 'origine'] as const) test(`${k} : derrière la trappe, une boîte creuse qu'on voit jusqu'au fond`, () => {
  const l = lire(k === 'origine' ? 'vehicules.glb' : `garage/${k}.glb`, 'tableau_de_bord').get('tableau_de_bord')!.groups, T = TRAPPES[k]!, [x0, x1, y0, y1, z0, z1] = T.r, d = trappe(l, [x0, y0, z0], [x1, y1, z1]), zf = bounds(d.porte), a: Vec3 = [x0 + 0.007, y0 + 0.007, zf.min[2] - 0.004], b: Vec3 = [x1 - 0.007, y1 - 0.007, zf.max[2] + 0.03], fond = zf.max[2] + T.fond, p = percer(d.reste, a, b);
  let avant = 0; for (const u of [0.02, 0.3, 0.5, 0.7, 0.98]) for (const v of [0.02, 0.35, 0.65, 0.98]) { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * v; avant += touches(d.reste, x, y, a[2], fond).length; expect(touches(p, x, y, a[2], fond), `planche à ${u}, ${v}`).toEqual([]); expect(touches([niche('noir', a, [b[0], b[1], fond])], x, y, a[2], fond + 0.01).length, 'le fond').toBe(1); }
  expect(avant, 'la façade était pleine').toBeGreaterThan(0);
  for (const [x, y] of [[x0 - 0.01, y0 - 0.01], [x1 + 0.01, y1 + 0.01], [(x0 + x1) / 2, y1 + 0.006]] as const) expect(touches(p, x, y, a[2], fond).length, 'autour, rien ne change').toBe(touches(d.reste, x, y, a[2], fond).length);
  // une gourde ou une tasse y tient et se voit
  const o = (def: ItemKey) => ({ type: 'item', id: def, rev: 1, def, color: '#fff', owner: 'moi', loc: { at: 'casier', module: 'v', casier: 'gants', rang: 0 }, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] } }) as ItemEnt, vu = dispoCoffre([o('tasse'), o('gourde')], { cx: (x0 + x1) / 2, x: (b[0] - a[0]) / 2, y: a[1], h: b[1] - a[1], z0: zf.max[2] + 0.002, z1: fond - 0.002 }).vues;
  expect(vu.filter(Boolean).length, 'des objets se voient').toBeGreaterThan(0); for (const q of vu) if (q) { expect(q.p[0]).toBeGreaterThan(a[0]); expect(q.p[0]).toBeLessThan(b[0]); }
  for (const g of p) { const n = g.pos.length / 3; expect(g.nor.length / 3).toBe(n); if (g.uv.length) expect(g.uv.length / 2).toBe(n); expect(Math.max(...g.idx)).toBeLessThan(n); }
});
