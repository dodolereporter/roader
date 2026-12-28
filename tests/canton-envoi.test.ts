/** Un canton bâti par le Worker et reçu par le jeu répond exactement comme un canton bâti sur place. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { deballer, decoderAtlas, emballer, epavesDe, litsDe, MondeGen } from '@roader/world/gen';

const octets = new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))), neuf = () => new MondeGen({ atlas: decoderAtlas(octets) });
const A = neuf(), B = neuf(), L: [number, number][] = [[103, -56]]; for (let j = -90; j < 90 && L.length < 14; j += 13) for (let i = -90; i < 90 && L.length < 14; i += 17) if (A.atlas.rang(i, j) !== 'aucun') L.push([i, j]);
const T = { bati: [] as number[], terrain: [] as number[], recu: [] as number[] }, chrono = <V>(l: number[], f: () => V): V => { const t = performance.now(), v = f(); l.push(performance.now() - t); return v; };

test('routes, lieux, bacs, ponts et index : mêmes nombres au bit près', () => {
  let nLits = 0; for (const [i, j] of L) {
    const e = structuredClone(emballer(A, i, j)), a = A.canton(i, j); const b = chrono(T.recu, () => deballer(B.R, e)); B.R.recevoir(b);
    expect(B.R.vu(i, j)).toBe(b); expect(b.routes).toEqual(a.routes); expect(b.lieux).toEqual(a.lieux); expect(b.plats).toEqual(a.plats); expect(b.bacs).toEqual(a.bacs); expect(b.carrefour).toEqual(a.carrefour); expect(b.index).toEqual(a.index); expect(b.pole).toEqual({ ...a.pole, nom: a.pole.nom }); expect(b.sig).toEqual(a.sig); expect(b.noeud).toEqual(a.noeud);
    { const c = A.atlas.centre(i, j); for (let k = 0; k < 80; k++) { const x = c[0] + ((k * 53) % 97 - 48) * 26, z = c[1] + ((k * 31) % 89 - 44) * 28; expect(b.T.nat(x, z)).toBe(a.T.nat(x, z)); } }
    if (a.lieux.some((l) => l.genre === 'garage')) { expect(e.ponts).toEqual(A.decor(i, j).ponts); expect(e.epaves).toEqual(epavesDe(A.decor(i, j))); }
    expect(e.lits).toEqual(litsDe(A.decor(i, j))); nLits += e.lits.length;
    for (let k = 0; k < 60; k++) { const q = a.routes.length ? a.routes[k % a.routes.length]!.samples[(k * 37) % a.routes[k % a.routes.length]!.samples.length]! : a.pole, x = q.x + ((k * 7) % 23) - 11, z = q.z + ((k * 11) % 19) - 9; if (A.coordsCanton(x, z).join() !== `${i},${j}`) continue;
      expect(B.ground(x, z)).toEqual(A.ground(x, z)); expect(B.nearestRoad(x, z)?.sample).toEqual(A.nearestRoad(x, z)?.sample); }
  } expect(nLits).toBeGreaterThan(0);
}, 120_000);
test('l’eau se lit sans bâtir le canton', () => {
  const C = neuf(); for (const [i, j] of L) { const c = A.atlas.centre(i, j); for (const [u, v] of [[0, 0], [300, -200], [-450, 380]] as const) expect(C.eau(c[0] + u, c[1] + v)).toEqual(A.eau(c[0] + u, c[1] + v)); }
  expect(C.R.charge.cantons).toBe(0); expect(C.R.charge.routes).toBe(0);
  const D = neuf(); for (const [i, j] of L) { chrono(T.terrain, () => D.R.socle(i, j)); chrono(T.bati, () => D.canton(i, j)); } const m = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return `médiane ${s[s.length >> 1]!.toFixed(1)}, pire ${s[s.length - 1]!.toFixed(1)}`; }; console.log(`ms : bâti sur place ${m(T.bati)} ; terrain nu ${m(T.terrain)} ; reçu ${m(T.recu)}`);
}, 120_000);
