/** Atlas, eau, relief et réseau du monde généré. Les bornes viennent de mesures sur plusieurs graines. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { BIOMES, COTE_DEFAUT, construireAtlas, decoderAtlas, DIR8, encoderAtlas, LIMITES, mesurer, MondeGen, R, VERSION_GEN, Empreinte, type Atlas, type Canton } from '../packages/world/src/gen/index.ts';

const GRAINES = [11, 5, 77], atlas = new Map<number, Atlas>(), A = (g: number) => atlas.get(g) ?? atlas.set(g, construireAtlas(g)).get(g)!;
const tirage = (a: Atlas, n: number, k0 = 0) => { const o: [number, number][] = []; for (let k = k0; o.length < n; k++) { const i = Math.floor(((k * 0.7548776662) % 1 - 0.5) * 420), j = Math.floor(((k * 0.5698402909) % 1 - 0.5) * 420); if (a.rang(i, j) !== 'aucun') o.push([i, j]); } return o; };
const signer = (m: MondeGen, c: Canton) => { const e = new Empreinte(), q = m.quetes(c.i, c.j), d = m.decor(c.i, c.j); for (const r of c.routes) { e.texte(r.id); for (const s of r.samples) e.nombre(s.x).nombre(s.y).nombre(s.z).entier((s.tunnel ? 1 : 0) + (s.pont ? 2 : 0)); } for (const b of d.boxes) e.nombre(b.x).nombre(b.y).nombre(b.z).nombre(b.yaw); e.texte(JSON.stringify([c.lieux, c.bacs, q, d.signs, d.places])); return e.hex; };

/** Plus court chemin sur l'atlas seul, sans créer le détail. */
const chemin = (a: Atlas, d: [number, number], f: [number, number]): [number, number][] | null => { const prev = new Map<number, number>([[a.k(...d), -1]]), file: [number, number][] = [d]; for (let q = 0; q < file.length; q++) { const [i, j] = file[q]!; if (i === f[0] && j === f[1]) { const o: [number, number][] = []; const pos = new Map(file.map((e) => [a.k(...e), e])); for (let k = a.k(i, j); k >= 0; k = prev.get(k)!) o.push(pos.get(k)!); return o; } const r = a.routes(i, j); [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, z], e) => { const k = a.k(i + x!, j + z!); if (r[e] && !prev.has(k)) { prev.set(k, a.k(i, j)); file.push([i + x!, j + z!]); } }); } return null; };

