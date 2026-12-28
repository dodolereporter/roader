/** Bibliothèque du décor extérieur : manifeste, GLB par famille lus à la demande, géométrie rendue au repère du jeu (z_jeu = -z_gltf). */
export interface FicheDecor { famille: string; label: string; boite: [[number, number, number], [number, number, number]]; triangles: number[]; solide?: boolean; mural?: boolean; suspendu?: boolean }
export interface Manifeste { version: number; couches: string[]; familles: Record<string, { titre: string; fichier: string; octets: number; objets: number }>; objets: Record<string, FicheDecor> }
/** pos en mètres ; nor int8, tint et mat et usu en octets (4 par sommet) ; uv en carreaux. */
export interface Geo { n: number; pos: Float32Array; nor: Int8Array; uv: Float32Array; tint: Uint8Array; mat: Uint8Array; usu: Uint8Array; idx: Uint16Array | Uint32Array }
type Json = { nodes: { name: string; mesh: number; scale: number[]; extras: { uv: number } }[]; /** teinte (racine, 3), couche, rugosité, métal, lueur, genre d'usure, part teintée */ extras: { palette: number[][] }; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; componentType: number; count: number; type: string }[]; bufferViews: { byteOffset: number; byteLength: number }[] };
interface Fichier { buf: ArrayBuffer; off: number; json: Json; rang: Map<string, number> }

export class Bibliotheque {
  private fichiers = new Map<string, Promise<Fichier | null>>(); private prets = new Map<string, Fichier>();
  private constructor(readonly base: string, readonly manifeste: Manifeste) {}
  static async ouvrir(base = `${import.meta.env?.BASE_URL ?? '/'}models/habillage/`): Promise<Bibliotheque | null> {
    try { const r = await fetch(base + 'manifeste.json'); if (!r.ok) throw new Error(String(r.status)); return new Bibliotheque(base, await r.json() as Manifeste); } catch (e) { console.warn('Décor extérieur absent :', e); return null; }
  }
  fiche(cle: string): FicheDecor | undefined { return this.manifeste.objets[cle]; }
  /** Charge les familles nécessaires ; une famille en panne n'empêche pas les autres. */
  async charger(familles: Iterable<string>) {
    await Promise.all([...familles].map((f) => { let p = this.fichiers.get(f); const d = this.manifeste.familles[f]; if (!d) return null;
      if (!p) this.fichiers.set(f, p = fetch(this.base + d.fichier).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))) as Json, o: Fichier = { buf, off: 28 + n, json, rang: new Map(json.nodes.map((e, i) => [e.name, i])) }; this.prets.set(f, o); return o; }).catch((e) => { console.warn('Famille de décor illisible :', f, e); return null; }));
      return p; }));
  }
  prete(cle: string) { const f = this.fiche(cle); return !!f && this.prets.has(f.famille); }
  /** Décode un niveau de détail. Rien n'est gardé : l'appelant garde ou jette. */
  lire(cle: string, niveau: number): Geo | null {
    const f = this.fiche(cle), g = f && this.prets.get(f.famille), i = g?.rang.get(`${cle}_l${niveau}`); if (!g || i === undefined) return null;
    const nd = g.json.nodes[i]!, pr = g.json.meshes[nd.mesh]!.primitives[0]!, k = nd.scale[0]! / 32767, ku = nd.extras.uv / 32767, pal = g.json.extras.palette, vue = (a: number) => { const c = g.json.accessors[a]!; return [g.buf, g.off + g.json.bufferViews[c.bufferView]!.byteOffset, c.count] as const; };
    const [b, o, n] = vue(pr.attributes['POSITION']!), q = new Int16Array(b, o, n * 4), w = new Int8Array(b, vue(pr.attributes['NORMAL']!)[1], n * 4), oc = new Uint8Array(b, w.byteOffset, n * 4), t = new Int16Array(b, vue(pr.attributes['TEXCOORD_0']!)[1], n * 2), ix = vue(pr.indices), idx = g.json.accessors[pr.indices]!.componentType === 5123 ? new Uint16Array(b, ix[1], ix[2]) : new Uint32Array(b, ix[1], ix[2]);
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), usu = new Uint8Array(n * 4);
    for (let e = 0; e < n; e++) { const f = e * 4, p = e * 3, c = pal[q[f + 3]!]!; pos[p] = q[f]! * k; pos[p + 1] = q[f + 1]! * k; pos[p + 2] = -q[f + 2]! * k; nor[f] = w[f]!; nor[f + 1] = w[f + 1]!; nor[f + 2] = -w[f + 2]!; uv[e * 2] = t[e * 2]! * ku; uv[e * 2 + 1] = t[e * 2 + 1]! * ku; for (let j = 0; j < 3; j++) tint[f + j] = c[j]!; for (let j = 0; j < 4; j++) mat[f + j] = c[3 + j]!; usu[f] = oc[f + 3]!; usu[f + 1] = c[7]!; usu[f + 2] = c[8]!; }
    return { n, pos, nor, uv, tint, mat, usu, idx };
  }
  fermer() { this.fichiers.clear(); this.prets.clear(); }
}
