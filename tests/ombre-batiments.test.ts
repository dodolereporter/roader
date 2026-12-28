/**
 * Le soleil ne traverse pas un bâtiment. La passe d'ombre recule chaque face le long de sa normale (normalBias) et ne dessine pas les faces vues de dos :
 * dans un angle rentrant, deux faces qui s'arrêtent à la même arête s'écartent et laissent un trait de lumière derrière la maison.
 */
import { expect, it } from 'vitest';
import { formerCoque } from '../apps/client/src/render/batiments/coque-geo.ts';
import * as B from '../packages/world/src/batiments/index.ts';
import type { Corps, Plan, Terrain } from '../packages/world/src/batiments/index.ts';
import { rng } from '../packages/world/src/noise.ts';

type V3 = [number, number, number];
/** Réglage de world/index.ts. */
const RECUL = 0.04, TIRS = 400;
const plat: Terrain = { sol: () => 0, route: () => null, eau: () => 999 }, biomes = ['montagne', 'foret', 'mediterranee', 'plaine', 'dunes', 'plages', 'toundra'], usages = ['maison', 'commerce', 'atelier', 'mairie', 'cabane'];
/** Sommets et normales des triangles d'un niveau, en mètres du monde. */
function faces(P: Plan, k: 0 | 1 | 2) { const G = formerCoque(P), I = G.n.flatMap((n) => [...n[k]!]), p = new Float64Array(I.length * 3), n = new Float64Array(I.length * 3), o = [P.cadre.x, P.corps[0]!.y, P.cadre.z]; I.forEach((v, i) => { for (let a = 0; a < 3; a++) { p[i * 3 + a] = G.pos[v * 3 + a]! + o[a]!; n[i * 3 + a] = G.nor[v * 4 + a]! / 127; } }); 
  const b = new Float64Array(I.length / 3 * 4); /* boule de chaque triangle : écarte vite les plus éloignés du rayon */ for (let i = 0, j = 0; i < p.length; i += 9, j += 4) { for (let a = 0; a < 3; a++) b[j + a] = (p[i + a]! + p[i + 3 + a]! + p[i + 6 + a]!) / 3; for (let v = 0; v < 9; v += 3) b[j + 3] = Math.max(b[j + 3]!, Math.hypot(p[i + v]! - b[j]!, p[i + v + 1]! - b[j + 1]!, p[i + v + 2]! - b[j + 2]!)); b[j + 3] = (b[j + 3]! + RECUL + 0.001) ** 2; } return { p, n, b }; }
