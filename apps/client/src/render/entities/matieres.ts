/** Une seule matière PBR pour presque tout : couleur, rugosité, métal, usure et motif voyagent dans les sommets. */
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer.js';
import type { AbstractEngine, BaseTexture, Scene, SubMesh, UniformBuffer } from '@babylonjs/core';
import type { Vec3 } from '@roader/content';
import type { Pick, Quality } from '../api.ts';
import { bounds, dUnTrait, type Etapes, type Grp } from './geo.ts';
import { ATLAS, paintAtlas, type AtlasKey } from './atlas.ts';

/** Motifs du fragment : voir le code GLSL plus bas. */
export const T = { uni: 0, bois: 1, velours: 2, toile: 3, gomme: 4, livree: 5, patine: 6, atlas: 7, maille: 8, parquet: 9, vannerie: 10, peau: 11, /** garniture intérieure : jaunit et prend l'eau, ne s'écaille pas */ doublure: 12 } as const;
/** Codes d'émission : 1 lampe de l'objet, 2 feu rouge, 3 clignotant gauche, 4 droit, 5 phare, 6 cadran rétroéclairé, 7 plafonnier. */
export interface Look { c: string; r: number; m?: number; t?: number; e?: number }
export const LOOKS: Record<string, Look> = {
  peinture: { c: '#1f5a4c', r: 0.34, t: T.livree }, peinture_toit: { c: '#e8dcc0', r: 0.42, t: T.patine }, 'apprêt': { c: '#8a6a58', r: 0.92, t: T.patine },
  noir: { c: '#17181a', r: 0.6 }, plastique: { c: '#c23b3b', r: 0.48 }, habitacle: { c: '#1d5045', r: 0.52, t: T.patine }, habitacle_clair: { c: '#ddd0b2', r: 0.7, t: T.doublure },
  chrome: { c: '#d9dcdc', r: 0.14, m: 1, t: T.patine }, acier: { c: '#6d7072', r: 0.5, m: 0.85, t: T.patine }, alu: { c: '#b9bdbf', r: 0.34, m: 0.9 }, jante: { c: '#d29a2e', r: 0.42, m: 0.1, t: T.patine },
  caoutchouc: { c: '#1c1c1d', r: 0.88, t: T.gomme }, verre: { c: '#9fb8b4', r: 0.05 }, optique: { c: '#fff1cf', r: 0.12, e: 5 }, feu_rouge: { c: '#b3160f', r: 0.2, e: 2 }, feu_orange: { c: '#f08a12', r: 0.2, e: 3 },
  bois: { c: '#7a4f2d', r: 0.55, t: T.bois }, bois_clair: { c: '#cfa26c', r: 0.5, t: T.bois }, velours: { c: '#c2571d', r: 0.9, t: T.velours }, tissu: { c: '#5c6040', r: 0.95, t: T.toile },
  creme: { c: '#ecdfc0', r: 0.55 }, vert: { c: '#17463d', r: 0.62 }, orange: { c: '#d9552b', r: 0.55 }, ocre: { c: '#dc9d2a', r: 0.6 }, laiton: { c: '#c39a52', r: 0.3, m: 1 },
  peau: { c: '#d09470', r: 0.58 }, cheveux: { c: '#3a2a1e', r: 0.7, t: T.maille }, haut: { c: '#c4562f', r: 0.9, t: T.toile }, bas: { c: '#33415c', r: 0.9, t: T.toile }, chaussure_G: { c: '#f2f2ee', r: 0.65 }, chaussure_D: { c: '#f2f2ee', r: 0.65 },
  chapeau: { c: '#6f8f3a', r: 0.85, t: T.toile }, feuille: { c: '#4d8a4b', r: 0.6 }, fleur: { c: '#d56aa0', r: 0.7 }, papier: { c: '#efe4c8', r: 0.9 }, email: { c: '#f1efe6', r: 0.18 }, cadran: { c: '#121416', r: 0.5 },
  lampe: { c: '#ffc46b', r: 0.4, e: 1 }, rouille: { c: '#7a3f22', r: 0.95, t: T.patine }, fonte: { c: '#5b524b', r: 0.6, m: 0.6 }, terre: { c: '#4a3524', r: 1 }, terre_cuite: { c: '#b8653f', r: 0.85 }, carton: { c: '#a9824f', r: 0.95 }, bleu: { c: '#1f6592', r: 0.6 }, eau_dormante: { c: '#1d2624', r: 0.04 }, maille: { c: '#e6d9c0', r: 0.98, t: T.maille },
  recul: { c: '#e9e6dc', r: 0.12 }, parquet: { c: '#b98a56', r: 0.45, t: T.parquet }, paroi: { c: '#d6b184', r: 0.55, t: T.bois }, plafond: { c: '#eadfc6', r: 0.8, t: T.patine }, plafonnier: { c: '#ffe2ae', r: 0.4, e: 7 }, rideau: { c: '#d39a2f', r: 0.95, t: T.toile }, neon_cadran: { c: '#f2b632', r: 0.4, e: 6 },
};
const lin = (hex: string): Vec3 => { const c = Color3.FromHexString(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#888888').toLinearSpace(); return [c.r, c.g, c.b]; };

/** Valeurs propres à un maillage, relues à chaque dessin. */
export interface Hab { amb: number; glow: number; night: number; fade: number; red: number; left: number; right: number; head: number; lamp: number; dome: number; pivot: Vec3; dust: number }
export const newHab = (): Hab => ({ amb: 1, glow: 0, night: 0, fade: 1, red: 0, left: 0, right: 0, head: 0, lamp: 1, dome: 0, pivot: [0, 0, 0], dust: 0.2 });
export interface Meta { pick?: Pick; hab?: Hab; ombre?: boolean; [k: string]: unknown }
export const metaOf = (m: { metadata: unknown }): Meta => (m.metadata ??= {}) as Meta;

/** Suite de sommets d'une même matière dans un maillage, avec l'usure déjà écrite. */
export interface Plage { mat: string; i0: number; i1: number; cond: number }
/** Tampons d'un maillage retouchable ; P0 et N0 gardent la tôle droite dès la première bosse. */
export interface Tole { P: Float32Array; N: Float32Array; M: Float32Array; P0: Float32Array | null; N0: Float32Array | null; plages: Plage[] }
export const toles = new WeakMap<Mesh, Tole>();
const VERT_DEF = 'attribute vec2 aUv;attribute vec4 aTeinte;attribute vec4 aMat;varying vec2 vUvm;varying vec4 vTeinte;varying vec4 vMat;varying vec3 vPo;varying vec3 vNo;';
const FRAG_DEF = `
uniform sampler2D uBruit;uniform sampler2D uAtlas;
#ifdef LIVREE
uniform sampler2D uLivree;
#endif
uniform vec4 uHabA;uniform vec4 uHabB;uniform vec4 uHabC;uniform vec4 uHabD;
varying vec2 vUvm;varying vec4 vTeinte;varying vec4 vMat;varying vec3 vPo;varying vec3 vNo;
float gRug;float gMet;vec3 gEmi;
vec4 bruit3(vec3 p,vec3 w){
#ifdef SOBRE
return w.y>.6?texture2D(uBruit,p.xz):(w.x>.5?texture2D(uBruit,p.zy):texture2D(uBruit,p.xy));
#else
return texture2D(uBruit,p.zy)*w.x+texture2D(uBruit,p.xz)*w.y+texture2D(uBruit,p.xy)*w.z;
#endif
}
vec3 bosse(vec3 n,float h,vec3 pw){vec3 dx=dFdx(pw),dy=dFdy(pw);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);if(abs(d)<1e-14)return n;vec3 g=sign(d)*(hx*r1+hy*r2);return normalize(abs(d)*n-g);}
`;
const FRAG_MAIN = `
{
int ty=int(vTeinte.a+.5);int em=int(vMat.w+.5);vec3 col=vTeinte.rgb;gRug=vMat.x;gMet=vMat.y;gEmi=vec3(0.);float cond=vMat.z;float w=1.-cond;float ar=clamp((fract(vTeinte.a+.01)-.01)/.45,0.,1.),sal=clamp((fract(vMat.w+.01)-.01)/.45,0.,1.);
vec3 wn=abs(normalize(vNo));wn=pow(wn,vec3(4.));wn/=(wn.x+wn.y+wn.z);vec3 P=vPo+uHabD.xyz;
vec4 n1=bruit3(P*.83,wn),n2=bruit3(P*4.1+.37,wn);float h=0.;vec2 fw=fwidth(vUvm);
#ifdef LIVREE
if(ty==5){vec4 lv=texture2D(uLivree,vUvm);col=toLinearSpace(lv.rgb);gRug=mix(.85,gRug,lv.a);}
#endif
if(ty==7){vec4 at=texture2D(uAtlas,vUvm);col*=toLinearSpace(at.rgb);if(at.a<.4)discard;}
if(ty==1||ty==9){
 vec2 q=vUvm;float ton=0.;float joint=0.;
 if(ty==9){float row=floor(q.y/.115);float off=fract(sin(row*12.99)*437.5);float s=q.x/.9+off;ton=fract(sin((row*7.3+floor(s))*78.2)*43.7)-.5;vec2 e=vec2(fract(s)*.9,fract(q.y/.115)*.115);joint=1.-smoothstep(0.,.0022+fw.y,min(e.y,.115-e.y))*smoothstep(0.,.002+fw.x,min(e.x,.9-e.x));q+=vec2(row*3.1,floor(s)*1.7);}
 float g=texture2D(uBruit,vec2(q.x*.22,q.y*2.3)).r;float f=texture2D(uBruit,vec2(q.x*.7,q.y*13.)).g;float v=sin((q.y*26.+g*9.)*1.7)*.5+.5;
 col*=mix(vec3(.70,.60,.50),vec3(1.13,1.1,1.06),clamp(g*.75+f*.3+v*.16-.06,0.,1.));col*=1.+ton*.35;col*=1.-joint*.62;
 gRug+=(f-.5)*.2;h=(f*.0004-joint*.0012);
 // infiltrations : l'eau descend du plafond et remonte du plancher ; ailleurs, le bois reste sain
 vec4 e1=bruit3(P.zxy*.37+.21,wn.zxy),e2=bruit3(P*vec3(1.13,.31,1.27)+.53,wn);float src=smoothstep(1.55,2.35,P.y)*.17+smoothstep(1.05,.45,P.y)*.15-.09;
 float eau=mix(e1.r,e2.r,smoothstep(.42,.58,e1.b))*.7+mix(n1.g,e2.g,.5)*.36+n2.r*.14+src;float s0=1.06-.46*w,tache=smoothstep(s0-.04,s0+.30,eau),cerne=smoothstep(s0,s0+.05,eau)*(1.-smoothstep(s0+.05,s0+.17,eau));
 col=mix(col,col*vec3(.66,.57,.47),tache*.55*step(.02,w));col=mix(col,col*vec3(.62,.49,.38),cerne*.28*step(.02,w));col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.05,1.,.86),w*.42);gRug=mix(gRug,.9,w*.7);
}else if(ty==2){
 float k=vUvm.x*88.;float s=smoothstep(1.,.3,fw.x*88.);float c=cos(k*6.2832)*.5+.5;h=sqrt(c)*.0021*s;col*=mix(.8,mix(.42,1.12,c),s);col*=.8+.4*n2.r;col*=mix(1.,.72+.3*n1.g,.7);
}else if(ty==3){
 float s=smoothstep(1.,.3,max(fw.x,fw.y)*330.);float c=sin(vUvm.x*2073.)*sin(vUvm.y*2073.);h=c*.00022*s;col*=1.+c*.12*s;col*=.86+.28*n2.g;
}else if(ty==4){col*=.8+.5*n2.r;float pous=smoothstep(.45,.75,n1.g+uHabC.w*.35-.1);col=mix(col,vec3(.15,.143,.128),pous*.36); // poussière grise : une gomme ne rouille pas

}else if(ty==8){
 vec2 q=vUvm*vec2(75.,52.);float s=smoothstep(1.,.35,max(fw.x*75.,fw.y*52.));float r=floor(q.x);float c=abs(sin((q.y+abs(fract(q.x)-.5)*1.2+r*.5)*3.1416))*(1.-pow(abs(fract(q.x)*2.-1.),3.));h=c*.0024*s;col*=mix(.9,.58+.5*c,s);
}else if(ty==11){
 // peau : plis croisés, pores, sang sous la surface ; ni lisse ni plastique
 vec4 p1=bruit3(P*vec3(47.,71.,47.),wn),p2=bruit3(P*118.,wn);float pli=smoothstep(.40,.5,p1.r)*(1.-smoothstep(.5,.60,p1.r));float vu=1.-smoothstep(.0015,.004,fwidth(P.x)+fwidth(P.y)+fwidth(P.z));
 col*=mix(1.,.95+.08*p2.g,.8*vu);col*=1.-pli*.045*vu;col=mix(col,col*vec3(1.10,.89,.85),smoothstep(.45,.75,n2.r)*.45);gRug=clamp(gRug+(p2.r-.5)*.14,.3,1.);h=((p2.g-.5)*.00004-pli*.00005)*vu;
}else if(ty==10){vec2 q=vUvm*40.;float s=smoothstep(1.,.3,max(fw.x,fw.y)*40.);float c=mod(floor(q.x)+floor(q.y),2.);vec2 f=abs(fract(q)-.5);h=(c>.5?f.x:f.y)*-.003*s;col*=mix(.85,.7+.4*c,s);}
if(ty==12){
 // garniture : jaunie par grandes plages, auréoles d'eau au liseré fin, crasse dans les creux, grain de skaï au contact
 vec4 g1=bruit3(P*.47+.13,wn),g2=bruit3(P*1.31+.71,wn);float vu=1.-smoothstep(.0015,.005,fwidth(P.x)+fwidth(P.y)+fwidth(P.z));
 col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.10,.98,.74),w*(.25+.45*g1.g));col*=1.-w*.16*smoothstep(.35,.75,g2.g);
 float e=g1.r*.62+g2.r*.30+n2.r*.08,s0=1.02-.40*w,au=smoothstep(s0-.03,s0+.22,e),li=smoothstep(s0,s0+.018,e)*(1.-smoothstep(s0+.018,s0+.075,e));
 col=mix(col,col*vec3(.86,.76,.58),au*.55*step(.02,w));col=mix(col,col*vec3(.70,.55,.36),li*.42*step(.02,w));
 vec4 gr=bruit3(P*41.,wn);h=(gr.g-.5)*.00016*vu;gRug=clamp(gRug+w*.16+(gr.r-.5)*.1,.3,.97);
}
if(ty==5||ty==6){
 // deux tirages de tailles différentes, choisis par grandes plages : la rouille ne se répète plus d'un panneau à l'autre
 n1=mix(n1,bruit3(P.zxy*.57+.21,wn.zxy),smoothstep(.44,.56,bruit3(P*.17+.63,wn).b));
 float bas=smoothstep(1.25,.3,P.y);float haut=smoothstep(.6,1.,wn.y)*.05;float r=n1.r*.62+n2.r*.26+n1.a*.12;
 // grain fin : les bords de rouille et d'écaille gardent du détail au contact
 float fin=0.;
#ifndef SOBRE
 fin=(bruit3(P*17.3,wn).g-.5)*.055;r+=fin;
#endif
 float seuil=mix(1.25,.50,pow(w,.75))-bas*.13*min(1.,w*3.)-haut*w-ar*.10*min(1.,w*2.);float ro=smoothstep(seuil,seuil+.035,r)*step(.03,w);float bord=smoothstep(seuil-.065,seuil,r)*(1.-ro)*step(.03,w);
 float gris=dot(col,vec3(.3,.55,.15));vec3 fane=mix(col,vec3(gris)*1.2+col*.18+.015,.62);fane*=.86+.3*n1.g;
 if(gMet<.5)col=mix(col,fane,clamp(w*(.35+.85*n1.b),0.,.8));
 float ecl=smoothstep(.90-.10*w,.918-.10*w,n2.a*.72+n1.g*.38-.02+fin*2.2+ar*.13)*w*step(.05,w);col=mix(col,vec3(.30,.27,.24),ecl*.75*(1.-ro));
 vec3 rc=mix(vec3(.050,.017,.008),vec3(.27,.092,.026),clamp(n2.r*1.5-.3,0.,1.));rc=mix(rc,vec3(.40,.17,.055),smoothstep(.58,.8,n2.g)*.55);
 col=mix(col,mix(col*.62,vec3(.24,.13,.07),.45),bord*.8);col=mix(col,rc,ro);
 float coul=smoothstep(.5,.85,n1.a)*w*bas*.35;col=mix(col,vec3(.20,.085,.03),coul*(1.-ro));
 gRug=clamp(mix(gRug+w*.38*(.5+n1.g*.6),.95,max(ro,ecl*.6)),.04,1.);gMet*=1.-ro;h=(ro*.0011*(n2.r+.2)+ecl*-.0003);
}
float ps=uHabC.w*smoothstep(1.35,.25,P.y+n1.r*.35)*(.35+.65*n2.g);if(ty==5||ty==6||ty==0||ty==12){if(uHabC.w>0.){col=mix(col,vec3(.235,.19,.135),clamp(ps,0.,.75));gRug=mix(gRug,.93,clamp(ps,0.,.8));}}
{float cr=sal*(.25+.75*w)*(.35+.65*n2.g)*.5;if(sal>0.&&ty!=5&&ty!=1){col=mix(col,vec3(.085,.07,.052),cr*.6);gRug=mix(gRug,.92,cr);}else if(sal>0.){col=mix(col,vec3(.12,.10,.075),cr*.45*w);gRug=mix(gRug,.9,cr*w);}} // crasse des dessous et des creux, relevée dans le modèle
if(h!=0.)normalW=bosse(normalW,h,vPositionW);
if(em==1)gEmi=col*uHabB.x;else if(em==2)gEmi=vec3(1.,.035,.012)*uHabA.w;else if(em==3)gEmi=vec3(1.,.33,.015)*uHabC.x;else if(em==4)gEmi=vec3(1.,.33,.015)*uHabC.y;else if(em==5)gEmi=vec3(1.,.86,.60)*uHabC.z;else if(em==6)gEmi=col*uHabA.z;else if(em==7)gEmi=col*uHabB.y;
surfaceAlbedo=col;
}
`;
export class Habillage extends MaterialPluginBase {
  constructor(m: PBRMaterial, private noise: BaseTexture, private atlas: BaseTexture, public livree: BaseTexture | null, public sobre: boolean) { super(m, 'Habillage', 120, { LIVREE: false, SOBRE: false }, true, false); this.registerForExtraEvents = true; this._enable(true); }
  override getClassName() { return 'Habillage'; }
  override isCompatible(l: ShaderLanguage) { return l === ShaderLanguage.GLSL; }
  override prepareDefines(d: Record<string, unknown> & never | any) { d.LIVREE = !!this.livree; d.SOBRE = this.sobre; }
  override isReadyForSubMesh() { return this.noise.isReadyOrNotBlocking() && this.atlas.isReadyOrNotBlocking() && (!this.livree || this.livree.isReadyOrNotBlocking()); }
  override getAttributes(a: string[]) { a.push('aUv', 'aTeinte', 'aMat'); }
  override getSamplers(s: string[]) { s.push('uBruit', 'uAtlas', 'uLivree'); }
  override getUniforms() { return { externalUniforms: ['uHabA', 'uHabB', 'uHabC', 'uHabD'] }; }
  override getActiveTextures(t: BaseTexture[]) { t.push(this.noise, this.atlas); if (this.livree) t.push(this.livree); }
  override hasTexture(t: BaseTexture) { return t === this.noise || t === this.atlas || t === this.livree; }
  override hardBindForSubMesh(_u: UniformBuffer, _s: Scene, _e: AbstractEngine, sub: SubMesh) {
    const e = sub.effect; if (!e) return; const h = (sub.getRenderingMesh().metadata as Meta | null)?.hab ?? VOID;
    e.setFloat4('uHabA', h.amb, h.glow, h.night, h.red); e.setFloat4('uHabB', h.lamp, h.dome, h.fade, 0); e.setFloat4('uHabC', h.left, h.right, h.head, h.dust); e.setFloat4('uHabD', h.pivot[0], h.pivot[1], h.pivot[2], 0);
    e.setTexture('uBruit', this.noise); e.setTexture('uAtlas', this.atlas); if (this.livree) e.setTexture('uLivree', this.livree);
  }
  override getCustomCode(type: string): { [k: string]: string } | null {
    return type === 'vertex' ? { CUSTOM_VERTEX_DEFINITIONS: VERT_DEF, CUSTOM_VERTEX_MAIN_END: 'vUvm=aUv;vTeinte=aTeinte;vMat=aMat;vPo=position;vNo=normal;' } : {
      CUSTOM_FRAGMENT_DEFINITIONS: FRAG_DEF, CUSTOM_FRAGMENT_BEFORE_LIGHTS: FRAG_MAIN, CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: 'metallicRoughness=vec2(gMet,gRug);',
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef REFLECTION
finalIrradiance*=uHabA.x;finalRadianceScaled*=mix(uHabA.x,1.,.15);
#endif
finalAmbient*=uHabA.x;finalEmissive+=gEmi+vec3(1.,.72,.30)*uHabA.y*(.05+.55*pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),2.5));`,
    };
  }
}
const VOID = newHab();

/** Bruit cyclique 256², quatre canaux indépendants. Les valeurs aux nœuds sont tirées une fois par octave : quinze fois plus vite qu'à chaque point. */
export const bruit = (N = 256): Uint8Array => {
  const d = new Uint8Array(N * N * 4), rnd = (x: number, y: number, s: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  [[4, 6, 1, 1.9], [8, 5, 11, 1.9], [3, 3, 23, 1.7], [12, 4, 37, 1.9]].forEach(([p0, oct, s, k], c) => {
    const T = new Float64Array(N * N); let p = p0!, a = 0.5, tot = 0;
    for (let q = 0; q < oct!; q++, a *= 0.5, p *= 2) {
      const R = new Float64Array(p * p); for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) R[y * p + x] = rnd(x, y, s! + q); tot += a;
      for (let j = 0; j < N; j++) { const y = j / N * p, Y = Math.floor(y), fy = y - Y, v = fy * fy * (3 - 2 * fy), l0 = Y * p, l1 = (Y + 1) % p * p;
        for (let i = 0; i < N; i++) { const x = i / N * p, X = Math.floor(x), fx = x - X, u = fx * fx * (3 - 2 * fx), X1 = (X + 1) % p, A = R[l0 + X]!, B = R[l0 + X1]!, C = R[l1 + X]!, E = R[l1 + X1]!; T[j * N + i]! += (A + (B - A) * u + (C - A) * v + (A - B - C + E) * u * v) * a; } }
    }
    for (let o = 0; o < N * N; o++) d[o * 4 + c] = Math.max(0, Math.min(255, ((T[o]! / tot - 0.5) * k! + 0.5) * 255));
  }); return d;
};
const makeNoise = (scene: Scene): RawTexture => {
  const N = 256, d = bruit(N);
  const t = RawTexture.CreateRGBATexture(d, N, N, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.name = 'bruit'; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t;
};

export class Materials {
  readonly noise: RawTexture; readonly atlas: DynamicTexture; readonly uni: PBRMaterial; readonly double: PBRMaterial; readonly glass: PBRMaterial; readonly glassIn: PBRMaterial; readonly all: PBRMaterial[] = [];
  readonly ghostOk: PBRMaterial; readonly ghostNo: PBRMaterial;
  /** niveau au chargement : il fixe les nuanceurs pour toute la partie, en changer arrêterait l'image */ readonly famille: Quality;
  constructor(readonly scene: Scene, public quality: Quality) {
    this.famille = quality;
    this.noise = makeNoise(scene);
    const A = quality === 'bas' ? 1024 : 2048; this.atlas = new DynamicTexture('atlas', { width: A, height: A }, scene, true); paintAtlas(this.atlas.getContext() as CanvasRenderingContext2D, A); this.atlas.update(true); this.atlas.anisotropicFilteringLevel = 8; this.atlas.hasAlpha = true;
    void document.fonts?.ready.then(() => { paintAtlas(this.atlas.getContext() as CanvasRenderingContext2D, A); this.atlas.update(true); });
    this.uni = this.make('habillage', null); this.double = this.make('habillage-double', null); this.double.backFaceCulling = false; this.double.twoSidedLighting = true;
    const glass = (n: string, a: number, c: string) => { const m = new PBRMaterial(n, scene, true); m.albedoColor = Color3.FromHexString(c).toLinearSpace(); m.metallic = 0; m.roughness = 0.06; m.alpha = a; m.backFaceCulling = false; m.useRadianceOverAlpha = true; m.useSpecularOverAlpha = true; m.environmentIntensity = 0.9; m.maxSimultaneousLights = 2; m.zOffset = -0.5; return m; };
    this.glass = glass('vitre', 0.2, '#2c3b38'); this.glassIn = glass('vitre-dedans', 0.05, '#c9dcd6');
    const gh = (n: string, c: string) => { const m = new PBRMaterial(n, scene, true); m.albedoColor = Color3.Black(); m.emissiveColor = Color3.FromHexString(c); m.unlit = false; m.alpha = 0.42; m.metallic = 0; m.roughness = 1; m.disableLighting = true; m.environmentIntensity = 0; m.backFaceCulling = true; return m; };
    this.ghostOk = gh('silhouette-ok', '#4fd67a'); this.ghostNo = gh('silhouette-non', '#e0452f');
  }
  make(name: string, livree: BaseTexture | null): PBRMaterial {
    const m = new PBRMaterial(name, this.scene, true); m.metallic = 0; m.roughness = 0.6; m.albedoColor = Color3.White(); m.maxSimultaneousLights = this.famille === 'bas' ? 3 : this.famille === 'moyen' ? 4 : 6;
    m.useHorizonOcclusion = false; new Habillage(m, this.noise, this.atlas, livree, this.famille === 'bas'); this.all.push(m); return m;
  }
  setQuality(q: Quality) { this.quality = q; }
  hab = newHab;
  /** Change la livrée d'une peinture : même nuanceur, autre image. */
  livrer(m: PBRMaterial, t: BaseTexture) { const p = m.pluginManager?.getPlugin<Habillage>('Habillage'); if (p) p.livree = t; }
  drop(m: PBRMaterial) { const i = this.all.indexOf(m); if (i >= 0) this.all.splice(i, 1); m.dispose(true, false); }

  /** Verse des groupes dans un maillage unique. `look` permet de surcharger une matière ; `uvOf` fournit les coordonnées de la livrée. */
  mesh(name: string, groups: Grp[], o: { look?: (mat: string) => Partial<Look> | null; cond?: number | ((mat: string) => number); uv?: (g: Grp, i: number) => [number, number]; mat?: PBRMaterial; atlas?: Record<string, AtlasKey> } = {}): Mesh { return dUnTrait(this.mailler(name, groups, o)); }
  /** Même travail par étapes ; `vif` garde des tampons qu'on peut retoucher sur place (usure, bosses). */
  *mailler(name: string, groups: Grp[], o: { look?: (mat: string) => Partial<Look> | null; cond?: number | ((mat: string) => number); uv?: (g: Grp, i: number) => [number, number]; mat?: PBRMaterial; atlas?: Record<string, AtlasKey>; vif?: boolean } = {}): Etapes<Mesh> {
    let nv = 0, ni = 0; for (const g of groups) { nv += g.pos.length / 3; ni += g.idx.length; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 4), M = new Float32Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), plages: Plage[] = []; let b0 = 0, q0 = 0;
    for (const g of groups) {
      const L = { ...(LOOKS[g.mat] ?? LOOKS.plastique!), ...o.look?.(g.mat) }, key = o.atlas?.[g.mat] ?? (g.mat.startsWith('@') ? g.mat.slice(1) as AtlasKey : null), c = key ? lin('#ffffff') : lin(L.c), n = g.pos.length / 3;
      const cond = typeof o.cond === 'function' ? o.cond(g.mat) : o.cond ?? 1, b = bounds([g]), sz = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] as Vec3, t = key ? T.atlas : L.t ?? 0;
      const grain = t === T.bois || t === T.parquet, r = key ? ATLAS[key] : null, thin = r ? sz.indexOf(Math.min(...sz)) : 0;
      plages.push({ mat: g.mat, i0: b0, i1: b0 + n, cond });
      for (let i = 0; i < n; i++) {
        if (i % 3000 === 2999) yield; const j = b0 + i;
        const x = g.pos[i * 3]!, y = g.pos[i * 3 + 1]!, z = g.pos[i * 3 + 2]!, nx = Math.abs(g.nor[i * 3]!), ny = Math.abs(g.nor[i * 3 + 1]!), nz = Math.abs(g.nor[i * 3 + 2]!);
        P[j * 3] = x; P[j * 3 + 1] = y; P[j * 3 + 2] = z; N[j * 3] = g.nor[i * 3]!; N[j * 3 + 1] = g.nor[i * 3 + 1]!; N[j * 3 + 2] = g.nor[i * 3 + 2]!; { const a = g.ao?.[i] ?? 1; C[j * 4] = c[0] * a; C[j * 4 + 1] = c[1] * a; C[j * 4 + 2] = c[2] * a; C[j * 4 + 3] = t + 0.45 * Math.max(0, Math.min(1, g.us?.[i * 2] ?? 0)); } /* la partie entière dit la matière, le reste l'arête exposée */ M[j * 4] = L.r; M[j * 4 + 1] = L.m ?? 0; M[j * 4 + 2] = cond; M[j * 4 + 3] = key ? (r!.glow ? 6 : 0) : (L.e === 3 && x > 0 ? 4 : L.e ?? 0) + 0.45 * Math.max(0, Math.min(1, g.us?.[i * 2 + 1] ?? 0));
        if (r) { // vignette de l'atlas étirée sur la pièce
          let u: number, v: number;
          if (g.uv.length && g.mat.startsWith('@')) { u = g.uv[i * 2]!; v = g.uv[i * 2 + 1]!; }
          else if (thin === 0) { u = (z - b.min[2]) / sz[2]; v = (y - b.min[1]) / sz[1]; if (g.nor[i * 3]! > 0) u = u; else u = 1 - u; } else if (thin === 1) { u = (x - b.min[0]) / sz[0]; v = (z - b.min[2]) / sz[2]; } else { u = (x - b.min[0]) / sz[0]; v = (y - b.min[1]) / sz[1]; if (g.nor[i * 3 + 2]! > 0) u = 1 - u; }
          U[j * 2] = r.x + u * r.w; U[j * 2 + 1] = 1 - (r.y + (1 - v) * r.h); continue;
        }
        if (t === T.livree && o.uv) { const w = o.uv(g, i); U[j * 2] = w[0]; U[j * 2 + 1] = w[1]; continue; }
        const q: [number, number, number, number] = nx >= ny && nx >= nz ? [z, y, sz[2], sz[1]] : ny >= nz ? [x, z, sz[0], sz[2]] : [x, y, sz[0], sz[1]];
        if (grain && q[3] > q[2] && t === T.bois) { U[j * 2] = q[1]; U[j * 2 + 1] = q[0]; } else if (t === T.parquet) { U[j * 2] = z; U[j * 2 + 1] = x; } else { U[j * 2] = q[0]; U[j * 2 + 1] = q[1]; }
      }
      for (const i of g.idx) I[q0++] = i + b0; b0 += n; yield;
    }
    const m = new Mesh(name, this.scene), v = !!o.vif; let fini = false;
    try { for (const [k, d, w] of [['position', P, 3], ['normal', N, 3], ['aUv', U, 2], ['aTeinte', C, 4], ['aMat', M, 4]] as const) { m.setVerticesData(k, d, v && k !== 'aUv' && k !== 'aTeinte', w); this.envoi += d.byteLength; yield; } this.envoi += I.byteLength; m.setIndices(I); if (v) toles.set(m, { P, N, M, P0: null, N0: null, plages }); fini = true; }
    finally { if (!fini) m.dispose(); } // travail abandonné en route
    m.material = o.mat ?? this.uni; metaOf(m).hab = newHab(); m.receiveShadows = true; m.isPickable = true; return m;
  }
  /** Livrée provisoire d'un pixel : la peinture existe avant son image, sans changer de nuanceur. */ get vierge(): BaseTexture { return this.pixel ??= RawTexture.CreateRGBATexture(new Uint8Array([128, 128, 128, 255]), 1, 1, this.scene, false, false); } private pixel: RawTexture | null = null;
  /** Octets envoyés à la carte depuis la dernière remise à zéro : l'étalement s'y tient. */ envoi = 0;
  /** Renvoie les sommets [i0, i1[ d'un attribut, sans recréer son tampon. */
  retoucher(m: Mesh, kind: 'position' | 'normal' | 'aMat', d: Float32Array, i0: number, i1: number) {
    const w = kind === 'aMat' ? 4 : 3, b = m.getVertexBuffer(kind)?.getBuffer(); if (!b || i1 <= i0) return; this.envoi += (i1 - i0) * w * 4;
    this.scene.getEngine().updateDynamicVertexBuffer(b, d.subarray(i0 * w, i1 * w), i0 * w * 4); // l'original reste lu par Babylon pour viser
  }
  dispose() { for (const m of [...this.all, this.glass, this.glassIn, this.ghostOk, this.ghostNo]) m.dispose(); this.noise.dispose(); this.atlas.dispose(); this.pixel?.dispose(); }
}

const shared = new WeakMap<Scene, Materials>();
/** Une seule bibliothèque de matières par scène, partagée avec Sherlock et les objets. */
export function materialsOf(scene: Scene, q: Quality = 'haut'): Materials { let m = shared.get(scene); if (!m) { shared.set(scene, m = new Materials(scene, q)); scene.onDisposeObservable.addOnce(() => shared.delete(scene)); } return m; }

/** Pare-brise : gouttes vivantes, balayage, buée de bord et voile de poussière. */
export function rainGlass(scene: Scene): ShaderMaterial {
  const m = new ShaderMaterial('pare-brise', scene, { vertexSource: `precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec2 uv;uniform mat4 world;uniform mat4 viewProjection;varying vec2 vU;varying vec3 vN;varying vec3 vW;void main(){vec4 p=world*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(world)*normal);vU=uv;gl_Position=viewProjection*p;}`,
    fragmentSource: `precision highp float;varying vec2 vU;varying vec3 vN;varying vec3 vW;uniform float reflet;uniform float coule;uniform float buee;uniform float pluie;uniform float vit;uniform float phase;uniform float actif;uniform float jour;uniform float sale;uniform vec4 pivots;uniform float bras;uniform vec3 oeil;uniform float hdr;
float h1(vec2 p);float v1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float efface(vec2 p,vec2 c){vec2 d=p-c;float r=length(d);if(r>bras||r<bras*.16)return 9.;float a=atan(d.y,d.x);float a0=.12,a1=1.98;float k=(a-a0)/(a1-a0);if(k<0.||k>1.)return 9.;float ph=fract(phase);float cur=ph;float d1=cur-k*.5;float d2=cur-(1.-k*.5);d1=d1<0.?d1+1.:d1;d2=d2<0.?d2+1.:d2;return min(d1,d2);}
vec4 gouttes(vec2 u,float s,float dens,float age){vec2 g=u*s;float col=floor(g.x);float mob=step(.72-min(vit*.022,.55),h1(vec2(col,9.)));g.y+=coule*(.35+h1(vec2(col,3.)))*mob;vec2 id=floor(g);vec2 f=fract(g)-.5;float r=h1(id);float vie=smoothstep(r*1.35+.05,r*1.35+.2,age);if(r>dens)return vec4(0.);vec2 o=(vec2(h1(id+7.),h1(id+13.))-.5)*.55;float t2=h1(id+21.);float R=(.07+.17*t2*t2)*mix(.5,1.,smoothstep(.1,.9,age));vec2 q=(f-o)/vec2(R*(1.-mob*min(vit*.012,.35)),min(.46,R*(1.+.5*h1(id+2.)+mob*vit*.05)));float d=length(q);float a=(1.-smoothstep(.82,1.,d))*vie;return vec4(q*sqrt(max(0.,1.-d*d*.5)),a,d);}
void main(){vec3 V=normalize(oeil-vW);float fr=pow(1.-abs(dot(V,normalize(vN))),4.);float age=actif>.5?min(efface(vU,pivots.xy),efface(vU,pivots.zw))*1.6:9.;
float A=0.;vec3 C=vec3(0.);float dens=pluie*.75;
for(int i=0;i<3;i++){float s=i==0?26.:(i==1?48.:95.);vec4 g=gouttes(vU+vec2(float(i)*.37,0.),s,dens*(i==2?1.15:.8),age);if(g.z>0.){float haut=smoothstep(-.7,.9,-g.y);vec3 c=mix(vec3(.95,.97,1.),vec3(.10,.13,.14),haut);float sp=smoothstep(.28,.0,length(g.xy-vec2(-.32,.42)));c=c*mix(.10,.75,jour)+sp*mix(.3,1.5,jour);float a=g.z*(.16+.45*pow(g.w,3.)+sp*.7);C=mix(C,c,a);A=A+a*(1.-A);}}
float film=sale*(.25+.8*v1(vU*7.)*v1(vU*31.+3.)+.25*v1(vU*120.))*(age>8.?.16:.035);C=mix(C,vec3(.55,.47,.36)*mix(.08,.8,jour),film/(A+film+1e-4));A=A+film*(1.-A);
if(buee>.004){float bord=smoothstep(.62,0.,vU.y)*.75+.25*v1(vU*3.);float f=buee*smoothstep(.15,.9,bord+buee*.45)*(.75+.25*v1(vU*60.))*.62*(1.-A);C=mix(C,vec3(.72,.76,.79)*mix(.03,.85,jour),f/(A+f+1e-4));A+=f*(1.-A);}
if(reflet>.01){vec3 R=reflect(-V,normalize(vN));vec2 q=vU+R.xz*vec2(.5,.35);float pl=smoothstep(.02,.0,abs(fract(q.y*3.2)-.5)-.36)*.35+.3*step(.55,fract(q.x*1.6+.2))*step(.5,fract(q.x*28.))+.35*v1(q*vec2(5.,9.));float f=(.05+.16*fr)*reflet*smoothstep(.62,.02,vU.y+.05*v1(vU*9.))*(1.-A);C=mix(C,vec3(.62,.60,.55)*pl*mix(.05,1.,jour),f/(A+f+1e-4));A+=f*(1.-A);}
A=max(A,fr*.10);gl_FragColor=vec4(hdr>0.?C*hdr:pow(C,vec3(1./2.2)),A);}` },
    { attributes: ['position', 'normal', 'uv'], uniforms: ['world', 'viewProjection', 'reflet', 'coule', 'buee', 'pluie', 'vit', 'phase', 'actif', 'jour', 'sale', 'pivots', 'bras', 'oeil', 'hdr'], needAlphaBlending: true });
  m.backFaceCulling = false; m.disableDepthWrite = true; return m;
}
/** Glace de rétroviseur : recopie la texture rendue, retournée, avec un léger assombrissement de bord. */
export function mirrorGlass(scene: Scene, tex: BaseTexture): ShaderMaterial {
  const m = new ShaderMaterial('glace', scene, { vertexSource: 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 world;uniform mat4 viewProjection;varying vec2 vU;void main(){vU=uv;gl_Position=viewProjection*world*vec4(position,1.);}',
    fragmentSource: 'precision highp float;varying vec2 vU;uniform sampler2D img;uniform float voile;void main(){vec2 e=min(vU,1.-vU);vec3 c=texture2D(img,vec2(1.-vU.x,vU.y)).rgb;gl_FragColor=vec4(c*mix(.45,1.12,smoothstep(0.,.05,min(e.x,e.y)))+vec3(.012,.016,.02)*voile,1.);}' },
    { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'voile'], samplers: ['img'] });
  m.setTexture('img', tex); m.backFaceCulling = false;
  // reflet du verre ramené à l'exposition : constant, il blanchissait la glace la nuit
  const regler = () => m.setFloat('voile', Math.min(1, 1 / Math.max(0.05, scene.imageProcessingConfiguration.exposure))); regler(); const o = scene.onBeforeRenderObservable.add(regler); m.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(o)); return m;
}
