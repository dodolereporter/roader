/** Petite forge géométrique : données brutes en repère de jeu (x droite, y haut, z devant), un groupe par matériau nommé. */
import type { Vec3 } from '@roader/content';

export interface Grp { mat: string; pos: number[]; nor: number[]; uv: number[]; idx: number[]; /** ombre de contact par sommet, 0 à 1 */ ao?: number[]; /** arête exposée puis salissure, par sommet, 0 à 1 */ us?: number[] }
/** Pièce : géométrie relative à son pivot, pivot exprimé dans le repère du module (ou de l'objet). */
export interface Piece { groups: Grp[]; pivot: Vec3 }
export const grp = (mat: string): Grp => ({ mat, pos: [], nor: [], uv: [], idx: [] });
export const piece = (groups: Grp[], pivot: Vec3 = [0, 0, 0]): Piece => ({ groups, pivot });
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const norm = (x: number, y: number, z: number): Vec3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** Remet chaque triangle dans le sens attendu par Babylon, d'après ses normales. */
export function orient(g: Grp): Grp {
  const { pos: p, nor: n, idx: q } = g;
  for (let i = 0; i < q.length; i += 3) {
    const a = q[i]! * 3, b = q[i + 1]! * 3, c = q[i + 2]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const d = (uy * vz - uz * vy) * (n[a]! + n[b]! + n[c]!) + (uz * vx - ux * vz) * (n[a + 1]! + n[b + 1]! + n[c + 1]!) + (ux * vy - uy * vx) * (n[a + 2]! + n[b + 2]! + n[c + 2]!);
    if (d > 0) { const t = q[i + 1]!; q[i + 1] = q[i + 2]!; q[i + 2] = t; }
  }
  return g;
}
/** Normales douces, cassées au-delà de l'angle donné. */
export function crease(g: Grp, deg = 38): Grp {
  const lim = Math.cos(deg * Math.PI / 180), P: number[] = [], U: number[] = [], I: number[] = [], fn: Vec3[] = [], at = new Map<string, number[]>(), hasUv = g.uv.length > 0;
  for (let i = 0; i < g.idx.length; i += 3) {
    const v = [g.idx[i]! * 3, g.idx[i + 1]! * 3, g.idx[i + 2]! * 3], [a, b, c] = v as [number, number, number], p = g.pos;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; if (Math.hypot(cx, cy, cz) < 1e-12) continue;
    const f = fn.length; fn.push([cx, cy, cz]);
    for (const w of v) {
      const k = `${Math.round(p[w]! * 5000)},${Math.round(p[w + 1]! * 5000)},${Math.round(p[w + 2]! * 5000)}`; let l = at.get(k); if (!l) at.set(k, l = []); l.push(f);
      I.push(P.length / 3); P.push(p[w]!, p[w + 1]!, p[w + 2]!); if (hasUv) U.push(g.uv[w / 3 * 2]!, g.uv[w / 3 * 2 + 1]!);
    }
  }
  const unit = fn.map((f) => norm(...f)), N: number[] = [];
  for (let i = 0; i < I.length; i++) {
    const f = Math.floor(i / 3), u = unit[f]!, k = `${Math.round(P[i * 3]! * 5000)},${Math.round(P[i * 3 + 1]! * 5000)},${Math.round(P[i * 3 + 2]! * 5000)}`;
    let x = 0, y = 0, z = 0; for (const o of at.get(k)!) { const w = unit[o]!, r = fn[o]!; if (w[0] * u[0] + w[1] * u[1] + w[2] * u[2] >= lim) { x += r[0]; y += r[1]; z += r[2]; } }
    N.push(...norm(x, y, z));
  }
  return { mat: g.mat, pos: P, nor: N, uv: U, idx: I };
}
export type Xf = { p?: Vec3; r?: Vec3; s?: Vec3 | number };
/** Transforme une copie : échelle, puis rotations x, y, z (radians, sens main gauche), puis translation. */
export function xf(g: Grp, t: Xf): Grp {
  const s = typeof t.s === 'number' ? [t.s, t.s, t.s] as Vec3 : t.s ?? [1, 1, 1], [rx, ry, rz] = t.r ?? [0, 0, 0], o = t.p ?? [0, 0, 0];
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const rot = (x: number, y: number, z: number): Vec3 => {
    let a = y * cx - z * sx, b = y * sx + z * cx; y = a; z = b;
    a = x * cy + z * sy; b = -x * sy + z * cy; x = a; z = b;
    a = x * cz - y * sz; b = x * sz + y * cz; return [a, b, z];
  };
  const pos: number[] = [], nor: number[] = [];
  for (let i = 0; i < g.pos.length; i += 3) {
    const q = rot(g.pos[i]! * s[0], g.pos[i + 1]! * s[1], g.pos[i + 2]! * s[2]); pos.push(q[0] + o[0], q[1] + o[1], q[2] + o[2]);
    nor.push(...norm(...rot(g.nor[i]! / s[0], g.nor[i + 1]! / s[1], g.nor[i + 2]! / s[2])));
  }
  return orient({ mat: g.mat, pos, nor, uv: g.uv.slice(), idx: g.idx.slice() });
}
export const xfp = (p: Piece, t: Xf): Grp[] => p.groups.map((g) => xf(g, t));

