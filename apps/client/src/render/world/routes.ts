/** Chaussées, glissières, tunnel et ses têtes rocheuses. La géométrie du ruban est celle des collisions (roadMesh). */
import { roadMesh } from '@roader/physics';
import { fbm, ground, RAILS, ROADS, smooth, type Road } from '@roader/world';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import { type Air, WORLD_LAYER, worldMaterial } from './air.ts';
import { Builder, flip, hex, type Skin, type V3 } from './build.ts';

export interface Glow { x: number; y: number; z: number; c: V3; r: number; /** allumée aussi le jour */ always: boolean; /** dans une petite salle meublée */ salle?: boolean }

function vertexMesh(name: string, scene: Scene, pos: Float32Array | number[], idx: Uint32Array | number[], mat: PBRMaterial, tdata: Float32Array, uv?: Float32Array) {
  const m = new Mesh(name, scene), v = new VertexData(), nor: number[] = []; VertexData.ComputeNormals(pos, idx, nor);
  v.positions = pos; v.indices = idx; v.normals = nor; if (uv) v.uvs = uv; v.applyToMesh(m);
  m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), tdata, 'tdata', { stride: 4, size: 4 })); m.material = mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; return m;
}
/** 0 dehors, 1 au cœur du tunnel. */
function depthIn(r: Road, i: number) {
  if (!r.samples[i]?.tunnel) return 0; let a = 0, b = 0; while (r.samples[i - a]?.tunnel && a < 20) a++; while (r.samples[i + b]?.tunnel && b < 20) b++;
  return smooth(0, 13, Math.min(a, b));
}
export function buildRoads(scene: Scene, air: Air, terrain: PBRMaterial, struct: PBRMaterial) {
  const glows: Glow[] = [], casters: Mesh[] = [], all: Mesh[] = [], add = (m: Mesh, cast = false) => { m.isPickable = true; m.metadata = { pick: { t: 'sol' } }; all.push(m); if (cast) casters.push(m); return m; };
  const rails = new Map<number, Set<string>>(); for (const g of RAILS) for (let i = g.from; i < g.to; i++) { const k = g.road; let s = rails.get(k); if (!s) rails.set(k, (s = new Set())); s.add(i + ',' + g.side); }
  for (const r of ROADS) {
    const mat = worldMaterial('chaussee ' + r.id, scene, air, 'ROAD'); mat.zOffset = -1.2 + r.index * 0.15; mat.zOffsetUnits = -14 + r.index * 2;
    for (let from = 0; from < r.samples.length - 1; from += 100) {
      const to = Math.min(from + 100, r.samples.length - 1), g = roadMesh(r, from, to), n = g.pos.length / 3, d = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { d[i * 4] = r.half; d[i * 4 + 1] = r.surface === 'gravier' ? 1 : 0; d[i * 4 + 2] = depthIn(r, from + Math.floor(i / 7)); d[i * 4 + 3] = r.index; }
      add(vertexMesh(`route ${r.id} ${from}`, scene, g.pos, flip(g.idx), mat, d, g.uv));
      const b = new Builder(), set = rails.get(r.index);
      for (let i = from; i < to; i++) { const q = r.samples[i]!, p = r.samples[i + 1]!;
        for (const side of [1, -1]) if (set?.has(i + ',' + side)) rail(b, r, i, side, !set.has(i - 1 + ',' + side), !set.has(i + 1 + ',' + side));
        if (q.tunnel && p.tunnel) { vault(b, r, i); if (i % 7 === 0) glows.push(tunnelLamp(b, r, i)); }
        if (i && i % 500 === 0 && !q.tunnel && r.surface === 'asphalte') milestone(b, r, i);
      }
      if (b.idx.length) { const m = add(b.mesh(`abords ${r.id} ${from}`, scene, struct), true); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; }
    }
    r.samples.forEach((q, i) => { const p = r.samples[i - 1]; if (!p || p.tunnel === q.tunnel) return;
      const first = q.tunnel, s = first ? q : p, yaw = Math.atan2(s.tx, s.tz) + (first ? 0 : Math.PI), b = new Builder().at(s.x, s.y, s.z, yaw); portal(b, r.half);
      const m = add(b.mesh('tete de tunnel ' + i, scene, struct), true); m.freezeWorldMatrix();
      add(cliff(scene, terrain, s.x, s.y, s.z, yaw, r.half), true); });
  }
  return { glows, casters, all };
}
/** Barrière de montagne : lisse en rondin de mélèze grisé, poteaux ronds plantés de travers, réflecteur de loin en loin. */
const LISSE = 0.115, COTES = 8;
function rail(b: Builder, r: Road, i: number, side: number, first: boolean, last: boolean) {
  const a = r.samples[i]!, c = r.samples[i + 1]!, o = (r.half + 0.85) * side, g = (k: number) => fbm(k * 0.71 + r.index * 9, side * 3.3, 2, 77), u = g(i >> 1), bois = (v: number): Skin => ({ l: 10, c: [0.34 + v * 0.16, 0.29 + v * 0.13, 0.225 + v * 0.1], r: 0.95 }); b.at(0, 0, 0);
  const P = (q: typeof a, k: number, y: number): V3 => { const t = (k / COTES) * 2 * Math.PI, w = o + Math.cos(t) * LISSE * side; return [q.x + q.tz * w, q.y + y + Math.sin(t) * LISSE, q.z - q.tx * w]; };
  const y0 = 0.62 + (g(i) - 0.5) * 0.05 - (first ? 0.45 : 0), y1 = 0.62 + (g(i + 1) - 0.5) * 0.05 - (last ? 0.45 : 0), sk = bois(u);
  for (let k = 0; k < COTES; k++) { const t = ((k + 0.5) / COTES) * 2 * Math.PI, x = Math.cos(t) * side; b.poly([P(a, k, y0), P(c, k, y1), P(c, k + 1, y1), P(a, k + 1, y0)], [a.tz * x, Math.sin(t), -a.tx * x], sk, [[a.s / 1.6, k * 0.056], [c.s / 1.6, k * 0.056], [c.s / 1.6, (k + 1) * 0.056], [a.s / 1.6, (k + 1) * 0.056]]); }
  if (i % 2 === 0) { const w = o + 0.17 * side, pen = (g(i + 40) - 0.5) * 0.12; b.at(a.x + a.tz * w, a.y, a.z - a.tx * w, Math.atan2(a.tx, a.tz)); b.tube([0, -0.75, 0], [pen, 0.78 + (u - 0.5) * 0.1, pen * 0.6], 0.1, 0.09, 7, bois(1 - u), true);
    if (i % 12 === 0) b.box(-0.3 * side, 0.58, 0, 0.02, 0.08, 0.06, { l: -1, c: [0.85, 0.32, 0.05], r: 0.25 }); }
}
const LINING: Skin = { l: 7, c: [0.33, 0.31, 0.27], r: 0.95, s: 3.4 }, TILE_BAND: Skin = { l: 7, c: [0.5, 0.45, 0.33], r: 0.6, s: 2.2 };
function arch(half: number): [number, number][] { const x = half + 1.3, out: [number, number][] = [[-x, -0.7], [-x, 1.5], [-x, 2.9]]; for (let i = 1; i < 12; i++) { const a = Math.PI - (i / 12) * Math.PI; out.push([Math.cos(a) * x, 2.9 + Math.sin(a) * 2.75]); } out.push([x, 2.9], [x, 1.5], [x, -0.7]); return out; }
function vault(b: Builder, r: Road, i: number) {
  const a = r.samples[i]!, c = r.samples[i + 1]!, pr = arch(r.half), i0 = 3.5 + depthIn(r, i), i1 = 3.5 + depthIn(r, i + 1); b.at(0, 0, 0);
  const P = (q: typeof a, k: [number, number]): V3 => [q.x + q.tz * k[0], q.y + k[1], q.z - q.tx * k[0]]; let u = 0;
  for (let k = 0; k < pr.length - 1; k++) { const p = pr[k]!, q = pr[k + 1]!, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, nx = -mx, ny = 2.6 - my, side = k === 0 || k === pr.length - 2, sk = side ? TILE_BAND : LINING, l = Math.hypot(q[0] - p[0], q[1] - p[1]), n: V3 = side || k === 1 || k === pr.length - 3 ? [a.tz * nx, 0, -a.tx * nx] : [a.tz * nx, ny, -a.tx * nx], at = b.data.length;
    b.poly([P(a, p), P(c, p), P(c, q), P(a, q)], n, sk, [[a.s / 3.4, u / 3.4], [c.s / 3.4, u / 3.4], [c.s / 3.4, (u + l) / 3.4], [a.s / 3.4, (u + l) / 3.4]]); u += l;
    // voûte lisse : normale propre à chaque arête, tangente comprise, sinon chaque pan accroche la lumière à part
    const N = (s: typeof a, j: number): V3 => { const w = pr[j]!, y = j < 3 || j > pr.length - 4 ? 0 : 2.6 - w[1], h = Math.hypot(w[0], y) || 1; return [-s.tz * w[0] / h, y / h, s.tx * w[0] / h]; }, no = [N(a, k), N(c, k), N(c, k + 1), N(a, k + 1)]; no.forEach((v, j) => v.forEach((q, i) => { b.nor[at / 4 * 3 + j * 3 + i] = q; }));
    b.data[at + 3] = i0; b.data[at + 7] = i1; b.data[at + 11] = i1; b.data[at + 15] = i0; }
}
function tunnelLamp(b: Builder, r: Road, i: number): Glow {
  const q = r.samples[i]!, sd = (i / 7) % 2 ? 1 : -1, o = sd * (r.half + 0.35); b.at(q.x + q.tz * o, q.y, q.z - q.tx * o, Math.atan2(q.tx, q.tz));
  b.box(0, 4.42, 0, 0.3, 0.12, 1.5, { l: -1, c: [0.12, 0.12, 0.12], r: 0.6, g: 4.5 }); b.box(0, 4.38, 0, 0.2, 0.05, 1.3, { l: -1, c: [1, 0.55, 0.2], g: 3 });
  return { x: b.ox, y: q.y + 4.1, z: b.oz, c: [1, 0.52, 0.18], r: 26, always: true };
}
function milestone(b: Builder, r: Road, i: number) { // borne kilométrique à tête jaune
  const q = r.samples[i]!, o = -(r.half + 1.15); b.at(q.x + q.tz * o, q.y - 0.25, q.z - q.tx * o, Math.atan2(q.tx, q.tz));
  b.box(0, 0, 0, 0.4, 0.62, 0.26, { l: 7, c: [0.74, 0.71, 0.63], r: 0.9 }, 'b'); b.box(0, 0.62, 0, 0.4, 0.2, 0.26, { l: 7, c: hex('#d9a320'), r: 0.8 }, 'b'); b.box(0, 0.82, 0, 0.28, 0.07, 0.2, { l: 7, c: hex('#d9a320'), r: 0.8 }, 'b');
}
function portal(b: Builder, half: number) {
  const pr = arch(half), Z = -1.3, W = half + 4.4, H = 7.7, st: Skin = { l: 8, c: [0.36, 0.33, 0.28], r: 1, s: 2.4 }, cap: Skin = { l: 7, c: [0.45, 0.42, 0.36], r: 0.95, s: 2 }, x = half + 1.3;
  for (const s of [-1, 1]) { b.poly([[s * x, -1.2, Z], [s * W, -1.2, Z], [s * W, H, Z], [s * x, H, Z]], [0, 0, -1], st); b.poly([[s * W, -1.2, Z], [s * W, -1.2, 2.5], [s * W, H, 2.5], [s * W, H, Z]], [s, 0, 0], st); }
  for (let k = 2; k < pr.length - 3; k++) { const p = pr[k]!, q = pr[k + 1]!; b.poly([[p[0], p[1], Z], [q[0], q[1], Z], [q[0], H, Z], [p[0], H, Z]], [0, 0, -1], st); }
  // claveaux clairs en saillie et retour de l'intrados
  for (let k = 0; k < pr.length - 1; k++) { const p = pr[k]!, q = pr[k + 1]!, e = (v: [number, number]): [number, number] => { const c = v[1] <= 2.9 ? 0 : Math.atan2((v[1] - 2.9) / 2.75, v[0] / x); return v[1] <= 2.9 ? [v[0] + Math.sign(v[0]) * 0.55, v[1]] : [v[0] + Math.cos(c) * 0.55, v[1] + Math.sin(c) * 0.55]; }, P = e(p), Q = e(q), z = Z - 0.14, g = k % 2 ? 1 : 0.9;
    const sk: Skin = { ...cap, c: [cap.c[0] * g, cap.c[1] * g, cap.c[2] * g] }; b.poly([[p[0], p[1], z], [q[0], q[1], z], [Q[0], Q[1], z], [P[0], P[1], z]], [0, 0, -1], sk);
    b.poly([[P[0], P[1], z], [Q[0], Q[1], z], [Q[0], Q[1], Z], [P[0], P[1], Z]], [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2 - 2.6, 0], sk); b.poly([[p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], 0.4], [p[0], p[1], 0.4]], [-(p[0] + q[0]) / 2, 2.6 - (p[1] + q[1]) / 2, 0], { ...LINING, g: 3.7 }); }
  b.box(0, H, Z + 0.35, W * 2 + 0.5, 0.35, 1.2, cap); for (const s of [-1, 1]) b.box(s * (W - 0.1), -1.2, Z - 0.2, 0.9, H + 1.6, 0.9, cap);
  b.box(0, 6.35, Z - 0.16, 2.5, 0.75, 0.14, { l: -1, c: hex('#e8dcc0'), r: 0.6 });
}
/** Paroi rocheuse qui ferme la découpe du relief au-dessus de la tête. */
function cliff(scene: Scene, mat: PBRMaterial, x: number, y: number, z: number, yaw: number, half: number) {
  const NO = 41, NV = 22, R = 30, pos: number[] = [], idx: number[] = [], c = Math.cos(yaw), s = Math.sin(yaw), W = (o: number, d: number): [number, number] => [x + o * c + d * s, z - o * s + d * c], keep: boolean[] = [];
  for (let i = 0; i < NO; i++) {
    const o = -R + (2 * R * i) / (NO - 1), [bx, bz] = W(o, -2.5), [tx, tz] = W(o, 6), lo = ground(bx, bz).y - y - 1.2, hi = Math.max(lo + 0.5, ground(tx, tz).y - y + 0.35), side = smooth(12, R, Math.abs(o));
    for (let k = 0; k <= NV; k++) {
      const v = Math.min(1, k / (NV - 2)), h = lo + (hi - lo) * v, calm = 1 - smooth(5, 9, Math.max(Math.abs(o) - half + 2, h - 1.5)), n = fbm(o / 5 + 40, h / 6 + yaw, 4, 311) - 0.42, big = fbm(o / 15 + 9, h / 17, 3, 313) - 0.45;
      let d = -0.7 + 2.6 * v * v + side * 6.5 - (n * 3.4 + big * 5) * (1 - calm) * (1 - side) * smooth(0, 0.12, 1 - v), e = h; if (k === NV - 1) { d = 6; const [ax, az] = W(o, 6); e = ground(ax, az).y - y + 0.3; } if (k === NV) { d = 12; const [ax, az] = W(o, 12); e = ground(ax, az).y - y - 0.4; }
      const [px, pz] = W(o, d); pos.push(px, y + e, pz); keep.push(Math.abs(o) < half + 2.6 && h < 6.6 && k < NV - 2);
    }
  }
  const n = NV + 1; for (let i = 0; i < NO - 1; i++) for (let k = 0; k < NV; k++) { const a = i * n + k, b = a + n; if (keep[a] || keep[b] || keep[a + 1] && keep[b + 1]) continue; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const d = new Float32Array((pos.length / 3) * 4); for (let i = 0; i < d.length; i += 4) { d[i + 1] = 60; d[i + 3] = 1; }
  const m = vertexMesh('paroi', scene, pos, flip(idx), mat, d); return m;
}
