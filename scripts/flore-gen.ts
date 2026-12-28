/** Densité et composition de la végétation par biome, mesurées sur le semis réel : `tsx scripts/flore-gen.ts [lots]`. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { BIOMES, decoderAtlas, MondeGen, type Biome } from '../packages/world/src/gen/index.ts';
export interface Mesure { biome: Biome; lots: number; mediane: number; haut: number; max: number; bas: number; vides: number; ms: number; especes: [string, number][] }
export function mesurer(m: MondeGen, N = 14): Mesure[] {
  const HA = 128 * 128 / 1e4, W = new Float64Array(BIOMES.length), o: Mesure[] = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = new Map<number, [number, number][]>(); for (let k = 0; k < 400000 && [...L.values()].filter((l) => l.length >= N).length < BIOMES.length; k++) { const x = (r() - 0.5) * 2e6, z = (r() - 0.5) * 2e6, b = m.atlas.poids(x, z, W), l = L.get(b) ?? []; if (l.length >= N || W[b]! < 0.9) continue; if (m.ground(x, z).y < 1 || (m.eau(x, z)?.dist ?? 99) < 0) continue; l.push([x, z]); L.set(b, l); if (k % 50 === 0) m.liberer([[x, z]], 9000); }
  BIOMES.forEach((b, k) => { const a: number[] = [], bas: number[] = [], e = new Map<string, number>(); let ms = 0; for (const [x, z] of L.get(k) ?? []) { m.ground(x, z); m.treesIn(Math.floor(x / 128) + 1, Math.floor(z / 128)); const t = performance.now(), T = m.treesIn(Math.floor(x / 128), Math.floor(z / 128)); ms += performance.now() - t; a.push(T.filter((q) => q.kind !== 2).length / HA); bas.push(T.filter((q) => q.kind === 2).length / HA); for (const q of T) e.set(q.espece, (e.get(q.espece) ?? 0) + 1); }
    const t = a.sort((p, q) => p - q), n = t.length; o.push({ biome: b, lots: n, mediane: t[n >> 1] ?? 0, haut: t[Math.floor(n * 0.85)] ?? 0, max: t[n - 1] ?? 0, bas: bas.sort((p, q) => p - q)[n >> 1] ?? 0, vides: t.filter((v) => v < 1).length, ms: ms / Math.max(1, n), especes: [...e].sort((p, q) => q[1] - p[1]).slice(0, 5) }); });
  return o;
}
if (process.argv[1]?.endsWith('flore-gen.ts')) { const m = new MondeGen({ atlas: decoderAtlas(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))) }); for (const q of mesurer(m, Number(process.argv[2] ?? 14))) console.log(q.biome.padEnd(14), 'arbres/ha médiane', q.mediane.toFixed(0).padStart(4), ' 85 %', q.haut.toFixed(0).padStart(4), ' max', q.max.toFixed(0).padStart(4), ' buissons', q.bas.toFixed(0).padStart(4), ' lots', q.lots, 'nus', q.vides, ' ms', q.ms.toFixed(1), ' ', q.especes.map(([e, n]) => e + ' ' + n).join(', ')); }
