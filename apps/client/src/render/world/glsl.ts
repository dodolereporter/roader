/**
 * Morceaux GLSL partagés par tous les matériaux du décor. Le mode est choisi par une définition :
 * RW_SKY, RW_TERRAIN, RW_ROCK, RW_ROAD, RW_STRUCT, RW_FOLIAGE, RW_BILLBOARD, RW_WATER, RW_RAIN.
 */
import { SOL_SURFACE } from '../continent/matieres.glsl.ts';
import { GRAIN_LEGER, SOL_LEGER } from '../continent/leger.glsl.ts';
/** Ronds dans l'eau vivants en même temps : x, z, âge, force. */
export const ONDES_MAX = 24;
export const LAMPS_MAX = 8;
export const SHELTERS_MAX = 4;

/** Fonctions d'air et de ciel. Attend : uSun, uSunCol, uState, uFog, tSky, tNoise. Utilisées aussi par la sonde d'environnement. */
export const SKY_GLSL = `
const float RPI=3.14159265;
vec3 skyBase(vec3 d){
  vec2 h=d.xz/max(length(d.xz),1e-4), s=uSun.xz/max(length(uSun.xz),1e-4);
  float a=acos(clamp(dot(h,s),-.9999,.9999))/RPI;
  return textureLod(tSky,vec2(mix(.5/64.,1.-.5/64.,a),mix(.5/48.,1.-.5/48.,sqrt(clamp(d.y,0.,1.)))),0.).rgb;
}
float cloudField(vec2 p,float cover,float t){
#ifdef RW_LEGER
  return smoothstep(1.-cover,1.-cover+.34,texture(tNoise,p*.052+vec2(t*.00055,t*.0002)).r*.68+texture(tNoise,p*.21-vec2(t*.0009,0.)).g*.32);
#endif
  vec4 a=texture(tNoise,p*.052+vec2(t*.00055,t*.0002)), b=texture(tNoise,p*.21-vec2(t*.0009,0.)), c=texture(tNoise,p*.83+vec2(0.,t*.0014));
  float n=a.r*.62+b.g*.26+c.b*.12;
  return smoothstep(1.-cover,1.-cover+.34,n);
}
vec3 skyFull(vec3 d,float disc){
  vec3 c=skyBase(d);
  float t=uState.x, rain=uState.y, night=uState.w, up=max(d.y,0.);
  float mu=dot(d,uSun.xyz), pol=clamp(uFog.w-1.,0.,1.), nuit=night*step(.001,disc);
  // la nuit, presque noir au-dessus, une lueur au ras de l'horizon, et le halo des villages
  c*=mix(1.,mix(.95,.42,smoothstep(0.,.45,up)),nuit); c+=vec3(1.,.64,.36)*.0030*pol*nuit*pow(1.-min(up,1.),5.);
  // étoiles, derrière les nuages ; aucune sous l'averse
  if(night>.01&&disc>0.&&rain<.45){
    float vif=step(0.,uSunCol.w), clair=smoothstep(.0,.22,up)*night*(1.-.72*pol)*(1.-smoothstep(.1,.45,rain)); vec3 N=vec3(.450,.351,.827), U=normalize(cross(N,vec3(0.,1.,0.))), W=cross(N,U);
    // voie lactée : longitude et latitude dans son plan ; le cœur est plus large et plus dense, des nuées sombres le creusent
    float l=atan(dot(d,W),dot(d,U)), b=dot(d,N), coeur=exp(-(1.-cos(l-.9))*2.2); vec2 g=vec2(l*.15915,b);
    float n1=textureLod(tNoise,g*vec2(2.,.9)+.13,0.).r, n2=textureLod(tNoise,g*vec2(7.,3.1)+.37,0.).g, n3=textureLod(tNoise,g*vec2(23.,9.7),0.).b, bb=b+(n1-.5)*.10, larg=mix(.13,.24,coeur);
    float bras=exp(-bb*bb/(larg*larg))*vif, nuee=smoothstep(.46,.72,n1*.45+n2*.38+n3*.17+.16*coeur)*exp(-(bb+.015)*(bb+.015)/(larg*larg*.38)), lait=bras*(.30+.70*coeur)*(.35+.9*n2*n2+.45*n3)*(1.-.95*nuee);
    c+=mix(vec3(.62,.72,1.),vec3(1.,.83,.64),coeur*.75)*lait*(.55+.85*lait)*clair*.0138;
    // étoiles : peu de brillantes, beaucoup de faibles, plus serrées dans la bande ; du rouge orangé au bleu
    vec3 q=d*170., i=floor(q); float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453), r=fract(h*913.7), e=r*r*r*r*r; vec3 f=fract(q)-.5+(vec3(fract(h*57.1),fract(h*131.3),fract(h*271.9))-.5)*.4;
    c+=mix(mix(vec3(1.,.62,.36),vec3(1.,.95,.88),smoothstep(0.,.45,fract(h*377.3))),vec3(.60,.74,1.),smoothstep(.55,1.,fract(h*377.3)))*exp(-dot(f,f)*mix(24.,9.,e))*step(.990,h)*(.0065+.13*e)*(1.-(.12+.3*(1.-up))*(.5+.5*sin(t*(2.+3.*r)+h*900.)))*clair*(1.-.6*bras*nuee);
    q=d*233.+11.; i=floor(q); f=fract(q)-.5; h=fract(sin(dot(i,vec3(39.346,11.135,83.155)))*43758.5453); r=fract(h*613.1);
    c+=mix(vec3(1.,.86,.72),vec3(.74,.84,1.),fract(h*97.7))*exp(-dot(f,f)*11.)*step(h,.026+.34*lait)*(.0026+.0085*r*r*r)*clair;
    float sl=floor(t/41.), hs=fract(sl*.618034+sl*sl*.0137), av=(t-sl*41.-hs*30.)/.9;
    if(vif>.5&&hs>.35&&av>0.&&av<1.){ float an=hs*97.; vec3 s0=normalize(vec3(cos(an),.75,sin(an))), sd=normalize(cross(s0,vec3(sin(an*3.),-.5,cos(an*3.)))); sd*=sign(-sd.y); vec3 tete=normalize(s0+sd*av*.42); float al=dot(tete-d,sd), tr=abs(dot(d,cross(s0,sd))); c+=vec3(.8,.9,1.)*night*.16*smoothstep(.0024,.0005,tr)*smoothstep(.19,0.,al)*step(-.001,al)*step(.5,dot(d,tete))*sin(av*3.1416); }
  }
  // nuages : une couche de cumulus étirés et une couche haute de cirrus
  vec3 lit=uSunCol.rgb*mix(1.,.10+.80*smoothstep(.80,1.,mu),nuit), amb=textureLod(tSky,vec2(.5,.75),0.).rgb;
  lit*=mix(vec3(1.),vec3(1.20,.90,.58),(1.-smoothstep(.06,.40,uSun.y))*uSun.w); // les nuages gardent l'or du couchant, que la scène n'a plus qu'en partie
  float k=1./(up+.11); vec2 p=d.xz*k;
#ifdef RW_LEGER
  float hi=0.;
#else
  float hi=cloudField(p*vec2(.8,1.9)*1.7+7.3,.5+.2*rain,t*1.7)*.42;
#endif
  float cover=mix(.43,.86,rain);
  float dens=cloudField(p,cover,t), toward=cloudField(p+uSun.xz*.32,cover,t);
  float fade=smoothstep(.0,mix(.13,.42,rain),up);
  float edge=clamp(dens-toward*.72+.22,0.,1.), silver=pow(max(mu,0.),18.)*(1.-dens)*1.3;
  float phase=.16+.34*pow(max(mu*.5+.5,0.),4.);
  vec3 cu=amb*mix(1.02,.40,dens*(.55+rain*.45))+lit*phase*(edge*edge*1.35*(1.-.85*rain)+silver*.55);
  float pl=texture(tNoise,p*.13+vec2(t*.0012,0.)).r*.6+texture(tNoise,p*.045).g*.4;
  cu=mix(cu,amb*(.80+.75*smoothstep(.25,.75,pl)),rain*.85); cu=mix(cu,cu*mix(vec3(.46,.48,.50),vec3(.62,.66,.70),rain)+vec3(1.,.66,.40)*(.0022+.0026*rain)*pol,nuit);
  vec3 ci=(amb*.9+lit*(phase*.75))*mix(1.,.40,nuit);
  c=mix(c,ci,hi*fade*(1.-rain*.7));
  if(disc>0.){ float o=(1.-dens)*(1.-hi*.6);
    c+=lit*smoothstep(.99985,.99994,mu)*60.*o*disc*(1.-night);
    if(mu>.6&&night<.99) c+=lit*(pow(mu,1400.)*.55+vec3(1.,.82,.55)*(pow(mu,90.)*.032+pow(mu,9.)*.005))*(.35+.65*o)*disc*(1.-night)*(1.-rain); // lueur du soleil : un disque seul a l'air collé
    // lune, à l'opposé : uSun porte alors sa direction
    if(night>0.&&mu>.9997){ vec3 rx=normalize(cross(vec3(0.,1.,0.),uSun.xyz)); vec2 q=vec2(dot(d,rx),dot(d,cross(uSun.xyz,rx)))/.0212; float r2=dot(q,q), ph=abs(uSunCol.w)*6.2832, li=cos(ph)*sqrt(max(1.-q.y*q.y,0.)), cl=smoothstep(-.05,.16,(ph<3.1416?q.x:-q.x)-li);
      // mers sombres, terres claires, cratères rayonnants ; le bord s'assombrit
      vec2 s=q/(.62+.38*sqrt(max(1.-r2,0.))); float mer=smoothstep(.44,.66,textureLod(tNoise,s*.085+vec2(.31,.62),0.).r)*smoothstep(1.35,.5,length(s-vec2(-.22,.22))), grain=textureLod(tNoise,s*.33+.2,0.).g, ty=length(s-vec2(.08,-.66)), co=length(s-vec2(-.34,.10));
      float sol=.80-.42*mer+.26*(grain-.5)+.30*exp(-ty*ty*70.)+.20*exp(-co*co*150.)+.10*exp(-ty*2.6)*smoothstep(.55,.95,textureLod(tNoise,vec2(atan(s.y+.66,s.x-.08)*.48,.5),0.).b);
      c=mix(c,vec3(1.,.97,.91)*(.0011+cl*sol*.040*(1.-.35*r2)),smoothstep(1.,.955,r2)*night*(.25+.75*o)); }
    c+=vec3(.75,.85,1.)*night*(1.-pol*.5)*(.0016*pow(max(mu,0.),900.)+.0005*pow(max(mu,0.),60.))*(.5-.5*cos(uSunCol.w*6.2832));
  }
  c=mix(c,cu,dens*fade*.93);
  // arc-en-ciel : à l'opposé du soleil, quand l'averse s'en va
  if(uSunCol.w>=0.&&disc>0.&&mu<-.70&&mu>-.79&&night<.01){ float x=(acos(-mu)*57.2958-40.2)/2.4, av=smoothstep(.12,.55,uState.z)*(1.-smoothstep(.3,.65,rain))*smoothstep(0.,.09,d.y+.02);
    c+=lit*.048*av*max(vec3(1.-abs(x-.80)*3.2,1.-abs(x-.52)*3.4,1.-abs(x-.24)*3.2),0.); }
  return c;
}
vec3 aerial(vec3 c,vec3 pos,vec3 eye){
  vec3 v=pos-eye; float d=length(v); v/=max(d,1e-3);
  float mean=exp(-max(0.,(eye.y+pos.y)*.5)/2400.);
  float dy=pos.y-eye.y, hm=uFog.y, a=exp(-max(eye.y,0.)/hm), b=exp(-max(pos.y,0.)/hm);
  float mist=uFog.z*d*(abs(dy)<2.?a:(a-b)*hm/dy);
  vec3 T=exp(-vec3(.50,.78,1.25)*uFog.x*d*mean-mist);
  vec3 L=skyBase(vec3(v.x,max(v.y,0.)*.35+.015,v.z));
  if(uState.y>.004) L=mix(L,textureLod(tSky,vec2(.5,.75),0.).rgb*.98,uState.y*.92*smoothstep(.02,.26,v.y));
  return c*T+L*min(uFog.w,1.)*(1.-T);
}
`;

