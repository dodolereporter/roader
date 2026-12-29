/**
 * Finition de l'image, en six passes dont deux seulement en pleine taille :
 *  1. demi-taille : ombres dans les recoins (alpha) et sources vives (couleur), lues ensemble dans la scène ;
 *  2. quart de taille : réduction ; 3. flou du halo, en deux sens ;
 *  4. pleine taille : recoins, halo, exposition, contraste et couleurs en une fois ;
 *  5. pleine taille : lissage des contours et netteté.
 * Recoins : chaque point compare sa profondeur à celle de six couples de voisins opposés ; sur un plan, l'inverse de la profondeur est la moyenne exacte des deux,
 * si bien qu'une surface plate n'est jamais salie.
 */
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ImageProcessingConfigurationDefines } from '@babylonjs/core/Materials/imageProcessingConfiguration.defines';
import { PrepareUniformsForImageProcessing } from '@babylonjs/core/Materials/imageProcessingConfiguration.functions';
import '@babylonjs/core/Shaders/imageProcessing.fragment';
import '@babylonjs/core/Shaders/fxaa.vertex';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper';
const PROF = `uniform highp sampler2D tProf; uniform vec4 uProj; float inv(vec2 u){ return max((textureLod(tProf,u,0.).r*uProj.z+uProj.w-uProj.x)*uProj.y,1e-5); }`;
Effect.ShadersStore.finitionReleveFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec4 uPas; uniform float uPlafond; ${PROF}
void main(){
  vec3 c=textureLod(textureSampler,vUV,0.).rgb; float o=0.;
  if(uPas.z>0.){ float w=inv(vUV), z=1./w;
  if(z<70.&&z>.12){
    float R=mix(.10,.34,smoothstep(.8,7.,z)), px=clamp(R*uPas.x*w,.002,.05); vec2 g=mod(floor(gl_FragCoord.xy),4.); float a=(mod(g.y+g.x*2.+floor(g.x*.5),4.)*4.+g.x+.5)*.0625;
    for(int i=0;i<6;i++){ float f=(float(i)+a)*.16667, t=float(i)*2.4+a*.5236, r=R*sqrt(f); vec2 d=vec2(cos(t),sin(t)*uPas.y)*px*sqrt(f); float p=inv(vUV+d), q=inv(vUV-d), e=z-2./(p+q), l=max(abs(1./p-z),abs(1./q-z));
      // un voisin plus loin que le rayon appartient à un autre objet : il ne compte pas, sinon chaque silhouette traîne un halo
      o+=smoothstep(.10,.60,e/r)*(1.-smoothstep(.7,1.15,l/R)); }
    o*=.16667*(1.-smoothstep(45.,70.,z)); } }
  // seuil adouci : un seuil net dessine une marche dans la brume claire
  // une lampe est bornée d'après la pupille : sinon, la nuit, son halo devient un disque blanc
  gl_FragColor=vec4(min(c,vec3(uPlafond))*smoothstep(uPas.w*.8,uPas.w*1.35,dot(c,vec3(.2126,.7152,.0722))),1.-o); }`;
/** Moyenne exacte de seize points : lire un point sur deux laisserait des rayures dans le halo d'une petite lampe. */
Effect.ShadersStore.finitionReduitFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 uPoint;
void main(){ vec2 a=uPoint, b=vec2(a.x,-a.y); gl_FragColor=vec4((textureLod(textureSampler,vUV+a,0.).rgb+textureLod(textureSampler,vUV-a,0.).rgb+textureLod(textureSampler,vUV+b,0.).rgb+textureLod(textureSampler,vUV-b,0.).rgb)*.25,1.); }`;
/** Flou à deux largeurs : un cœur serré, une longue traîne. */
Effect.ShadersStore.finitionFlouFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 uDir;
#define P(o,k) (textureLod(textureSampler,vUV+uDir*o,0.).rgb+textureLod(textureSampler,vUV-uDir*o,0.).rgb)*k
void main(){ gl_FragColor=vec4(textureLod(textureSampler,vUV,0.).rgb*0.12855+P(1.4279,0.20261)+P(3.3993,0.09598)+P(5.4470,0.05089)+P(7.4546,0.03493)+P(9.4440,0.02334)+P(11.4324,0.01424)+P(13.4208,0.00791)+P(15.4093,0.00400)+P(17.3979,0.00184),1.); }`;
Effect.ShadersStore.finitionImageFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform sampler2D tScene; uniform sampler2D tReleve; uniform vec4 uReg; uniform float uHalo; ${PROF}
#include<imageProcessingDeclaration>
#include<helperFunctions>
#include<imageProcessingFunctions>
void main(){
  vec3 c=max(textureLod(tScene,vUV,0.).rgb,0.);
  if(uReg.z>0.){ float w=inv(vUV), s=.05, n=.05; // flou qui respecte les contours
    for(int i=0;i<4;i++){ vec2 u=vUV+vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)*uReg.xy; float k=max(0.,1.-abs(inv(u)/w-1.)*14.); s+=textureLod(tReleve,u,0.).a*k; n+=k; }
    float o=min((1.-s/n)*1.1,.42)*uReg.z*(1.-.65*smoothstep(.35,1.4,dot(c,vec3(.2126,.7152,.0722))*uReg.w)); c*=1.-o*vec3(1.,.985,.95); }
  vec4 r=applyImageProcessing(vec4(c+textureLod(textureSampler,vUV,0.).rgb*uHalo,1.));
  // un demi-niveau de grain : sans lui, les dégradés du ciel de nuit font des marches
  gl_FragColor=vec4(r.rgb+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.); }`;
