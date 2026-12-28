/** Calculs de relief hors du fil principal : tuiles, arbres, herbe et fond du lac. */
import { BOXES, fbm, ground, lakeDistance, SEED, smooth, treesIn, TREE_CELL, hash2 } from '@roader/world';
import { grid, paving, type Req, type Res } from './sol.ts';

const post = (r: Res, t: Transferable[]) => (self as unknown as Worker).postMessage(r, t);
/** Altitude de la maille affichée (triangles de 4 m), pour poser l'herbe sans la faire flotter. */
const near = new Map<string, number>();
function g4(i: number, j: number) { const k = i + ',' + j, h = near.get(k); if (h !== undefined) return h; if (near.size > 4000) near.clear(); const y = ground(i * 4, j * 4).y; near.set(k, y); return y; }
function meshY(x: number, z: number) {
  const i = Math.floor(x / 4), j = Math.floor(z / 4), u = x / 4 - i, v = z / 4 - j, b = g4(i + 1, j), c = g4(i, j + 1);
  if (u + v <= 1) { const a = g4(i, j); return a + (b - a) * u + (c - a) * v; }
  const d = g4(i + 1, j + 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
/** Rochers d'une cellule, gardés en mémoire : l'herbe les contourne. */
const cailloux = new Map<string, number[]>();
function rochers(cx: number, cz: number, flats: [number, number, number][]): number[] {
  const cle = cx + ',' + cz, vu = cailloux.get(cle); if (vu) return vu; if (cailloux.size > 40) cailloux.clear();
  const out: number[] = [], st = TREE_CELL / 18;
  for (let i = 0; i < 18; i++) for (let j = 0; j < 18; j++) {
    const a = cx * 18 + i, b = cz * 18 + j, r = hash2(a, b, SEED + 301), x = cx * TREE_CELL + (i + hash2(a, b, SEED + 302)) * st, z = cz * TREE_CELL + (j + hash2(a, b, SEED + 303)) * st;
    const g = ground(x, z); if (g.road < 8.2 || (g.zone === 2 && g.road < 12)) continue;
    const sx = ground(x + 2.5, z).y - ground(x - 2.5, z).y, sz = ground(x, z + 2.5).y - ground(x, z - 2.5).y, sl = Math.sqrt(sx * sx + sz * sz) / 5, shore = g.y > -0.7 && g.y < 1.4;
    const p = shore ? 0.5 : smooth(0.62, 1.15, sl) * (g.road < 60 ? 0.9 : 0.35); if (r > p || g.y < -0.7) continue;
    if (flats.some(([fx, fz, fr]) => (x - fx) ** 2 + (z - fz) ** 2 < fr * fr)) continue;
    const s = shore ? 0.35 + hash2(a, b, 41) * 0.9 : Math.min(0.9 + hash2(a, b, 42) * 2.6, (g.road - 5.6) * 0.62); out.push(x, g.y - s * 0.28, z, s, r * 60, hash2(a, b, 43));
  }
  cailloux.set(cle, out); return out;
}
self.onmessage = (ev: MessageEvent<Req>) => {
  const m = ev.data; self.postMessage({ debut: m.id });
  if (m.t === 'tuile') { const r = grid(m.size, m.ix, m.iz); post({ t: 'tuile', id: m.id, ...r }, [r.pos.buffer, r.nor.buffer, r.data.buffer, r.idx.buffer]); }
  else if (m.t === 'arbres') { // un bloc de n × n cellules
    const out: number[] = []; for (let a = 0; a < m.n; a++) for (let b = 0; b < m.n; b++) for (const q of treesIn(m.cx * m.n + a, m.cz * m.n + b)) out.push(q.x, q.y, q.z, q.s, q.yaw, q.kind);
    const d = new Float32Array(out); post({ t: 'arbres', id: m.id, d }, [d.buffer]);
  } else if (m.t === 'herbe') { // touffes d'un carré de `size` mètres : x, y, z, échelle, lacet, teinte
    const out: number[] = [], n = Math.round(m.size / 0.62), x0 = m.cx * m.size, z0 = m.cz * m.size, mx = x0 + m.size / 2, mz = z0 + m.size / 2;
    const murs = BOXES.filter((b) => Math.abs(b.x - mx) < m.size / 2 + b.hx + b.hz && Math.abs(b.z - mz) < m.size / 2 + b.hx + b.hz), pierres: [number, number, number][] = [];
    for (let a = Math.floor((x0 - 4) / TREE_CELL); a <= Math.floor((x0 + m.size + 4) / TREE_CELL); a++) for (let b = Math.floor((z0 - 4) / TREE_CELL); b <= Math.floor((z0 + m.size + 4) / TREE_CELL); b++) { const q = rochers(a, b, m.rocs); for (let i = 0; i < q.length; i += 6) if (Math.abs(q[i]! - mx) < m.size / 2 + 4 && Math.abs(q[i + 2]! - mz) < m.size / 2 + 4) pierres.push([q[i]!, q[i + 2]!, (q[i + 3]! * 1.15 + 0.25) ** 2]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = m.cx * n + i, b = m.cz * n + j, x = x0 + ((i + hash2(a, b, 901)) * m.size) / n, z = z0 + ((j + hash2(a, b, 902)) * m.size) / n, r = hash2(a, b, 903);
      const dens = fbm(x / 23, z / 23, 3, 77); if (r > smooth(0.2, 0.55, dens) * 0.95 + 0.12) continue;
      const g = ground(x, z); if (g.zone === 2 && g.road < 6) continue; if (g.road < 6 + r * 1.2 || g.y < 1.1 || m.flats.some(([fx, fz, fr]) => (x - fx) ** 2 + (z - fz) ** 2 < fr * fr)) continue;
      if (Math.abs(paving(x, z)) > 0.35 + r) continue;
      const y = meshY(x, z); if (Math.hypot(meshY(x + 1, z) - y, meshY(x, z + 1) - y) > 0.52 + r * 0.14) continue; // au-delà, le sol est peint en roche
      if (pierres.some(([px, pz, d]) => (px - x) ** 2 + (pz - z) ** 2 < d)) continue;
      if (murs.some((b) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return b.y - b.hy < y + 0.9 && b.y + b.hy > y && Math.abs(dx * c - dz * s) < b.hx + 0.25 && Math.abs(dx * s + dz * c) < b.hz + 0.25; })) continue;
      const verge = 1 - smooth(6, 12, g.road); out.push(x, y - 0.04, z, 0.42 + 0.5 * hash2(a, b, 904) + verge * 0.18, r * 40, hash2(a, b, 905));
    }
    const d = new Float32Array(out); post({ t: 'herbe', id: m.id, d }, [d.buffer]);
  } else if (m.t === 'rochers') { // éperons rocheux au pied des talus raides : x, y, z, échelle, lacet, forme
    const out = rochers(m.cx, m.cz, m.flats);
    const d = new Float32Array(out); post({ t: 'rochers', id: m.id, d }, [d.buffer]);
  } else if (m.t === 'lac') {
    const d = new Float32Array(m.w * m.h);
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const x = m.x + i * m.st, z = m.z + j * m.st; d[j * m.w + i] = lakeDistance(x, z) > 130 ? 9 : ground(x, z).y; }
    post({ t: 'lac', id: m.id, d }, [d.buffer]);
  }
};