/** Une face tournée vers le soleil, une fois reculée, arrête-t-elle le rayon ? */
function abrite({ p, n, b }: ReturnType<typeof faces>, o: V3, d: V3): boolean {
  const q = new Float64Array(9);
  for (let i = 0, j = 0; i < p.length; i += 9, j += 4) {
    const ex = b[j]! - o[0], ey = b[j + 1]! - o[1], ez = b[j + 2]! - o[2], t = ex * d[0] + ey * d[1] + ez * d[2]; if (ex * ex + ey * ey + ez * ez - t * t > b[j + 3]!) continue;
    for (let k = 0; k < 9; k += 3) { const nx = n[i + k]!, ny = n[i + k + 1]!, nz = n[i + k + 2]!, l = nx * d[0] + ny * d[1] + nz * d[2], r = RECUL * Math.sqrt(Math.max(0, 1 - l * l)); q[k] = p[i + k]! - nx * r; q[k + 1] = p[i + k + 1]! - ny * r; q[k + 2] = p[i + k + 2]! - nz * r; }
    const ux = q[3]! - q[0]!, uy = q[4]! - q[1]!, uz = q[5]! - q[2]!, vx = q[6]! - q[0]!, vy = q[7]! - q[1]!, vz = q[8]! - q[2]!, hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, a = ux * hx + uy * hy + uz * hz; if (a < 1e-9) continue; // vue de dos : écartée
    const sx = o[0] - q[0]!, sy = o[1] - q[1]!, sz = o[2] - q[2]!, u = (sx * hx + sy * hy + sz * hz) / a; if (u < -1e-4 || u > 1.0001) continue; const cx = sy * uz - sz * uy, cy = sz * ux - sx * uz, cz = sx * uy - sy * ux, v = (d[0] * cx + d[1] * cy + d[2] * cz) / a; if (v < -1e-4 || u + v > 1.0001) continue; if ((vx * cx + vy * cy + vz * cz) / a > 0) return true;
  } return false;
}
const local = (c: Corps, x: number, z: number): [number, number] => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), a = x - c.x, b = z - c.z; return [a * k - b * s, a * s + b * k]; };
/** Le point est-il dans la partie pleine d'un corps : au cœur s'il est fermé, dans l'épaisseur du mur et loin des percements si l'on y entre ? */
function dedans(P: Plan, x: number, y: number, z: number): boolean {
  return P.corps.some((c) => { const [a, b] = local(c, x, z), H = c.niveaux.reduce((s, e) => s + e, 0), v = y - c.y, ex = c.w / 2 - Math.abs(a), ez = c.d / 2 - Math.abs(b); if (v < 0.1 || v > H - 0.05) return false; if (!c.visitable) return ex > 0.52 && ez > 0.52;
    if (ex < 0.06 || ez < 0.06 || Math.min(ex, ez) > c.ep - 0.06) return false; const i = ez < ex ? (b < 0 ? 0 : 2) : a > 0 ? 1 : 3, u = i === 0 ? a : i === 1 ? b : i === 2 ? -a : -b; return !c.facades[i]!.ouvertures.some((o) => Math.abs(u - o.u) < o.w / 2 + 0.12 && v > o.v - 0.12 && v < o.v + o.h + 0.12); });
}
/** Rayons visés sur les arêtes, là où une fente s'ouvrirait. */
function fuites(P: Plan, k: 0 | 1 | 2, r: () => number, essais: number): string[] {
  const T = faces(P, k), F: string[] = [], nt = T.p.length / 9; let tires = 0;
  for (let t = 0; t < essais * 60 && tires < essais; t++) { const i = Math.floor(r() * nt) * 9, a = Math.floor(r() * 3) * 3, b = (a + 3) % 9, m = r(), g = r() * 6.2832, e = 0.12 + r() * 0.9, d: V3 = [Math.cos(g) * Math.cos(e), Math.sin(e), Math.sin(g) * Math.cos(e)], j = () => (r() - 0.5) * 0.09, q: V3 = [0, 1, 2].map((s) => T.p[i + a + s]! * (1 - m) + T.p[i + b + s]! * m + j()) as V3, l = 0.1 + r() * 2.4, o: V3 = [q[0] - d[0] * l, q[1] - d[1] * l, q[2] - d[2] * l];
    if (!dedans(P, ...o)) continue; tires++; if (!abrite(T, o, d)) F.push(q.map((v) => v.toFixed(2)).join(' ') + ' soleil ' + d.map((v) => v.toFixed(2)).join(' ')); }
  if (tires < essais / 2) F.push(`trop peu de rayons : ${tires}`); return F;
}
const verifier = (nom: string, P: Plan, g: number, F: string[]) => { for (const k of [0, 1, 2] as const) { const f = fuites(P, k, rng(g * 7 + k), TIRS); if (f.length) F.push(`${nom} niveau ${k} (${P.corps.map((c) => c.toit.genre + (c.visitable ? ' ouvert' : '')).join(', ')}) : ${f.length} sur ${TIRS}, ${f[0]}`); } };
it('aucun rayon ne traverse une maison, quelles que soient sa forme et sa toiture', () => { const F: string[] = [], vus = new Set<string>(); for (let g = 0; g < 54; g++) { const P = B.planMaison({ id: 'm' + g, x: 0, z: 0, yaw: 0, w: 9 + (g % 4), d: 8 + (g % 3), etages: 1 + (g % 3), hRdc: 3 + (g % 2) * 0.5, hEtage: 2.95, biome: biomes[g % 7]!, graine: g * 17, usage: usages[Math.floor(g / 9) % 5]!, variante: (g % 9) + 32 * (g % 8) + 256 * (g % 6), ...(g % 9 === 4 ? { enseigne: 'Boulangerie' } : {}) }, plat); for (const c of P.corps) vus.add(c.toit.genre + (c.visitable ? '+' : '')); verifier('maison ' + g, P, g, F); }
  if (F.length) console.log(F.length + ' défauts\n' + F.slice(0, 30).join('\n')); console.log([...vus].join(' ')); expect(F).toEqual([]); }, 150_000);
it('ni un garage, un motel, une halle ou un bâtiment repère', () => { const F: string[] = [];
  for (const genre of ['garage', 'motel', 'poste', 'hangar', 'abri', 'port', 'oasis', 'col'] as const) for (let g = 0; g < 6; g++) B.planSite({ id: 's' + g, genre, biome: biomes[g % 7]!, graine: g * 31 + 5, variante: g, x: 0, y: 0, z: 0, lx: 0, lz: 1, dx: 1, dz: 0, allee: { x: 0, y: 0, z: -9, tx: 1, tz: 0 } } as never, plat).forEach((P, k) => { if (P.corps.length) verifier(`${genre} ${g}.${k}`, P, g, F); });
  for (let g = 0; g < 28; g++) { const P = B.planMaison({ id: 'r' + g, x: 0, z: 0, yaw: 0, w: g % 2 ? 5 : 11, d: g % 2 ? 5 : 14, etages: 1, hRdc: g % 2 ? 14 : 8, hEtage: 2.95, biome: biomes[g % 7]!, graine: g * 13, usage: ['eglise', 'tour', 'eglise', 'phare'][g % 4]!, tour: g % 2 === 1, variante: g }, plat); verifier('repère ' + g, P, g, F); }
  if (F.length) console.log(F.length + ' défauts\n' + F.slice(0, 30).join('\n')); expect(F).toEqual([]); }, 150_000);
