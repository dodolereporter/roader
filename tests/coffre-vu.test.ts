/** Ce qu'on voit dans un coffre ouvert tient dans la tôle, ne se chevauche pas, et n'oublie rien : ce qui déborde est dans une caisse fermée. */
import { expect, test } from 'vitest';
import { dispoCoffre, itemSize, TOUS_OBJETS, VOLUMES_COFFRE, type ItemEnt, type ItemKey, type VolumeCoffre } from '@roader/content';

const o = (id: number, def: ItemKey) => ({ type: 'item', id: String(id), rev: 1, def, color: '#fff', owner: 'moi', loc: { at: 'casier', module: 'v', casier: 'coffre', rang: id }, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] } }) as ItemEnt;
function verifier(l: ItemKey[], v: VolumeCoffre) {
  const { vues, caisse } = dispoCoffre(l.map((d, i) => o(i, d)), v), b = vues.flatMap((g, i) => { if (!g) return []; const s = itemSize(o(i, l[i]!)).map((n) => n * g.e), d = g.o.map((a) => s[a]!); expect(g.e, 'à peine réduit').toBeGreaterThanOrEqual(0.7); return [{ p: g.p, d }]; }); if (caisse) b.push({ p: caisse.p, d: caisse.dim });
  expect(vues).toHaveLength(l.length); expect(vues.filter((g) => !g).length, `${l.join()} : rien d’oublié`).toBe(caisse?.n ?? 0);
  const B = b.map(({ p, d }) => ({ a: [p[0] - d[0]! / 2, p[1], p[2] - d[2]! / 2], b: [p[0] + d[0]! / 2, p[1] + d[1]!, p[2] + d[2]! / 2] })), cx = v.cx ?? 0, bas = [cx - v.x, v.y, v.z0], haut = [cx + v.x, v.y + v.h, v.z1];
  for (const x of B) for (const n of [0, 1, 2]) { expect(x.a[n]).toBeGreaterThanOrEqual(bas[n]! - 1e-5); expect(x.b[n]).toBeLessThanOrEqual(haut[n]! + 1e-5); }
  B.forEach((x, i) => B.slice(i + 1).forEach((y) => expect([0, 1, 2].some((n) => x.b[n]! <= y.a[n]! + 1e-5 || y.b[n]! <= x.a[n]! + 1e-5), 'pas de chevauchement').toBe(true)));
  return { vues, caisse };
}
const petits = TOUS_OBJETS.filter((k) => Math.max(...itemSize(o(0, k))) < 0.6), GANTS: VolumeCoffre = { cx: 0.36, x: 0.14, y: 0.6, h: 0.12, z0: 0.7, z1: 0.92 };
for (const [k, v] of [...Object.entries(VOLUMES_COFFRE), ['gants', GANTS]] as [string, VolumeCoffre][]) {
  test(`${k} : rien ne traverse, rien ne manque, quels que soient les objets`, () => { verifier([], v); for (let g = 0; g < 400; g++) verifier(Array.from({ length: 1 + g % 8 }, (_, i) => petits[(g * 31 + i * 17 + g * i) % petits.length]!), v); });
  if (k !== 'gants') test(`${k} : un objet seul se voit toujours`, () => { for (const d of ['sac_dos', 'radio', 'duvet', 'bidon_robinet'] as ItemKey[]) expect(verifier([d], v).caisse, d).toBeNull(); });
}
test('mini : quatre objets courants, quatre objets visibles ; trop de sacs, les autres sont dans la caisse', () => {
  expect(verifier(['duvet', 'cales', 'boite_peche', 'bidon_robinet'], VOLUMES_COFFRE.mini!).caisse).toBeNull(); expect(verifier(['sac_dos', 'sac_dos', 'sac_dos', 'sac_dos'], VOLUMES_COFFRE.mini!).vues.some(Boolean)).toBe(true);
});
