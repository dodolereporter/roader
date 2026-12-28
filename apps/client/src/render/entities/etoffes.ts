/** Matières du catalogue : une série commune de vraies textures (clarté, rugosité, relief), une couche par matière, partagée par tous les objets.
 *  Les couches descendent à la première demande, par bandes ; un objet entier, imprimés compris, se dessine d'un seul trait. */
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray.js';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js';
import type { AbstractEngine, BaseTexture, InternalTexture, Scene, SubMesh, UniformBuffer } from '@babylonjs/core';
import { IMPRIMES_LOCAUX } from '../../../../../packages/content/src/catalogue.ts';
import { actif } from '@roader/world';
import type { Quality } from '../api.ts';
import { newHab, type Materials, type Meta } from './matieres.ts';

/** Même ordre que COUCHES dans assets/blender/catalogue/textures.py. */
export const COUCHES = ['chene', 'noyer', 'velours', 'lin', 'laine', 'cuir', 'fleuri', 'carreaux', 'eponge', 'ras', 'rouille', 'jute', 'patine', 'maille', 'tresse', 'grain', 'pierre', 'ciment', 'peinture', 'vieux'] as const;
/** Codes portés par les sommets à la place de l'émission : 8 un imprimé lumineux, 9 la planche imprimée, 10 et plus une couche. */
export const IMPRIME = 9, ECRAN = 8, COUCHE0 = 10;
const PEINTURE = COUCHES.indexOf('peinture');

