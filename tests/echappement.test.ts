/** La ligne d'échappement se détache du châssis sans rien emporter d'autre, à toutes les finesses. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LIGNES, modeleDe, sortieEchappement } from '@roader/content';
import { detacher, pieces } from '../apps/client/src/render/entities/garage.ts';
import { Glb, piecesOf } from '../apps/client/src/render/entities/models.ts';

const lire = (f: string) => { const b = readFileSync(new URL(`../apps/client/public/models/${f}.glb`, import.meta.url)); return Glb.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); }, tri = (l: { idx: number[] }[]) => l.reduce((s, g) => s + g.idx.length / 3, 0);
const bout = (l: { pos: number[] }[], p: number[]) => { let z = 1e9, y = -1e9; for (const g of l) for (let i = 0; i < g.pos.length; i += 3) { z = Math.min(z, g.pos[i + 2]! + p[2]!); y = Math.max(y, g.pos[i + 1]! + p[1]!); } return { z, y }; };

test.each(['mini', 'pickup', 'bus', 'sport', 'camion'] as const)('%s : tube, silencieux et sortie partent, le reste demeure', (k) => {
  for (const n of ['', '.n1', '.n2']) {
    const it = pieces(lire('garage/' + modeleDe(k).fichier + n), (q) => q === 'chassis'); let r = it.next(); while (!r.done) r = it.next(); const c = r.value.get('chassis')!, [reste, ligne] = detacher(c.groups, LIGNES[k]!.boites, c.pivot), s = sortieEchappement({ modele: k, len: 4, wid: 1.7 }), b = bout(ligne, c.pivot);
    expect(tri(reste) + tri(ligne)).toBe(tri(c.groups)); expect(tri(ligne)).toBeGreaterThan(0); expect(tri(reste)).toBeGreaterThan(tri(ligne) * (n ? 0.2 : 0.8)); expect(detacher(reste, LIGNES[k]!.boites, c.pivot)[1]).toHaveLength(0);
    if (k === 'camion') expect(Math.abs(b.y - s[1])).toBeLessThan(0.05); else expect(Math.abs(b.z - s[2])).toBeLessThan(0.08);
  }
});
test('fourgon d’origine : la ligne part, ressorts et transmission restent', () => {
  const c = piecesOf(lire('vehicules')).get('chassis')!, [, ligne] = detacher(c.groups, LIGNES.origine.boites, c.pivot); expect(tri(ligne)).toBe(536 + 68); expect(sortieEchappement({ len: 4.3, wid: 1.76 })).toEqual([-0.62, 0.34, -2.1]);
});
