import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { modeleDe } from '@roader/content';
import { forceCadrans, lueurCadrans } from '../apps/client/src/render/entities/cadrans.ts';

type V = [number, number, number];
interface Vue { byteOffset?: number; byteStride?: number }
interface Acces { bufferView: number; byteOffset?: number; componentType: number; count: number }
interface Glb { nodes: { name: string; mesh?: number; translation?: V }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number; NORMAL: number } }[] }[]; accessors: Acces[]; bufferViews: Vue[] }
/** Points et normales répartis sur la planche de bord d'un modèle, vers l'avant = +z comme dans le jeu. */
function planche(fichier: string): { p: V; n: V }[] {
  const b = readFileSync(fileURLToPath(new URL('../apps/client/public/models/' + fichier, import.meta.url))), l = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + l)) as Glb, bin = b.subarray(28 + l), o: { p: V; n: V }[] = [];
  const nd = g.nodes.find((q) => q.name === 'tableau_de_bord')!, t = nd.translation ?? [0, 0, 0], debut = (a: Acces) => (g.bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const lit = (i: number, k: number, d: number) => { const a = g.accessors[i]!; return bin.readFloatLE(debut(a) + k * (g.bufferViews[a.bufferView]!.byteStride ?? 12) + d * 4); };
  for (const p of g.meshes[nd.mesh!]!.primitives) {
    const a = g.accessors[p.indices]!, ix = (k: number) => a.componentType === 5125 ? bin.readUInt32LE(debut(a) + k * 4) : bin.readUInt16LE(debut(a) + k * 2);
    for (let k = 0; k < a.count; k += 3) for (let u = 0; u <= 4; u++) for (let v = 0; u + v <= 4; v++) {
      const w = [u / 4, v / 4, 1 - (u + v) / 4], m = (i: number, d: number) => w.reduce((s, x, j) => s + x * lit(i, ix(k + j), d), 0), { POSITION: P, NORMAL: N } = p.attributes;
      o.push({ p: [m(P, 0) + t[0], m(P, 1) + t[1], -m(P, 2) - t[2]], n: [m(N, 0), m(N, 1), -m(N, 2)] });
    }
  }
  return o;
}
const recu = (L: V, p: V, n?: V) => { const d = [L[0] - p[0], L[1] - p[1], L[2] - p[2]], r2 = d.reduce((s, x) => s + x * x, 0); return (n ? Math.max(0, d.reduce((s, x, i) => s + x * n[i]!, 0) / Math.sqrt(r2)) : 1) / r2; };

describe('lueur des cadrans', () => {
  const V: [string, string, V][] = [['fourgon', 'vehicules.glb', [-0.4136, 1.2, 0.62]], ...(['mini', 'camion', 'sport', 'bus', 'pickup'] as const).map((k): [string, string, V] => [k, `garage/${k}.glb`, modeleDe(k)!.volant as unknown as V])];
  it.each(V)('%s : la planche luit sans brûler, les mains se voient, les manches restent discrètes', (nom, fichier, volant) => {
    const L = lueurCadrans(volant), force = (r: number) => r * forceCadrans(nom), planchePire = planche(fichier).reduce((m, q) => Math.max(m, recu(L, q.p, q.n)), 0);
    const main = recu(L, [volant[0] - 0.19, volant[1] + 0.09, volant[2] - 0.02]), manche = recu(L, [volant[0] - 0.25, volant[1] - 0.1, volant[2] - 0.25]);
    expect(force(planchePire)).toBeGreaterThan(1); expect(force(planchePire)).toBeLessThan(9); expect(force(main)).toBeGreaterThan(1.2); expect(manche).toBeLessThan(main / 2);
  });
});
