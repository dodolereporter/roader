// Appelé par outils.py : simplifie un maillage avec meshoptimizer (MIT) en gardant ses sommets.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
// MESHOPT_DIR : dossier où meshoptimizer est installé
const req = createRequire(resolve(process.env.MESHOPT_DIR ?? 'travail/humains/outils', 'x.js'));
const { MeshoptSimplifier: S } = await import(pathToFileURL(req.resolve('meshoptimizer')).href);
await S.ready;
const [d, ratios, err] = process.argv.slice(2);
const f = (n, T) => { const b = readFileSync(`${d}/${n}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const p = f('p', Float32Array), u = f('u', Float32Array), i = f('i', Uint32Array);
JSON.parse(ratios).forEach((r, k) => {
  const [o] = S.simplifyWithAttributes(i, p, 3, u, 2, [0.6, 0.6], null, Math.floor(i.length * r / 3) * 3, Number(err) * (k + 1), []);
  writeFileSync(`${d}/o${k}`, new Uint8Array(o.buffer, o.byteOffset, o.byteLength));
});
