/**
 * Bruit cohérent déterministe. Uniquement + - * / sqrt floor et des opérations entières : le résultat est identique
 * au bit près dans Node, Chrome, Firefox et Safari (Math.sin, exp ou hypot ne le garantissent pas).
 */
export function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Les quatre coins partagent leurs produits : même résultat que quatre appels à hash2, en deux fois moins d'opérations. */
export function vnoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const s = Math.imul(seed, 1274126177), x0 = Math.imul(ix, 374761393), x1 = (x0 + 374761393) | 0, z0 = Math.imul(iz, 668265263), z1 = (z0 + 668265263) | 0, s0 = z0 ^ s, s1 = z1 ^ s;
  let a = x0 ^ s0, b = x1 ^ s0, c = x0 ^ s1, d = x1 ^ s1;
  a = Math.imul(a ^ (a >>> 13), 1103515245); a = Math.imul(a ^ (a >>> 16), 1597334677); a = ((a ^ (a >>> 15)) >>> 0) / 4294967296;
  b = Math.imul(b ^ (b >>> 13), 1103515245); b = Math.imul(b ^ (b >>> 16), 1597334677); b = ((b ^ (b >>> 15)) >>> 0) / 4294967296;
  c = Math.imul(c ^ (c >>> 13), 1103515245); c = Math.imul(c ^ (c >>> 16), 1597334677); c = ((c ^ (c >>> 15)) >>> 0) / 4294967296;
  d = Math.imul(d ^ (d >>> 13), 1103515245); d = Math.imul(d ^ (d >>> 16), 1597334677); d = ((d ^ (d >>> 15)) >>> 0) / 4294967296;
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, z: number, oct: number, seed: number): number {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, z, seed + i * 17); n += a; a *= 0.5;
    const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t;
  }
  return s / n;
}
export function ridged(x: number, z: number, oct: number, seed: number): number {
  let s = 0, a = 0.5, n = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    const r = 1 - Math.abs(vnoise(x, z, seed + i * 31) * 2 - 1), q = r * r * w;
    s += a * q; n += a; a *= 0.5; w = q < 0.5 ? q * 2 : 1;
    const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t;
  }
  return s / n;
}
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Générateur entier pour les tirages reproductibles. */
export function rng(seed: number): () => number {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
