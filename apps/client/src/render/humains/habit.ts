/** Pièces ajustées au corps : liaison à trois sommets, couches qui s'écartent les unes des autres, triangles cachés retirés. */
import type { Corps } from './corps.ts';
import { lirePaquet } from './paquet.ts';

export interface MetaPiece { id: string; nom: string; cat: string; couche: number; trame: string; rug: number; ech: ([number, number, number] | null)[]; ng: number[]; mpuv: number; dom?: number[]; uni?: number; alpha?: boolean; nor?: boolean; metal?: number;
  /** Couvre-chef : hauteur (part de la tête, 0 menton, 1 sommet) sous laquelle les cheveux restent libres. */ ligne?: number; /** Os pendants : points au repos dans le repère du personnage de référence. */ chaine?: number[][]; os?: string; double?: boolean; verre?: boolean }
export class Piece {
  constructor(readonly m: MetaPiece, readonly bv: Uint16Array, readonly bw: Float32Array, readonly bd: Float32Array, readonly pv: Uint16Array, readonly carte: Uint16Array, readonly uv: Float32Array, readonly coul: Uint8Array, readonly jo: Uint8Array, readonly jw: Uint8Array, readonly cache: Uint8Array, readonly tri: Uint16Array[]) {}
  static async charger(url: string) { const p = await lirePaquet<MetaPiece>(url); return new Piece(p.meta, p.u16('bv'), p.f32('bw'), p.f32('bd'), p.u16('pv'), p.u16('carte'), p.f32('uv'), p.u8('coul'), p.u8('jo'), p.u8('jw'), p.u8('cache'), [p.u16('tri0'), p.u16('tri1'), p.u16('tri2')]); }
  get n() { return this.bv.length / 3; }
  cacheSommet(i: number) { return (this.cache[i >> 3]! >> (i & 7)) & 1; }
  /** Position des sommets sur ce corps. `ep` : épaisseur déjà occupée par les couches du dessous, par sommet du corps ; mise à jour ici. `dessus` : pièces portées par-dessus ; un bord rentré dessous reste plaqué. */
  ajuster(c: Corps, B: Float32Array, N: Float32Array, ep: Float32Array | null, marge: number, dessus: Piece[] = []): Float32Array {
    const n = this.n, o = new Float32Array(n * 3), e = [1, 1, 1], { bv, bw, bd, pv } = this;
    // échelle du corps : les distances de référence sont en décimètres dans les données MakeHuman, d'où le facteur commun 0,1 déjà contenu dans B
    this.m.ech.forEach((x, k) => { if (x) e[k] = Math.abs(B[x[0] * 3 + k]! - B[x[1] * 3 + k]!) / x[2]; else e[k] = 0.1; });
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = B[bv[i * 3]! * 3 + k]! * bw[i * 3]! + B[bv[i * 3 + 1]! * 3 + k]! * bw[i * 3 + 1]! + B[bv[i * 3 + 2]! * 3 + k]! * bw[i * 3 + 2]! + bd[i * 3 + k]! * e[k]!;
    if (!ep) return o; this.border(o, 10, 0.016);
    const neuf = new Map<number, number>(), pb = this.bords!.w; // le bord flotte un peu plus, en pente douce sur quelques rangées : la peau ne perce pas au col, l'ourlet ne fait pas de marche

    for (let i = 0; i < n; i++) {
      const v = pv[i]!, j = v * 3, k = i * 3, d = (o[k]! - B[j]!) * N[j]! + (o[k + 1]! - B[j + 1]!) * N[j + 1]! + (o[k + 2]! - B[j + 2]!) * N[j + 2]!, dt = Math.hypot(o[k]! - B[j]!, o[k + 1]! - B[j + 1]!, o[k + 2]! - B[j + 2]!), t = ep[v]! + marge + (pb[i] && !dessus.some((x) => x.cacheSommet(v)) ? pb[i]! * 0.004 : 0);
      // haut rentré dans un pantalon : l'étoffe se plaque au corps, elle ne ressort pas sous les passants
      let f = d; if (d > t && dt < 0.09 && this.m.cat === 'haut' && dessus.some((x) => x.m.cat === 'bas' && x.cacheSommet(v))) { const s = d - t; o[k] = o[k]! - N[j]! * s; o[k + 1] = o[k + 1]! - N[j + 1]! * s; o[k + 2] = o[k + 2]! - N[j + 2]! * s; f = t; }
      if (d < t && dt < 0.09) { const s = Math.min(t - d, 0.05); o[k] = o[k]! + N[j]! * s; o[k + 1] = o[k + 1]! + N[j + 1]! * s; o[k + 2] = o[k + 2]! + N[j + 2]! * s; f = d + s; }
      if (dt < 0.09) neuf.set(v, Math.max(neuf.get(v) ?? 0, Math.min(f, 0.045)));
    }
    this.border(o, 2, 0.006);
    // étale l'épaisseur sur les sommets couverts que la pièce ne touche pas directement
    for (const [v, x] of neuf) ep[v] = Math.max(ep[v]!, x);
    // passants, boutons et coutures dépassent d'un seul sommet : leurs voisins en tiennent compte, sinon ils percent la pièce portée par-dessus
    if (this.m.cat === 'bas') for (const [v, x] of neuf) for (const w of c.voisins[v]!) if (neuf.has(w)) ep[w] = Math.max(ep[w]!, x * 0.94);
    let front = [...neuf.keys()]; const vu = new Set(front);
    for (let t = 0; t < 6 && front.length; t++) { const s: number[] = []; for (const v of front) for (const w of c.voisins[v]!) if (!vu.has(w) && this.cacheSommet(w)) { vu.add(w); ep[w] = Math.max(ep[w]!, ep[v]! * 0.98); s.push(w); } front = s; }
    return o;
  }
  /** Cheveux longs : les mèches qui descendent sur les épaules passent par-dessus l'habit, dont `ep` donne l'épaisseur. */
  couler(o: Float32Array, B: Float32Array, N: Float32Array, ep: Float32Array, marge: number) {
    for (let i = 0; i < this.n; i++) { const v = this.pv[i]!, e = ep[v]!; if (e <= 0) continue; const j = v * 3, k = i * 3, d = (o[k]! - B[j]!) * N[j]! + (o[k + 1]! - B[j + 1]!) * N[j + 1]! + (o[k + 2]! - B[j + 2]!) * N[j + 2]!, s = Math.min(e + marge - d, 0.06); if (s <= 0 || Math.hypot(o[k]! - B[j]!, o[k + 1]! - B[j + 1]!, o[k + 2]! - B[j + 2]!) > 0.12) continue; for (let a = 0; a < 3; a++) o[k + a] = o[k + a]! + N[j + a]! * s; }
    return o;
  }
  /** Bords libres (cols, ourlets, poignets) : chaque sommet du bord et ses deux voisins de bord, puis la première rangée d'étoffe. */
  private bords: { b: Int32Array; r: Int32Array; /** rangées suivantes : sommet, voisin plus près du bord, rang */ s: Int32Array; /** part du bord ressentie par sommet, 1 au bord, 0 au-delà */ w: Float32Array } | null = null;
  private libres() {
    const a = new Map<number, number>(), t = this.tri[0]!, n = this.n, c = this.carte; for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const x = c[t[i + k]!]!, y = c[t[i + ((k + 1) % 3)]!]!, q = x < y ? x * n + y : y * n + x; a.set(q, (a.get(q) ?? 0) + 1); }
    const v = new Map<number, number[]>(), p = (x: number, y: number) => { const l = v.get(x); if (l) l.push(y); else v.set(x, [y]); }; for (const [q, k] of a) if (k === 1) { const x = Math.floor(q / n), y = q % n; p(x, y); p(y, x); }
    const b: number[] = [], r: number[] = []; for (const [x, l] of v) if (l.length === 2) b.push(x, l[0]!, l[1]!); for (const q of a.keys()) { const x = Math.floor(q / n), y = q % n; if (v.has(x) !== v.has(y)) r.push(v.has(x) ? y : x, v.has(x) ? x : y); }
    const w = new Float32Array(n), rang = new Int8Array(n).fill(-1), s: number[] = [], pas = [1, 1, 0.8, 0.6, 0.4, 0.2]; for (const x of v.keys()) { rang[x] = 0; w[x] = 1; }
    for (let k = 1; k < pas.length; k++) { for (const q of a.keys()) { const x = Math.floor(q / n), y = q % n; for (const [i, j] of [[x, y], [y, x]] as const) if (rang[i] === k - 1 && (rang[j] === -1 || rang[j] === k)) { rang[j] = k; w[j] = pas[k]!; if (k > 1) s.push(j, i, k); } } }
    return { b: Int32Array.from(b), r: Int32Array.from(r), s: Int32Array.from(s), w };
  }
  /** Adoucit les bords libres le long d'eux-mêmes, sans jamais les déplacer de plus de `max` mètres : ni dents au col, ni vagues au bas du pantalon. */
  private border(o: Float32Array, tours: number, max: number) {
    const { b, r, s: suite } = (this.bords ??= this.libres()), n = b.length / 3; if (!n) return; const avant = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) avant[i * 3 + k] = o[b[i * 3]! * 3 + k]!;
    for (let t = 0; t < tours; t++) { for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = o[b[i * 3]! * 3 + k]! * 0.5 + (o[b[i * 3 + 1]! * 3 + k]! + o[b[i * 3 + 2]! * 3 + k]!) * 0.25; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[b[i * 3]! * 3 + k] = q[i * 3 + k]!; }
    const dep = new Map<number, [number, number, number]>(); for (let i = 0; i < n; i++) { const j = b[i * 3]! * 3, x = o[j]! - avant[i * 3]!, y = o[j + 1]! - avant[i * 3 + 1]!, z = o[j + 2]! - avant[i * 3 + 2]!, m = Math.min(1, max / Math.max(1e-9, Math.hypot(x, y, z))); o[j] = avant[i * 3]! + x * m; o[j + 1] = avant[i * 3 + 1]! + y * m; o[j + 2] = avant[i * 3 + 2]! + z * m; dep.set(j / 3, [x * m, y * m, z * m]); }
    // les rangées voisines suivent de moins en moins : les triangles du bord ne se replient pas
    const suivre = (l: Int32Array, pas: number, de: number, a: number, part: number) => {
      const s = new Map<number, [number, number, number, number]>(); for (let i = de; i < a; i += pas) { const d = dep.get(l[i + 1]!); if (!d) continue; const e = s.get(l[i]!) ?? [0, 0, 0, 0]; e[0] += d[0]; e[1] += d[1]; e[2] += d[2]; e[3]++; s.set(l[i]!, e); }
      for (const [v, e] of s) { const d: [number, number, number] = [(e[0] / e[3]) * part, (e[1] / e[3]) * part, (e[2] / e[3]) * part]; dep.set(v, d); for (let k = 0; k < 3; k++) o[v * 3 + k] = o[v * 3 + k]! + d[k]!; }
    };
    suivre(r, 2, 0, r.length, 0.8); for (let i = 0; i < suite.length;) { let j = i; while (j < suite.length && suite[j + 2] === suite[i + 2]) j += 3; suivre(suite, 3, i, j, 0.72); i = j; }
  }
  /** Triangles visibles pour un niveau de détail ; `cote` : 1 gauche, 2 droite, 0 les deux ; `dessus` : pièces portées par-dessus. */
  triangles(lod: number, cote: 0 | 1 | 2, dessus: Piece[]) {
    let t = this.tri[lod]!; const g = this.m.ng[lod]! * 3; if (cote === 1) t = t.subarray(0, g); else if (cote === 2) t = t.subarray(g);
    if (!dessus.length) return Uint16Array.from(t);
    // un col sous une veste reste entier : retirer ses triangles un à un le déchiquetait
    const bord = this.m.cat === 'haut' && dessus.some((d) => d.m.cat === 'veste') ? (this.bords ??= this.libres()).w : null;
    const r: number[] = [], h = (i: number) => { const q = this.carte[i]!, v = this.pv[q]!, e = bord && bord[q]! > 0; return dessus.some((d) => d.cacheSommet(v) && !(e && d.m.cat === 'veste')); }; for (let i = 0; i < t.length; i += 3) if (!(h(t[i]!) && h(t[i + 1]!) && h(t[i + 2]!))) r.push(t[i]!, t[i + 1]!, t[i + 2]!); return Uint16Array.from(r);
  }
}
