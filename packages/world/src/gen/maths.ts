/**
 * Petites mathématiques reproductibles au bit près d'un moteur JavaScript à l'autre : uniquement + - * / sqrt floor.
 * Math.sin, cos, atan2, exp, pow, log et hypot sont interdits dans la génération.
 */
import { hash2 } from '../noise.ts';

export const PI = 3.141592653589793;
/** Arc tangente à deux arguments, erreur inférieure à 1e-9. Sert uniquement à exprimer un lacet pour les consommateurs. */
export function atan2D(y: number, x: number): number {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  const sw = ay > ax; let t = sw ? ax / ay : ay / ax, base = 0;
  if (t > 0.41421356237309503) { base = PI / 4; t = (t - 1) / (t + 1); }
  const q = t * t;
  let s = 0; for (let k = 23; k >= 1; k -= 2) s = 1 / k - q * s;
  let a = base + t * s;
  if (sw) a = PI / 2 - a;
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}
/** Direction unitaire tirée au sort, sans trigonométrie. */
export function dirDe(u: number): [number, number] {
  const k = Math.floor(u * 4) & 3, t = (u * 4 - Math.floor(u * 4)) * 2 - 1, l = Math.sqrt(1 + t * t), a = 1 / l, b = t / l;
  return k === 0 ? [a, b] : k === 1 ? [-b, a] : k === 2 ? [-a, -b] : [b, -a];
}
/** Graine entière d'un tirage local à une case. */
export const graine = (i: number, j: number, seed: number, k: number) => Math.floor(hash2(i, j, seed * 31 + k * 7919) * 4294967296) | 0;

/** Tas binaire sur tableaux typés, réutilisé d'une recherche à l'autre. */
export class Tas {
  private c = new Float64Array(1024); private v = new Int32Array(1024); n = 0; /** coût du dernier élément tiré */ cout = 0;
  vider() { this.n = 0; }
  pousser(cout: number, val: number) {
    if (this.n === this.c.length) { const c = new Float64Array(this.n * 2), v = new Int32Array(this.n * 2); c.set(this.c); v.set(this.v); this.c = c; this.v = v; }
    const { c, v } = this; let i = this.n++;
    while (i) { const p = (i - 1) >> 1; if (c[p]! <= cout) break; c[i] = c[p]!; v[i] = v[p]!; i = p; }
    c[i] = cout; v[i] = val;
  }
  tirer(): number {
    const { c, v } = this, r = v[0]!, n = --this.n; this.cout = c[0]!; if (!n) return r;
    const lc = c[n]!, lv = v[n]!; let i = 0;
    for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && c[m + 1]! < c[m]!) m++; if (c[m]! >= lc) break; c[i] = c[m]!; v[i] = v[m]!; i = m; }
    c[i] = lc; v[i] = lv; return r;
  }
}
/** Cache borné : la valeur la moins récemment utilisée est libérée. Une valeur recalculée est toujours identique. */
export class Cache<T extends object> {
  private m = new Map<string, T>(); private max: number;
  constructor(max: number) { this.max = max; }
  get(k: string, f: () => T): T {
    const h = this.m.get(k);
    if (h !== undefined) { this.m.delete(k); this.m.set(k, h); return h; }
    const v = f(); this.m.set(k, v);
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
    return v;
  }
  agrandir(n: number) { this.max = n; }
  /** Valeur déjà là, sans rien calculer. */
  voir(k: string): T | undefined { const h = this.m.get(k); if (h !== undefined) { this.m.delete(k); this.m.set(k, h); } return h; }
  mettre(k: string, v: T) { this.m.delete(k); this.m.set(k, v); while (this.m.size > this.max) this.m.delete(this.m.keys().next().value!); }
  filtrer(garde: (k: string) => boolean) { for (const k of [...this.m.keys()]) if (!garde(k)) this.m.delete(k); }
  vider() { this.m.clear(); }
  get taille() { return this.m.size; }
}
/** Empreinte FNV-1a sur 32 bits, pour figer une version de génération. */
export class Empreinte {
  h = 0x811c9dc5;
  nombre(v: number) { const q = Math.floor(v * 1000 + 0.5); this.entier(q | 0); return this; }
  entier(q: number) { for (let k = 0; k < 32; k += 8) this.h = Math.imul(this.h ^ ((q >>> k) & 255), 16777619); return this; }
  texte(t: string) { for (let k = 0; k < t.length; k++) this.entier(t.charCodeAt(k)); return this; }
  octets(a: ArrayLike<number>) { for (let k = 0; k < a.length; k++) this.h = Math.imul(this.h ^ (a[k]! & 255), 16777619); return this; }
  get hex() { return (this.h >>> 0).toString(16).padStart(8, '0'); }
}
/** Sinus et cosinus reproductibles, pour un angle quelconque. */
export function sinCos(a: number): [number, number] {
  let x = a - Math.floor(a / (2 * PI) + 0.5) * 2 * PI, sg = 1; if (x > PI / 2) { x = PI - x; sg = -1; } else if (x < -PI / 2) { x = -PI - x; sg = -1; }
  const q = x * x; let s = 1, c = 1; for (let k = 19; k >= 3; k -= 2) s = 1 - q / (k * (k - 1)) * s; for (let k = 20; k >= 2; k -= 2) c = 1 - q / (k * (k - 1)) * c;
  return [x * s, sg * c];
}
