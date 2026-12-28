/** Encres de la carte : une seule palette pour Rives (fil principal) et le continent (Worker). */
export const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);
const TINTS: [number, number[]][] = [[0, [218, 222, 184]], [60, [211, 217, 176]], [160, [226, 219, 179]], [300, [224, 203, 160]], [460, [213, 186, 150]], [640, [240, 233, 220]]];
const LAKE: [number, number[]][] = [[-42, [82, 158, 165]], [-14, [116, 184, 186]], [0, [164, 210, 205]]];
export function tint(h: number): number[] {
  const t = h < 0 ? LAKE : TINTS;
  for (let i = 1; i < t.length; i++) if (h <= t[i]![0]) return mix(t[i - 1]![1], t[i]![1], Math.max(0, (h - t[i - 1]![0]) / (t[i]![0] - t[i - 1]![0])));
  return t[t.length - 1]![1];
}
