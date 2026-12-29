/**
 * Végétation : arbres et buissons modelés près de l'œil, leur version allégée ensuite, leur photo au loin ; herbe et rochers.
 *
 * Contrat d'un arbre, six réels : x, y, z, taille, lacet, genre.
 *   genre 0 sapin, 1 feuillu, 2 buisson : l'espèce est choisie ici, par bosquets ;
 *   genre 10 + rang dans ESPECES (voir genreDe) : l'espèce est imposée, pour un semis par biome.
 *   taille 1 = hauteur de référence HAUTEUR du genre, identique aux collisions des troncs.
 * Un arbre passe d'un niveau à l'autre par un fondu tramé : les deux versions se partagent les points de l'image, sans trou ni saut.
 */
import { debit } from '../debit.ts';
import { FLATS, TREE_CELL, vnoise } from '@roader/world';
import { rayonRocher } from '@roader/world/gen';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Constants } from '@babylonjs/core/Engines/constants';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShadowDepthWrapper } from '@babylonjs/core/Materials/shadowDepthWrapper';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Glb, loadGlb } from '../entities/models.ts';
import { type Air, WORLD_LAYER, worldMaterial } from './air.ts';
import { depuisRepere } from './repere.ts';
import { SHELTERS_MAX } from './glsl.ts';
import { visible } from '../batiments/groupes.ts';
import type { Pool } from './pool.ts';
import type { Req } from './sol.ts';
import { envoyerDemi, type MoteurGL } from './reduire.ts';

/** Hauteur en mètres d'un arbre de taille 1 : sapin, feuillu, buisson. */
export const HAUTEUR = [13.2, 9.3, 1.7] as const;
type Fichier = 'coniferes' | 'feuillus' | 'sol' | 'divers';
interface Modele { nom: string; f: Fichier; /** hauteur du modèle */ h: number; genre: 0 | 1 | 2; /** élargissement du houppier */ l: number; /** modèle qui porte l'ombre */ o: string; /** nœud du GLB, sans le niveau */ n: string }
const M = (nom: string, f: Fichier, h: number, genre: 0 | 1 | 2, l: number, o = nom, n = nom): Modele => ({ nom, f, h, genre, l, o, n });
const MODELES: Modele[] = [
  M('epicea_a', 'coniferes', 19.2, 0, 1.5), M('epicea_b', 'coniferes', 15.2, 0, 1.25, 'epicea_a'), M('epicea_c', 'coniferes', 22.2, 0, 1.6, 'epicea_a'), M('pin_a', 'coniferes', 15.9, 0, 1.1), M('cypres_a', 'coniferes', 11.3, 0, 1),
  M('hetre_a', 'feuillus', 17.5, 1, 1.15), M('hetre_b', 'feuillus', 14.8, 1, 1.1, 'hetre_a'), M('chene_a', 'feuillus', 13.9, 1, 1), M('chene_b', 'feuillus', 11.7, 1, 1, 'chene_a'), M('platane_a', 'feuillus', 17.1, 1, 1.1, 'chene_a'),
  M('buisson_noisetier_a', 'sol', 2.2, 2, 1.1), M('buisson_saule_a', 'sol', 1.7, 2, 1.1, 'buisson_noisetier_a'), M('buisson_cornouiller_a', 'sol', 1.5, 2, 1.1, 'buisson_noisetier_a'), M('buisson_buis_a', 'sol', 1.15, 2, 1.1, 'buisson_noisetier_a'),
  M('pin_b', 'coniferes', 12.8, 0, 1.05, 'pin_a'), M('pin_c', 'coniferes', 18.4, 0, 1.15, 'pin_a'), M('cypres_b', 'coniferes', 8.7, 0, 1, 'cypres_a'), M('cypres_c', 'coniferes', 13.8, 0, 1, 'cypres_a'),
  M('hetre_c', 'feuillus', 21.4, 1, 1.2, 'hetre_a'), M('chene_c', 'feuillus', 15.7, 1, 1, 'chene_a'), M('platane_b', 'feuillus', 14.3, 1, 1.05, 'chene_a'), M('platane_c', 'feuillus', 18.7, 1, 1.1, 'chene_a'),
  M('epicea_jeune_a', 'coniferes', 4.4, 0, 1.05, 'epicea_a', 'epicea_jeune'), M('pin_jeune_a', 'coniferes', 4.8, 0, 1.05, 'pin_jeune_a', 'pin_jeune'), M('hetre_jeune_a', 'feuillus', 5.9, 1, 1, 'hetre_a', 'hetre_jeune'), M('chene_jeune_a', 'feuillus', 5.1, 1, 1, 'chene_a', 'chene_jeune'),
  M('acacia_a', 'divers', 7.1, 1, 1), M('acacia_b', 'divers', 8.1, 1, 1, 'acacia_a'), M('acacia_c', 'divers', 5.6, 1, 1, 'acacia_a'),
  M('palmier_a', 'divers', 11.3, 0, 1), M('palmier_b', 'divers', 8.6, 0, 1, 'palmier_a'), M('palmier_c', 'divers', 14.1, 0, 1, 'palmier_a'),
  M('mort_a', 'divers', 8.3, 0, 1), M('mort_b', 'divers', 6.3, 0, 1, 'mort_a'), M('mort_c', 'divers', 9.2, 0, 1, 'mort_a'),
  M('pinparasol_a', 'coniferes', 13.6, 0, 1), M('pinparasol_b', 'coniferes', 11.0, 0, 1, 'pinparasol_a'), M('pinparasol_c', 'coniferes', 16.0, 0, 1, 'pinparasol_a'),
  M('olivier_a', 'divers', 5.7, 1, 1), M('olivier_b', 'divers', 4.7, 1, 1, 'olivier_a'), M('olivier_c', 'divers', 6.7, 1, 1, 'olivier_a'),
  M('bouleau_a', 'divers', 13.5, 1, 1), M('bouleau_b', 'divers', 10.5, 1, 1, 'bouleau_a'), M('bouleau_c', 'divers', 15.8, 1, 1, 'bouleau_a'),
  M('meleze_a', 'divers', 18.2, 0, 1), M('meleze_b', 'divers', 14.1, 0, 1, 'meleze_a'), M('meleze_c', 'divers', 21.1, 0, 1, 'meleze_a'),
  M('saule_a', 'divers', 9.6, 1, 1), M('saule_b', 'divers', 8.0, 1, 1, 'saule_a'),
  M('peuplier_a', 'divers', 21.6, 1, 1), M('peuplier_b', 'divers', 17.5, 1, 1, 'peuplier_a'), M('peuplier_c', 'divers', 17.7, 1, 1, 'peuplier_a'),
  M('fruitier_a', 'divers', 5.0, 1, 1), M('fruitier_b', 'divers', 4.5, 1, 1, 'fruitier_a'),
  M('cactus_a', 'divers', 2.4, 2, 1), M('cactus_b', 'divers', 1.3, 2, 1, 'cactus_a'), M('cactus_c', 'divers', 1.7, 2, 1, 'cactus_a'),
  M('genevrier_a', 'divers', 2.2, 2, 1), M('genevrier_b', 'divers', 1.2, 2, 1, 'genevrier_a'),
  M('garrigue_a', 'divers', 0.7, 2, 1), M('garrigue_b', 'divers', 0.5, 2, 1, 'garrigue_a'),
  M('roseau_a', 'divers', 2.2, 2, 1), M('roseau_b', 'divers', 1.7, 2, 1, 'roseau_a'),
  M('vigne_a', 'divers', 1.5, 2, 1), M('vigne_b', 'divers', 1.4, 2, 1, 'vigne_a')];
