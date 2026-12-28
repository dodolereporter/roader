/**
 * Treillis déformé du continent. Sa topologie est une grille, sa géométrie ne l'est pas : une grande dérive le tourne et
 * l'étire sur des dizaines de kilomètres, puis chaque coin est déplacé. Rien n'est donc aligné sur les axes du monde.
 * Un « canton » est une maille : un quadrilatère convexe d'environ 4 km de côté, unité de génération du détail.
 */
import { hash2, vnoise } from '../noise.ts';
import { R } from './biomes.ts';

const ONDE = 60000 / R, DERIVE = 10000;
export type P2 = [number, number];
export class Treillis {
  readonly seed: number; private recents: { i: number; j: number; q: [P2, P2, P2, P2] }[] = [];
  constructor(seed: number) { this.seed = seed; }
  base(i: number, j: number): P2 { const s = this.seed; return [i * R + (vnoise(i / ONDE, j / ONDE, s + 21) - 0.5) * 2 * DERIVE, j * R + (vnoise(i / ONDE, j / ONDE, s + 23) - 0.5) * 2 * DERIVE]; }
  /** Coin de canton. */
  coin(i: number, j: number): P2 { const b = this.base(i, j), s = this.seed; b[0] += (hash2(i, j, s + 25) - 0.5) * 1100; b[1] += (hash2(i, j, s + 26) - 0.5) * 1100; return b; }
  /** Nœud de drainage, perturbé indépendamment des cantons. */
  noeud(i: number, j: number): P2 { const b = this.base(i, j), s = this.seed; b[0] += (hash2(i, j, s + 27) - 0.5) * 2500; b[1] += (hash2(i, j, s + 28) - 0.5) * 2500; return b; }
  /** Quatre coins d'un canton, dans l'ordre (0,0) (1,0) (1,1) (0,1). */
  quad(i: number, j: number): [P2, P2, P2, P2] { return [this.coin(i, j), this.coin(i + 1, j), this.coin(i + 1, j + 1), this.coin(i, j + 1)]; }
  /** Canton contenant un point. */
  canton(x: number, z: number): [number, number] {
    // les cantons pavent le plan sans se recouvrir : franchement à l'intérieur de l'un des derniers trouvés, la réponse est la même que par la recherche complète
    for (let k = 0; k < this.recents.length; k++) { const r = this.recents[k]!; if (dansQuad(r.q, x, z) > 0.01) { if (k) { this.recents[k] = this.recents[0]!; this.recents[0] = r; } return [r.i, r.j]; } }
    let u = x / R, v = z / R; for (let k = 0; k < 14; k++) { const b = this.base(u, v); u += (x - b[0]) / R * 0.8; v += (z - b[1]) / R * 0.8; }
    const i = Math.floor(u), j = Math.floor(v); let bi = i, bj = j, bm = -Infinity;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const m = dansQuad(this.quad(i + a, j + b), x, z); if (m > bm) { bm = m; bi = i + a; bj = j + b; } }
    this.recents.unshift({ i: bi, j: bj, q: this.quad(bi, bj) }); if (this.recents.length > 6) this.recents.pop(); return [bi, bj];
  }
}
/** Plus petite distance signée aux côtés d'un quadrilatère convexe : positive à l'intérieur. */
export function dansQuad(q: P2[], x: number, z: number): number {
  let m = Infinity;
  for (let k = 0; k < 4; k++) { const a = q[k]!, b = q[(k + 1) & 3]!, dx = b[0] - a[0], dz = b[1] - a[1], d = (dx * (z - a[1]) - dz * (x - a[0])) / Math.sqrt(dx * dx + dz * dz); if (d < m) m = d; }
  return m;
}
/** Point de coordonnées (s, t) dans [0, 1]² d'un quadrilatère. */
export const bilin = (q: P2[], s: number, t: number): P2 => [0, 1].map((e) => (q[0]![e]! * (1 - s) + q[1]![e]! * s) * (1 - t) + (q[3]![e]! * (1 - s) + q[2]![e]! * s) * t) as P2;
