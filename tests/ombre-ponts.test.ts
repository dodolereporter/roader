/**
 * Le soleil ne traverse pas un pont. La passe d'ombre ne dessine que les faces tournées vers le soleil et les recule le long de leur normale (normalBias) :
 * une sous-face n'arrête rien, et deux faces bord à bord s'écartent. Les rayons visent les bords de chaussée, de trottoir et de tablier, là où une fente s'ouvre.
 */
import { expect, it } from 'vitest';
import { rng } from '../packages/world/src/noise.ts';
import type { Ouvrage } from '../packages/world/src/gen/index.ts';

(globalThis as { __PONTS_TOUS__?: boolean }).__PONTS_TOUS__ = true; // les genres encore coupés sont contrôlés aussi
const { ponts } = await import('../apps/client/src/render/continent/ponts.ts'), { Geometrie } = await import('../apps/client/src/render/world/geometrie.ts'), { axeDe } = await import('../packages/world/src/gen/index.ts');
type V3 = [number, number, number];
/** Réglage de world/index.ts. */
const RECUL = 0.04, TIRS = 500, EP: Record<string, number> = { pierre: 1.1, ponceau: 0.6, beton: 0.85, superieur: 0.85, viaduc: 1.6, chaussee: 0.95, treillis: 0.9, bois: 0.6 }, PAS: Record<string, number> = { pierre: 12, ponceau: 0, beton: 24, superieur: 18, viaduc: 44, chaussee: 24, treillis: 36, bois: 8 };
/** Pont d'essai : arc de rayon r, pente p. */
function pont(genre: string, L: number, half: number, H: number, r: number, p: number, x0 = 1000): Ouvrage {
  const en = (s: number) => { const a = s / r; return { x: x0 + r * (1 - Math.cos(a)), y: 50 + p * s, z: 2000 + r * Math.sin(a), tx: Math.sin(a), tz: Math.cos(a) }; }, axe = []; for (let s = 0; s <= L; s += 8) axe.push(en(s)); const ep = EP[genre]!, pas = PAS[genre]!, n = pas ? Math.max(1, Math.floor(L / pas + 0.5)) : 1, piles = [];
  for (let k = 1; k < n; k++) { const q = en((L * k) / n); piles.push({ x: q.x, z: q.z, y0: q.y - H - 1.5, y1: q.y - ep - 0.35, yaw: Math.atan2(q.tx, q.tz), w: half * (genre === 'pierre' ? 2 : 1.15), d: genre === 'pierre' ? 2.4 : 1.3, role: 'pile' }); }
  return { id: `ouvrage:e:${genre}:0`, genre, nom: null, repere: false, biome: 'foret', route: 'e', de: 0, a: L / 2, axe, longueur: L, largeur: half * 2 + 2.6, gabarit: genre === 'treillis' && L > 60 ? 5.8 : null, hauteur: H, tirant: null, materiau: 'beton', epaisseur: ep, piles, culees: [{ ...en(0), sol: en(0).y - 2 }, { ...en(L), sol: en(L).y - 2 }], tetes: [], eclairage: [], fenetres: [], cote: 0, murs: [] } as unknown as Ouvrage;
}
function fuites(o: Ouvrage, mode: 'haut' | 'bas' | 'loin', r: () => number): string[] {
  const b = new Geometrie(), m = { cantonsDans: () => [{ i: 0, j: 0 }], ouvrages: () => [o] } as never, c = o.axe[0]!; for (const f of mode === 'haut' ? ['corps', 'peau'] as const : [mode === 'bas' ? 'corps' : 'loin'] as const) ponts(b, m, c.x - 900, c.z - 900, c.x + 900, c.z + 900, c.x, c.z, f, mode === 'bas');
  expect(b.pos.every(Number.isFinite)).toBe(true); const A = axeDe(o), W = o.largeur / 2, half = W - 1.3, F: string[] = [], I = b.idx; let tires = 0;
  const arrete = (q: V3, d: V3): boolean => { for (let i = 0; i < I.length; i += 3) { const P: number[] = []; const v0 = I[i]! * 3; const gx = b.pos[v0]! - q[0], gz = b.pos[v0 + 2]! - q[2]; if (gx * gx + gz * gz > 900) continue; let face = 0; for (let k = 0; k < 3; k++) { const v = I[i + k]! * 3, nx = b.nor[v]!, ny = b.nor[v + 1]!, nz = b.nor[v + 2]!, l = nx * d[0] + ny * d[1] + nz * d[2], e = RECUL * Math.sqrt(Math.max(0, 1 - l * l)); face += l; P.push(b.pos[v]! - nx * e, b.pos[v + 1]! - ny * e, b.pos[v + 2]! - nz * e); } if (face <= 0) continue;
      const u: V3 = [P[3]! - P[0]!, P[4]! - P[1]!, P[5]! - P[2]!], v: V3 = [P[6]! - P[0]!, P[7]! - P[1]!, P[8]! - P[2]!], h: V3 = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], a = u[0] * h[0] + u[1] * h[1] + u[2] * h[2]; if (Math.abs(a) < 1e-9) continue; const s: V3 = [q[0] - P[0]!, q[1] - P[1]!, q[2] - P[2]!], x = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / a; if (x < -1e-4 || x > 1.0001) continue;
      const c: V3 = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]], y = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / a; if (y < -1e-4 || x + y > 1.0001) continue; if ((v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) / a > 0) return true; } return false; };
  for (let t = 0; t < TIRS * 20 && tires < TIRS; t++) {
    const s = 2.5 + r() * (A.long - 5), bord = [half, half + 0.2, half + 0.95, W - 0.3, half - 0.4, 0][Math.floor(r() * 6)]!, lat = (r() < 0.5 ? 1 : -1) * (bord + (r() - 0.5) * 0.3), g = r() * 6.2832, e = 0.35 + r() * 0.9, d: V3 = [Math.cos(g) * Math.cos(e), Math.sin(e), Math.sin(g) * Math.cos(e)], q = A.en(s), bas = o.epaisseur + 0.45, l = bas / d[1];
    const cible: V3 = [q.x + q.tz * lat - c.x, q.y, q.z - q.tx * lat - c.z], O: V3 = [cible[0] - d[0] * l, cible[1] - bas, cible[2] - d[2] * l], so = A.s(O[0] + c.x, O[2] + c.z), z = A.en(so), lo = (O[0] + c.x - z.x) * z.tz - (O[2] + c.z - z.z) * z.tx; if (Math.abs(lo) > W - 0.15 || so < 1.5 || so > A.long - 1.5) continue;
    tires++; if (!arrete(O, d)) F.push(`s ${s.toFixed(1)} à ${lat.toFixed(2)} m de l'axe (bord ${half}), soleil à ${((e * 180) / Math.PI).toFixed(0)}°`);
  }
  if (tires < TIRS / 2) F.push(`trop peu de rayons : ${tires}`); return F;
}
for (const genre of Object.keys(EP)) it(`aucun rayon ne traverse le tablier : ${genre}`, () => {
  const D: string[] = []; for (const [L, half, H, r, p] of [[56, 3.2, 9, 1e6, 0], [72, 4, 14, 90, 0.05]] as const) for (const mode of ['haut', 'bas', 'loin'] as const) { const f = fuites(pont(genre, genre === 'ponceau' ? 24 : L, half, genre === 'ponceau' ? 4 : H, r, p), mode, rng(L + mode.length)); if (f.length) D.push(`${mode}, longueur ${L} : ${f.length} rayons, ${f.slice(0, 3).join(' ; ')}`); }
  if (D.length) console.log(genre + '\n' + D.join('\n')); expect(D).toEqual([]);
}, 60_000);
