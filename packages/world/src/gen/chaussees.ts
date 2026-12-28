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
/** Largeur d'accotement et chute : bord, épaule, pied. Le sol affiché passe 8 cm sous l'accotement jusqu'à PIED (`grilleSol`) ; la même pente continue au-delà et s'y enterre : aucun bord ne reste en l'air. */
export const PIED = 2.2;
const ACC: [number, number][] = [[0, 0], [0.7, -0.05], [3.2, -1]]; export const chuteA = (d: number) => (d <= 0 ? 0 : d < 0.7 ? -d / 14 : -0.05 - (d - 0.7) * 0.38);
/** Disques de carrefour : ils comblent le coin entre deux rubans qui se rejoignent. */
export function disques(c: Canton): { x: number; y: number; z: number; r: number }[] {
  const g = c.noeud.echangeur?.g; if (g) return g.map((q) => ({ x: q.x, y: q.y, z: q.z, r: 14 })); const p = c.routes.filter((r) => r.rang === 'principale' && (r.de === c.pole.id || r.vers === c.pole.id)); if (!p.length) return [];
  const h = Math.max(...p.map((r) => r.half)); return [{ x: c.pole.x, y: c.pole.y, z: c.pole.z, r: c.carrefour?.genre === 'giratoire' ? 19 : p.length > 2 ? h + 2.5 : h + 0.4 }];
}
/** `pas` : un échantillon sur `pas` (1 de près, 2, 4 ou 8 de loin). Le découpage reste exact à tous les niveaux. */
export function chausseesDe(c: Canton, seed: number, pas = 1): Chaussees {
  const R = c.routes, ordre = R.map((r, k) => ({ r, k, f: force(r) })).sort((a, b) => b.f - a.f || a.k - b.k), rang = new Map(ordre.map((e, k) => [e.r, k])), ox = c.pole.x, oz = c.pole.z, D = disques(c);
  /** Sur une place ou un quai à peine plus basse que la route, pas de talus : l'accotement rejoint doucement son niveau. */
  const chuteEn = (q: P, y: number, d: number, brute = chuteA(d)): number => { if (d <= 0) return brute; for (const f of c.plats) { if (!/:(quai|embarcadere|port|place)$/.test(f.id)) continue; const h = y - f.y; if (h < 0.02 || h > 0.6) continue; const e = Math.sqrt((q[0] - f.x) * (q[0] - f.x) + (q[1] - f.z) * (q[1] - f.z)); if (e >= f.r) continue; const w = smooth(f.r, f.r - 4, e); return brute * (1 - w) - (h + 0.03) * smooth(0, 3.2, d) * w; } return brute; };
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
  /** Écart au bord du ruban, son bout compris : négatif dessus. */
  const ecart = (r: Route, p: { o: number; al: number; i: number }) => Math.max(Math.abs(p.o) - r.half, p.i === 0 ? -p.al : p.i === r.samples.length - 1 ? p.al : -1e9);
  /** Morceaux proches d'un croisement : gardés, puis cousus à leurs voisins avant d'être émis. */
  const attente: { p: P[]; h: [number, number, number][]; genre: number; k: number; m: number[]; tir: number; sous: number }[] = [];
  const garder = (p: Poly, f: (q: P) => [number, number, number], genre: number, k: number, marque: (q: P) => number, tir: number) => { attente.push({ p, h: p.map(f), genre, k, m: p.map(marque), tir, sous }); };
  const emettre = (p: Poly, f: (q: P) => [number, number, number], genre: number, k: number, marque: (q: P) => number, tir: number) => { const b = pos.length / 3; for (const q of p) { const [y, u, v] = f(q); pos.push(q[0] - ox, y, q[1] - oz); uv.push(u, v); rt.push(k); ge.push(genre); ma.push(marque(q)); ti.push(tir); so.push(sous); }
    let sg = 0; for (let e = 0; e < p.length; e++) { const a = p[e]!, q = p[(e + 1) % p.length]!; sg += a[0] * q[1] - a[1] * q[0]; } for (let e = 1; e + 1 < p.length; e++) sg > 0 ? idx.push(b, b + e + 1, b + e) : idx.push(b, b + e, b + e + 1); };
  const cercle = (e: { x: number; z: number; r: number }): Poly => N32.map(([a, b]) => [e.x + a * e.r, e.z + b * e.r]);
  const cer = D.map(cercle), cerG = D.map((e) => cercle({ ...e, r: e.r + ACC[2]![0] }));
  for (const { r, k } of ordre) {
    const S = r.samples, half = r.half, moi = rang.get(r)!, g0 = graine(c.i * 31 + k, c.j, seed, 9001) & 65535;
    /** Bouts qui ne rejoignent ni route ni carrefour. */ const nu = [S[0]!, S[S.length - 1]!].map((E) => { if (D.some((q) => (q.x - E.x) * (q.x - E.x) + (q.z - E.z) * (q.z - E.z) < (q.r + 0.5) * (q.r + 0.5))) return false; for (const v of c.index.autour(E.x, E.z) ?? []) { const w = c.index.routes[Math.floor(v / 65536)]!, j = v & 65535, q = w.samples[j]!; if (w === r || Math.abs(q.y - E.y) > 1.4 || (q.x - E.x) * (q.x - E.x) + (q.z - E.z) * (q.z - E.z) > (w.half + 2) * (w.half + 2)) continue; if (ecart(w, proj(w, j, E.x, E.z)) < 0.5 && !(rang.get(w)! < moi && (j < 2 || j > w.samples.length - 3))) return false; } return true; }); // deux routes bout à bout : la plus faible fait le tour
    /** Le marquage s'arrête proprement avant un bout libre. */ const arret = (q: P) => { let t = 1; for (const [n, E] of [S[0]!, S[S.length - 1]!].entries()) if (nu[n]) t = Math.min(t, smooth(2, 4.5, Math.abs((q[0] - E.x) * E.tx + (q[1] - E.z) * E.tz))); return Math.floor(t * 255); };
    for (let i = 0; i < S.length - 1; i += pas) {
      const a = S[i]!, b = S[bout(r, i + pas)]!, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (c.T.quad.length && !dedansQuad(c.T.quad, mx, mz)) continue; sous = a.tunnel && b.tunnel ? 1 : 0;
      // voisins au même niveau, triés du plus fort au plus faible
      const vus = new Map<Route, { i0: number; i1: number; d: number; im: number }>(); for (const v of c.index.autour(mx, mz) ?? []) { const w = c.index.routes[Math.floor(v / 65536)]!; if (w === r) continue; const j = v & 65535, q = w.samples[j]!, d = (q.x - mx) * (q.x - mx) + (q.z - mz) * (q.z - mz), l = half + w.half + 11 + pas * 2; if (d > l * l || Math.abs(q.y - a.y) > 2.5) continue; const e = vus.get(w); if (!e) vus.set(w, { i0: j, i1: j, d, im: j }); else { e.i0 = Math.min(e.i0, j); e.i1 = Math.max(e.i1, j); if (d < e.d) { e.d = d; e.im = j; } } }
      const sup: Voisin[] = [...vus].map(([w, e]) => ({ r: w, i: e.im })).sort((p, q) => rang.get(p.r)! - rang.get(q.r)!);
      const coupe = (p: Poly, seulFort: boolean, large: boolean): Poly[] => { let l: Poly[] = [p]; for (const [e, q] of D.entries()) if (Math.abs(q.y - a.y) < 2.5 && (q.x - mx) * (q.x - mx) + (q.z - mz) * (q.z - mz) < (q.r + half + 4 + pas * 2) * (q.r + half + 4 + pas * 2)) l = l.flatMap((t) => retirer(t, (large ? cerG : cer)[e]!));
        for (const [w, e] of vus) { const fort = rang.get(w)! < moi; if (seulFort && !fort) continue; const n = w.samples.length - 1, h = w.half; for (let j = Math.floor(Math.max(0, e.i0 - 4) / pas) * pas; j < Math.min(n, e.i1 + 5); j += pas) { const u = w.samples[j]!; if ((u.x - mx) * (u.x - mx) + (u.z - mz) * (u.z - mz) > (half + h + 6 + pas * 3) * (half + h + 6 + pas * 3)) continue; const lar = large && fort && !u.pont && !u.tunnel ? ACC[2]![0] : 0; l = l.flatMap((t) => retirer(t, quad(w, j, -h - lar, h + lar))); if (!l.length) return l; } } return l; };
      const proche = (q: P) => { let m = 1; for (const w of sup) { const p = proj(w.r, w.i, q[0], q[1]); m = Math.min(m, smooth(1, 5, Math.max(Math.abs(p.o) - w.r.half, Math.abs(p.al) > 1.6 ? Math.abs(p.al) : 0))); } for (const e of D) m = Math.min(m, smooth(0, 3, Math.sqrt((q[0] - e.x) * (q[0] - e.x) + (q[1] - e.z) * (q[1] - e.z)) - e.r)); return Math.floor(m * 255); };
      const libre = !vus.size && !D.some((e) => (e.x - mx) * (e.x - mx) + (e.z - mz) * (e.z - mz) < (e.r + half + 14 + pas * 2) * (e.r + half + 14 + pas * 2)), tir = (g0 + Math.floor(a.s / 8) * 7919) & 65535;
      // hauteur et repères exacts aux sommets du quadrilatère, projetés ailleurs
      const f = (chute: (o: number, q: P, y: number) => number) => (q: P): [number, number, number] => { if (libre) { const de = (q[0] - a.x) * (q[0] - a.x) + (q[1] - a.z) * (q[1] - a.z) < (q[0] - b.x) * (q[0] - b.x) + (q[1] - b.z) * (q[1] - b.z) ? a : b, o = (q[0] - de.x) * de.tz - (q[1] - de.z) * de.tx; return [de.y + chute(o, q, de.y), o, de.s]; } const p = proj(r, i, q[0], q[1]); const y = haut(r, i, q[0], q[1], sup); return [y + chute(p.o, q, y), p.o, p.s]; };
      /** `cote` : signe de l'écart latéral, le même sur tout un morceau, sinon son milieu passerait pour de la chaussée. Accotement : sa chute se compte depuis la chaussée la plus proche, quelle qu'elle soit. Deux accotements qui se touchent ont donc la même hauteur. */
      const fa = (cote: number) => (q: P): [number, number, number] => { const p = proj(r, i, q[0], q[1]), y = haut(r, i, q[0], q[1], sup), d0 = ecart(r, p); let d = d0; for (const w of sup) { const v = proj(w.r, w.i, q[0], q[1]); if (Math.abs(v.y - y) < 1.4) d = Math.min(d, ecart(w.r, v)); } for (const e of D) if (Math.abs(e.y - y) < 1.4) d = Math.min(d, Math.sqrt((q[0] - e.x) * (q[0] - e.x) + (q[1] - e.z) * (q[1] - e.z)) - e.r); return [y + chuteEn(q, y, d), cote * (half + Math.max(0, d0)), Math.max(0, Math.min(r.length, p.s))]; };
      const plat = quad(r, i, -half, half); for (const p of libre ? [plat] : coupe(plat, true, false)) (libre ? emettre : garder)(p, f(() => 0), 0, k, libre ? (nu[0] && i < 4 || nu[1] && i > S.length - 6 - pas ? arret : () => 255) : (q) => Math.min(proche(q), nu[0] && i < 4 || nu[1] && i > S.length - 6 - pas ? arret(q) : 255), tir);
      if (pas > 2 || a.tunnel || a.pont || b.tunnel || b.pont) continue; for (const s of [1, -1]) for (let e = 1; e < ACC.length; e++) { /* en corniche, le mur est à 2,3 m : l'accotement s'arrête dessus */ const mur = e === 2 && (a.mur?.[s > 0 ? 0 : 1] ?? 0) > 0.3 && c.T.nat(a.x + a.tz * s * (half + 10), a.z - a.tx * s * (half + 10)) < a.y; const [o0, d0] = ACC[e - 1]!, [o1, d1] = mur ? [PIED, chuteA(PIED)] as const : ACC[e]!, q = quad(r, i, s * (half + o0), s * (half + o1)), ch = (o: number, z: P, y: number) => { const t = Math.max(0, Math.min(1, (Math.abs(o) - half - o0) / (o1 - o0))); return chuteEn(z, y, Math.abs(o) - half, d0 + (d1 - d0) * t); }; for (const p of libre ? [q] : coupe(q, false, true)) (libre ? emettre : garder)(p, libre ? f(ch) : fa(s), 1, k, () => 0, tir); }
      // bout libre : le ruban finit comme sur ses côtés, par un accotement qui en fait le tour
      for (const s of [-1, 1]) { const e = s < 0 ? 0 : S.length - 1, E = S[e]!; if (s < 0 ? i > 0 : i + pas < S.length - 1) continue; if (!nu[s < 0 ? 0 : 1]) continue;
        const pt = (o: number, l: number): P => [E.x + E.tz * o + E.tx * s * l, E.z - E.tx * o + E.tz * s * l]; for (let n = 1; n < ACC.length; n++) { const a0 = ACC[n - 1]![0], a1 = ACC[n]![0]; for (const p of [[pt(-half - a0, a0), pt(half + a0, a0), pt(half + a1, a1), pt(-half - a1, a1)], [pt(half + a0, 0), pt(half + a1, 0), pt(half + a1, a1), pt(half + a0, a0)], [pt(-half - a0, 0), pt(-half - a1, 0), pt(-half - a1, a1), pt(-half - a0, a0)]]) for (const t of coupe(p, false, true)) garder(t, fa(1), 1, k, () => 0, tir); } }
    }
  }
  sous = 0; for (const [e, q] of D.entries()) if (dedansQuad(c.T.quad, q.x, q.z)) garder(cer[e]!, (p) => [q.y, p[0] - q.x, p[1] - q.z], 2, 65535, () => 0, graine(c.i, c.j, seed, 9100 + e) & 65535);
  // tour des carrefours : le même accotement que les routes, coupé où elles passent
  for (const e of D) { if (!dedansQuad(c.T.quad, e.x, e.z)) continue; const L = c.routes.map((r, k) => ({ r, k })).filter(({ r }) => r.samples.some((q) => (q.x - e.x) * (q.x - e.x) + (q.z - e.z) * (q.z - e.z) < (e.r + 12) * (e.r + 12) && Math.abs(q.y - e.y) < 2.5)).sort((a, b) => rang.get(a.r)! - rang.get(b.r)!); if (!L.length) continue; const tete = L[0]!; for (let n = 0; n < 32; n++) for (let a = 1; a < ACC.length; a++) { const u = N32[n]!, v = N32[(n + 1) & 31]!, r0 = e.r + ACC[a - 1]![0], r1 = e.r + ACC[a]![0]; let l: Poly[] = [[[e.x + u[0] * r0, e.z + u[1] * r0], [e.x + v[0] * r0, e.z + v[1] * r0], [e.x + v[0] * r1, e.z + v[1] * r1], [e.x + u[0] * r1, e.z + u[1] * r1]]]; const V: { r: Route; i: number }[] = [];
    for (const { r } of L) { const S = r.samples; let b = 1e9, bi = 0; for (let i = 0; i < S.length; i++) { const q = S[i]!, d = (q.x - e.x - u[0] * r1) * (q.x - e.x - u[0] * r1) + (q.z - e.z - u[1] * r1) * (q.z - e.z - u[1] * r1); if (d < b) { b = d; bi = i; } } if (b > (r.half + 14) * (r.half + 14) || Math.abs(S[bi]!.y - e.y) > 2.5) continue; V.push({ r, i: bi }); for (let i = Math.floor(Math.max(0, bi - 8) / pas) * pas; i < Math.min(S.length - 1, bi + 8); i += pas) l = l.flatMap((t) => retirer(t, quad(r, i, -r.half, r.half))); }
    for (const p of l) garder(p, (q) => { const d0 = Math.sqrt((q[0] - e.x) * (q[0] - e.x) + (q[1] - e.z) * (q[1] - e.z)) - e.r; let d = d0, y = e.y; for (const w of V) { const t = proj(w.r, w.i, q[0], q[1]), g = Math.abs(t.y - y); if (g > 1.4) continue; const x = ecart(w.r, t); if (x < d) { d = x; } } const w = V.find((t) => ecart(t.r, proj(t.r, t.i, q[0], q[1])) < 0.02); if (w) y = haut(w.r, w.i, q[0], q[1], V); return [y + chuteEn(q, y, d), tete.r.half + Math.max(0, d0), 0]; }, 1, tete.k, () => 0, 0); } }
  coudre(attente, (k) => (k === 65535 ? -1 : rang.get(R[k]!)!)); for (const a of attente) { sous = a.sous; const n = new Map(a.p.map((q, e) => [q, e])); if (!(a as { etoile?: boolean }).etoile) { emettre(a.p, (q) => a.h[n.get(q)!]!, a.genre, a.k, (q) => a.m[n.get(q)!]!, a.tir); continue; } /* éventail depuis le milieu : aucun triangle plat le long d'un bord cousu */ const M: P = [0, 0], hm: [number, number, number] = [0, 0, 0], N = a.p.length; let mm = 0; a.p.forEach((q, e) => { M[0] += q[0] / N; M[1] += q[1] / N; for (let b = 0; b < 3; b++) hm[b]! += a.h[e]![b]! / N; mm += a.m[e]! / N; }); n.set(M, -1); const H = (q: P) => (q === M ? hm : a.h[n.get(q)!]!), Q = (q: P) => (q === M ? Math.floor(mm) : a.m[n.get(q)!]!); for (let e = 0; e < N; e++) emettre([M, a.p[e]!, a.p[(e + 1) % N]!], H, a.genre, a.k, Q, a.tir); }
  return { ox, oz, pos: Float32Array.from(pos), uv: Float32Array.from(uv), route: Uint16Array.from(rt), genre: Uint8Array.from(ge), marque: Uint8Array.from(ma), tirage: Uint16Array.from(ti), sous: Uint8Array.from(so), idx: Uint32Array.from(idx), routes: R.map((r) => r.id) };
}
/**
 * Couture : deux morceaux qui se touchent prennent les mêmes sommets, à la même hauteur. Sans elle, l'un suit une corde là où l'autre plie, et une fente s'ouvre.
 * La hauteur vient de la chaussée la plus forte ; un accotement suit toujours la chaussée.
 */
