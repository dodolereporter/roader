/** Petites opérations sur quaternions [x,y,z,w] et vecteurs, sans allocation inutile. */
export type Q = [number, number, number, number]; export type V = [number, number, number];
export const mulQ = (a: ArrayLike<number>, b: ArrayLike<number>, ao = 0, bo = 0): Q => { const ax = a[ao]!, ay = a[ao + 1]!, az = a[ao + 2]!, aw = a[ao + 3]!, bx = b[bo]!, by = b[bo + 1]!, bz = b[bo + 2]!, bw = b[bo + 3]!; return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]; };
export const conjQ = (q: ArrayLike<number>, o = 0): Q => [-q[o]!, -q[o + 1]!, -q[o + 2]!, q[o + 3]!];
export const norQ = (q: Q): Q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const rotQ = (q: ArrayLike<number>, v: ArrayLike<number>, o = 0): V => { const x = q[o]!, y = q[o + 1]!, z = q[o + 2]!, w = q[o + 3]!, a = v[0]!, b = v[1]!, c = v[2]!, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
export const axe = (x: number, y: number, z: number, a: number): Q => { const l = Math.hypot(x, y, z) || 1, s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const slerpQ = (a: ArrayLike<number>, b: ArrayLike<number>, t: number, ao = 0, bo = 0): Q => { const d = a[ao]! * b[bo]! + a[ao + 1]! * b[bo + 1]! + a[ao + 2]! * b[bo + 2]! + a[ao + 3]! * b[bo + 3]!, s = d < 0 ? -t : t, u = 1 - t; return norQ([a[ao]! * u + b[bo]! * s, a[ao + 1]! * u + b[bo + 1]! * s, a[ao + 2]! * u + b[bo + 2]! * s, a[ao + 3]! * u + b[bo + 3]! * s]); };
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]); export const nor = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }; export const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Plus petite rotation qui amène a sur b. */
export const arc = (a: V, b: V): Q => { const u = nor(a), v = nor(b), c = cross(u, v), w = 1 + dot(u, v); if (w < 1e-5) { const p = Math.abs(u[0]) < 0.9 ? cross(u, [1, 0, 0]) : cross(u, [0, 1, 0]); return axe(...p, Math.PI); } return norQ([c[0], c[1], c[2], w]); };
/** Rotation qui amène le repère (axe a, normale an) sur (axe b, normale bn). */
export const repere = (a: V, an: V, b: V, bn: V): Q => { const q = arc(a, b), n = rotQ(q, an), x = nor(b), p = (v: V) => nor(sub(v, [x[0] * dot(v, x), x[1] * dot(v, x), x[2] * dot(v, x)])), u = p(n), w = p(bn); return mulQ(axe(...x, Math.atan2(dot(cross(u, w), x), dot(u, w))), q); };
export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const doux = (a: number, b: number, x: number) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hex = (h: string): V => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }; export const lin = (c: V): V => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];
/** Ressort sans rebond, exact quelle que soit la durée de l'image : position et vitesse restent continues. */
export const ressort = (x: number, v: number, but: number, w: number, dt: number): [number, number] => { const d = x - but, j = v + w * d, e = Math.exp(-w * dt); return [but + (d + j * dt) * e, (v - w * j * dt) * e]; };
/** Suit une valeur qui avance par à-coups (réseau, marches, pas de physique) : la vitesse est estimée et rendue sans saut, le retard ne grandit pas avec elle. */
export class Suiveur {
  x = 0; v = 0; private vf = 0; private avant = 0; private neuf = true;
  constructor(private w = 14, private f = 12) {}
  poser(x: number) { this.x = this.avant = x; this.v = this.vf = 0; this.neuf = false; }
  oublier() { this.neuf = true; }
  pas(x: number, dt: number) { if (this.neuf) this.poser(x); if (dt <= 0) return this.x; const vm = (x - this.avant) / dt, ici = this.x - this.avant; /* écart avant que la cible n'avance : compter son pas deux fois doublait la vitesse */ this.avant = x; this.vf += (vm - this.vf) * (1 - Math.exp(-dt * this.f)); const r = ressort(ici, this.v - this.vf, 0, this.w, dt); this.x = x + r[0]; this.v = this.vf + r[1]; return this.x; }
}
