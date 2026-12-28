/** Gisements à récolter : mêmes places pour tous, atteignables à pied, hors des murs, de l'eau et des chaussées, à la bonne cadence. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { rng } from '../packages/world/src/noise.ts';
import * as G from '../packages/world/src/gen/index.ts';

const DEPART = [103, -56] as const, LOIN = [[104, -56], [105, -55], [103, -55], [140, -90], [60, -20], [20, 30], [-40, 60], [-80, -30], [0, -100], [90, 40]] as const;
const neuf = () => new G.MondeGen({ atlas: G.decoderAtlas(new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))))) });
let m: G.MondeGen, tous: { c: G.Canton; g: G.GisementDe[] }[];
beforeAll(() => { m = neuf(); const habites = [...LOIN, ...Array.from({ length: 220 }, (_, k) => [(k * 37) % 260 - 130, (k * 61) % 260 - 130] as const)].filter(([i, j]) => { try { return m.canton(i, j).pole.rang !== 'aucun'; } catch { return false; } }).slice(0, 34); tous = [DEPART, ...habites].map(([i, j]) => { const c = m.canton(i, j); return { c, g: G.gisementsDe(m, c) }; }); }, 120000);
describe('gisements', () => {
  it('même graine, mêmes places, quel que soit l’ordre ; numéros uniques', () => {
    const n = neuf(); for (const { c: { i, j } } of [tous[1]!, tous[0]!]) expect(G.gisementsDe(n, n.canton(i, j))).toEqual(tous.find((e) => e.c.i === i && e.c.j === j)!.g);
    for (const { g } of tous) expect(new Set(g.map((e) => e.n)).size).toBe(g.length);
  }, 120000);
  it('chaque place est à sec, hors des murs et du mobilier, à 8 m au moins et 60 m au plus d’une chaussée', () => {
    const fautes: string[] = []; for (const { c, g } of tous) for (const e of g) {
      const r = G.LARGEUR[e.genre], q = m.nearestRoad(e.x, e.z, 64), w = m.eau(e.x, e.z), nom = `${c.id}:${e.n} ${e.genre}`; if (!q || q.dist - q.road.half < 7 || q.dist - q.road.half > 60.5) fautes.push(nom + ' route'); if (w && w.dist < 3) fautes.push(nom + ' eau'); if (Math.abs(m.ground(e.x, e.z).y - e.y) > 0.01) fautes.push(nom + ' sol');
      const s = G.solidesDans(m, e.x - 14, e.z - 14, e.x + 14, e.z + 14); for (let k = 0; k < s.length; k += 7) { const dx = e.x - s[k]!, dz = e.z - s[k + 2]!, a = s[k + 3]!, u = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - s[k + 4]!, v = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - s[k + 6]!; if (s[k + 1]! - s[k + 5]! < e.y + 1.6 && s[k + 1]! + s[k + 5]! > e.y + 0.15 && Math.hypot(Math.max(0, u), Math.max(0, v)) < r * 0.7) { fautes.push(nom + ' mur'); break; } }
    } expect(fautes).toEqual([]);
  }, 120000);
  it('au départ, de quoi commencer à moins de 300 m du garage', () => {
    const { c, g } = tous[0]!, l = c.lieux.find((e) => e.genre === 'garage')!, n = (k: string) => g.filter((e) => e.genre === k && Math.hypot(e.x - l.x, e.z - l.z) < 300).length;
    expect(n('ballots')).toBeGreaterThanOrEqual(1); expect(n('rebuts')).toBeGreaterThanOrEqual(2); expect(n('bois_mort')).toBeGreaterThanOrEqual(1); expect(n('cables')).toBeGreaterThanOrEqual(1);
  });
  it('sur la route : une rencontre toutes les 3 à 5 minutes, à 70 km/h', () => {
    // rencontre : une grappe à moins de 70 m de la chaussée, séparée de la précédente d'au moins 300 m de route
    let km = 0, vues = 0; const genres = new Map<string, number>(); for (const { c, g } of tous) { for (const e of g) genres.set(e.genre, (genres.get(e.genre) ?? 0) + 1);
      for (const r of c.routes) if (r.rang === 'principale') { let der = -1e9; for (const q of r.samples) { { const [i, j] = m.coordsCanton(q.x, q.z); if (i !== c.i || j !== c.j) continue; } km += r.length / r.samples.length / 1000; if (q.s - der > 300 && g.some((e) => (e.x - q.x) ** 2 + (e.z - q.z) ** 2 < 4900)) { vues++; der = q.s; } } } }
    console.log(tous.length, 'cantons', [...new Set(tous.map((e) => e.c.pole.biome))].join(' ')); const min = (km / vues / 70) * 60; console.log(`${vues} rencontres sur ${km.toFixed(0)} km : une toutes les ${min.toFixed(1)} min ; ${[...genres].map(([k, n]) => `${k} ${n}`).join(', ')}`); expect(min).toBeGreaterThan(3); expect(min).toBeLessThan(5);
    const n = [...genres.values()].reduce((x, y) => x + y, 0); expect((genres.get('transfo') ?? 0) / n).toBeLessThan(0.08); expect((genres.get('carcasse') ?? 0) / n).toBeLessThan(0.2);
  }, 240000);
  it('dix trajets au hasard de 25 à 60 km : une trouvaille visible de la route toutes les 3 à 5 minutes en moyenne, jamais un quart d’heure sans rien', () => {
    const r = rng(20261228), bilans: number[] = [], vides: number[] = []; let km = 0, n = 0;
    for (let t = 0; bilans.length < 10 && t < 400; t++) {
      const i = Math.floor(r() * 300 - 150), j = Math.floor(r() * 300 - 150), a = r() * 6.28, l = 4 + r() * 5, P = m.atlas, u = i + Math.round(Math.cos(a) * l), v = j + Math.round(Math.sin(a) * l); if (P.rang(i, j) === 'aucun' || P.rang(u, v) === 'aucun') continue;
      const plan = G.planTrajet(m, [i, j], [u, v]); if (!plan || plan.long > 60000 || plan.long < 25000) continue;
      const vus: { x: number; z: number }[] = [], cl = new Map<string, G.GisementDe[]>(); let d = 0, der = 0, vide = 0; const pts: [number, number][] = []; for (let k = 0; k < plan.etapes.length - 1; k++) pts.push(...(G.tronconTrajet(m, plan, k)?.points ?? []));
      for (let k = 1; k < pts.length; k++) { const [x, z] = pts[k]!, e = Math.hypot(x - pts[k - 1]![0], z - pts[k - 1]![1]); d += Math.min(e, 60); const [ci, cj] = m.coordsCanton(x, z), q = ci + ',' + cj; let g = cl.get(q); if (!g) cl.set(q, g = G.gisementsDe(m, m.canton(ci, cj)));
        for (const f of g) if (Math.hypot(f.x - x, f.z - z) < 65) { if (!vus.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < 150)) { vus.push(f); } vide = Math.max(vide, d - der); der = d; } }
      vide = Math.max(vide, d - der); km += d / 1000; n += vus.length; bilans.push(d / 1000 / Math.max(1, vus.length) / 70 * 60); vides.push(vide / 1000 / 70 * 60);
      if (vides.at(-1)! > 9) console.log(plan.etapes.map((q) => { const c = m.canton(q.i, q.j); return `${q.i},${q.j} ${c.pole.rang} ${c.pole.biome} ${G.gisementsDe(m, c).filter((g) => g.n >= 100).length}/${c.routes.filter((e) => e.rang === 'principale').length} cl${c.routes.find((e) => e.rang === 'principale')?.classe}`; }).join(' | '));
      console.log(`trajet ${bilans.length} : ${(d / 1000).toFixed(0)} km, ${vus.length} trouvailles, une toutes les ${bilans.at(-1)!.toFixed(1)} min, plus long vide ${vides.at(-1)!.toFixed(1)} min`);
    }
    expect(bilans.length).toBe(10); const moy = km / n / 70 * 60; console.log(`dix trajets, ${km.toFixed(0)} km : une toutes les ${moy.toFixed(1)} min`); expect(moy).toBeGreaterThan(3); expect(moy).toBeLessThan(5); expect(Math.max(...vides)).toBeLessThan(15);
  }, 240000);
  it('un canton se calcule en quelques millisecondes une fois son décor bâti', () => { const t: number[] = []; for (const { c } of tous) { m.decor(c.i, c.j); G.gisementsDe(m, c); const a = performance.now(); G.gisementsDe(m, c); t.push(performance.now() - a); } console.log('ms par canton', t.map((v) => v.toFixed(1)).join(' ')); expect(t.sort((a, b) => a - b)[t.length >> 1]!).toBeLessThan(25); }, 60000);
});
