/** Courses roulées pour de vrai par la simulation, plus vite que l'horloge : elles calent les durées et les primes annoncées. */
import { beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, specModele, type Offre } from '@roader/content';
import { initPhysics, Sim, wrap, yawOf } from '@roader/physics';
import { actif, annonces, FLATS, lieuAutour, surfaceY, traceTrajet } from '@roader/world';
type Pt = [number, number];
beforeAll(() => initPhysics());
/** Vrai tracé, un point tous les trois mètres, adouci comme le ferait une conduite. */
function trace(o: Offre): Pt[] {
  const { ox, oz } = actif!, out: Pt[] = []; for (const q of traceTrajet(o.de.p, o.vers.p)!) { const c: Pt = [q[0] - ox, q[1] - oz], a = out.at(-1); if (!a) { out.push(c); continue; } const d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d < 0.5) continue; const n = Math.ceil(d / 3); for (let i = 1; i <= n; i++) out.push([a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n]); } return out;
}
function rouler(o: Offre, kg: number, allure: number) {
  let P = trace(o); for (let k = 0; k < 3; k++) P = P.map((q, i) => i < 2 || i > P.length - 3 ? q : [(P[i - 2]![0] + P[i - 1]![0] + q[0] + P[i + 1]![0] + P[i + 2]![0]) / 5, (P[i - 2]![1] + P[i - 1]![1] + q[1] + P[i + 1]![1] + P[i + 2]![1]) / 5]); const v: number[] = P.map(() => allure), n = P.length; let long = 0; for (let i = 1; i < n; i++) long += Math.hypot(P[i]![0] - P[i - 1]![0], P[i]![1] - P[i - 1]![1]);
  for (let i = 5; i < n - 5; i++) { const a = Math.atan2(P[i]![0] - P[i - 5]![0], P[i]![1] - P[i - 5]![1]), b = Math.atan2(P[i + 5]![0] - P[i]![0], P[i + 5]![1] - P[i]![1]), k = Math.abs(wrap(b - a)) / 15; v[i] = Math.min(allure, Math.max(2.5, Math.sqrt(2.0 / Math.max(k, 1e-4)))); } v[n - 1] = 0; for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * 1.6 * 3));
  const s = new Sim(), specs = [defaultSpec('utilitaire'), o.remorque?.modele ? specModele(o.remorque.modele) : defaultSpec('caravane')], lay = specs.map(layoutOf), i0 = 24, q0 = P[i0]!, cap = Math.atan2(P[i0 + 4]![0] - q0[0], P[i0 + 4]![1] - q0[1]); s.focus([[q0[0], q0[1]]], 200, 99);
  const pose = (d: number) => { const x = q0[0] - Math.sin(cap) * d, z = q0[1] - Math.cos(cap) * d; return { p: [x, surfaceY(x, z) + 0.15, z] as [number, number, number], q: [0, Math.sin(cap / 2), 0, Math.cos(cap / 2)] as [number, number, number, number] }; };
  const gap = lay[1]!.front![2] - lay[0]!.rear[2]; const t0 = s.add('t', 'a', specs[0]!, pose(0)); s.add('r', 'a', specs[1]!, pose(gap)); s.hitch('t', 'r'); if (kg) s.setLoad('r', kg);
  let bi = i0, t = 0, arret = 0, lastB = i0, max = 0; for (; t < 60 * 60 * 25 && bi < n - 6; t++) {
    const p = s.pose(t0), w = s.speed(t0); if (t % 30 === 0) s.focus([[p.p[0], p.p[2]]], 170, 99); let bd = 1e9; for (let i = Math.max(0, bi - 6); i < Math.min(n, bi + 14); i++) { const d = (P[i]![0] - p.p[0]) ** 2 + (P[i]![1] - p.p[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
    const a = P[Math.min(n - 1, bi + 2 + Math.floor(Math.max(0, w) * 0.28))]!, e = wrap(Math.atan2(a[0] - p.p[0], a[1] - p.p[2]) - yawOf(p.q)), but = v[bi]!; s.step(() => ({ steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: w < but ? 1 : 0, brake: w > but + 0.6 ? 0.5 : 0, hand: false })); max = Math.max(max, Math.sqrt(bd));
    if (t % 1200 === 1199) { if (bi - lastB < 4) { arret++; if (arret > 1) break; } lastB = bi; } }
  return { fini: bi >= n - 6, part: bi / n, min: t / 3600, long, ecart: max };
}
test('trois courses roulées par le moteur physique : le convoi arrive, et la durée annoncée est honnête', () => {
  const G = FLATS.find((f) => f.id === 'garage')!, g = actif!.gen, x = G.x + actif!.ox, z = G.z + actif!.oz, vus = new Set<string>(), R: number[] = [];
  for (const l of g.lieuxDans(x - 9000, z - 9000, x + 9000, z + 9000)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5); for (const o of q ? annonces(q, 1000) : []) { if (!['fragile', 'lourde', 'remorque'].includes(o.genre) || vus.has(o.genre) || o.metres > 9000) continue; vus.add(o.genre);
    const kg = o.fret ? o.fret.n * o.fret.kg : 0, r = rouler(o, kg, o.genre === 'fragile' ? 17 : 21); R.push(o.minutes / r.min); process.stderr.write(`${o.genre} ${o.de.label} > ${o.vers.label}, ${kg} kg : annoncé ${o.metres} m ${o.minutes.toFixed(1)} min, roulé ${Math.round(r.long)} m ${r.min.toFixed(1)} min, écart ${r.ecart.toFixed(1)} m\n`);
    expect(r.fini, `${o.titre} : arrivé`).toBe(true); expect(r.ecart).toBeLessThan(4); expect(Math.abs(o.metres / r.long - 1)).toBeLessThan(0.12); } }
  // le conducteur simulé connaît la route par cœur : une personne met un peu plus de temps, jamais deux fois plus
  expect(R.length).toBe(3); for (const q of R) { expect(q).toBeGreaterThan(1); expect(q).toBeLessThan(1.8); }
}, 165_000);
