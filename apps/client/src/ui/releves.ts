/** Tracés simplifiés des liaisons du continent (releves.bin) : écriture, lecture. Points tous les 8 m, à 40 m du vrai tracé au plus. */
export interface AtlasRelie { h: number; classe(i: number, j: number, d: 0 | 1): number; centre(i: number, j: number): readonly number[] }
export const ECART = 40, GRAIN = 8;
/** Toutes les liaisons, dans l'ordre du fichier : canton, puis est ou nord. */
export function liaisons(A: AtlasRelie) { const l: [number, number, 0 | 1][] = []; for (let j = -A.h; j < A.h; j++) for (let i = -A.h; i < A.h; i++) for (const d of [0, 1] as const) if (A.classe(i, j, d)) l.push([i, j, d]); return l; }
/** Garde les points qui s'écartent de la corde de plus de `ECART` : x, z, x, z… */
export function simplifier(s: readonly { x: number; z: number }[], e = ECART): number[] {
  const g = new Set([0, s.length - 1]), file: [number, number][] = [[0, s.length - 1]];
  while (file.length) { const [a, b] = file.pop()!, A = s[a]!, B = s[b]!, dx = B.x - A.x, dz = B.z - A.z, q = dx * dx + dz * dz || 1; let w = e, k = -1; for (let i = a + 1; i < b; i++) { const t = Math.max(0, Math.min(1, ((s[i]!.x - A.x) * dx + (s[i]!.z - A.z) * dz) / q)), d = Math.hypot(s[i]!.x - A.x - t * dx, s[i]!.z - A.z - t * dz); if (d > w) { w = d; k = i; } } if (k > 0) { g.add(k); file.push([a, k], [k, b]); } }
  return [...g].sort((a, b) => a - b).flatMap((k) => [Math.round(s[k]!.x), Math.round(s[k]!.z)]);
}
/** Par liaison : nombre de points, puis chaque point en pas de 8 m depuis le centre du canton. Sans tracé : la droite entre les centres. */
export function coderReleves(A: AtlasRelie, l: (number[] | null)[]): Uint8Array {
  const L = liaisons(A), P = L.map(([i, j, d], k) => l[k] ?? [...A.centre(i, j), ...A.centre(d ? i : i + 1, d ? j + 1 : j)]), N = P.reduce((s, p) => s + p.length, 0), b = new Uint8Array(4 + L.length + N * 2), v = new DataView(b.buffer); v.setUint32(0, L.length); let q = 4;
  P.forEach((p, k) => { const c = A.centre(L[k]![0], L[k]![1]); b[q++] = p.length / 2; for (let e = 0; e < p.length; e++) { v.setInt16(q, Math.round((p[e]! - c[e & 1]!) / GRAIN)); q += 2; } }); return b;
}
/** Points de chaque liaison à la suite, et début de chacune ; null si le fichier ne correspond pas à l'atlas. */
export function lireReleves(A: AtlasRelie, b: Uint8Array): { pts: Float32Array; debut: Uint32Array } | null {
  const L = liaisons(A), v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.length < 4 || v.getUint32(0) !== L.length) return null; const debut = new Uint32Array(L.length + 1), pts = new Float32Array((b.length - 4 - L.length) / 2); let q = 4, n = 0;
  for (let k = 0; k < L.length; k++) { const c = A.centre(L[k]![0], L[k]![1]); debut[k] = n; for (let e = b[q++]! * 2, a = 0; a < e; a++, q += 2) pts[n++] = v.getInt16(q) * GRAIN + c[a & 1]!; } debut[L.length] = n; return { pts, debut };
}
