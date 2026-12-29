/** Matières des tissus, des poils et des yeux : PBR de Babylon, complété par de petits ajouts de nuanceur. */
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { abandonner, type Envois } from './envoi.ts';
import type { MetaPiece } from './habit.ts';
import { hex, lin, type V } from './math.ts';
import { MOTIFS_HUMAIN, type PieceHumain } from './donnees.ts';
import { GLSL_REPERE, parLampe } from './peau.ts';

/** Nombre de répétitions de la trame par mètre, et force du relief. */
const MATS = ['laine', 'eponge', 'jersey', 'toile', 'denim'];
const TRAMES: Record<string, [number, number]> = { toile: [50, 0.4], jersey: [60, 0.4], denim: [46, 0.5], laine: [34, 0.85], cuir: [14, 0.5], eponge: [24, 0.9], nylon: [30, 0.3], plastique: [6, 0.1], caoutchouc: [6, 0.15], peau: [46, 0.4] };
export class Textures {
  private l = new Map<string, Texture>(); constructor(private envois: Envois, private url: string, /** côté le plus grand, selon la qualité */ public max = 1024) {}
  /** Relief des vêtements en 512 : le grain de l'étoffe vient des trames. */
  prendre(f: string) { let t = this.l.get(f); if (!t) { t = this.envois.texture(`${this.url}/${f}`, f.endsWith('_n.webp') ? Math.min(512, this.max) : this.max); this.l.set(f, t); } return t; }
  pret() { return [...this.l.values()].every((t) => t.isReady()); }
  dispose() { for (const t of this.l.values()) abandonner(t); this.l.clear(); }
}
const pbr = (nom: string, scene: Scene) => { const m = new PBRMaterial(nom, scene); m.metallic = 0; m.roughness = 0.8; m.enableSpecularAntiAliasing = true; m.maxSimultaneousLights = 4; return m; };

