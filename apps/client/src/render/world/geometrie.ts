/** Assembleur de géométrie sans moteur de rendu : utilisable dans un Web Worker. */
/** Les triangles des collisions (et ceux construits ici) tournent à l'inverse de la convention de Babylon : même triangle, sens inversé. */
export function flip<T extends Uint32Array | number[]>(idx: T): T { for (let i = 0; i < idx.length; i += 3) { const a = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = a; } return idx; }
export type V3 = [number, number, number];
/** couche de matière (-1 lisse), teinte linéaire, rugosité, métal, lueur, taille du motif en mètres */
export interface Skin { l: number; c: V3; r?: number; m?: number; g?: number; s?: number; /** saillie en mètres d'un détail posé sur un mur : le départage de loin, là où la profondeur manque de précision */ z?: number }
export const hex = (h: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;

export class Geometrie {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; tint: number[] = []; data: number[] = []; idx: number[] = [];
  /** repère courant : origine et lacet */ ox = 0; oy = 0; oz = 0; protected cy = 1; protected sy = 0;
  at(x: number, y: number, z: number, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.cy = Math.cos(yaw); this.sy = Math.sin(yaw); return this; }
  w(p: V3): V3 { return [this.ox + p[0] * this.cy + p[2] * this.sy, this.oy + p[1], this.oz - p[0] * this.sy + p[2] * this.cy]; }
  /** Polygone convexe plan ; l'ordre des points est corrigé d'après la normale voulue. */
  poly(pts: V3[], n: V3, k: Skin, uv?: [number, number][]) {
    const b = this.pos.length / 3, l = Math.hypot(...n) || 1, nn: V3 = [n[0] / l, n[1] / l, n[2] / l], s = k.s ?? 1.6;
    // axes du motif : verticale du mur, ou ligne de plus grande pente
    const h = Math.hypot(nn[0], nn[2]), u: V3 = h > 0.05 ? [nn[2] / h, 0, -nn[0] / h] : [1, 0, 0], v: V3 = [nn[1] * u[2] - nn[2] * u[1], nn[2] * u[0] - nn[0] * u[2], nn[0] * u[1] - nn[1] * u[0]], sv = v[1] > 0 || (Math.abs(v[1]) < 1e-3 && v[2] > 0) ? -1 : 1;
    const nw: V3 = [nn[0] * this.cy + nn[2] * this.sy, nn[1], -nn[0] * this.sy + nn[2] * this.cy];
    pts.forEach((p, i) => { this.pos.push(...this.w(p)); this.nor.push(...nw); const q = uv?.[i]; this.uv.push(q ? q[0] : (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / s, q ? q[1] : sv * (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / s);
      this.tint.push(...k.c); this.data.push(k.l + Math.min(0.4, (k.z ?? 0) * 2.5), k.r ?? 0.8, k.m ?? 0, k.g ?? 0); });
    const [a, c, d] = [pts[0]!, pts[1]!, pts[2]!], e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    const dir = (e[1] * f[2] - e[2] * f[1]) * nn[0] + (e[2] * f[0] - e[0] * f[2]) * nn[1] + (e[0] * f[1] - e[1] * f[0]) * nn[2];
    for (let i = 1; i < pts.length - 1; i++) if (dir > 0) this.idx.push(b, b + i, b + i + 1); else this.idx.push(b, b + i + 1, b + i);
  }
  /** Boîte centrée en x et z, posée sur y ; `open` retire des faces : 'h' dessus, 'b' dessous. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, k: Skin, open = '') {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h;
    this.poly([[a, y, c], [b, y, c], [b, t, c], [a, t, c]], [0, 0, -1], k); this.poly([[a, y, e], [b, y, e], [b, t, e], [a, t, e]], [0, 0, 1], k);
    this.poly([[a, y, c], [a, y, e], [a, t, e], [a, t, c]], [-1, 0, 0], k); this.poly([[b, y, c], [b, y, e], [b, t, e], [b, t, c]], [1, 0, 0], k);
    if (!open.includes('h')) this.poly([[a, t, c], [b, t, c], [b, t, e], [a, t, e]], [0, 1, 0], k); if (!open.includes('b')) this.poly([[a, y, c], [b, y, c], [b, y, e], [a, y, e]], [0, -1, 0], k);
  }
  /** Prisme entre deux points du repère courant, section à n côtés : tuyaux, poteaux, câbles. */
  tube(p: V3, q: V3, r0: number, r1: number, n: number, k: Skin, caps = false) {
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, t: V3 = [d[0] / l, d[1] / l, d[2] / l], a: V3 = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cr = (i: V3, j: V3): V3 => [i[1] * j[2] - i[2] * j[1], i[2] * j[0] - i[0] * j[2], i[0] * j[1] - i[1] * j[0]]; let u = cr(t, a); const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul]; const v = cr(t, u);
    const at = (c: V3, r: number, i: number): V3 => { const x = Math.cos((i / n) * 2 * Math.PI) * r, y = Math.sin((i / n) * 2 * Math.PI) * r; return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y]; };
    for (let i = 0; i < n; i++) { const m = ((i + 0.5) / n) * 2 * Math.PI, x = Math.cos(m), y = Math.sin(m); this.poly([at(p, r0, i), at(p, r0, i + 1), at(q, r1, i + 1), at(q, r1, i)], [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y], k); }
    if (caps) { this.poly(Array.from({ length: n }, (_, i) => at(p, r0, i)), [-t[0], -t[1], -t[2]], k); this.poly(Array.from({ length: n }, (_, i) => at(q, r1, i)), t, k); }
  }
  /** Pièce modelée (GLB déjà converti au repère du jeu), posée dans le repère courant avec lacet et échelle propres. */
  piece(groups: { mat: string; pos: number[]; nor: number[]; uv: number[]; idx: number[] }[], skin: (mat: string) => Skin, x = 0, y = 0, z = 0, yaw = 0, s = 1) {
    const c = Math.cos(yaw), q = Math.sin(yaw);
    for (const g of groups) { const k = skin(g.mat), b = this.pos.length / 3, n = g.pos.length / 3, sz = k.s ?? 1.6;
      for (let i = 0; i < n; i++) { const a = g.pos[i * 3]! * s, h = g.pos[i * 3 + 1]! * s, d = g.pos[i * 3 + 2]! * s, u = g.nor[i * 3]!, v = g.nor[i * 3 + 1]!, w = g.nor[i * 3 + 2]!, nx = u * c + w * q, nz = -u * q + w * c;
        this.pos.push(...this.w([x + a * c + d * q, y + h, z - a * q + d * c])); this.nor.push(nx * this.cy + nz * this.sy, v, -nx * this.sy + nz * this.cy); if (Math.abs(v) > 0.7) this.uv.push(a / sz, d / sz); else this.uv.push((Math.abs(u) > Math.abs(w) ? d : a) / sz, -h / sz); this.tint.push(...k.c); this.data.push(k.l + Math.min(0.4, (k.z ?? 0) * 2.5), k.r ?? 0.8, k.m ?? 0, k.g ?? 0); }
      for (let i = 0; i < g.idx.length; i += 3) { const [e, f, h] = [g.idx[i]! + b, g.idx[i + 1]! + b, g.idx[i + 2]! + b], P = (j: number, a: number) => this.pos[j * 3 + a]!, U = [0, 1, 2].map((a) => P(f, a) - P(e, a)), V = [0, 1, 2].map((a) => P(h, a) - P(e, a)), N = [U[1]! * V[2]! - U[2]! * V[1]!, U[2]! * V[0]! - U[0]! * V[2]!, U[0]! * V[1]! - U[1]! * V[0]!];
        if (N[0]! * this.nor[e * 3]! + N[1]! * this.nor[e * 3 + 1]! + N[2]! * this.nor[e * 3 + 2]! > 0) this.idx.push(e, f, h); else this.idx.push(e, h, f); } }
  }
}
