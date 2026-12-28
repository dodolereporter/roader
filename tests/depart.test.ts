/** Le départ préparé à part donne au jeu exactement les cantons, l'aire et les pièces du calcul sur place. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { decoderAtlas, deballer, MondeGen } from '@roader/world/gen';
import { departDe, RAYON_DEPART } from '../packages/world/src/gen/depart.ts';

const octets = new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))));
test('départ : mêmes lieux, routes, places et réserve du bac', () => {
  const p = structuredClone(departDe(octets, 103, -56)), A = new MondeGen({ atlas: decoderAtlas(octets) }), B = new MondeGen({ atlas: decoderAtlas(octets) }), t = performance.now(); for (const e of p.cantons) B.R.recevoir(deballer(B.R, e)); const ms = performance.now() - t;
  expect(p.d).toEqual(structuredClone(A.arrivee(103, -56))); const { x: X, z: Z } = p.d.aire, R = RAYON_DEPART, avant = B.R.charge.routes;
  expect(B.lieuxDans(X - R, Z - R, X + R, Z + R)).toEqual(A.lieuxDans(X - R, Z - R, X + R, Z + R)); expect(B.routesDans(X - R, Z - R, X + R, Z + R)).toEqual(A.routesDans(X - R, Z - R, X + R, Z + R)); expect(B.R.charge.routes).toBe(avant); expect(avant).toBe(0);
  expect(p.cantons[0]!.ponts).toEqual(A.decor(103, -56).ponts); expect(p.reserve?.length).toBeGreaterThan(0); console.log(`${p.cantons.length} cantons, réception ${ms.toFixed(0)} ms, ${(p.cantons.reduce((s, c) => s + c.points.byteLength, 0) / 1e6).toFixed(1)} Mo`);
}, 60_000);