export const VERT_DEF = `
#if defined(RW_TERRAIN)||defined(RW_ROAD)||defined(RW_STRUCT)||defined(RW_SOL)||defined(RW_VOIE)||defined(RW_EAU)
attribute vec4 tdata; varying vec4 vT;
#endif
#if defined(RW_SOL)||defined(RW_VOIE)
attribute vec4 tsol; attribute vec4 tteinte; varying vec4 vS; varying vec4 vTe;
#endif
#if defined(RW_ROAD)||defined(RW_VOIE)||defined(RW_STRUCT)||defined(RW_RAIN)
varying vec2 vUVw;
#endif
#if defined(RW_STRUCT)
varying vec3 vTint;
attribute vec3 tint;
#endif
#if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
varying vec4 vLeaf;
#endif
#if defined(RW_FOLIAGE)
attribute vec3 leaf;
#endif
#if defined(RW_ROCK)
varying vec3 vObj;
#endif
`;

export const VERT_WORLD = `
#if defined(RW_TERRAIN)||defined(RW_ROAD)||defined(RW_STRUCT)||defined(RW_SOL)||defined(RW_VOIE)||defined(RW_EAU)
vT=tdata;
#endif
#if defined(RW_SOL)||defined(RW_VOIE)
vS=tsol; vTe=tteinte;
#endif
#if defined(RW_STRUCT)
vTint=tint;
#endif
#if defined(RW_ROAD)||defined(RW_VOIE)||defined(RW_STRUCT)||defined(RW_RAIN)
#ifdef UV1
vUVw=uv;
#else
vUVw=positionUpdated.xz;
#endif
#endif
#if defined(RW_ROCK)
vObj=positionUpdated;
#endif
#if defined(RW_FOLIAGE)
{ // leaf : r = occlusion, g = souplesse au vent, b = code/16 (0-7 arbres : 1 niveau léger, 2 buisson, 4 écorce ; 8 ailleurs ; 12 et 14 herbe fine et légère)
  vec3 o=finalWorld[3].xyz; vec2 om=mod(o.xz+uLampK.yz,4096.); float ph=om.x*.13+om.y*.17, g=leaf.g, c=floor(leaf.b*16.+.5);
  float front=sin(om.x*.04142+om.y*.03068-uState.x*.46+1.2*sin(om.y*.02608-om.x*.01994)), gust=(.55+.45*sin(uState.x*.55+ph*.35))*(uLampK.w<-.5?1.:.6+1.05*smoothstep(.1,.95,front)), w=(.35+uState.y*.9)*gust;
  vec3 sway=vec3(sin(uState.x*1.7+ph)+.5*sin(uState.x*3.9+ph*2.3+positionUpdated.y),.25*sin(uState.x*4.3+ph*3.+positionUpdated.x*3.),cos(uState.x*1.35+ph*1.3));
  worldPos.xyz+=sway*g*w*.16;
  // passage d'un niveau d'arbre à l'autre : z > 0 part de points effacés, z < 0 part de points gardés, 0 tout ; uCell : fin du modèle fin, du modèle léger, de l'herbe fine
  float fondu=0., voit=1., dn=distance(uVeg.xyz,o);
  if(c<7.5){ float k=mod(floor(c/2.),2.)>.5?.45:1., a=clamp((dn-uCell.x*k*.8)/max(uCell.x*k*.2,.01),0.,1.), b=clamp((dn-uCell.y*k*.88)/(uCell.y*k*.12),0.,1.);
    if(mod(c,2.)<.5){ fondu=a; voit=1.-a; } else { fondu=a<1.?-a:b; voit=a*(1.-b); } }
  else if(c>11.5){ float a=clamp((dn-uCell.z*.7)/max(uCell.z*.3,.01),0.,1.); voit=c<13.?1.-a:a;
    // l'herbe change de modèle par la taille : la touffe légère pousse dans la fine, qui se rétracte ensuite ; à moitié transparente, la carte graphique la tramait en damier
    worldPos.xyz=mix(o,worldPos.xyz,min(1.,2.*voit));
    worldPos.xyz=mix(o,worldPos.xyz,smoothstep(uMisc.x,uMisc.x*.72,distance(vEyePosition.xyz,o))); }
  if(voit<=0.) worldPos.xyz=o;
  vPositionW=worldPos.xyz;
  float hh=fract(sin(dot(floor(mod(o.xz+uLampK.yz,4096.)*4.),vec2(12.9898,78.233)))*43758.5453);
  vLeaf=vec4(leaf.r,hh,fondu,c<7.5&&c>3.5?1.:c>11.5?-1.:0.); // w : 1 écorce, -1 herbe
}
#endif
#if defined(RW_BILLBOARD)
{ // matrice d'instance détournée : largeur, hauteur, u, étendue u | v, étendue v, part de la portée, couvert des cimes ; quadrilatère face à l'œil
  vec3 o=finalWorld[3].xyz, e=vEyePosition.xyz-o; 
  #ifdef INSTANCES
  vec4 A=world0, B=world1; // lues dans l'instance : finalWorld y mêlerait le décalage du repère
  #else
  vec4 A=finalWorld[0], B=finalWorld[1];
  #endif
  float d=length(e), R=uCell.y*B.z;
  float hh=fract(sin(dot(floor(mod(o.xz+uLampK.yz,4096.)*4.),vec2(12.9898,78.233)))*43758.5453), a=clamp((distance(uVeg.xyz,o)-R*.88)/(R*.12),0.,1.);
  float keep=step(1e-3,a)*step(d,uMisc.w*(B.z<.9?.35:1.)*(.72+.28*hh));
  vec2 f=normalize(e.xz+vec2(1e-3)); vec3 r=vec3(-f.y,0.,f.x);
  worldPos=vec4(o+(r*position.x*A.x+vec3(0.,1.,0.)*position.y*A.y)*keep,1.);
  vPositionW=worldPos.xyz;
  float x=position.x*2., y=position.y;
  vNormalW=normalize(vec3(f.x,0.,f.y)*(1.-.6*x*x)+r*x*.75+vec3(0.,.35+.5*y,0.));
  uvUpdated=vec2(A.z+(position.x+.5)*A.w,B.x+position.y*B.y);
  vLeaf=vec4(mix(.55,1.,smoothstep(0.,.5,y))*(B.z<.9?mix(.8,.3,B.w):1.),hh,a<1.?-a:0.,0.);
}
#endif
#if defined(RW_RAIN)
{ // boîte de gouttes repliée autour de l'œil
  float fl=step(tint.x+.002,uLampK.w); vec3 box=vec3(26.,18.,26.), e=vEyePosition.xyz; float v=mix(11.+tint.x*4.,1.+tint.x*.8,fl), slant=mix(.10,.55,fl);
  vec3 c=position*box; c.y-=uState.x*v; c.x+=uState.x*v*slant; float g=(1.-fl)*step(-.5,uLampK.w)*uState.y*3.6; c.x+=g*(uState.x*.5-cos(uState.x*.46)*1.087); slant+=g*(.5+.5*sin(uState.x*.46))/v;
  c.xz+=fl*.45*sin(uState.x*vec2(.9,.7)+position.zx*47.);
  c=mod(c-e,box)-box*.5+e;
  vec3 dir=normalize(vec3(slant,-1.,0.)), toE=normalize(e-c), side=normalize(cross(dir,toE));
  if(fl>.5){ side=normalize(cross(vec3(0.,1.,0.),toE)); dir=cross(toE,side); }
  float dist=distance(c,e), gr=.012+.012*fract(tint.y*91.7)+.0012*dist, len=mix(.42+.3*tint.x,gr,fl);
  worldPos=vec4(c+dir*(uv.y-.5)*len+side*(uv.x-.5)*mix(.0022+.0008*dist,gr,fl),1.); vPositionW=worldPos.xyz;
  float ok=smoothstep(uMisc.z,uMisc.z+.8,dist)*(1.-smoothstep(mix(8.,10.5,fl),13.,dist))*step(tint.y,uState.y*(1.+.6*fl));
  for(int i=0;i<${SHELTERS_MAX};i++){ vec3 q=abs((uShelter[i]*vec4(c,1.)).xyz); if(max(q.x,max(q.y,q.z))<1.) ok=0.; }
  if(ok<=0.) worldPos=vec4(e+vec3(0.,-500.,0.),1.);
  vUVw=vec2(uv.y+fl*2.,ok);
}
#endif
`;

