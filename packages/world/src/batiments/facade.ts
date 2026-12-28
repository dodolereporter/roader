/** Du corps de bâtiment à ses menuiseries : repères de façade, percements, collisions. */
import { existe, PI, sinCos } from './outils.ts';
import type { Corps, Objet, Ouverture, Porte, Solide } from './types.ts';

export interface Repere { /** milieu du pied de façade */ x: number; z: number; /** normale sortante */ nx: number; nz: number; /** droite, vue de dehors */ rx: number; rz: number; l: number; yaw: number }
/** Façade i d'un corps, dans le monde : 0 rue (-z), 1 (+x), 2 fond (+z), 3 (-x). */
export function repere(c: Pick<Corps, 'x' | 'z' | 'yaw' | 'w' | 'd'>, i: number): Repere {
  const [s, k] = sinCos(c.yaw), lx = [0, c.w / 2, 0, -c.w / 2][i]!, lz = [-c.d / 2, 0, c.d / 2, 0][i]!, n = [[0, -1], [1, 0], [0, 1], [-1, 0]][i]!, nx = n[0]! * k + n[1]! * s, nz = -n[0]! * s + n[1]! * k;
  return { x: c.x + lx * k + lz * s, z: c.z - lx * s + lz * k, nx, nz, rx: -nz, rz: nx, l: i % 2 ? c.d : c.w, yaw: c.yaw + [PI, PI / 2, 0, -PI / 2][i]! };
}
export const hauteurs = (c: Corps) => { const o = [0]; for (const h of c.niveaux) o.push(o[o.length - 1]! + h); return o; };
/** Menuiseries, volets et balcons d'un corps. */
export function menuiseries(c: Corps): Objet[] {
  const o: Objet[] = []; c.facades.forEach((f, i) => { if (f.mitoyen) return; const q = repere(c, i), pose = (m: string, u: number, v: number, x: Partial<Objet> = {}) => { if (existe(m)) o.push({ modele: m, x: q.x + q.rx * u, y: c.y + v, z: q.z + q.rz * u, yaw: q.yaw, usure: c.usure, ...x }); };
    for (const e of f.ouvertures) { if (e.modele) pose(e.modele, e.u, e.v, { ...(e.teinte ? { teinte: e.teinte } : {}), ...(e.etire ? { ech: [1, e.etire, 1] as [number, number, number] } : {}) }); if (e.volets) for (const s of [-1, 1]) pose(e.volets, e.u + s * (e.w / 2 + e.w * 0.25 + 0.03), e.v, { ech: [e.w * 0.5 / 0.5 * 0.98, e.h / 1.35, 1], ...(e.teinteVolets ? { teinte: e.teinteVolets } : {}) }); if (e.balcon) pose(e.balcon, e.u, e.v - 0.02); if (e.jardiniere) pose('jardiniere', e.u, e.v - 0.04); } });
  return o;
}
export const franchissable = (e: Ouverture) => e.genre !== 'fenetre';
/** Collisions : un bloc plein, ou des pans de murs qui laissent les portes ouvertes si l'on peut entrer. */
export function solidesCorps(c: Corps): Solide[] {
  const H = hauteurs(c), h = H[H.length - 1]!, [s, k] = sinCos(c.yaw), bloc = (x: number, y0: number, z: number, w: number, haut: number, d: number, genre: Solide['genre'] = 'mur'): Solide => ({ x: c.x + x * k + z * s, y: y0 + haut / 2, z: c.z - x * s + z * k, hx: w / 2, hy: haut / 2, hz: d / 2, yaw: c.yaw, genre }), toit = c.toit.genre === 'terrasse' ? 0.4 : c.toit.h * 0.55;
  if (!c.visitable) return [bloc(0, c.bas, 0, c.w, c.y - c.bas + h + toit, c.d)]; const o = [bloc(0, c.bas, 0, c.w, c.y - c.bas, c.d, 'sol'), bloc(0, c.y + h, 0, c.w, Math.max(0.3, toit), c.d)];
  c.facades.forEach((f, i) => { const L = i % 2 ? c.d : c.w, pan = (u0: number, u1: number, v0: number, v1: number) => { if (u1 - u0 < 0.02 || v1 - v0 < 0.02) return; const m = (u0 + u1) / 2, l = u1 - u0, t = c.ep / 2; const [x, z, w, d] = [[m, -c.d / 2 + t, l, c.ep], [c.w / 2 - t, m, c.ep, l], [-m, c.d / 2 - t, l, c.ep], [-c.w / 2 + t, -m, c.ep, l]][i] as [number, number, number, number]; o.push(bloc(x, c.y + v0, z, w, v1 - v0, d)); };
    for (let n = 0; n < c.niveaux.length; n++) { const v0 = H[n]!, v1 = H[n + 1]!, P = f.ouvertures.filter((e) => franchissable(e) && e.v >= v0 - 0.1 && e.v < v1 - 0.5).sort((a, b) => a.u - b.u); let u = -L / 2; for (const e of P) { pan(u, e.u - e.w / 2, v0, v1); pan(e.u - e.w / 2, e.u + e.w / 2, e.v + e.h, v1); u = e.u + e.w / 2; } pan(u, L / 2, v0, v1); } });
  for (let n = 1; n < c.niveaux.length; n++) { const T = c.tremies.find((t) => t.niveau === n), y = c.y + H[n]! - 0.24; if (!T) { o.push(bloc(0, y, 0, c.w, 0.24, c.d, 'sol')); continue; } const W = c.w / 2, D = c.d / 2; for (const [x0, z0, x1, z1] of [[-W, -D, W, T.z0], [-W, T.z1, W, D], [-W, T.z0, T.x0, T.z1], [T.x1, T.z0, W, T.z1]] as const) if (x1 - x0 > 0.05 && z1 - z0 > 0.05) o.push(bloc((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.24, z1 - z0, 'sol')); }
  for (const q of c.cloisons) { const L = Math.max(Math.abs(q.x1 - q.x0), Math.abs(q.z1 - q.z0)), dx = (q.x1 - q.x0) / L, dz = (q.z1 - q.z0) / L, v0 = H[q.niveau]!, hh = c.niveaux[q.niveau]!, pan = (a: number, b: number, y0: number, y1: number) => { if (b - a > 0.02) o.push(bloc(q.x0 + dx * (a + b) / 2, c.y + y0, q.z0 + dz * (a + b) / 2, dx ? b - a : 0.12, y1 - y0, dx ? 0.12 : b - a)); }; let u = 0; for (const p of [...q.portes].sort((a, b) => a.t - b.t)) { pan(u, p.t - p.w / 2, v0, v0 + hh); pan(p.t - p.w / 2, p.t + p.w / 2, v0 + 2.12, v0 + hh); u = p.t + p.w / 2; } pan(u, L, v0, v0 + hh); }
  return o;
}
export function portesCorps(c: Corps): Porte[] { return c.facades.flatMap((f, i) => { const q = repere(c, i); return f.ouvertures.filter((e) => franchissable(e) && e.v < 0.5).map((e) => ({ x: q.x + q.rx * e.u, y: c.y + e.v, z: q.z + q.rz * e.u, fx: q.nx, fz: q.nz, w: e.w, h: e.h })); }); }