/** Boîte aux arêtes adoucies. */
export function box(mat: string, size: Vec3, c: Vec3 = [0, 0, 0], bevel = 0.008): Grp {
  const g = grp(mat), h = size.map((v) => v / 2) as Vec3, b = Math.min(bevel, ...h.map((v) => v * 0.95)), id = (k: number, a: number) => k * 3 + a;
  for (let k = 0; k < 8; k++) for (let a = 0; a < 3; a++) {
    const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1];
    for (let i = 0; i < 3; i++) { g.pos.push(c[i]! + s[i]! * (h[i]! - (i === a ? 0 : b))); g.nor.push(i === a ? s[i]! : 0); }
  }
  for (let a = 0; a < 3; a++) {
    const u = 1 << ((a + 1) % 3), v = 1 << ((a + 2) % 3), w = 1 << a;
    for (const s of [0, w]) g.idx.push(id(s, a), id(s | u, a), id(s | u | v, a), id(s, a), id(s | u | v, a), id(s | v, a));
    const a1 = (a + 1) % 3, a2 = (a + 2) % 3;
    for (const k of [0, u, v, u | v]) g.idx.push(id(k, a1), id(k | w, a1), id(k | w, a2), id(k, a1), id(k | w, a2), id(k, a2));
  }
  for (let k = 0; k < 8; k++) g.idx.push(id(k, 0), id(k, 1), id(k, 2));
  return orient(g);
}
/** Surface de révolution autour de y ; profil [rayon, hauteur] de bas en haut, `a0..a1` pour un secteur. */
export function lathe(mat: string, prof: [number, number][], seg = 20, c: Vec3 = [0, 0, 0], a0 = 0, a1 = Math.PI * 2): Grp {
  const g = grp(mat);
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i]!, [r1, y1] = prof[i + 1]!, l = Math.hypot(r1 - r0, y1 - y0); if (l < 1e-9) continue;
    const nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
    const soft = (j: number): [number, number] => { const A = prof[j], B = prof[j + 1]; if (!A || !B) return [nr, ny]; const m = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[1] - A[1]) / m, y = -(B[0] - A[0]) / m; return x * nr + y * ny > 0.72 ? [nr + x, ny + y] : [nr, ny]; };
    const n0 = soft(i - 1), n1 = soft(i + 1), base = g.pos.length / 3;
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (a1 - a0) * k / seg, s = Math.sin(a), q = Math.cos(a);
      g.pos.push(c[0] + r0 * s, c[1] + y0, c[2] + r0 * q, c[0] + r1 * s, c[1] + y1, c[2] + r1 * q);
      g.nor.push(...norm(n0[0] * s, n0[1], n0[0] * q), ...norm(n1[0] * s, n1[1], n1[0] * q));
      if (k < seg) { const j = base + k * 2; g.idx.push(j, j + 1, j + 3, j, j + 3, j + 2); }
    }
  }
  return orient(g);
}
/** Cylindre plein aux arêtes adoucies, axe au choix. */
export function cyl(mat: string, r: number, h: number, c: Vec3 = [0, 0, 0], axis: 'x' | 'y' | 'z' = 'y', seg = 20, r2 = r, b = 0.006): Grp {
  const k = Math.min(b, h * 0.45, r * 0.45, r2 > 0 ? r2 * 0.45 : 1), g = lathe(mat, [[0, -h / 2], [r - k, -h / 2], [r, -h / 2 + k], [r2, h / 2 - k], [Math.max(0, r2 - k), h / 2], [0, h / 2]], seg);
  return xf(g, { r: axis === 'x' ? [0, 0, -Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0], p: c });
}
export function ball(mat: string, r: Vec3 | number, c: Vec3 = [0, 0, 0], seg = 16, a0 = -Math.PI / 2, a1 = Math.PI / 2): Grp {
  const prof: [number, number][] = [], n = Math.max(4, Math.round(seg * 0.6)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; prof.push([Math.max(0, Math.cos(a)), Math.sin(a)]); }
  return xf(lathe(mat, prof, seg), { s: r, p: c });
}
/** Tube le long d'un chemin. */
export function tube(mat: string, path: Vec3[], r: number | ((t: number) => number), seg = 8, closed = false): Grp {
  const g = grp(mat), n = path.length, rings = closed ? n + 1 : n; let up: Vec3 = [0.123, 0.97, 0.21];
  for (let i = 0; i < rings; i++) {
    const p = path[i % n]!, a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!, b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const t = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]); let d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2];
    if (Math.abs(d) > 0.98) { up = [t[1], t[2], t[0]]; d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2]; }
    const u = norm(up[0] - t[0] * d, up[1] - t[1] * d, up[2] - t[2] * d); up = u;
    const v: Vec3 = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], rr = typeof r === 'number' ? r : r(i / (rings - 1));
    for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, s = Math.sin(w), q = Math.cos(w), x = u[0] * q + v[0] * s, y = u[1] * q + v[1] * s, z = u[2] * q + v[2] * s; g.pos.push(p[0] + x * rr, p[1] + y * rr, p[2] + z * rr); g.nor.push(x, y, z); }
    if (i) for (let k = 0; k < seg; k++) { const j = i * (seg + 1) + k, l = j - seg - 1; g.idx.push(l, j, j + 1, l, j + 1, l + 1); }
  }
  if (!closed) for (const e of [0, n - 1]) { // bouts fermés
    const p = path[e]!, o = path[e ? n - 2 : 1]!, t = norm(p[0] - o[0], p[1] - o[1], p[2] - o[2]), b = g.pos.length / 3, r0 = e * (seg + 1); g.pos.push(...p); g.nor.push(...t);
    for (let k = 0; k <= seg; k++) { g.pos.push(...g.pos.slice((r0 + k) * 3, (r0 + k) * 3 + 3)); g.nor.push(...t); if (k) g.idx.push(b, b + k, b + k + 1); }
  }
  return orient(g);
}
/** Surface paramétrée ; `flip` retourne la normale. */
export function surf(mat: string, nu: number, nv: number, f: (u: number, v: number) => Vec3, flip = false, deg = 50): Grp {
  const g = grp(mat); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; g.idx.push(...(flip ? [a, c, d, a, d, b] : [a, d, c, a, b, d])); }
  return orient(crease(g, deg));
}
/** Contour rectangulaire arrondi dans un plan (a,b), sens constant. */
export function rrect(w: number, h: number, r: number, n = 5): [number, number][] {
  const o: [number, number][] = []; r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; o.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r]); }
  return o;
}
/** Plaque extrudée depuis un contour convexe : plan xz épaissi en y, ou plan xy épaissi en z, ou plan zy épaissi en x. */
export function plate(mat: string, out: [number, number][], th: number, c: Vec3 = [0, 0, 0], plane: 'xz' | 'xy' | 'zy' = 'xz', bevel = 0.005): Grp {
  const g = grp(mat), b = Math.min(bevel, th * 0.45), n = out.length, mx = out.reduce((a, p) => a + p[0], 0) / n, my = out.reduce((a, p) => a + p[1], 0) / n;
  const put = (u: number, v: number, w: number, nu: number, nv: number, nw: number) => { const q: Vec3 = plane === 'xz' ? [u, w, v] : plane === 'xy' ? [u, v, w] : [w, v, u], m: Vec3 = plane === 'xz' ? [nu, nw, nv] : plane === 'xy' ? [nu, nv, nw] : [nw, nv, nu]; g.pos.push(q[0] + c[0], q[1] + c[1], q[2] + c[2]); g.nor.push(...norm(...m)); return g.pos.length / 3 - 1; };
  for (const s of [-1, 1]) { const o = put(mx, my, s * th / 2, 0, 0, s), f: number[] = out.map(([u, v]) => { const l = Math.hypot(u - mx, v - my) || 1, k = Math.max(0, 1 - b / l); return put(mx + (u - mx) * k, my + (v - my) * k, s * th / 2, 0, 0, s); }); f.forEach((a, i) => g.idx.push(o, a, f[(i + 1) % n]!)); }
  const rim = out.map(([u, v], i) => { const A = out[(i - 1 + n) % n]!, B = out[(i + 1) % n]!; let nu = B[1] - A[1], nv = -(B[0] - A[0]); if (nu * (u - mx) + nv * (v - my) < 0) { nu = -nu; nv = -nv; } const l = Math.hypot(nu, nv) || 1; nu /= l; nv /= l; const d = Math.hypot(u - mx, v - my) || 1, k = Math.max(0, 1 - b / d);
    return [put(mx + (u - mx) * k, my + (v - my) * k, -th / 2, 0, 0, -1), put(u, v, -th / 2 + b, nu, nv, 0), put(u, v, th / 2 - b, nu, nv, 0), put(mx + (u - mx) * k, my + (v - my) * k, th / 2, 0, 0, 1)]; });
  rim.forEach((a, i) => { const q = rim[(i + 1) % n]!; for (let k = 0; k < 3; k++) g.idx.push(a[k]!, a[k + 1]!, q[k + 1]!, a[k]!, q[k + 1]!, q[k]!); });
  return orient(g);
}
/** Anneau plat épaissi entre deux contours de même nombre de points (cadre de fenêtre). Plan (z,y), axe x. */
export function ring(mat: string, outer: [number, number][], inner: [number, number][], th: number, c: Vec3): Grp {
  const g = grp(mat), n = outer.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = outer[i]!, p = outer[j]!, a = inner[i]!, b = inner[j]!;
    for (const [A, B, C, D] of [[[th / 2, o], [th / 2, p], [th / 2, b], [th / 2, a]], [[-th / 2, o], [-th / 2, p], [-th / 2, b], [-th / 2, a]], [[-th / 2, o], [-th / 2, p], [th / 2, p], [th / 2, o]], [[-th / 2, a], [-th / 2, b], [th / 2, b], [th / 2, a]]] as [number, [number, number]][][] as unknown as [[number, [number, number]], [number, [number, number]], [number, [number, number]], [number, [number, number]]][]) {
      const k = g.pos.length / 3; for (const [x, q] of [A, B, C, D]) g.pos.push(c[0] + x, c[1] + q[1], c[2] + q[0]); g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  const h = crease(g, 40), mx = c[0]; // normales orientées vers l'extérieur de la matière
  for (let i = 0; i < h.idx.length; i += 3) {
    const v = [h.idx[i]!, h.idx[i + 1]!, h.idx[i + 2]!], s = [0, 1, 2].map((k) => (h.pos[v[0]! * 3 + k]! + h.pos[v[1]! * 3 + k]! + h.pos[v[2]! * 3 + k]!) / 3), f = Math.floor(Math.floor(i / 3) / 2), side = f % 4, seg = Math.floor(f / 4), o = outer[seg]!, a = inner[seg]!;
    const want: Vec3 = side === 0 ? [1, 0, 0] : side === 1 ? [-1, 0, 0] : side === 2 ? [0, o[1] - a[1], o[0] - a[0]] : [0, a[1] - o[1], a[0] - o[0]]; void s; void mx;
    for (const w of v) { const d = h.nor[w * 3]! * want[0] + h.nor[w * 3 + 1]! * want[1] + h.nor[w * 3 + 2]! * want[2]; if (d < 0) for (let k = 0; k < 3; k++) h.nor[w * 3 + k] = -h.nor[w * 3 + k]!; }
  }
  return orient(h);
}
/** Applique une déformation ; les normales suivent la jacobienne évaluée numériquement. */
export const deform = (g: Grp, f: (x: number, y: number, z: number) => Vec3): Grp => dUnTrait(deformer(g, f));
/** Travail en étapes : chaque `yield` est un endroit où l'on peut rendre la main à l'image. */
export type Etapes<T = void> = Generator<void, T, void>;
export function dUnTrait<R>(g: Etapes<R>): R { for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* deformer(g: Grp, f: (x: number, y: number, z: number) => Vec3): Etapes<Grp> {
  const pos: number[] = [], nor: number[] = [], e = 1e-3;
  for (let i = 0; i < g.pos.length; i += 3) {
    const x = g.pos[i]!, y = g.pos[i + 1]!, z = g.pos[i + 2]!, o = f(x, y, z), a = f(x + e, y, z), b = f(x, y + e, z), c = f(x, y, z + e); pos.push(...o);
    const A = [a[0] - o[0], a[1] - o[1], a[2] - o[2]] as Vec3, B = [b[0] - o[0], b[1] - o[1], b[2] - o[2]] as Vec3, C = [c[0] - o[0], c[1] - o[1], c[2] - o[2]] as Vec3, n = [g.nor[i]!, g.nor[i + 1]!, g.nor[i + 2]!];
    const X = (p: Vec3, q: Vec3): Vec3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], bc = X(B, C), ca = X(C, A), ab = X(A, B);
    if (i % 1500 === 1497) yield;
    nor.push(...norm(bc[0] * n[0]! + ca[0] * n[1]! + ab[0] * n[2]!, bc[1] * n[0]! + ca[1] * n[1]! + ab[1] * n[2]!, bc[2] * n[0]! + ca[2] * n[1]! + ab[2] * n[2]!));
  }
  return orient({ mat: g.mat, pos, nor, uv: g.uv, idx: g.idx.slice() });
}
/** Découpe un rectangle (z,y) dans les triangles d'un flanc : tout ce qui se trouve du côté `side` et regarde de côté. */
export function cutRect(g: Grp, side: -1 | 1, xmin: number, z0: number, z1: number, y0: number, y1: number): Grp {
  type V = number[]; const out: Grp = grp(g.mat), uv = g.uv.length > 0;
  const get = (i: number): V => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!, g.nor[i * 3]!, g.nor[i * 3 + 1]!, g.nor[i * 3 + 2]!, uv ? g.uv[i * 2]! : 0, uv ? g.uv[i * 2 + 1]! : 0];
  const emit = (p: V[]) => { const b = out.pos.length / 3; for (const v of p) { out.pos.push(v[0]!, v[1]!, v[2]!); out.nor.push(...norm(v[3]!, v[4]!, v[5]!)); if (uv) out.uv.push(v[6]!, v[7]!); } for (let i = 2; i < p.length; i++) out.idx.push(b, b + i - 1, b + i); };
  const split = (p: V[], ax: number, lim: number, s: number): [V[], V[]] => { const a: V[] = [], b: V[] = []; p.forEach((v, i) => { const w = p[(i + 1) % p.length]!, d = (v[ax]! - lim) * s, e = (w[ax]! - lim) * s; (d >= 0 ? a : b).push(v); if (d * e < 0) { const t = d / (d - e), m = v.map((q, k) => q + (w[k]! - q) * t); a.push(m); b.push(m); } }); return [a, b]; };
  for (let i = 0; i < g.idx.length; i += 3) {
    let p = [get(g.idx[i]!), get(g.idx[i + 1]!), get(g.idx[i + 2]!)];
    const hit = p.every((v) => v[0]! * side > xmin) && Math.min(...p.map((v) => v[2]!)) < z1 && Math.max(...p.map((v) => v[2]!)) > z0 && Math.min(...p.map((v) => v[1]!)) < y1 && Math.max(...p.map((v) => v[1]!)) > y0;
    if (!hit) { emit(p); continue; }
    for (const [ax, lim, s] of [[2, z0, 1], [2, z1, -1], [1, y0, 1], [1, y1, -1]] as const) { const [a, b] = split(p, ax, lim, s); if (b.length > 2) emit(b); p = a; if (p.length < 3) break; }
  }
  return orient(out);
}
export function merge(gs: Grp[]): Grp[] {
  const m = new Map<string, Grp>();
  for (const g of gs) { let t = m.get(g.mat); if (!t) m.set(g.mat, t = grp(g.mat)); const b = t.pos.length / 3; if (g.uv.length && !t.uv.length) t.uv = new Array(b * 2).fill(0); for (const v of g.pos) t.pos.push(v); for (const v of g.nor) t.nor.push(v); if (g.uv.length) for (const v of g.uv) t.uv.push(v); else if (t.uv.length) for (let i = 0; i < g.pos.length / 3 * 2; i++) t.uv.push(0); for (const i of g.idx) t.idx.push(i + b); }
  return [...m.values()];
}
export function bounds(gs: Grp[]): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [1e9, 1e9, 1e9], max: Vec3 = [-1e9, -1e9, -1e9];
  for (const g of gs) for (let i = 0; i < g.pos.length; i++) { const k = i % 3; if (g.pos[i]! < min[k]!) min[k] = g.pos[i]!; if (g.pos[i]! > max[k]!) max[k] = g.pos[i]!; }
  return { min, max };
}