export const FRAG_DEF = `
#if defined(RW_TERRAIN)||defined(RW_ROAD)||defined(RW_STRUCT)||defined(RW_SOL)||defined(RW_VOIE)||defined(RW_EAU)
varying vec4 vT;
#endif
#if defined(RW_SOL)||defined(RW_VOIE)
varying vec4 vS; varying vec4 vTe;
#endif
#if defined(RW_ROAD)||defined(RW_VOIE)||defined(RW_STRUCT)||defined(RW_RAIN)
varying vec2 vUVw;
#endif
#if defined(RW_STRUCT)
varying vec3 vTint;
#endif
#if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
varying vec4 vLeaf; float gCouv;
#endif
#if defined(RW_ROCK)
varying vec3 vObj;
#endif
uniform sampler2D tSky; uniform sampler2D tNoise;
#ifdef RW_ARRAYS
precision highp sampler2DArray;
uniform sampler2DArray tAlb; uniform sampler2DArray tNrm;
#endif
#if defined(RW_WATER)&&!defined(RW_EAU)
uniform sampler2D tDepth; uniform sampler2D tMirror;
#endif
float gRough, gAO, gMetal, gIndoor, gSol; vec3 gGlow;
${SKY_GLSL}
${GRAIN_LEGER}
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
#ifdef RW_ARRAYS
// couches : 0 herbe, 1 sous-bois, 2 roche, 3 gravier, 4 neige, 5 enrobé, 6 pavés, 7 enduit, 8 moellons, 9 tuiles, 10 planches
struct Lay{ vec3 a; vec2 n; float r; float o; };
Lay lay(float l,vec2 uv,vec2 dx,vec2 dy,vec3 target){
  Lay s; vec3 t=textureGrad(tAlb,vec3(uv,l),dx,dy).rgb; vec4 q=textureGrad(tNrm,vec3(uv,l),dx,dy);
  s.a=t*2.*target; s.n=q.xy*2.-1.; s.r=q.z; s.o=q.w; return s; // l'albédo stocké est déjà divisé par sa moyenne
}
Lay lmix(Lay a,Lay b,float t){ a.a=mix(a.a,b.a,t); a.n=mix(a.n,b.n,t); a.r=mix(a.r,b.r,t); a.o=mix(a.o,b.o,t); return a; }
// roche projetée sur deux plans verticaux et un horizontal
vec3 rockD(vec3 p,vec3 gx,vec3 gy,vec3 n,float sc,vec3 target,out vec3 alb,out float ro,out float ao){
  vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=p/sc, dx=gx/sc, dy=gy/sc; alb=vec3(0.); ro=0.; ao=0.; vec3 nn=vec3(0.);
  if(w.x>.03){ Lay s=lay(2.,q.zy,dx.zy,dy.zy,target); alb+=s.a*w.x; ro+=s.r*w.x; ao+=s.o*w.x; nn+=vec3(0.,s.n.y,s.n.x)*w.x; }
  if(w.y>.03){ Lay s=lay(2.,q.xz,dx.xz,dy.xz,target); alb+=s.a*w.y; ro+=s.r*w.y; ao+=s.o*w.y; nn+=vec3(s.n.x,0.,s.n.y)*w.y; }
  if(w.z>.03){ Lay s=lay(2.,q.xy,dx.xy,dy.xy,target); alb+=s.a*w.z; ro+=s.r*w.z; ao+=s.o*w.z; nn+=vec3(s.n.x,s.n.y,0.)*w.z; }
  return nn;
}
vec3 rockN(vec3 p,vec3 n,float sc,vec3 target,out vec3 alb,out float ro,out float ao){ return rockD(p,dFdx(p),dFdy(p),n,sc,target,alb,ro,ao); }
#endif
// air au-dessus de l'eau, eau au-dessous : uScreen.w = profondeur de l'œil sous la surface
vec3 voile(vec3 c,vec3 pos,vec3 eye){
  if(uScreen.w<=0.) return aerial(c,pos,eye);
  float d=distance(pos,eye), haut=max(uScreen.w+eye.y-pos.y,0.); vec3 irr=uAmb.rgb*.8+uSunCol.rgb*max(uSun.y,0.)*.318, ext=vec3(.30,.085,.105);
#if !defined(RW_WATER)&&!defined(RW_SKY)
  if(haut>0.){ vec2 q=pos.xz+uLampK.yz; float t=uState.x, k=texture(tNoise,q*1143./4096.+t*.03).r, l=texture(tNoise,q*1364./4096.-t*.035+k*.06).g; c*=exp(-ext*haut*.8)*(1.+1.5*pow(max(1.-abs(k+l-1.)*2.2,0.),6.)*exp(-haut*.22)); }
#endif
  vec3 diff=vec3(.016,.085,.080)*irr*exp(-ext*uScreen.w*.55); return mix(diff,c,exp(-ext*d));
}
#ifdef RW_WATER
/** Ronds et sillages : chaque impact envoie un court train d'ondes. z : écume laissée au point d'impact. */
vec3 remous(vec2 p){
  vec3 g=vec3(0.); if(distance(p,vEyePosition.xz)>90.) return g;
  for(int i=0;i<${ONDES_MAX};i++){ vec4 o=uOnde[i]; if(o.w<=0.) continue; vec2 d=p-o.xy; float r=length(d), a=o.z, R=a*1.5+.08, l=.15+a*.11; float x=(r-R)/l; if(abs(x)>3.2){ if(r>.9+a) continue; }
    float e=o.w*exp(-a*.62)/(1.+R*.32); g.xy+=d/max(r,.02)*cos(x*3.1)*exp(-x*x*.55)*e*1.25; g.z+=o.w*exp(-a*1.5)*smoothstep(.35+a*.5,.0,r); }
  return g;
}
/** Pente de la surface : douze trains de vagues autour du vent, crêtes pincées. Ce qui est plus fin que le point d'image passe dans perdu (variance de pente). */
vec2 houle(vec2 p,float t,float px,out float perdu){
  vec2 g=vec2(0.); perdu=0.; float f=.42, s=.040; p+=(texture(tNoise,p*43./4096.).rg-.5)*9.;
  for(int i=0;i<12;i++){ float n=float(i), an=.65+sin(n*2.399+1.3)*(.35+n*.085); vec2 d=vec2(cos(an),sin(an)); float x=dot(floor(d*f*651.8986+.5)/651.8986,p)+t*sqrt(9.81*f)*.8+n*1.7, w=exp(sin(x)-1.), dw=w*cos(x), k=smoothstep(1.9,.5,f*px);
    g+=d*dw*s*1.9*k; perdu+=s*s*.5*(1.-k*k); p-=d*dw*.16/f*k; f*=1.31; s*=.985; }
  return g;
}
#endif
float ripples(vec2 p,float t,out vec2 g){ // ronds de pluie
  g=vec2(0.); float s=0.; for(int k=0;k<2;k++){ vec2 q=p*(k==0?3.125:4.6875), i=mod(floor(q),1280.)+float(k)*7.7, f=fract(q)-.5; float h=h21(i), a=fract(t*(.9+h*.5)+h*7.);
    vec2 o=(vec2(h,fract(h*57.3))-.5)*.5; float r=length(f-o), w=(r-a*.42)*34.; float e=exp(-w*w*.09)*(1.-a)*sin(w); g+=normalize(f-o+1e-4)*e; s+=e; }
  return s;
}
// ce qu'une flaque renvoie : le ciel lui-même, donc jamais plus clair que lui, assombri près de l'horizon par les arbres et les murs. b : deux bruits centrés sur 0
vec3 miroirEau(vec2 p,vec3 v,vec2 b){
  float pl=uState.y, D=length(v); vec3 V=v/max(D,1e-3); vec2 rg; ripples(p,uState.x,rg); rg*=.30*pl*(1.-smoothstep(6.,45.,D));
  vec3 N=normalize(vec3(b.y*.014+rg.x,1.,rg.y-b.y*.011)), R=reflect(-V,N); R.y=abs(R.y)+.012*pl; float F=.08+.70*pow(1.-clamp(dot(V,N),0.,1.),2.7);
  return min(skyFull(normalize(R),0.),skyBase(normalize(vec3(R.x,.35,R.z)))*1.6)*F*mix(.34,1.,smoothstep(.03,.30,R.y+b.x))*(1.-.12*pl);
}
`;

