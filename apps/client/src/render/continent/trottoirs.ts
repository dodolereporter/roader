/** Trottoirs pavés des bourgs : une bande continue entre la chaussée et les façades, bordure de pierre comprise. Versée au bâti du carré : aucun appel de dessin de plus. Rien ne bute dessus, le relief est trop bas. */
import * as G from '@roader/world/gen';
import { SKINS } from '../world/bati-formes.ts';
import type { Geometrie, Skin, V3 } from '../world/geometrie.ts';

/** largeur laissée devant les façades par le générateur (`TROT` de decor.ts) ; hauteur de la bordure */
const LARGE = 2.3, HAUT = 0.075, RECUL = 3.2, RUES = new Set(['principale', 'rue', 'desserte']), BORDURE: Skin = { l: SKINS.pierre.l, c: [0.36, 0.345, 0.31], s: 1.4, r: 0.95 };
export function trottoirs(b: Geometrie, m: G.MondeGen, x0: number, z0: number, x1: number, z1: number, ox: number, oz: number): void {
  const F: [number, number, number, number, number][] = []; for (const c of m.cantonsDans(x0 - 20, z0 - 20, x1 + 20, z1 + 20)) if (c.pole?.rang === 'bourg') for (const h of m.decor(c.i, c.j).houses) if (h.x > x0 - 20 && h.x < x1 + 20 && h.z > z0 - 20 && h.z < z1 + 20) F.push([h.x, h.z, h.yaw, h.w / 2, h.d / 2]); if (!F.length) return;
  /** une façade regarde ce point du trottoir, à son alignement ou derrière un jardinet */
  const borde = (x: number, z: number) => F.some(([hx, hz, yaw, a, p]) => { const s = Math.sin(yaw), k = Math.cos(yaw), dx = x - hx, dz = z - hz, u = dx * k - dz * s, v = -(dx * s + dz * k) - p; return Math.abs(u) < a + 3.2 && v > -0.6 && v < RECUL; });
  b.at(-ox, 0, -oz);
  for (const rt of m.routesDans(x0, z0, x1, z1)) { if (!RUES.has(rt.rang) || rt.classe >= 4) continue; const S = rt.samples;
    for (const s of [1, -1]) { type Coupe = { a: V3; b: V3; bas: number; /** abscisse le long de la rue */ s: number } | null; let av: Coupe = null; const ici = (e: G.Echantillon) => e.x >= x0 && e.x < x1 && e.z >= z0 && e.z < z1;
      const coupe = (i: number): Coupe => { const e = S[i]; if (!e || e.tunnel || e.pont) return null; const p = (u: number) => [e.x + e.tz * u * s, e.z - e.tx * u * s] as const, [ax, az] = p(rt.half + 0.12), [bx, bz] = p(rt.half + LARGE + 0.05), [mx, mz] = p(rt.half + LARGE); if (!borde(mx, mz)) return null; /* une autre chaussée passe là */ for (const u of [0.5, LARGE]) { const [x, z] = p(rt.half + u), n = m.nearestRoad(x, z, 12); if (n && n.road.id !== rt.id && n.dist < n.road.half + 0.35) return null; }
        const ya = Math.max(m.ground(ax, az).y, e.y - 0.05) + HAUT, yb = m.ground(bx, bz).y + 0.04; return { a: [ax, ya, az], b: [bx, yb, bz], bas: ya - 0.3, s: e.s }; };
      const bout = (c: NonNullable<Coupe>, n: V3) => b.poly([c.a, c.b, [c.b[0], c.b[1] - 0.3, c.b[2]], [c.a[0], c.bas, c.a[2]]], n, BORDURE, [[0, 0], [1.6, 0], [1.6, 0.2], [0, 0.2]]);
      for (let i = 1; i < S.length; i++) { if (!ici(S[i - 1]!)) { av = null; continue; } av ??= coupe(i - 1); const q = coupe(i), e = S[i]!, t: V3 = [e.tx, 0, e.tz]; if (!av || !q) { av = q; continue; }
        const d: V3 = [e.tz * s, 0, -e.tx * s], r = 0.16, dedans = (c: NonNullable<Coupe>): V3 => [c.a[0] + d[0] * r, c.a[1], c.a[2] + d[2] * r], A = dedans(av), Q = dedans(q); // bordure de pierre, puis pavés
        const C = 2.1, v0 = av.s / C, v1 = q.s / C; b.poly([A, Q, q.b, av.b], [0, 1, 0], SKINS.pave, [[r / C, v0], [r / C, v1], [LARGE / C, v1], [LARGE / C, v0]]); /* rangs en travers de la rue ; des coordonnées du monde, à 50 km, perdraient leur finesse */ b.poly([av.a, q.a, Q, A], [0, 1, 0], BORDURE, [[v0 * 1.5, 0], [v1 * 1.5, 0], [v1 * 1.5, 0.11], [v0 * 1.5, 0.11]]); b.poly([av.a, q.a, [q.a[0], q.bas, q.a[2]], [av.a[0], av.bas, av.a[2]]], [-d[0], 0, -d[2]], BORDURE, [[v0 * 1.5, 0], [v1 * 1.5, 0], [v1 * 1.5, 0.2], [v0 * 1.5, 0.2]]);
        if (!coupe(i - 2)) bout(av, [-t[0], 0, -t[2]]); if (!coupe(i + 1)) bout(q, t); av = q; } } }
}
