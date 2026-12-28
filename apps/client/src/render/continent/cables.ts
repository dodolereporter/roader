/** Câbles porteurs, suspentes et haubans des grands ponts, dessinés seulement : on ne roule pas dessus. */
import type * as G from '@roader/world/gen';
import { SKINS } from '../world/bati-formes.ts';
import type { Geometrie, Skin, V3 } from '../world/geometrie.ts';

const ACIER: Skin = { ...SKINS.metal, c: [0.3, 0.31, 0.31] };
/** Brins dont le milieu tombe dans la case. De loin, les suspentes, plus fines qu'un pixel, sont laissées de côté. */
export function cables(b: Geometrie, m: G.MondeGen, x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, fin: boolean) {
  const brin = (p: V3, q: V3, r: number, n: number) => { const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2; if (x < x0 || x >= x1 || z < z0 || z >= z1) return; b.at(p[0] - ox, p[1], p[2] - oz); b.tube([0, 0, 0], [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r, r, n, ACIER); };
  for (const c of m.cantonsDans(x0 - 400, z0 - 400, x1 + 400, z1 + 400)) for (const o of m.ouvrages(c.i, c.j)) {
    if (o.genre !== 'suspendu' && o.genre !== 'haubans') continue; const A = o.axe, py = o.piles.filter((p) => p.role === 'pylone'); if (A.length < 4 || !py.length) continue;
    const s = [0]; for (let k = 1; k < A.length; k++) s.push(s[k - 1]! + Math.hypot(A[k]!.x - A[k - 1]!.x, A[k]!.z - A[k - 1]!.z)); const L = s[s.length - 1]!;
    for (const cote of [1, -1]) {
      const T = py.map((p) => { let k = 0; A.forEach((a, i) => { if (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(A[k]!.x - p.x, A[k]!.z - p.z)) k = i; }); const a = A[k]!, u = (p.x - a.x) * a.tx + (p.z - a.z) * a.tz; return { s: s[k]! + u, y: p.y1 - 0.4, pont: a.y, lat: (p.x - a.x) * a.tz - (p.z - a.z) * a.tx }; }).filter((t) => t.lat * cote > 0).sort((p, q) => p.s - q.s); if (!T.length) continue; const lat = T[0]!.lat, bord = cote * Math.min(Math.abs(lat), o.largeur / 2 + 0.3);
      const en = (k: number, y: number, d = lat): V3 => { const a = A[k]!; return [a.x + a.tz * d, y, a.z - a.tx * d]; }, tete = (t: (typeof T)[number]): V3 => { let k = 0; while (k < s.length - 2 && s[k + 1]! < t.s) k++; const a = A[k]!, u = t.s - s[k]!; return [a.x + a.tx * u + a.tz * lat, t.y, a.z + a.tz * u - a.tx * lat]; };
      if (o.genre === 'haubans') { T.forEach((t, i) => { const g = i ? (T[i - 1]!.s + t.s) / 2 : 0, d = i + 1 < T.length ? (t.s + T[i + 1]!.s) / 2 : L, h = tete(t); A.forEach((a, k) => { const e = Math.abs(s[k]! - t.s), portee = s[k]! < t.s ? t.s - g : d - t.s; if (s[k]! < g || s[k]! > d || e < 9) return; brin(en(k, a.y + 0.1, bord), [h[0], t.y - 0.8 - (1 - e / Math.max(portee, 1)) * 0.38 * (t.y - t.pont), h[2]], fin ? 0.11 : 0.14, fin ? 5 : 3); }); }); continue; }
      // travées : d'un ancrage au premier pylône, de pylône en pylône, puis au second ancrage
      const N = [{ s: 0, y: A[0]!.y + 0.3 }, ...T, { s: L, y: A[A.length - 1]!.y + 0.3 }];
      for (let i = 0; i + 1 < N.length; i++) {
        const p = N[i]!, q = N[i + 1]!, l = q.s - p.s; if (l < 4) continue; const milieu = A[s.findIndex((v) => v >= (p.s + q.s) / 2)]!, centrale = i > 0 && i + 2 < N.length, fleche = centrale ? Math.max(0, (p.y + q.y) / 2 - milieu.y - 2) : l * 0.03;
        const y = (v: number) => { const t = (v - p.s) / l; return p.y + (q.y - p.y) * t - 4 * fleche * t * (1 - t); }; let avant: V3 = i ? tete(T[i - 1]!) : en(0, p.y);
        for (let k = 0; k < A.length; k++) { if (s[k]! <= p.s + 1.5 || s[k]! >= q.s - 1.5) continue; const h = en(k, y(s[k]!)); brin(avant, h, fin ? 0.17 : 0.24, fin ? 6 : 3); avant = h; if (fin && h[1] > A[k]!.y + 0.6) brin(en(k, A[k]!.y - 0.1), h, 0.055, 4); }
        brin(avant, i + 2 < N.length ? tete(T[i]!) : en(A.length - 1, q.y), fin ? 0.17 : 0.24, fin ? 6 : 3);
      }
    }
  }
}