/** Après l'albédo : matière, normale, humidité. */
export const FRAG_SURFACE = `
gRough=.8; gAO=1.; gMetal=0.; gIndoor=0.; gSol=0.; gGlow=vec3(0.);
#if !defined(RW_SKY)&&!defined(RW_RAIN)&&!defined(RW_WATER)
float wet=uState.z, eyeD=distance(vEyePosition.xyz,vPositionW);
#endif
#if defined(RW_TERRAIN)
{
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW; float slope=n0.y;
  vec4 m1=texture(tNoise,p.xz/310.), m2=texture(tNoise,p.xz/57.), m3=texture(tNoise,p.xz/9.);
  float mac=m1.r*.6+m2.g*.4;
  float farK=smoothstep(25.,140.,eyeD);
  // herbe : du vert frais au vert olive, blondie en altitude
  vec3 gA=mix(vec3(.060,.092,.022),vec3(.118,.128,.036),smoothstep(.3,.72,mac)); gA=mix(gA,vec3(.17,.15,.065),smoothstep(230.,560.,p.y+m2.r*90.)*.7);
  vec3 fA=mix(vec3(.052,.046,.026),vec3(.040,.054,.020),m2.b);
  vec2 u1=p.xz/2.6, u2=p.xz/17., ax=dFdx(p.xz), ay=dFdy(p.xz);
  Lay g=lay(0.,u2,ax/17.,ay/17.,gA); if(eyeD<420.) g=lmix(lay(0.,u1,ax/2.6,ay/2.6,gA),g,mix(.35+.5*farK,1.,smoothstep(260.,420.,eyeD)));
  float forest=smoothstep(.22,.6,vT.x+(m3.g-.5)*.5);
  if(forest>.01){ Lay f=lmix(lay(1.,p.xz/2.9,ax/2.9,ay/2.9,fA),lay(1.,u2,ax/17.,ay/17.,fA),.3+.5*farK); g=lmix(g,f,forest*(1.-.0*farK)); }
  // au-delà des arbres dessinés, la canopée est peinte sur le relief
  float can=smoothstep(uMisc.w*.62,uMisc.w*.86,eyeD)*smoothstep(.25,.5,vT.x);
  if(can>.01){ vec4 c1=texture(tNoise,p.xz/38.), c2=texture(tNoise,p.xz/13.); g.a=mix(g.a,vec3(.026,.044,.016)*(.55+1.0*c1.g),can); g.n=mix(g.n,(vec2(c1.r,c1.b)-.5)*3.4+(c2.rg-.5)*1.8,can); g.o=mix(g.o,.45+.6*c1.g,can); }
  // abords de route et grève
  float edge=1.-smoothstep(4.6,7.6,vT.y+(m3.r-.5)*4.5+(m2.r-.5)*3.); float beach=1.-smoothstep(.5,1.9,p.y+(m3.g-.5)*1.4);
  float gr=clamp(max(edge*.9,beach),0.,1.);
  if(gr>.01) g=lmix(g,lay(3.,p.xz/2.2,ax/2.2,ay/2.2,mix(vec3(.150,.126,.094),vec3(.27,.25,.205),beach)),smoothstep(.2,.75,gr+(g.o-.5)*-.4)), g.r=mix(g.r,max(g.r,.9),gr);
  // haltes : pavés usés du port, cours stabilisées ailleurs, avec l'herbe qui regagne les bords
  float pv=smoothstep(.25,.7,abs(vT.z)+(m3.r-.5)*.45+(m2.g-.5)*.35);
  if(pv>.01){ vec3 tp=mix(vec3(.20,.178,.145),vec3(.29,.262,.215),m2.r); float port=step(0.,vT.z), sz=mix(2.2,2.4,port); Lay s=lay(mix(3.,6.,port),p.xz/sz,ax/sz,ay/sz,tp*mix(vec3(.56,.565,.55),vec3(1.),port)); s.r=max(s.r,mix(.9,0.,port)); if(vT.z>0.) s=lmix(s,g,smoothstep(.62,.8,m3.g+m2.b*.35-.1)*.6*(1.-s.o)); else s=lmix(s,g,smoothstep(.55,.75,m2.b)*.35); g=lmix(g,s,pv); }
  vec3 alb=g.a, nn=vec3(g.n.x,0.,g.n.y)*mix(.9,.55,farK); float ro=g.r, ao=g.o;
  // roche dans les pentes et en altitude, teinte calcaire
  float rk=smoothstep(.80,.66,slope+(m2.b-.5)*.22+(m3.b-.5)*.10-smoothstep(330.,760.,p.y)*.13);
  if(rk>.01){ vec3 a1,a2; float r1,r2,o1,o2; float str=texture(tNoise,vec2((p.x+p.z)*.012,p.y*.004)).g, band=texture(tNoise,vec2((p.x-p.z)*.0021,p.y*.021)).r;
    vec3 tone=mix(vec3(.30,.275,.235),vec3(.46,.445,.41),smoothstep(60.,520.,p.y+m1.g*160.))*(.62+.42*str+.36*band);
    vec3 q1=vec3(0.); a1=tone; r1=.8; o1=1.; if(eyeD<400.) q1=rockN(p,n0,5.5,tone,a1,r1,o1); vec3 q2=rockN(p,n0,mix(31.,120.,smoothstep(300.,1500.,eyeD)),tone,a2,r2,o2);
    float fk=smoothstep(40.,400.,eyeD); vec3 a=mix(a1*(.5+a2/tone*.5),a2,fk);
    // mousses et herbes sur les replats de la paroi
    float moss=smoothstep(.55,.8,slope+q2.y*.45+(m3.r-.5)*.5)*(1.-smoothstep(420.,700.,p.y)); a=mix(a,g.a,moss*.85);
    alb=mix(alb,a,rk); nn=mix(nn,q1*1.1*(1.-fk)+q2*1.7,rk); ro=mix(ro,.62+.3*r1,rk); ao=mix(ao,mix(o1*o2,o2,fk),rk); }
  float sn=smoothstep(690.,900.,p.y+(m1.b-.5)*260.+(m2.r-.5)*70.)*smoothstep(.52,.74,slope+(m2.g-.5)*.2+nn.y*.2);
  if(sn>.01){ Lay s=lay(4.,p.xz/14.,ax/14.,ay/14.,vec3(.80,.84,.90)); alb=mix(alb,s.a,sn); nn=mix(nn,vec3(s.n.x,0.,s.n.y)*.4,sn); ro=mix(ro,.55,sn); ao=mix(ao,1.,sn); }
  normalW=normalize(n0+nn*.85); gAO=mix(1.,ao,.85); gRough=clamp(ro+.12,.4,1.);
  float w=wet*(1.-sn); alb*=mix(1.,.62,w); gRough=mix(gRough,gRough*.62,w*.8);
  float shore=1.-smoothstep(.02,.35,p.y); alb*=mix(1.,.55,shore); gRough=mix(gRough,.35,shore);
  surfaceAlbedo=alb;
}
#endif
#if defined(RW_ROCK)
{
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW, a1,a2; float r1,r2,o1,o2; vec4 m=texture(tNoise,p.xz*178./4096.);
  vec3 tone=uRoc.rgb*mix(.78,1.22,m.r)*(.8+.3*m.g);
  vec3 q1=rockN(p,n0,4096./1575.,tone,a1,r1,o1), q2=rockN(p+3.7,n0,4096./455.,tone,a2,r2,o2);
  float moss=smoothstep(.45,.85,n0.y+q1.y*.5+(m.b-.5)*.9);
  // à portée de main, un troisième grain de quarante centimètres : sans lui la photo s'étire et devient floue
  vec3 gx=dFdx(p), gy=dFdy(p); float pres=1.-smoothstep(3.5,8.,eyeD); vec3 q3=vec3(0.), grain=vec3(1.);
  if(pres>0.){ vec3 a3; float r3,o3; q3=rockD(p.yzx+1.9,gx.yzx,gy.yzx,n0.yzx,.41,vec3(.5),a3,r3,o3).zxy*pres; grain=mix(vec3(1.),(.35+a3*1.3)*(.55+.45*o3),pres); }
  surfaceAlbedo=mix(a1*(.45+a2/tone*.55),vec3(.085,.105,.03)*(.6+.8*o1),moss*.8*uRoc.w)*grain;
  normalW=normalize(n0+q1*.8+q2*.7+q3*.55); gAO=o1*(.55+.45*smoothstep(-.4,.5,n0.y)); gRough=mix(.62+.3*r1,.95,moss);
  surfaceAlbedo*=mix(1.,.62,wet); gRough*=mix(1.,.6,wet);
}
#endif
#if defined(RW_ROAD)
{ // vT : demi-largeur, 1 = gravier, intérieur du tunnel, courbure ; vUVw : décalage latéral, abscisse
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW; float o=vUVw.x, s=vUVw.y, h=vT.x; gIndoor=vT.z;
  vec2 ax=dFdx(p.xz), ay=dFdy(p.xz); vec4 m2=texture(tNoise,p.xz/31.), m3=texture(tNoise,p.xz/5.3);
  float px=fwidth(o)+1e-4, py=fwidth(s)+1e-4;
  float worn=m2.r*.6+m3.g*.4; vec3 base=mix(vec3(.088,.086,.083),vec3(.140,.135,.127),worn);
  Lay a=lmix(lay(5.,p.xz/3.3,ax/3.3,ay/3.3,base),lay(5.,p.xz/11.,ax/11.,ay/11.,base),.35);
  // bandes de roulement plus sombres et polies
  float lane=abs(abs(o)-h*.5), tr=smoothstep(.42,.12,abs(lane-.78)); a.a*=1.-.16*tr; a.r-=.10*tr;
  // reprises : rectangles d'enrobé neuf, joints de bitume, faïençage
  float seg=floor(s/19.), hs=h21(vec2(seg,floor(vT.x*10.+.5)+floor(vT.w+.5)*17.)); // valeurs arrondies : interpolées, elles varient d'un pixel à l'autre et le tirage clignote
  float sideP=hs>.5?1.:-1.;
  vec2 c=vec2(sideP*h*.5,(seg+.5)*19.), hf=vec2(h*(.18+.27*fract(hs*17.)),2.+6.*fract(hs*31.)), q=abs(vec2(o,s)-c)-hf; float bd=max(q.x,q.y);
  if(hs>.36&&hs<.86){ float in1=smoothstep(px,-px,bd); a.a=mix(a.a,a.a*(fract(hs*53.)>.5?.62:1.22),in1); float jt=smoothstep(.035+px,.02,abs(bd)); a.a=mix(a.a,vec3(.022),jt*.8); a.r=mix(a.r,.45,jt*.7); }
  float cn=texture(tNoise,p.xz/13.+m3.rg*.05).b, cw=fwidth(cn), crack=smoothstep(.022+cw,.0,abs(cn-.5))*(.022/(.022+cw))*smoothstep(.52,.7,m2.g)*(1.-smoothstep(20.,60.,eyeD)); a.a*=1.-.6*crack;
  // marquage : axe discontinu (3 m peints, 7 m libres), rives continues
  float scuff=smoothstep(.16,.5,m3.r*.6+a.o*.5+.08), dash=smoothstep(-py,py,mod(s,10.)-.0)*smoothstep(py,-py,mod(s,10.)-3.);
  float ln=smoothstep(.075+px,.075-px,abs(o))*mix(dash,.3,smoothstep(2.,7.,py)), ed=smoothstep(.07+px,.07-px,abs(abs(o)-(h-.24)));
  float paint=max(ln,ed)*(1.-vT.y)*mix(scuff,.8,smoothstep(15.,60.,eyeD)); if(h<3.) paint=ln*0.+ed*0.;
  a.a=mix(a.a,vec3(.62,.60,.54)*(.8+.3*m3.g),paint*.92); a.r=mix(a.r,.55,paint);
  Lay g=lay(3.,p.xz/2.2,ax/2.2,ay/2.2,vec3(.165,.142,.108)*(.8+.4*m2.g)); g.r=max(g.r,.9); float gk=smoothstep(h-.02,h+.32,abs(o)+(m3.b-.5)*.7+(g.o-.5)*.25);
  // bord herbeux
  float hb=smoothstep(h+.7,h+1.9,abs(o)+(m3.r-.5)*1.3); vec3 gA=mix(vec3(.060,.092,.022),vec3(.118,.128,.036),m2.g); if(hb>.01) g=lmix(g,lay(0.,p.xz/2.6,ax/2.6,ay/2.6,gA),hb*(1.-gIndoor));
  if(vT.y>.5) gk=max(gk,1.); a=lmix(a,g,gk);
  float fin=max(length(ax),length(ay)); // taille d'un pixel au sol : au-delà d'un gravillon, le relief devient de la rugosité
  vec3 nn=vec3(a.n.x,0.,a.n.y)*mix(.5,.9,gk)*mix(1.,.12,smoothstep(.006,.09,fin)); { vec3 vx=dFdx(nn), vy=dFdy(nn); a.r=sqrt(min(1.,a.r*a.r+min(.35,.6*(dot(vx,vx)+dot(vy,vy))))); }
  // eau : film général, puis flaques dans les creux et les ornières
  float dry=1.-gIndoor, film=wet*dry; float pud=smoothstep(.60,.72,m2.b*.55+m3.g*.12+tr*.16+film*.22)*film*(1.-gk);
  a.a*=mix(1.,mix(.5,.7,gk),film); a.r=mix(a.r+.05,mix(.24,.82,gk),film*.9); a.r=mix(a.r,.035,pud); nn*=1.-.6*film*(1.-gk); nn*=1.-pud;
  vec2 rg; ripples(p.xz,uState.x,rg); nn+=vec3(rg.x,0.,rg.y)*.22*uState.y*dry*(.25+.75*pud)*(1.-smoothstep(12.,30.,eyeD));
  normalW=normalize(n0+nn); surfaceAlbedo=a.a; gRough=clamp(a.r,.03,1.); gAO=mix(1.,a.o,.6*(1.-pud));
}
#endif
#if defined(RW_STRUCT)
{ // vT : couche (-1 = lisse), rugosité, métal, lueur (1 = nuit, 2 = fenêtre, 3 = permanente, 4 = intérieur)
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); vec4 m=texture(tNoise,p.xz*372./4096.+p.y*.13), m2=texture(tNoise,vec2((p.x+p.z)*1107./4096.,p.y/3.7));
  float l=floor(vT.x+.5); vec3 alb=vTint; gRough=vT.y; gMetal=vT.z;
  vec3 dpx=dFdx(vPositionW), dpy=dFdy(vPositionW); vec2 dux=dFdx(vUVw), duy=dFdy(vUVw);
  if(l>=0.){ Lay s=lay(l,vUVw,dux,duy,vTint); if(l==3.){ s.n*=.4; if(s.r<.02) s.r=.86; } /* béton : le relief du gravier y ferait un crépi, et sa carte n'a pas de rugosité */ alb=s.a; gRough=clamp(s.r*vT.y*1.25,.05,1.); gAO=s.o;
    vec3 T=normalize(dpx*duy.y-dpy*dux.y+1e-7), B=normalize(dpy*dux.x-dpx*duy.x+1e-7); float sg=sign(dux.x*duy.y-duy.x*dux.y); T*=sg; B*=sg;
    normalW=normalize(normalW+(T*s.n.x+B*s.n.y)*.8*(1.-smoothstep(60.,250.,eyeD)*.6)); }
  float up=max(normalW.y,0.), side=1.-abs(normalW.y);
  float tw=dot(vTint,vec3(.33)); if(l==7.){ alb*=.86+.26*m.r; alb=mix(alb,alb*vec3(.72,.66,.56),smoothstep(.55,.85,m2.g)*side*.5); alb=mix(alb,vTint*.92,.6*clamp(vT.w-3.5,0.,1.)); }
  if(l==9.) alb*=.72+.62*m2.r*m.g*1.6;
  if(vT.w>=3.25){ gIndoor=clamp(vT.w-3.5,0.,1.); }
  else if(vT.w>2.5) gGlow=vTint*uMisc.y*3.2;
  else if(vT.w>1.5){ float r=h21(floor(vUVw+.5)); gGlow=vec3(1.,.56,.22)*step(.38,r)*(.35+.65*fract(r*9.))*uLampK.x*uMisc.y*1.8; alb=mix(alb,vec3(.02),.3); }
  else if(vT.w>.5) gGlow=vec3(1.,.66,.32)*uLampK.x*uMisc.y*6.;
  float w=wet*(1.-min(1.,gIndoor*2.))*(up>.25?1.:.45); alb*=mix(1.,.66,w*step(0.,l)); gRough=mix(gRough,min(gRough,.22+.2*m.g),w*.85);
  if(l==6.){ float pd=smoothstep(.57,.83+min(.08,length(vec2(length(dux),length(duy)))*.1),m.g+wet*.16+(m2.r-.5)*.09)*w*up, plein=smoothstep(.5,1.,pd); /* film mince : la pierre affleure et casse le reflet ; seul le creux fait miroir */
    float pierre=smoothstep(.10,.34,dot(alb,vec3(.333))); gRough=mix(gRough,.13,pd); alb*=1.-.45*pd; normalW=normalize(mix(normalW,vec3(0.,1.,0.),pd*mix(.55,.95,plein))); gAO*=1.-mix(.35,.80,plein)*pd;
    if(pd>.004) gGlow+=miroirEau(p.xz,vEyePosition.xyz-vPositionW,vec2(m.r*.22-.11,m2.g-.5))*pd*mix(.30,.74,plein)*(1.-.45*pierre*(1.-.6*plein)); }
  surfaceAlbedo=alb;
}
#endif
${SOL_SURFACE}
${SOL_LEGER}
#if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
{
  float hh=vLeaf.y, trame=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float pt=length(fwidth(vPositionW)); // largeur d'un point en mètres, lue avant tout effacement
  gCouv=1.;
  #if defined(ALBEDO)&&defined(ALPHATEST)
  // couverture du point, calculée avant tout effacement : les dérivées ne sont plus fiables après
  { float af=texture(albedoSampler,vAlbedoUV).a, seuil=.5;
    #ifdef RW_FOLIAGE
    // une carte vue par la tranche étire ses feuilles : elle s'efface en se tournant
    seuil=.36; af*=max(vLeaf.w,smoothstep(.10,.40,abs(dot(normalize(cross(dFdx(vPositionW),dFdy(vPositionW))),viewDirectionW))));
    #endif
    // image réduite : la moyenne amincit le feuillage et le découpe net scintille ; on rend la matière perdue et on passe à une opacité continue
    vec2 ts=vec2(textureSize(albedoSampler,0)), gx=dFdx(vAlbedoUV)*ts, gy=dFdy(vAlbedoUV)*ts; float lod=clamp(.5*log2(max(dot(gx,gx),dot(gy,gy))+1e-6),0.,5.);
    af*=1.+.2*lod; gCouv=mix(clamp((af-seuil)/max(fwidth(af),1e-4)+.5,0.,1.),clamp(af/seuil*.62-.12,0.,1.),smoothstep(.5,3.,lod)); }
  if(gCouv<=.02) discard;
  #endif
  // rien ne pousse dans une cabine ou une caravane : bord fondu au ras de la paroi
  #ifdef RW_FOLIAGE
  if(distance(vPositionW,uVeg.xyz)<30.) for(int i=0;i<${SHELTERS_MAX};i++){ vec3 q=abs((uShelter[i]*vec4(vPositionW,1.)).xyz); if(smoothstep(1.,1.05,max(q.x,max(q.y,q.z)))<=trame) discard; }
  #endif
  // un arbre passe d'un niveau à l'autre par plages de feuillage fixées au monde, une branche après l'autre : une trame d'écran le hachurait
  if(vLeaf.z!=0.){
    float pas=3.;
    #ifdef RW_FOLIAGE
    if(distance(vPositionW,uVeg.xyz)<.5*(uCell.x+uCell.y)) pas=10.;
    #endif
    vec3 q=vec3(vPositionW.x+uLampK.y,vPositionW.y,vPositionW.z+uLampK.z)*pas;
    float n=clamp(.5+.27*(sin(q.x+1.7*sin(q.y*.61))+sin(q.y*1.13+1.5*sin(q.z*.57))+sin(q.z*.93+1.6*sin(q.x*.67))),.02,.98);
    gCouv*=clamp((vLeaf.z>0.?n-vLeaf.z:-vLeaf.z-n)/clamp(pt*pas*.3,.02,.3)+.5,0.,1.); if(gCouv<=.02) discard;
    #ifndef ALPHATEST
    if(gCouv<.5) discard;
    #endif
  }
  #if defined(ALBEDO)&&defined(ALPHATEST)
  // brins : couleur lue un cran plus flou, le détail plus fin que le point ne ferait que scintiller
  if(vLeaf.w<-.5){ vec3 fl=texture(albedoSampler,vAlbedoUV,1.2).rgb; surfaceAlbedo*=(fl+.004)/(texture(albedoSampler,vAlbedoUV).rgb+.004);
    // un pétale blanc de moins de deux points ne ferait qu'un carré isolé : il prend le vert clair d'une touffe fleurie ; la paille, plus rouge que verte, n'est pas touchée
    vec3 sa=surfaceAlbedo; surfaceAlbedo=mix(sa,vec3(.24,.26,.15),.85*smoothstep(.6,.75,sa.b/(sa.g+.004))*(1.-smoothstep(1.08,1.2,sa.r/(sa.g+.004)))*smoothstep(.15,.3,sa.g)*smoothstep(.009,.018,pt)); }
  #endif
  vec3 tn=mix(vec3(.86,.95,.84),vec3(1.14,1.06,.86),hh)*(.80+.34*fract(hh*7.3)); float pre=step(vLeaf.w,-.5), pl=pre*mix(.3,1.,smoothstep(8.,48.,eyeD)); surfaceAlbedo*=mix(tn,vec3(1.),max(vLeaf.w,0.))*mix(vec3(1.),vec3(1.22,1.45,1.02),pre);
  // l'herbe éloignée se fond dans le pré au lieu de s'en détacher touffe par touffe
  surfaceAlbedo=mix(surfaceAlbedo,uPre.rgb,pl*.75);
  gAO=mix(vLeaf.x,.9,pl*.6); gRough=.80; surfaceAlbedo*=mix(1.,.72,wet); gRough-=.10*wet;
  if(abs(vLeaf.w)<.5){ surfaceAlbedo*=mix(vec3(1.),vec3(1.02,.92,.80),(1.-smoothstep(.06,.40,uSun.y))*uSun.w); // soleil bas : la feuille se réchauffe sans virer au citron
    #if defined(RW_LEGER)&&defined(RW_BILLBOARD)
    gAO=max(gAO,.42); // buisson de lisière, en image dès vingt mètres en « Légère » : l'ombre des cimes n'en laissait qu'une masse noire
    #endif
  }
  #ifdef RW_BILLBOARD
  gRough=.95;
  #endif
}
#endif
`;

