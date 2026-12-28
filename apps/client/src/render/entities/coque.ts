/** Coques de remorque : peau galbée, flancs réellement percés, doublage de bois, embrasures et encadrements. Repère du module. */
import { isBox, layoutOf, WALL, type Layout, type ModuleSpec, type Vec3 } from '@roader/content';
import { box, crease, cyl, grp, lerp, orient, ring, rrect, surf, tube, type Etapes, type Grp } from './geo.ts';

export interface Hole { z: number; y: number; w: number; h: number }
export interface Baie extends Hole { id: string; face: 'gauche' | 'droite' | 'avant' | 'arriere' }
type P2 = [number, number];
/** Profondeur du passage de roue depuis le flanc : la coque « passage_roue » du modèle s'arrête à 0,275 m. */
const CREUX = 0.278;
/** Volume laissé libre autour d'une roue, à la taille de la coque du modèle (rayon 0,385 pour une roue de 0,305). */
export const creuxRoue = (hw: number, r: number, z: number) => { const e = (r + 0.065) / 0.37; return { x: hw - CREUX, haut: r + 0.39 * e, z0: z - 0.392 * e, z1: z + 0.392 * e }; };
/** Plancher en panneaux jointifs, échancré de chaque côté autour des roues. */
export function plancher(mat: string, hx: number, z0: number, z1: number, y: number, ep: number, creux: number, trous: [number, number][]): Grp[] {
  const g = [box(mat, [creux * 2, ep, z1 - z0], [0, y, (z0 + z1) / 2], 0.002)], l = hx - creux; let z = z0;
  for (const [a, b] of [...trous, [z1, z1] as [number, number]]) { if (a - z > 0.01) for (const k of [-1, 1]) g.push(box(mat, [l, ep, a - z], [k * (creux + l / 2), y, (z + a) / 2], 0.002)); z = Math.max(z, b); }
  return g;
}
/** Habillage creux du passage de roue, vu de l'intérieur : dessus, joue et deux bouts, sans rien dans le logement de la roue. */
export function habillageRoue(side: number, hw: number, r: number, z: number, sol: number): Grp[] {
  const c = creuxRoue(hw, r, z), ep = 0.014, x1 = hw - WALL + 0.004, h = c.haut - sol + ep, lz = c.z1 - c.z0 + ep * 2, lx = x1 - c.x + ep, mx = side * (x1 - lx / 2);
  return [box('bois_clair', [lx, ep, lz], [mx, c.haut + ep / 2, z], 0.004), box('bois_clair', [ep, h, lz], [side * (c.x - ep / 2), sol + h / 2, z], 0.004), ...[-1, 1].map((k) => box('bois_clair', [lx, h, ep], [mx, sol + h / 2, z + k * (lz - ep) / 2], 0.004))];
}

