/** Morphologie : somme de cibles MakeHuman (CC0) sur le maillage de base. Résultat en mètres, pieds au sol, regard vers +z. */
import type { DonneesHumain } from './donnees.ts';
import { lirePaquet } from './paquet.ts';

export interface OsDef { n: string; p: number; t: number[]; q: number[] }
interface MetaCorps { n: number; corps: number; pas: number; cibles: [string, number, number][]; nmorph: number; os: OsDef[] }

export class Corps {
  readonly n: number; readonly nCorps: number; readonly os: OsDef[]; readonly base: Float32Array; readonly carte: Uint16Array; readonly uv: Float32Array;
  readonly tri: [Uint16Array, Uint16Array, Uint16Array]; readonly jo: Uint8Array; readonly jw: Uint8Array;
  /** triangles du corps en indices de sommets du corps (coutures UV ignorées) */ readonly triB: Uint16Array;
  readonly voisins: Uint16Array[]; private pas: number; private ci: Uint16Array; private cv: Int16Array; private tab = new Map<string, [number, number]>();
  private constructor(p: Awaited<ReturnType<typeof lirePaquet<MetaCorps>>>) {
    const m = p.meta; this.n = m.n; this.nCorps = m.corps; this.os = m.os; this.pas = m.pas; this.base = p.f32('base'); this.carte = p.u16('carte'); this.uv = p.f32('uv');
    this.tri = [p.u16('tri0'), p.u16('tri1'), p.u16('tri2')]; this.jo = p.u8('jo'); this.jw = p.u8('jw'); this.cv = p.i16('cv');
    const d = p.u16('ci'), c = new Uint16Array(d.length); for (const [n, o, k] of m.cibles) { this.tab.set(n, [o, k]); let s = 0; for (let i = o; i < o + k; i++) { s += d[i]!; c[i] = s; } } this.ci = c;
    const t = this.tri[0]; this.triB = new Uint16Array(t.length); const v: Set<number>[] = Array.from({ length: this.nCorps }, () => new Set<number>());
    for (let i = 0; i < t.length; i++) this.triB[i] = this.carte[t[i]!]!;
    for (let i = 0; i < t.length; i += 3) { const a = this.triB[i]!, b = this.triB[i + 1]!, q = this.triB[i + 2]!; v[a]!.add(b).add(q); v[b]!.add(a).add(q); v[q]!.add(a).add(b); }
    this.voisins = v.map((s) => Uint16Array.from(s));
  }
  static async charger(url: string) { return new Corps(await lirePaquet<MetaCorps>(url)); }
  indexOs(n: string) { return this.os.findIndex((o) => o.n === n); }

  ajouter(p: Float32Array, nom: string, k: number) {
    const e = this.tab.get(nom); if (!e || Math.abs(k) < 1e-4) return; const { ci, cv } = this, s = k * this.pas;
    for (let i = e[0], f = e[0] + e[1]; i < f; i++) { const j = ci[i]! * 3; p[j] = p[j]! + cv[i * 3]! * s; p[j + 1] = p[j + 1]! + cv[i * 3 + 1]! * s; p[j + 2] = p[j + 2]! + cv[i * 3 + 2]! * s; }
  }
  /** Indices touchés par une expression. */
  indices(nom: string) { const e = this.tab.get(nom); return e ? this.ci.subarray(e[0], e[0] + e[1]) : new Uint16Array(0); }

  /** Sommets en mètres pour ces données, sans expression. */
  former(d: DonneesHumain): { pos: Float32Array; echelle: number } {
    const p = new Float32Array(this.base), g = d.traits, a = d.age, s = d.morpho[0] + d.morpho[1] + d.morpho[2] || 1, bi = (x: number) => [Math.max(0, 1 - 2 * x), 1 - Math.abs(2 * x - 1), Math.max(0, 2 * x - 1)], mu = bi(d.muscle), po = bi(d.poids);
    for (const [G, kg] of [['f', 1 - g], ['m', g]] as const) {
      for (const [A, ka] of [['y', 1 - a], ['o', a]] as const) {
        ['af', 'ca', 'as'].forEach((o, i) => this.ajouter(p, `m:${o}:${G}:${A}`, (kg * ka * d.morpho[i]!) / s));
        ['mi', 'av', 'ma'].forEach((m, i) => ['mi', 'av', 'ma'].forEach((w, j) => this.ajouter(p, `u:${G}:${A}:${m}:${w}`, kg * ka * mu[i]! * po[j]!)));
      }
      const h = Math.max(-1, Math.min(1, (d.taille - 1.65 - g * 0.12) / 0.3)); this.ajouter(p, `t:${G}:${h > 0 ? 'max' : 'min'}`, kg * Math.abs(h) * 0.75); this.ajouter(p, `p:${G}`, kg * 0.35);
    }
    for (const [k, v] of Object.entries(d.r)) if (v) this.ajouter(p, `r:${k}:${v > 0 ? '+' : '-'}`, Math.abs(v));
    let y0 = 1e9, y1 = -1e9; for (let i = 1; i < this.nCorps * 3; i += 3) { const y = p[i]!; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const e = d.taille / (y1 - y0); for (let i = 0; i < p.length; i += 3) { p[i] = p[i]! * e; p[i + 1] = (p[i + 1]! - y0) * e; p[i + 2] = p[i + 2]! * e; }
    return { pos: p, echelle: e };
  }
  /** Normales lissées des sommets du corps. */
  normales(p: Float32Array, n = new Float32Array(this.nCorps * 3)) { return normales(p, this.triB, n); }
  /** Centre de chaque articulation, au repos. */
  articulations(p: Float32Array, champ: 't' | 'q' = 't') {
    const r = new Float32Array(this.os.length * 3); this.os.forEach((o, i) => { const l = o[champ]; for (const v of l) for (let k = 0; k < 3; k++) r[i * 3 + k] = r[i * 3 + k]! + p[v * 3 + k]! / l.length; }); return r;
  }
}

export function normales(p: Float32Array, t: Uint16Array | Uint32Array, n: Float32Array) {
  n.fill(0);
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i]! * 3, b = t[i + 1]! * 3, c = t[i + 2]! * 3, ax = p[a]!, ay = p[a + 1]!, az = p[a + 2]!, ux = p[b]! - ax, uy = p[b + 1]! - ay, uz = p[b + 2]! - az, vx = p[c]! - ax, vy = p[c + 1]! - ay, vz = p[c + 2]! - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] = n[a]! - x; n[a + 1] = n[a + 1]! - y; n[a + 2] = n[a + 2]! - z; n[b] = n[b]! - x; n[b + 1] = n[b + 1]! - y; n[b + 2] = n[b + 2]! - z; n[c] = n[c]! - x; n[c + 1] = n[c + 1]! - y; n[c + 2] = n[c + 2]! - z;
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i] = n[i]! / l; n[i + 1] = n[i + 1]! / l; n[i + 2] = n[i + 2]! / l; }
  return n;
}