/** Lissage FXAA de Babylon.js (Apache 2.0), avec la netteté faite au passage sur les mêmes voisins. */
Effect.ShadersStore.finitionContourFragmentShader = `#define TEXTUREFUNC(s,c,l) texture2DLodEXT(s,c,l)
uniform sampler2D textureSampler;uniform vec2 texelSize; uniform float uNet;varying vec2 vUV;varying vec2 sampleCoordS;varying vec2 sampleCoordE;varying vec2 sampleCoordN;varying vec2 sampleCoordW;varying vec2 sampleCoordNW;varying vec2 sampleCoordSE;varying vec2 sampleCoordNE;varying vec2 sampleCoordSW;const float fxaaQualitySubpix=1.0;const float fxaaQualityEdgeThreshold=0.166;const float fxaaQualityEdgeThresholdMin=0.0833;const vec3 kLumaCoefficients=vec3(0.2126,0.7152,0.0722);
#define FxaaLuma(rgba) dot(rgba.rgb,kLumaCoefficients)
void main(){vec2 posM;posM.x=vUV.x;posM.y=vUV.y;vec4 rgbyM=TEXTUREFUNC(textureSampler,vUV,0.0);float lumaM=FxaaLuma(rgbyM);vec4 cS=TEXTUREFUNC(textureSampler,sampleCoordS,0.0), cE=TEXTUREFUNC(textureSampler,sampleCoordE,0.0), cN=TEXTUREFUNC(textureSampler,sampleCoordN,0.0), cW=TEXTUREFUNC(textureSampler,sampleCoordW,0.0);
vec3 net=(rgbyM.rgb*4.-cS.rgb-cE.rgb-cN.rgb-cW.rgb)*uNet; float lumaS=FxaaLuma(cS), lumaE=FxaaLuma(cE), lumaN=FxaaLuma(cN), lumaW=FxaaLuma(cW);
float maxSM=max(lumaS,lumaM);float minSM=min(lumaS,lumaM);float maxESM=max(lumaE,maxSM);float minESM=min(lumaE,minSM);float maxWN=max(lumaN,lumaW);float minWN=min(lumaN,lumaW);float rangeMax=max(maxWN,maxESM);float rangeMin=min(minWN,minESM);float rangeMaxScaled=rangeMax*fxaaQualityEdgeThreshold;float range=rangeMax-rangeMin;float rangeMaxClamped=max(fxaaQualityEdgeThresholdMin,rangeMaxScaled);
if(range<rangeMaxClamped){ gl_FragColor=vec4(max(rgbyM.rgb+net,0.),1.); return; }
float lumaNW=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordNW,0.0));float lumaSE=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordSE,0.0));float lumaNE=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordNE,0.0));float lumaSW=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordSW,0.0));float lumaNS=lumaN+lumaS;float lumaWE=lumaW+lumaE;float subpixRcpRange=1.0/range;float subpixNSWE=lumaNS+lumaWE;float edgeHorz1=(-2.0*lumaM)+lumaNS;float edgeVert1=(-2.0*lumaM)+lumaWE;float lumaNESE=lumaNE+lumaSE;float lumaNWNE=lumaNW+lumaNE;float edgeHorz2=(-2.0*lumaE)+lumaNESE;float edgeVert2=(-2.0*lumaN)+lumaNWNE;float lumaNWSW=lumaNW+lumaSW;float lumaSWSE=lumaSW+lumaSE;float edgeHorz4=(abs(edgeHorz1)*2.0)+abs(edgeHorz2);float edgeVert4=(abs(edgeVert1)*2.0)+abs(edgeVert2);float edgeHorz3=(-2.0*lumaW)+lumaNWSW;float edgeVert3=(-2.0*lumaS)+lumaSWSE;float edgeHorz=abs(edgeHorz3)+edgeHorz4;float edgeVert=abs(edgeVert3)+edgeVert4;float subpixNWSWNESE=lumaNWSW+lumaNESE;float lengthSign=texelSize.x;bool horzSpan=edgeHorz>=edgeVert;float subpixA=subpixNSWE*2.0+subpixNWSWNESE;if (!horzSpan)
{lumaN=lumaW;}
if (!horzSpan) 
{lumaS=lumaE;}
if (horzSpan) 
{lengthSign=texelSize.y;}
float subpixB=(subpixA*(1.0/12.0))-lumaM;float gradientN=lumaN-lumaM;float gradientS=lumaS-lumaM;float lumaNN=lumaN+lumaM;float lumaSS=lumaS+lumaM;bool pairN=abs(gradientN)>=abs(gradientS);float gradient=max(abs(gradientN),abs(gradientS));if (pairN)
{lengthSign=-lengthSign;}
float subpixC=clamp(abs(subpixB)*subpixRcpRange,0.0,1.0);vec2 posB;posB.x=posM.x;posB.y=posM.y;vec2 offNP;offNP.x=(!horzSpan) ? 0.0 : texelSize.x;offNP.y=(horzSpan) ? 0.0 : texelSize.y;if (!horzSpan) 
{posB.x+=lengthSign*0.5;}
if (horzSpan)
{posB.y+=lengthSign*0.5;}
vec2 posN;posN.x=posB.x-offNP.x*1.5;posN.y=posB.y-offNP.y*1.5;vec2 posP;posP.x=posB.x+offNP.x*1.5;posP.y=posB.y+offNP.y*1.5;float subpixD=((-2.0)*subpixC)+3.0;float lumaEndN=FxaaLuma(TEXTUREFUNC(textureSampler,posN,0.0));float subpixE=subpixC*subpixC;float lumaEndP=FxaaLuma(TEXTUREFUNC(textureSampler,posP,0.0));if (!pairN) 
{lumaNN=lumaSS;}
float gradientScaled=gradient*1.0/4.0;float lumaMM=lumaM-lumaNN*0.5;float subpixF=subpixD*subpixE;bool lumaMLTZero=lumaMM<0.0;lumaEndN-=lumaNN*0.5;lumaEndP-=lumaNN*0.5;bool doneN=abs(lumaEndN)>=gradientScaled;bool doneP=abs(lumaEndP)>=gradientScaled;if (!doneN) 
{posN.x-=offNP.x*3.0;}
if (!doneN) 
{posN.y-=offNP.y*3.0;}
bool doneNP=(!doneN) || (!doneP);if (!doneP) 
{posP.x+=offNP.x*3.0;}
if (!doneP)
{posP.y+=offNP.y*3.0;}
if (doneNP)
{if (!doneN) lumaEndN=FxaaLuma(TEXTUREFUNC(textureSampler,posN.xy,0.0));if (!doneP) lumaEndP=FxaaLuma(TEXTUREFUNC(textureSampler,posP.xy,0.0));if (!doneN) lumaEndN=lumaEndN-lumaNN*0.5;if (!doneP) lumaEndP=lumaEndP-lumaNN*0.5;doneN=abs(lumaEndN)>=gradientScaled;doneP=abs(lumaEndP)>=gradientScaled;if (!doneN) posN.x-=offNP.x*12.0;if (!doneN) posN.y-=offNP.y*12.0;doneNP=(!doneN) || (!doneP);if (!doneP) posP.x+=offNP.x*12.0;if (!doneP) posP.y+=offNP.y*12.0;}
float dstN=posM.x-posN.x;float dstP=posP.x-posM.x;if (!horzSpan)
{dstN=posM.y-posN.y;}
if (!horzSpan) 
{dstP=posP.y-posM.y;}
bool goodSpanN=(lumaEndN<0.0) != lumaMLTZero;float spanLength=(dstP+dstN);bool goodSpanP=(lumaEndP<0.0) != lumaMLTZero;float spanLengthRcp=1.0/spanLength;bool directionN=dstN<dstP;float dst=min(dstN,dstP);bool goodSpan=directionN ? goodSpanN : goodSpanP;float subpixG=subpixF*subpixF;float pixelOffset=(dst*(-spanLengthRcp))+0.5;float subpixH=subpixG*fxaaQualitySubpix;float pixelOffsetGood=goodSpan ? pixelOffset : 0.0;float pixelOffsetSubpix=max(pixelOffsetGood,subpixH);if (!horzSpan)
{posM.x+=pixelOffsetSubpix*lengthSign;}
if (horzSpan)
{posM.y+=pixelOffsetSubpix*lengthSign;}
gl_FragColor=vec4(max(TEXTUREFUNC(textureSampler,posM,0.0).rgb+net*.6,0.),1.);
}`;
export class Finition {
  private passes: PostProcess[]; private prof: InternalTexture | null = null;
  /** réglages lus à chaque image */ exposition = 1; seuil = 1; /** éclat le plus fort qu'une source donne au halo */ plafond = 40; /** ampleur du halo, plus forte sous la pluie */ halo = 0.22; force = 1; nettete = 0.16; private lissage = 1;
  constructor(private cam: Camera, scene: Scene) {
    const E = cam.getEngine(), demi = Constants.TEXTURETYPE_HALF_FLOAT, octet = Constants.TEXTURETYPE_UNSIGNED_BYTE, lin = Constants.TEXTURE_BILINEAR_SAMPLINGMODE, cfg = scene.imageProcessingConfiguration;
    const defs = new ImageProcessingConfigurationDefines(); cfg.prepareDefines(defs, true); const uni: string[] = []; PrepareUniformsForImageProcessing(uni, defs);
    const pp = (nom: string, u: string[], t: string[], taille: number, type: number, d: string | null = null, sommet?: string) => { const p = new PostProcess(nom, nom, u, t, taille, null, lin, E, false, d, type, sommet); p.autoClear = false; return p; };
    // « taille » est celle de l'image que la passe reçoit : la précédente dessine donc à cette taille
    const a = pp('finitionReleve', ['uProj', 'uPas', 'uPlafond'], ['tProf'], 1, demi), r = pp('finitionReduit', ['uPoint'], [], 0.5, demi), h = pp('finitionFlou', ['uDir'], [], 0.25, demi), v = pp('finitionFlou', ['uDir'], [], 0.25, demi), i = pp('finitionImage', ['uProj', 'uReg', 'uHalo', ...uni], ['tScene', 'tReleve', 'tProf'], 0.25, demi, defs.toString()), c = pp('finitionContour', ['texelSize', 'uNet'], [], 1, octet, null, 'fxaa');
    this.passes = [a, r, h, v, i, c]; a.autoClear = true;
    const proj = (f: Effect) => { const m = this.cam.getProjectionMatrix().m, n = E.isNDCHalfZRange; f.setFloat4('uProj', m[10]!, 1 / m[14]!, n ? 1 : 2, n ? 0 : -1); f._bindTexture('tProf', this.prof); return m; };
    // la scène est dessinée dans l'entrée de la première passe : on demande que sa profondeur reste lisible
    a.onSizeChangedObservable.add(() => { const t = a.inputTexture as RenderTargetWrapper & { _depthStencilTexture: InternalTexture | null }; if (!t._depthStencilTexture) t.createDepthStencilTexture(0, false, true, 1, Constants.TEXTUREFORMAT_DEPTH24_STENCIL8); t.resolveMSAADepth = this.force > 0; this.prof = t._depthStencilTexture; });
    a.onApply = (f) => { const m = proj(f); f.setFloat4('uPas', m[0]! * 0.5, m[5]! / m[0]!, this.force, this.seuil); f.setFloat('uPlafond', this.plafond); };
    r.onApply = (f) => f.setFloat2('uPoint', 1 / r.width, 1 / r.height);
    h.onApply = (f) => f.setFloat2('uDir', 1 / v.width, 0); v.onApply = (f) => f.setFloat2('uDir', 0, 1 / v.height);
    i.onApply = (f) => { proj(f); f._bindTexture('tScene', a.inputTexture.texture); f._bindTexture('tReleve', r.inputTexture.texture); f.setFloat4('uReg', 1 / r.width, 1 / r.height, this.force, this.exposition); f.setFloat('uHalo', this.halo); cfg.bind(f); };
    c.onApply = (f) => { f.setFloat2('texelSize', 1 / c.width, 1 / c.height); f.setFloat('uNet', this.nettete); };
    for (const p of this.passes) cam.attachPostProcess(p);
  }
  /** Points de lissage par pixel, et ombres des recoins : rien à recompiler. */
  regler(lissage: number, recoins: boolean) { const f = recoins ? 1 : 0; if (lissage !== this.lissage) { this.lissage = lissage; this.passes[0]!.samples = lissage; } if (f !== this.force) { this.force = f; const t = this.passes[0]!; if (t.width > 0 && this.prof) t.inputTexture.resolveMSAADepth = f > 0; } }
  dispose() { for (const p of this.passes) p.dispose(this.cam); }
}
