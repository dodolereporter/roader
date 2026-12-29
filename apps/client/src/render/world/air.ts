/** État partagé du décor (soleil, brume, lampes, pluie) et greffon qui l'applique à tous les matériaux PBR du monde. */
import { Constants } from '@babylonjs/core/Engines/constants';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Scene } from '@babylonjs/core/scene';
import { depuisRepere, repere, reste } from './repere.ts';
import { ONDES_MAX, FRAG_DEF, FRAG_FINAL, FRAG_LIT, FRAG_ROUGH, FRAG_SURFACE, LAMPS_MAX, SHELTERS_MAX, VERT_DEF, VERT_WORLD } from './glsl.ts';
import { faisceau } from './faisceau.ts';
faisceau(); // avant toute matière : la forme des phares est écrite dans le code partagé

export type Mode = 'SKY' | 'TERRAIN' | 'ROCK' | 'ROAD' | 'STRUCT' | 'FOLIAGE' | 'BILLBOARD' | 'WATER' | 'RAIN' | 'SIGN' | 'SOL' | 'VOIE' | 'EAU';
/** Bit de calque propre au décor : les lampes d'appoint destinées aux véhicules l'excluent. */
export const WORLD_LAYER = 0x10000000;

export class Air {
  onde = new Array<number>(ONDES_MAX * 4).fill(0);
  sun = [0, 1, 0, 1]; sunCol = [0, 0, 0, 0]; /** temps, pluie, humidité, nuit */ state = [0, 0, 0, 0];
  /** voile bleuté, hauteur de la brume de vallée, sa densité, gain */ fog = [0.0002, 60, 0, 1];
  /** qualité « Légère » : nuanceurs courts, choisis au chargement */ leger = false;
  lampP = new Array<number>(LAMPS_MAX * 4).fill(0); lampC = new Array<number>(LAMPS_MAX * 4).fill(0); /** cap de la ligne (x, z), demi-longueur, part vers le haut */ lampA = new Array<number>(LAMPS_MAX * 4).fill(0); /** salle : écart de son milieu à la lampe (x, z), cosinus et sinus du cap */ lampS = new Array<number>(LAMPS_MAX * 4).fill(0); /** demi-largeur (0 : pas de salle), demi-profondeur, bas, haut */ lampH = new Array<number>(LAMPS_MAX * 4).fill(0); /** ouvertures : -z, +x, +z, -x */ lampO = new Array<number>(LAMPS_MAX * 4).fill(0); lampK = [0, 0, 0, 0];
  /** portée de l'herbe, éclairage permanent, zone sèche autour de l'œil, portée des arbres */ misc = [0, 1, 1.6, 2400];
  veg = [0, 0, 0, 150]; cell = [1, 1, 1, 1]; depth = [0, 0, 1, 1]; screen = [1, 1, 0, 0]; amb = [0, 0, 0, 0]; /** décalage de la trame des champs */ orig = [0, 0, 0, 0]; /** teinte du pré autour de l'œil, puis part d'herbe sèche */ pre = [0.085, 0.125, 0.035, 0]; /** teinte des rochers du pays, puis part de mousse */ roc = [0.345, 0.322, 0.278, 1];
  shelter = new Float64Array(SHELTERS_MAX * 16);
  /** Ce que lisent les nuanceurs : les mêmes grandeurs, comptées depuis le repère de l'image. */ rel = { veg: [0, 0, 0, 150], orig: [0, 0, 0, 0], lampP: new Array<number>(LAMPS_MAX * 4).fill(0), onde: new Array<number>(ONDES_MAX * 4).fill(0), shelter: new Float32Array(SHELTERS_MAX * 16) };
  /** Une fois par image, quand tout est à jour. */
  caler() {
    const r = this.rel, X = repere.x, Z = repere.z, A = X - reste(X), B = Z - reste(Z), v = this.veg, o = this.orig, mod = (a: number, b: number) => ((a % b) + b) % b; r.veg[0] = v[0]! - X; r.veg[1] = v[1]!; r.veg[2] = v[2]! - Z; r.veg[3] = v[3]!;
    r.orig[0] = mod(o[0]! + A * 0.8 + B * 0.6, 16384); r.orig[1] = mod(o[1]! + B * 0.8 - A * 0.6, 10240); r.orig[2] = o[2]!; r.orig[3] = o[3]!; this.lampK[1] = reste(X); this.lampK[2] = reste(Z);
    for (let i = 0; i < LAMPS_MAX * 4; i += 4) { r.lampP[i] = this.lampP[i]! - X; r.lampP[i + 1] = this.lampP[i + 1]!; r.lampP[i + 2] = this.lampP[i + 2]! - Z; r.lampP[i + 3] = this.lampP[i + 3]!; }
    for (let i = 0; i < ONDES_MAX * 4; i += 4) { r.onde[i] = this.onde[i]! - X; r.onde[i + 1] = this.onde[i + 1]! - Z; r.onde[i + 2] = this.onde[i + 2]!; r.onde[i + 3] = this.onde[i + 3]!; }
    for (let i = 0; i < SHELTERS_MAX; i++) depuisRepere(this.shelter, i * 16, r.shelter, i * 16);
  }
  sky!: BaseTexture; noise!: BaseTexture; alb: BaseTexture | null = null; nrm: BaseTexture | null = null; depthTex: BaseTexture | null = null; mirror: BaseTexture | null = null;
  /** Compense scene.environmentIntensity quand la caméra est en souterrain : seul le véhicule doit s'assombrir. */
  materials: PBRMaterial[] = [];
  constructor() { for (let i = 0; i < SHELTERS_MAX; i++) this.shelter[i * 16 + 12] = 1e6; this.caler(); }
}
type Vec = keyof Pick<Air, 'sun' | 'sunCol' | 'state' | 'fog' | 'lampK' | 'misc' | 'veg' | 'cell' | 'depth' | 'screen' | 'amb' | 'orig' | 'pre' | 'roc'>;
const VECS: [string, Vec][] = [['uSun', 'sun'], ['uSunCol', 'sunCol'], ['uState', 'state'], ['uFog', 'fog'], ['uLampK', 'lampK'], ['uMisc', 'misc'], ['uVeg', 'veg'], ['uCell', 'cell'], ['uDepth', 'depth'], ['uScreen', 'screen'], ['uAmb', 'amb'], ['uOrig', 'orig'], ['uPre', 'pre'], ['uRoc', 'roc']];
const ARRAYS: Mode[] = ['TERRAIN', 'ROCK', 'ROAD', 'STRUCT', 'SOL', 'VOIE'];