class PluginTissu extends MaterialPluginBase {
  teinte: V = [1, 1, 1]; actif = 0; seconde: V = [1, 1, 1]; motif = 0; echMotif = 1; dom: V = [0.5, 0.5, 0.5]; seuil = 0.2; usure = 0; trameEch = 20; trameK = 0.5; /** tissu imprimé d'origine : la couleur choisie couvre l'impression, seuls les plis restent */ couvre = false;
  constructor(m: PBRMaterial, private relief: Texture | null, private trame: Texture) { super(m, 'HumainTissu', 200, { HUMAINTISSU: false, HTISSUN: false, HMOTIF: false, HCOUVRE: false }); this._enable(true); }
  override getClassName() { return 'PluginTissu'; }
  override isCompatible() { return true; }
  override prepareDefines(d: Record<string, unknown>) { d.HUMAINTISSU = true; d.HTISSUN = !!this.relief; d.HMOTIF = this.motif > 0; d.HCOUVRE = this.couvre; }
  override getSamplers(s: string[]) { s.push('hTrame', 'hRelief'); }
  override getUniforms() { return { ubo: ['hT', 'hT2', 'hDom', 'hK'].map((name) => ({ name, size: 4, type: 'vec4' })), fragment: 'uniform vec4 hT;uniform vec4 hT2;uniform vec4 hDom;uniform vec4 hK;' }; }
  override getActiveTextures(a: BaseTexture[]) { a.push(this.trame); if (this.relief) a.push(this.relief); }
  override hasTexture(x: BaseTexture) { return x === this.trame || x === this.relief; }
  override isReadyForSubMesh() { return this.trame.isReady() && (!this.relief || this.relief.isReady()); }
  override bindForSubMesh(u: UniformBuffer) {
    u.updateFloat4('hT', ...this.teinte, this.actif); u.updateFloat4('hT2', ...this.seconde, this.motif); u.updateFloat4('hDom', ...this.dom, this.seuil); u.updateFloat4('hK', this.trameEch, this.trameK, this.usure, this.echMotif);
    u.setTexture('hTrame', this.trame); if (this.relief) u.setTexture('hRelief', this.relief);
  }
  override getCustomCode(type: string): Record<string, string> | null {
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D hTrame;
#ifdef HTISSUN
uniform sampler2D hRelief;
#endif
${GLSL_REPERE}
float hB(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float hBande(float x,float l){float w=fwidth(x)+1e-4;float f=abs(fract(x)-.5);return smoothstep(l*.5+w,l*.5-w,f);}`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `float hRug=0.;{vec2 uv=vAlbedoUV;vec4 tr=texture2D(hTrame,uv*hK.x);float us=hK.z;
vec3 src=albedoTexture.rgb;float s1=max(src.r+src.g+src.b,.16),s2=max(hDom.r+hDom.g+hDom.b,.16);float ec=dot(abs(src/s1-hDom.rgb/s2),vec3(1.));float lr=dot(src,vec3(.3,.55,.15))/max(dot(hDom.rgb,vec3(.3,.55,.15)),.06);
float mq=(1.-smoothstep(hDom.a,hDom.a*1.7,ec))*(1.-smoothstep(2.4,3.6,lr));vec3 t=hT.rgb;
#ifdef HCOUVRE
mq=1.;lr=clamp(mix(1.,dot(texture2D(albedoSampler,uv,5.).rgb,vec3(.3,.55,.15))/max(dot(hDom.rgb,vec3(.3,.55,.15))*1.5,.06),.3),.75,1.15);
#endif
#ifdef HMOTIF
{vec2 q=uv*hK.w;int m=int(hT2.a+.5);float k=0.;
if(m==1)k=hBande(q.x*9.,.38);else if(m==2)k=hBande(q.y*11.,.42);else if(m==3){k=(hBande(q.x*7.,.5)+hBande(q.y*7.,.5))*.5;}
else if(m==4){float a=hBande(q.x*4.,.42),b=hBande(q.y*4.,.42);k=(a+b)*.38;t=mix(t,t*.45,hBande(q.x*4.+.31,.05)+hBande(q.y*4.+.31,.05));t=mix(t,vec3(.75,.6,.2),.7*max(hBande(q.x*4.+.12,.025),hBande(q.y*4.+.12,.025)));}
else if(m==5){vec2 g=q*9.;g.x+=.5*floor(mod(g.y,2.));float d=length(fract(g)-.5);float w=fwidth(d);k=1.-smoothstep(.26-w,.26+w,d);}
else if(m==6)k=hBande(q.x*14.+abs(fract(q.y*7.)-.5)*2.,.5);else if(m==7){float n=hB(q*9.)*.6+hB(q*21.+4.)*.4;float w=fwidth(n)+.004;k=smoothstep(.52-w,.52+w,n);t=mix(t,t*.35,smoothstep(.60-w,.60+w,hB(q*8.+31.)*.6+hB(q*19.)*.4));}
else if(m==8)k=step(.5,fract((floor(q.x*8.)+floor(q.y*8.))*.5));t=mix(t,hT2.rgb,clamp(k,0.,1.));}
#endif
vec3 base=mix(surfaceAlbedo,t*clamp(pow(max(lr,.02),1.25),.12,1.9),hT.a*mq);
// usure : clairs délavés, salissures vers le bas des plis
float n=hB(uv*7.)*.55+hB(uv*19.+3.)*.3+hB(uv*61.)*.15;float g=dot(base,vec3(.33));base=mix(base,mix(vec3(g),base,.62)*1.22+.012,us*.55*smoothstep(.35,.75,n));float sale=smoothstep(.60-.22*us,.80-.1*us,hB(uv*5.+17.)*.6+hB(uv*23.+7.)*.4)*us;base=mix(base,base*vec3(.46,.37,.27),sale*.75);
base*=mix(1.,.70+.52*tr.b,hK.y);surfaceAlbedo=base;hRug=sale*.15;
mat3 b=repereUV(normalW,vPositionW,uv);vec2 x=nTex(tr).xy*hK.y;
#ifdef HTISSUN
x+=nTex(texture2D(hRelief,uv)).xy*1.15;
#endif
normalW=normalize(b*vec3(x,1.));
#ifdef TWOSIDEDLIGHTING
#endif
}`,
      '!float microSurface=reflectivityOut\\.microSurface;': 'reflectivityOut.roughness=clamp(reflectivityOut.roughness+hRug,.05,1.);reflectivityOut.microSurface=1.-reflectivityOut.roughness;float microSurface=reflectivityOut.microSurface;',
    };
  }
}
export function matiereTissu(scene: Scene, tx: Textures, m: MetaPiece, p: PieceHumain): PBRMaterial {
  const r = pbr(`tissu_${m.id}`, scene); r.albedoTexture = tx.prendre(`habits/${m.id}_c.webp`); { const mat = MATS.includes(m.trame), lui = ['cuir', 'nylon', 'caoutchouc'].includes(m.trame); /* coton, laine et toile restent mats au soleil ; ciré, cuir et caoutchouc luisent doucement */ r.roughness = mat ? Math.max(0.92, m.rug) : lui ? Math.max(m.trame === 'nylon' ? 0.5 : 0.42, m.rug) : m.rug; r.specularIntensity = mat ? 0.35 : lui ? 0.7 : 1; } r.metallic = m.metal ?? 0; r.backFaceCulling = false; r.twoSidedLighting = true;
  if (m.alpha) { r.albedoTexture.hasAlpha = true; r.useAlphaFromAlbedoTexture = true; r.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATESTANDBLEND; r.needDepthPrePass = false; }
  if (MATS.includes(m.trame)) { r.sheen.isEnabled = true; r.sheen.intensity = m.trame === 'laine' || m.trame === 'eponge' ? 0.35 : 0.14; r.sheen.color = p.c ? new Color3(...lin(hex(p.c))) : new Color3(0.4, 0.4, 0.4); r.sheen.roughness = 0.6; }
  const [e, k] = TRAMES[m.trame] ?? TRAMES.toile!, g = new PluginTissu(r, m.nor ? tx.prendre(`habits/${m.id}_n.webp`) : null, tx.prendre(`peau/trame_${TRAMES[m.trame] ? m.trame : 'toile'}.webp`));
  g.trameEch = Math.round(m.mpuv * e); g.trameK = k; g.dom = (m.dom as V | undefined) ?? [0.5, 0.5, 0.5]; g.seuil = 0.16 + (g.dom[0] + g.dom[1] + g.dom[2] < 0.6 ? 0.25 : 0); g.usure = p.u ?? 0.25; g.couvre = !!p.m && (m.uni ?? 1) < 0.85 && ['haut', 'bas', 'veste', 'combinaison'].includes(m.cat); g.actif = p.c ? 1 : 0; g.motif = p.m ? MOTIFS_HUMAIN.indexOf(p.m) : 0;
  if (p.c) g.teinte = lin(hex(p.c)); if (g.motif) { g.seconde = lin(hex(p.c2 ?? '#e8dcc4')); if (!p.c) { g.actif = 1; g.teinte = lin(g.dom); } g.echMotif = (m.mpuv * (g.couvre && m.cat === 'haut' ? 1.6 : 0.8)) / (p.em ?? 1); }
  if (g.couvre && !p.c) { g.actif = 1; g.teinte = lin(g.dom); }
  return r;
}

/** Poils en cartes : reflet le long des mèches, racines sombres, bords fondus par l'anticrénelage. r = opacité, g = variation de mèche, b = profondeur. */
class PluginPoil extends MaterialPluginBase {
  couleur: V = [0.1, 0.06, 0.04]; pointe: V = [0.1, 0.06, 0.04]; gris = 0; coupe = 1.35; brillance = 1;
  constructor(m: PBRMaterial, private simple: boolean) { super(m, 'HumainPoil', 200, { HUMAINPOIL: false, HPOILSIMPLE: false }); this._enable(true); }
  override getClassName() { return 'PluginPoil'; }
  override isCompatible() { return true; }
  override prepareDefines(d: Record<string, unknown>) { d.HUMAINPOIL = true; d.HPOILSIMPLE = this.simple; }
  override getUniforms() { return { ubo: ['hC', 'hP', 'hG'].map((name) => ({ name, size: 4, type: 'vec4' })), fragment: 'uniform vec4 hC;uniform vec4 hP;uniform vec4 hG;' }; }
  override bindForSubMesh(u: UniformBuffer) { u.updateFloat4('hC', ...this.couleur, this.gris); u.updateFloat4('hP', ...this.pointe, this.coupe); u.updateFloat4('hG', this.brillance, this.coupe, 0, 0); }
  override getCustomCode(type: string): Record<string, string> | null {
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `vec3 hTan;float hVar;float hProf;vec3 hReflet;vec3 hLueur;
float hNiv(){return log2(max(length(vec2(dFdx(vAlbedoUV.x),dFdy(vAlbedoUV.x)))*1024.,.5));}
${GLSL_REPERE}`,
      '!vec3 surfaceAlbedo=albedoOpacityOut\\.surfaceAlbedo;float alpha=albedoOpacityOut\\.alpha;': `vec3 surfaceAlbedo=vec3(0.);float alpha=1.;{
#ifdef HPOILSIMPLE
float ha=albedoTexture.a;hVar=.5;float prof=1.;
#else
float ha=albedoTexture.r;hVar=albedoTexture.g;float prof=albedoTexture.b*mix(.42,1.,clamp(floor(vAlbedoUV.x)/3.,0.,1.));
if(fract(vAlbedoUV.x)>.75)prof*=.22+.95*smoothstep(.12,.85,abs(dot(normalize(vNormalW),viewDirectionW))); // tresse et dreadlock sont rondes : le bord tourne et s'assombrit, sinon elles se fondent en ruban
#endif
ha=clamp(ha*hG.y*(1.+.10*max(0.,hNiv())+.55*max(0.,hNiv()-3.2)),0.,1.);if(ha<.10)discard;alpha=ha;
{float ni=hNiv();hVar=mix(.5,hVar,clamp(1.25-ni*.45,.12,1.));}float bout=1.-vAlbedoUV.y;vec3 c=mix(hC.rgb,hP.rgb,smoothstep(.2,1.,bout));float gr=smoothstep(1.-hC.a-.12,1.-hC.a+.12,fract(hVar*7.31+.13));if(hC.a>.01)c=mix(c,vec3(.44,.43,.42),gr*.85);
c*=mix(.55,2.1,hVar*hVar);c*=mix(.35,1.,prof);hProf=prof;surfaceAlbedo=c;}`,
      // une mèche prise par la tranche n'est pas un miroir : sans cela, une lampe derrière la tête blanchit les pointes ; le reflet rasant reste faible et prend la teinte du cheveu, un peu plus vif sur les cheveux noirs qui sinon s'éteignent
      '!vec3 specularEnvironmentR90=reflectivityOut\\.colorReflectanceF90;': `{vec3 ras=mix(vec3(1.),surfaceAlbedo/max(max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b)),1e-4),.7)*(.05+.09*hProf)*mix(2.4,1.,smoothstep(.015,.09,max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b))));reflectivityOut.colorReflectanceF90*=ras;reflectivityOut.reflectanceF90*=ras;}vec3 specularEnvironmentR90=reflectivityOut.colorReflectanceF90;`,
      // deux reflets le long de la mèche, un clair puis un teinté, pour chaque lampe : ce sont eux qui font luire un cheveu noir
      ...parLampe(`hLueur=vec3(0.);{vec3 h=preInfo.H;vec3 t1=normalize(hTan+normalW*(.10+(hVar-.5)*.25)),t2=normalize(hTan-normalW*(.12-(hVar-.5)*.3));float a1=dot(t1,h),a2=dot(t2,h);float s1=pow(max(1.-a1*a1,0.),70.),s2=pow(max(1.-a2*a2,0.),22.);float nd=dot(normalW,preInfo.L),nl=clamp(nd*.6+.4,0.,1.)*(.3+.7*smoothstep(-.25,.45,nd)); // à contre-jour, les pointes ne blanchissent pas
hLueur=LAMPE*preInfo.attenuation*nl*((vec3(.016)+surfaceAlbedo*.36)*s1+(vec3(.006,.0052,.0046)+surfaceAlbedo*.30)*s2)*hProf*hG.x;}`, 'hReflet+=hLueur*shadow;'),
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `hReflet=vec3(0.);{mat3 b=repereUV(normalW,vPositionW,vAlbedoUV);hTan=normalize(b[1]);float dec=(hVar-.5)*.5;normalW=normalize(normalW+hTan*dec*.35+b[0]*(hVar-.5)*.45);}`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
finalDiffuse+=hReflet*vLightingIntensity.x;`,
    };
  }
}
export function matierePoil(scene: Scene, tex: Texture, couleur: string, gris: number, o: { simple?: boolean; coupe?: number; brillance?: number; pointe?: number } = {}): PBRMaterial {
  const r = pbr('poil', scene); r.albedoTexture = tex; tex.hasAlpha = true; r.roughness = 0.75; r.backFaceCulling = false; r.twoSidedLighting = !!o.simple; r.specularIntensity = 0.12; r.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE;
  const g = new PluginPoil(r, !!o.simple), c = lin(hex(couleur)); g.couleur = [c[0] * 2, c[1] * 2, c[2] * 2]; const p = o.pointe ?? 1.9; g.pointe = [c[0] * p, c[1] * p, c[2] * p * 0.95]; g.gris = gris; g.coupe = o.coupe ?? 1.35; g.brillance = o.brillance ?? 1; return r;
}

