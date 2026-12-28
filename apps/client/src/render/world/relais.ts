/**
 * Partage de quelques places de lampe entre toutes les lampes proches. Rendre à chaque image les places aux plus proches faisait sauter
 * la lumière d'un lampadaire à l'autre, à pleine force : une lampe garde maintenant sa place tant qu'une autre n'est pas nettement plus utile,
 * s'éteint en fondu, puis la suivante s'allume en fondu. Le nombre de lampes calculées ne change pas.
 */
export interface Source { x: number; y: number; z: number; /** nom de la lampe, pour celles qui se déplacent ; sans lui, on la reconnaît à sa place */ cle?: string }
export interface Place<T> { g: T; /** part allumée, de 0 à 1 */ part: number }
export interface Candidat<T> { g: T; /** le plus petit passe d'abord */ rang: number }

const meme = (a: Source, b: Source) => a === b || (a.cle !== undefined || b.cle !== undefined ? a.cle === b.cle : (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 < 0.25);

export class Relais<T extends Source> {
  readonly places: (Place<T> | null)[];
  /** `duree` : secondes d'un fondu complet ; `marge` : une lampe en place cède quand son rang dépasse de ce facteur celui de la dernière retenue. */
  constructor(private n: number, private duree = 0.5, private marge = 1.3) { this.places = new Array<Place<T> | null>(n).fill(null); }
  /** `liste` : triée par rang. `net` : première image, téléportation ; tout s'échange sans fondu. */
  suivre(liste: Candidat<T>[], dt: number, net = false, n = this.n): (Place<T> | null)[] {
    const P = this.places, pas = net ? 1 : Math.min(1, dt / this.duree), limite = (liste[Math.min(n, liste.length) - 1]?.rang ?? 0) * this.marge, gardees = new Set<T>(); let libres = n;
    const tenue: (Candidat<T> | undefined)[] = P.map((p) => { if (!p) return undefined; const c = liste.find((q) => meme(q.g, p.g)); if (c) p.g = c.g; return c; });
    if (net) P.fill(null); else P.forEach((_, i) => { const c = tenue[i]; if (c && c.rang <= limite && libres > 0) { gardees.add(c.g); libres--; } });
    const neuves: T[] = []; for (const c of liste) { if (libres <= 0) break; if (gardees.has(c.g) || P.some((p) => p && meme(p.g, c.g))) continue; neuves.push(c.g); libres--; }
    for (let i = 0; i < this.n; i++) {
      let p = P[i] ?? null; const tenait = !!p && !net; if (p) { p.part = Math.max(0, Math.min(1, p.part + (gardees.has(p.g) ? pas : -pas))); if (p.part <= 0) p = P[i] = null; }
      if (!p && !tenait /* éteinte pendant une image : reprise aussitôt, la lumière sauterait d'un lieu à l'autre */ && neuves.length && i < n) P[i] = { g: neuves.shift()!, part: pas };
    }
    return P;
  }
}
