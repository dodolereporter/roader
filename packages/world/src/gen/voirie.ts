/** Numérotation, destinations et caractéristiques de chaque tronçon. Lues sur l'atlas seul : identiques pour tous, stables pour une version. */
import { hash2 } from '../noise.ts';
import type { Atlas, Classe } from './atlas.ts';
import { FICHES, type Biome } from './biomes.ts';
import type { Route } from './chemin.ts';
import { nomPiste } from './noms.ts';

const PAS4 = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** Suites de tronçons de même classe portant un même numéro. A et N : numéros uniques. D et C : uniques par contrée de 120 km. */
export class Numeros {
  private n: [Uint16Array, Uint16Array] | null = null; readonly A: Atlas;
  constructor(A: Atlas) { this.A = A; }
  private cote(i: number, j: number, e: number): [number, number, 0 | 1] { return e === 0 ? [i, j, 0] : e === 1 ? [i, j, 1] : e === 2 ? [i - 1, j, 0] : [i, j - 1, 1]; }
  private table() {
    if (this.n) return this.n; const A = this.A, M = A.m * A.m, n: [Uint16Array, Uint16Array] = [new Uint16Array(M), new Uint16Array(M)], suite = [0, 0], reg = new Map<number, number>();
    // les routes du rivage se numérotent après toutes les autres : aucun numéro déjà connu ne change
    for (const neuf of [false, true]) for (const cl of [4, 3, 2, 1] as const) for (let j = -A.h; j < A.n - A.h; j++) for (let i = -A.h; i < A.n - A.h; i++) for (const d of [0, 1] as const) {
      if (A.classe(i, j, d) !== cl || n[d][A.k(i, j)] || A.nouvelle(i, j, d) !== neuf) continue; let num: number; if (cl > 2) num = ++suite[cl - 3]!; else { const c = (Math.floor((j + 512) / 29) * 64 + Math.floor((i + 512) / 29)) * 2 + cl; num = (reg.get(c) ?? 0) + 1; reg.set(c, num); }
      n[d][A.k(i, j)] = num; const max = cl > 2 ? 400 : cl === 2 ? 34 : 9; let reste = max;
      for (const sens of [0, 1]) { let ci = sens ? i : i + (d ? 0 : 1), cj = sens ? j : j + (d ? 1 : 0), dir = sens ? d + 2 : d; while (reste-- > 0) { let suivant = -1; for (const e of [dir, (dir + 1) & 3, (dir + 3) & 3]) { const [a, b, f] = this.cote(ci, cj, e); if (A.classe(a, b, f) === cl && !n[f][A.k(a, b)] && A.nouvelle(a, b, f) === neuf) { suivant = e; break; } } if (suivant < 0) break; const [a, b, f] = this.cote(ci, cj, suivant); n[f][A.k(a, b)] = num; dir = suivant; ci += PAS4[dir]![0]; cj += PAS4[dir]![1]; } }
    }
    return this.n = n;
  }
  numero(i: number, j: number, d: 0 | 1): number { return this.table()[d][this.A.k(i, j)]!; }
  /** Vrai si la petite route est une piste nommée plutôt qu'une communale. */
  piste(i: number, j: number, d: 0 | 1): boolean { const A = this.A, a = A.centre(i, j), b = d ? A.centre(i, j + 1) : A.centre(i + 1, j); return A.classe(i, j, d) === 1 && FICHES[A.biome((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)].route.desserte < 0.45; }
  label(i: number, j: number, d: 0 | 1): string { const c = this.A.classe(i, j, d), n = this.numero(i, j, d); if (this.piste(i, j, d)) return nomPiste(n, Math.floor((j + 512) / 29) * 64 + Math.floor((i + 512) / 29), this.A.seed); return `${['', 'C', 'D', 'N', 'A'][c]} ${n}`; }
  /** Vraie destination d'une route au départ d'un pôle : premier bourg en suivant le numéro, puis l'axe le plus fort. */
  destination(i: number, j: number, route: string): { i: number; j: number; pas: number } {
    const A = this.A, [a, b, d] = route.slice(6).split(',').map(Number) as [number, number, 0 | 1]; let e = a === i && b === j ? d : d + 2, ci = i, cj = j, num = this.numero(a, b, d), cl = A.classe(a, b, d); const neuf = A.nouvelle(a, b, d), vu = new Set([A.k(i, j)]); // jamais de retour au point de départ
    for (let p = 1; p <= 60; p++) { ci += PAS4[e]![0]; cj += PAS4[e]![1]; vu.add(A.k(ci, cj)); if (A.rang(ci, cj) === 'bourg') return { i: ci, j: cj, pas: p }; let bs = -1, be = -1; for (let f = 0; f < 4; f++) { if (vu.has(A.k(ci + PAS4[f]![0], cj + PAS4[f]![1]))) continue; const [x, y, g] = this.cote(ci, cj, f), c = A.classe(x, y, g); if (!c || !neuf && A.nouvelle(x, y, g)) continue; const v = c + (c === cl && this.numero(x, y, g) === num ? 10 : 0) + (f === e ? 0.5 : 0); if (v > bs) { bs = v; be = f; } } if (be < 0) return { i: ci, j: cj, pas: p }; const [x, y, g] = this.cote(ci, cj, be); num = this.numero(x, y, g); cl = A.classe(x, y, g); e = be; }
    return { i: ci, j: cj, pas: 60 };
  }
}

export type GenreVoie = 'autoroute' | 'nationale' | 'departementale' | 'communale' | 'piste' | 'chemin' | 'rue' | 'desserte' | 'contreallee' | 'bretelle';
export interface Voirie { route: string; genre: GenreVoie; numero: string; /** voies par sens ; 0 = croisement au pas, une seule voie partagée */ voies: number; largeur: number; /** de chaque côté, comprise dans la largeur */ accotement: number; /** bande d'arrêt, comprise */ bande: number; terrePlein: number; revetement: 'enrobé' | 'béton' | 'gravier' | 'sable' | 'neige' | 'terre' | 'pavés'; /** 0 ruiné, 1 neuf */ etat: number; marquage: 'autoroute' | 'axe et rives' | 'axe' | 'rives' | 'aucun'; glissieres: 'continues' | 'aux dangers' | 'aucune'; eclairage: boolean; /** conseillée, km/h */ vitesse: number; sensUnique: boolean; /** étroit ou raide : déconseillé, jamais interdit, à un convoi de cinq remorques */ longConvoi: 'aisé' | 'possible' | 'déconseillé'; /** voie de dépassement en montée : échantillons, et sens qui en profite */ creneaux: { de: number; a: number; sens: 1 | -1 }[] }
export function voirieDe(r: Route, biome: Biome, seed: number): Voirie {
  const f = FICHES[biome], u = hash2(Math.floor(r.samples[0]!.x), Math.floor(r.samples[0]!.z), seed + 1801), c = r.classe as Classe, brut: Voirie['revetement'] = f.sol === 'sable' ? 'sable' : f.sol === 'neige' ? 'neige' : r.rang === 'chemin' ? 'terre' : 'gravier', L = r.half * 2;
  const o = (genre: GenreVoie, p: Partial<Voirie>): Voirie => ({ route: r.id, genre, numero: r.label, voies: 1, largeur: L, accotement: 0.3, bande: 0, terrePlein: 0, revetement: 'enrobé', etat: 0.55 + u * 0.4, marquage: 'axe et rives', glissieres: 'aux dangers', eclairage: false, vitesse: 80, sensUnique: false, longConvoi: 'aisé', creneaux: [], ...p });
  if (c === 4) return o('autoroute', { voies: 2, bande: 2.6, accotement: 0.5, terrePlein: 1.2, revetement: u < 0.25 ? 'béton' : 'enrobé', etat: 0.85 + u * 0.15, marquage: 'autoroute', glissieres: 'continues', vitesse: 120 });
  if (c === 3) { const cr: Voirie['creneaux'] = [], s = r.samples; for (let k = 40; k + 160 < s.length - 40; k += 20) { const p = (s[k + 160]!.y - s[k]!.y) / 320; if (Math.abs(p) < 0.035 || s.slice(k, k + 161).some((q) => q.tunnel || q.pont || q.mur)) continue; cr.push({ de: k, a: k + 160, sens: p > 0 ? 1 : -1 }); k += 400; } return o('nationale', { accotement: 1.6, etat: 0.7 + u * 0.3, vitesse: 100, creneaux: cr }); }
  if (c === 2) return o('departementale', { accotement: 0.35, marquage: u < 0.8 ? 'axe et rives' : 'axe', vitesse: 80 });
  if (c === 1) return r.surface === 'gravier' ? o('piste', { voies: 1, revetement: brut, marquage: 'aucun', vitesse: 60, longConvoi: 'possible' }) : o('communale', { voies: u < 0.35 ? 0 : 1, marquage: u < 0.6 ? 'aucun' : 'rives', etat: 0.35 + u * 0.5, vitesse: 60, longConvoi: 'possible' });
  switch (r.rang) {
    case 'chemin': return o('chemin', { voies: 0, revetement: 'terre', marquage: 'aucun', glissieres: 'aucune', etat: 0.2 + u * 0.4, vitesse: 25, longConvoi: 'déconseillé' }); case 'piste': return o('piste', { voies: 0, revetement: brut, marquage: 'aucun', etat: 0.3 + u * 0.4, vitesse: 35, longConvoi: 'déconseillé' });
    case 'rue': return o('rue', { marquage: 'aucun', revetement: u < 0.3 ? 'pavés' : 'enrobé', eclairage: true, vitesse: 40, longConvoi: 'possible', glissieres: 'aucune' }); case 'acces': return o('contreallee', { marquage: 'rives', eclairage: true, vitesse: 25, glissieres: 'aucune' });
    case 'bretelle': { const pont = r.id.endsWith(':pont'); return o('bretelle', { sensUnique: !pont, voies: 1, bande: pont ? 0 : 1.2, vitesse: 60, eclairage: true }); } default: return o('desserte', { marquage: 'aucun', vitesse: 50, longConvoi: 'possible' });
  }
}
