/**
 * Rochers posés sur le terrain : même semis pour l'image (render/continent) et pour les collisions, même forme que le modèle affiché.
 * Seules opérations permises dans le semis : celles de maths.ts et de noise.ts.
 */
import { hash2, smooth, vnoise } from '../noise.ts';
import { BIOMES, NB } from './biomes.ts';
import { sinCos } from './maths.ts';
import type { MondeGen } from './monde.ts';
import { MATIERES_SOL } from './tuiles.ts';

/** Échelle à partir de laquelle un rocher arrête : en dessous, il dépasse de moins de trente-cinq centimètres et se franchit. */
export const ROCHER_SOLIDE = 0.6;
/** Éperons au pied des pentes raides et grèves des lacs ; aucun sur le sable ni le sel. x, y du centre, z, échelle, lacet, tirage de forme. */
export function rochersDe(m: MondeGen, cx: number, cz: number): number[] {
    const o: number[] = [], n = 18, st = 128 / n, x0 = cx * 128, z0 = cz * 128, W = new Float64Array(NB), b = BIOMES[m.atlas.poids(x0 + 64, z0 + 64, W)]!, R = MATIERES_SOL[b].roche; if (R < 0.15) return o;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = cx * n + i, c = cz * n + j, r = hash2(a, c, m.graine + 301), x = x0 + (i + hash2(a, c, m.graine + 302)) * st, z = z0 + (j + hash2(a, c, m.graine + 303)) * st; if (r > 0.9 * R) continue; const g = m.ground(x, z); if (g.road < 8.5 || g.zone === 2) continue;
      const sx = m.ground(x + 2.5, z).y - m.ground(x - 2.5, z).y, sz = m.ground(x, z + 2.5).y - m.ground(x, z - 2.5).y, sl = Math.sqrt(sx * sx + sz * sz) / 5, e = m.eau(x, z), greve = e !== null && e.dist > -2.5 && e.dist < 7, erratique = b === 'haute' || b === 'toundra' || b === 'canyon' || b === 'volcan' ? 0.045 : 0, p = greve ? (b === 'delta' || b === 'plages' ? 0.03 : 0.3) : Math.max(erratique, smooth(0.62, 1.0, sl) * (1 - smooth(1.1, 1.5, sl)) /* un bloc ne tient pas sur une paroi */ * (g.road < 60 ? 0.9 : 0.35)); if (r > p * R) continue; if (e && e.dist < -2.5) continue;
      if (m.cantonEn(x, z).plats.some((f) => (x - f.x) * (x - f.x) + (z - f.z) * (z - f.z) < (f.r + 3) * (f.r + 3))) continue; if (sl > 1.5) continue; const q = hash2(a, c, 42), s = greve ? 0.3 + hash2(a, c, 41) * 0.8 : Math.min(0.7 + q * q * 2.6, (g.road - 6) * 0.6); o.push(x, g.y - s * Math.max(0.28, 1.1 * sl - 0.2) /* plus enfoncé sur les pentes : sans cela le côté aval pend au-dessus du sol */, z, s, r * 60, hash2(a, c, 43)); }
    return o;
}
/** Largeur de l'arrondi des arêtes, en part du rayon : l'usure de la pierre, et non une cassure de verre. */ const MOUSSE = 0.09;
/** Du centre à la surface dans une direction unitaire, pour chacune des trois formes : l'arrondi est tranché par des plans aux arêtes émoussées, puis bosselé. */
const PLANS = Array.from({ length: 33 }, (_, i) => { const k = Math.floor(i / 11), f = i % 11, h = 1 - (2 * (f + 0.5)) / 11, c = Math.sqrt(1 - h * h), [s, u] = sinCos(f * 2.4 + k); return [u * c, h, s * c, 0.62 + 0.24 * vnoise(f * 3.7, k * 5.1, 5)] as const; });
export function rayonRocher(k: number, x: number, y: number, z: number): number {
  let d = 1; const o = k * 19.3 + 40; for (let f = 0; f < 11; f++) { const [a, b, c, r] = PLANS[k * 11 + f]!, dt = x * a + y * b + z * c; if (dt > 0.05) { const v = r / dt, e = d - v, g = MOUSSE - (e < 0 ? -e : e); d = (e < 0 ? d : v) - (g > 0 ? g * g / (4 * MOUSSE) : 0); } }
  return d * (0.9 + 0.24 * vnoise(x * 2.3 + o, y * 2.3 + z * 1.7 + o, 7) + 0.08 * vnoise(x * 6 + o, y * 6 + z * 5 + o, 8));
}
export const formeRocher = (h: number) => Math.floor(h * 2.999);
const NUAGES: Float32Array[] = [];
/** Points de l'enveloppe d'un rocher, autour de son centre : quatre-vingts directions régulières, à l'échelle et au lacet de l'image. */
export function enveloppeRocher(s: number, yaw: number, h: number): Float32Array {
  const k = formeRocher(h); let P = NUAGES[k]; if (!P) { P = NUAGES[k] = new Float32Array(240); for (let i = 0; i < 80; i++) { const y = 1 - (2 * i + 1) / 80, r = Math.sqrt(1 - y * y), [b, a] = sinCos(i * 2.399963), x = a * r, z = b * r, d = rayonRocher(k, x, y, z); P[i * 3] = x * d * 1.2; P[i * 3 + 1] = y * d; P[i * 3 + 2] = z * d; } }
  const [n, c] = sinCos(yaw), sy = s * (0.7 + h * 0.7), o = new Float32Array(240); for (let i = 0; i < 240; i += 3) { const x = P[i]! * s, z = P[i + 2]! * s; o[i] = x * c + z * n; o[i + 1] = P[i + 1]! * sy; o[i + 2] = z * c - x * n; } return o;
}