export const FRAG_ROUGH = `metallicRoughness=vec2(gMetal,gRough);`;

/** Avant composition : occlusion, contre-jour des feuillages, éclairage des lampes proches. */
export const FRAG_LIT = `
#if defined(RW_LEGER)&&defined(REFLECTION)&&!defined(ENVIRONMENTBRDF)
  finalRadianceScaled*=.3; // sans table de réflexion, le ciel blanchirait feuilles et sol
#endif
#if !defined(RW_SKY)&&!defined(RW_RAIN)&&!defined(RW_WATER)
{
  float env=gAO*(1.-.97*gIndoor);
  #if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
  env*=1.+1.3*step(abs(vLeaf.w),.5)+.4*step(.5,vLeaf.w); // une feuille laisse passer le jour du ciel par l'autre face : sans cela les conifères à l'ombre sont noirs
  #endif
  #ifdef REFLECTION
  finalIrradiance*=env; finalRadianceScaled*=env*mix(1.,.38,smoothstep(.45,.9,gRough));
  #endif
  finalDiffuse*=mix(1.,gAO,.35)*(1.-gIndoor);
  #ifdef RW_BILLBOARD
  finalDiffuse*=smoothstep(-.1,.5,gAO); // ombre des cimes, que la carte d'ombre ne porte pas si loin
  #endif
  #ifdef SPECULARTERM
  finalSpecularScaled*=(1.-gIndoor)*gAO;
  #if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
  finalSpecularScaled*=.14;
  #elif defined(RW_VOIE)
  finalSpecularScaled*=mix(1.,mix(.3,.8,uState.z)*(1.-.9*smoothstep(50.,260.,distance(vEyePosition.xyz,vPositionW))),gSol); // l'accotement luit comme le sol qu'il touche
  #elif defined(RW_TERRAIN)||defined(RW_SOL)
  finalSpecularScaled*=mix(.3,.8,uState.z)*(1.-.9*smoothstep(50.,260.,distance(vEyePosition.xyz,vPositionW)));
  #endif
  #endif
  #if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
  float back=pow(clamp(dot(-viewDirectionW,uSun.xyz),0.,1.),3.); finalDiffuse+=surfaceAlbedo*vec3(1.2,1.15,.42)*uSunCol.rgb*back*.10*gAO*shadow*step(.5,uSun.w);
  #endif
  #if defined(RW_FOLIAGE)||defined(RW_BILLBOARD)
  { float bas=(1.-smoothstep(.06,.40,uSun.y))*uSun.w; if(bas>.01){ float bo=1.-abs(dot(normalW,viewDirectionW)); finalDiffuse+=surfaceAlbedo*vec3(1.65,.88,.24)*uSunCol.g*bas*shadow*step(abs(vLeaf.w),.5)*(.10*max(dot(normalW,uSun.xyz),0.)+.45*bo*bo*(.4+.6*max(dot(-viewDirectionW,uSun.xyz),0.))); } } // soleil bas : un liseré doré sur les feuilles qu'il touche
  #endif
  #if defined(RW_BILLBOARD)&&defined(RW_LEGER)
  finalDiffuse+=surfaceAlbedo*dot(uSunCol.rgb,vec3(.3,.59,.11))*vec3(.95,1.,.6)*.075*(.35+.65*vLeaf.x)*(1.-max(dot(normalW,uSun.xyz),0.)*shadow)*step(abs(vLeaf.w),.5)*step(.5,uSun.w); // jour filtré par le feuillage : le buisson de lisière garde son dessin
  #endif
  #if defined(RW_VOIE)
  #ifdef RW_LEGER
  const vec3 dor=vec3(1.,.74,.36);
  #else
  const vec3 dor=vec3(.24,.145,.05); // le halo du post-traitement s'y ajoute : plus fort, la traînée blanchit
  #endif
  { // route mouillée : le soleil bas s'y étire dans son axe seulement, cassé par le grain, éteint à l'ombre
    float film=smoothstep(.62,.26,gRough)*step(.5,uSun.w); if(film>.01){
      #ifdef REFLECTION
      finalRadianceScaled*=mix(1.,.35,film); // le bitume mouillé reste sombre autour de la traînée
      #endif
      #ifdef SPECULARTERM
      finalSpecularScaled*=mix(1.,.12,film);
      #endif
      vec3 D=normalize(vPositionW-vEyePosition.xyz); float az=max(dot(normalize(D.xz),normalize(uSun.xz+1e-5)),0.), g=texture(tNoise,(vPositionW.xz+uLampK.yz)*773./4096.).g;
      vec3 tr=uSunCol.rgb*dor*film*(pow(az,900.)*.40+pow(az,130.)*.10)*exp(-abs(D.y+uSun.y)*2.6)*(.25+1.5*smoothstep(.34,.66,g))*shadow;
      #ifndef RW_LEGER
      #ifdef SPECULARTERM
      tr+=finalSpecularScaled*(.35+1.3*smoothstep(.34,.66,g)); finalSpecularScaled=vec3(0.);
      #endif
      { float m=max(tr.r,max(tr.g,tr.b))/uMisc.y; tr=vec3(1.,.53,.13)*uMisc.y*(.12+2.5*pow(az,200.))*m/(m+.6)*(.5+1.*smoothstep(.30,.70,g)); } // plafond réglé sur l'exposition : grain et marquage restent lisibles dans la traînée
      #endif
      finalEmissive+=tr; } }
  #endif
  // relief lointain : la vallée s'assombrit le soir côté ombre
  // lampes : une ligne éclaire depuis son point le plus proche, un réflecteur renvoie vers le bas, une lampe de salle ne passe pas ses murs et ceux-ci rendent une part de sa lumière
  vec3 ld=vec3(0.), ls=vec3(0.); if(uLampC[0].g>0.){ float a2=max(gRough*gRough,.012), loin=1.+8.*smoothstep(.55,.3,gRough)*smoothstep(.3,.7,uState.z)*step(.5,normalW.y), ded=step(.01,gIndoor); a2*=a2;
  for(int i=0;i<${LAMPS_MAX};i++){ vec4 k=uLampC[i]; if(k.g<=0.) break; vec4 A=uLampA[i], H4=uLampH[i]; vec3 L0=uLampP[i].xyz-vPositionW, L=L0; L.xz-=A.xy*clamp(dot(L.xz,A.xy),-A.z,A.z); float d2=dot(L,L), R=uLampP[i].w, R2=R*R*loin; if(d2>R2) continue; // sol mouillé : le reflet d'une lampe s'étire bien au-delà de sa flaque de lumière
    float part=k.w>0.?mix(.35,1.,ded):1.-ded, reb=k.w*ded;
    if(H4.x>0.){ vec4 S=uLampS[i]; vec2 l=-S.xy, q=l-L0.xz, e=vec2(l.x*S.z-l.y*S.w,l.x*S.w+l.y*S.z), m=vec2(q.x*S.z-q.y*S.w,q.x*S.w+q.y*S.z);
      if(abs(m.x)<H4.x&&abs(m.y)<H4.y) part=reb=step(H4.z,vPositionW.y)*step(vPositionW.y,H4.w);
      else { vec2 d=m-e, v=(mix(H4.xy,-H4.xy,step(d,vec2(0.)))-e)/(abs(d)+1e-4)*sign(d+1e-6); vec4 O=uLampO[i]; bool px=v.x<v.y; float o=px?(d.x<0.?O.w:O.y):(d.y<0.?O.x:O.z), u=abs(px?e.y+d.y*v.x:e.x+d.x*v.y); part=o>0.?.35*(1.-ded)*clamp((o+.4-u)*1.25,0.,1.):0.; reb=0.; }
      reb*=k.w; if(part+reb<=0.) continue; }
    float f=max(1.-d2/(R*R),0.), fs=1.-d2/R2, at=1./(sqrt(d2*(d2+A.z*A.z))+.5); f*=f; L*=inversesqrt(d2); float nl=max(dot(normalW,L),0.);
    vec3 c=k.rgb*mix(A.w,1.,smoothstep(-.15,.4,L.y))*part; ld+=c*f*at*nl+k.rgb*reb*f*gAO;
    vec3 H=normalize(L+viewDirectionW); float nh=max(dot(normalW,H),0.), q=nh*nh*(a2-1.)+1.; ls+=c*fs*fs*at*nl*a2/(3.14159*q*q)*.04/max(.1,dot(L,H)*dot(L,H)*4.)*3.; } }
  finalDiffuse+=surfaceAlbedo*(1.-gMetal)*ld*.318*mix(1.,gAO,.6); 
  #ifdef SPECULARTERM
  finalSpecularScaled+=min(ls,vec3(6.))*mix(1.,.15,smoothstep(.35,.6,gRough)); // une surface mate garde sa couleur sous la lampe, sans voile blanc
  #endif
  // la nuit, un mur blanc dans les phares garde son grain : c'est l'éclairement qui plafonne, jamais la matière 
  if(uState.w>0.){
    #if defined(RW_VOIE)||defined(RW_SOL)||defined(RW_TERRAIN)
    const float seuil=2.6; // sol et chaussée gardent toute la portée des phares
    #else
    const float seuil=.85;
    #endif
    float e=dot(finalDiffuse,vec3(.2126,.7152,.0722))/max(dot(surfaceAlbedo,vec3(.2126,.7152,.0722)),.01)/uMisc.y, x=max(e-seuil,0.); finalDiffuse*=mix(1.,(e-x+x/(1.+x/.9))/max(e,1e-3),uState.w); }
  finalEmissive+=gGlow;
}
#endif
`;

