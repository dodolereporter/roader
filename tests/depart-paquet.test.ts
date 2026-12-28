/** Le départ envoyé par le serveur doit être celui que le client aurait calculé. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { departDe } from '../packages/world/src/gen/depart.ts';
import { depaqueter, empaqueter } from '../packages/world/src/gen/paquet.ts';

test('le paquet du serveur rend le départ calculé, au bit près', () => {
  const o = new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))), d = departDe(o, 103, -56), p = empaqueter(d, 'a');
  const r = depaqueter(new Uint8Array(p), 'a')!; expect(r).toEqual(d); expect(r.cantons[0]!.points.length).toBeGreaterThan(100);
  expect(depaqueter(p, 'b')).toBeNull(); expect(depaqueter(p.slice(0, p.length - 8), 'a')).toBeNull();
});
