/** Un ponceau dessiné est un mur percé d'arches : l'eau y passe, aucune voie ne se retrouve murée, et rien du monde n'est pris dedans. */
import { expect, test } from 'vitest';
import type { Ouvrage } from '../packages/world/src/gen/index.ts';

(globalThis as { __PONTS_TOUS__?: boolean }).__PONTS_TOUS__ = true; // genre encore coupé dans le jeu
const { appuisDe, axeDe, gisementsDe, intrados, MondeGen, solidesPierre, voutesDe } = await import('../packages/world/src/gen/index.ts'), { butinAutour } = await import('../packages/world/src/butin.ts'), { habillageDe } = await import('../packages/world/src/habillage.monde.ts');
const m = new MondeGen(), L: { o: Ouvrage; i: number; j: number }[] = [];
for (let k = 1; L.length < 36 && k < 400; k++) { const i = Math.floor(((k * 0.7548776662) % 1 - 0.5) * 420), j = Math.floor(((k * 0.5698402909) % 1 - 0.5) * 420); if (m.atlas.rang(i, j) === 'aucun') continue; for (const o of m.ouvrages(i, j)) if (o.genre === 'ponceau') L.push({ o, i, j }); }
/** abscisse et écart à l'axe */
const place = (o: Ouvrage, x: number, z: number): [number, number] => { const A = axeDe(o), s = A.s(x, z), q = A.en(s); return [s, (x - q.x) * q.tz - (z - q.z) * q.tx]; };

test('l’eau passe par les arches', () => {
  expect(L.length).toBeGreaterThan(20); const F: string[] = []; let mouilles = 0;
  for (const { o } of L) { const A = axeDe(o), V = voutesDe(appuisDe(o, A), A), W = o.largeur / 2; let bouche = 0, n = 0, bas = 9; for (let s = 1.2; s < A.long - 1.2; s += 0.5) for (const l of [-W, 0, W]) { const q = A.en(s), e = m.eau(q.x + q.tz * l, q.z - q.tx * l); if (!e || e.dist > -0.4) continue; n++; const v = V.find((t) => s > t.s0 && s < t.s1); if (!v) bouche++; else if (l === 0) bas = Math.min(bas, intrados(v, (v.s0 + v.s1) / 2, A.en(s).y) - e.niveau); }
    if (n) mouilles++; if (bouche > n * 0.2 || (n && bas < 0.3)) F.push(`${o.id} L${o.longueur} : ${bouche}/${n} points d'eau murés, ${bas.toFixed(2)} m sous clé, eau ${o.eaux}`); }
  expect(mouilles).toBeGreaterThan(12); if (F.length) console.log(`${L.length} ponceaux, ${mouilles} sur l'eau`, F); expect(F).toEqual([]);
}, 200_000);
/** Le pire cas : on parcourt des cantons jusqu'à trouver trente ponceaux qui ont une autre voie à moins de 15 m. */
test('aucune voie ne passait dessous', () => {
  const F: string[] = []; let vus = 0, proches = 0, sous = 0; const t = performance.now();
  for (let k = 1; proches < 24 && k < 6000 && performance.now() - t < 60_000; k++) {
    const i = Math.floor(((k * 0.7548776662) % 1 - 0.5) * 420), j = Math.floor(((k * 0.5698402909) % 1 - 0.5) * 420); if (m.atlas.rang(i, j) === 'aucun') continue;
    for (const o of m.ouvrages(i, j)) { if (o.genre !== 'ponceau') continue; vus++; const A = axeDe(o), q = A.en(A.long / 2), R = A.long / 2 + 40; let pres = false;
      for (const r of m.routesDans(q.x - R, q.z - R, q.x + R, q.z + R)) { if (r.id === o.route) continue; for (let n = 1; n < r.samples.length; n++) { const e = r.samples[n - 1]!, f = r.samples[n]!; if (Math.abs(e.x - q.x) + Math.abs(e.z - q.z) > R * 2 || e.tunnel) continue; const pas = Math.max(1, Math.ceil(Math.hypot(f.x - e.x, f.z - e.z)));
        for (let c = 0; c < pas; c++) { const u = c / pas, x = e.x + (f.x - e.x) * u, y = e.y + (f.y - e.y) * u, z = e.z + (f.z - e.z) * u, [s, l] = place(o, x, z), dehors = Math.max(0, -s, s - A.long), ecart = Math.hypot(dehors, Math.max(0, Math.abs(l) - o.largeur / 2 - r.half)); if (ecart < 15) pres = true; if (dehors > 0 || s < 0.5 || s > A.long - 0.5 || Math.abs(l) > o.largeur / 2 + r.half) continue; const h = A.en(s).y - y; if (h > 1) { sous++; F.push(`${o.id} L${o.longueur} : ${r.id} (${r.rang}) à ${h.toFixed(1)} m dessous`); break; } } } }
      if (pres) proches++; } }
  console.log(`${vus} ponceaux vus, ${proches} avec une autre voie à moins de 15 m, ${sous} passages dessous`); expect(proches).toBeGreaterThanOrEqual(2); expect(F).toEqual([]);
}, 200_000);
test('rien du monde ne se trouve dans le mur', () => {
  const F: string[] = []; let n = 0; for (const { o, i, j } of L) { const B = solidesPierre(o), A = axeDe(o), c = A.en(A.long / 2), Q = m.quetes(i, j), P: [string, number, number, number][] = [], v = (nom: string, l: readonly { x: number; y: number; z: number }[]) => { for (const e of l) if (Math.abs(e.x - c.x) + Math.abs(e.z - c.z) < 120) P.push([nom, e.x, e.y, e.z]); };
    v('trouvaille', Q.trouvailles); v('cachette', Q.cachettes); v('indice', Q.indices); for (const e of Q.missions) for (const b of e.besoins) for (const s of b.sources) v('mission', s.points); v('gisement', gisementsDe(m, m.canton(i, j)) as never); v('lieu', m.canton(i, j).lieux); v('butin', butinAutour(m, c.x, c.z, 80, 0, 0) as never); v('place', m.arrivee(i, j)?.places ?? []); v('jalon', m.decor(i, j).jalons as never);
    const H = habillageDe(m); for (const e of H.autour(c.x, c.z, 80)) v('objet ' + e.id, H.lieu(e.id)?.objets ?? []);
    for (const [nom, x, y, z] of P) { n++; for (const b of B) { const s = Math.sin(b.yaw), k = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * k - dz * s) < b.hx + 0.2 && Math.abs(dx * s + dz * k) < b.hz + 0.2 && y + 0.3 > b.y - b.hy && y + 0.3 < b.y + b.hy) { F.push(`${o.id} : ${nom}`); break; } } } }
  expect(n).toBeGreaterThan(100); expect(F).toEqual([]);
}, 280_000);