const VERT_DEF = 'attribute vec2 aUv;attribute vec4 aTeinte;attribute vec4 aMat;varying vec2 vUvm;varying vec4 vTeinte;varying vec4 vMat;';
const FRAG_DEF = `
uniform highp sampler2DArray uMatieres;uniform sampler2D uImprimes;uniform vec4 uHabA;uniform vec4 uHabB;
varying vec2 vUvm;varying vec4 vTeinte;varying vec4 vMat;float gRug;float gMet;vec3 gEmi;
`;
const FRAG_MAIN = `
{
int k=int(vMat.w+.5);vec3 col=vTeinte.rgb;gRug=vMat.x;gMet=vMat.y;gEmi=vec3(0.);
if(k>=${COUCHE0}){
 vec4 t=texture(uMatieres,vec3(vUvm,float(k-${COUCHE0})));float l=t.r*t.r;col*=l;gRug=clamp(gRug*t.g*2.,.04,1.);
 // éclats de peinture : le creux sombre de l'image laisse voir la tôle rouillée
 if(k==${COUCHE0 + PEINTURE}){float e=1.-smoothstep(.16,.38,l);col=mix(col,vec3(.115,.045,.018),e);gRug=mix(gRug,.95,e);}
 vec3 p1=dFdx(vPositionW),p2=dFdy(vPositionW),a=cross(p2,normalW),b=cross(normalW,p1);vec2 u1=dFdx(vUvm),u2=dFdy(vUvm),n=t.ba*2.-1.;
 vec3 T=a*u1.x+b*u2.x,B=a*u1.y+b*u2.y;float m=max(dot(T,T),dot(B,B));if(m>0.)normalW=normalize(normalW+(T*n.y-B*n.x)*sign(dot(p1,a))*inversesqrt(m));
}else if(k==${IMPRIME}||k==${ECRAN})col*=toLinearSpace(texture2D(uImprimes,vUvm).rgb);
if(k==1||k==${ECRAN})gEmi=col*uHabB.x;
surfaceAlbedo=col;
}
`;
const VIDE = newHab();
class Etoffe extends MaterialPluginBase {
  constructor(m: PBRMaterial, private series: Etoffes) { super(m, 'Etoffe', 120, {}, true, false); this.registerForExtraEvents = true; this._enable(true); }
  override getClassName() { return 'Etoffe'; }
  override isCompatible(l: ShaderLanguage) { return l === ShaderLanguage.GLSL; }
  override getAttributes(a: string[]) { a.push('aUv', 'aTeinte', 'aMat'); }
  override getSamplers(s: string[]) { s.push('uMatieres', 'uImprimes'); }
  override getUniforms() { return { externalUniforms: ['uHabA', 'uHabB'] }; }
  override getActiveTextures(t: BaseTexture[]) { t.push(...this.series.presentes); }
  /** Appelé par le moteur pendant la création même d'une texture : ne doit jamais en créer une. */
  override hasTexture(t: BaseTexture) { return this.series.presentes.includes(t); }
  override hardBindForSubMesh(_u: UniformBuffer, _s: Scene, _e: AbstractEngine, sub: SubMesh) {
    const e = sub.effect; if (!e) return; const h = (sub.getRenderingMesh().metadata as Meta | null)?.hab ?? VIDE;
    e.setFloat4('uHabA', h.amb, h.glow, h.night, h.red); e.setFloat4('uHabB', h.lamp, h.dome, h.fade, 0); e.setTexture('uMatieres', this.series.couches); e.setTexture('uImprimes', this.series.feuille);
  }
  override getCustomCode(type: string): { [k: string]: string } | null {
    return type === 'vertex' ? { CUSTOM_VERTEX_DEFINITIONS: VERT_DEF, CUSTOM_VERTEX_MAIN_END: 'vUvm=aUv;vTeinte=aTeinte;vMat=aMat;' } : {
      CUSTOM_FRAGMENT_DEFINITIONS: FRAG_DEF, CUSTOM_FRAGMENT_BEFORE_LIGHTS: FRAG_MAIN, CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: 'metallicRoughness=vec2(gMet,gRug);',
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef REFLECTION
finalIrradiance*=uHabA.x;finalRadianceScaled*=mix(uHabA.x,1.,.15);
#endif
finalAmbient*=uHabA.x;finalEmissive+=gEmi+vec3(1.,.72,.30)*uHabA.y*(.05+.55*pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),2.5));`,
    };
  }
}

/** Le bourg le plus proche et ses voisins, du plus près au plus loin ; vide hors du continent. */
export function bourgsAutour(x: number, z: number, combien: number): string[] {
  if (!actif) return []; const R = actif.gen.R, A = R.A, gx = x + actif.ox, gz = z + actif.oz, i0 = Math.floor(gx / 4096), j0 = Math.floor(gz / 4096), l: { i: number; j: number; d: number }[] = [];
  for (let i = i0 - 3; i <= i0 + 3; i++) for (let j = j0 - 3; j <= j0 + 3; j++) { const r = A.rang(i, j); if (r !== 'bourg' && r !== 'hameau') continue; const c = A.centre(i, j); l.push({ i, j, d: Math.hypot(c[0] - gx, c[1] - gz) }); }
  return l.sort((a, b) => a.d - b.d).slice(0, combien).map((q) => R.nomPole(q.i, q.j));
}

/** Un envoi à faire : son poids est connu avant de le lancer. */
export interface Etape { octets: number; faire(): void }
/** Une image en cours de descente : prête quand ses bandes sont passées. */
export interface Descente { prete: boolean; bandes: Etape[] }
type Interne = { _gl: WebGL2RenderingContext; _bindTextureDirectly(cible: number, t: InternalTexture | null, force?: boolean): boolean; _unpackFlipY(v: boolean): void; updateTextureData(t: InternalTexture, d: ArrayBufferView, x: number, y: number, w: number, h: number, face?: number, lod?: number, mips?: boolean): void };

export class Etoffes {
  private serie: RawTexture2DArray | null = null; private planche: RawTexture | null = null; private vide: RawTexture | null = null; private descentes = new Map<string, Descente>(); private S: number;
  constructor(private scene: Scene, private mats: Materials, private base: string, q: Quality) { this.S = q === 'bas' ? 256 : 512; }
  /** Mémoire vidéo réservée, niveaux réduits compris. */
  get octets() { return Math.round((this.serie ? this.S * this.S * 4 * COUCHES.length * 4 / 3 : 0) + (this.planche ? 2048 * 2048 * 4 * 4 / 3 : 0)); }
  /** Textures déjà créées, sans en créer. */
  get presentes(): BaseTexture[] { return [this.serie, this.planche, this.vide].filter((t) => t !== null); }
  get couches(): RawTexture2DArray {
    if (this.serie) return this.serie; const t = new RawTexture2DArray(null as unknown as Uint8Array, this.S, this.S, COUCHES.length, Constants.TEXTUREFORMAT_RGBA, this.scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
    t.name = 'catalogue matières'; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = this.S > 256 ? 8 : 2; t.gammaSpace = false; return this.serie = t;
  }
  /** La planche imprimée, ou un point blanc tant qu'aucun objet ne la demande. */
  get feuille(): RawTexture { return this.planche ?? (this.vide ??= RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, this.scene, false, false)); }
  matiere(nom: string): PBRMaterial {
    const q = this.mats.famille, m = new PBRMaterial(nom, this.scene, true); m.metallic = 0; m.roughness = 0.6; m.maxSimultaneousLights = q === 'bas' ? 3 : q === 'moyen' ? 4 : 6; m.useHorizonOcclusion = false; new Etoffe(m, this); this.mats.all.push(m); return m;
  }
  private lire(nom: string, bandes: (im: ImageBitmap) => void, d: Descente) {
    void fetch(`${this.base}${nom}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })).then(bandes).catch((e) => { console.warn('Catalogue : image absente', nom, e); d.prete = true; });
  }
  /** Demande une couche ou la planche ('imprimes'). */
  demander(nom: string): Descente {
    let d = this.descentes.get(nom); if (d) return d; this.descentes.set(nom, d = { prete: false, bandes: [] }); if (nom === 'imprimes') this.imprimes(d); else this.couche(nom, d); return d;
  }
  /** 16 Mo une fois décodée : elle descend par bandes de 96 lignes. */
  private imprimes(d: Descente) {
    const N = 2048, H = 96, t = this.planche = RawTexture.CreateRGBATexture(null as unknown as Uint8Array, N, N, this.scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.name = 'catalogue imprimés'; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8;
    this.lire('imprimes_c.jpg', (im) => {
      const c = document.createElement('canvas'); c.width = N; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!, k = im.width / N, moteur = this.scene.getEngine() as unknown as Interne;
      for (let y = 0; y < N; y += H) { const h = Math.min(H, N - y), fin = y + h >= N; d.bandes.push({ octets: N * h * 4, faire: () => { g.drawImage(im, 0, y * k, im.width, h * k, 0, 0, N, h); const q = t.getInternalTexture(); if (q) moteur.updateTextureData(q, new Uint8Array(g.getImageData(0, 0, N, h).data.buffer), 0, y, N, h, 0, 0, fin); if (fin) { d.prete = true; im.close(); } } }); }
    }, d);
  }
  /** Une image grise de deux carreaux sur deux (clarté, rugosité ; relief x, y) devient une couche à quatre canaux et ses niveaux réduits. */
  private couche(nom: string, d: Descente) {
    const S = this.S, l = (COUCHES as readonly string[]).indexOf(nom), t = this.couches, B = S / 4; if (l < 0) { console.warn('Catalogue : matière inconnue', nom); d.prete = true; return; }
    const envoyer = (px: Uint8Array, y: number, w: number, h: number, niveau: number) => {
      const e = this.scene.getEngine() as unknown as Interne, q = t.getInternalTexture(); if (!q) return; const gl = e._gl; e._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, q, true); e._unpackFlipY(false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, niveau, 0, y, l, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); e._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, null);
    };
    this.lire(nom + '_p.jpg', (im) => {
      const c = document.createElement('canvas'); c.width = S * 2; c.height = B * 2; const g = c.getContext('2d', { willReadFrequently: true })!, k = im.width / 2 / S, px = new Uint8Array(S * S * 4);
      for (let y = 0; y < S; y += B) d.bandes.push({ octets: S * B * 4, faire: () => {
        for (const r of [0, 1]) g.drawImage(im, 0, (y + r * S) * k, im.width, B * k, 0, r * B, S * 2, B); const s = g.getImageData(0, 0, S * 2, B * 2).data;
        for (let j = 0; j < B; j++) for (let i = 0; i < S; i++) { const o = ((y + j) * S + i) * 4, a = (j * S * 2 + i) * 4, b = a + B * S * 8; px[o] = s[a]!; px[o + 1] = s[a + S * 4]!; px[o + 2] = s[b]!; px[o + 3] = s[b + S * 4]!; }
        envoyer(px.subarray(y * S * 4, (y + B) * S * 4), y, S, B, 0); } });
      let haut = px; const reduire = (w: number, niveau: number) => { const r = new Uint8Array(w * w * 4), W = w * 8; for (let j = 0; j < w; j++) for (let i = 0; i < w * 4; i++) { const a = j * 2 * W + (i >> 2) * 8 + (i & 3); r[j * w * 4 + i] = (haut[a]! + haut[a + 4]! + haut[a + W]! + haut[a + W + 4]! + 2) >> 2; } haut = r; envoyer(r, 0, w, w, niveau); };
      d.bandes.push({ octets: S * S, faire: () => reduire(S / 2, 1) }, { octets: S * S / 3, faire: () => { for (let w = S / 4, n = 2; w >= 1; w /= 2, n++) reduire(w, n); d.prete = true; im.close(); } });
    }, d);
  }
  private bourg = '';
  /** Panneau de gare et tableau des départs portent les noms du coin : ils sont repeints sur place quand le bourg le plus proche change. */
  localiser(x: number, z: number) {
    const f = this.descentes.get('imprimes'), t = this.planche?.getInternalTexture(); if (!f?.prete || !t) return; const l = bourgsAutour(x, z, 7); if (!l.length || l[0] === this.bourg) return; this.bourg = l[0]!;
    const moteur = this.scene.getEngine() as unknown as Interne, peindre = (r: readonly [number, number, number, number], fin: boolean, faire: (g: CanvasRenderingContext2D, w: number, h: number, ecrire: (s: string, x: number, y: number, h: number, coul: string, large: number, cote?: CanvasTextAlign) => void) => void) => {
      const [X, Y, w, h] = r, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.textBaseline = 'middle';
      faire(g, w, h, (s, x, y, haut, coul, large, cote = 'left') => { g.fillStyle = coul; g.textAlign = cote; let k = haut; do g.font = `bold ${k}px "Liberation Sans", Arial, sans-serif`; while (g.measureText(s).width > large && (k *= 0.94) > 5); g.fillText(s, x, y); });
      moteur.updateTextureData(t, new Uint8Array(g.getImageData(0, 0, w, h).data.buffer), X, Y, w, h, 0, 0, fin);
    };
    peindre(IMPRIMES_LOCAUX.gare, false, (g, w, h, ecrire) => { g.fillStyle = '#1f3f6e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9d2bd'; g.lineWidth = 1.5; g.strokeRect(6, 6, w - 12, h - 12); ecrire(l[0]!.toLocaleUpperCase('fr'), w / 2, h * 0.52, h * 0.42, '#f1ead6', w - 28, 'center'); });
    peindre(IMPRIMES_LOCAUX.departs, true, (g, w, h, ecrire) => {
      g.fillStyle = '#1c2430'; g.fillRect(0, 0, w, h); ecrire('DÉPARTS', w / 2, h * 0.09, h * 0.1, '#f0ead8', w, 'center');
      ['06:12', '08:40', '11:05', '14:30', '17:17', '22:01'].forEach((q, i) => { const y = h * (0.235 + 0.13 * i), v = l[i + 1]; g.fillStyle = '#0f141b'; g.fillRect(w * 0.04, h * (0.18 + 0.13 * i), w * 0.92, h * 0.11); if (!v) return; ecrire(q, w * 0.06, y, h * 0.078, '#e8c25a', w * 0.2); ecrire(v.toLocaleUpperCase('fr'), w * 0.27, y, h * 0.078, '#f0ead8', w * 0.55); ecrire(String(1 + ((i * 2) % 3)), w * 0.92, y, h * 0.078, '#f0ead8', 20, 'right'); });
    });
  }
}
