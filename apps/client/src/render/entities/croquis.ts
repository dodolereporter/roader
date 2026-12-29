/** Feuille de croquis : un vrai papier, crème et plié en quatre, dont le dessin vient du serveur quand on l'a sous les yeux. */
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { FeuilleDessinee, ItemEnt } from '@roader/content';
import type { Prises } from './prises.ts';

/** Branché par le jeu : demande le dessin au serveur ; `null` s'il n'est pas à cette personne de le lire, ou pas encore. */
export const croquis: { lire: ((i: ItemEnt) => Promise<FeuilleDessinee | null>) | null; lisible: (i: ItemEnt) => boolean } = { lire: null, lisible: () => false };
/** Les mains la tiennent par les côtés, un peu sous le milieu. */ export const PRISES_FEUILLE: Prises = { g: [-0.148, 0.002, -0.045], d: [0.148, 0.002, -0.045] };
/** Une feuille, et non l'objet dont elle emprunte la place dans la base. */ export const estFeuille = (i: ItemEnt) => !!i.fret?.feuille;
/** Part du bas de l'écran prise par les mots ou les boutons d'action : la feuille se tient au-dessus. */
let bas = 0.12, mesure = 0; export function basLibre(): number { const t = performance.now(); if (t < mesure) return bas; mesure = t + 250; const b = document.querySelector('.hints > div')?.getBoundingClientRect(); if (b?.height && innerHeight) bas = Math.min(0.5, Math.max(0.08, 1 - (b.top - 8) / innerHeight)); return bas; }
const LX = 0.3, LZ = 0.2, NX = 12, NZ = 8, PAPIER = [208, 194, 160] as const, MINE = [30, 29, 34] as const;

async function deplier(f: FeuilleDessinee): Promise<Uint8Array> {
  const z = Uint8Array.from(atob(f.encre), (c) => c.charCodeAt(0)), p = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), n = f.w * f.h; if (p.length !== n / 2) throw new Error('dessin incomplet'); const o = new Uint8Array(n); for (let i = 0; i < p.length; i++) { o[i * 2] = (p[i]! & 15) * 17; o[i * 2 + 1] = (p[i]! >> 4) * 17; } return o;
}
/** Papier : grain, plis en croix, bords un peu jaunis, puis l'encre. Première ligne en bas, comme la texture. */
function* peindre(w: number, h: number, encre: Uint8Array | null): Generator<void, Uint8Array> {
  const o = new Uint8Array(w * h * 4); let g = 7; for (let y = 0; y < h; y++) { if (y % 60 === 59) yield; for (let x = 0; x < w; x++) {
    g = Math.imul(g, 1103515245) + 12345 | 0; const grain = ((g >>> 16) % 9 - 4) / 255, b = Math.min(x / w, 1 - x / w, (y / h) * 0.67, (1 - y / h) * 0.67), px = Math.abs(x - w / 2) / w * 900, py = Math.abs(y - h / 2) / h * 600, pli = 0.1 * Math.max(0, 1 - Math.min(px, py) / 2.4) - 0.035 * Math.max(0, 1 - Math.abs(Math.min(px, py) - 4) / 3), s = 1 + grain - pli - 0.14 * Math.max(0, 1 - b / 0.035), v = encre ? 1 - encre[(h - 1 - y) * w + x]! / 255 : 1, e = 1 - v * v * Math.sqrt(v) /* trait appuyé : il se lit encore réduit au tiers */, i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) o[i + c] = Math.max(0, Math.min(255, (PAPIER[c]! * s) * (1 - e) + MINE[c]! * e)); o[i + 3] = 255;
  } } return o;
}
const vite = (w: number, h: number) => { const g = peindre(w, h, null); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
/** Une tranche par image : un dessin qui arrive ne coûte jamais une image. */
const doux = async (w: number, h: number, encre: Uint8Array) => { const g = peindre(w, h, encre); let r = g.next(); while (!r.done) { await new Promise((ok) => setTimeout(ok, 12)); r = g.next(); } return r.value; };
/** Le même dessin sert à toutes les vues d'un objet, et survit au passage de main en main. */
export class FeuilleVue {
  readonly mesh: Mesh; private mat: PBRMaterial; private tex: RawTexture; private etat: 0 | 1 | 2 = 0; private quand = 0; private mort = false;
  constructor(private scene: Scene, nom: string) {
    const v = new VertexData(), p: number[] = [], u: number[] = [], t: number[] = [], n: number[] = []; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const a = i / NX, b = j / NZ, x = a - 0.5, z = b - 0.5; p.push(x * LX, 0.003 + 0.02 * x * x * 4 * (0.4 + b) + 0.006 * z * z * 4, z * LZ); u.push(a, b); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; t.push(a, a + 1, b, a + 1, b + 1, b); } VertexData.ComputeNormals(p, t, n); if (n[1]! < 0) for (let i = 0; i < n.length; i++) n[i] = -n[i]!; v.positions = p; v.indices = t; v.normals = n; v.uvs = u;
    this.mesh = new Mesh(nom, scene); v.applyToMesh(this.mesh); this.mesh.receiveShadows = true; this.tex = this.texture(150, 100); this.mat = new PBRMaterial(nom, scene); this.mat.metallic = 0; this.mat.roughness = 0.9; this.mat.backFaceCulling = false; this.mat.twoSidedLighting = true; this.mat.maxSimultaneousLights = 5; this.mat.albedoTexture = this.mat.emissiveTexture = this.tex; this.mat.emissiveColor.set(0, 0, 0); this.mesh.material = this.mat; this.mesh.onDisposeObservable.add(() => { this.mort = true; this.mat.dispose(); this.tex.dispose(); });
  }
  private texture(w: number, h: number, image = vite(w, h)) { const t = RawTexture.CreateRGBATexture(image, w, h, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 8; t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t; }
  /** `jour` de 0 à 1 : la nuit, le papier garde de quoi se lire à la lueur du ciel. Rend vrai quand le dessin vient d'arriver. */
  tick(i: ItemEnt, dist: number, jour: number, pret: () => void) {
    const n = (1 - jour) * 0.03; this.mat.emissiveColor.set(n, n * 0.94, n * 0.8); if (this.etat || dist > 5.5 || performance.now() < this.quand || !croquis.lire || !croquis.lisible(i)) return; this.etat = 1;
    void croquis.lire(i).then(async (f) => { if (!f || this.mort) { this.etat = 0; this.quand = performance.now() + 3000; return; } const image = await doux(f.w, f.h, await deplier(f)); if (this.mort) return; const t = this.texture(f.w, f.h, image); this.tex.dispose(); this.tex = t; this.mat.albedoTexture = this.mat.emissiveTexture = t; this.etat = 2; pret(); }).catch((e: Error) => { console.error('Croquis illisible', e); this.etat = 0; this.quand = performance.now() + 5000; });
  }
  get lu() { return this.etat === 2; }
}
