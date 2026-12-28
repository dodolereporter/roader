/** Arbres et buissons par hectare, par biome : `node --import tsx outils/densite-arbres.ts`. Sert à régler la densité du continent. */
import { readFileSync } from 'node:fs';
import * as G from '../packages/world/src/gen/index.ts';
import { treesIn } from '../packages/world/src/index.ts';
const g = G as any, m = new g.MondeGen({ graine: 11 }), N = 14, HA = 128 * 128 / 1e4; void readFileSync;
const lots = new Map<string, number[][]>(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, t0 = Date.now();
while (Date.now() - t0 < 45000 && [...lots.values()].filter((l) => l.length >= N).length < 15) {
  const x = (r() - 0.5) * 1.7e6, z = (r() - 0.5) * 1.7e6, w = new Float64Array(g.BIOMES.length), b = g.BIOMES[m.atlas.poids(x, z, w)]; if (Math.max(...w) < 0.9) continue; const l = lots.get(b) ?? []; if (l.length >= N) continue;
  const y = m.ground(x, z); if (typeof y === 'number' ? y < 1 : y?.y < 1) continue; const T = m.treesIn(Math.floor(x / 128), Math.floor(z / 128)); l.push([T.filter((t: any) => t.kind !== 2).length / HA, T.filter((t: any) => t.kind === 2).length / HA]); lots.set(b, l);
}
const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1] ?? 0; for (const [b, l] of lots) console.log(b.padEnd(14), 'arbres/ha', med(l.map((q) => q[0]!)).toFixed(0).padStart(4), ' max', Math.max(...l.map((q) => q[0]!)).toFixed(0).padStart(4), ' buissons/ha', med(l.map((q) => q[1]!)).toFixed(0).padStart(4), ' lots', l.length);
try { const R: number[] = []; for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) R.push((treesIn as any)(i, j).filter((t: any) => t.kind !== 2).length / HA); console.log('Rives (actuel)  médiane', med([...R]).toFixed(0), 'max', Math.max(...R).toFixed(0)); } catch (e) { console.log('Rives', String(e)); }
