/** Pont élévateur : colonnes fixes, plateau qui monte, rampes qui se relèvent en butée, câbles et béquille. Modèle : garage/pont.glb. */
import { PONT, suiviPonts, type Pont } from '@roader/world';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import { loadGlb, type Glb } from '../entities/models.ts';
import { Builder, hex, type Skin } from './build.ts';
import { Guidage } from './guidage.ts';
import type { Air } from './air.ts';

const S = (c: [number, number, number], r: number, m = 0, g = 0): Skin => ({ l: -1, c, r, m, g });
/** Matières du modèle : neuve, puis telle qu'elle apparaît là où l'usure (canal vert du modèle) a mordu. */
const M: Record<string, [Skin, Skin]> = {
  peinture: [S(hex('#2c5a72'), 0.42), S([0.2, 0.19, 0.18], 0.5, 0.75)], jaune: [S(hex('#d9a219'), 0.5), S([0.2, 0.185, 0.165], 0.55, 0.7)], noir: [S([0.022, 0.022, 0.024], 0.55), S([0.17, 0.165, 0.16], 0.55, 0.7)],
  tole: [S([0.17, 0.172, 0.175], 0.58, 0.72), S([0.42, 0.42, 0.42], 0.34, 0.92)], acier: [S([0.32, 0.325, 0.33], 0.42, 0.85), S([0.2, 0.12, 0.07], 0.8, 0.3)], chrome: [S([0.62, 0.62, 0.62], 0.14, 0.97), S([0.4, 0.4, 0.4], 0.3, 0.9)], cable: [S([0.2, 0.2, 0.2], 0.5, 0.8), S([0.1, 0.085, 0.07], 0.7, 0.4)],
  caoutchouc: [S([0.02, 0.02, 0.021], 0.88), S([0.06, 0.057, 0.052], 0.95)], email: [S([0.66, 0.65, 0.6], 0.35), S([0.35, 0.33, 0.29], 0.6)], rouge: [S(hex('#b3261e'), 0.35), S(hex('#6d2a22'), 0.6)], vert: [S(hex('#2f7a45'), 0.35), S(hex('#2c4d35'), 0.6)], lampe: [S([1, 0.62, 0.25], 0.4, 0, 0.7), S([1, 0.62, 0.25], 0.4, 0, 0.7)],
};
interface Lot { b: Builder; pivot: [number, number, number] }
/** Maillage d'un nœud, dans le repère du jeu, avec ombre de contact (rouge) et usure (vert) portées par les sommets. */
function lot(g: Glb, nom: string): Lot | null {
  const n = g.json.nodes.find((q) => q.name === nom); if (n?.mesh === undefined) return null; const b = new Builder(), t = n.translation ?? [0, 0, 0];
  for (const p of g.json.meshes[n.mesh]!.primitives) {
    const P = g.read(p.attributes.POSITION!), N = g.read(p.attributes.NORMAL!), ci = /* l'export de Blender place une couleur blanche avant la nôtre */ p.attributes.COLOR_1 ?? p.attributes.COLOR_0, C = ci !== undefined ? g.read(ci) : null, k = C ? C.length / (P.length / 3) : 0, I = g.read(p.indices!), [neuf, use] = M[(g.json.materials?.[p.material ?? 0]?.name ?? 'acier').replace(/\.\d+$/, '')] ?? M.acier!, o = b.pos.length / 3;
    for (let i = 0; i < P.length / 3; i++) {
      const a = C ? C[i * k]! : 1, u = C ? C[i * k + 1]! : 0, mix = (x: number, y: number) => x + (y - x) * u; b.pos.push(P[i * 3]!, P[i * 3 + 1]!, -P[i * 3 + 2]!); b.nor.push(N[i * 3]!, N[i * 3 + 1]!, -N[i * 3 + 2]!); b.uv.push(P[i * 3]!, P[i * 3 + 2]!);
      for (let j = 0; j < 3; j++) b.tint.push(mix(neuf.c[j]!, use.c[j]!) * a); b.data.push(-1, mix(neuf.r!, use.r!), mix(neuf.m!, use.m!), neuf.g!);
    }
    // sens des triangles d'après les normales, comme Builder.piece
    for (let i = 0; i < I.length; i += 3) { const [e, f, h] = [I[i]! + o, I[i + 1]! + o, I[i + 2]! + o], q = (j: number, a: number) => b.pos[j * 3 + a]!, U = [0, 1, 2].map((a) => q(f, a) - q(e, a)), V = [0, 1, 2].map((a) => q(h, a) - q(e, a)); let d = 0; for (const v of [e, f, h]) d += (U[1]! * V[2]! - U[2]! * V[1]!) * b.nor[v * 3]! + (U[2]! * V[0]! - U[0]! * V[2]!) * b.nor[v * 3 + 1]! + (U[0]! * V[1]! - U[1]! * V[0]!) * b.nor[v * 3 + 2]!; if (d > 0) b.idx.push(e, f, h); else b.idx.push(e, h, f); }
  }
  return { b, pivot: [t[0]!, t[1]!, -t[2]!] };
}
/** Version de secours, si le modèle manque : mêmes cotes, sans détail. */
function secours(nom: string): Lot | null {
  const b = new Builder(), m = (PONT.int + PONT.ext) / 2, l = PONT.ext - PONT.int, p = M.peinture![0], t = M.tole![0], y = M.jaune![0]; let pivot: Lot['pivot'] = [0, 0, 0];
  if (nom === 'colonnes') for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * PONT.px, 0, z * PONT.pz, PONT.pc * 2, PONT.ph, PONT.pc * 2, p);
  else if (nom === 'boitier') b.box(PONT.cx, PONT.cy - 0.26, PONT.cz, 0.16, 0.52, 0.34, M.email![0]);
  else if (nom === 'plateau') { for (const x of [-1, 1]) b.box(x * m, 0.015, 0, l, PONT.bas - 0.015, PONT.len, t); for (const z of [-1, 1]) b.box(0, 0.015, z * PONT.pz, 2 * (PONT.px - PONT.pc) - 0.02, PONT.bas - 0.021, 0.2, p); }
  else if (/^rampe/.test(nom)) { const s = nom === 'rampe_avant' ? 1 : -1; pivot = [0, PONT.bas - 0.012, s * PONT.len / 2]; for (const x of [-1, 1]) b.poly([[x * m - l / 2, 0.01, 0], [x * m + l / 2, 0.01, 0], [x * m + l / 2, -PONT.bas + 0.022, s * PONT.rampe], [x * m - l / 2, -PONT.bas + 0.022, s * PONT.rampe]], [0, 1, s * 0.15], y); }
  else if (nom === 'cable') b.tube([0, 0, 0], [0, 1, 0], 0.006, 0.006, 6, M.cable![0]); else return null;
  return { b, pivot };
}
/** Un maillage et ses versions lointaines, que Babylon ne jette pas avec lui. */
const jeter = (m: Mesh) => { for (const q of [...m.getLODLevels()]) { if (q.mesh) { m.removeLODLevel(q.mesh); q.mesh.dispose(); } } m.dispose(); };
interface Vue { racine: TransformNode; mobile: TransformNode; rampes: Mesh[]; cables: Mesh[]; cric: Mesh | null; h: number }
export class PontVue {
  meshes: Mesh[] = []; private vues = new Map<string, Vue>(); private version = suiviPonts.version; private sol: Guidage | null = null; private ponts = new Map<string, Pont>();
  /** le décor inscrit ou retire ces maillages de ses ombres */ surOmbre: ((m: Mesh, on: boolean) => void) | null = null;
  private constructor(private scene: Scene, private mat: PBRMaterial, private lire: (n: string) => Lot | null, /** versions allégées, de la plus proche à la plus lointaine */ private loin: { d: number; g: Glb }[] = []) {}
  static async create(scene: Scene, mat: PBRMaterial, ponts: Pont[], air?: Air, /** petite carte graphique : on part du modèle allégé */ leger = false): Promise<PontVue> {
    const [g, n1, n2] = await Promise.all((leger ? ['pont.n1', 'pont.n2', ''] : ['pont', 'pont.n1', 'pont.n2']).map((n) => (n ? loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/garage/${n}.glb`) : null))); if (!g) console.warn('garage/pont.glb manquant : pont élévateur simplifié');
    const o = new PontVue(scene, mat, (n) => (g ? lot(g, n) : secours(n)), g ? [{ d: leger ? 11 : 8, g: n1 }, { d: leger ? 45 : 26, g: n2 }].filter((q): q is { d: number; g: Glb } => !!q.g) : []); if (air) o.sol = new Guidage(scene, air); for (const p of ponts) o.vues.set(p.id, o.batir(p, scene, mat, o.lire)); return o;
  }
  /** Ponts de la région : un garage qui s'approche reçoit le sien, un garage quitté rend sa mémoire. */
  suivre(ponts: Pont[]) {
    if (this.version === suiviPonts.version) return; this.version = suiviPonts.version;
    for (const [id, v] of this.vues) if (!ponts.some((p) => p.id === id)) { for (const m of v.racine.getChildMeshes() as Mesh[]) { this.surOmbre?.(m, false); this.meshes.splice(this.meshes.indexOf(m), 1); jeter(m); } v.racine.dispose(); this.vues.delete(id); this.ponts.delete(id); this.sol?.oublier(id); }
    for (const p of ponts) if (!this.vues.has(p.id)) { const n = this.meshes.length; this.vues.set(p.id, this.batir(p, this.scene, this.mat, this.lire)); for (const m of this.meshes.slice(n)) this.surOmbre?.(m, true); }
  }
  private batir(p: Pont, scene: Scene, mat: PBRMaterial, lire: (n: string) => Lot | null): Vue {
    this.ponts.set(p.id, p); const racine = new TransformNode('pont ' + p.id, scene), mobile = new TransformNode('plateau ' + p.id, scene); racine.position.set(p.x, p.y, p.z); racine.rotation.y = p.yaw; mobile.parent = racine;
    const poser = (nom: string, sur: TransformNode, what?: string) => { const l = lire(nom); if (!l) return null; const m = l.b.mesh(`pont ${nom}`, scene, mat); m.parent = sur; m.position.set(...l.pivot); for (const q of this.loin) { const k = lot(q.g, nom); if (k) m.addLODLevel(q.d, k.b.mesh(`pont ${nom} loin`, scene, mat)); } m.addLODLevel(160, null); if (what) m.metadata = { pick: { t: 'lieu', what } }; this.meshes.push(m); return m; };
    poser('colonnes', racine, 'pont-colonne'); poser('boitier', racine, 'pont'); poser('plateau', mobile); const rampes = ['rampe_avant', 'rampe_arriere'].map((n) => poser(n, mobile)!), cric = poser('cric', mobile), cables: Mesh[] = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = poser('cable', racine)!; c.position.set(x * (PONT.px - 0.045), 0, z * PONT.pz); cables.push(c); }
    cric?.setEnabled(false); const v: Vue = { racine, mobile, rampes, cables, cric, h: -1 }; this.placer(v, 0); return v;
  }
  /** Hauteur du plateau, et place de la roue jockey à soutenir (repère du pont), s'il y en a une. */
  set(id: string, h: number, bequille: number | null) { const v = this.vues.get(id); if (!v) return; if (this.sol) this.sol.suivre(this.ponts.get(id)!); if (v.h !== h) this.placer(v, h); const on = bequille !== null && Math.abs(bequille) < PONT.len / 2 - 0.2 && h > 0.06; if (v.cric && v.cric.isEnabled() !== on) v.cric.setEnabled(on); if (on && v.cric) v.cric.position.z = bequille!; }
  private placer(v: Vue, h: number) {
    v.h = h; v.mobile.position.y = h; const bas = PONT.bas - 0.02, haut = PONT.ph - 0.08; for (const c of v.cables) { c.position.y = h + bas; c.scaling.y = Math.max(0.05, haut - h - bas); }
    // les rampes quittent le sol avec le plateau, puis se redressent en butée de roue sur les trente premiers centimètres
    const k = Math.min(1, Math.max(0, h / 0.3)), a = k * k * (3 - 2 * k) * 1.05; v.rampes[0]!.rotation.x = -a; v.rampes[1]!.rotation.x = a;
  }
  dispose() { this.sol?.dispose(); for (const m of this.meshes) jeter(m); for (const v of this.vues.values()) { v.mobile.dispose(); v.racine.dispose(); } }
}
