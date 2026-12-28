/** Lecture des GLB livrés par les scripts Blender : données brutes converties une seule fois vers le repère du jeu (z_jeu = -z_gltf). */
import { orient, type Grp, type Piece } from './geo.ts';
import type { Vec3 } from '@roader/content';

export interface GltfNode { name?: string; mesh?: number; skin?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }
export interface Gltf {
  nodes: GltfNode[]; scenes: { nodes: number[] }[]; scene?: number;
  meshes: { name?: string; primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
  materials?: { name?: string; pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: { index: number }; roughnessFactor?: number; metallicFactor?: number }; emissiveFactor?: number[] }[];
  skins?: { joints: number[]; inverseBindMatrices: number }[];
  animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[];
  accessors: { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export class Glb {
  constructor(public json: Gltf, private bin: ArrayBuffer, private off: number) {}
  static parse(buf: ArrayBuffer): Glb {
    const d = new DataView(buf); if (buf.byteLength < 20 || d.getUint32(0, true) !== 0x46546c67) throw new Error('Ce fichier n’est pas un GLB');
    const n = d.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))) as Gltf;
    return new Glb(json, buf, 20 + n + 8);
  }
  /** Image embarquée, sous forme de fichier à charger. */
  image(i: number): Blob | null { const im = (this.json as unknown as { images?: { bufferView?: number; mimeType?: string }[] }).images?.[i], v = im?.bufferView === undefined ? null : this.json.bufferViews[im.bufferView]; return v ? new Blob([new Uint8Array(this.bin, this.off + (v.byteOffset ?? 0), v.byteLength).slice()], { type: im!.mimeType ?? 'image/png' }) : null; }
  read(i: number): Float32Array {
    const a = this.json.accessors[i]!, n = SIZE[a.type]!, out = new Float32Array(a.count * n); if (a.bufferView === undefined) return out;
    const v = this.json.bufferViews[a.bufferView]!, d = new DataView(this.bin, this.off + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)), t = a.componentType;
    const w = t === 5126 || t === 5125 ? 4 : t === 5123 || t === 5122 ? 2 : 1, st = v.byteStride ?? w * n, k = !a.normalized ? 1 : t === 5121 ? 255 : t === 5123 ? 65535 : t === 5120 ? 127 : 32767;
    for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) { const o = e * st + c * w; out[e * n + c] = (t === 5126 ? d.getFloat32(o, true) : t === 5125 ? d.getUint32(o, true) : t === 5123 ? d.getUint16(o, true) : t === 5122 ? d.getInt16(o, true) : t === 5121 ? d.getUint8(o) : d.getInt8(o)) / k; }
    return out;
  }
}
const cache = new Map<string, Promise<Glb | null>>();
export function loadGlb(url: string): Promise<Glb | null> {
  let p = cache.get(url);
  if (!p) cache.set(url, p = fetch(url).then(async (r) => (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html') ? Glb.parse(await r.arrayBuffer()) : null)).catch(() => null));
  return p;
}
type M = number[]; // colonnes, 4x4
const mul = (a: M, b: M): M => { const o: M = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r]! * b[c * 4]! + a[r + 4]! * b[c * 4 + 1]! + a[r + 8]! * b[c * 4 + 2]! + a[r + 12]! * b[c * 4 + 3]!); return o; };
const local = (n: GltfNode): M => {
  if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b, c] = n.scale ?? [1, 1, 1], [p, q, r] = n.translation ?? [0, 0, 0];
  const X = x!, Y = y!, Z = z!, W = w!, A = a!, B = b!, C = c!;
  return [(1 - 2 * (Y * Y + Z * Z)) * A, 2 * (X * Y + Z * W) * A, 2 * (X * Z - Y * W) * A, 0, 2 * (X * Y - Z * W) * B, (1 - 2 * (X * X + Z * Z)) * B, 2 * (Y * Z + X * W) * B, 0, 2 * (X * Z + Y * W) * C, 2 * (Y * Z - X * W) * C, (1 - 2 * (X * X + Y * Y)) * C, 0, p!, q!, r!, 1];
};
/** Toutes les pièces nommées. Le pivot est l'origine du nœud ; un nœud enfant sans maillage propre n'en crée pas. */
export function piecesOf(glb: Glb, /** lire l'ombre de contact portée par les sommets */ ombre = false): Map<string, Piece> {
  const out = new Map<string, Piece>(), j = glb.json, id: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const walk = (i: number, parent: M) => {
    const n = j.nodes[i]!, m = mul(parent, local(n));
    if (n.mesh !== undefined && n.name) {
      const pivot: Vec3 = [m[12]!, m[13]!, -m[14]!], groups: Grp[] = [];
      for (const pr of j.meshes[n.mesh]!.primitives) {
        const P = glb.read(pr.attributes.POSITION!), N = pr.attributes.NORMAL !== undefined ? glb.read(pr.attributes.NORMAL) : null, U = pr.attributes.TEXCOORD_0 !== undefined ? glb.read(pr.attributes.TEXCOORD_0) : null, c = P.length / 3;
        const g: Grp = { mat: (j.materials?.[pr.material ?? -1]?.name ?? 'plastique').replace(/\.\d+$/, ''), pos: [], nor: [], uv: U ? [...U] : [], idx: pr.indices !== undefined ? [...glb.read(pr.indices)] : Array.from({ length: c }, (_, k) => k) };
        for (let k = 0; k < c; k++) {
          const x = P[k * 3]!, y = P[k * 3 + 1]!, z = P[k * 3 + 2]!, a = N ? N[k * 3]! : 0, b = N ? N[k * 3 + 1]! : 1, e = N ? N[k * 3 + 2]! : 0;
          g.pos.push(m[0]! * x + m[4]! * y + m[8]! * z, m[1]! * x + m[5]! * y + m[9]! * z, -(m[2]! * x + m[6]! * y + m[10]! * z));
          const u = m[0]! * a + m[4]! * b + m[8]! * e, v = m[1]! * a + m[5]! * b + m[9]! * e, w = -(m[2]! * a + m[6]! * b + m[10]! * e), l = Math.hypot(u, v, w) || 1; g.nor.push(u / l, v / l, w / l);
        }
        const ci = ombre ? pr.attributes.COLOR_1 ?? pr.attributes.COLOR_0 : undefined; if (ci !== undefined) { const C = glb.read(ci), w = C.length / c; g.ao = Array.from({ length: c }, (_, k) => C[k * w]!); }
        groups.push(orient(g));
      }
      out.set(n.name.replace(/\.\d+$/, ''), { groups, pivot });
    }
    for (const c of n.children ?? []) walk(c, m);
  };
  for (const r of j.scenes[j.scene ?? 0]!.nodes) walk(r, id);
  return out;
}
/** Le châssis d'origine porte un moteur simplifié : il reste vu de dessous, capot fermé, et cède la place à la vraie mécanique. */
const MOTEUR_PEINT: [Vec3, Vec3] = [[-0.5, 0.5, 1.09], [0.5, 1.1, 1.98]];
/** Détache d'une pièce les triangles entièrement contenus dans une boîte. */
function separer(p: Piece, [a, b]: [Vec3, Vec3]): [Piece, Piece] {
  const tri = (g: Grp, dans: boolean): Grp => { const o: Grp = { mat: g.mat, pos: [], nor: [], uv: [], idx: [] }, vu = new Map<number, number>(); for (let t = 0; t < g.idx.length; t += 3) { const v = [g.idx[t]!, g.idx[t + 1]!, g.idx[t + 2]!]; if ((g.mat !== 'ocre' && v.every((i) => a.every((lo, k) => { const c = g.pos[i * 3 + k]! + p.pivot[k]!; return c >= (k === 1 && g.mat === 'noir' ? 0.57 : lo) && c <= b[k]!; }))) !== dans) continue; // ni les longerons ni les amortisseurs
    for (const i of v) { let n = vu.get(i); if (n === undefined) { n = o.pos.length / 3; vu.set(i, n); o.pos.push(g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!); o.nor.push(g.nor[i * 3]!, g.nor[i * 3 + 1]!, g.nor[i * 3 + 2]!); if (g.uv.length) o.uv.push(g.uv[i * 2]!, g.uv[i * 2 + 1]!); } o.idx.push(n); } } return o; };
  return [false, true].map((d) => ({ pivot: p.pivot, groups: p.groups.map((g) => tri(g, d)).filter((g) => g.idx.length) })) as [Piece, Piece];
}
/** Bibliothèque commune : GLB quand ils existent, sinon repli géométrique pièce par pièce. */
const FICHIERS = ['vehicules', 'remorques', 'mobilier', 'personnages'] as const;
export class Library {
  private all = new Map<string, Piece>(); private made = new Map<string, Piece | null>(); readonly missing = new Set<string>(); files: Record<string, number> = {};
  constructor(private fallback: (name: string) => Piece | null) {}
  private static lus: { base: string; p: Promise<(Map<string, Piece> | null)[]> } | null = null;
  /** Lit les fichiers d'avance, pendant que le monde se prépare ; `load` les reprend. Un fichier à la fois sur le fil principal. */
  static devancer(base: string) { const p = Promise.all(FICHIERS.map(async (n) => { const g = await loadGlb(`${base}${n}.glb`); return g && piecesOf(g); })); p.catch(() => {}); this.lus = { base, p }; return p; }
  static async load(base: string, fallback: (name: string) => Piece | null): Promise<Library> {
    const l = new Library(fallback), d = this.lus; this.lus = null; const got = await (d?.base === base ? d.p : (this.devancer(base)));
    this.lus = null; got.forEach((p, i) => { if (!p) return; l.files[FICHIERS[i]!] = p.size; for (const [k, v] of p) l.all.set(k, v); });
    const q = l.all.get('chassis'); if (q) { const [reste, bloc] = separer(q, MOTEUR_PEINT); if (bloc.groups.length) { l.all.set('chassis', reste); l.all.set('moteur_ferme', bloc); } }
    return l;
  }
  has(name: string) { return this.all.has(name); }
  get(name: string): Piece | null {
    const p = this.all.get(name); if (p) return p;
    let q = this.made.get(name); if (q === undefined) { this.missing.add(name); this.made.set(name, q = this.fallback(name)); } return q;
  }
}
