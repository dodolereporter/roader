/**
 * Sol et chaussée de la qualité « Légère » (RW_LEGER), pour les puces graphiques intégrées : mêmes teintes et mêmes bruits que la version complète,
 * mais une seule lecture de matière par point au lieu de dix à trente (deux là où une matière fond dans une autre), sans relief. Les teintes sont mélangées d'abord ; les deux matières qui dominent donnent ensuite leur grain.
 */
export const SOL_LEGER = `
#if defined(RW_SOL)&&defined(RW_LEGER)
{
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW; float slope=n0.y; const float U1=1575./4096.,U3=1862./4096.;
  vec4 m1=texture(tNoise,p.xz*13./4096.), m2=texture(tNoise,p.xz*72./4096.), m3=texture(tNoise,p.xz*455./4096.);
  float mac=m1.r*.6+m2.g*.4, sable=clamp(-vS.x,0.,1.), champ=clamp(vS.x,0.,1.), px=length(fwidth(p))*.6, gr=1., kk=0.; vec4 c1=vec4(p.xz*U3,U3,1.), c2=c1; float l=3., l2=3.;
  vec3 base=vTe.rgb*(.80+.40*mac), vert=base*mix(vec3(.86,1.03,.84),vec3(1.20,1.03,.98),smoothstep(.3,.72,mac));
  float hw=smoothstep(.30,.70,vTe.a+((m3.g-.5)*.7+(m2.b-.5)*.5)*step(.01,vTe.a)*step(vTe.a,.985)); vec3 a=mix(base,vert,hw);
  couche(smoothstep(.2,.7,sable),4.,vec4(p.xz*1170./4096.,1170./4096.,.3),l,c1,l2,c2,kk); couche(hw,0.,vec4(p.xz*U1,U1,1.),l,c1,l2,c2,kk);
  if(champ>.03){ vec2 q0=vec2(p.x*.8+p.z*.6,p.z*.8-p.x*.6)+uOrig.xy, q=q0+18.*vec2(sin(q0.y*6.2831853*3./2048.),sin(q0.x*6.2831853*2./2048.)); vec2 id=floor(q/vec2(256.,160.)), f=q-id*vec2(256.,160.); id=mod(id,64.); float h=h21(id+3.7), h2=h21(id.yx+11.3), bo=min(min(f.x,256.-f.x),min(f.y,160.-f.y));
    vec3 cu=h<.26?vec3(.43,.315,.115):h<.42?vec3(.075,.135,.028):h<.56?vec3(.195,.125,.075):h<.64?vec3(.44,.37,.030):h<.78?vec3(.30,.255,.105):vert; float lab=step(h,.78);
    float sens=h2>.5?q.x:q.y, pf=fwidth(sens), rang=.5+.5*sin(sens*6.2831853/(h>.42&&h<.56?.9:1.5)); cu*=(.84+.32*m2.r)*(.9+.2*m3.r)*mix(1.,.72+.42*rang,(1.-smoothstep(.22,.75,pf))*lab);
    a=mix(a,cu,smoothstep(.15,.6,champ*smoothstep(1.4,3.2,bo+(m3.r-.5)*1.4)*step(h,.78))); }
  float forest=smoothstep(.22,.6,vT.x+(m3.g-.5)*.5); a=mix(a,mix(vec3(.104,.080,.050),vec3(.074,.086,.036),m2.b)*(.75+.5*m3.r),forest); couche(forest,1.,vec4(p.xz*1412./4096.,1412./4096.,1.),l,c1,l2,c2,kk);
  float can=smoothstep(uMisc.w*.12,uMisc.w*.42,eyeD)*smoothstep(.22,.42,vT.x+(m2.b-.5)*.34);
  if(can>.01){ vec4 cb=texture(tNoise,vec2(dot(p.xz,vec2(29.,-47.)),dot(p.xz,vec2(47.,29.)))/4096.+(m1.rg-.5)*.9); a=mix(a,mix(mix(vec3(.022,.039,.017),vec3(.040,.055,.016),smoothstep(.3,.7,m1.r*.7+cb.g*.3)),vTe.rgb*.42,.3)*(.52+.46*cb.r+.36*cb.b+.26*m1.g)*.85,can); gr*=1.-can; }
  float pv=smoothstep(.25,.7,abs(vT.z)+(m3.r-.5)*.45+(m2.g-.5)*.35), port=step(0.,vT.z);
  if(pv>.01){ a=mix(a,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),m2.r)*mix(vec3(.56,.565,.55),vec3(1.),port),pv); float up=mix(1862.,1706.,port)/4096.; couche(pv,mix(3.,6.,port),vec4(p.xz*up,up,1.),l,c1,l2,c2,kk); }
  float rk=smoothstep(.80,.66,slope+(m2.b-.5)*.22+(m3.b-.5)*.10)*(1.-smoothstep(.3,.8,sable));
  if(rk>.01){ float loin=smoothstep(260.,1500.,eyeD), serre=1.-smoothstep(160.,700.,eyeD), rouge=smoothstep(1.5,2.1,vS.y/max(vS.w,.02)), str=texture(tNoise,vec2((p.x+p.z)*48./4096.,p.y*.004)).g, band=texture(tNoise,vec2((p.x-p.z)*9./4096.,p.y*mix(.0062,.034,serre))).r, creux=.5;
    band=mix(.5,band,mix(.45,1.,max(serre,rouge))); vec3 tone=vS.yzw*mix(.62+.42*str+.36*band,.50+.35*str+.95*band,rouge); vec3 w=abs(n0);
    if(loin>.01){ float c=w.x>w.z?p.z:p.x; creux=texture(tNoise,vec2(c*5./4096.,p.y*.00055)+(m1.rg-.5)*.10).r*.62+texture(tNoise,vec2(c*19./4096.,p.y*.0019)+(m1.rg-.5)*.2).g*.38; tone*=mix(1.,mix(.40,.92,smoothstep(.34,.66,creux)),loin*.8); }
    a=mix(a,tone,rk); float ur=mix(745.,132.,smoothstep(60.,260.,eyeD))>400.?745./4096.:132./4096.; couche(rk,2.,vec4((w.y>max(w.x,w.z)?p.xz:w.x>w.z?p.zy:p.xy)*ur,ur,1.),l,c1,l2,c2,kk); }
  float nv=clamp(vT.w+clamp(uLampK.w,0.,1.)*smoothstep(.04,.85,uState.z)*.66,0.,1.), sn=smoothstep(.30,.62,nv+((m1.b-.5)*.35+(m2.r-.5)*.3+(m3.g-.5)*.2)*step(.01,nv)*step(nv,.97))*smoothstep(.50,.72,slope+(m2.g-.5)*.2)*(1.-.75*pv);
  if(sn>.01){ a=mix(a,vec3(.78,.82,.88),sn); couche(sn,4.,vec4(p.xz*293./4096.,293./4096.,.3),l,c1,l2,c2,kk); }
  vec3 d=mix(vec3(1.),matiere(l,c1,l2,c2,kk,px),gr); a*=d;
  float w=wet*(1.-sn); a*=mix(1.,.62,w); gAO=mix(1.,clamp(d.g,.55,1.),.5); gRough=mix(.92,.60,w*.8); surfaceAlbedo=a;
}
#endif
#if defined(RW_VOIE)&&defined(RW_LEGER)
{ // mêmes grandeurs que la version complète : voir matieres.glsl.ts
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z); float o=vUVw.x, s=vUVw.y, h=vT.x, rev=floor(vS.y+.03), mq0=floor(vS.x+.5), pave=step(7.5,mq0), mq=mq0-8.*pave, etat=clamp((vS.y-rev)/.9,0.,1.), frais=clamp(uLampK.w,0.,1.)*smoothstep(.04,.85,uState.z)*.66, dis=step(500.,h); gIndoor=vT.z; bool meuble=rev>1.5&&rev<5.5;
  float blanc=step(3.5,rev)*step(rev,4.5), neige=max(clamp(clamp(vS.w,0.,1.)+frais,0.,1.),blanc), sable=clamp(-vS.w,0.,1.)*(1.-blanc);
  vec4 m2=texture(tNoise,p.xz*132./4096.), m3=texture(tNoise,p.xz*773./4096.); const float U3=1862./4096.,U1=1575./4096.; float px=fwidth(o)+1e-4, py=fwidth(s)+1e-4, pp=length(fwidth(p.xz))*.6, worn=m2.r*.6+m3.g*.4, l=5., l2=5., kk=0., gr=1., ro=.86; vec4 c1=vec4(p.xz*1241./4096.,1241./4096.,1.), c2=c1;
  vec3 a=mix(vec3(.066,.066,.067),vec3(.138,.134,.127),clamp(worn*.7+(1.-etat)*.75,0.,1.)); if(rev==1.) a=mix(vec3(.27,.262,.245),vec3(.35,.34,.315),worn); if(rev==6.){ a=mix(vec3(.19,.17,.14),vec3(.27,.25,.21),m2.r); l=l2=6.; c1=c2=vec4(p.xz*1706./4096.,1706./4096.,1.); }
  float lane=mq==4.?abs(abs(abs(o)-4.4)-1.75):abs(abs(o)-h*.5), tr=smoothstep(.42,.12,abs(lane-.78))*(1.-dis); a*=1.-.14*tr;
  if(rev<1.5&&dis<.5){ float hs=fract(sin(floor(vT.w+.5)*12.9898)*43758.5453), hp=fract(hs*17.31); vec2 c=vec2((hs>.5?1.:-1.)*h*.5,4.), hf=vec2(h*(.2+.25*hp),1.2+2.4*fract(hs*31.)), q=abs(vec2(o,mod(s,8.))-c)-hf; float bd=max(q.x,q.y); if(fract(hs*7.7)<(1.-etat)*.75){ a=mix(a,a*(fract(hs*53.)>.45?.66:1.2),smoothstep(px,-px,bd)); a=mix(a,vec3(.022),smoothstep(.035+px,.02,abs(bd))*.8); } }
  float scuff=mix(1.,smoothstep(.16,.5,m3.r*.6+.33),.4+.6*(1.-etat)), dash=smoothstep(-py,py,mod(s,13.))*smoothstep(py,-py,mod(s,13.)-3.), dl=mix(dash,.23,smoothstep(2.,7.,py)), paint=0.;
  #define TRAIT(x,e) smoothstep((e)+px,(e)-px,abs(x))*min(1.,2.*(e)/px)
  if(mq==1.||mq==3.) paint=max(paint,TRAIT(abs(o)-(h-.24),.07)*(mq==3.?1.:dl)); if(mq==2.||mq==3.) paint=max(paint,TRAIT(o,.075)*dl);
  if(mq==4.){ paint=max(TRAIT(abs(o)-(h-2.7),.11),TRAIT(abs(o)-1.0,.09)); paint=max(paint,TRAIT(abs(o)-4.6,.07)*dl); }
  paint*=max(vS.z,0.)*step(vT.y,.5)*(1.-dis)*mix(scuff,.8,smoothstep(15.,60.,eyeD))*step(rev,1.5); a=mix(a,vec3(.64,.62,.57)*(.8+.3*m3.g),paint*.92);
  float place=0.; if(vT.y<.5&&vS.z<0.&&!meuble){ vec4 n2=texture(tNoise,p.xz*72./4096.), n3=texture(tNoise,p.xz*455./4096.); float z=-vS.z, q=fwidth(z)+1e-4, up=mix(1862.,1706.,pave)/4096.; place=mix(smoothstep(.38,.62,z+(n3.r-.5)*.30+(n2.g-.5)*.22),smoothstep(-q,q,z-.5),pave); a=mix(a,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),n2.r)*mix(vec3(.56,.565,.55),vec3(1.),pave),place); a=mix(a,vec3(.30,.285,.25)*(.72+.5*m3.g),pave*smoothstep(.019+q,.019-q,abs(z-.519))); couche(place,mix(3.,6.,pave),vec4(p.xz*up,up,1.),l,c1,l2,c2,kk); gSol=place; }
  vec3 g=mix(vec3(.175,.152,.118),vTe.rgb*1.25,.55); if(rev==3.) g=vTe.rgb*1.04; if(rev==4.) g=vec3(.62,.65,.69); if(rev==5.) g=vec3(.17,.125,.082); g*=.82+.36*m2.g; bool clair=rev==4.||rev==3.; float gk=dis>.5?0.:smoothstep(h-.02,h+.32,abs(o)+(m3.b-.5)*.7)*(1.-place); if(vT.y>.5&&vT.y<1.5) gk=max(gk,smoothstep(2.,2.6,vS.x)); if(meuble) gk=1.; couche(gk,clair?4.:3.,vec4(p.xz*U3,U3,clair?.25:1.),l,c1,l2,c2,kk);
  if(meuble){ g*=mix(1.12,.80,smoothstep(.5,.1,abs(abs(o)-.82+(m2.r-.5)*.3))); float mi=smoothstep(.55,.1,abs(o))*step(h,2.6)*vTe.a*smoothstep(.3,.6,m3.r)*step(rev,5.5)*(1.-blanc); g=mix(g,vTe.rgb,mi); couche(mi,0.,vec4(p.xz*U1,U1,1.),l,c1,l2,c2,kk); }
  float ras=!meuble&&vT.y>.5&&vT.y<1.5?clamp(vS.x,0.,1.):0., hb=dis>.5?0.:smoothstep(h+mix(meuble?-.45:.2,.08,ras),h+mix(meuble?1.05:1.25,.72,ras),abs(o)+(m2.b-.5)*mix(meuble?1.7:1.2,.3,ras)+(m3.r-.5)*mix(.9,.45,ras))*(1.-gIndoor);
  if(hb>.01){ vec4 s1=texture(tNoise,p.xz*13./4096.), s2=texture(tNoise,p.xz*72./4096.), s3=texture(tNoise,p.xz*455./4096.); float mac=s1.r*.6+s2.g*.4, hw=smoothstep(.30,.70,vTe.a+((s3.g-.5)*.7+(s2.b-.5)*.5)*step(.01,vTe.a)*step(vTe.a,.985)); vec3 b=vTe.rgb*(.80+.40*mac); b=mix(b,b*mix(vec3(.86,1.03,.84),vec3(1.20,1.03,.98),smoothstep(.3,.72,mac)),hw);
    float sn=neige>.01?smoothstep(.30,.62,neige+((s1.b-.5)*.35+(s2.r-.5)*.3+(s3.g-.5)*.2)*step(neige,.97)):0.; b=mix(b,vec3(.78,.82,.88),sn); float fo=smoothstep(.22,.6,(vT.y-1.)*2.5+(s3.g-.5)*.5)*step(1.001,vT.y); b=mix(b,mix(vec3(.104,.080,.050),vec3(.074,.086,.036),s2.b)*(.75+.5*s3.r),fo); hw*=1.-fo; g=mix(g,b,hb); couche(hb,3.,vec4(p.xz*U3,U3,1.),l,c1,l2,c2,kk); couche(hb*smoothstep(.2,.7,sable),4.,vec4(p.xz*1170./4096.,1170./4096.,.3),l,c1,l2,c2,kk); couche(hb*hw,0.,vec4(p.xz*U1,U1,1.),l,c1,l2,c2,kk); couche(hb*sn,4.,vec4(p.xz*293./4096.,293./4096.,.3),l,c1,l2,c2,kk); }
  float cour=!meuble&&vT.y>.5&&vT.y<1.5?abs(vS.z):0.;
  if(cour>.01){ vec4 n2=texture(tNoise,p.xz*72./4096.), n3=texture(tNoise,p.xz*455./4096.); float port=step(0.,vS.z), k=smoothstep(.25,.7,cour+(n3.r-.5)*.45+(n2.g-.5)*.35); g=mix(g,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),n2.r)*mix(vec3(.56,.565,.55),vec3(1.),port),k); float up=mix(1862.,1706.,port)/4096.; couche(k*gk,mix(3.,6.,port),vec4(p.xz*up,up,1.),l,c1,l2,c2,kk); }
  gSol=max(gSol,gk); a=mix(a,g,gk); ro=mix(ro,.95,gk); if(meuble&&vS.z>.01){ float k=smoothstep(.15,.75,vS.z+(m3.g-.5)*.5*step(vS.z,.98)); a=mix(a,mix(vec3(.112,.1,.08),vec3(.162,.148,.118),m2.r),k); couche(k,3.,vec4(p.xz*U3,U3,1.),l,c1,l2,c2,kk); }
  float sf=dis>.5?0.:smoothstep(.16,.46,frais+(m2.b-.5)*.22+(m3.r-.5)*.26-tr*.42)*(1.-hb)*(1.-gIndoor)*step(.01,frais); a=mix(a,vec3(.74,.78,.84),sf*.86); gr*=1.-.8*sf;
  vec3 d=mix(vec3(1.),matiere(l,c1,l2,c2,kk,pp),gr*(1.-.6*paint)); a*=d;
  float film=wet*(1.-gIndoor)*(1.-sf), pud=smoothstep(.57,.75,m2.b*.55+m3.g*.12+tr*.16+film*.22)*film*(1.-gk); a*=mix(1.,mix(.5,.7,gk),film)*(1.-.7*pud); ro=mix(ro,mix(.24,.82,gk),film*.9); gRough=mix(ro,.12,pud); gAO=mix(1.,clamp(d.g,.55,1.),.4)*(1.-.95*pud); surfaceAlbedo=a;
  if(film>.01&&gk<.99){ vec3 V=normalize(vEyePosition.xyz-vPositionW); float F=.04+.42*pow(1.-clamp(V.y,0.,1.),4.); gGlow+=skyBase(normalize(vec3(-V.x,V.y+.20,-V.z)))*F*mix(.30*film*(.35+1.1*d.g)*(1.-.5*paint),.80,pud)*(1.-gk); } // ciel dans l'eau : une lecture, sans nuages
}
#endif
`;
/** Fonction commune aux deux, à poser hors de main. */
export const GRAIN_LEGER = `
#if defined(RW_LEGER)&&(defined(RW_SOL)||defined(RW_VOIE))
// grain d'une matière, de moyenne 1 : le niveau de réduction est calculé à la main, les branches empêchent de le laisser à la carte
vec3 grain(float l,vec2 uv,float px){ return textureLod(tAlb,vec3(uv,l),max(0.,log2(px*512.)-.4)).rgb*2.; }
// pose une matière de poids k (cv : position, échelle, force du grain) : la dominante et sa voisine restent, sans marche à mi-chemin
void couche(float k,float n,vec4 cv,inout float l,inout vec4 c1,inout float l2,inout vec4 c2,inout float kk){ if(k>.5){ l2=l; c2=c1; kk=1.-k; l=n; c1=cv; } else if(k>.01){ l2=n; c2=cv; kk=k; } }
vec3 matiere(float l,vec4 c1,float l2,vec4 c2,float kk,float px){ vec3 d=mix(vec3(1.),grain(l,c1.xy,px*c1.z),c1.w); if(kk>.02) d=mix(d,mix(vec3(1.),grain(l2,c2.xy,px*c2.z),c2.w),kk); return d; }
#endif
`;