/** Œil : iris teinté depuis une texture bleue, limbe assombri, ombre des paupières. */
class PluginIris extends MaterialPluginBase {
  g: V = [0.2, 0.1, 0.05]; d: V = [0.2, 0.1, 0.05]; pupille = 1;
  constructor(m: PBRMaterial) { super(m, 'HumainIris', 200, { HUMAINIRIS: false }); this._enable(true); }
  override getClassName() { return 'PluginIris'; }
  override isCompatible() { return true; }
  override prepareDefines(d: Record<string, unknown>) { d.HUMAINIRIS = true; }
  override getUniforms() { return { ubo: ['hIg', 'hId'].map((name) => ({ name, size: 4, type: 'vec4' })), fragment: 'uniform vec4 hIg;uniform vec4 hId;' }; }
  override bindForSubMesh(u: UniformBuffer) { u.updateFloat4('hIg', ...this.g, this.pupille); u.updateFloat4('hId', ...this.d, this.pupille); }
  override getCustomCode(type: string): Record<string, string> | null {
    return type !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{vec2 a=vec2(.293,.292),b=vec2(.706,.703);bool gauche=distance(vAlbedoUV,a)<distance(vAlbedoUV,b);vec2 q=vAlbedoUV-(gauche?a:b);float r=length(q)/.115;vec4 k=gauche?hIg:hId;
float lu=dot(albedoTexture.rgb,vec3(.25,.45,.3));vec3 ir=k.rgb*(.25+3.4*lu*lu*2.2)+vec3(.012);ir=mix(ir,ir*vec3(1.5,1.25,.8),smoothstep(.62,.32,r)*.5);float pu=1.-smoothstep(.27*k.a,.34*k.a,r);ir=mix(ir,vec3(.004),pu);float li=smoothstep(.80,1.02,r);ir*=1.-.75*smoothstep(.7,.98,r);
vec3 sc=mix(vec3(dot(surfaceAlbedo,vec3(.33))),surfaceAlbedo,.7)*vec3(.86,.84,.83);sc*=1.-.55*smoothstep(1.35,2.1,r);surfaceAlbedo=mix(ir,sc,li);}` };
  }
}
export function matiereOeil(scene: Scene, tx: Textures, g: string, d: string) { const m = pbr('oeil', scene); m.albedoTexture = tx.prendre('habits/yeux_c.webp'); m.roughness = 0.35; const p = new PluginIris(m); p.g = lin(hex(g)); p.d = lin(hex(d)); return m; }
export function matiereCornee(scene: Scene) { const m = pbr('cornee', scene); m.albedoColor = Color3.Black(); m.roughness = 0.04; m.metallic = 0; m.alpha = 0.06; m.indexOfRefraction = 1.45; m.useRadianceOverAlpha = true; m.useSpecularOverAlpha = true; m.disableDepthWrite = true; return m; }
export function matiereSimple(scene: Scene, nom: string, t: Texture | null, rug: number, c?: V) { const m = pbr(nom, scene); m.roughness = rug; if (t) m.albedoTexture = t; if (c) m.albedoColor = new Color3(...c); return m; }
export function matiereVerre(scene: Scene, c: V = [0.8, 0.95, 0.95], a = 0.12) { const m = pbr('verre', scene); m.albedoColor = new Color3(...c); m.alpha = a; m.roughness = 0.04; m.useRadianceOverAlpha = true; m.useSpecularOverAlpha = true; m.backFaceCulling = false; return m; }
