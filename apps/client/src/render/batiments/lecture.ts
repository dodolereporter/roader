/** Bibliothèque des éléments de bâtiment : un fichier par famille et par niveau de détail, demandé quand un exemplaire approche (assets/blender/batiments/compacter.mjs). */
export interface FicheModele { famille: string; label: string; boite: [[number, number, number], [number, number, number]]; triangles: number[]; /** niveau réellement dessiné pour chaque niveau demandé */ vaut: [number, number, number]; pivot?: [number, number, number]; ouvre?: number }
export interface Manifeste { version: number; couches: string[]; familles: Record<string, { titre: string; octets: number[]; objets: number }>; objets: Record<string, FicheModele> }
/** pos en mètres ; tint, mat et usu en octets, quatre par sommet ; uv en carreaux. `verre` : indices des vitrages, dessinés à part. */
export interface Geo { n: number; pos: Float32Array; nor: Int8Array; uv: Float32Array; tint: Uint8Array; mat: Uint8Array; usu: Uint8Array; idx: Uint16Array | Uint32Array; verre: Uint16Array | Uint32Array | null }
/** octet, longueur, sommets, indices, pas en mètres, pas des uv, pas des normales */
type Bloc = [number, number, number, number, number, number, number];
interface Fichier { buf: ArrayBuffer; base: number; blocs: Record<string, Bloc> }
/** Bloc décompressé, encore codé par écarts. */
export interface Brut { d: Uint8Array; b: Bloc; niveau: number }
/** Matière « vitre » : lisse, presque sans rugosité. */
const estVerre = (mat: Uint8Array, v: number) => mat[v * 4] === 255 && mat[v * 4 + 1]! < 30;

export class Bibliotheque {
  private fichiers = new Map<string, Promise<Fichier | null>>(); /** octets reçus du réseau */ recus = 0;
  private constructor(readonly base: string, readonly manifeste: Manifeste) {}
  static async ouvrir(base = `${import.meta.env?.BASE_URL ?? '/'}models/batiments/`): Promise<Bibliotheque> { const r = await fetch(base + 'manifeste.json'); if (!r.ok) throw new Error(`Manifeste des bâtiments : ${r.status}`); return new Bibliotheque(base, await r.json() as Manifeste); }
  fiche(cle: string): FicheModele | undefined { return this.manifeste.objets[cle]; }
  private fichier(famille: string, niveau: number): Promise<Fichier | null> {
    const k = `${famille}.${niveau}`; let p = this.fichiers.get(k); if (p) return p;
    p = fetch(`${this.base}${k}.bin?v=${this.manifeste.familles[famille]?.octets[niveau] ?? 0}`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); const buf = await r.arrayBuffer(), v = new DataView(buf); if (v.getUint32(0) !== 0x524f4241) throw new Error('fichier inconnu'); const n = v.getUint32(4, true); this.recus += buf.byteLength; return { buf, base: 8 + n, blocs: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))) as Record<string, Bloc> }; }).catch((e) => { console.warn('Famille de bâtiments illisible :', k, e); return null; });
    this.fichiers.set(k, p); return p;
  }
  /** Décompressé hors du fil principal par le navigateur ; `decoder` finit le travail. */
  async lire(cle: string, niveau: number): Promise<Brut | null> {
    const f = this.fiche(cle), F = f && await this.fichier(f.famille, niveau), b = F?.blocs[cle]; if (!F || !b) return null;
    const d = new Uint8Array(await new Response(new Blob([new Uint8Array(F.buf, F.base + b[0], b[1])]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); return { d, b, niveau };
  }
}
/** `ajoure` : la fenêtre a une pièce peinte derrière elle ; dans les modèles simplifiés, son verre opaque la cacherait. */
export function decoder({ d, b, niveau }: Brut, ajoure = false): Geo {
  const [, , n, ni, k, pas, dn] = b, court = n < 65536; let o = ni * 2; let idx: Uint16Array | Uint32Array = court ? new Uint16Array(ni) : new Uint32Array(ni);
  for (let i = 0, vus = 0; i < ni; i++) { const e = d[i]! | d[ni + i]! << 8; idx[i] = e ? vus - e : vus++; }
  const lire = (out: Float32Array | Int8Array | Uint8Array, c: number, s: number, large: boolean, m: number, signe = true) => { for (let e = 0; e < c; e++) { let v = 0; for (let i = 0; i < n; i++) { const z = large ? d[o + i]! | d[o + n + i]! << 8 : d[o + i]!; v += (z >>> 1) ^ -(z & 1); if (large) v = v << 16 >> 16; else if (!signe) v &= 255; out[i * s + e] = v * m; } o += large ? n * 2 : n; } };
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4).fill(255), mat = new Uint8Array(n * 4), usu = new Uint8Array(n * 4);
  lire(pos, 3, 3, true, k); const N = new Float32Array(n * 3); lire(N, 3, 3, false, dn); lire(uv, 2, 2, true, 1 / pas); lire(tint, 3, 4, false, 1, false); lire(mat, 4, 4, false, 1, false); lire(usu, 4, 4, false, 1, false);
  // repère du jeu : z opposé à celui du glTF
  for (let i = 0; i < n; i++) { pos[i * 3 + 2] = -pos[i * 3 + 2]!; for (let e = 0; e < 3; e++) nor[i * 4 + e] = Math.max(-127, Math.min(127, e === 2 ? -N[i * 3 + 2]! : N[i * 3 + e]!)); usu[i * 4] = Math.min(255, usu[i * 4]! * 8); }
  let verre: Geo['verre'] = null; if (niveau === 0) { const op: number[] = [], ve: number[] = []; for (let t = 0; t < ni; t += 3) (estVerre(mat, idx[t]!) ? ve : op).push(idx[t]!, idx[t + 1]!, idx[t + 2]!); if (ve.length) { const T = court ? Uint16Array : Uint32Array; verre = new T(ve); idx = new T(op); } }
  else if (ajoure) { const op: number[] = []; for (let t = 0; t < ni; t += 3) if (!estVerre(mat, idx[t]!)) op.push(idx[t]!, idx[t + 1]!, idx[t + 2]!); idx = court ? new Uint16Array(op) : new Uint32Array(op); }
  return { n, pos, nor, uv, tint, mat, usu, idx, verre };
}
