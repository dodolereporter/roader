/** Le GPS sur un long trajet : on suit le tracé jusqu'au bout, morceau après morceau, sans trou et sans tout garder. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import * as G from '@roader/world/gen';
import { service, type Trajets } from '../apps/client/src/render/continent/trajets.ts';
import { TrajetLong } from '../apps/client/src/ui/trajet-long.ts';

const m = new G.MondeGen({ atlas: G.decoderAtlas(new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))))) }), C = (i: number, j: number) => m.canton(i, j).pole, pause = () => new Promise((r) => setTimeout(r, 0));
service.trajets = { plan: async (a: G.Pt, b: G.Pt, q: G.Allure) => G.planTrajet(m, m.coordsCanton(...a), m.coordsCanton(...b), q), troncon: async (p: G.PlanTrajet, k: number) => G.tronconTrajet(m, p, k), acces: async (x: number, z: number) => G.accesTrajet(m, x, z) } as unknown as Trajets;
const longueur = (p: G.Pt[]) => p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k]![0], q[1] - p[k]![1]), 0);

test('suivre un trajet de plusieurs cantons jusqu’à l’arrivée', async () => {
  const lieux = [...m.canton(103, -56).lieux], fin = m.canton(110, -53).lieux[0] ?? C(110, -53), a: G.Pt = [lieux[0]!.x, lieux[0]!.z], b: G.Pt = [fin.x, fin.z]; let change = 0; const t = new TrajetLong(a, b, 0, () => { change++; });
  for (let k = 0; k < 4000 && !t.route && !t.echec; k++) await pause(); expect(t.echec).toBe(false); const annonce = t.route!.meters; let fait = 0, max = 0, i = 0, pas = 0, ici = t.route!.points[0]!, avant = Infinity;
  for (; pas < 6000; pas++) {
    const r = t.route!, p = r.points; let bd = Infinity; p.forEach((q, k) => { const d = (q[0] - ici[0]) ** 2 + (q[1] - ici[1]) ** 2; if (d < bd) { bd = d; i = k; } }); expect(Math.sqrt(bd), 'le tracé repris passe par ma position').toBeLessThan(3);
    for (let k = i + 1; k < Math.min(p.length, i + 60); k++) expect(Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1])).toBeLessThan(25);
    max = Math.max(max, p.length); if (!r.suite && i >= p.length - 1) break; const n = Math.min(p.length - 1, i + 50); fait += longueur(p.slice(i, n + 1)); ici = p[n]!; const reste = longueur(p.slice(n)); t.avancer(n, reste); if (r.suite && reste < 200) for (let k = 0; k < 4000 && t.route === r; k++) await pause();
    if (pas % 40 === 0) { const total = reste + (r.suite?.m ?? 0); expect(total).toBeLessThan(avant * 1.2); avant = total; }
  }
  expect(Math.hypot(ici[0] - b[0], ici[1] - b[1]) - t.route!.off).toBeLessThan(30); expect(t.route!.suite).toBeUndefined(); expect(fait / annonce).toBeGreaterThan(0.75); expect(fait / annonce).toBeLessThan(1.35); expect(max).toBeLessThan(16000); expect(change).toBeGreaterThan(2);
}, 90000);
test('au milieu de la mer : la route la plus proche, ou un refus net', async () => { const p = C(103, -56), t = new TrajetLong([p.x, p.z], [9e6, 9e6], 0, () => {}); for (let k = 0; k < 4000 && !t.route && !t.echec; k++) await pause(); expect(t.echec).toBe(true); }, 60000);
