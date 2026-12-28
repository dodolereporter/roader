/** Une ville choisie sur la carte mène à son bourg : au bord d'une route, un bâtiment en vue, et un trajet jusque-là. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, traceTrajet } from '@roader/world';

const recus: { t: string; l?: Float32Array; villes?: { x: number; z: number; nom: string; i: number; j: number }[] }[] = [], ici = globalThis as unknown as { self: unknown };
ici.self = { postMessage: (r: never) => recus.push(r) };
test('toutes les villes à moins de 60 km du départ', async () => {
  await import('../apps/client/src/ui/releve.worker.ts'); const dire = (d: unknown) => (ici.self as { onmessage: (e: unknown) => void }).onmessage({ data: d }), { gen: m, ox, oz, octets } = actif!;
  dire({ t: 'init', octets, ox, oz }); dire({ t: 'reseau' }); const R = await vi.waitFor(() => { const r = recus.find((q) => q.t === 'reseau'); if (!r) throw new Error('le fil n’a pas répondu'); return r; }, { timeout: 10_000, interval: 20 }); const V = R.villes!.filter((v) => Math.hypot(v.x, v.z) < 60000); expect(V.length).toBeGreaterThan(60);
  const vrai = new Map<string, [number, number]>(); for (const k of new Set(V.map((v) => Math.floor(v.i / 8) + ',' + Math.floor(v.j / 8)))) { const [i, j] = k.split(',').map(Number); dire({ t: 'villes', i, j }); const l = recus.at(-1)!.l!; for (let e = 0; e < l.length; e += 4) vrai.set(l[e]! + ',' + l[e + 1]!, [l[e + 2]!, l[e + 3]!]); }
  let route = 0, bati = 0; for (const v of V) { const [x, z] = vrai.get(v.i + ',' + v.j)!, c = m.canton(v.i, v.j), n = c.index.proche(x + ox, z + oz, 200); expect(n, v.nom).not.toBeNull(); route = Math.max(route, n!.dist - n!.route.half); bati = Math.max(bati, m.decor(v.i, v.j).batiments.reduce((q, o) => Math.min(q, Math.hypot(o.x - ox - x, o.z - oz - z)), 1e9)); }
  console.log(`${V.length} villes : route à ${route.toFixed(1)} m au plus, bâtiment à ${bati.toFixed(0)} m au plus`); expect(route).toBeLessThan(3); expect(bati).toBeLessThan(100);
  // un trajet y arrive, sans finir hors route
  for (const v of V.filter((_, k) => k % 12 === 0)) { const [x, z] = vrai.get(v.i + ',' + v.j)!, T = traceTrajet([0, 0, 0], [x, 0, z]); expect(T, v.nom).toBeTruthy(); const f = T!.at(-1)!; expect(Math.hypot(f[0]! - ox - x, f[1]! - oz - z), v.nom).toBeLessThan(40); }
}, 120000);