test('atlas : reproductible, fichier fidèle et léger, version figée', () => {
  const a = A(11), b = encoderAtlas(a), c = decoderAtlas(b); expect(construireAtlas(11).empreinte).toBe(a.empreinte); expect(c.empreinte).toBe(a.empreinte); expect([...c.fond.slice(5000, 5100)]).toEqual([...a.fond.slice(5000, 5100)]);
  // Empreinte de référence : si elle change, augmenter VERSION_GEN et prévoir la migration des sauvegardes.
  expect([VERSION_GEN, a.n, a.empreinte]).toEqual([1, COTE_DEFAUT, '9022eb38']); expect(() => decoderAtlas(b.slice(0, 1000))).toThrow();
  const z = readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)); expect(z.length).toBeLessThan(2e6); expect(decoderAtlas(gunzipSync(z)).empreinte).toBe(a.empreinte);
});
test.each(GRAINES)('atlas %i : toute rivière descend jusqu’à la mer, diagonales jamais croisées', (g) => {
  const a = A(g); let bourgs = 0;
  for (let j = -a.h; j <= a.n - a.h; j++) for (let i = -a.h; i <= a.n - a.h; i++) { const v = a.aval(i, j); if (v < 0) continue; const x = i + DIR8[v]![0], z = j + DIR8[v]![1]; expect(a.niveau(x, z)).toBeLessThan(a.niveau(i, j)); // strictement plus bas : ni cycle ni cuvette
    if (v === 1 && a.aval(i + 1, j) === 3) throw new Error('croisement'); if (v === 1 && a.aval(i, j + 1) === 7) throw new Error('croisement'); }
  for (let j = -a.h; j < a.n - a.h; j++) for (let i = -a.h; i < a.n - a.h; i++) if (a.rang(i, j) === 'bourg') { bourgs++; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) if (p || q) expect(a.rang(i + p, j + q)).not.toBe('bourg'); }
  expect(bourgs).toBeGreaterThan(5000);
});
test.each(GRAINES)('atlas %i : le réseau entier est connexe, des bords d’océan au centre', (g) => {
  const a = A(g), vu = new Set<number>(), pile: [number, number][] = []; let total = 0; for (let j = -a.h; j < a.n - a.h; j++) for (let i = -a.h; i < a.n - a.h; i++) if (a.rang(i, j) !== 'aucun') { total++; if (!pile.length) pile.push([i, j]); } vu.add(a.k(...pile[0]!));
  while (pile.length) { const [i, j] = pile.pop()!, r = a.routes(i, j); [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, z], k) => { if (!r[k]) return; const q = a.k(i + x!, j + z!); if (!vu.has(q)) { vu.add(q); pile.push([i + x!, j + z!]); } }); }
  expect(vu.size).toBe(total); expect(total).toBeGreaterThan(25000);
});
test('cantons : quadrilatères convexes, tout point appartient à un seul', () => {
  const a = A(11); for (const [i, j] of tirage(a, 3000)) { const q = a.T.quad(i, j); for (let k = 0; k < 4; k++) { const u = q[k]!, v = q[(k + 1) & 3]!, w = q[(k + 2) & 3]!; expect((v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0])).toBeGreaterThan(0); } expect(a.T.canton(...a.centre(i, j))).toEqual([i, j]); }
});
test('ordre de chargement indifférent, cache vidé compris', () => {
  const a = A(11), L = tirage(a, 5, 40).flatMap(([i, j]) => [[i, j], [i + 1, j], [i, j + 1]] as [number, number][]), m1 = new MondeGen({ atlas: a }), m2 = new MondeGen({ atlas: a }), s1 = L.map(([i, j]) => signer(m1, m1.canton(i, j)));
  const s2 = new Map<string, string>(); for (const [i, j] of [...L].reverse()) { m2.quetes(i, j); m2.ground(i * R, j * R); s2.set(i + ',' + j, signer(m2, m2.canton(i, j))); m2.liberer([[0, 0]], 5000); } expect(L.map(([i, j]) => s2.get(i + ',' + j))).toEqual(s1);
});
test('empreinte de référence du détail : un garage existant ne bouge pas sans changement de version', () => { const m = new MondeGen({ atlas: A(11) }), s = m.premiereSoiree(); expect([VERSION_GEN, s.i, s.j, signer(m, m.canton(s.i, s.j))]).toEqual([1, 103, -56, 'db548dde']); });
test('aucune couture entre cantons : relief, routes et biome', () => {
  const m = new MondeGen({ atlas: A(5) }); let pire = 0, pc = 0, n = 0;
  for (const [i, j] of tirage(m.atlas, 14, 200)) { const q = m.atlas.T.quad(i, j); for (const [u, v] of [[q[1], q[2]], [q[3], q[2]]] as const) { const dx = v[0] - u[0], dz = v[1] - u[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    for (let k = 0; k <= 300; k++) { const x = u[0] + dx * k / 300, z = u[1] + dz * k / 300, e = 0.02, a = m.ground(x - nx * e, z - nz * e), b = m.ground(x + nx * e, z + nz * e); if (m.nearestRoad(x, z, 60)?.sample.tunnel) continue; n++; const c = m.ground(x - nx * e * 3, z - nz * e * 3).y, f = m.ground(x + nx * e * 3, z + nz * e * 3).y; pire = Math.max(pire, Math.abs(a.y - b.y) - Math.max(Math.abs(a.y - c), Math.abs(f - b.y))); // saut propre à la limite : la pente mesurée juste à côté est retirée
      const p = m.poidsBiomes(x - nx * e, z - nz * e), w = m.poidsBiomes(x + nx * e, z + nz * e); pc = Math.max(pc, ...Object.keys(p).map((c) => Math.abs(p[c as 'haute'] - w[c as 'haute']))); } } }
  console.log(`coutures : ${n} points, saut maximal ${pire.toFixed(3)} m, pente voisine déduite, biome ${pc.toExponential(1)}`); expect(pire).toBeLessThan(0.15); expect(pc).toBeLessThan(0.001);
});
test('directions : aucun alignement sur les axes ni les diagonales', () => {
  const m = new MondeGen({ atlas: A(11) }), H = { rivieres: new Float64Array(36), rives: new Float64Array(36), routes: new Float64Array(36) }; const mettre = (h: Float64Array, dx: number, dz: number) => { const l = Math.hypot(dx, dz); if (l < 0.01) return; const a = (Math.atan2(dz, dx) * 180 / Math.PI + 360) % 180; h[Math.floor(a / 5) % 36]! += l; };
  for (const [i, j] of tirage(m.atlas, 700)) { const r = m.R.H.riviere(i, j); if (r) for (let k = 3; k < r.pts.length; k += 3) mettre(H.rivieres, r.pts[k]!.x - r.pts[k - 3]!.x, r.pts[k]!.z - r.pts[k - 3]!.z); const l = m.R.H.lac(i, j); if (l) for (const b of l.bras) for (let k = 1; k < b.length; k++) mettre(H.rives, b[k]![0] - b[k - 1]![0], b[k]![1] - b[k - 1]![1]); }
  for (const [i, j] of tirage(m.atlas, 260, 900)) for (const d of [0, 1] as const) { const e = m.R.arete(i, j, d); if (e) for (let k = 15; k < e.r.samples.length; k += 15) mettre(H.routes, e.r.samples[k]!.x - e.r.samples[k - 15]!.x, e.r.samples[k]!.z - e.r.samples[k - 15]!.z); }
  for (const [nom, h] of Object.entries(H)) { const s = h.reduce((a, b) => a + b, 0) / 36, axe = (d: number) => (h[(d / 5 + 35) % 36]! + h[d / 5]!) / 2 / s, p = [0, 45, 90, 135].map(axe); console.log(nom, 'densité relative à 0/45/90/135° :', p.map((v) => v.toFixed(2)).join(' '), 'extrêmes', (Math.min(...h) / s).toFixed(2), (Math.max(...h) / s).toFixed(2)); for (const v of p) expect(v).toBeLessThan(1.35); expect(Math.max(...h) / s).toBeLessThan(1.7); }
});
test.each(GRAINES)('graine %i : pente, rayon et tracé des routes principales, par classe', (g) => {
  const m = new MondeGen({ atlas: A(g) }); let n = 0, repli = 0; const pire: Record<number, [number, number]> = {}; for (const [i, j] of tirage(m.atlas, 90, 300)) for (const d of [0, 1] as const) { const e = m.R.arete(i, j, d); if (!e) continue; n++; if (e.repli === 3) repli++; const q = mesurer(e.r), c = m.atlas.classe(i, j, d), w = pire[c] ??= [0, 1e9]; w[0] = Math.max(w[0], q.pente); w[1] = Math.min(w[1], q.rayon); expect(q.boucle).toBe(0); }
  console.log(`graine ${g} : ${n} routes, pente max et rayon min par classe`, pire, `tracés de repli ${repli}`); for (const [p, r] of Object.values(pire)) { expect(p).toBeLessThanOrEqual(LIMITES.principale.pente + 1e-6); expect(r).toBeGreaterThanOrEqual(LIMITES.principale.rayon * 0.8); } expect(repli / n).toBeLessThan(0.04);
});
test.each(GRAINES)('graine %i : autoroute sans carrefour à niveau, échangeurs complets', (g) => {
  const m = new MondeGen({ atlas: A(g) }), a = m.atlas, L: [number, number][] = [], E: [number, number][] = []; for (let j = -a.h; j < a.n - a.h; j++) for (let i = -a.h; i < a.n - a.h; i++) { if (a.rang(i, j) === 'aucun') continue; const c = [a.classe(i, j, 0), a.classe(i, j, 1), a.classe(i - 1, j, 0), a.classe(i, j - 1, 1)]; if (c.includes(4)) (c.filter(Boolean).length > 2 ? E : L).push([i, j]); }
  let vus = 0, complets = 0; const choix = (l: [number, number][], n: number) => Array.from({ length: n }, (_, k) => l[Math.floor((k + 0.5) * l.length / n)]!);
  for (const [i, j] of [...choix(E, 18), ...choix(L, 12)]) { const c = m.canton(i, j); if (c.noeud.echangeur && c.routes.filter((r) => r.rang === 'bretelle').length === 5) complets++;
    for (const r of c.routes) if (r.classe === 4) for (let k = 12; k < r.samples.length - 12; k += 3) { const s = r.samples[k]!; if (s.tunnel || a.T.canton(s.x, s.z).join() !== c.id) continue; vus++; const n = c.index.proche(s.x, s.z, 5, (w, q) => w !== r && w.classe !== 4 && w.rang !== 'bretelle' && Math.abs(q.y - s.y) < 4.5 && !q.tunnel); if (n) throw new Error(`croisement à niveau ${r.id} et ${n.route.id}`); } }
  console.log(`graine ${g} : ${E.length} échangeurs sur le continent, ${complets}/18 complets, ${vus} points d’autoroute sans croisement`); expect(complets).toBeGreaterThan(16);
});
test.each(GRAINES)('graine %i : biomes en grandes provinces, trajets de 300 km variés', (g) => {
  const m = new MondeGen({ atlas: A(g) }), a = m.atlas, part: Record<string, number> = {}; let t = 0; for (let j = -a.h; j < a.n - a.h; j += 2) for (let i = -a.h; i < a.n - a.h; i += 2) { const c = a.centre(i, j); if (a.rivage(c[0], c[1]) < 0) continue; t++; const b = a.biome(c[0], c[1]); part[b] = (part[b] ?? 0) + 1; }
  expect(Object.keys(part).length).toBe(BIOMES.length); for (const v of Object.values(part)) expect(v / t).toBeLessThan(0.22); const B = tirage(a, 160, 700).filter(([i, j]) => a.rang(i, j) === 'bourg'), nb: number[] = [];
  for (const [i, j] of B) { let but: [number, number] | null = null; for (const [p, q] of [[52, 0], [0, 52], [-52, 0], [0, -52], [37, 37], [-37, -37]] as const) for (let e = 0; e < 9 && !but; e++) if (a.rang(i + p + (e % 3), j + q + Math.floor(e / 3)) === 'bourg') but = [i + p + (e % 3), j + q + Math.floor(e / 3)]; if (!but || nb.length >= 8) continue; const v = chemin(a, [i, j], but)?.slice(0, 66); if (v) { const vus = new Map<string, number>(); for (const [x, y] of v) { const c = a.centre(x, y), w = a.biome(c[0], c[1]); vus.set(w, (vus.get(w) ?? 0) + 1); } nb.push([...vus.values()].filter((n) => n >= 3).length); } }
  console.log(`graine ${g} : biomes traversés sur des trajets d’environ 300 km : ${nb.join(' ')} ; parts`, Object.fromEntries(Object.entries(part).map(([k, v]) => [k, Math.round(v / t * 1000) / 10]))); expect(nb.length).toBeGreaterThan(4); expect(nb.reduce((x, y) => x + y, 0) / nb.length).toBeGreaterThan(2.2);
});
test('traversée de plus de 600 km, mesurée le long de la chaussée, et rythme du voyage', { timeout: 300000 }, () => {
  const m = new MondeGen({ atlas: A(11) }), a = m.atlas, z = m.premiereSoiree(); let but: [number, number] = [z.i, z.j], bd = 0; for (let j = -a.h; j < a.n - a.h; j += 1) for (let i = -a.h; i < a.n - a.h; i += 1) if (a.rang(i, j) === 'bourg') { const d = Math.hypot(i - z.i, j - z.j); if (d < 150 && d > bd) { bd = d; but = [i, j]; } }
  const t = m.itineraire([z.i, z.j], but)!; expect(t.long).toBeGreaterThan(600000); const vite = m.itineraire([z.i, z.j], but, 'rapide')!, doux = m.itineraire([z.i, z.j], but, 'tranquille')!, km = (r: typeof t, c: number) => r.routes.filter((e) => e.classe === c).reduce((x, e) => x + e.long, 0) / 1000; for (const [nom, r] of [['court', t], ['rapide', vite], ['tranquille', doux]] as const) console.log(`${nom} : ${(r.long / 1000).toFixed(0)} km en ${(r.minutes / 60).toFixed(1)} h, A ${km(r, 4).toFixed(0)} N ${km(r, 3).toFixed(0)} D ${km(r, 2).toFixed(0)} C ${km(r, 1).toFixed(0)} km`); expect(vite.minutes).toBeLessThanOrEqual(doux.minutes); m.liberer([[0, 0]], 1000); let fin: { x: number; y: number; z: number } | null = null; const temps: number[] = [0], biomes = new Set<string>(); let s = 0;
  t.routes.forEach((e, k) => { const [i, j, d] = e.id.slice(6).split(',').map(Number) as [number, number, 0 | 1], r = m.R.arete(i, j, d)!.r, sens = r.de === t.poles[k]!.id, q = sens ? r.samples : [...r.samples].reverse(); if (fin) { const v = t.bretelles.find((b) => b.pole === t.poles[k]!.id), ecart = Math.hypot(q[0]!.x - fin.x, q[0]!.y - fin.y, q[0]!.z - fin.z); if (v) { const p = t.poles[k]!, ids = new Set(m.canton(p.i, p.j).routes.map((w) => w.id)); for (const w of v.ids) expect(ids.has(w)).toBe(true); expect(ecart).toBeLessThan(260); } else expect(ecart).toBeLessThan(0.6); } fin = q[q.length - 1]!; biomes.add(t.poles[k]!.biome);
    if (k < 70) { const ev: number[] = []; for (const [ci, cj] of [[i, j], d ? [i, j + 1] : [i + 1, j]] as [number, number][]) { const c = m.canton(ci, cj); for (const l of c.lieux) { const acc = c.routes.find((w) => w.id === l.route)!, bout = acc.rang === 'acces' ? acc.samples[acc.samples.length >> 1]! : acc.samples[acc.samples.length - 1]!; let bd = 60 * 60, bk = -1; q.forEach((w, n) => { const u = (w.x - bout.x) ** 2 + (w.z - bout.z) ** 2; if (u < bd) { bd = u; bk = n; } }); if (bk >= 0) ev.push(bk * 2); } }
      for (let n = 1; n < q.length; n++) if ((q[n]!.tunnel && !q[n - 1]!.tunnel) || (q[n]!.pont && !q[n - 1]!.pont)) { let w = n; while (w < q.length && (q[w]!.tunnel || q[w]!.pont)) w++; if ((w - n) * 2 > 80) ev.push(n * 2); }
      for (const [ci, cj] of [[i, j], d ? [i, j + 1] : [i + 1, j]] as [number, number][]) for (const w of m.decor(ci, cj).jalons) if (w.route === e.id) ev.push(sens ? w.s : e.long - w.s);
      const p = t.poles[k + 1]!; if (p.rang !== 'passage' || a.routes(p.i, p.j).filter(Boolean).length > 2) ev.push(e.long); for (const w of ev.sort((u, v) => u - v)) temps.push((s + w) / (70 / 3.6) / 60); } s += e.long; });
  const iv = temps.slice(1).map((v, k) => v - temps[k]!).filter((v) => v > 0.25).sort((u, v) => u - v), q = (p: number) => iv[Math.floor(iv.length * p)]!; console.log(`traversée ${(t.long / 1000).toFixed(0)} km, ${t.poles.length} pôles, biomes ${[...biomes].join(' ')} ; intervalles en minutes à 70 km/h : médiane ${q(0.5).toFixed(1)}, p10 ${q(0.1).toFixed(1)}, p90 ${q(0.9).toFixed(1)}, max ${iv[iv.length - 1]!.toFixed(1)}, part au-delà de 5 min ${(iv.filter((v) => v > 5).length / iv.length * 100).toFixed(0)} %`);
  expect(biomes.size).toBeGreaterThan(4); expect(q(0.9)).toBeLessThan(2);
});
