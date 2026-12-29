/** Formes du bâti (toits, façades, lampadaires), sans moteur de rendu : partagées avec le Web Worker du continent. */
import { lampe } from './lampes.ts';
import type { House, Mat, Roof } from '@roader/world';
import { hex, type Geometrie, type Skin, type V3 } from './geometrie.ts';
import type { Glow } from './routes.ts';

export const SKINS: Record<Mat, Skin> = {
  pierre: { l: 8, c: [0.44, 0.39, 0.31], s: 2.2, r: 1 }, creme: { l: 7, c: hex('#e6d6b4'), s: 2.6, r: 1 }, ocre: { l: 7, c: hex('#d9ae72'), s: 2.6, r: 1 }, rose: { l: 7, c: hex('#dcae95'), s: 2.6, r: 1 },
  bois: { l: 10, c: [0.26, 0.165, 0.095], s: 1.5, r: 1 }, beton: { l: 7, c: [0.36, 0.345, 0.31], s: 3, r: 1 }, tole: { l: -1, c: [0.2, 0.27, 0.25], r: 0.5, m: 0.3 }, metal: { l: -1, c: [0.045, 0.055, 0.055], r: 0.45, m: 0.6 },
  pave: { l: 6, c: [0.29, 0.265, 0.23], s: 2.1, r: 1 }, vert: { l: 10, c: hex('#2f5d50'), s: 1.3, r: 0.8 }, rouge: { l: -1, c: hex('#b3261e'), r: 0.45 }, blanc: { l: -1, c: [0.72, 0.7, 0.64], r: 0.5 }, lumiere: { l: -1, c: [1, 0.74, 0.42], g: 3 },
};
const TUILE: Skin = { l: 9, c: [0.36, 0.145, 0.072], s: 1.9, r: 1 }, FRAME: Skin = { l: -1, c: [0.7, 0.66, 0.57], r: 0.6 }, STONE: Skin = { l: 7, c: [0.52, 0.48, 0.4], s: 1.5, r: 1 }, GLASS: Skin = { l: -1, c: [0.025, 0.032, 0.036], r: 0.07 };
const SHUT = ['#2f5d50', '#3f6b7a', '#7a4a2b', '#5f7a4a', '#8a3b23'].map(hex);
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Toit à deux pans, faîtage selon z ; épaisseur, rives et faîtière. */
export function gable(b: Geometrie, w: number, d: number, h: number, k: Skin, trim: Skin) {
  const t = 0.16, x = w / 2, z = d / 2, n = Math.hypot(h, x);
  for (const s of [-1, 1]) {
    b.poly([[s * x, 0, -z], [s * x, 0, z], [0, h, z], [0, h, -z]], [s * h, x, 0], k); b.poly([[s * x, -t, -z], [s * x, -t, z], [0, h - t, z], [0, h - t, -z]], [-s * h, -x, 0], trim);
    b.poly([[s * x, 0, -z], [s * x, 0, z], [s * x, -t, z], [s * x, -t, -z]], [s, 0, 0], trim);
    for (const e of [-1, 1]) b.poly([[s * x, 0, e * z], [0, h, e * z], [0, h - t, e * z], [s * x, -t, e * z]], [0, 0, e], trim);
  }
  b.tube([0, h + 0.02, -z], [0, h + 0.02, z], 0.13, 0.13, 6, k); return n;
}
export function hip(b: Geometrie, w: number, d: number, h: number, k: Skin) { // quatre pans
  const x = w / 2, z = d / 2, long = d > w, r = Math.abs(d - w) / 2, A: V3 = long ? [0, h, -r] : [-r, h, 0], B: V3 = long ? [0, h, r] : [r, h, 0], q = Math.min(x, z);
  if (long) { b.poly([[-x, 0, -z], [-x, 0, z], B, A], [-h, q, 0], k); b.poly([[x, 0, -z], [x, 0, z], B, A], [h, q, 0], k); b.poly([[-x, 0, -z], [x, 0, -z], A], [0, q, -h], k); b.poly([[-x, 0, z], [x, 0, z], B], [0, q, h], k); }
  else { b.poly([[-x, 0, -z], [x, 0, -z], B, A], [0, q, -h], k); b.poly([[-x, 0, z], [x, 0, z], B, A], [0, q, h], k); b.poly([[-x, 0, -z], [-x, 0, z], A], [-h, q, 0], k); b.poly([[x, 0, -z], [x, 0, z], B], [h, q, 0], k); }
  b.poly([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]], [0, -1, 0], SKINS.bois); b.tube(A, B, 0.14, 0.14, 6, k); for (const [c, e] of [[-x, -z], [x, -z], [-x, z], [x, z]] as const) b.tube([c, 0.02, e], (long ? e < 0 : c < 0) ? A : B, 0.11, 0.11, 5, k);
}
/** Fenêtre à volets sur une façade : `f` place un point (le long, hauteur, saillie). */
function opening(b: Geometrie, f: (u: number, y: number, o: number) => V3, n: V3, u: number, y: number, w: number, h: number, shut: V3, id: number, lit: boolean, door = false) {
  const q = (u0: number, u1: number, y0: number, y1: number, o: number, k: Skin, uv?: [number, number][]) => b.poly([f(u0, y0, o), f(u1, y0, o), f(u1, y1, o), f(u0, y1, o)], n, { ...k, z: o }, uv);
  const slab = (u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, m: Skin) => { const k = { ...m, z: o1 }; q(u0, u1, y0, y1, o1, k); const up: V3 = [0, 1, 0], t: V3 = [f(1, 0, 0)[0] - f(0, 0, 0)[0], 0, f(1, 0, 0)[2] - f(0, 0, 0)[2]];
    b.poly([f(u0, y1, o0), f(u1, y1, o0), f(u1, y1, o1), f(u0, y1, o1)], up, k); b.poly([f(u0, y0, o0), f(u1, y0, o0), f(u1, y0, o1), f(u0, y0, o1)], [0, -1, 0], k); b.poly([f(u1, y0, o0), f(u1, y1, o0), f(u1, y1, o1), f(u1, y0, o1)], t, k); b.poly([f(u0, y0, o0), f(u0, y1, o0), f(u0, y1, o1), f(u0, y0, o1)], [-t[0], 0, -t[2]], k); };
  const a = u - w / 2, e = u + w / 2;
  if (door) { slab(a - 0.16, e + 0.16, y, y + h + 0.18, 0, 0.05, STONE); slab(a, e, y, y + h, 0.02, 0.075, { l: 10, c: shut, s: 0.9, r: 0.8 }); slab(a - 0.25, e + 0.25, y - 0.3, y, 0, 0.42, STONE); return; }
  slab(a - 0.13, e + 0.13, y - 0.1, y + h + 0.13, 0, 0.04, STONE); q(a, e, y, y + h, 0.052, { ...GLASS, g: lit ? 2 : 0 }, [[id, 0], [id, 0], [id, 0], [id, 0]]);
  for (const x of [a, u - 0.03, e - 0.06]) slab(x, x + 0.06, y, y + h, 0.045, 0.075, FRAME); for (const v of [y, y + h * 0.62, y + h - 0.06]) slab(a, e, v, v + 0.05, 0.045, 0.07, FRAME);
  slab(a - 0.2, e + 0.2, y - 0.16, y - 0.08, 0, 0.16, STONE); const sk: Skin = { l: 10, c: shut, s: 0.75, r: 0.8 }, open = rnd(id * 3.3) > 0.12;
  if (open) { slab(a - w * 0.52 - 0.04, a - 0.04, y, y + h, 0.03, 0.08, sk); slab(e + 0.04, e + w * 0.52 + 0.04, y, y + h, 0.03, 0.08, sk); } else { slab(a, u - 0.01, y, y + h, 0.08, 0.12, sk); slab(u + 0.01, e, y, y + h, 0.08, 0.12, sk); }
}
export function house(b: Geometrie, H: House, id: number) {
  b.at(H.x, H.y, H.z, H.yaw); const { w, d, h } = H, wall: Skin = { ...SKINS[H.wall] }, j = 0.9 + rnd(id) * 0.2; wall.c = [wall.c[0] * j, wall.c[1] * j, wall.c[2] * j];
  b.box(0, 0, 0, w, h, d, wall, 'hb'); b.box(0, -1.2, 0, w + 0.14, 1.95, d + 0.14, SKINS.pierre, 'b'); const shut = SHUT[Math.floor(rnd(id + 7) * SHUT.length)]!;
  const sides: [number, (u: number, y: number, o: number) => V3, V3][] = [[w, (u, y, o) => [u, y, -d / 2 - o], [0, 0, -1]], [w, (u, y, o) => [-u, y, d / 2 + o], [0, 0, 1]], [d, (u, y, o) => [w / 2 + o, y, u], [1, 0, 0]], [d, (u, y, o) => [-w / 2 - o, y, -u], [-1, 0, 0]]];
  if (H.tower) { // clocher : corps élancé, abat-sons, flèche
    for (const [, f, n] of sides) { for (const u of [-0.55, 0.55]) { b.poly([f(u - 0.42, h - 3.1, 0.03), f(u + 0.42, h - 3.1, 0.03), f(u + 0.42, h - 1.3, 0.03), f(u, h - 0.9, 0.03), f(u - 0.42, h - 1.3, 0.03)], n, { l: -1, c: [0.015, 0.014, 0.013], r: 0.9, g: H.lit ? 2 : 0 }, Array.from({ length: 5 }, () => [id * 31 + 4, 0] as [number, number])); for (let k = 0; k < 4; k++) b.poly([f(u - 0.42, h - 2.95 + k * 0.42, 0.09), f(u + 0.42, h - 2.95 + k * 0.42, 0.09), f(u + 0.42, h - 2.75 + k * 0.42, 0.03), f(u - 0.42, h - 2.75 + k * 0.42, 0.03)], n, SKINS.bois); }
      b.poly([f(-0.62, h - 6.2, 0.04), f(0.62, h - 6.2, 0.04), f(0.62, h - 4.96, 0.04), f(-0.62, h - 4.96, 0.04)], n, { l: -1, c: [0.68, 0.64, 0.54], r: 0.6 }); b.poly([f(-0.03, h - 5.6, 0.06), f(0.04, h - 5.6, 0.06), f(0.04, h - 5.12, 0.06), f(-0.03, h - 5.12, 0.06)], n, SKINS.metal); b.poly([f(0, h - 5.63, 0.06), f(0.36, h - 5.5, 0.06), f(0.36, h - 5.44, 0.06), f(0, h - 5.55, 0.06)], n, SKINS.metal); }
    for (const y of [h - 3.6, h - 0.35, h * 0.45]) b.box(0, y, 0, w + 0.4, 0.28, d + 0.4, STONE); b.oy += h; hip(b, w + 0.7, d + 0.7, 5.6, { ...TUILE, c: [0.2, 0.13, 0.1] }); b.tube([0, 5.5, 0], [0, 7.2, 0], 0.05, 0.03, 5, SKINS.metal); b.tube([-0.4, 6.6, 0], [0.4, 6.6, 0], 0.035, 0.035, 4, SKINS.metal); return;
  }
  const floors = Math.max(1, Math.round((h - 0.6) / 2.75)), fh = (h - 0.7) / floors;
  sides.forEach(([L, f, n], s) => { const c = Math.max(1, Math.floor((L - 1.2) / 2.35)), gap = L / c;
    for (let i = 0; i < c; i++) for (let k = 0; k < floors; k++) { const u = -L / 2 + gap * (i + 0.5), key = id * 97 + s * 31 + i * 7 + k, door = k === 0 && s < 2 && i === Math.floor(c / 2); if (!door && rnd(key) < 0.13) continue;
      if (door) opening(b, f, n, u, 0.8, 1.05, 2.05, shut, key, false, true); else opening(b, f, n, u, 0.7 + k * fh + 0.95, 0.88, k ? 1.35 : 1.25, shut, key, H.lit); } });
  b.box(0, h - 0.24, 0, w + 0.34, 0.24, d + 0.34, STONE, 'h'); b.oy += h; const t = 0.86 + rnd(id + 3) * 0.3, tile: Skin = { ...TUILE, c: [TUILE.c[0] * t, TUILE.c[1] * t, TUILE.c[2] * t] };
  hip(b, w + 1.2, d + 1.2, Math.min(w, d) * 0.25, tile); const cx = w * 0.22 * (rnd(id + 5) > 0.5 ? 1 : -1), cz = d * 0.16; b.box(cx, 0.3, cz, 0.75, Math.min(w, d) * 0.25 + 0.55, 0.55, wall, 'b'); b.box(cx, Math.min(w, d) * 0.25 + 0.85, cz, 0.95, 0.12, 0.75, STONE); for (const o of [-0.18, 0.18]) b.tube([cx + o, Math.min(w, d) * 0.25 + 0.97, cz], [cx + o, Math.min(w, d) * 0.25 + 1.3, cz], 0.1, 0.12, 7, TUILE);
}
export function roof(b: Geometrie, r: Roof) { b.at(r.x, r.y, r.z, r.yaw);
  if (r.mat === 'tuile') { gable(b, r.w, r.d, r.h, TUILE, SKINS.bois); const n = Math.floor(r.d / 1.1); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const z = -r.d / 2 + 0.15 + (i * (r.d - 0.3)) / n; b.poly([[s * r.w / 2, -0.3, z - 0.06], [s * r.w / 2, -0.3, z + 0.06], [0, r.h - 0.3, z + 0.06], [0, r.h - 0.3, z - 0.06]], [-s * r.h, -r.w / 2, 0], SKINS.bois); }
    for (const e of [-1, 1]) b.poly([[-r.w / 2 + 0.6, 0, e * (r.d / 2 - 0.62)], [r.w / 2 - 0.6, 0, e * (r.d / 2 - 0.62)], [0, r.h - 0.14, e * (r.d / 2 - 0.62)]], [0, 0, e], SKINS.bois); }
  else { gable(b, r.w, r.d, r.h, SKINS.tole, SKINS.metal); const n = Math.floor(r.d / 0.55); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.tube([s * r.w / 2, 0.02, -r.d / 2 + (i * r.d) / n], [0, r.h + 0.02, -r.d / 2 + (i * r.d) / n], 0.028, 0.028, 3, SKINS.tole); } }
export function lampadaire(b: Geometrie, l: { x: number; y: number; z: number }, yaw: number): Glow {
  b.at(l.x, l.y, l.z, yaw); const k = SKINS.metal, H = 4.7;
  b.tube([0, -0.4, 0], [0, 0.55, 0], 0.13, 0.1, 8, k); b.tube([0, 0.55, 0], [0, H, 0], 0.065, 0.045, 8, k); b.tube([0, H, 0], [0, H + 0.42, 0.32], 0.035, 0.03, 6, k); b.tube([0, H + 0.42, 0.32], [0, H + 0.34, 0.78], 0.03, 0.03, 6, k); b.tube([0, H - 0.5, 0], [0, H + 0.2, 0.42], 0.018, 0.018, 4, k);
  b.tube([0, H + 0.36, 0.78], [0, H + 0.2, 0.78], 0.06, 0.24, 10, k); b.tube([0, H + 0.2, 0.78], [0, H + 0.02, 0.78], 0.15, 0.11, 8, { l: -1, c: [0.8, 0.7, 0.5], r: 0.3, g: 1 }, true);
  const [x, , z] = b.w([0, 0, 0.78]); return lampe('lampadaire_sodium', x, l.y + H - 0.1, z);
}
