/** Nage : positions des mains et des pieds dans le repère du tronc (dehors, vers la tête, vers le ventre), en longueurs de bras ou de jambe. */
import { borne, doux, type V } from './math.ts';

type Tab = readonly (readonly [number, number, number, number])[];
/** Courbe fermée passant par des clés [instant, x, y, z]. */
function suivre(T: Tab, u: number): V {
  const n = T.length, t = ((u % 1) + 1) % 1; let i = n - 1; for (let k = 0; k < n; k++) if (T[k]![0] <= t) i = k; const a = T[i]!, b = T[(i + 1) % n]!, z = T[(i + n - 1) % n]!, y = T[(i + 2) % n]!, h = (((b[0] - a[0]) % 1) + 1) % 1 || 1, f = (((t - a[0]) % 1) + 1) % 1 / h, hz = (((a[0] - z[0]) % 1) + 1) % 1 || 1, hy = (((y[0] - b[0]) % 1) + 1) % 1 || 1, f2 = f * f, f3 = f2 * f;
  return [1, 2, 3].map((k) => { const ma = ((b[k]! - z[k]!) / (h + hz)) * h, mb = ((y[k]! - a[k]!) / (h + hy)) * h; return a[k]! * (2 * f3 - 3 * f2 + 1) + ma * (f3 - 2 * f2 + f) + b[k]! * (3 * f2 - 2 * f3) + mb * (f3 - f2); }) as V;
}
// brasse : glissée bras tendus, écartement, rappel sous la poitrine ; les talons remontent puis poussent en cercle
const BRAS: Tab = [[0, 0.07, 0.96, 0.02], [0.14, 0.09, 0.96, 0.03], [0.32, 0.58, 0.68, 0.14], [0.45, 0.55, 0.22, 0.34], [0.56, 0.16, 0.12, 0.38], [0.7, 0.03, 0.5, 0.24], [0.86, 0.05, 0.92, 0.06]];
const JAMBES: Tab = [[0, 0.05, -0.97, 0], [0.4, 0.05, -0.96, 0.02], [0.54, 0.1, -0.74, -0.18], [0.66, 0.22, -0.5, -0.22], [0.76, 0.42, -0.62, -0.06], [0.88, 0.24, -0.9, 0.02]];
export interface Style { place: number; brasse: number; crawl: number }
export const style = (v: number, vy: number): Style => { const t = Math.hypot(v, vy), c = doux(1.35, 1.65, v), b = doux(0.05, 0.95, t) * (1 - c); return { place: 1 - c - b, brasse: b, crawl: c }; };
export interface PoseNage { mains: [V, V]; pieds: [V, V]; /** pointe de pied tendue, 0 à 1 */ pointe: [number, number]; /** coude haut, crawl seulement */ coude: number; roulis: number; tangue: number; tete: number; leve: number }
/** `p` : phase de nage, 0 à 1 ; `t` : temps, pour le surplace. */
export function poseNage(s: Style, p: number, t: number): PoseNage {
  const r = { mains: [], pieds: [], pointe: [] } as unknown as PoseNage;
  for (const g of [0, 1]) {
    const q = t * 3.4 + g * 0.5, mp: V = [0.5 + 0.2 * Math.sin(q), -0.4 + 0.05 * Math.cos(q * 2), 0.42 + 0.1 * Math.cos(q)], k = t * 5.2 + g * Math.PI, pp: V = [0.2 + 0.1 * Math.cos(k), -0.78 + 0.1 * Math.sin(k), 0.14 + 0.17 * Math.cos(k)];
    const a = 2 * Math.PI * (p + g * 0.5), sn = Math.sin(a), mc: V = [0.08 + 0.24 * Math.max(0, -sn), 0.16 + 0.78 * Math.cos(a), sn > 0 ? 0.52 * sn : 0.36 * sn], f = Math.sin(2 * Math.PI * p * 3 + g * Math.PI), pc: V = [0.04, -0.96, 0.15 * f];
    const mb = suivre(BRAS, p), pb = suivre(JAMBES, p), mel = (x: V, y: V, z: V): V => [0, 1, 2].map((i) => x[i]! * s.place + y[i]! * s.brasse + z[i]! * s.crawl) as V;
    r.mains[g] = mel(mp, mb, mc); r.pieds[g] = mel(pp, pb, pc); r.pointe[g] = s.place * 0.45 + s.brasse * (1 - 0.85 * doux(0.5, 0.64, p) * (1 - doux(0.8, 0.95, p))) + s.crawl;
  }
  const res = doux(0.3, 0.5, p) * (1 - doux(0.6, 0.85, p)); // la brasse soulève le buste pour respirer
  r.coude = s.crawl; r.roulis = s.crawl * 0.5 * Math.sin(2 * Math.PI * p) ; r.tangue = -s.brasse * res * 0.3; r.leve = s.brasse * res * 0.07 + s.place * 0.015 * Math.sin(t * 3.4); r.tete = borne(s.brasse * (0.85 + res * 0.15) + s.place + s.crawl * 0.72); return r;
}
/** Inclinaison du corps, 0 debout, π/2 à plat sur le ventre, davantage en piquant. */
export const inclinaison = (s: Style, v: number, vy: number, fond: number) => { const a = 0.14 * s.place + 1.28 * s.brasse + 1.42 * s.crawl; return a + fond * (1 - s.place) * borne(Math.PI / 2 - Math.atan2(vy, Math.max(v, 0.25)) - a, -1.15, 1.15); };
