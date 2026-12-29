/** Voûte, lambris, trottoirs, lampes et têtes maçonnées des tunnels du continent. Faces tournées vers l'intérieur. */
import { lampe } from '../world/lampes.ts';
import { fbm } from '@roader/world/noise';
import type { Panneau } from './sol.ts';
import { enfoncement, galeries, hauteurVoute, NAISSANCE, profil, rangs, RETRAIT, tetesDans, TROTTOIR, type Galerie, type MondeGen } from '@roader/world/gen';
import { type Geometrie, type Skin, type V3 } from '../world/geometrie.ts';
import type { Glow } from '../world/routes.ts';

const ENDUIT: Skin = { l: 7, c: [0.33, 0.31, 0.27], r: 0.95, s: 3.4 }, LAMBRIS: Skin = { l: 7, c: [0.5, 0.45, 0.33], r: 0.6, s: 2.2 }, DALLE: Skin = { l: 7, c: [0.34, 0.33, 0.31], r: 0.92, s: 1.8 }, ROCHE: Skin = { l: 8, c: [0.24, 0.22, 0.19], r: 1, s: 3.4 };
type Bande = { p: [number, number][]; /** normale de chaque sommet dans la section */ n: [number, number][]; k: Skin; rocher?: boolean };
function bandes(half: number, brut: boolean): Bande[] {
  const P = profil(half), x = half + RETRAIT, L = P.length, nor = ([a, b]: [number, number], droit: boolean): [number, number] => { const v = droit ? 0 : (NAISSANCE - b) / 2.75 ** 2, u = -a / x ** 2, l = Math.hypot(u, v); return [u / l, v / l]; }, e = half - 0.12;
  const mur = (p: [number, number][], k: Skin): Bande => ({ p, n: p.map((q) => nor(q, q[1] <= NAISSANCE)), k, rocher: brut });
  return [...(brut ? [mur(P, ROCHE)] : [mur(P.slice(0, 2), LAMBRIS), mur(P.slice(1, L - 1), ENDUIT), mur(P.slice(L - 2), LAMBRIS)]), ...[1, -1].flatMap((s): Bande[] => [{ p: [[e * s, -0.35], [e * s, TROTTOIR]], n: [[-s, 0], [-s, 0]], k: DALLE }, { p: [[e * s, TROTTOIR], [(x + 0.35) * s, TROTTOIR + 0.02]], n: [[0, 1], [0, 1]], k: DALLE }])];
}
/** Ajoute à `b` les tronçons dont le milieu est dans la zone. Coordonnées du monde ramenées à l'origine (ox, oz). */
export function tunnels(b: Geometrie, m: MondeGen, x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, fin: boolean, glows: Glow[]): Panneau[] { const plaques: Panneau[] = [];
  for (const r of m.routesDans(x0, z0, x1, z1)) for (const g of galeries(r)) { const R = rangs(g), S = r.samples, B = bandes(r.half, g.brut); let debut = -1; const ici = (i: number) => { const a = S[R[i]!]!, c = S[R[i + 1]!]!, x = (a.x + c.x) / 2, z = (a.z + c.z) / 2; return x >= x0 && x < x1 && z >= z0 && z < z1; };
    for (let i = 0; i < R.length; i++) { const oui = i + 1 < R.length && ici(i); if (oui && debut < 0) debut = i; if (!oui && debut >= 0) { nappe(b, g, R.slice(debut, i + 1), B, ox, oz); dehors(b, m, g, R.slice(debut, i + 1), ox, oz); debut = -1; } }
    if (fin) for (let k = g.de + 3, v = 0; k < g.a - 1; k += g.brut ? 14 : 7, v++) { const q = S[k]!; if (q.x < x0 || q.x >= x1 || q.z < z0 || q.z >= z1) continue; const o = (v & 1 ? 1 : -1) * (r.half > 6 ? r.half * 0.5 : r.half - 0.5), y = Math.min(4.75, hauteurVoute(r.half, Math.abs(o) + 0.2) - 0.2); b.at(q.x - ox + q.tz * o, q.y, q.z - oz - q.tx * o, Math.atan2(q.tx, q.tz)); b.box(0, y, 0, 0.3, 0.12, 1.5, { l: -1, c: [0.12, 0.12, 0.12], r: 0.6, g: 4.5 }); b.box(0, y - 0.05, 0, 0.2, 0.05, 1.3, { l: -1, c: [1, 0.55, 0.2], g: 3 }); b.box(0, y + 0.12, 0, 0.05, hauteurVoute(r.half, Math.abs(o)) - y, 0.05, { l: -1, c: [0.12, 0.12, 0.12], r: 0.6, g: 4.5 }); glows.push(lampe('lampadaire_sodium', b.ox, q.y + y - 0.3, b.oz, { always: true, galerie: [r.half * 2 + 2, 14, 5] })); } }
  for (const { g, q, sens } of tetesDans(m, x0, z0, x1, z1)) { b.at(q.x - ox, q.y, q.z - oz, Math.atan2(q.tx * sens, q.tz * sens)); tete(b, g.route.half, g.brut); if (fin && !g.brut) { const z = -1.3 - 0.16 - 0.12; plaques.push({ x: q.x - ox + q.tx * sens * z, y: q.y + 6.72, z: q.z - oz + q.tz * sens * z, yaw: Math.atan2(q.tx * sens, q.tz * sens), w: 2.7, h: 0.8, text: 'TUNNEL', sub: `${g.route.label} · ${Math.round((g.a - g.de) / 5) * 10} m`, bg: '#1d3f7a', fg: '#f4f1e6' }); } }
  return plaques;
}
function nappe(b: Geometrie, g: Galerie, R: number[], B: Bande[], ox: number, oz: number) {
  const S = g.route.samples; for (const { p, n, k, rocher } of B) { const b0 = b.pos.length / 3, N = p.length, long = [0]; for (let j = 1; j < N; j++) long.push(long[j - 1]! + Math.hypot(p[j]![0] - p[j - 1]![0], p[j]![1] - p[j - 1]![1]));
    for (const i of R) { const q = S[i]!, ind = 3.5 + enfoncement(g, i); p.forEach(([u, v], j) => { const [a, c] = n[j]!, creux = rocher && i > g.de && i < g.a && j > 0 && j < N - 1 ? (fbm(q.s / 3.1 + j * 7, j * 0.9 + g.de, 3, 91) - 0.25) * 0.9 : 0, w = u - a * Math.max(0, creux), h = v - c * Math.max(0, creux); b.pos.push(q.x - ox + q.tz * w, q.y + h, q.z - oz - q.tx * w); b.nor.push(q.tz * a, c, -q.tx * a); b.uv.push(q.s / k.s!, long[j]! / k.s!); const t = rocher ? 0.9 + 0.2 * fbm(q.s / 5, j, 2, 17) : 1; b.tint.push(k.c[0] * t, k.c[1] * t, k.c[2] * t); b.data.push(k.l, k.r!, 0, ind); }); }
    const f = (a: number, c: number, d: number) => { const X = (i: number, e: number) => b.pos[i * 3 + e]!, U = [0, 1, 2].map((e) => X(c, e) - X(a, e)), V = [0, 1, 2].map((e) => X(d, e) - X(a, e)), s = (U[1]! * V[2]! - U[2]! * V[1]!) * b.nor[a * 3]! + (U[2]! * V[0]! - U[0]! * V[2]!) * b.nor[a * 3 + 1]! + (U[0]! * V[1]! - U[1]! * V[0]!) * b.nor[a * 3 + 2]!; if (s > 0) b.idx.push(a, c, d); else b.idx.push(a, d, c); };
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < N - 1; j++) { const a = b0 + i * N + j; f(a, a + 1, a + N); f(a + N + 1, a + N, a + 1); } }
}
/** Là où le versant est entaillé contre la galerie, son dos de béton se voit : murs et dalle, tournés vers l'extérieur. */
function dehors(b: Geometrie, m: MondeGen, g: Galerie, R: number[], ox: number, oz: number) {
  const S = g.route.samples, x = g.route.half + RETRAIT + 0.5, k: Skin = { l: 7, c: [0.36, 0.34, 0.31], r: 0.95, s: 2.6 }, nu = R.map((i) => { const q = S[i]!; return [-1, 1].map((s) => [1, 0.45].some((f) => m.ground(q.x + q.tz * x * f * s, q.z - q.tx * x * f * s).y < q.y + hauteurVoute(g.route.half, (x - 0.5) * f) + 0.5)); }); b.at(0, 0, 0);
  for (let i = 0; i < R.length - 1; i++) [-1, 1].forEach((s, e) => { if (!nu[i]![e] && !nu[i + 1]![e]) return; const a = S[R[i]!]!, c = S[R[i + 1]!]!, P = (q: typeof a, u: number, v: number): V3 => [q.x - ox + q.tz * u * s, q.y + v, q.z - oz - q.tx * u * s]; b.poly([P(a, x, -1.5), P(c, x, -1.5), P(c, x, 6), P(a, x, 6)], [a.tz * s, 0, -a.tx * s], k); b.poly([P(a, x, 6), P(c, x, 6), P(c, 0, 6.15), P(a, 0, 6.15)], [0, 1, 0], k); });
}
/** Tête maçonnée, repère local : z vers l'intérieur. Murs en aile, bandeau, claveaux ; sobre et sans bandeau sur une piste. */
function tete(b: Geometrie, half: number, brut: boolean) {
  const P = profil(half), Z = -1.3, x = half + RETRAIT, W = x + 3.1, H = 7.7, st: Skin = { l: 8, c: brut ? [0.29, 0.265, 0.225] : [0.36, 0.33, 0.28], r: 1, s: 2.4 }, cap: Skin = { l: 7, c: [0.45, 0.42, 0.36], r: 0.95, s: 2 }, inter: Skin = { ...ENDUIT, g: 3.6 };
  for (const s of [-1, 1]) { b.poly([[s * x, -1.2, Z], [s * W, -1.2, Z], [s * W, H, Z], [s * x, H, Z]], [0, 0, -1], st); b.poly([[s * W, -1.2, Z], [s * W, -1.2, 3.5], [s * W, H, 3.5], [s * W, H, Z]], [s, 0, 0], st); b.poly([[s * (half - 0.12), TROTTOIR, Z - 0.2], [s * (x + 0.3), TROTTOIR, Z - 0.2], [s * (x + 0.3), TROTTOIR, 0.3], [s * (half - 0.12), TROTTOIR, 0.3]], [0, 1, 0], DALLE); b.poly([[s * (half - 0.12), -0.4, Z - 0.2], [s * (half - 0.12), TROTTOIR, Z - 0.2], [s * (half - 0.12), TROTTOIR, 0.3], [s * (half - 0.12), -0.4, 0.3]], [-s, 0, 0], DALLE); b.poly([[s * (half - 0.12), -0.4, Z - 0.2], [s * (x + 0.3), -0.4, Z - 0.2], [s * (x + 0.3), TROTTOIR, Z - 0.2], [s * (half - 0.12), TROTTOIR, Z - 0.2]], [0, 0, -1], DALLE); }
  for (let k = 2; k < P.length - 3; k++) { const p = P[k]!, q = P[k + 1]!; b.poly([[p[0], p[1], Z], [q[0], q[1], Z], [q[0], H, Z], [p[0], H, Z]], [0, 0, -1], st); }
  const e = (v: [number, number]): [number, number] => { if (v[1] <= NAISSANCE) return [v[0] + Math.sign(v[0]) * 0.55, v[1]]; const c = Math.atan2((v[1] - NAISSANCE) / 2.75, v[0] / x); return [v[0] + Math.cos(c) * 0.55, v[1] + Math.sin(c) * 0.55]; };
  for (let k = 0; k < P.length - 1; k++) { const p = P[k]!, q = P[k + 1]!, a = e(p), c = e(q), z = Z - 0.14, t = k % 2 ? 1 : 0.9, sk: Skin = { ...cap, c: [cap.c[0] * t, cap.c[1] * t, cap.c[2] * t] }, V = (u: [number, number], d: number): V3 => [u[0], u[1], d];
    if (!brut) { b.poly([V(p, z), V(q, z), V(c, z), V(a, z)], [0, 0, -1], sk); b.poly([V(a, z), V(c, z), V(c, Z), V(a, Z)], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 2.6, 0], sk); } b.poly([V(p, brut ? Z : z), V(q, brut ? Z : z), V(q, 0.05), V(p, 0.05)], [-(p[0] + q[0]) / 2, 2.6 - (p[1] + q[1]) / 2, 0], inter); }
  b.box(0, H, Z + 0.35, W * 2 + 0.5, 0.35, 1.2, cap); if (brut) return; for (const s of [-1, 1]) b.box(s * (W - 0.1), -1.2, Z - 0.2, 0.9, H + 1.6, 0.9, cap);
}
