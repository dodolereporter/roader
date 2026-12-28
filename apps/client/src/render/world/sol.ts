/** Maillage d'une tuile de relief. La feuille de 256 m reprend exactement tileMesh de la physique : mêmes points, mêmes triangles. */
import { fbm, FLATS, ground, SEED, smooth } from '@roader/world';

export const LEAF = 256, SEG = 64;
export type Req = { id: number } & ({ t: 'tuile'; size: number; ix: number; iz: number } | { t: 'arbres'; cx: number; cz: number; n: number; /** part des arbres semés, sans buissons, pour un bloc lointain */ part?: number } | { t: 'rochers'; cx: number; cz: number; flats: [number, number, number][] }
  | { t: 'herbe'; cx: number; cz: number; size: number; flats: [number, number, number][]; rocs: [number, number, number][] } | { t: 'lac'; x: number; z: number; w: number; h: number; st: number });
export type Grid = { pos: Float32Array<ArrayBuffer>; nor: Float32Array<ArrayBuffer>; data: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; /** nombre d'indices de surface, hors jupes */ surface: number };
export type Res = { id: number } & (({ t: 'tuile' } & Grid) | { t: 'arbres' | 'rochers' | 'herbe' | 'lac'; d: Float32Array });

/** Revêtement des haltes : positif = pavés du port, négatif = cour stabilisée. */
export function paving(x: number, z: number) {
  for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d > f.r * 1.15) continue; const port = f.id === 'quai' || f.id === 'est', e = d / f.r + (fbm(x / 14, z / 14, 2, SEED + 77) - 0.5) * 0.35; return port ? smooth(1.02, 0.86, e) : -smooth(0.78, 0.5, e); }
  return 0;
}
export function grid(size: number, ix: number, iz: number): Grid {
  const seg = SEG, n = seg + 1, st = size / seg, leaf = size === LEAF, m = n * n, total = m + 4 * n;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), data = new Float32Array(total * 4), zone = new Uint8Array(m);
  const sink = leaf ? 0 : 0.5 + st * 0.14; // au loin la maille grossière passe sous la chaussée
  const w = n + 2, hs = new Float32Array(w * w), e = leaf ? st : Math.min(st, 10);
  if (leaf) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) hs[j * w + i] = ground(ix * size + (i - 1) * st, iz * size + (j - 1) * st).y;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ix * size + i * st, z = iz * size + j * st, g = ground(x, z), k = j * n + i;
    pos[k * 3] = x; pos[k * 3 + 1] = g.y - (!leaf && (g.zone === 1 || g.road < 6 + st) ? sink : 0); pos[k * 3 + 2] = z; zone[k] = g.zone;
    let dx: number, dz: number;
    if (leaf) { const q = (j + 1) * w + i + 1; dx = (hs[q + 1]! - hs[q - 1]!) / (2 * st); dz = (hs[q + w]! - hs[q - w]!) / (2 * st); }
    else { dx = (ground(x + e, z).y - g.y) / e; dz = (ground(x, z + e).y - g.y) / e; }
    const l = 1 / Math.sqrt(dx * dx + dz * dz + 1); nor[k * 3] = -dx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -dz * l;
    // densité du sous-bois, d'après la règle de peuplement des arbres
    const dens = smooth(0.3, 0.62, fbm(x / 170, z / 170, 3, SEED + 63)) * (1 - smooth(400, 445, g.y)) * smooth(1.6, 4, g.y) * smooth(7, 13, g.road) * smooth(0.5, 0.66, l);
    data[k * 4] = dens; data[k * 4 + 1] = Math.min(g.road, 60); data[k * 4 + 2] = paving(x, z); data[k * 4 + 3] = 1;
  }
  const idx: number[] = [];
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    for (const [p, q, r] of [[a, c, b], [b, c, d]] as const) {
      const hi = Math.max(zone[p]!, zone[q]!, zone[r]!); if (leaf && hi === 2 && (zone[p] === 1 || zone[q] === 1 || zone[r] === 1)) continue;
      idx.push(p, q, r);
    }
  }
  const surface = idx.length, skirt = 1.5 + st * 1.1;
  const edge = [(i: number) => i, (i: number) => seg * n + i, (i: number) => i * n, (i: number) => i * n + seg];
  edge.forEach((f, s) => { for (let i = 0; i < n; i++) { const k = f(i), q = m + s * n + i;
    for (let c = 0; c < 3; c++) { pos[q * 3 + c] = pos[k * 3 + c]!; nor[q * 3 + c] = nor[k * 3 + c]!; } pos[q * 3 + 1] = pos[k * 3 + 1]! - skirt; for (let c = 0; c < 4; c++) data[q * 4 + c] = data[k * 4 + c]!;
    if (i) { const a = f(i - 1), b = k, c = q - 1, d = q; if (s === 0 || s === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } } });
  return { pos, nor, data, idx: new Uint32Array(idx), surface };
}
