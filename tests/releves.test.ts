/** La carte vue de loin montre les vraies routes : le fichier de tracés suit le générateur. S'il échoue, relancer scripts/releves-gen.ts neuf. */
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif } from '@roader/world';
import { ECART, GRAIN, liaisons, lireReleves } from '../apps/client/src/ui/releves.ts';

test('trente liaisons au hasard : chaque route est à sa place, et les tracés d’un même bourg se rejoignent', () => {
  const m = actif!.gen, L = liaisons(m.atlas), r = lireReleves(m.atlas, readFileSync(new URL('../apps/client/src/ui/releves.bin', import.meta.url))); expect(r).toBeTruthy(); const { pts, debut } = r!;
  for (let n = 0; n < 30; n++) {
    const k = (n * 7919 + 13) % L.length, [i, j, d] = L[k]!, a = m.R.arete(i, j, d); if (!a) continue; const p = [...pts.subarray(debut[k]!, debut[k + 1]!)]; let pire = 0;
    for (let q = 0; q < a.r.samples.length; q += 6) { const s = a.r.samples[q]!; let w = 1e9; for (let e = 0; e + 3 < p.length; e += 2) { const x = p[e]!, z = p[e + 1]!, dx = p[e + 2]! - x, dz = p[e + 3]! - z, t = Math.max(0, Math.min(1, ((s.x - x) * dx + (s.z - z) * dz) / (dx * dx + dz * dz || 1))); w = Math.min(w, Math.hypot(s.x - x - t * dx, s.z - z - t * dz)); } pire = Math.max(pire, w); }
    expect(pire, `${i},${j},${d}`).toBeLessThan(ECART + 2 * GRAIN); const b = m.R.socle(i, j).pole; expect(Math.min(Math.hypot(p[0]! - b.x, p[1]! - b.z), Math.hypot(p.at(-2)! - b.x, p.at(-1)! - b.z)), `bourg ${i},${j}`).toBeLessThan(120);
  }
}, 60_000);