/** Matières sans éclat : en « Légère », ni reflet du soleil ni carte de réflexion. */
const MATS: Mode[] = ['TERRAIN', 'ROCK', 'SOL', 'VOIE', 'FOLIAGE', 'BILLBOARD'];
const PRETES = new WeakSet<BaseTexture>();
export class AirPlugin extends MaterialPluginBase {
  private get leger() { return this.air.leger; }
  private get tableaux() { return ARRAYS.includes(this.mode); }
  constructor(material: Material, private air: Air, private mode: Mode) {
    super(material, 'RoaderAir', 120, { ['RW_' + mode]: true, RW_ARRAYS: ARRAYS.includes(mode), RW_LEGER: air.leger, ...(mode === 'EAU' ? { RW_WATER: true } : {}) });
    this._enable(true);
  }
  override getClassName() { return 'RoaderAirPlugin'; }
  override prepareDefines(d: MaterialDefines, _s: Scene, _m: unknown) { d['RW_' + this.mode] = true; if (this.mode === 'EAU') d['RW_WATER'] = true; d['RW_ARRAYS'] = ARRAYS.includes(this.mode); d['RW_LEGER'] = this.leger; if (this.leger && MATS.includes(this.mode)) { d['SPECULARTERM'] = false; d['ENVIRONMENTBRDF'] = false; } }
  override prepareDefinesBeforeAttributes(d: MaterialDefines) { d['_needUVs'] = true; }
  override isReadyForSubMesh() {
    // demandé pour chaque maillage, dans chaque passe : une texture prête le reste, on ne l'interroge qu'une fois
    const a = this.air, ok = (t: BaseTexture | null | undefined) => { if (!t) return false; if (PRETES.has(t)) return true; if (!t.isReady()) return false; PRETES.add(t); return true; };
    if (!ok(a.sky) || !ok(a.noise)) return false; if (this.tableaux) return ok(a.alb) && ok(a.nrm);
    return this.mode !== 'WATER' || ok(a.depthTex);
  }
  override getSamplers(s: string[]) { s.push('tSky', 'tNoise'); if (ARRAYS.includes(this.mode)) s.push('tAlb', 'tNrm'); if (this.mode === 'WATER') s.push('tDepth', 'tMirror'); }
  override getAttributes(a: string[]) {
    if (this.mode === 'TERRAIN' || this.mode === 'ROAD' || this.mode === 'STRUCT' || this.mode === 'EAU') a.push('tdata');
    if (this.mode === 'SOL' || this.mode === 'VOIE') a.push('tdata', 'tsol', 'tteinte');
    if (this.mode === 'STRUCT' || this.mode === 'RAIN') a.push('tint');
    if (this.mode === 'FOLIAGE') a.push('leaf');
  }
  override getUniforms() {
    return { ubo: [...VECS.map(([name]) => ({ name, size: 4, type: 'vec4' })),
      { name: 'uLampP', size: 4, type: 'vec4', arraySize: LAMPS_MAX }, ...['uLampC', 'uLampA', 'uLampS', 'uLampH', 'uLampO'].map((name) => ({ name, size: 4, type: 'vec4', arraySize: LAMPS_MAX })),
      { name: 'uOnde', size: 4, type: 'vec4', arraySize: ONDES_MAX }, { name: 'uShelter', size: 16, type: 'mat4', arraySize: SHELTERS_MAX }] };
  }
  override bindForSubMesh(u: UniformBuffer, _s: Scene, _e: AbstractEngine, _m: SubMesh) {
    const a = this.air;
    for (const [n, k] of VECS) { const v = k === 'veg' || k === 'orig' ? a.rel[k] : a[k]; u.updateFloat4(n, v[0]!, v[1]!, v[2]!, v[3]!); }
    u.updateArray('uLampP', a.rel.lampP); u.updateArray('uLampC', a.lampC); u.updateArray('uLampA', a.lampA); u.updateArray('uLampS', a.lampS); u.updateArray('uLampH', a.lampH); u.updateArray('uLampO', a.lampO); u.updateArray('uOnde', a.rel.onde); u.updateMatrices('uShelter', a.rel.shelter);
    u.setTexture('tSky', a.sky); u.setTexture('tNoise', a.noise);
    if (ARRAYS.includes(this.mode)) { u.setTexture('tAlb', a.alb); u.setTexture('tNrm', a.nrm); }
    if (this.mode === 'WATER') { u.setTexture('tDepth', a.depthTex); u.setTexture('tMirror', a.mirror ?? a.noise); }
  }
  /** Le préprocesseur de Babylon coupe les lignes aux points-virgules, commentaires compris : on les retire d'abord. */
  override getCustomCode(type: string): { [k: string]: string } | null { const c = this.code(type); for (const k in c) c[k] = c[k]!.replace(/\/\/[^\n]*/g, ''); return c; }
  private code(type: string): { [k: string]: string } {
    if (type === 'vertex') return { CUSTOM_VERTEX_DEFINITIONS: (this.mode === 'RAIN' ? 'attribute vec3 tint;\n' : '') + VERT_DEF, CUSTOM_VERTEX_UPDATE_WORLDPOS: VERT_WORLD,
      CUSTOM_VERTEX_MAIN_END: '#ifdef RW_SKY\ngl_Position.z=gl_Position.w*.9999995;\n#endif\n#ifdef RW_STRUCT\ngl_Position.z-=gl_Position.w*max(0.,fract(tdata.x+.5)-.5)*8e-6;\n#endif\n' };
    return { CUSTOM_FRAGMENT_DEFINITIONS: FRAG_DEF, CUSTOM_FRAGMENT_BEFORE_LIGHTS: FRAG_SURFACE, CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: this.mode === 'SIGN' ? '' : FRAG_ROUGH,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: FRAG_LIT, CUSTOM_FRAGMENT_BEFORE_FOG: FRAG_FINAL, ...(this.mode === 'FOLIAGE' || this.mode === 'BILLBOARD' ? { CUSTOM_FRAGMENT_MAIN_END: `#ifdef ALBEDO\n{ float af=texture(albedoSampler,vAlbedoUV).a; gl_FragColor.a=clamp((af-${this.mode === 'BILLBOARD' ? '.52' : '.36'})/max(fwidth(af),.0001)+.5,0.,1.); }\n#endif\n` } : {}) };
  }
}

export function worldMaterial(name: string, scene: Scene, air: Air, mode: Mode): PBRMaterial {
  const m = new PBRMaterial(name, scene, true);
  m.metallic = 0; m.roughness = 0.8; m.albedoColor = Color3.White(); m.maxSimultaneousLights = air.leger ? 2 /* soleil et phares */ : 4;
  // les défauts de Babylon multiplient l'occlusion spéculaire et l'horizon : inutiles ici, l'occlusion vient du greffon
  m.useRadianceOcclusion = false; m.useHorizonOcclusion = false; m.fogEnabled = false;
  if (mode === 'SKY' || mode === 'WATER' || mode === 'EAU' || mode === 'RAIN') m.unlit = true;
  if (mode === 'WATER' || mode === 'EAU' || mode === 'RAIN') { m.alphaMode = Constants.ALPHA_COMBINE; m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; }
  new AirPlugin(m, air, mode);
  air.materials.push(m);
  return m;
}
