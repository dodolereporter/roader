/**
 * Couche 1, calcul global sur la grille carrée de l'atlas : océan, chaînes, distance à la mer, pluie portée par le vent d'ouest et
 * arrêtée par les chaînes, chaleur selon la latitude et l'altitude, puis biome dominant, régularisé en grandes provinces.
 */
import { clamp, fbm, smooth, vnoise } from '../noise.ts';
import { indice, NB, R } from './biomes.ts';

/** Altitude relative (0..1) sous laquelle s'étend la mer. */
export const SEUIL_MER = 0.2;
export interface Champs { alt: Uint8Array; chaud: Uint8Array; humide: Uint8Array; biome: Uint8Array; /** chaîne 0..1, transitoire */ mont: Float64Array; /** distance à la mer en mailles, transitoire */ dm: Float64Array }
const q8 = (v: number) => Math.floor(clamp(v, 0, 1) * 255 + 0.5);
function crete(x: number, z: number, s: number, long: number, large: number): number { const n = vnoise((x * 0.53 + z * 0.848) / long, (z * 0.53 - x * 0.848) / large, s); return 1 - Math.abs(2 * n - 1); }

export function champsContinent(seed: number, n: number): Champs {
  const m = n + 1, M = m * m, h = Math.floor(n / 2), demi = n * R / 2, s = seed, alt = new Uint8Array(M), chaud = new Uint8Array(M), humide = new Uint8Array(M), biome = new Uint8Array(M), mont = new Float64Array(M), feu = new Float64Array(M), dm = new Float64Array(M).fill(1e6), sm = SEUIL_MER * 255;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const k = j * m + i, x = (i - h) * R, z = (j - h) * R, ux = x / demi, uz = z / demi, e = Math.sqrt(Math.sqrt(ux * ux * ux * ux + uz * uz * uz * uz));
    const bord = 1 - smooth(0.76, 0.96, e + (fbm(x / 170000, z / 170000, 4, s + 97) - 0.5) * 0.85), large = 1 - smooth(0.85, 0.95, e + (fbm(x / 90000, z / 90000, 3, s + 99) - 0.5) * 0.16), sol = clamp((fbm(x / 240000, z / 240000, 2, s + 101) * 0.45 + fbm(x / 82000, z / 82000, 4, s + 103) * 0.55 - 0.5) * 2.3 + 0.52, 0, 1);
    const wx = x + (fbm(x / 170000, z / 170000, 2, s + 107) - 0.5) * 230000, wz = z + (fbm(x / 170000, z / 170000, 2, s + 109) - 0.5) * 230000;
    const c = crete(wx, wz, s + 113, 420000, 128000), ch = smooth(0.66, 0.97, c) * smooth(0.3, 0.56, vnoise(x / 260000, z / 260000, s + 127) * 0.6 + 0.4 * sol) * bord;
    const a = i < 3 || j < 3 || i > n - 3 || j > n - 3 ? 0 : clamp((sol * 0.72 + 0.1) * bord + ch * 0.45, 0, 1) * large;
    alt[k] = q8(a); mont[k] = a > SEUIL_MER ? ch * smooth(0.22, 0.4, a) : 0; // une chaîne s'abaisse avant la côte
    feu[k] = smooth(0.9, 0.975, crete(wx * 0.8 + 311000, wz * 0.8 - 97000, s + 131, 380000, 150000)) * smooth(0.52, 0.64, fbm(x / 150000, z / 150000, 2, s + 137));
  }
  // distance à la mer, en deux passes
  for (let k = 0; k < M; k++) if (alt[k]! < sm) dm[k] = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i; if (i) dm[k] = Math.min(dm[k]!, dm[k - 1]! + 1); if (j) dm[k] = Math.min(dm[k]!, dm[k - m]! + 1, i ? dm[k - m - 1]! + 1.414 : 1e6, i < n ? dm[k - m + 1]! + 1.414 : 1e6); }
  for (let j = n; j >= 0; j--) for (let i = n; i >= 0; i--) { const k = j * m + i; if (i < n) dm[k] = Math.min(dm[k]!, dm[k + 1]! + 1); if (j < n) dm[k] = Math.min(dm[k]!, dm[k + m]! + 1, i < n ? dm[k + m + 1]! + 1.414 : 1e6, i ? dm[k + m - 1]! + 1.414 : 1e6); }
  // pluie : l'air vient de l'ouest-sud-ouest, se charge en mer, se vide sur les terres et surtout sur les chaînes
  let air = new Float64Array(M);
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const k = j * m + i, a = i ? air[k - 1]! * 0.62 + air[j ? k - 1 - m : k - 1]! * 0.38 : 1; air[k] = dm[k] === 0 ? a + (1 - a) * 0.2 : Math.max(0, a - 0.0055 - a * mont[k]! * 0.13) + 0.0018; }
  for (let p = 0; p < 4; p++) { const o = air.slice(); for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const k = j * m + i; o[k] = (air[k]! * 2 + air[k - 1]! + air[k + 1]! + air[k - m]! + air[k + m]!) / 6; } air = o; }
  const cote = (k: number) => 1 - smooth(1, 14, dm[k]!);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const k = j * m + i, x = (i - h) * R, z = (j - h) * R, br = (l: number, g: number) => (fbm(x / l, z / l, 2, s + g) - 0.5) * 2;
    const T = clamp(0.55 - z / demi * 0.4 + br(230000, 211) * 0.34 - mont[k]! * 0.3, 0, 1), H = clamp(air[k]! * 0.78 + cote(k) * 0.14 + br(200000, 307) * 0.36 + 0.06, 0, 1); chaud[k] = q8(T); humide[k] = q8(H); if (dm[k] === 0) continue;
    const M0 = mont[k]!, d = dm[k]!, g = br(130000, 401), c = br(110000, 409); let b: number;
    if (M0 > 0.56 && d > 5) b = indice('haute'); else if (feu[k]! > 0.45 && d > 2) b = indice('volcan'); else if (M0 > 0.2 && !(H < 0.18 && T > 0.42)) b = indice('montagne');
    else if (T < 0.27) b = indice('toundra'); else if (d < 4.2) b = T > 0.5 && H < 0.86 && c > -0.22 ? indice('mediterranee') : c > 0.02 ? indice('falaises') : indice('plages');
    else if (H < 0.235 && T > 0.4) b = M0 > 0.2 || g > 0.12 ? indice('canyon') : g < -0.42 ? indice('saline') : indice('dunes'); else if (H < 0.33 && T > 0.34) b = indice('steppe');
    else if (H > 0.66 || (H > 0.48 && c > 0.12)) b = indice('foret'); else b = g > -0.12 ? indice('bocage') : indice('plaine'); biome[k] = b;
  }
  // provinces : vote des voisins, puis absorption des taches trop petites pour être lues comme un pays
  const vote = new Float64Array(NB), VOISINS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
  for (let p = 0; p < 3; p++) { const o = biome.slice(); for (let j = 2; j < m - 2; j++) for (let i = 2; i < m - 2; i++) { const k = j * m + i; if (dm[k] === 0) continue; vote.fill(0); vote[biome[k]!]! += 1.6; for (const [a, b] of VOISINS) { const q = k + b * m + a; if (dm[q]! > 0) vote[biome[q]!]!++; } let w = biome[k]!; for (let e = 0; e < NB; e++) if (vote[e]! > vote[w]!) w = e; o[k] = w; } biome.set(o); }
  const MINI = new Array<number>(NB).fill(110); for (const [b, v] of [['volcan', 26], ['saline', 34], ['mediterranee', 24], ['falaises', 24], ['plages', 24], ['haute', 60]] as const) MINI[indice(b)] = v;
  for (let tour = 0; tour < 3; tour++) { const vu = new Uint8Array(M); for (let k0 = 0; k0 < M; k0++) { if (vu[k0] || dm[k0] === 0) continue; const b = biome[k0]!, l = [k0]; vu[k0] = 1; vote.fill(0); for (let q = 0; q < l.length; q++) { const k = l[q]!; for (const e of [1, -1, m, -m]) { const w = k + e; if (dm[w] === 0) continue; if (biome[w] === b) { if (!vu[w]) { vu[w] = 1; l.push(w); } } else vote[biome[w]!]!++; } }
    if (l.length >= MINI[b]!) continue; let w = -1; for (let e = 0; e < NB; e++) if (vote[e]! > (w < 0 ? 0 : vote[w]!)) w = e; if (w >= 0) for (const k of l) biome[k] = w; } }
  // en mer, le biome de la côte la plus proche se prolonge : le rivage garde son caractère
  for (let p = 0; p < 6; p++) { const o = biome.slice(); for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const k = j * m + i; if (dm[k]! > 0) continue; vote.fill(0); let t = 0; for (const [a, b] of VOISINS.slice(0, 8)) { const q = k + b * m + a; if (dm[q]! > 0 || dm[q]! < 0) { vote[biome[q]!]!++; t++; } } if (!t) continue; let w = 0; for (let e = 0; e < NB; e++) if (vote[e]! > vote[w]!) w = e; o[k] = w; dm[k] = -1 - p; } biome.set(o); for (let k = 0; k < M; k++) if (dm[k]! < 0) dm[k] = -1; }
  for (let k = 0; k < M; k++) if (dm[k]! <= 0) { if (dm[k] === 0) biome[k] = indice('plages'); dm[k] = 0; }
  return { alt, chaud, humide, biome, mont, dm };
}