export const FRAG_FINAL = `
#if defined(RW_SKY)
finalColor=vec4(skyFull(normalize(vPositionW-vEyePosition.xyz),1.),1.);
#elif defined(RW_WATER)
{
  vec3 p=vPositionW, V=normalize(vEyePosition.xyz-p); float D=distance(vEyePosition.xyz,p), t=uState.x, sous=uScreen.w; vec2 m=p.xz+uLampK.yz; // m : place des motifs
  // la coque des véhicules à flot garde l'intérieur au sec, et l'écume la borde
  float bord=0.; for(int i=0;i<${SHELTERS_MAX};i++){ vec3 q=abs((uShelter[i]*vec4(p,1.)).xyz); float m=max(q.x,max(q.y,q.z)); if(m<.985) discard; bord=max(bord,smoothstep(1.22,1.,m)); }
  #ifdef RW_EAU
  float dep=vT.x; { vec4 r1=texture(tNoise,p.xz*430./4096.), r2=texture(tNoise,p.xz*1630./4096.); dep-=(.03+.20*smoothstep(.30,.72,r1.r*.6+r2.g*.4))*smoothstep(.55,.0,dep); } // rive découpée : l'eau s'arrête avant l'arête de la maille
  #else
  float dep=-texture(tDepth,(m-uDepth.xy)*uDepth.zw).r; // profondeur en mètres
  #endif
  // le bruit est bâti sur une grille : tourné et tordu, il ne dessine plus de risées à bords droits
  vec2 tors=(texture(tNoise,mat2(27.,16.,-16.,27.)*m/4096.).gb-.5)*vec2(62.,54.), pv=m+tors;
  vec4 a=texture(tNoise,mat2(15.,-12.,12.,15.)*pv/4096.+vec2(t*.0016,t*.0007)), b=texture(tNoise,mat2(87.,-68.,68.,87.)*pv/4096.+tors*.0054-vec2(t*.006,t*.003)), c=texture(tNoise,m*2409./4096.+vec2(t*.035,-t*.02));
  float px=max(length(dFdx(p.xz)),length(dFdy(p.xz))), vent=(.38+.85*smoothstep(.22,.80,a.r*.65+b.g*.35)+uState.y*.7)*mix(.35,1.,smoothstep(.1,2.5,dep)), perdu;
  vec2 n2=houle(m,t,px,perdu)*vent; perdu*=vent*vent;
  float fin=1.-smoothstep(.02,.16,px); n2+=((c.rg-.5)*.13+(texture(tNoise,m*7186./4096.-vec2(t*.06,t*.045)).gb-.5)*.09*(1.-smoothstep(.006,.05,px)))*vent*fin; perdu+=(1.-fin)*.0009*vent;
  vec2 rg; ripples(m*.8,t,rg); n2+=rg*.10*uState.y*(1.-smoothstep(8.,40.,D));
  vec3 rem=uOrig.w>.5?remous(p.xz):vec3(0.); n2-=rem.xy;
  vec3 N=normalize(vec3(-n2.x,1.,-n2.y)), irr=uAmb.rgb*.8+uSunCol.rgb*max(uSun.y,0.)*.318;
  if(sous>0.){ // vue d'en dessous : le ciel n'entre que par une fenêtre au-dessus de soi, le reste est un miroir sombre
    float up=abs(dot(N,V)), f=smoothstep(.60,.76,up); vec3 ciel=skyFull(normalize(vec3(-V.x*1.4,max(-V.y,.15),-V.z*1.4)),0.)*1.1+uSunCol.rgb*pow(max(dot(-V,normalize(uSun.xyz+vec3(n2.x,0.,n2.y)*2.)),0.),90.)*1.5;
    finalColor=vec4(mix(vec3(.010,.052,.050)*irr,ciel,f*.8),mix(.97,.62,f)); finalColor.rgb=voile(finalColor.rgb,p,vEyePosition.xyz);
  } else {
  float sig=sqrt(perdu), nv=max(dot(N,V),.015), F=.02+.98*pow(1.-max(nv,sig*.55),5.)/(1.+14.*sig); 
  vec3 R=reflect(-V,N); R.y=abs(R.y)+sig*.75+.004; R=normalize(R);
  vec3 refl=skyFull(R,0.); float mirOn=0.;
  // sans reflet calculé, l'horizon opposé est une rive sombre, pas un ciel blanc
  vec3 rive=vec3(.050,.066,.052)*irr+skyBase(vec3(R.x,.05,R.z))*.22;
#ifndef RW_EAU
  vec2 suv=gl_FragCoord.xy/uScreen.xy; vec4 mir=textureLod(tMirror,clamp(suv+vec2(-n2.x,abs(n2.y)*1.2+sig*.5)*vec2(.20,.36)*smoothstep(0.,1.2,dep),.002,.998),0.); mirOn=clamp(mir.a,0.,1.)*uScreen.z; refl=mix(refl,mir.rgb,mirOn);
#endif
  refl=mix(refl,mix(rive,refl,smoothstep(.03,.24,R.y)),(1.-uScreen.z)*smoothstep(.0,40.,D));
  // ce que l'eau rend elle-même : vert clair sur un fond proche, bleu-vert presque noir au large
  float vz=sqrt(1.-(1.-nv*nv)/1.777), chemin=max(dep,0.)/max(vz,.35);
  vec3 fond=mix(vec3(.070,.125,.082),vec3(.0065,.034,.037),1.-exp(-max(dep,0.)*.42))*irr;
  float pente=max(0.,-(n2.x*V.x+n2.y*V.z)), jour=pow(max(dot(vec3(-V.x,0.,-V.z),vec3(uSun.x,0.,uSun.z)),0.),2.); fond+=vec3(.010,.060,.045)*irr*(pente*1.6+pente*jour*4.)*exp(-px*2.); // crêtes traversées par la lumière
  vec3 H=normalize(V+uSun.xyz); float aa=clamp(.0011+perdu*1.6+uState.y*.02,.0011,.12), nh=max(dot(N,H),0.), q=nh*nh*(aa-1.)+1.;
  vec3 spec=uSunCol.rgb*min(aa/(3.1416*q*q),160.)*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*.30*smoothstep(-.01,.05,uSun.y)*(1.-uState.y*.85);
  vec3 col=mix(fond,refl,F);
  for(int i=0;i<${LAMPS_MAX};i++){ vec3 L=uLampP[i].xyz-p; float d2=dot(L,L); L*=inversesqrt(d2); vec3 h=normalize(L+V); float z=max(dot(N,h),0.), w=z*z*(.0009-1.)+1.; col+=uLampC[i].rgb*min(.0009/(3.14*w*w),30.)*F/(d2+30.)*.6; }
  // liseré d'écume qui va et vient sur la rive, moutons par grand vent
  float va=dep-.035-.03*sin(t*.8+b.r*14.), g1=texture(tNoise,m*4935./4096.+t*.02).r, g2=texture(tNoise,m*13213./4096.-t*.03).g, maille=1.-smoothstep(.0,.10,abs(g1-.5)*.7+abs(g2-.5)*.5), dentelle=maille*smoothstep(.35,.65,b.g*.5+c.b*.5), ecume=smoothstep(.035,.0,abs(va))*dentelle*.30+smoothstep(.98,1.12,vent)*smoothstep(.60,.80,b.b)*dentelle*.4*exp(-px*14.);
  ecume=max(ecume,bord*(.25+.75*dentelle)*.6); ecume=max(ecume,min(rem.z,1.)*(.18+.82*smoothstep(.40,.72,g1*.55+g2*.45))*.75);
  float al=1.-exp(-chemin*vec3(.62).x); al=max(al,F)*smoothstep(.0,.07,dep);
  // l'éclat du soleil et l'écume se posent par-dessus, sans se laisser diluer par la transparence
  col=mix(col*al,irr*.72,ecume)+spec*smoothstep(0.,.05,dep); al=max(al,ecume); 
  finalColor=vec4(voile(col/max(al,.02),p,vEyePosition.xyz),clamp(al,0.,1.));
  }
}
#elif defined(RW_RAIN)
{ vec3 d=normalize(vPositionW-vEyePosition.xyz); vec3 L=skyBase(normalize(vec3(d.x,.35,d.z)))*1.1+uAmb.rgb*.25; for(int i=0;i<${LAMPS_MAX};i++){ vec3 q=uLampP[i].xyz-vPositionW; L+=uLampC[i].rgb*.05/(dot(q,q)+2.); }
  float fl=step(1.5,vUVw.x); finalColor=vec4(mix(L,L*1.15+uSunCol.rgb*.12,fl),sin((vUVw.x-fl*2.)*3.1416)*vUVw.y*mix(.36,.85,fl)); }
#else
finalColor.rgb=voile(finalColor.rgb,vPositionW,vEyePosition.xyz);
#endif
`;