/** Espèces qu'un semis par biome peut imposer. */
export const ESPECES = ['epicea', 'pin', 'cypres', 'hetre', 'chene', 'platane', 'buisson_noisetier', 'buisson_saule', 'buisson_cornouiller', 'buisson_buis', 'epicea_jeune', 'pin_jeune', 'hetre_jeune', 'chene_jeune', 'acacia', 'palmier', 'mort', 'pinparasol', 'olivier', 'bouleau', 'meleze', 'saule', 'peuplier', 'fruitier', 'cactus', 'genevrier', 'garrigue', 'roseau', 'vigne'] as const;
export type Espece = (typeof ESPECES)[number];
export const genreDe = (e: Espece) => 10 + ESPECES.indexOf(e);
const RANG = new Map(MODELES.map((m, i) => [m.nom, i])), VARIANTES = ESPECES.map((e) => MODELES.flatMap((m, i) => (m.nom.slice(0, -2) === e ? [i] : [])));
const hasard = (v: number) => (v * 7.31) % 1;
function modeleDe(d: Float32Array, i: number): number {
  const g = d[i + 5]!, h = hasard(d[i + 4]!), v = (h * 13.7) % 1, tire = (e: Espece) => { const l = VARIANTES[ESPECES.indexOf(e)]!; return l[Math.floor(v * l.length)]!; };
  if (g >= 10) return tire(ESPECES[g - 10] ?? 'epicea');
  if (g === 2) return tire(ESPECES[6 + Math.floor(h * 3.999)]!);
  const p = vnoise(d[i]! / 150, d[i + 2]! / 150, 31); return g === 1 ? tire(h < p * 1.5 - 0.25 ? 'hetre' : 'chene') : tire(h < p * 2.2 - 1.05 ? 'pin' : 'epicea');
}
/** Herbes : nom, échelle, part du tirage. Les plus hautes et les fleurs poussent par taches. */
const HERBES: [string, number][] = [['herbe_verte_a', 1.75], ['herbe_verte_b', 1.95], ['herbe_haute_a', 0.95], ['herbe_haute_b', 1.1], ['herbe_seche_a', 1.5], ['fleurs_violettes_a', 1.05], ['fleurs_claires_a', 1.0], ['fougere_a', 1.15]];
function herbeDe(x: number, z: number, r: number): number {
  const a = vnoise(x / 19, z / 19, 41), b = vnoise(x / 9 + 7, z / 9, 42);
  if (b > 0.7 && r < 0.42) return a > 0.5 ? 5 : 6;
  if (r > 0.965) return 7;
  if (a > 0.52 && r < 0.1 + (a - 0.52) * 2) return r * 57 % 1 < 0.55 ? 2 : 3;
  return r > 0.92 ? 4 : r * 31 % 1 < 0.7 ? 0 : 1;
}
/** `uCell.w` : bords nets, sans lissage par échantillons ; un réglage plutôt qu'un second programme, à compiler au premier changement de niveau. */
/** Contour des feuilles : la couverture calculée par glsl.ts avant tout effacement remplace celle, tardive, du greffon commun. */
class Contour extends MaterialPluginBase {
  constructor(m: PBRMaterial) { super(m, 'RoaderContour', 130, { RW_CONTOUR: true }); this._enable(true); }
  override getClassName() { return 'RoaderContour'; }
  override prepareDefines(d: Record<string, unknown>) { d['RW_CONTOUR'] = true; }
  override getCustomCode(type: string): { [k: string]: string } | null { return type === 'fragment' ? { CUSTOM_FRAGMENT_MAIN_END: 'if(uCell.w>.5&&gCouv<.5) discard;\ngl_FragColor.a=gCouv;\n' } : null; }
}
/** Ombre des feuillages : le seuil de l'image, moins ce qui tombe dans un véhicule. Babylon y ajoute lui-même le calcul de profondeur. */
const OMBRE_VERT = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
#include<instancesDeclaration>
uniform mat4 viewProjection; varying vec2 vT; varying vec3 vP;
void main(){
#include<instancesVertex>
vec4 worldPos=finalWorld*vec4(position,1.); vec3 vNormalW=normalize(mat3(finalWorld)*normal); vT=uv; vP=worldPos.xyz;
#define SHADOWDEPTH_NORMALBIAS
gl_Position=viewProjection*worldPos;
}`, OMBRE_FRAG = `precision highp float; varying vec2 vT; varying vec3 vP; uniform sampler2D tex; uniform float seuil; uniform mat4 uShelter[${SHELTERS_MAX}];
void main(){ float alpha=texture2D(tex,vT).a; if(alpha<seuil) discard;
for(int i=0;i<${SHELTERS_MAX};i++){ vec3 q=abs((uShelter[i]*vec4(vP,1.)).xyz); if(max(q.x,max(q.y,q.z))<1.02) discard; }
gl_FragColor=vec4(1.);
}`;
/** Calque vide : ces maillages ne se voient d'aucune caméra, seule la carte d'ombre les dessine. */
const OMBRE = 0;

const CH = 4, CHM = TREE_CELL * CH, GR = 16;
const flatsGrass = FLATS.map((f): [number, number, number] => [f.x, f.z, f.id === 'quai' || f.id === 'est' ? f.r - 6 : f.r - 14]), flatsRock = FLATS.map((f): [number, number, number] => [f.x, f.z, f.r + 4]);
type Chunk = { x: number; z: number; d: Float32Array | null; m: Uint8Array | null; mesh: Mesh | null; part?: number; demande?: boolean; /** bloc remplacé, à l'écran tant que `mesh` ne sait pas se dessiner */ avant?: Mesh | null; voit?: (m: Mesh) => boolean };
type Photo = { l: number; h: number; vues: [number, number, number, number][] };
interface Forme { feuilles: Mesh; ecorce: Mesh | null; /** nœud du GLB déjà lu */ lu: boolean; f: Fichier | 'lointains'; noeud: string; code: number }

/** Matrices d'instances écrites sur place, sans tableau intermédiaire. */
class Poses {
  a = new Float32Array(4096); n = 0;
  mettre(x: number, y: number, z: number, s: number, yaw: number, sy: number) { let a = this.a; const o = this.n++ * 16; if (o + 16 > a.length) { const v = a; a = this.a = new Float32Array(v.length * 2); a.set(v); } const c = Math.cos(yaw), n = Math.sin(yaw); a[o] = c * s; a[o + 2] = -n * s; a[o + 5] = sy; a[o + 8] = n * s; a[o + 10] = c * s; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; }
}
export class Vegetation {
  casters: Mesh[] = []; ready = false; private chunks = new Map<string, Chunk>(); private grass = new Map<string, { d: Float32Array; e: Uint8Array } | null>(); private rocks = new Map<string, Float32Array | null>();
  private proche: Forme[]; private moyen: Forme[]; private ombreM: (Forme | null)[]; private ombreL: (Forme | null)[]; private herbeP: Forme[]; private herbeM: Forme[]; private stones: Mesh[] = [];
  private mats: Record<Fichier | 'ecorces' | 'lointains', PBRMaterial>; private ombres = {} as Record<Fichier | 'lointains', PBRMaterial>; private fonds = {} as Record<Fichier | 'lointains', ShaderMaterial>; private boites = Array.from({ length: SHELTERS_MAX }, () => new Matrix()); private glb = new Map<string, Glb>(); private photos: (Photo | null)[] = []; private urls: string[] = []; private mort = false; private demi: boolean; private fin = false;
  private at = [1e9, 0, 1e9]; private gAt = [1e9, 1e9]; private rAt = [1e9, 1e9]; private dirty = false; private gDirty = false; private rDirty = false; private eye = [0, 0, 0];
  /** fin du modèle fin, fin du modèle léger, portée de l'herbe, fin de l'herbe fine, portée des photos, des ombres détaillées, des rochers */
  /** Part des arbres à semer selon la distance du bloc ; tout, partout, par défaut. */
  partDe: (d: number) => number = () => 1;
  /** Blocs semés et attendus à moins de `r` mètres. */
  avancement(r: number): [number, number] { let f = 0, t = 0; for (const c of this.chunks.values()) if (this.gap(c.x, c.z) < r) { t++; if (c.d && (c.part ?? 1) === 1) f++; } return [f + (this.ready ? 4 : 0), t + 4]; }
  private Rn = 21; private R = 95; private G = 130; private Gn = 10; private range = 2600; private Ro = 30; private RR = 150; /** fin du rocher détaillé, par mètre de taille : un petit caillou n'en a besoin que de tout près ; au-delà, les deux modèles se confondent */ private Rr = 8;
  constructor(private scene: Scene, private air: Air, private pool: Pool, q: Quality) {
    this.demi = q !== 'haut'; const mat = (nom: string, mode: 'FOLIAGE' | 'BILLBOARD', test: boolean) => { const m = worldMaterial(nom, scene, air, mode); if (test) { m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST; m.backFaceCulling = false; new Contour(m); } return m; };
    this.mats = { coniferes: mat('coniferes', 'FOLIAGE', true), feuillus: mat('feuillus', 'FOLIAGE', true), sol: mat('plantes', 'FOLIAGE', true), divers: mat('divers', 'FOLIAGE', true), ecorces: mat('ecorces', 'FOLIAGE', false), lointains: mat('foret', 'BILLBOARD', true) };
    for (const k of ['coniferes', 'feuillus', 'sol', 'divers', 'lointains'] as const) { const m = new PBRMaterial('ombre ' + k, scene, true); m.backFaceCulling = false; this.ombres[k] = m;
      const f = new ShaderMaterial('ombre ' + k, scene, { vertexSource: OMBRE_VERT, fragmentSource: OMBRE_FRAG }, { attributes: ['position', 'normal', 'uv'], uniforms: ['world', 'viewProjection', 'seuil', 'uShelter'], samplers: ['tex'] }); f.backFaceCulling = false; f.setFloat('seuil', k === 'lointains' ? 0.5 : 0.36); this.fonds[k] = f; m.shadowDepthWrapper = new ShadowDepthWrapper(f, scene, { standalone: true }); }
    this.abrite();
    // les maillages existent tout de suite, vides : le décor inscrit les porteurs d'ombre avant l'arrivée des modèles
    const coque = (nom: string, m: PBRMaterial, ombre = false) => { const e = new Mesh(nom, scene); e.material = m; e.isPickable = false; e.alwaysSelectAsActiveMesh = true; e.doNotSyncBoundingInfo = true; e.setEnabled(false); if (ombre) { e.layerMask = OMBRE; e.isVisible = false; this.casters.push(e); } else { e.layerMask |= WORLD_LAYER; e.receiveShadows = true; if (m !== this.mats.ecorces) this.doux(e); } return e; };
    const forme = (pre: string, nom: string, f: Fichier, niveau: string, code: number, ecorce = false): Forme => ({ feuilles: coque(pre === 'herbe' ? pre : `${pre} ${nom} ${niveau}`, this.mats[f]), ecorce: ecorce ? coque(`${pre} ${nom} ecorce`, this.mats.ecorces) : null, lu: false, f, noeud: `${nom}_${niveau}`, code });
    this.proche = MODELES.map((m) => forme('arbre', m.n, m.f, 'proche', m.genre === 2 ? 2 : 0, m.genre !== 2)); this.moyen = MODELES.map((m) => forme('arbre', m.n, m.f, 'moyen', m.genre === 2 ? 3 : 1));
    this.ombreM = MODELES.map((m) => (m.o === m.nom ? { feuilles: coque(`arbre ombre ${m.nom}`, this.ombres[m.f], true), ecorce: null, lu: false, f: m.f, noeud: m.n + '_moyen', code: 8 } : null));
    this.ombreL = MODELES.map((m) => (m.o === m.nom ? { feuilles: coque(`arbre ombre loin ${m.nom}`, this.ombres.lointains, true), ecorce: null, lu: false, f: 'lointains', noeud: m.n + '_loin', code: 8 } : null));
    this.herbeP = HERBES.map(([n]) => forme('herbe', n, 'sol', 'proche', 12)); this.herbeM = HERBES.map(([n]) => forme('herbe', n, 'sol', 'moyen', 14));
    // de près, assez de sommets pour que ni la silhouette ni les ombres ne montrent de facettes ; au loin, le modèle léger. Même forme : la collision suit l'image
    const rock = worldMaterial('rocher', scene, air, 'ROCK'), N = [q === 'haut' ? 13 : q === 'moyen' ? 11 : 8, 5]; for (const [l, n] of N.entries()) for (let k = 0; k < 3; k++) { const v = CreateIcoSphereVertexData({ radius: 1, subdivisions: n, flat: false }), brut = v.positions as Float32Array | number[], p: number[] = [], nor: number[] = [], vus = new Map<string, number>(), rang: number[] = [];
      // Babylon répète chaque sommet par triangle : une fois suffit, le calcul et la carte graphique y gagnent
      for (let i = 0; i < brut.length; i += 3) { const c = `${Math.round(brut[i]! * 1e4)},${Math.round(brut[i + 1]! * 1e4)},${Math.round(brut[i + 2]! * 1e4)}`; let e = vus.get(c); if (e === undefined) { vus.set(c, e = p.length / 3); p.push(brut[i]!, brut[i + 1]!, brut[i + 2]!); } rang.push(e); }
      const at = (x: number, y: number, z: number): [number, number, number] => { const L = Math.sqrt(x * x + y * y + z * z); x /= L; y /= L; z /= L; const d = rayonRocher(k, x, y, z) * (l ? 1 : 1 + 0.022 * (vnoise(x * 13 + k * 7, y * 13 + z * 11, 9) - 0.5) + 0.012 * (vnoise(x * 27 + k * 5, y * 27 + z * 23, 10) - 0.5)); return [x * d * 1.2, y * d, z * d]; };
      for (let i = 0; i < p.length; i += 3) { const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!, o = at(x, y, z), h = l ? 0.1 : 0.035, t = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0]; // normale prise sur la forme elle-même : lisse, sans la trame des triangles
        let ux = y * t[2]! - z * t[1]!, uy = z * t[0]! - x * t[2]!, uz = x * t[1]! - y * t[0]!; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul; const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux, a = at(x + ux * h, y + uy * h, z + uz * h), a2 = at(x - ux * h, y - uy * h, z - uz * h), b = at(x + vx * h, y + vy * h, z + vz * h), b2 = at(x - vx * h, y - vy * h, z - vz * h);
        const A = [a[0] - a2[0], a[1] - a2[1], a[2] - a2[2]] as const, B = [b[0] - b2[0], b[1] - b2[1], b[2] - b2[2]] as const; let nx = A[1] * B[2] - A[2] * B[1], ny = A[2] * B[0] - A[0] * B[2], nz = A[0] * B[1] - A[1] * B[0]; const nl = Math.hypot(nx, ny, nz) * (nx * x + ny * y + nz * z < 0 ? -1 : 1); nx /= nl; ny /= nl; nz /= nl; nor.push(nx, ny, nz); p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; }
      v.positions = p; v.normals = nor; v.uvs = null; v.indices = Array.from(v.indices!, (e) => rang[e]!); const m = new Mesh(`rocher ${k} ${l ? 'loin' : 'proche'}`, scene); v.applyToMesh(m); m.material = rock; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); this.stones.push(m); }
    this.casters.push(...this.stones); this.setQuality(q); void this.charger();
  }
  /** Contours des feuilles fondus dans l'image par le lissage matériel, au lieu d'un découpage au pixel. */
  private doux(m: Mesh) { const gl = (this.scene.getEngine() as unknown as { _gl: WebGL2RenderingContext })._gl; m.onBeforeRenderObservable.add(() => { if (!this.lisse) return; gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); }); m.onAfterRenderObservable.add(() => { if (!this.lisse) return; gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true); }); }
  private lisse = false;
  /** Volumes intérieurs des véhicules proches, transmis aux ombres ; le reste du feuillage les lit par le greffon commun. */
  private boite = new Float32Array(16);
  private abrite() { this.boites.forEach((b, i) => { depuisRepere(this.air.shelter, i * 16, this.boite, 0); Matrix.FromArrayToRef(this.boite, 0, b); }); for (const f of Object.values(this.fonds)) f.setMatrices('uShelter', this.boites); }
  private async charger() {
    const noms = ['coniferes', 'feuillus', 'sol', 'divers', 'lointains'] as const, L = await Promise.all(noms.map((n) => loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/vegetation/${n}.glb`))); if (this.mort) return;
    const T = await Promise.all(noms.map((n, i) => (L[i] ? this.texture(L[i]!, 0) : null))), ec = L[0] ? await this.texture(L[0], 1) : null; if (this.mort) { for (const t of [...T, ec]) t?.dispose(); return; }
    noms.forEach((n, i) => { if (L[i]) this.glb.set(n, L[i]!); else console.warn('Végétation absente :', n); if (T[i]) { this.mats[n].albedoTexture = T[i]!; this.fonds[n].setTexture('tex', T[i]!); } }); if (ec) this.mats.ecorces.albedoTexture = ec;
    // photos : cadre et case de l'atlas, lus sur les deux cartes croisées
    const g = this.glb.get('lointains'); this.photos = MODELES.map((m) => { const pr = g && this.primitives(g, m.n + '_loin')[0]; if (!pr) return null; const P = g.read(pr.attributes['POSITION']!), U = g.read(pr.attributes['TEXCOORD_0']!), n = P.length / 6, vues: Photo['vues'] = []; let l = 0, h = 0;
      for (let v = 0; v < 2; v++) { let a = 1, b = 0, c = 1, e = 0; for (let i = v * n; i < (v + 1) * n; i++) { a = Math.min(a, U[i * 2]!); b = Math.max(b, U[i * 2]!); c = Math.min(c, U[i * 2 + 1]!); e = Math.max(e, U[i * 2 + 1]!); l = Math.max(l, Math.abs(P[i * 3]!), Math.abs(P[i * 3 + 2]!)); h = Math.max(h, P[i * 3 + 1]!); } vues.push([a, b, c, e]); } return { l: l * 2, h, vues }; });
    this.ready = true; if (this.fin) void this.affiner(); for (const c of this.chunks.values()) if (c.d) this.plant(c); this.dirty = this.gDirty = true;
  }
  /** Passé en qualité haute en cours de partie : les images entières remplacent les demi-images, une à la fois. */
  private async affiner() {
    if (!this.demi) return; this.demi = false;
    for (const n of ['sol', 'coniferes', 'ecorces', 'feuillus', 'divers', 'lointains'] as const) {
      const g = this.glb.get(n === 'ecorces' ? 'coniferes' : n), t = g ? await this.texture(g, n === 'ecorces' ? 1 : 0).catch(() => null) : null; if (this.mort) { t?.dispose(); return; } if (!t) continue;
      const m = this.mats[n], vieille = m.albedoTexture; m.albedoTexture = t; if (n !== 'ecorces') this.fonds[n].setTexture('tex', t); vieille?.dispose();
    }
  }
  private primitives(g: Glb, noeud: string) { const n = (g.json.nodes as { name?: string; mesh?: number }[]).find((e) => e.name === noeud); return n?.mesh === undefined ? [] : g.json.meshes[n.mesh]!.primitives; }
  /** Image d'un matériau du GLB ; réduite de moitié hors qualité haute, soit quatre fois moins de mémoire vidéo. */
  private async texture(g: Glb, i: number, demi = this.demi): Promise<Texture | null> {
    const j = g.json as unknown as { materials: { pbrMetallicRoughness: { baseColorTexture: { index: number } } }[]; textures: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[] }, t = j.textures[j.materials[i]!.pbrMetallicRoughness.baseColorTexture.index]!, blob = g.image(t.extensions?.EXT_texture_webp?.source ?? t.source ?? 0); if (!blob) return null;
    if (demi) {
      // envoi direct à la carte : passer par une toile multiplierait la couleur par l'opacité et noircirait le bord des feuilles
      const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const, b = await createImageBitmap(blob, o), w = b.width >> 1, h = b.height >> 1; if (this.mort) { b.close(); return null; }
      const x = RawTexture.CreateRGBATexture(null, w, h, this.scene, false, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE), t = x.getInternalTexture()!;
      envoyerDemi(this.scene.getEngine() as unknown as MoteurGL, t, b); t.generateMipMaps = true; t.useMipMaps = true; b.close();
      x.updateSamplingMode(Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); x.wrapU = x.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; x.anisotropicFilteringLevel = 2; return x;
    }
    return new Promise((ok) => { const url = URL.createObjectURL(blob); this.urls.push(url); const x: Texture = new Texture(url, this.scene, { invertY: false, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, onLoad: () => ok(x), onError: () => ok(null) }); x.anisotropicFilteringLevel = 4; });
  }
  /** Lit la géométrie à la première apparition du modèle. leaf : occlusion, souplesse au vent, code (niveau, buisson, écorce, herbe) lu par glsl.ts. */
  private lire(o: Forme) {
    if (o.lu) return; o.lu = true; const g = this.glb.get(o.f); if (!g) return; const herbe = o.code >= 12;
    this.primitives(g, o.noeud).forEach((pr, k) => { const m = k ? o.ecorce : o.feuilles; if (!m) return;
      const P = g.read(pr.attributes['POSITION']!), N = g.read(pr.attributes['NORMAL']!), U = g.read(pr.attributes['TEXCOORD_0']!), C = g.read(pr.attributes['COLOR_0']!), n = P.length / 3, w = C.length / n, leaf = new Float32Array(n * 3);
      for (let e = 0; e < n; e++) { P[e * 3 + 2] = -P[e * 3 + 2]!; N[e * 3 + 2] = -N[e * 3 + 2]!; const bois = k > 0 || (o.f !== 'sol' && U[e * 2]! < 0.1425); leaf[e * 3] = herbe ? 0.5 + 0.5 * C[e * w + 2]! : 0.25 + 0.75 * C[e * w + 2]!; leaf[e * 3 + 1] = C[e * w]! * (herbe ? 0.7 : 0.55); leaf[e * 3 + 2] = (o.code + (bois && !herbe && o.code < 4 ? 4 : 0)) / 16; }
      const v = new VertexData(); v.positions = P; v.normals = N; v.uvs = U; v.indices = Uint32Array.from(g.read(pr.indices!)); v.applyToMesh(m); m.setVerticesBuffer(new VertexBuffer(this.scene.getEngine(), leaf, 'leaf', { stride: 3, size: 3 })); });
  }
  setQuality(q: Quality) {
    this.lisse = this.fin = q === 'haut'; if (this.fin && this.ready) void this.affiner(); for (const k of ['coniferes', 'feuillus', 'sol', 'divers'] as const) this.mats[k].alphaCutOff = 0.1; this.mats.lointains.alphaCutOff = 0.15;
    [this.Rn, this.R, this.G, this.Gn, this.range, this.Ro, this.RR] = q === 'haut' ? [21, 95, 130, 10, 2600, 30, 150] : q === 'moyen' ? [14, 65, 60, 7, 1700, 25, 95] : [0, 34, 0, 0, 700, 0, 45];
    this.air.misc[0] = this.G; this.air.misc[3] = this.range; this.air.cell = [this.Rn, this.R, this.Gn, this.lisse ? 0 : 1]; this.at[0] = this.gAt[0] = this.rAt[0] = 1e9; this.tonte = null; if (!this.G) for (const h of [...this.herbeP, ...this.herbeM]) h.feuilles.setEnabled(false);
  }
  update(x: number, y: number, z: number) {
    this.abrite(); this.eye = [x, y, z]; this.air.veg = [x, y, z, this.R]; this.portee = this.range * (1 - 0.6 * this.pool.allure); this.air.misc[3] = this.portee; const n = Math.ceil(this.portee / CHM), cx = Math.floor(x / CHM), cz = Math.floor(z / CHM);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = cx + i, b = cz + j, k = a + ',' + b; if (this.chunks.has(k) || this.gap(a, b) > this.portee) continue; const c: Chunk = { x: a, z: b, d: null, m: null, mesh: null }; this.chunks.set(k, c); this.demander(c); }
    for (const [k, c] of this.chunks) { if (!c.d) continue; if (c.avant && (!c.mesh || c.voit!(c.mesh))) { c.avant.dispose(); c.avant = null; c.mesh?.setEnabled(true); } const g = this.gap(c.x, c.z); if (g > this.range + CHM * 1.5) { c.avant?.dispose(); c.mesh?.dispose(); this.chunks.delete(k); } else if (!c.demande && (c.part ?? 1) < 1 && this.part(g) > c.part!) this.demander(c); }
    if (this.ready && (this.dirty || (x - this.at[0]!) ** 2 + (y - this.at[1]!) ** 2 + (z - this.at[2]!) ** 2 > 25)) { this.dirty = false; this.at = [x, y, z]; this.close(); }
    if (this.pool.allure > 0.02) return; // en vol rapide, herbe et cailloux ne se voient pas
    if (this.G) this.lawn(x, z); this.scree(x, z);
  }
  private portee = 0; private part(d: number) { const a = this.pool.allure, p = this.partDe(d); return a > 0.5 ? Math.min(p, d < 380 ? 0.5 : 0.2) : a > 0.05 ? Math.min(p, d < 660 ? 1 : 0.2) : p; }
  private demander(c: Chunk) { const part = this.part(this.gap(c.x, c.z)); c.demande = true;
    this.pool.ask<Extract<Req, { t: 'arbres' }>>({ t: 'arbres', cx: c.x, cz: c.z, n: CH, part }, () => this.gap(c.x, c.z) > this.portee * 1.1 + CHM * 0.5 ? Infinity : 0.35 + (this.pool.allure > 0 ? Math.min(this.gap(c.x, c.z), this.pool.loin((c.x + 0.5) * CHM, (c.z + 0.5) * CHM)) : this.gap(c.x, c.z)) / 500, (r) => { if (r.t === 'arbres' && !this.mort) { c.demande = false; if (![...this.chunks.values()].includes(c)) return; c.part = part; if (c.avant) c.mesh?.dispose(); else c.avant = c.mesh; c.mesh = null; c.d = r.d; c.m = Uint8Array.from({ length: r.d.length / 6 }, (_, e) => modeleDe(r.d, e * 6)); if (this.ready) this.plant(c); /* un bloc trop loin pour les arbres proches ne change pas leur rangement */ if (this.gap(c.x, c.z) <= Math.max(this.R + 7, this.RR)) this.dirty = true; } }, () => { if (c.d) c.demande = false; else if (this.chunks.get(c.x + ',' + c.z) === c) this.chunks.delete(c.x + ',' + c.z); }); }
  private gap(a: number, b: number) { const dx = Math.max(a * CHM - this.eye[0]!, 0, this.eye[0]! - (a + 1) * CHM), dz = Math.max(b * CHM - this.eye[2]!, 0, this.eye[2]! - (b + 1) * CHM); return Math.sqrt(dx * dx + dz * dz); }
  /** Photos d'un bloc. La matrice d'instance est détournée : largeur, hauteur, u, étendue u | v, étendue v, part de la portée | position. */
  private plant(c: Chunk) {
    const d = c.d!, n = d.length / 6; if (!n || c.mesh || !this.photos.some(Boolean)) return; const m = new Float32Array(n * 16), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9);
    // hors de portée des ombres, un buisson de sous-bois resterait en plein soleil : on compte les cimes au-dessus de lui
    const cimes = new Map<number, number>(), cle = (x: number, z: number) => Math.floor(x / 7) * 65536 + Math.floor(z / 7); for (let i = 0; i < n; i++) if (MODELES[c.m![i]!]!.genre !== 2) { const k = cle(d[i * 6]!, d[i * 6 + 2]!); cimes.set(k, (cimes.get(k) ?? 0) + 1); }
    const couvert = (x: number, z: number, g: number) => { if (g !== 2) return 0; let t = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) t += cimes.get(cle(x + a * 7, z + b * 7)) ?? 0; return Math.min(1, t / 5); };
    for (let i = 0; i < n; i++) { const q = i * 6, M = MODELES[c.m![i]!]!, p = this.photos[c.m![i]!]; if (!p) continue; const s = (d[q + 3]! * HAUTEUR[M.genre]) / M.h, o = i * 16, h = hasard(d[q + 4]!), [a, b, v0, v1] = p.vues[h < 0.5 ? 0 : 1]!, miroir = (h * 4) % 1 < 0.5;
      m[o] = p.l * s * M.l; m[o + 1] = p.h * s; m[o + 2] = miroir ? b : a; m[o + 3] = miroir ? a - b : b - a; m[o + 4] = v1; m[o + 5] = v0 - v1; m[o + 6] = M.genre === 2 ? 0.45 : 1; m[o + 7] = couvert(d[q]!, d[q + 2]!, M.genre); m[o + 10] = 1; m[o + 12] = d[q]!; m[o + 13] = d[q + 1]!; m[o + 14] = d[q + 2]!; m[o + 15] = 1;
      lo.x = Math.min(lo.x, d[q]! - 7); lo.y = Math.min(lo.y, d[q + 1]! - 1); lo.z = Math.min(lo.z, d[q + 2]! - 7); hi.x = Math.max(hi.x, d[q]! + 7); hi.y = Math.max(hi.y, d[q + 1]! + 20); hi.z = Math.max(hi.z, d[q + 2]! + 7); }
    const b = new Mesh(`foret ${c.x} ${c.z}`, this.scene), v = new VertexData(); v.positions = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]; v.normals = [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]; v.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; v.indices = [0, 1, 2, 0, 2, 3]; v.applyToMesh(b);
    b.material = this.mats.lointains; b.layerMask |= WORLD_LAYER; b.isPickable = false; b.thinInstanceSetBuffer('matrix', m, 16, true); b.setBoundingInfo(new BoundingInfo(lo, hi)); b.doNotSyncBoundingInfo = true; b.freezeWorldMatrix(); b.setBoundingInfo(new BoundingInfo(lo, hi)); c.mesh = b; this.doux(b); if (c.avant) { c.voit = visible(); b.setEnabled(false); }
  }
  /** tampon d'instances gardé avec de la marge et mis à jour sur place : le recréer à chaque rangement en fabriquait des dizaines par image */ private places = new WeakMap<Mesh, Float32Array>();
  private fill(meshes: (Mesh | null)[], lists: number[][]) { meshes.forEach((m, i) => { if (!m) return; const l = lists[i]!; if (!l.length || !m.geometry) { m.setEnabled(false); return; } let M = this.places.get(m); if (M && M.length >= l.length) { M.set(l); m.thinInstanceCount = l.length / 16; m.thinInstanceBufferUpdated('matrix'); } else { this.places.set(m, M = new Float32Array(Math.ceil(l.length / 16 * 1.4 + 4) * 16)); M.set(l); m.thinInstanceSetBuffer('matrix', M, 16, false); m.thinInstanceCount = l.length / 16; } m.setEnabled(true); }); }
  private pose(formes: (Forme | null)[], lists: number[][]) { formes.forEach((f, i) => { if (f && lists[i]!.length) this.lire(f); }); this.fill(formes.map((f) => f?.feuilles ?? null), lists); this.fill(formes.map((f) => f?.ecorce ?? null), lists); }
  private static push(l: number[], x: number, y: number, z: number, s: number, yaw: number, sy = s) { const c = Math.cos(yaw), n = Math.sin(yaw); l.push(c * s, 0, -n * s, 0, 0, sy, 0, 0, n * s, 0, c * s, 0, x, y, z, 1); }
  /** Range les arbres proches par niveau, du plus près au plus loin : les premiers cachent les suivants. La marge couvre le chemin jusqu'au prochain rangement. */
  /** Densité des cimes autour de l'œil, 0 à découvert, 1 en pleine forêt : elle règle l'ouverture de la pupille. */ couvert = 0;
  private close() { let cimes = 0;
    const vide = () => MODELES.map((): number[] => []), P = vide(), Y = vide(), OM = vide(), OL = vide(), [x, y, z] = this.at as [number, number, number], T: { q: number; d: Float32Array; i: number; m: number }[] = [], loin = Math.max(this.R + 7, this.RR), marge = 7;
    for (const c of this.chunks.values()) { if (!c.d || this.gap(c.x, c.z) > loin) continue; const d = c.d; for (let i = 0; i < d.length; i += 6) { const q = (d[i]! - x) ** 2 + (d[i + 1]! - y) ** 2 + (d[i + 2]! - z) ** 2; if (q < loin * loin) T.push({ q, d, i, m: c.m![i / 6]! }); } }
    T.sort((a, b) => a.q - b.q);
    for (const { q, d, i, m } of T) { const M = MODELES[m]!, D = Math.sqrt(q), k = M.genre === 2 ? 0.45 : 1, t = d[i + 3]! * HAUTEUR[M.genre], sy = t / M.h, X = d[i]!, Y0 = d[i + 1]!, Z = d[i + 2]!, a = d[i + 4]!; if (D < 28 && t > 5 && M.genre !== 2 && Y0 + t > y) cimes += 1 - D / 28;
      if (this.Rn && D < this.Rn * k + marge) Vegetation.push(P[m]!, X, Y0, Z, sy * M.l, a, sy); if (D > this.Rn * k * 0.8 - marge && D < this.R * k + marge) Vegetation.push(Y[m]!, X, Y0, Z, sy * M.l, a, sy);
      if (k < 1 && D > this.Ro * 1.3) continue; const o = RANG.get(M.o)!, O = MODELES[o]!, so = t / O.h; Vegetation.push((D < this.Ro ? OM : OL)[o]!, X, Y0, Z, so * O.l, a, so); }
    this.couvert = Math.min(1, Math.max(0, (cimes - 2) / 5)); this.pose(this.proche, P); this.pose(this.moyen, Y); this.pose(this.ombreM, OM); this.pose(this.ombreL, OL);
  }
  /** Sols foulés par une scène de rue : l'herbe haute n'y est plus dessinée. */
  fouler(l: { x: number; z: number; fx: number; fz: number; hx: number; hz: number }[]) { this.foules = l; this.gDirty = true; } private foules: { x: number; z: number; fx: number; fz: number; hx: number; hz: number }[] = [];
  private lawn(x: number, z: number) {
    const R = this.G, a0 = Math.floor((x - R) / GR), a1 = Math.floor((x + R) / GR), b0 = Math.floor((z - R) / GR), b1 = Math.floor((z + R) / GR);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a + ',' + b; if (this.grass.has(k)) continue; this.grass.set(k, null);
      this.pool.ask<Extract<Req, { t: 'herbe' }>>({ t: 'herbe', cx: a, cz: b, size: GR, flats: flatsGrass, rocs: flatsRock }, () => { const g = Math.hypot((a + 0.5) * GR - this.eye[0]!, (b + 0.5) * GR - this.eye[2]!); return g > this.G + 80 ? Infinity : 0.2 + g / 400; }, (r) => { if (r.t === 'herbe' && this.grass.has(k)) { this.grass.set(k, { d: r.d, e: Uint8Array.from({ length: r.d.length / 6 }, (_, i) => herbeDe(r.d[i * 6]!, r.d[i * 6 + 2]!, r.d[i * 6 + 5]!)) }); this.gDirty = true; } }, () => { if (!this.grass.get(k)) this.grass.delete(k); }); }
    if (!this.tonte) { if (!this.ready || (!this.gDirty && Math.hypot(x - this.gAt[0]!, z - this.gAt[1]!) < 5)) return; this.gDirty = false; this.gAt = [x, z]; this.tonte = this.tondre(x, z); }
    const t = performance.now(); do { const e = this.tonte.next(); if (e.done) { this.tonte = null; return; } if (e.value) return; } while (performance.now() - t < 2);
  }
  /** Rangement de l'herbe en cours : il s'étale sur plusieurs images, deux millisecondes à la fois, l'ancienne herbe restant affichée. */
  private tonte: Generator<boolean | void> | null = null;
  private *tondre(x: number, z: number): Generator<boolean | void> {
    const R = this.G, a0 = Math.floor((x - R) / GR), a1 = Math.floor((x + R) / GR), b0 = Math.floor((z - R) / GR), b1 = Math.floor((z + R) / GR), V = HERBES.map(() => new Poses()), Y = HERBES.map(() => new Poses()), D = Math.min(34, R * 0.6), cases: [number, Float32Array, Uint8Array][] = [];
    for (const [k, c] of this.grass) { const [a, b] = k.split(',').map(Number) as [number, number]; if (a < a0 - 2 || a > a1 + 2 || b < b0 - 2 || b > b1 + 2) { this.grass.delete(k); continue; } if (c) cases.push([((a + 0.5) * GR - x) ** 2 + ((b + 0.5) * GR - z) ** 2, c.d, c.e]); }
    cases.sort((p, q) => p[0] - q[0]); const pres = (this.Gn + 7) ** 2, loin = Math.max(0, this.Gn * 0.7 - 7) ** 2;
    // pleine densité jusqu'à D, puis des touffes plus rares et plus larges ; celles qui vont disparaître rapetissent d'abord
    const F = this.foules.filter((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < (R + 12) ** 2);
    for (const [, d, e] of cases) { yield; for (let i = 0; i < d.length; i += 6) { const q = (d[i]! - x) ** 2 + (d[i + 2]! - z) ** 2; if (q >= (R + 6) ** 2) continue; if (F.length && F.some((f) => { const X = d[i]! - f.x, Z = d[i + 2]! - f.z; return Math.abs(X * f.fz - Z * f.fx) < f.hx + 0.15 && Math.abs(X * f.fx + Z * f.fz) < f.hz + 0.15; })) continue; const g = q < D * D ? 1.2 : 1.2 * Math.pow((D * D) / q, 0.8), h = hasard(d[i + 4]!); if (h > g) continue;
      const m = e[i / 6]!, f = Math.min(1, (g - h) * 5), w = Math.min(1.9, 1 / Math.sqrt(Math.min(1, g))), s = d[i + 3]! * HERBES[m]![1] * f, l = s * w, t = s * (0.8 + d[i + 5]! * 0.4) * (0.9 + 0.1 * w);
      if (q < pres) V[m]!.mettre(d[i]!, d[i + 1]!, d[i + 2]!, l, d[i + 4]!, t); if (q >= loin) Y[m]!.mettre(d[i]!, d[i + 1]!, d[i + 2]!, l, d[i + 4]!, t);
      // regarni : une touffe basse à mi-chemin de la suivante, donc posée sur la pente sans relire le relief
      if (q < 400 && i + 6 < d.length) { const X = d[i + 6]! - d[i]!, Z = d[i + 8]! - d[i + 2]!, c = X * X + Z * Z; if (c < 1.7 && c > 0.12) { const u = s * 0.85 * Math.min(1, (400 - q) / 180); Y[h < 0.5 ? 0 : 1]!.mettre(d[i]! + X / 2, (d[i + 1]! + d[i + 7]!) / 2, d[i + 2]! + Z / 2, u * 1.25, d[i + 4]! + 1.1, u * 0.75); } } } }
    // une espèce à la fois : sa touffe fine et sa touffe légère changent dans la même image
    for (let i = 0; i < HERBES.length; i++) { yield; const o = (V[i]!.n + Y[i]!.n) * 64; /* vrai : l'image a déjà son compte d'octets, on reprend à la suivante, dix fois au plus */ for (let k = 0; k < 10 && debit.octets > 0 && debit.octets + o > 5.5e5 * debit.k; k++) yield true; debit.octets += o; for (const [f, l] of [[this.herbeP[i]!, V[i]!], [this.herbeM[i]!, Y[i]!]] as const) { const m = f.feuilles; if (l.n) this.lire(f); if (!l.n || !m.geometry) { m.setEnabled(false); continue; } m.thinInstanceSetBuffer('matrix', l.a.slice(0, l.n * 16), 16, true); m.setEnabled(true); } }
  }
  private scree(x: number, z: number) {
    const R = this.RR * 1.9, T = TREE_CELL, a0 = Math.floor((x - R) / T), a1 = Math.floor((x + R) / T), b0 = Math.floor((z - R) / T), b1 = Math.floor((z + R) / T);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a + ',' + b; if (this.rocks.has(k)) continue; this.rocks.set(k, null);
      this.pool.ask<Extract<Req, { t: 'rochers' }>>({ t: 'rochers', cx: a, cz: b, flats: flatsRock }, () => { const g = Math.hypot((a + 0.5) * T - this.eye[0]!, (b + 0.5) * T - this.eye[2]!); return g > this.RR + T * 3 ? Infinity : 0.3 + g / 500; }, (r) => { if (r.t === 'rochers' && this.rocks.has(k)) { this.rocks.set(k, r.d); this.rDirty = true; } }, () => { if (!this.rocks.get(k)) this.rocks.delete(k); }); }
    if (!this.rDirty && Math.hypot(x - this.rAt[0]!, z - this.rAt[1]!) < 5) return; this.rDirty = false; this.rAt = [x, z]; const lists: number[][] = this.stones.map(() => []);
    for (const [k, d] of this.rocks) { const [a, b] = k.split(',').map(Number) as [number, number]; if (a < a0 - 1 || a > a1 + 1 || b < b0 - 1 || b > b1 + 1) { this.rocks.delete(k); continue; } if (d) for (let i = 0; i < d.length; i += 6) { const s = d[i + 3]!, h = d[i + 5]!; const e = (d[i]! - x) ** 2 + (d[i + 2]! - z) ** 2; if (s < 0.9 && e > 16000) continue; Vegetation.push(lists[Math.floor(h * 2.999) + (e < (s * this.Rr) ** 2 ? 0 : 3)]!, d[i]!, d[i + 1]!, d[i + 2]!, s, d[i + 4]!, s * (0.7 + h * 0.7)); } }
    this.fill(this.stones, lists);
  }
  dispose() { this.mort = true; this.tonte = null; for (const c of this.chunks.values()) { c.avant?.dispose(); c.mesh?.dispose(); } for (const f of [...this.proche, ...this.moyen, ...this.ombreM, ...this.ombreL, ...this.herbeP, ...this.herbeM]) { f?.feuilles.dispose(); f?.ecorce?.dispose(); } for (const m of this.stones) m.dispose(); for (const m of [...Object.values(this.mats), ...Object.values(this.ombres), ...Object.values(this.fonds)]) m.dispose(false, true); for (const u of this.urls) URL.revokeObjectURL(u); this.glb.clear(); }
}
