/** Densités de végétation par biome, comptées sur les arbres réellement semés : troncs par hectare au cœur des bois et sur l'ensemble du pays. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import * as G from '../packages/world/src/gen/index.ts';
const m = new G.MondeGen({ atlas: G.decoderAtlas(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))) }), W = new Float64Array(G.NB);
/** Cible au cœur des bois, puis sur l'ensemble du pays. */
const CIBLE: Record<G.Biome, [number, number, number, number]> = { foret: [250, 400, 150, 380], montagne: [180, 300, 90, 280], /* surtout au-dessus de la limite des arbres : couverts clairs et rares */ haute: [15, 260, 1, 190], bocage: [170, 320, 8, 110], plaine: [150, 300, 1, 60], mediterranee: [110, 260, 15, 130], falaises: [70, 220, 1, 60], plages: [110, 280, 8, 140], delta: [90, 260, 5, 110], steppe: [15, 90, 0.3, 25], toundra: [30, 180, 1, 60], volcan: [80, 260, 8, 120], dunes: [0, 0, 0, 3], canyon: [0, 80, 0.1, 15], saline: [0, 0, 0, 1] };
test('densités par biome dans les fourchettes voulues', () => {
  const T = Object.fromEntries(G.BIOMES.map((b) => [b, { n: 0, ha: 0, nb: 0, hb: 0, bu: 0, cantons: 0 }])), faute: string[] = [];
  for (let k = 1; k < 9000; k++) { const i = Math.floor(((k * 0.7548776662) % 1 - 0.5) * 400), j = Math.floor(((k * 0.569840291) % 1 - 0.5) * 400), [x, z] = m.atlas.centre(i, j), d = m.atlas.poids(x, z, W), t = T[G.BIOMES[d]!]!; if (W[d]! < 0.9 || t.cantons >= 5) continue; m.canton(i, j); t.cantons++;
    for (let e = 0; e < 14; e++) { const cx = Math.floor((x + ((e * 0.7548) % 1 - 0.5) * 2600) / 128), cz = Math.floor((z + ((e * 0.5698) % 1 - 0.5) * 2600) / 128); let b = 0; for (let q = 0; q < 16; q++) { const X = cx * 128 + (q % 4) * 32 + 16, Z = cz * 128 + (q >> 2) * 32 + 16; m.atlas.poids(X, Z, W); if (m.ground(X, Z).road > 30 && (m.eau(X, Z)?.dist ?? 99) > 10) b += G.boise(X, Z, m.graine, W) > 0.12 ? 1 : 0; } const A = m.treesIn(cx, cz), a = A.filter((v) => v.kind !== 2).length, ha = 1.6384; t.n += a; t.bu += A.length - a; t.ha += ha; if (b === 16) { t.nb += a; t.hb += ha; } } }
  const L = G.BIOMES.map((b) => { const t = T[b]!, bois = t.hb ? t.nb / t.hb : 0, tout = t.n / t.ha, [a, c, e, f] = CIBLE[b]; if (t.cantons < 3) faute.push(`${b} : ${t.cantons} cantons seulement`); if (t.hb > 3 && (bois < a || bois > c)) faute.push(`${b} : ${bois.toFixed(0)} arbres/ha en bois, voulu ${a} à ${c}`); if (tout < e || tout > f) faute.push(`${b} : ${tout.toFixed(1)} arbres/ha en tout, voulu ${e} à ${f}`); return `${b.padEnd(13)} bois ${bois.toFixed(0).padStart(4)}/ha (${t.hb.toFixed(0)} ha)  pays ${tout.toFixed(1).padStart(6)}/ha  buissons ${(t.bu / t.ha).toFixed(0).padStart(4)}/ha`; });
  console.log(L.join('\n')); expect(faute).toEqual([]);
});