function coudre(L: { p: P[]; h: [number, number, number][]; genre: number; k: number; m: number[] }[], rang: (k: number) => number) {
  type V = { x: number; z: number; y: number; f: number }; const cases = new Map<number, V[]>(), cle = (i: number, j: number) => i * 65536 + j, X0 = L.length ? L[0]!.p[0]![0] - 30000 : 0, Z0 = L.length ? L[0]!.p[0]![1] - 30000 : 0, en = (x: number, z: number, y: number): V | null => { const i = Math.floor((x - X0) / 2), j = Math.floor((z - Z0) / 2); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const v of cases.get(cle(i + a, j + b)) ?? []) if (Math.abs(v.x - x) < 0.006 && Math.abs(v.z - z) < 0.006 && Math.abs(v.y - y) < 0.8) return v; return null; };
  for (const e of L) { const f = (e.genre === 1 ? 1000 : 0) + rang(e.k); e.p.forEach((q, n) => { const y = e.h[n]![0], v = en(q[0], q[1], y); if (v) { if (f < v.f) { v.f = f; v.y = y; } return; } const k = cle(Math.floor((q[0] - X0) / 2), Math.floor((q[1] - Z0) / 2)); let l = cases.get(k); if (!l) cases.set(k, l = []); l.push({ x: q[0], z: q[1], y, f }); }); }
  for (const e of L) {
    const p: P[] = [], h: [number, number, number][] = [], m: number[] = [], n = e.p.length; let plus = 0;
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n, A = e.p[a]!, B = e.p[b]!, ha = e.h[a]!, hb = e.h[b]!, dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz, l = Math.sqrt(l2); p.push(A); h.push([en(A[0], A[1], ha[0])?.y ?? ha[0], ha[1], ha[2]]); m.push(e.m[a]!); if (l < 0.03) continue; const T: { t: number; v: V }[] = [];
      for (let i = Math.floor((Math.min(A[0], B[0]) - X0 - 0.01) / 2); i <= Math.floor((Math.max(A[0], B[0]) - X0 + 0.01) / 2); i++) for (let j = Math.floor((Math.min(A[1], B[1]) - Z0 - 0.01) / 2); j <= Math.floor((Math.max(A[1], B[1]) - Z0 + 0.01) / 2); j++) for (const v of cases.get(cle(i, j)) ?? []) { const t = ((v.x - A[0]) * dx + (v.z - A[1]) * dz) / l2; if (t * l < 0.01 || (1 - t) * l < 0.01 || Math.abs((v.x - A[0]) * dz - (v.z - A[1]) * dx) / l > 0.006 || Math.abs(ha[0] + (hb[0] - ha[0]) * t - v.y) > 0.8) continue; T.push({ t, v }); }
      T.sort((u, w) => u.t - w.t); for (const { t, v } of T) { plus++; p.push([v.x, v.z]); h.push([v.y, ha[1] + (hb[1] - ha[1]) * t, ha[2] + (hb[2] - ha[2]) * t]); m.push(Math.floor(e.m[a]! + (e.m[b]! - e.m[a]!) * t)); }
    }
    e.p = p; e.h = h; e.m = m; (e as { etoile?: boolean }).etoile = plus > 0;
  }
}
let c32: P[] | null = null; const sommets32 = () => (c32 ??= Array.from({ length: 32 }, (_, k): P => { const [s, c] = sinCos(k / 32 * 2 * PI); return [c, s]; }));
/** Appartenance franche à un quadrilatère : une moitié de ruban n'est émise que par un seul canton. */
function dedansQuad(q: ArrayLike<number>[], x: number, z: number) { for (let k = 0; k < 4; k++) { const a = q[k]!, b = q[(k + 1) & 3]!; const v = (b[0]! - a[0]!) * (z - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!); if (k & 2 ? v <= 0 : v < 0) return false; } return true; }
export type { Echantillon };