/** Panneau (z,y) percé de rectangles, découpé en colonnes ; `X` donne le galbe. Les coupes régulières laissent la tôle se bosseler. */
export function panneau(mat: string, side: number, zs: number[], lo: (z: number) => number, hi: (z: number) => number, holes: Hole[], X: (z: number, y: number) => number, step = 0.22, out = true): Grp {
  const g = grp(mat), z0 = Math.min(...zs), z1 = Math.max(...zs), cut = new Set<number>(zs); for (let z = z0; z < z1; z += step) cut.add(z); for (const h of holes) for (const z of [h.z - h.w / 2, h.z + h.w / 2]) if (z > z0 && z < z1) cut.add(z);
  const Z = [...cut].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1]! > 1e-4), at = new Map<string, number>(), v = (z: number, y: number) => { const k = `${z.toFixed(4)},${y.toFixed(4)}`; let i = at.get(k); if (i === undefined) { i = g.pos.length / 3; at.set(k, i); g.pos.push(X(z, y), y, z); g.nor.push(side * (out ? 1 : -1), 0, 0); } return i; };
  for (let i = 0; i < Z.length - 1; i++) {
    const a = Z[i]!, b = Z[i + 1]!, m = (a + b) / 2, e = 1e-5, la = lo(a + e), lb = lo(b - e), ha = hi(a + e), hb = hi(b - e); let spans: [number, number][] = [[Math.min(la, lb), Math.max(ha, hb)]];
    for (const h of holes) if (m > h.z - h.w / 2 && m < h.z + h.w / 2) spans = spans.flatMap(([p, q]) => { const u = h.y - h.h / 2, w = h.y + h.h / 2; if (w <= p || u >= q) return [[p, q]] as [number, number][]; const r: [number, number][] = []; if (u > p) r.push([p, u]); if (w < q) r.push([w, q]); return r; });
    for (const [p, q] of spans) { const ys = [p]; for (let y = Math.ceil((p + 0.02) / step) * step; y < q - 0.02; y += step) ys.push(y); ys.push(q);
      for (let k = 0; k < ys.length - 1; k++) { const c = (y: number, l: number, h: number) => Math.min(h, Math.max(l, y)), A = v(a, c(ys[k]!, la, ha)), B = v(b, c(ys[k]!, lb, hb)), C = v(b, c(ys[k + 1]!, lb, hb)), D = v(a, c(ys[k + 1]!, la, ha)); if (A !== B && B !== C && A !== C) g.idx.push(A, B, C); if (A !== C && C !== D && A !== D) g.idx.push(A, C, D); } }
  }
  const c = crease(g, 50); if (c.nor.length && (c.nor[0]! * side * (out ? 1 : -1)) < 0) for (let i = 0; i < c.nor.length; i++) c.nor[i] = -c.nor[i]!;
  return orient(c);
}
/** Arrondit une ligne brisée ouverte. */
function round(p: P2[], r: number[], n = 7): P2[] {
  const o: P2[] = [p[0]!]; for (let i = 1; i < p.length - 1; i++) { const [x, y] = p[i]!, A = p[i - 1]!, B = p[i + 1]!, la = Math.hypot(A[0] - x, A[1] - y), lb = Math.hypot(B[0] - x, B[1] - y), d = Math.min(r[i]!, la * 0.48, lb * 0.48), a: P2 = [x + (A[0] - x) / la * d, y + (A[1] - y) / la * d], b: P2 = [x + (B[0] - x) / lb * d, y + (B[1] - y) / lb * d]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([a[0] * u * u + 2 * x * u * t + b[0] * t * t, a[1] * u * u + 2 * y * u * t + b[1] * t * t]); } }
  o.push(p[p.length - 1]!); return o;
}
export interface Coque {
  lay: Layout; /** bas de caisse */ y0: number; c: number; e: number; line: P2[]; hi: (z: number) => number; hin: (z: number) => number; baies: Baie[]; porte: Hole | null; slope: number;
}
/** Profil et percements d'une caisse fermée. */
export function profil(s: ModuleSpec): Coque {
  const lay = layoutOf(s), hl = s.len / 2, y0 = 0.4, H = s.hei, car = s.kind === 'caravane', R = car ? 0.3 + s.roof * 0.34 : 0.12 + s.roof * 0.22, sl = car ? 0.06 + s.nose * 0.38 : s.nose * 0.24, waist = car ? 1.16 : 1.5;
  const line = round([[-hl, y0], [-hl + (car ? 0.05 : 0), H], [hl - sl, H], [hl, waist], [hl - (car ? 0.045 : 0.02), y0]], [0, R, R, 0.34, 0]);
  // points intermédiaires : la peau reste déformable et les lunettes tombent sur des arêtes
  const c = 0.055 + 0.03 * s.roof, e = 0.02 + 0.13 * s.roof, dense: P2[] = []; const ys = car ? [1.32, 1.96] : []; const front = car ? [1.36, 1.92] : [];
  for (let i = 0; i < line.length - 1; i++) { const a = line[i]!, b = line[i + 1]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = new Set([0]); for (let k = 1; k < Math.ceil(L / 0.25); k++) t.add(k / Math.ceil(L / 0.25)); for (const y of i < 2 ? ys : a[1] > b[1] + 0.01 && a[0] > 0 ? front : []) { const u = (y - a[1]) / (b[1] - a[1]); if (u > 0 && u < 1) t.add(u); } for (const u of [...t].sort((x, y) => x - y)) dense.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); } dense.push(line[line.length - 1]!);
  const inset = (d0: number, b = 0) => dense.map((p, i) => { const n = normal(dense, i), d = d0 + b * bombe(n); return [p[0] - n[0] * d, p[1] - n[1] * d] as P2; }), top = (l: P2[]) => (z: number) => { let m = y0; for (let i = 0; i < l.length - 1; i++) { const a = l[i]!, b = l[i + 1]!, p = Math.min(a[0], b[0]) - 1e-4, q = Math.max(a[0], b[0]) + 1e-4; if (z < p || z > q) continue; const d = b[0] - a[0]; m = Math.max(m, Math.abs(d) < 1e-5 ? Math.max(a[1], b[1]) : lerp(a[1], b[1], Math.min(1, Math.max(0, (z - a[0]) / d)))); } return m; };
  const hi = top(inset(c, e)), hin = top(inset(0.07, e)); let porte: Hole | null = null;
  if (lay.door?.side === 'droite') { const d = lay.door, h = Math.min(d.h, Math.min(hi(d.at - d.w / 2), hi(d.at + d.w / 2)) - lay.floorY - 0.05); porte = { z: d.at, y: lay.floorY + h / 2, w: d.w, h }; }
  const baies: Baie[] = s.openings.map((o) => ({ ...o, face: o.side, h: Math.min(o.h, 2 * (hi(o.z) - 0.04 - o.y)) }));
  if (car) { baies.push({ id: 'lunette-ar', face: 'arriere', z: 0, y: 1.64, w: Math.min(1.25, s.wid - 0.7), h: 0.64 }); baies.push({ id: 'lunette-av', face: 'avant', z: 0, y: 1.64, w: Math.min(1.4, s.wid - 0.55), h: 0.56 }); }
  return { lay, y0, c, e, line: dense, hi, hin, baies, porte, slope: sl };
}
/** Le bombé transversal ne concerne que le toit : les faces avant et arrière restent planes, leurs vitrages aussi. */
const bombe = (n: P2) => { const t = Math.min(1, Math.max(0, (n[1] - 0.2) / 0.65)); return t * t * (3 - 2 * t); };
const normal = (l: P2[], i: number): P2 => { const a = l[Math.max(0, i - 1)]!, b = l[Math.min(l.length - 1, i + 1)]!, x = b[0] - a[0], y = b[1] - a[1], m = Math.hypot(x, y) || 1; return [-y / m, x / m]; };
/** Position le long du profil, à la hauteur donnée, sur la face avant ou arrière. */
export function surFace(q: Coque, face: 'avant' | 'arriere', y: number, dedans = 0): { z: number; a: number } {
  const l = q.line, f = face === 'avant'; for (let k = 0; k < l.length - 1; k++) { const i = f ? l.length - 2 - k : k, a = l[i]!, b = l[i + 1]!; if ((y - a[1]) * (y - b[1]) <= 0 && Math.abs(a[1] - b[1]) > 0.02) { const z = lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); return { z: z + (f ? -dedans : dedans), a: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } } return { z: l[0]![0], a: 0 };
}
/** Peau tendue le long du profil ; `d` rentre la surface pour le doublage. */
function peau(mat: string, s: ModuleSpec, q: Coque, dedans: boolean, holes: Baie[]): Grp {
  const hw = s.wid / 2 - (dedans ? WALL : 0), { c, e } = q, xs: { x: number; o: number; b: number }[] = [], n = 5, inner = s.wid / 2 - c;
  if (dedans) { for (let k = 0; k <= 12; k++) { const x = -hw + 2 * hw * k / 12; xs.push({ x, o: 0.07, b: e * Math.min(1, (x / inner) ** 2) }); } }
  else { for (let k = 0; k <= n; k++) { const a = k / n * Math.PI / 2; xs.push({ x: -hw + c - Math.cos(a) * c, o: c - Math.sin(a) * c, b: e }); } for (let k = 1; k < 12; k++) { const x = -inner + 2 * inner * k / 12; xs.push({ x, o: 0, b: e * (x / inner) ** 2 }); } for (let k = n; k >= 0; k--) { const a = k / n * Math.PI / 2; xs.push({ x: hw - c + Math.cos(a) * c, o: c - Math.sin(a) * c, b: e }); } }
  for (const h of holes) for (const x of [-h.w / 2, h.w / 2]) if (!xs.some((v) => Math.abs(v.x - x) < 1e-3)) xs.push({ x, o: dedans ? 0.07 : 0, b: e * (x / inner) ** 2 }); xs.sort((a, b) => a.x - b.x);
  const g = grp(mat), W = xs.length, l = dedans ? q.line.filter((p) => p[1] > q.lay.floorY - 0.12) : q.line;
  l.forEach((p, i) => { const m = normal(l, i), k = bombe(m); for (const v of xs) { const o = v.o + v.b * k; let z = p[0] - m[0] * o, y = p[1] - m[1] * o; if (i === 0 || i === l.length - 1) y = p[1]; g.pos.push(v.x, y, z); } });
  for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < W - 1; k++) {
    const x = (xs[k]!.x + xs[k + 1]!.x) / 2, y = (l[i]![1] + l[i + 1]![1]) / 2, steep = Math.abs(l[i + 1]![1] - l[i]![1]) > 0.35 * Math.abs(l[i + 1]![0] - l[i]![0]), f = (l[i]![0] + l[i + 1]![0]) / 2 > 0 ? 'avant' : 'arriere';
    if (steep && holes.some((h) => h.face === f && Math.abs(x) < h.w / 2 && Math.abs(y - h.y) < h.h / 2)) continue; const a = i * W + k; g.idx.push(a, a + W + 1, a + 1, a, a + W, a + W + 1);
  }
  g.nor = new Array(g.pos.length).fill(0); const o = crease(g, 60); // sens : vers l'extérieur du profil, ou l'intérieur pour le doublage
  let sum = 0; for (let i = 0; i < o.pos.length; i += 3) sum += o.nor[i + 1]! * (o.pos[i + 1]! - 1.2) + o.nor[i + 2]! * o.pos[i + 2]!; if ((sum < 0) !== dedans) for (let i = 0; i < o.nor.length; i++) o.nor[i] = -o.nor[i]!;
  return orient(o);
}
/** Tourne un cadre du plan (z,y) vers une face avant ou arrière inclinée. */
export function versFace(g: Grp, z: number, y: number, a: number, avant: boolean): Grp {
  const o: Grp = { ...g, pos: [], nor: [], idx: g.idx.slice() }, s = avant ? 1 : -1, sn = Math.sin(a), cs = Math.cos(a), t = (x: number, v: number, u: number, b: number): Vec3 => [u * s * -1, b + v * cs - x * s * sn * 1, v * sn * (Math.sign(cs) || 1) + x * s * Math.abs(cs)];
  const dir = Math.sign(cs) || 1; for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i]!, v = g.pos[i + 1]!, u = g.pos[i + 2]!, up: P2 = [sn * dir, cs * dir], nz = avant ? cs * dir : -cs * dir, ny = avant ? -sn * dir : sn * dir; o.pos.push(-u * s, y + v * up[1] + x * ny, z + v * up[0] + x * nz); const p = g.nor[i]!, q = g.nor[i + 1]!, r = g.nor[i + 2]!; o.nor.push(-r * s, q * up[1] + p * ny, q * up[0] + p * nz); } void t; return orient(o);
}
/** Encadrement complet d'une baie dans le plan (z,y), extérieur côté +x : joint noir, filet d'alu, cadre intérieur. */
function cadre(b: Hole, side: number, hw: number, bois: string): Grp[] {
  const r = Math.min(0.1, b.w * 0.18, b.h * 0.22), o = (d: number, k = r): P2[] => rrect(b.w + d, b.h + d, Math.max(0.012, k), 5), at = (x: number): Vec3 => [side * x, b.y, b.z], sq = (d: number): P2[] => rrect(b.w + d, b.h + d, 0.004, 5);
  return [ring('alu', o(0.105, r + 0.05), o(0.052, r + 0.026), 0.016, at(hw + 0.004)), ring('noir', o(0.064, r + 0.03), o(-0.022, r), 0.026, at(hw + 0.002)), ring('noir', sq(0.004), o(-0.03, r), 0.012, at(hw - 0.014)),
    ring(bois, sq(0.10), o(-0.012, r * 0.9), 0.018, at(hw - WALL - 0.008)), embrasure(b, side, hw)];
}
function embrasure(b: Hole, side: number, hw: number): Grp { const g = grp('bois_clair'), z0 = b.z - b.w / 2, z1 = b.z + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2, a = side * (hw - 0.012), c = side * (hw - WALL - 0.004); const q = (p: Vec3[], n: Vec3) => { const k = g.pos.length / 3; for (const v of p) { g.pos.push(...v); g.nor.push(...n); } g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }; q([[a, y0, z0], [c, y0, z0], [c, y0, z1], [a, y0, z1]], [0, 1, 0]); q([[a, y1, z0], [c, y1, z0], [c, y1, z1], [a, y1, z1]], [0, -1, 0]); q([[a, y0, z0], [c, y0, z0], [c, y1, z0], [a, y1, z0]], [0, 0, 1]); q([[a, y0, z1], [c, y0, z1], [c, y1, z1], [a, y1, z1]], [0, 0, -1]); return orient(g); }
export const vitre = (b: Hole, side: number, x: number, mat = 'verre'): Grp => { const g = grp(mat); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { g.pos.push(side * x, b.y + v * (b.h / 2 - 0.008), b.z + u * (b.w / 2 - 0.008)); g.nor.push(side, 0, 0); } g.idx.push(0, 1, 2, 0, 2, 3); return orient(g); };

