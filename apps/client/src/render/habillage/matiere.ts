/**
 * Matière unique du décor. Elle s'appuie sur celle du bâti (mode STRUCT : soleil, brume, lampes, pluie, abris) en lui donnant ses propres
 * couches de textures, puis ajoute l'usure de chaque exemplaire, les dépôts (neige, sable, mousse) et l'occlusion cuite.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, worldMaterial } from '../world/air.ts';
import { lot, planDecor } from '../world/couches.ts';
import { LAMPS_MAX } from '../world/glsl.ts';

/** Mêmes conventions que loadLayers : couleur linéaire divisée par sa moyenne, sur 2 ; normale xy, rugosité, occlusion. */
export async function couches(scene: Scene, noms: string[], q: Quality) {
  const p = planDecor(q, noms), S = p.S, px = S * S, L = noms.length, { alb, nrm } = await lot(p);
  const mk = (data: Uint8Array, nom: string) => { const t = new RawTexture2DArray(data, S, S, L, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.name = nom; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = q === 'haut' ? 8 : q === 'moyen' ? 4 : 2; t.gammaSpace = false; return t; };
  return { alb: mk(alb, 'décor couleurs'), nrm: mk(nrm, 'décor reliefs'), octets: px * 8 * L * 4 / 3 };
}

const SOMMET = `
vT=vec4(tdata.x>200.?-1.:tdata.x,tdata.y/255.,tdata.z/255.,tdata.w);
vTint=mix(tint*tint,hinst.rgb,hab.z*step(0.,hinst.r));
vHab=vec4(hab.x,floor(hab.y*255.+.5),fract(hinst.w)/.98,floor(hinst.w)); if(hinst.r<-1.5) vHab.z=-1.;
`;
const SURFACE = `
{
  float g=vHab.y, us=clamp(vHab.z,0.,1.), dep=vHab.w, ao=dep>3.5?mix(.55,1.,vHab.x):vHab.x; /* dans une salle, l'ombre des coins d'un meuble ne doit pas gagner tout un panneau */ vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), alb=surfaceAlbedo; vec2 ux=dFdx(vUVw), uy=dFdy(vUVw);
  vec4 b1=texture(tNoise,vec2(p.x*2156.+p.z*1509.,p.z*862.)/4096.+vec2(0.,p.y*.579)), b2=texture(tNoise,vec2(p.x*7728.-p.z*6183.,-p.x*2318.)/4096.+vec2(0.,p.y*1.132)), b3=texture(tNoise,vec2((p.x+p.z)*4551./4096.,p.y*.1333));
  float creux=1.-ao, tache=b1.r*.55+b2.g*.45, lu=dot(alb,vec3(.3,.55,.15));
  if(g==1.){
    float s=1.12-us*.92, k=smoothstep(s,s+.13,tache+creux*.30), bord=smoothstep(s-.10,s+.02,tache+creux*.30)*(1.-k);
    Lay r=lay(2.,vUVw*1.3+.37,ux*1.3,uy*1.3,mix(vec3(.17,.062,.026),vec3(.30,.125,.052),b2.r));
    alb=mix(alb,alb*vec3(.62,.50,.42),bord*.7); float coul=smoothstep(.50,.80,b3.b)*us*(1.-k)*(1.-abs(normalW.y)); alb=mix(alb,alb*vec3(.80,.55,.38),coul*.55);
    alb=mix(alb,r.a,k); gRough=mix(gRough+us*.18,.92,k); gMetal*=1.-k; if(k>.02) gAO*=mix(1.,.6+.4*r.r,k);
  } else if(g==2.){
    vec3 gris=vec3(.21,.195,.17)*(.55+.9*lu/(lu+.12)); float s=1.02-us*.62, k=smoothstep(s,s+.20,tache+creux*.10+(gAO-.5)*.05);
    alb=mix(alb,mix(alb,gris,.75),k); alb=mix(alb,alb*vec3(.55,.58,.42),smoothstep(.62,.9,b1.b+creux*.5)*us*.7); gRough=clamp(gRough+us*.15,0.,1.);
  } else if(g==3.){
    float m=smoothstep(.70,1.05,b1.b*.7+max(normalW.y,0.)*.28+creux*.5+us*.25); alb=mix(alb,vec3(.075,.088,.030)*(.7+.7*b2.r),m*us*.85); alb*=mix(1.,.62+.5*b3.b,us*.7*(1.-abs(normalW.y)));
  } else if(g==4.){ alb=mix(alb,vec3(lu)*vec3(1.12,1.07,.96),us*.42*(.6+.6*b1.r)); alb*=1.-us*.28*smoothstep(.5,.85,b2.b); }
  alb=mix(alb,alb*vec3(.50,.44,.37),clamp(creux*1.15-.12,0.,.8)*(.45+.45*us));
  if(dep>3.5){ gIndoor=.5; vec3 rb=vec3(0.); for(int i=0;i<${LAMPS_MAX};i++){ vec3 L=uLampP[i].xyz-vPositionW; float d2=dot(L,L), R=uLampP[i].w; if(uLampC[i].r>0.&&d2<R*R){ float f=1.-d2/(R*R); rb+=uLampC[i].rgb*f*f/(d2+1.5); } } gGlow+=alb*rb*mix(.15,.03,uLampK.x)*ao*(1.-gMetal); if(vT.w>.05&&vT.w<1.5) gGlow=max(gGlow,mix(vec3(1.,.66,.32),alb,.4)*vT.w*2.4); } // dans une salle : le ciel compte moitié moins, et les murs renvoient la lumière des lampes jusque dans le dos des bancs ; ses lampes restent allumées en plein jour
  else if(dep>.5){
    float k=smoothstep(.38,.74,normalW.y+(b1.g-.5)*.55+(b2.b-.5)*.2-(dep>1.5?.10:0.));
    vec3 c=dep<1.5?vec3(.80,.85,.92):dep<2.5?vec3(.48,.345,.20):vec3(.080,.098,.030)*(.6+.9*b2.r); if(dep>2.5) k*=smoothstep(.45,.75,b1.b);
    alb=mix(alb,c*(.88+.2*b2.r),k); gRough=mix(gRough,dep<1.5?.7:1.,k); gMetal*=1.-k; normalW=normalize(mix(normalW,vec3(0.,1.,0.),k*.35)); if(dep<1.5&&vT.w<.5) gAO=mix(gAO,1.,k*.6);
  }
  if(vHab.z<-.5){ float n=clamp(uState.w,0.,1.); alb*=mix(1.,mix(.035,.10,smoothstep(.12,.45,dot(alb,vec3(.3,.6,.1)))),n); gRough=mix(gRough,1.,n); } // panneau de route : de face dans les phares, sa peinture claire brûlerait ; le fond baisse plus que les lettres, sinon le mot s'efface
  gAO*=ao; surfaceAlbedo=alb;
}
`;
/** Traces au sol : 0 contact, 1 huile, 2 roues, 3 feuilles mortes, 4 boue, 5 peinture usée, 6 cendres, 7 herbes et mousse des joints. */
const TRACE = `
{
  float g=floor(vTr.x+.5), gr=vTr.y; vec2 q=vUVw*2.-1.; vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); vec4 b1=texture(tNoise,p.xz*2409./4096.+gr), b2=texture(tNoise,p.xz*9526./4096.+gr*3.), b3=texture(tNoise,p.xz*37236./4096.); float a=0.; vec3 c=vec3(.03); gRough=.9; gMetal=0.; gGlow=vec3(0.); gAO=1.;
  float r=length(q);
  if(g<.5){ vec2 d=max(abs(q)-vec2(.42),0.)/.58; float k=clamp(1.-length(d),0.,1.); a=k*k*(3.-2.*k)*.62; c=vec3(.012,.011,.010); }
  else if(g<1.5){ float f=r+(b1.r-.5)*.75+(b2.g-.5)*.22; a=smoothstep(.72,.42,f)*.80*(.7+.5*b2.r); a+=smoothstep(.93,.90,b2.b+(1.-r)*.16)*0.; c=vec3(.016,.014,.013); gRough=mix(.62,.40,smoothstep(.6,.2,f)); }
  else if(g<2.5){ vec2 m=vUVw*vTr.zw; float x=abs(abs(m.x-vTr.z*.5)-(vTr.z*.5-.14)); float pav=.5+.5*smoothstep(.35,.55,fract(m.y*7.+x*3.)); a=smoothstep(.115,.075,x)*pav*(.22+.40*b1.r)*smoothstep(0.,.18,vUVw.y)*smoothstep(1.,.72,vUVw.y)*smoothstep(.30,.60,b2.g+.25); c=vec3(.022,.020,.019); }
  else if(g<3.5){ vec2 m=vUVw*vTr.zw; for(int i=0;i<3;i++){ vec2 z=m*(7.+float(i)*2.3)+float(i)*13.7+gr*50., k=floor(z), f=fract(z)-.5; float h=h21(k+gr), w=h*6.283; f+=vec2(fract(h*17.)-.5,fract(h*31.)-.5)*.5; vec2 e=mat2(cos(w),sin(w),-sin(w),cos(w))*f; float l=length(e*vec2(1.,1.75+.8*abs(e.x))); float o=step(fract(h*53.),.62*smoothstep(1.,.15,r+(b1.r-.5)*.7)); float s=smoothstep(.34,.30,l)*o; if(s>a){ a=s; c=mix(vec3(.20,.085,.020),vec3(.30,.19,.045),fract(h*91.))*(.55+.6*fract(h*7.))*(1.-.35*smoothstep(.03,.0,abs(e.y))); normalW=normalize(normalW+vec3(e.x,0.,e.y)*.8); } } gRough=.8; }
  else if(g<4.5){ float f=r+(b1.r-.5)*.8+(b2.g-.5)*.3; a=smoothstep(.85,.35,f)*.72; c=mix(vec3(.085,.062,.040),vec3(.14,.105,.070),b2.r); }
  else if(g<5.5){ a=smoothstep(.34,.62,b1.g*.5+b2.r*.5)*.72*smoothstep(1.,.96,abs(q.x))*smoothstep(1.,.985,abs(q.y)); c=vec3(.55,.53,.46); gRough=.7; }
  else if(g<6.5){ float f=r+(b1.r-.5)*.6; a=smoothstep(.9,.25,f)*.9; c=mix(vec3(.030),vec3(.16,.15,.14),b2.g*smoothstep(.6,.1,f)); }
  else { float f=r+(b1.g-.5)*.9; vec4 b4=texture(tNoise,mat2(507.,342.,-342.,507.)*p.xz/4096.+gr*7.); vec4 b5=texture(tNoise,mat2(3009.,2030.,-2030.,3009.)*p.xz/4096.+gr*5.); float j=smoothstep(.47,.60,b4.g*.42+b1.r*.38+b5.r*.20); a=smoothstep(1.,.4,f)*j*.5*smoothstep(.28,.62,b5.g*.6+b3.g*.4); c=mix(vec3(.045,.066,.018),vec3(.088,.100,.034),b5.b); }
  float w=uState.z; c*=mix(1.,.6,w); gRough=mix(gRough,gRough*.5,w); surfaceAlbedo=c; gTrace=clamp(a,0.,1.)*(1.-smoothstep(45.,75.,distance(vEyePosition.xyz,vPositionW)));
}
`;
/** Sol des aires. vTr : distances aux bords de la cour et de la place, matières, tirage ; vUVw : repère du plan, en mètres. */
const COUR = `
{
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); vec2 q=vUVw, px=dFdx(p.xz), py=dFdy(p.xz), qx=dFdx(q), qy=dFdy(q); float eye=distance(vEyePosition.xyz,vPositionW), fk=smoothstep(18.,90.,eye), pix=max(length(qx),length(qy)), hum=floor(vTr.w)*.5, gr=fract(vTr.w), al=0.;
  vec4 b1=texture(tNoise,p.xz*2156./4096.), b2=texture(tNoise,p.xz*561./4096.+gr), b3=texture(tNoise,p.xz*8715./4096.), b4=texture(tNoise,p.xz*173./4096.-gr); float mb=floor(vTr.z/16.+.001), ma=vTr.z-16.*mb; Lay o; o.a=vec3(.1); o.n=vec2(0.); o.r=.9; o.o=1.; float lisse=0.;
  for(int i=0;i<2;i++){
    float m=floor((i<1?ma:mb)+.5), d=i<1?vTr.x:vTr.y; vec3 c=i<1?vTint:vHab.rgb; if(d>1.4) continue;
    float dur=(m==1.||m==3.||m==4.||m==7.||m==9.)?1.:0., bruit=mix((b1.r-.5)*1.7+(b3.g-.5)*.6+(b2.b-.5)*1.1,(b1.r-.5)*.16+(b3.r-.5)*.05,dur), e=d+bruit, k=1.-smoothstep(mix(-.6,-.03,dur),mix(.4,.03+pix,dur),e); if(k<.004) continue;
    Lay s; c*=.84+.32*b2.r; float herbe=0.;
    if(m==0.||m==2.||m==6.){ float u=m==0.?1884./4096.:m==2.?1270./4096.:2540./4096.; s=lmix(lay(3.,p.xz*u,px*u,py*u,c),lay(3.,p.xz*floor(u*942.08+.5)/4096.+.4,px*u*.23,py*u*.23,c),.25+.5*fk); s.r=max(s.r,.86);
      if(m!=0.){ s.a=mix(s.a,c*(.8+.4*b1.g),m==2.?.62:.45); s.n*=.55; float x=abs(abs(q.y+3.8+sin(q.x*.11+gr*9.)*.5)-.82), orn=smoothstep(.34,.08,x)*smoothstep(.25,.6,b2.g+.12); s.a*=1.-.24*orn; s.n+=vec2(0.,(q.y+3.8>0.?1.:-1.))*orn*.10; }
      herbe=smoothstep(.60,.74,b2.g*.55+b1.b*.33+smoothstep(-2.4,0.,d)*.16)*(m==0.?.75:.5)*(hum>.1?1.:.15); }
    else if(m==1.){ s=lay(5.,p.xz*1720./4096.,px*.42,py*.42,c); s.a*=.86+.34*smoothstep(.35,.7,b4.r); s.n*=.8;
      float f1=abs(texture(tNoise,p.xz*362./4096.+gr*3.).r-.5), f2=abs(texture(tNoise,p.zx*694./4096.+gr*5.).b-.5), w=.0035+pix*.02, fi=max(smoothstep(w*2.2,w*.6,f1),smoothstep(w*1.8,w*.5,f2)*smoothstep(.45,.6,b2.r))*(1.-fk*.8); s.a*=1.-.72*fi; s.o*=1.-.5*fi; herbe=fi*smoothstep(.50,.62,b1.g)*.8*(hum>.1?1.:.3);
      vec2 z=q/vec2(7.7,5.3)+gr*4., zi=floor(z), zf=(fract(z)-.5)*vec2(7.7,5.3); float h=h21(zi+gr); if(h>.66){ vec2 t=vec2(1.1+1.5*fract(h*37.),.7+1.1*fract(h*91.)); zf-=vec2(fract(h*13.)-.5,fract(h*53.)-.5)*2.; float r=max(abs(zf.x)-t.x,abs(zf.y)-t.y); s.a=mix(s.a,c*mix(.45,.72,fract(h*171.))*(.9+.2*b3.r),smoothstep(.03+pix,-.03,r)); s.a*=1.-.55*smoothstep(.07+pix,.02,abs(r)); } }
    else if(m==3.){ vec2 t=vec2(1.32,.88); float r=floor(q.y/t.y); vec2 g=vec2(q.x/t.x+.5*mod(r,2.)+.13*h21(vec2(r,3.)),q.y/t.y), id=vec2(floor(g.x),r), f=(fract(g)-.5)*t; float bd=min(t.x*.5-abs(f.x),t.y*.5-abs(f.y))+(b3.r-.5)*.02, j=1.-smoothstep(.008,.026+pix,bd), h=h21(id+gr); s=lay(2.,p.xz*1516./4096.+h*7.,px*.37,py*.37,c*(.80+.40*h)*mix(vec3(1.),vec3(1.06,1.,.92),fract(h*7.))); s.a=mix(s.a,c*(.8+.4*h),.35); s.n=s.n*.35+sign(f)*smoothstep(.06,.0,bd)*.35*(1.-fk); j*=1.-fk*.6; s.a=mix(s.a,vec3(.055,.050,.036),j*.85); s.o*=1.-.45*j; s.r=max(s.r,.62); herbe=j*smoothstep(.42,.6,b2.g*.6+b1.b*.4)*.9*(hum>.1?1.:.2); }
    else if(m==4.){ s=lmix(lay(6.,q*.40,qx*.40,qy*.40,c),lay(6.,q*.40+.5,qx*.40,qy*.40,c),0.); float u=smoothstep(.52,.72,b2.g*.7+b1.b*.3); herbe=u*(1.-smoothstep(.35,.75,s.o))*.8*(hum>.1?1.:.2); s.a*=.88+.24*b4.g; }
    else if(m==5.){ float w=smoothstep(.40,.66,b2.r*.55+b1.g*.25+smoothstep(1.5,.3,abs(abs(q.y+3.8)-.85))*.34); s=lmix(lay(0.,p.xz*1577./4096.,px*.385,py*.385,c),lay(3.,p.xz*1270./4096.,px*.31,py*.31,vec3(.155,.115,.072)*(.8+.4*b1.r)),w*.85); s.r=max(s.r,.9); k*=.92; }
    else if(m==7.){ vec2 f=abs(fract(q/4.+.5*gr)-.5)*4.; float bd=2.-max(f.x,f.y), j=smoothstep(.028+pix,.010,bd), h=h21(floor(q/4.+.5*gr)); s=lay(7.,p.xz*1270./4096.,px*.31,py*.31,c*(.86+.26*h)); s.n*=.5; s.a*=1.-.35*smoothstep(.52,.80,b2.b*.6+b4.r*.4); s.a=mix(s.a,vec3(.03),j*.85); herbe=j*smoothstep(.52,.62,b1.g)*.9*(hum>.1?1.:.3); s.r=max(s.r,.7); }
    else if(m==8.){ s=lay(1.,p.xz*2253./4096.,px*.55,py*.55,c); s.a=mix(s.a,c*(.6+.8*b3.r),.4); s.r=.95; }
    else { float t=q.y/.17, id=floor(t), f=abs(fract(t)-.5), h=h21(vec2(id,1.)+gr); float j=smoothstep(.40,.47+pix*3.,f); vec2 w=vec2(q.y*.35+h*3.,q.x*.28+h*5.); s=lay(10.,w,vec2(qx.y*.35,qx.x*.28),vec2(qy.y*.35,qy.x*.28),c*(.72+.56*h)); s.a=mix(s.a,vec3(.012),j*(1.-fk)*.9); s.o*=1.-.5*j; }
    // bordure de pierre des sols durs, herbe des joints et des bords
    if(m==1.||m==3.||m==4.){ float bo=smoothstep(-.19-pix,-.17,e)*(1.-fk*.5); float jt=smoothstep(.0,.03+pix,abs(fract((q.x+q.y)*.71)-.5)*1.4); s.a=mix(s.a,vec3(.30,.285,.255)*(.7+.5*b3.r)*mix(.5,1.,jt),bo*.9); s.n*=1.-bo*.6; herbe*=1.-bo; }
    if(herbe>.02){ Lay v=lay(0.,p.xz*1597./4096.,px*.39,py*.39,vec3(.082,.108,.034)*(.75+.5*b2.r)); s=lmix(s,v,clamp(herbe,0.,1.)); }
    if(al<=0.) o=s; else o=lmix(o,s,k); lisse=mix(lisse,(m==1.||m==7.)?1.:.5,k); al=max(al,k); }
  // eau : rare et petite par temps sec, elle gagne les creux avec l'humidité. Bord mouillé progressif, fond visible au centre, ciel reflété surtout en vue rasante, moins les arbres de l'horizon
  float wet=uState.z, cw=b2.b*.52+b4.b*.36+b1.r*.12-.024+wet*.154+hum*.006, plat=smoothstep(.986,.997,normalW.y)*al*((hum>.1||wet>.2)?1.:0.), rive=smoothstep(.655,.708,cw)*plat, fl=smoothstep(.692,.736+min(.05,pix*.5),cw)*plat, ras=1.-clamp(dot(normalize(vEyePosition.xyz-vPositionW),normalW),0.,1.);
  o.a*=mix(1.,.62,max(wet,0.))*mix(1.,.50,rive); o.a=mix(o.a,o.a*.62+vec3(.004,.0045,.004),fl); o.r=mix(o.r,o.r*.65,wet); o.r=mix(o.r,.11,smoothstep(.55,.95,fl)); o.n*=(1.-.8*rive)*(1.-fl); o.n+=(b1.rg-.5)*.012*fl; float eau=mix(1.,.03,smoothstep(.02,.6,fl))*mix(1.,.35,rive*(1.-fl));
  vec3 miroir=fl>.004?miroirEau(p.xz,vEyePosition.xyz-vPositionW,vec2(b2.g*.10+b4.r*.12-.11,b3.r-.5))*fl*(1.-gIndoor):vec3(0.);
  surfaceAlbedo=o.a; normalW=normalize(normalW+vec3(o.n.x,0.,o.n.y)*.85*(1.-.6*fk)); gRough=clamp(o.r+.06,.04,1.); gAO=mix(1.,o.o,.8*(1.-fl))*eau; gMetal=0.; gGlow=miroir; gTrace=al;
}
`;
const compact = (s: string) => s.replace(/\/\/[^\n]*/g, '');
class Usure extends MaterialPluginBase {
  constructor(m: Material, private trace: boolean, private cour = false) { super(m, 'RoaderHabillage', 140, { HABILLAGE: true, HAB_TRACE: trace, HAB_COUR: cour }); this._enable(true); }
  override getClassName() { return 'RoaderHabillagePlugin'; }
  override prepareDefines(d: MaterialDefines) { d['HABILLAGE'] = true; d['HAB_TRACE'] = this.trace; d['HAB_COUR'] = this.cour; }
  override getAttributes(a: string[]) { a.push('hinst'); if (!this.trace || this.cour) a.push('hab'); }
  override getCustomCode(type: string): { [k: string]: string } | null {
    if (this.cour) return type === 'vertex' ? { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 hinst; attribute vec4 hab; varying vec4 vTr; varying vec4 vHab;', CUSTOM_VERTEX_UPDATE_WORLDPOS: 'vT=vec4(-1.,.9,0.,0.); vTint=tint; vTr=hinst; vHab=hab;' } : { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vTr; varying vec4 vHab; float gTrace;', CUSTOM_FRAGMENT_BEFORE_LIGHTS: compact(COUR), CUSTOM_FRAGMENT_BEFORE_FOG: 'finalColor.a=gTrace;' };
    if (type === 'vertex') return this.trace
      ? { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 hinst; varying vec4 vTr;', CUSTOM_VERTEX_UPDATE_WORLDPOS: 'vT=vec4(-1.,.9,0.,0.); vTint=vec3(.1); vTr=hinst;' }
      : { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 hinst; attribute vec4 hab; varying vec4 vHab;', CUSTOM_VERTEX_UPDATE_WORLDPOS: SOMMET };
    return this.trace ? { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vTr; float gTrace;', CUSTOM_FRAGMENT_BEFORE_LIGHTS: compact(TRACE), CUSTOM_FRAGMENT_BEFORE_FOG: 'finalColor.a=gTrace;' }
      : { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vHab;', CUSTOM_FRAGMENT_BEFORE_LIGHTS: compact(SURFACE) };
  }
}
/** `air` : l'état partagé du décor ; on en dérive une vue qui ne diffère que par les couches de textures. */
export function matieres(scene: Scene, air: Air, c: { alb: RawTexture2DArray; nrm: RawTexture2DArray }) {
  const vue = Object.create(air) as Air; vue.alb = c.alb; vue.nrm = c.nrm;
  const objet = worldMaterial('habillage', scene, vue, 'STRUCT'); new Usure(objet, false);
  const trace = worldMaterial('habillage traces', scene, vue, 'STRUCT'); new Usure(trace, true); trace.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; trace.alphaMode = Constants.ALPHA_COMBINE; trace.zOffset = -1.5; trace.zOffsetUnits = -4; trace.disableDepthWrite = true; trace.backFaceCulling = false;
  // les sols d'aire lisent les textures du terrain, dont ils prolongent la matière
  const cour = worldMaterial('habillage cour', scene, air, 'STRUCT'); new Usure(cour, true, true); cour.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; cour.alphaMode = Constants.ALPHA_COMBINE; cour.zOffset = -1; cour.zOffsetUnits = -2; cour.disableDepthWrite = true; cour.backFaceCulling = false;
  return { objet, trace, cour, liberer() { for (const m of [objet, trace, cour]) { const i = air.materials.indexOf(m); if (i >= 0) air.materials.splice(i, 1); m.dispose(); } c.alb.dispose(); c.nrm.dispose(); } };
}
