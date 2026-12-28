/**
 * Surface de chaussée d'un canton : une seule surface par endroit, par construction.
 * Aux croisements, la route la plus forte garde son ruban ; les autres sont découpées à son bord et s'y raccordent en hauteur.
 * Aucun décalage vertical, aucun recouvrement : rien ne peut scintiller. La même géométrie sert au rendu et aux collisions.
 */
import { smooth } from '../noise.ts';
import type { Canton } from './canton.ts';
import type { Echantillon, Route } from './chemin.ts';
import { graine, PI, sinCos } from './maths.ts';

type P = [number, number]; type Poly = P[];
export interface Chaussees {
  /** origine : le pôle du canton */ ox: number; oz: number; /** x, y, z locaux ; sommets propres à chaque triangle ou presque */ pos: Float32Array;
  /** écart latéral signé et abscisse, en mètres */ uv: Float32Array; /** rang de la route dans `routes` ; 65535 : disque de carrefour */ route: Uint16Array;
  /** 0 chaussée, 1 accotement, 2 disque de carrefour */ genre: Uint8Array; /** 0 près d'un croisement (pas de marquage), 255 ailleurs */ marque: Uint8Array;
  /** 1 sous terre */ sous: Uint8Array; /** entier tiré par dalle de 8 m, le même aux trois sommets d'un triangle : un shader qui tire au hasard doit partir de floor(tirage + .5) */ tirage: Uint16Array;
  idx: Uint32Array; routes: string[];
}
const RANG: Record<Route['rang'], number> = { principale: 60, bretelle: 50, rue: 40, desserte: 30, acces: 20, piste: 10, chemin: 0 };
const force = (r: Route) => RANG[r.rang] + r.classe * 100;
/** Les deux côtés d'un convexe retiré d'un autre : morceaux extérieurs, convexes eux aussi. */
function retirer(p: Poly, c: Poly): Poly[] {
  const out: Poly[] = []; let reste = p; const n = c.length; let aire = 0; for (let k = 0; k < n; k++) { const a = c[k]!, b = c[(k + 1) % n]!; aire += a[0] * b[1] - a[1] * b[0]; } const s = aire > 0 ? 1 : -1;
  for (let k = 0; k < n && reste.length; k++) {
    const a = c[k]!, b = c[(k + 1) % n]!, ex = b[0] - a[0], ez = b[1] - a[1], l = Math.sqrt(ex * ex + ez * ez); if (l < 1e-6) continue; const d = reste.map((q) => s * (ex * (q[1] - a[1]) - ez * (q[0] - a[0])) / l); // positif : dedans
    if (d.every((v) => v <= 1e-4)) return [p]; if (d.every((v) => v >= -1e-4)) continue; const de: Poly = [], ho: Poly = [];
    reste.forEach((q, i) => { const j = (i + 1) % reste.length, u = d[i]!, v = d[j]!, r = reste[j]!; if (u >= 0) de.push(q); if (u <= 0) ho.push(q); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v), m: P = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; de.push(m); ho.push(m); } });
    if (surface(ho) > 1e-3) out.push(ho); reste = de;
  }
  return out;
}
const surface = (p: Poly) => { let a = 0; for (let k = 0; k < p.length; k++) { const q = p[k]!, r = p[(k + 1) % p.length]!; a += q[0] * r[1] - q[1] * r[0]; } return Math.abs(a) / 2; };
/** Largeur d'accotement et chute : bord, épaule, pied. */
const ACC: [number, number][] = [[0, 0], [0.7, -0.05], [2.2, -0.62]];
/** Disques de carrefour : ils comblent le coin entre deux rubans qui se rejoignent. */
export function disques(c: Canton): { x: number; y: number; z: number; r: number }[] {
  const g = c.noeud.echangeur?.g; if (g) return g.map((q) => ({ x: q.x, y: q.y, z: q.z, r: 14 })); const p = c.routes.filter((r) => r.rang === 'principale' && (r.de === c.pole.id || r.vers === c.pole.id)); if (!p.length) return [];
  const h = Math.max(...p.map((r) => r.half)); return [{ x: c.pole.x, y: c.pole.y, z: c.pole.z, r: c.carrefour?.genre === 'giratoire' ? 19 : p.length > 2 ? h + 2.5 : h + 0.4 }];
}
/** `pas` : un échantillon sur `pas` (1 de près, 2, 4 ou 8 de loin). Le découpage reste exact à tous les niveaux. */
export function chausseesDe(c: Canton, seed: number, pas = 1): Chaussees {
  const R = c.routes, ordre = R.map((r, k) => ({ r, k, f: force(r) })).sort((a, b) => b.f - a.f || a.k - b.k), rang = new Map(ordre.map((e, k) => [e.r, k])), ox = c.pole.x, oz = c.pole.z, D = disques(c);
  let sous = 0; const pos: number[] = [], uv: number[] = [], rt: number[] = [], ge: number[] = [], ma: number[] = [], ti: number[] = [], so: number[] = [], idx: number[] = [], N32 = sommets32();
  const bout = (r: Route, i: number) => Math.min(r.samples.length - 1, i), quad = (r: Route, i: number, a: number, b: number): Poly => { const s = r.samples, p = s[i]!, q = s[bout(r, i + pas)]!; return [[p.x + p.tz * a, p.z - p.tx * a], [p.x + p.tz * b, p.z - p.tx * b], [q.x + q.tz * b, q.z - q.tx * b], [q.x + q.tz * a, q.z - q.tx * a]]; };
  /** Projection sur un ruban : écart latéral, abscisse et hauteur. */
  const proj = (r: Route, i0: number, x: number, z: number) => { const s = r.samples; let b = 1e18, bi = i0; for (let i = Math.max(0, i0 - pas - 5); i <= Math.min(s.length - 1, i0 + pas + 5); i++) { const q = s[i]!, d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (d < b) { b = d; bi = i; } } const q = s[bi]!, al = (x - q.x) * q.tx + (z - q.z) * q.tz, v = s[al > 0 ? Math.min(s.length - 1, bi + 1) : Math.max(0, bi - 1)]!; return { o: (x - q.x) * q.tz - (z - q.z) * q.tx, s: q.s + al, y: q.y + (v.y - q.y) * Math.min(1, Math.abs(al) / 2), i: bi, al }; };
  type Voisin = { r: Route; i: number };
  /** Hauteur de la surface de r en un point : raccordée, sur 9 m, à toute route plus forte ou à un disque. */
  const haut = (r: Route, i: number, x: number, z: number, sup: Voisin[], prof = 0): number => {
    let y = proj(r, i, x, z).y; if (prof < 2) for (let k = sup.length - 1; k >= 0; k--) { const w = sup[k]!; if (rang.get(w.r)! >= rang.get(r)!) continue; const p = proj(w.r, w.i, x, z), fin = Math.abs(p.al) > 1.6 ? Math.abs(p.al) : 0, d = Math.max(0, Math.abs(p.o) - w.r.half, fin); const e = Math.abs(p.y - y); if (d > 9 || e > 1.4) continue; const t = 1 - (1 - smooth(0, 9, d)) * (1 - smooth(0.6, 1.4, e)); y = y * t + haut(w.r, p.i, x, z, sup, prof + 1) * (1 - t); }
    for (const e of D) { const d = Math.sqrt((x - e.x) * (x - e.x) + (z - e.z) * (z - e.z)) - e.r; const g = Math.abs(e.y - y); if (d < 9 && g < 1.4) { const t = 1 - (1 - smooth(0, 9, d)) * (1 - smooth(0.6, 1.4, g)); y = y * t + e.y * (1 - t); } } return y;
  };
  const emettre = (p: Poly, f: (q: P) => [number, number, number], genre: number, k: number, marque: (q: P) => number, tir: number) => { const b = pos.length / 3; for (const q of p) { const [y, u, v] = f(q); pos.push(q[0] - ox, y, q[1] - oz); uv.push(u, v); rt.push(k); ge.push(genre); ma.push(marque(q)); ti.push(tir); so.push(sous); }
    let sg = 0; for (let e = 0; e < p.length; e++) { const a = p[e]!, q = p[(e + 1) % p.length]!; sg += a[0] * q[1] - a[1] * q[0]; } for (let e = 1; e + 1 < p.length; e++) sg > 0 ? idx.push(b, b + e + 1, b + e) : idx.push(b, b + e, b + e + 1); };
  const cercle = (e: { x: number; z: number; r: number }): Poly => N32.map(([a, b]) => [e.x + a * e.r, e.z + b * e.r]);
  const cer = D.map(cercle);
  for (const { r, k } of ordre) {
    const S = r.samples, half = r.half, moi = rang.get(r)!, g0 = graine(c.i * 31 + k, c.j, seed, 9001) & 65535;
    for (let i = 0; i < S.length - 1; i += pas) {
      const a = S[i]!, b = S[bout(r, i + pas)]!, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (c.T.quad.length && !dedansQuad(c.T.quad, mx, mz)) continue; sous = a.tunnel && b.tunnel ? 1 : 0;
      // voisins au même niveau, triés du plus fort au plus faible
      const vus = new Map<Route, { i0: number; i1: number; d: number; im: number }>(); for (const v of c.index.autour(mx, mz) ?? []) { const w = c.index.routes[Math.floor(v / 65536)]!; if (w === r) continue; const j = v & 65535, q = w.samples[j]!, d = (q.x - mx) * (q.x - mx) + (q.z - mz) * (q.z - mz), l = half + w.half + 11 + pas * 2; if (d > l * l || Math.abs(q.y - a.y) > 2.5) continue; const e = vus.get(w); if (!e) vus.set(w, { i0: j, i1: j, d, im: j }); else { e.i0 = Math.min(e.i0, j); e.i1 = Math.max(e.i1, j); if (d < e.d) { e.d = d; e.im = j; } } }
      const sup: Voisin[] = [...vus].map(([w, e]) => ({ r: w, i: e.im })).sort((p, q) => rang.get(p.r)! - rang.get(q.r)!);
      const coupe = (p: Poly, seulFort: boolean, large: boolean): Poly[] => { let l: Poly[] = [p]; for (const [e, q] of D.entries()) if (Math.abs(q.y - a.y) < 2.5 && (q.x - mx) * (q.x - mx) + (q.z - mz) * (q.z - mz) < (q.r + half + 4 + pas * 2) * (q.r + half + 4 + pas * 2)) l = l.flatMap((t) => retirer(t, cer[e]!));
        for (const [w, e] of vus) { const fort = rang.get(w)! < moi; if (seulFort && !fort) continue; const n = w.samples.length - 1, h = w.half; for (let j = Math.floor(Math.max(0, e.i0 - 4) / pas) * pas; j < Math.min(n, e.i1 + 5); j += pas) { const u = w.samples[j]!; if ((u.x - mx) * (u.x - mx) + (u.z - mz) * (u.z - mz) > (half + h + 6 + pas * 3) * (half + h + 6 + pas * 3)) continue; const lar = large && fort && !u.pont && !u.tunnel ? 2.2 : 0; l = l.flatMap((t) => retirer(t, quad(w, j, -h - lar, h + lar))); if (!l.length) return l; } } return l; };
      const proche = (q: P) => { let m = 1; for (const w of sup) { const p = proj(w.r, w.i, q[0], q[1]); m = Math.min(m, smooth(1, 5, Math.max(Math.abs(p.o) - w.r.half, Math.abs(p.al) > 1.6 ? Math.abs(p.al) : 0))); } for (const e of D) m = Math.min(m, smooth(0, 3, Math.sqrt((q[0] - e.x) * (q[0] - e.x) + (q[1] - e.z) * (q[1] - e.z)) - e.r)); return Math.floor(m * 255); };
      const libre = !vus.size && !D.some((e) => (e.x - mx) * (e.x - mx) + (e.z - mz) * (e.z - mz) < (e.r + half + 14 + pas * 2) * (e.r + half + 14 + pas * 2)), tir = (g0 + Math.floor(a.s / 8) * 7919) & 65535;
      // hauteur et repères exacts aux sommets du quadrilatère, projetés ailleurs
      const f = (chute: (o: number) => number) => (q: P): [number, number, number] => { if (libre) { const de = (q[0] - a.x) * (q[0] - a.x) + (q[1] - a.z) * (q[1] - a.z) < (q[0] - b.x) * (q[0] - b.x) + (q[1] - b.z) * (q[1] - b.z) ? a : b, o = (q[0] - de.x) * de.tz - (q[1] - de.z) * de.tx; return [de.y + chute(o), o, de.s]; } const p = proj(r, i, q[0], q[1]); return [haut(r, i, q[0], q[1], sup) + chute(p.o), p.o, p.s]; };
      const plat = quad(r, i, -half, half); for (const p of libre ? [plat] : coupe(plat, true, false)) emettre(p, f(() => 0), 0, k, libre ? () => 255 : proche, tir);
      if (pas > 2 || a.tunnel || a.pont || b.tunnel || b.pont) continue; for (const s of [1, -1]) for (let e = 1; e < ACC.length; e++) { const [o0, d0] = ACC[e - 1]!, [o1, d1] = ACC[e]!, q = quad(r, i, s * (half + o0), s * (half + o1)), ch = (o: number) => { const t = Math.max(0, Math.min(1, (Math.abs(o) - half - o0) / (o1 - o0))); return d0 + (d1 - d0) * t; }; for (const p of libre ? [q] : coupe(q, false, true)) emettre(p, f(ch), 1, k, () => 0, tir); }
    }
  }
  sous = 0; for (const [e, q] of D.entries()) if (dedansQuad(c.T.quad, q.x, q.z)) emettre(cer[e]!, (p) => [q.y, p[0] - q.x, p[1] - q.z], 2, 65535, () => 0, graine(c.i, c.j, seed, 9100 + e) & 65535);
  return { ox, oz, pos: Float32Array.from(pos), uv: Float32Array.from(uv), route: Uint16Array.from(rt), genre: Uint8Array.from(ge), marque: Uint8Array.from(ma), tirage: Uint16Array.from(ti), sous: Uint8Array.from(so), idx: Uint32Array.from(idx), routes: R.map((r) => r.id) };
}
let c32: P[] | null = null; const sommets32 = () => (c32 ??= Array.from({ length: 32 }, (_, k): P => { const [s, c] = sinCos(k / 32 * 2 * PI); return [c, s]; }));
/** Appartenance franche à un quadrilatère : une moitié de ruban n'est émise que par un seul canton. */
function dedansQuad(q: ArrayLike<number>[], x: number, z: number) { for (let k = 0; k < 4; k++) { const a = q[k]!, b = q[(k + 1) & 3]!; const v = (b[0]! - a[0]!) * (z - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!); if (k & 2 ? v <= 0 : v < 0) return false; } return true; }
export type { Echantillon };