export interface Caisse { dehors: Grp[]; dedans: Grp[]; verre: Grp[]; porte: { dehors: Grp[]; verre: Grp[]; pivot: Vec3 } | null; coque: Coque }
/** Caisse fermée complète. La porte est rendue séparément, dans le repère de sa charnière avant. */
export function* caisse(s: ModuleSpec): Etapes<Caisse> {
  const q = profil(s), { lay } = q, hw = s.wid / 2, hl = s.len / 2, dehors: Grp[] = [], dedans: Grp[] = [], verre: Grp[] = [], z0 = -hl + q.c * 0.9, z1 = q.line[q.line.length - 1]![0] - q.c * 0.9, zf = lay.inside!.z1 + 0.06;
  const av = q.baies.filter((b) => b.face === 'avant' || b.face === 'arriere'), arch = (z: number) => { let y = q.y0; for (const w of lay.wheels) { const R = w.r + 0.065, d = z - w.z; if (Math.abs(d) < R) y = Math.max(y, w.r + Math.sqrt(R * R - d * d)); } return y; }, arcZ = lay.wheels.filter((w) => w.x > 0).flatMap((w) => Array.from({ length: 13 }, (_, k) => w.z - Math.cos(k / 12 * Math.PI) * (w.r + 0.0649)));
  const zmax = Math.max(...q.line.map((p) => p[0])) - q.c - 0.001, zsOut = [z0, zmax, ...q.line.map((p) => p[0]).filter((z) => z > z0 && z < zmax), ...arcZ].filter((z) => z <= zmax), low = (z: number) => { if (z <= z1) return arch(z); const l = q.line; for (let i = l.length - 1; i > 0; i--) { const a = l[i]!, b = l[i - 1]!; if (b[1] > a[1] && z >= a[0] - q.c && z <= b[0] - q.c + 1e-4) return Math.max(q.y0, lerp(a[1], b[1], (z - a[0] + q.c) / Math.max(1e-5, b[0] - a[0]))); } return q.y0; };
  dehors.push(peau('peinture', s, q, false, av)); yield; dedans.push(peau('plafond', s, q, true, av)); yield;
  for (const [face, side] of [['gauche', -1], ['droite', 1]] as const) {
    const bs = q.baies.filter((b) => b.face === face), holes: Hole[] = [...bs, ...(side === 1 && q.porte ? [q.porte] : [])];
    dehors.push(panneau('peinture', side, zsOut, low, q.hi, holes, () => side * hw)); yield; const top = (z: number) => q.hin(Math.min(z, hl - 0.09)), zi = [-hl + 0.06, zf, ...q.line.map((p) => p[0]).filter((z) => z > -hl + 0.06 && z < zf)], cap = 1.16;
    dedans.push(panneau('bois_clair', side, zi, () => lay.floorY - 0.01, () => cap, holes, () => side * (hw - WALL), 0.4, false), panneau('paroi', side, zi, () => cap, top, holes, () => side * (hw - WALL), 0.4, false));
    yield; for (const b of bs) { dedans.push(...cadre(b, side, hw, 'bois')); verre.push(vitre(b, side, hw - 0.018)); if (b.w > 1.5) dedans.push(box('noir', [0.02, b.h, 0.022], [side * (hw - 0.02), b.y, b.z], 0.004)); }
    // lisse et plinthe interrompues par la porte
    const runs = side === 1 && q.porte ? [[-hl + 0.06, q.porte.z - q.porte.w / 2], [q.porte.z + q.porte.w / 2, zf]] : [[-hl + 0.06, zf]]; for (const [a, b] of runs) if (b! - a! > 0.06) { let z = a!; for (const [c0, c1] of [...lay.wheels.filter((v) => v.x * side > 0).sort((m, n) => m.z - n.z).map((w) => { const c = creuxRoue(hw, w.r, w.z); return [c.z0, c.z1]; }).filter((c) => c[1]! > a! && c[0]! < b!), [b!, b!]]) { if (c0! - z > 0.02) dedans.push(box('bois', [0.014, 0.05, c0! - z], [side * (hw - WALL - 0.006), lay.floorY + 0.03, (z + c0!) / 2], 0.004)); z = Math.max(z, c1!); } if (!bs.some((o) => o.y - o.h / 2 < 1.18)) dedans.push(box('alu', [0.01, 0.018, b! - a!], [side * (hw - WALL - 0.004), cap, (a! + b!) / 2], 0.003)); }
    yield;
    // jonc d'alu qui souligne l'arête du toit, gouttière et feux de gabarit
    const j = q.line.filter((p) => p[1] > 0.6).map((p, i, l) => { const n = normal(l, i), d = q.e * bombe(n) + q.c * 0.62; return [side * (hw - q.c * 0.30 + 0.004), p[1] - n[1] * d, p[0] - n[0] * d] as Vec3; }); dehors.push(tube('alu', j, 0.009, 6));
    // l'angle intérieur entre flanc et pavillon est fermé par un contre-champ, puis couvert d'une baguette de bois
    const rd = (d0: number) => q.line.filter((p) => p[1] > lay.floorY - 0.12).map((p, i, l) => { const n = normal(l, i), d = d0 + q.e * bombe(n); return [p[0] - n[0] * d, p[1] - n[1] * d] as P2; }), r0 = rd(q.c * 0.7), r1 = rd(0.1), rb = rd(0.078);
    dedans.push(surf('paroi', r0.length - 1, 1, (u, v) => { const k = Math.min(r0.length - 1, Math.round(u * (r0.length - 1))), a = r0[k]!, b = r1[k]!; return [side * (hw - WALL + 0.002), lerp(a[1], b[1], v), lerp(a[0], b[0], v)]; }, false, 60), tube('bois', rb.map((p) => [side * (hw - WALL - 0.006), p[1], p[0]] as Vec3), 0.013, 6));
    { let z = -s.len / 2 + 0.15; const fin = s.len / 2 - 0.15; for (const [c0, c1] of [...lay.wheels.filter((v) => v.x * side > 0).sort((m, n) => m.z - n.z).map((w) => { const c = creuxRoue(hw, w.r, w.z); return [c.z0, c.z1]; }), [fin, fin]]) { if (c0! - z > 0.02) dehors.push(box('noir', [0.05, 0.05, c0! - z], [side * (hw - 0.05), q.y0, (z + c0!) / 2], 0.01)); z = Math.max(z, c1!); } }
    for (const z of [hl - 0.55, -hl + 0.42]) dehors.push(box('feu_orange', [0.016, 0.035, 0.07], [side * (hw + 0.008), 0.62, z], 0.006));
    if (s.kind !== 'cuisine') for (let k = 0; k < 4; k++) dehors.push(box('alu', [0.01, 0.012, 0.2], [side * (hw + 0.004), 0.70 + k * 0.026, side < 0 ? -hl + 0.8 : hl - 0.9], 0.003));
    for (const w of lay.wheels.filter((v) => v.x * side > 0)) { const R = w.r + 0.065; dehors.push(tube('alu', Array.from({ length: 15 }, (_, k) => { const a = (k / 14) * Math.PI; return [side * (hw + 0.004), Math.max(q.y0, w.r + Math.sin(a) * R), w.z - Math.cos(a) * R] as Vec3; }), 0.014, 6)); dedans.push(...habillageRoue(side, hw, w.r, w.z, lay.floorY)); dehors.push(box('noir', [0.02, w.r * 1.5, w.r * 2.2], [side * (hw - 0.27), w.r + 0.12, w.z], 0.01)); }
  }
  for (const b of av) { const f = surFace(q, b.face as 'avant', b.y), a = f.a, ed = Math.abs(1 / Math.cos(a)), fr = cadre({ z: 0, y: 0, w: b.w, h: b.h * ed }, 1, 0.006, 'bois').map((g) => ({ ...g })), avant = b.face === 'avant', z = f.z; dedans.push(...fr.slice(0, 3).map((g) => versFace(g, z, b.y, a, avant))); const inn = fr.slice(3).map((g) => versFace(g, z, b.y, a, avant)); dedans.push(...inn); verre.push(versFace(vitre({ z: 0, y: 0, w: b.w, h: b.h * ed }, 1, -0.012), z, b.y, a, avant)); }
  yield;
  // plancher, dessous, cloison basse avant
  const trous = lay.wheels.filter((w) => w.x > 0).map((w) => { const c = creuxRoue(hw, w.r, w.z); return [c.z0, c.z1] as [number, number]; }).sort((m, n) => m[0] - n[0]), creux = hw - CREUX;
  dedans.push(...plancher('parquet', s.wid / 2 - WALL + 0.01, -s.len / 2 + 0.04, s.len / 2 - 0.1, lay.floorY - 0.015, 0.03, creux, trous));
  dehors.push(...plancher('noir', s.wid / 2 - 0.03, -s.len / 2 + 0.08, s.len / 2 - 0.08, lay.floorY - 0.05, 0.03, creux, trous));
  // plinthes des deux bouts : la peau intérieure s'arrête au-dessus du parquet et laissait voir le jour
  for (const z of [hl - 0.145, -hl + 0.07]) dedans.push(box('bois', [s.wid - WALL * 2 + 0.01, 0.24, 0.05], [0, lay.floorY + 0.08, z], 0.006));
  yield; let porte: Caisse['porte'] = null;
  if (q.porte) {
    const d = q.porte, z = d.z + d.w / 2, h = d.h - 0.012, w = d.w - 0.012, fen: Hole = { z: -d.w / 2, y: 0, w: Math.min(0.4, w - 0.22), h: 0.46 }; fen.y = Math.min(d.h - 0.32, 1.64 - lay.floorY); const rect = (z: number) => (void z, 0.006), up = () => h, out = panneau('peinture', 1, [-w - 0.006, -0.006], rect, up, [fen], () => 0), inn = panneau('bois_clair', 1, [-w - 0.006, -0.006], rect, up, [fen], () => -0.036, 0.4, false);
    const g: Grp[] = [out, inn, ring('alu', rrect(w, h, 0.03, 5), rrect(w - 0.03, h - 0.03, 0.02, 5), 0.044, [-0.018, h / 2 + 0.004, -d.w / 2]), ...cadre(fen, 1, 0.0, 'bois').slice(0, 4), box('alu', [0.02, 0.15, 0.05], [0.012, 0.92, -w + 0.05], 0.006), box('noir', [0.035, 0.03, 0.12], [0.04, 0.95, -w + 0.09], 0.01), box('chrome', [0.03, 0.025, 0.11], [-0.062, 0.95, -w + 0.09], 0.008), ...[0.25, h / 2, h - 0.25].map((y) => cyl('alu', 0.012, 0.1, [0.012, y, 0], 'y', 10)), box('vert', [0.03, 0.2, w - 0.22], [-0.055, 0.42, -d.w / 2], 0.01)];
    porte = { dehors: g, verre: [vitre(fen, 1, -0.016)], pivot: [hw, lay.floorY, z] };
    const p0 = d.z - d.w / 2, p1 = z, y1 = lay.floorY + d.h; dedans.push(box('alu', [WALL + 0.02, d.h, 0.014], [hw - WALL / 2, lay.floorY + d.h / 2, p0 - 0.006], 0.003), box('alu', [WALL + 0.02, d.h, 0.014], [hw - WALL / 2, lay.floorY + d.h / 2, p1 + 0.008], 0.003), box('alu', [WALL + 0.02, 0.014, d.w], [hw - WALL / 2, y1 + 0.006, d.z], 0.003), box('alu', [WALL + 0.05, 0.012, d.w], [hw - WALL / 2 + 0.01, lay.floorY + 0.002, d.z], 0.003), box('caoutchouc', [0.3, 0.03, 0.44], [hw + 0.06, lay.floorY - 0.2, d.z], 0.008));
  }
  return { dehors, dedans, verre, porte, coque: q };
}
/** Plateau à ridelles et terrasse : pont de bois ouvert. */
export function pont(s: ModuleSpec): Grp[] {
  const l = layoutOf(s), hw = s.wid / 2, hl = s.len / 2, y = l.floorY, g: Grp[] = [box('noir', [s.wid - 0.1, 0.08, s.len - 0.1], [0, y - 0.08, 0], 0.01), box('parquet', [s.wid - 0.02, 0.035, s.len - 0.02], [0, y - 0.0175, 0], 0.004), ...[-1, 1].map((k) => box('acier', [0.04, 0.075, s.len], [k * (hw - 0.005), y - 0.045, 0], 0.008)), ...[-1, 1].map((k) => box('acier', [s.wid, 0.075, 0.04], [0, y - 0.045, k * (hl - 0.02)], 0.008))];
  for (const k of [-1, 1]) for (const w of l.wheels.filter((v) => v.x * k > 0)) { const R = w.r + 0.06; g.push(surf('alu', 14, 1, (u, v) => { const a = Math.PI * (0.06 + 0.88 * u); return [k * (w.x * k - 0.12 + v * 0.25), w.r + Math.sin(a) * R, w.z - Math.cos(a) * R]; }, false, 60)); }
  return g;
}
export const ridelle = (s: ModuleSpec): Grp[] => { const l = layoutOf(s), hw = s.wid / 2, hl = s.len / 2, h = Math.max(0.2, s.hei - l.floorY), y = l.floorY + h / 2, g: Grp[] = [];
  for (const k of [-1, 1]) { g.push(box('peinture', [0.03, h, s.len - 0.06], [k * (hw - 0.02), y, 0], 0.006), box('alu', [0.045, 0.03, s.len - 0.02], [k * (hw - 0.02), l.floorY + h, 0], 0.006)); for (let i = 0; i <= 4; i++) g.push(box('acier', [0.05, h + 0.02, 0.045], [k * (hw - 0.015), y, -hl + 0.04 + (s.len - 0.08) * i / 4], 0.006)); } g.push(box('peinture', [s.wid - 0.06, h, 0.03], [0, y, hl - 0.03], 0.006), box('alu', [s.wid, 0.03, 0.045], [0, l.floorY + h, hl - 0.03], 0.006)); return g; };
export const estCaisse = (s: ModuleSpec) => isBox(s.kind);
