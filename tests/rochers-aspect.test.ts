/** Rochers : le semis de l'image n'a pas bougé, et les arêtes sont émoussées sans changer la silhouette. */
import { expect, it } from 'vitest';
import { formeRocher, rayonRocher } from '../packages/world/src/gen/index.ts';
import { vnoise } from '../packages/world/src/noise.ts';
it('arêtes émoussées, silhouette gardée', () => {
  let bas = 1; for (let k = 0; k < 3; k++) for (let i = 0; i < 400; i++) { const y = 1 - (2 * i + 1) / 400, r = Math.sqrt(1 - y * y), x = Math.cos(i * 2.4) * r, z = Math.sin(i * 2.4) * r, o = k * 19.3 + 40;
    let d = 1; for (let f = 0; f < 11; f++) { const a = f * 2.4 + k, h = 1 - (2 * (f + 0.5)) / 11, c = Math.sqrt(1 - h * h), t = x * Math.cos(a) * c + y * h + z * Math.sin(a) * c; if (t > 0.05) d = Math.min(d, (0.62 + 0.24 * vnoise(f * 3.7, k * 5.1, 5)) / t); } // taille aux plans, arêtes vives
    d *= 0.9 + 0.24 * vnoise(x * 2.3 + o, y * 2.3 + z * 1.7 + o, 7) + 0.08 * vnoise(x * 6 + o, y * 6 + z * 5 + o, 8); const q = rayonRocher(k, x, y, z) / d; bas = Math.min(bas, q); expect(q).toBeLessThan(1.0001); expect(q).toBeGreaterThan(0.95); }
  expect(bas).toBeLessThan(0.99);
});
it('trois formes, comme les modèles affichés', () => { expect([0, 0.33, 0.34, 0.66, 0.67, 0.9999].map(formeRocher)).toEqual([0, 0, 1, 1, 2, 2]); });
it('sur les pentes, la pierre est assise : son dessous ne pend pas au-dessus du sol', async () => {
  process.env.MONDE = 'continent'; const { actif } = await import('../packages/world/src/index.ts'), m = actif!.gen, u = Math.floor(actif!.ox / 128), v = Math.floor(actif!.oz / 128), G = await import('../packages/world/src/gen/index.ts'), L: number[] = [];
  for (let i = 29; i < 34; i++) for (let j = -58; j < -53; j++) { const q = G.rochersDe(m, u + i, v + j); for (let e = 0; e < q.length; e += 6) { const [x, y, z, s, yaw, h] = q.slice(e, e + 6) as [number, number, number, number, number, number], n = Math.sin(yaw), c = Math.cos(yaw), pente = Math.hypot(m.ground(x + 2.5, z).y - m.ground(x - 2.5, z).y, m.ground(x, z + 2.5).y - m.ground(x, z - 2.5).y) / 5; if (pente < 0.7) continue; let pire = 0;
    for (let k = 100; k < 200; k++) { const Y = 1 - (2 * k + 1) / 200, r = Math.sqrt(1 - Y * Y), X = Math.cos(k * 2.4) * r, Z = Math.sin(k * 2.4) * r, d = rayonRocher(formeRocher(h), X, Y, Z), a = X * d * 1.2 * s, b = Z * d * s; pire = Math.max(pire, (y + Y * d * s * (0.7 + h * 0.7) - m.ground(x + a * c + b * n, z + b * c - a * n).y) / s); } L.push(pire); } }
  L.sort((a, b) => a - b); expect(L.length).toBeGreaterThan(8); expect(L[L.length >> 1], 'dessous visible, en tailles').toBeLessThan(0.2);
}, 60000);
