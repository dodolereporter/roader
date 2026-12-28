/**
 * Matières des bâtiments. Elles s'appuient sur celle du bâti (mode STRUCT : soleil, brume, lampes, pluie, abris) avec leurs propres couches de
 * textures, puis ajoutent teinte et usure par exemplaire, occlusion cuite, et le sol des cours (terre tassée, ornières, huile, flaques).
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
import { lot, planBati } from '../world/couches.ts';

/** Couleur linéaire divisée par sa moyenne, sur 2 (l'occlusion y est déjà) ; relief moitié moins large : normale xy, rugosité. */
export async function couches(scene: Scene, base: string, noms: readonly string[], q: Quality) {
  const p = planBati(q, noms, base), { S, R } = p, L = noms.length, { alb, nrm } = await lot(p);
  const mk = (data: Uint8Array, n: number, nom: string) => { const t = new RawTexture2DArray(data, n, n, L, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.name = nom; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = q === 'haut' ? 12 : q === 'moyen' ? 6 : 2; t.gammaSpace = false; return t; };
  return { alb: mk(alb, S, 'bâtiments couleurs'), nrm: mk(nrm, R, 'bâtiments reliefs'), octets: (S * S + R * R) * 4 * L * 4 / 3 };
}

const SOMMET = `
float fin=floor(hinst.w/16.), hi=hinst.w-16.*fin; // fin de portée, par pas de 2 m : l'objet descend au ras du sol avant de quitter la liste
if(fin>.5){ vec3 pied=finalWorld[3].xyz; float k=clamp((2.*fin-distance(vEyePosition.xyz,pied))/(.3*fin),0.,1.); worldPos.y=mix(pied.y-.25,worldPos.y,k); vPositionW=worldPos.xyz; }
float abri=step(7.5,hi), hw=hi-8.*abri; // objet à l'abri d'un bâtiment
vT=vec4(tdata.x>200.?-1.:tdata.x,tdata.y/255.,tdata.z/255.,tdata.w<.5?4.*abri:tdata.w);
vTint=mix(tint*tint,hinst.rgb,hab.z*step(0.,hinst.r));
vHab=vec4(hab.x,floor(hab.y*255.+.5),clamp(fract(hw)/.98+hab.w,0.,1.),floor(hw));
`;
/** Une paroi que le soleil rase se faisait de l'ombre à elle-même, en stries : l'ombre se lit un peu devant la surface, davantage dans les zones lointaines. */
const OMBRE = [0, 1, 2, 3].map((k) => `#if defined(SHADOWS) && defined(SHADOWCSM${k}) && defined(NORMAL)\nfor(int i=0;i<SHADOWCSMNUM_CASCADES${k};i++){ vPositionFromLight${k}[i]+=lightMatrix${k}[i]*vec4(normalize(vNormalW)*(.035*pow(2.3,float(i))),0.); }\n#endif\n`).join('');
/** Usure selon le genre : 1 métal, 2 bois, 3 maçonnerie, 4 toile et gomme. */
const SURFACE = `
{
  float g=floor(vHab.y+.5), us=vHab.z, dep=floor(vHab.w+.5), ao=vHab.x; // genre et dépôt sont interpolés : sans arrondi, un pixel sur deux perdait son usure
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), alb=surfaceAlbedo; vec2 ux=dFdx(vUVw), uy=dFdy(vUVw); float loin=1.-smoothstep(70.,260.,distance(vEyePosition.xyz,vPositionW));
  vec4 b1=texture(tNoise,vec2(p.x*2156.+p.z*1509.,p.z*862.)/4096.+vec2(0.,p.y*.579)), b2=texture(tNoise,vec2(p.x*7728.-p.z*6183.,-p.x*2318.)/4096.+vec2(0.,p.y*1.132)), b3=texture(tNoise,vec2((p.x*1120.+p.z*855.)/4096.,p.y*.047)), b4=texture(tNoise,vec2(p.x*561.+p.z*505.,p.z*112.)/4096.+vec2(0.,p.y*.0959));
  float creux=1.-ao, tache=b1.r*.55+b2.g*.45, lu=dot(alb,vec3(.3,.55,.15)), mur=1.-abs(normalW.y);
  if(g==1.){
    float s=1.10-us*.62, k=smoothstep(s-.02,s+.17,tache+creux*.28+(b4.r-.5)*.35), bord=smoothstep(s-.09,s+.02,tache+creux*.28+(b4.r-.5)*.35)*(1.-k);
    Lay r=lay(14.,vUVw*1.3+.37,ux*1.3,uy*1.3,mix(vec3(.15,.060,.028),vec3(.27,.118,.052),b2.r));
    alb=mix(alb,vec3(lu)*vec3(1.04,1.,.93),us*.30); alb*=1.-us*.22*b4.g;
    alb=mix(alb,alb*vec3(.58,.46,.38),bord*.75); float coul=smoothstep(.52,.80,b3.b)*us*(1.-k)*mur; alb=mix(alb,alb*vec3(.76,.54,.40),coul*.6);
    alb=mix(alb,r.a,k); gRough=mix(gRough+us*.28,.94,k); gMetal*=(1.-k)*(1.-us*.35); 
    float pou=smoothstep(.25,.95,normalW.y)*us*(.45+.5*b1.g); alb=mix(alb,vec3(.20,.165,.115),pou*.55); gRough=mix(gRough,.95,pou);
  } else if(g==2.){
    vec3 gris=vec3(.21,.195,.17)*(.55+.9*lu/(lu+.12)); float s=1.02-us*.62, k=smoothstep(s,s+.20,tache+creux*.10);
    alb=mix(alb,mix(alb,gris,.75),k); alb=mix(alb,alb*vec3(.55,.58,.42),smoothstep(.62,.9,b1.b+creux*.5)*us*.7); gRough=clamp(gRough+us*.15,0.,1.);
  } else if(g==3.){
    float toit=step(2.5,vT.x)*step(vT.x,4.5);
    if(toit>.5){ // toit : une seconde lecture décalée en rangs entiers casse la répétition ; chaque pièce a sa nuance, le bas du pan est plus sombre
      float ard=step(3.5,vT.x); vec2 dec=mix(vec2(.3913,.5),vec2(.4167,.41379),ard); Lay q=lay(vT.x,vUVw+dec,ux,uy,vTint); float k=smoothstep(.42,.58,b2.r*.5+b3.r*.5); alb=mix(alb,q.a,k); lu=dot(alb,vec3(.3,.55,.15));
      vec2 pc=vUVw*mix(vec2(8.7,4.4),vec2(12.,29.),ard); pc.x+=.5*mod(floor(pc.y),2.)*ard; float pp=max(fwidth(pc.x),fwidth(pc.y)), nu=(h21(floor(pc))-.5)*(1.-smoothstep(.25,.9,pp)); alb*=1.+nu*mix(.26,.22,ard); alb=mix(alb,alb*mix(vec3(1.16,1.0,.82),vec3(1.10,1.03,.92),ard),smoothstep(.2,.45,nu)*.8);
      alb*=.86+.28*b4.g; alb=mix(alb,vec3(.115,.118,.085)*(.8+.5*b2.r),smoothstep(.60,.86,b1.g*.55+b2.b*.45+(b4.r-.5)*.5)*(.18+.5*us)); // lichens
    }
    // enduit : la lèpre du mur suit l'âge de la maison ; dedans, un simple lait de chaux
    float ded=step(3.5,vT.w); us*=1.-.75*ded; if(vT.x<.5){ vec3 t=max(vTint,vec3(.004)); alb=t*mix(vec3(1.),clamp(alb/t,vec3(.35),vec3(1.5)),mix(.14+.62*us*us,.12,ded)); }
    float m=smoothstep(.74,1.08,b1.b*.6+max(normalW.y,0.)*.30+creux*.5+us*.22+(b4.b-.5)*.35); alb=mix(alb,vec3(.075,.085,.034)*(.7+.7*b2.r),m*us*.45);
    alb*=mix(1.,.80+.26*b3.b,us*.55*mur*loin); if(toit<.5&&ded<.5){ float cou=smoothstep(.55,.85,texture(tNoise,vec2((p.x*2300.+p.z*1900.)/4096.,p.y*.021)).g)*mur*smoothstep(1.,.62,ao+.12*b3.r); alb*=1.-cou*(.16+.30*us); } alb*=1.+(b4.r-.5)*.34*(.4+us); alb=mix(alb,alb*vec3(.86,.80,.70),smoothstep(.45,.8,b4.g)*us*.8);
  } else if(g==4.){ alb=mix(alb,vec3(lu)*vec3(1.12,1.07,.96),us*.42*(.6+.6*b1.r)); alb=mix(alb,vec3(.17,.145,.105),us*.28*smoothstep(.3,.9,b2.b)); }
  alb=mix(alb,alb*vec3(.50,.44,.37),clamp(creux*1.10-.12,0.,.75)*(.45+.45*us));
  if(dep>.5){
    float k=smoothstep(.38,.74,normalW.y+(b1.g-.5)*.55+(b2.b-.5)*.2-(dep>1.5?.10:0.));
    vec3 c=dep<1.5?vec3(.80,.85,.92):dep<2.5?vec3(.48,.345,.20):vec3(.080,.098,.030)*(.6+.9*b2.r); if(dep>2.5) k*=smoothstep(.45,.75,b1.b);
    alb=mix(alb,c*(.88+.2*b2.r),k); gRough=mix(gRough,dep<1.5?.7:1.,k); gMetal*=1.-k; if(dep<1.5&&vT.w<.5) gAO=mix(gAO,1.,k*.6);
  }
  if(vT.w>3.5) gRough=max(gRough,.84*(1.-gMetal)); // à l'intérieur, pas de reflet du ciel sur les murs ni la dalle
  if(vT.w>3.5&&vT.w<4.5){ float jour=dot(uAmb.rgb*.8+uSunCol.rgb*max(uSun.y,0.)*.318,vec3(.3,.6,.1)); gGlow+=alb*vec3(1.08,.97,.80)*jour*.20*ao; } // lumière renvoyée par les murs et le sol : le jour entre par les ouvertures sans tout bleuir
  // de près, un grain fin : veines du bois, sable de l'enduit et du joint
  if((g==2.||g==3.)&&mur>.5&&(vT.x<2.5||vT.x>5.5&&vT.x<16.5)){ float pr=1.-smoothstep(3.5,10.,distance(vEyePosition.xyz,vPositionW)); if(pr>0.){ vec2 e=g==2.?(vT.x>14.5?vec2(2.6,3.4):vec2(3.1,5.3)):vec2(5.7); Lay d=lay(g==2.?15.:16.,vUVw*e+.23,ux*e,uy*e,vec3(.5)); alb*=1.+(dot(d.a,vec3(.667))-1.)*pr*(g==2.?.55:.30); vec3 tg=normalize(cross(vec3(0.,1.,0.),normalW)); normalW=normalize(normalW+(tg*d.n.x+vec3(0.,1.,0.)*d.n.y)*pr*(g==2.?.22:.42)); } }
  if(vT.w>1.5&&vT.w<2.5&&g<4.5){ // vitre : on suit le regard dans une pièce qui n'a pas de géométrie ; le jour y entre par la fenêtre, la nuit sa lampe l'éclaire
    float jour=dot(uAmb.rgb*.8+uSunCol.rgb*max(uSun.y,0.)*.318,vec3(.3,.6,.1)); interieur(normalize(normalW),vUVw,ux,uy,b1.r,jour,alb,gGlow); gRough=.09; }
  else if(vT.w>1.5&&vT.w<2.5){ // chaque pièce a sa lampe (télé, néon, abat-jour), ses rideaux et son plafond ; une boutique montre ses rayons
    vec2 c=floor(vUVw+.5), f=vUVw+.5-c; float q=h21(c+vec2(7.3,2.1)), q2=h21(c+vec2(1.7,9.2)); vec3 t=q<.12?vec3(.30,.75,2.2):q<.34?vec3(.62,.80,1.05):q<.62?vec3(1.05,.72,.45):vec3(1.,.95,.90); float l;
    if(c.y>7.5){ float e=fract(f.y*4.+.1), ob=h21(floor(vec2(f.x*17.,f.y*4.+.1))+c); l=.10+.50*smoothstep(.62,1.,f.y)+.26*smoothstep(.16,.24,e)*(1.-smoothstep(.45+.4*ob,.52+.4*ob,e))*(.35+.65*ob)*step(f.y,.80); t=mix(vec3(1.,.93,.80),vec3(1.05,.72,.45),ob*.6*step(f.y,.8)); }
    else { float ri=smoothstep(.20+.10*q2,.13+.10*q2,min(f.x,1.-f.x)), pli=.72+.28*sin(f.x*95.+q*9.), lampe=exp(-dot((f-vec2(.35+.3*q2,.72))*vec2(1.5,2.2),(f-vec2(.35+.3*q2,.72))*vec2(1.5,2.2))*5.), meuble=step(f.y,.16+.20*h21(c+floor(f.x*4.))); l=mix((.16+.62*lampe)*(1.-.65*meuble),.42*pli,ri); }
    gGlow*=t*l*(.8+.4*b1.r)*mix(1.,.55,step(q,.12));
    { float jour=dot(uAmb.rgb*.8+uSunCol.rgb*max(uSun.y,0.)*.318,vec3(.3,.6,.1)); gGlow+=vec3(.30,.26,.21)*jour*(c.y>7.5?.075:.03); } // de loin, la même clarté moyenne que la pièce vue de près
    if(g>4.5){ float k=croisee(vUVw,abs(ux)+abs(uy)); alb=mix(vec3(.016,.020,.023),vTint*(.85+.2*b2.r),k); gRough=mix(gRough,.62,k); gGlow*=1.-k; } }
  if(vT.x>16.5&&vT.x<17.5) gGlow+=alb*uLampK.x*.085; // écriteaux : peinture claire qu'une petite rampe éclaire la nuit
  gAO*=ao; surfaceAlbedo=alb;
}
`;
const VERRE = `
{ float us=vHab.z; vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); vec4 b=texture(tNoise,vec2((p.x+p.z)*1.25,p.y*1.25)); float f=1.-max(dot(viewDirectionW,normalW),0.); gVerre=clamp(.30+.62*f*f*f+us*.26*smoothstep(.35,.9,b.r),0.,.95); surfaceAlbedo=mix(vec3(.012,.016,.016),vec3(.20,.17,.12),us*us*us*(.25+.65*smoothstep(.2,.8,b.g))); gRough=mix(.05,.62,us*b.r); /* poussière : une vitre d'épave est voilée, pas noire */ gMetal=0.; gAO=1.; }
`;
/** Sol des cours : tdata = distance à l'axe de la voie la plus proche, retrait au bord, genre, huile ; hab libre. */
const COUR = `
{
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); float dv=-1.-vT.x, bord=vT.y, genre=floor(vT.z+.5), gras=vT.w; vec2 q=p.xz, dx=dFdx(q), dy=dFdy(q); vec4 b1=texture(tNoise,q*178./4096.), b2=texture(tNoise,q*671./4096.+.31), b3=texture(tNoise,q*2409./4096.), b4=texture(tNoise,q*8715./4096.);
  vec3 terre=mix(vec3(.150,.112,.076),vec3(.235,.185,.130),b1.r)*(.82+.30*b2.g); Lay t=lmix(lay(10.,q*1781./4096.,dx/2.3,dy/2.3,terre),lay(10.,q.yx*532./4096.,dx.yx/7.7,dy.yx/7.7,terre),.4);
  vec3 gc=mix(vec3(.245,.225,.190),vec3(.33,.31,.27),b2.r); Lay g=lmix(lay(12.,q*2156./4096.,dx/1.9,dy/1.9,gc),lay(12.,q.yx*773./4096.,dx.yx/5.3,dy.yx/5.3,gc),.35); Lay s=t; float up=0.;
  if(genre>2.5){ s=lmix(lay(8.,q*1321./4096.,dx/3.1,dy/3.1,vec3(.33,.315,.28)),lay(8.,q.yx*455./4096.,dx.yx/9.,dy.yx/9.,vec3(.33,.315,.28)),.4); }
  else {
    float kg=genre>.5?.85+.3*b3.r:smoothstep(.50,.74,b1.g*.55+b2.b*.35+smoothstep(4.6,2.6,dv)*.30+(b3.g-.5)*.4); s=lmix(t,g,clamp(kg,0.,1.));
    float voie=smoothstep(3.7,2.7,dv+(b2.r-.5)*1.1), o1=abs(dv-.88-(b2.g-.5)*.34), orn=smoothstep(.36,.10,o1)*voie*(.55+.6*b1.b); 
    s.a*=1.-orn*.34; s.r=mix(s.r,.78,orn*.6); s.n*=1.-orn*.5; up=orn; s.a=mix(s.a,s.a*1.14+.012,voie*(1.-orn)*.6);
  }
  float h=smoothstep(.56,.80,b2.b*.55+b3.r*.25+gras*.42+(b1.b-.5)*.30)*clamp(.25+gras,0.,1.); s.a=mix(s.a,vec3(.022,.019,.016),h*.86); s.r=mix(max(s.r,.88),.72,h*.8); // sec : la terre et le gravier ne renvoient pas le ciel
 
  float gou=smoothstep(.80,.86,b4.r*.5+b3.b*.5+gras*.10)*.55; s.a*=1.-gou*gras;
  if(genre<1.5){ float he=smoothstep(.60,.80,b3.g*.40+b4.g*.35+b2.r*.25+smoothstep(2.2,.2,bord)*.26-smoothstep(4.6,3.4,dv)*.5-gras*.35); s.a=mix(s.a,mix(vec3(.050,.066,.020),vec3(.115,.120,.044),b4.b),he*.8); }
  float mare=smoothstep(.50,.74,up*.52+b2.r*.34+b1.a*.22+uState.z*.30)*clamp(uState.z*1.6+.12,0.,1.)*step(genre,1.5); mare*=smoothstep(.35,.6,up+uState.z*.5);
  s.a*=mix(1.,.42,mare); s.r=mix(s.r,.06,mare); s.a*=mix(1.,.62,uState.z); s.r=mix(s.r,s.r*.62,uState.z);
  vec3 n=normalize(normalW+vec3(s.n.x,0.,s.n.y)*(1.-mare)*.9); surfaceAlbedo=s.a; normalW=normalize(mix(n,vec3(0.,1.,0.),mare)); gRough=clamp(s.r,.05,1.); gAO=1.; gMetal=0.; gGlow=vec3(0.);
  gVerre=smoothstep(.0,.9,bord+(b3.r-.5)*.8+(b2.g-.5)*.5);
}
`;
/** Fenêtre peinte dans le mur (genre 5) : cadre, meneau et petits bois à la couleur de la menuiserie, carreaux sombres. Chaque trait est ramené à la part de pixel qu'il couvre : au loin il pâlit au lieu de scintiller. */
const CROISEE = `
float trait(float d,float e,float px){ return clamp((e-abs(d))/px+.5,0.,1.)*min(1.,2.*e/px); }
float croisee(vec2 uv,vec2 px){ vec2 c=floor(uv+.5), f=(uv+.5-c-.05)/.9; px=max(px/.9,vec2(1e-4)); float k=max(max(trait(f.x-.03,.045,px.x),trait(f.x-.97,.045,px.x)),max(trait(f.y-.02,.04,px.y),trait(f.y-.98,.035,px.y)));
  if(c.y>7.5) return max(k,max(trait(f.x-.34,.012,px.x),trait(f.x-.67,.012,px.x)));
  return max(k,max(trait(f.x-.5,.04,px.x),max(trait(f.y-.36,.013,px.y),trait(f.y-.69,.013,px.y)))); }
`;
/** Pièce derrière une vitre, sans un triangle : le rayon du regard entre dans une boîte. Rangées 8 et plus : une boutique, son étal contre la vitre et ses rayons au fond. */
const INTERIEUR = `
/* objets du catalogue rendus de face : couche 18, bandes empilées, découpe dans le bleu du relief */
vec4 objet(vec2 p,float haut,float bande,float sens,float e){ vec2 u=vec2((p.x-.05)/.9,1.-p.y); float dedans=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); if(sens>0.) u.x=1.-u.x; vec3 t=vec3(u.x,(haut+clamp(u.y*bande,2.,bande-2.))/1024.,18.); return vec4(textureGrad(tAlb,t,vec2(e,0.),vec2(0.,e)).rgb*2.,dedans*smoothstep(.35,.65,textureGrad(tNrm,t,vec2(e,0.),vec2(0.,e)).z)); }
void interieur(vec3 n,vec2 uv,vec2 ux,vec2 uy,float bruit,float jour,inout vec3 alb,inout vec3 lueur){
  vec2 c=floor(uv+.5), f=uv+.5-c, id=vec2(mod(c.x,97.),c.y); float bou=step(7.5,c.y), q=h21(id+vec2(7.3,2.1)), q2=h21(id+vec2(1.7,9.2)), px=max(abs(ux.x)+abs(uy.x),abs(ux.y)+abs(uy.y));
  vec3 r=normalize(vPositionW-vEyePosition.xyz), tg=normalize(cross(vec3(0.,1.,0.),n)); float s=sign(dot(dFdx(vPositionW),tg)*ux.x+dot(dFdy(vPositionW),tg)*uy.x); if(s==0.) s=1.;
  vec3 d=vec3(dot(r,tg)*s*mix(.82,.345,bou),r.y*mix(.64,.39,bou),max(dot(r,-n),.06)); // en largeurs et hauteurs de fenêtre par mètre
  float cote=mix(.55,.10,bou), bas=mix(-.52,-.05,bou), haut=mix(1.30,1.06,bou), fond=mix(2.4+1.4*q,3.4,bou);
  vec3 t=vec3((d.x>0.?1.+cote-f.x:f.x+cote)/max(abs(d.x),1e-4),(d.y>0.?haut-f.y:f.y-bas)/max(abs(d.y),1e-4),fond/d.z); float m=min(t.x,min(t.y,t.z)); vec3 P=vec3(f,0.)+d*m, col; float clair;
  vec3 mur=mix(mix(vec3(.46,.41,.32),vec3(.36,.40,.37),step(.5,q2)),vec3(.50,.42,.30),step(.75,q));
  if(m==t.z){ col=mur; clair=.75;
    if(bou>.5){ vec4 o=objet(vec2(P.x,(P.y-bas)/.78),672.,352.,s,px); col=mix(col,o.rgb,o.a); }
    else { float a=.18+.5*q2, meuble=step(abs(P.x-a),.32)*step(P.y,.18+.42*q); col=mix(col,vec3(.16,.092,.050)*(.8+.4*step(.03,abs(P.x-a))),meuble); vec2 cd=abs(vec2(P.x-(.95-.5*q2),P.y-.80)); float ca=step(cd.x,.15)*step(cd.y,.16); col=mix(col,mix(vec3(.10,.062,.034),mix(vec3(.22,.28,.27),vec3(.40,.31,.19),bruit),step(cd.x,.125)*step(cd.y,.13)),ca); } }
  else if(m==t.y){ if(d.y>0.){ col=vec3(.56,.53,.47); clair=.9; } else { col=vec3(.20,.125,.070)*(.75+.5*h21(vec2(floor(P.x*mix(7.,17.,bou)),id.x))); clair=1.25; } }
  else { col=mur*.8; clair=.8; if(bou>.5){ float e=fract(P.y*4.6); col=mix(col,vec3(.17,.10,.055),step(e,.10)+step(fract(P.z*1.1),.05)); } }
  float prof=P.z;
  if(bou>.5){ // l'étal, à quarante centimètres de la vitre : caisses, bocaux et cartons de hauteurs inégales sur une planche
    vec2 a=f+d.xy*(.40/d.z); vec4 o=objet(vec2(a.x,(a.y-.33)/.242),floor(q*2.999)*224.,224.,s,px); o.a*=step(.40,m*d.z);
    float pl=step(a.y,.334)*step(.28,a.y)*step(.40,m*d.z); col=mix(col,vec3(.24,.15,.085),pl); col=mix(col,o.rgb,o.a); if(max(o.a,pl)>.5){ prof=.35; clair=2.3; } }
  else { float ri=smoothstep(.17+.10*q2,.13+.10*q2,min(f.x,1.-f.x)), pli=.72+.28*sin(f.x*95.+q*9.); col=mix(col,vec3(.55,.51,.43)*pli,ri); if(ri>.5){ prof=.05; clair=1.3; } }
  vec3 lam=q<.12&&bou<.5?vec3(.30,.75,2.2)*.55:mix(vec3(1.05,.72,.45),vec3(1.,.93,.80),max(bou,step(.62,q))); float pt=length((P-vec3(.5,.92,fond*.5))*vec3(1.6,1.3,.55));
  lueur/=1.+7.*max(lueur.r,max(lueur.g,lueur.b)); /* l'œil est fait à la nuit : une lampe d'intérieur trop forte effacerait la pièce */ vec3 nuit=lueur*lam*(.9+1.7/(1.+2.6*pt*pt)); lueur=col*nuit*2.1+col*vec3(1.04,1.,.92)*jour*clair*.21*exp(-prof*.42); alb=vec3(.012,.013,.013);
}`;
const compact = (s: string) => s.replace(/\/\/[^\n]*/g, '');
type Sorte = 'OBJET' | 'VERRE' | 'COUR';
class Greffe extends MaterialPluginBase {
  constructor(m: Material, private sorte: Sorte) { super(m, 'RoaderBatiments', 140, { ['BAT_' + sorte]: true }); this._enable(true); }
  override getClassName() { return 'RoaderBatimentsPlugin'; }
  override prepareDefines(d: MaterialDefines) { d['BAT_' + this.sorte] = true; }
  override getAttributes(a: string[]) { if (this.sorte !== 'COUR') a.push('hinst', 'hab'); }
  override getCustomCode(type: string): { [k: string]: string } | null {
    if (type === 'vertex') return this.sorte === 'COUR' ? { CUSTOM_VERTEX_UPDATE_WORLDPOS: 'vT=vec4(-1.-tdata.x,tdata.yzw); vTint=vec3(.1);' /* STRUCT lit vT.x comme une couche : négatif, aucun relief de tuiles ou de moellons sous la cour */ } : { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 hinst; attribute vec4 hab; varying vec4 vHab;', CUSTOM_VERTEX_UPDATE_WORLDPOS: SOMMET, CUSTOM_VERTEX_MAIN_END: OMBRE };
    if (this.sorte === 'OBJET') return { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vHab;\n' + CROISEE + compact(INTERIEUR), CUSTOM_FRAGMENT_BEFORE_LIGHTS: compact(SURFACE) };
    return { CUSTOM_FRAGMENT_DEFINITIONS: (this.sorte === 'VERRE' ? 'varying vec4 vHab; ' : '') + 'float gVerre;', CUSTOM_FRAGMENT_BEFORE_LIGHTS: compact(this.sorte === 'VERRE' ? VERRE : COUR), CUSTOM_FRAGMENT_BEFORE_FOG: 'finalColor.a=gVerre;' };
  }
}
export interface Matieres { objet: PBRMaterial; verre: PBRMaterial; cour: PBRMaterial; liberer(): void }
/** `air` : état partagé du décor ; on en dérive une vue qui ne diffère que par les couches de textures. */
export function matieres(scene: Scene, air: Air, c: { alb: RawTexture2DArray; nrm: RawTexture2DArray }): Matieres {
  const vue = Object.create(air) as Air; vue.alb = c.alb; vue.nrm = c.nrm; const mk = (n: string, s: Sorte) => { const m = worldMaterial(n, scene, vue, 'STRUCT'); new Greffe(m, s); if (s !== 'OBJET') { m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND; m.alphaMode = Constants.ALPHA_COMBINE; m.disableDepthWrite = true; } return m; };
  const objet = mk('batiments', 'OBJET'), verre = mk('batiments vitrages', 'VERRE'), cour = mk('batiments cours', 'COUR'); cour.zOffset = -1; cour.zOffsetUnits = -3;
  return { objet, verre, cour, liberer() { for (const m of [objet, verre, cour]) { const i = air.materials.indexOf(m); if (i >= 0) air.materials.splice(i, 1); m.dispose(); } c.alb.dispose(); c.nrm.dispose(); } };
}
