/**
 * Matières du continent, insérées dans glsl.ts : RW_SOL (sol de tous les biomes) et RW_VOIE (chaussées découpées).
 * Tous les motifs ont une période qui divise 4 096 m : recentrer l'origine locale, toujours d'un multiple de 4 096 m, ne change aucun dessin.
 */
export const SOL_SURFACE = `
#if defined(RW_SOL)&&!defined(RW_LEGER)
{ // vT : bois, distance à la route, revêtement des haltes, neige ; vS : champ (négatif : sable, jamais de roche), couleur de roche ; vTe : couleur, part d'herbe
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW; float slope=n0.y;
  vec4 m1=texture(tNoise,p.xz*13./4096.), m2=texture(tNoise,p.xz*72./4096.), m3=texture(tNoise,p.xz*455./4096.);
  float mac=m1.r*.6+m2.g*.4, farK=smoothstep(25.,140.,eyeD), sable=clamp(-vS.x,0.,1.), champ=clamp(vS.x,0.,1.); vec2 ax=dFdx(p.xz), ay=dFdy(p.xz); const float U1=1575./4096., U2=241./4096., U3=1862./4096.;
  vec3 base=vTe.rgb*(.80+.40*mac), vert=base*mix(vec3(.86,1.03,.84),vec3(1.20,1.03,.98),smoothstep(.3,.72,mac));
  Lay g=lay(0.,p.xz*U2,ax*U2,ay*U2,vert); if(eyeD<420.) g=lmix(lay(0.,p.xz*U1,ax*U1,ay*U1,vert),g,mix(.35+.5*farK,1.,smoothstep(260.,420.,eyeD)));
  Lay mi=lmix(lay(3.,p.xz*U3,ax*U3,ay*U3,base),lay(3.,p.xz*U2,ax*U2,ay*U2,base),.3+.5*farK); mi.r=max(mi.r,.86);
  if(sable>.02){ const float R1=1170./4096.,R2=170./4096.; Lay sa=lmix(lay(4.,p.xz*R1,ax*R1,ay*R1,base),lay(4.,p.xz*R2,ax*R2,ay*R2,base),.4+.4*farK); sa.a=mix(sa.a,base,.7); sa.n*=.55; sa.o=mix(sa.o,1.,.6); 
    // rides de vent, effacées avec la distance
    float ph=dot(p.xz,vec2(1024.,384.))*6.2831853/4096.*4.+(m2.r-.5)*26.+(m3.g-.5)*3., rf=1.-smoothstep(8.,34.,eyeD); sa.n+=vec2(.93,.36)*cos(ph)*.34*rf*sable; sa.r=.95; mi=lmix(mi,sa,smoothstep(.2,.7,sable)); }
  g=lmix(mi,g,smoothstep(.30,.70,vTe.a+((m3.g-.5)*.7+(m2.b-.5)*.5)*step(.01,vTe.a)*step(vTe.a,.985)));
  // champs : trame partagée avec les haies (PARCELLE dans flore.ts)
  if(champ>.03){ vec2 q0=vec2(p.x*.8+p.z*.6,p.z*.8-p.x*.6)+uOrig.xy, q=q0+18.*vec2(sin(q0.y*6.2831853*3./2048.),sin(q0.x*6.2831853*2./2048.)); vec2 id=floor(q/vec2(256.,160.)), f=q-id*vec2(256.,160.); id=mod(id,64.); float h=h21(id+3.7), h2=h21(id.yx+11.3), bo=min(min(f.x,256.-f.x),min(f.y,160.-f.y));
    vec3 cu=h<.26?vec3(.43,.315,.115):h<.42?vec3(.075,.135,.028):h<.56?vec3(.195,.125,.075):h<.64?vec3(.44,.37,.030):h<.78?vec3(.30,.255,.105):vert; float lab=step(h,.78);
    float sens=h2>.5?q.x:q.y, px=fwidth(sens), rang=.5+.5*sin(sens*6.2831853/(h>.42&&h<.56?.9:1.5)), rk=1.-smoothstep(.22,.75,px), pas=smoothstep(.55,.0,abs(abs(mod(sens,18.)-9.)-.9)/(1.+px))*(1.-smoothstep(1.,4.,px)); cu*=(.84+.32*m2.r)*(.9+.2*m3.r)*mix(1.,.72+.42*rang,rk*lab)*(1.-.3*pas*lab);
    float k=champ*smoothstep(1.4,3.2,bo+(m3.r-.5)*1.4)*step(h,.78); Lay c=lay(h>.42&&h<.56?3.:0.,p.xz*U1,ax*U1,ay*U1,cu); c.a=mix(c.a,cu,.45*farK); g=lmix(g,c,smoothstep(.15,.6,k)); }
  float forest=smoothstep(.22,.6,vT.x+(m3.g-.5)*.5); vec3 fA=mix(vec3(.104,.080,.050),vec3(.074,.086,.036),m2.b)*(.75+.5*m3.r);
  if(forest>.01){ Lay f=lmix(lay(1.,p.xz*1412./4096.,ax*1412./4096.,ay*1412./4096.,fA),lay(1.,p.xz*U2,ax*U2,ay*U2,fA),.3+.5*farK); g=lmix(g,f,forest); }
  // au-delà des arbres dessinés, la canopée est peinte sur le relief
  // couvert à trois échelles (houppiers, bouquets, peuplements), chacune tournée et décalée par la suivante : la trame du bruit ne se répète pas ; ce qui passe sous le pixel s'efface
  float can=smoothstep(uMisc.w*.12,uMisc.w*.42,eyeD);
  if(can>.01&&vT.x>.03){ float fw=max(length(ax),length(ay)), kh=1.-smoothstep(2.5,9.,fw), kb=1.-smoothstep(9.,34.,fw);
    vec4 cp=texture(tNoise,vec2(dot(p.xz,vec2(11.,7.)),dot(p.xz,vec2(-7.,11.)))/4096.), cb=texture(tNoise,vec2(dot(p.xz,vec2(29.,-47.)),dot(p.xz,vec2(47.,29.)))/4096.+(cp.rg-.5)*.9), ch=texture(tNoise,vec2(dot(p.xz,vec2(83.,61.)),dot(p.xz,vec2(-61.,83.)))/4096.+(cp.ba-.5)*1.7+(cb.rg-.5)*.35);
    can*=smoothstep(.22,.42,vT.x+(cb.b-.5)*.34*kb); vec3 ess=mix(vec3(.022,.039,.017),vec3(.040,.055,.016),smoothstep(.3,.7,cp.r*.7+cb.g*.3));
    g.a=mix(g.a,mix(ess,vTe.rgb*.42,.3)*(.52+.46*mix(.5,ch.g,kh)+.36*mix(.5,cb.b,kb)+.26*cp.g),can); g.n=mix(g.n,(ch.rb-.5)*2.6*kh+(cb.rg-.5)*1.5*kb,can); g.o=mix(g.o,.55+.45*mix(.5,ch.g,kh),can); g.r=mix(g.r,.95,can); }
  float pv=smoothstep(.25,.7,abs(vT.z)+(m3.r-.5)*.45+(m2.g-.5)*.35);
  if(pv>.01){ float port=step(0.,vT.z), sz=mix(1862.,1706.,port)/4096.; vec3 tp=mix(vec3(.20,.178,.145),vec3(.29,.262,.215),m2.r)*mix(vec3(.56,.565,.55),vec3(1.),port); Lay s=lay(mix(3.,6.,port),p.xz*sz,ax*sz,ay*sz,tp); s.r=max(s.r,mix(.9,0.,port)); if(vT.z>0.) s=lmix(s,g,smoothstep(.62,.8,m3.g+m2.b*.35-.1)*.6*(1.-s.o)); else s=lmix(s,g,smoothstep(.55,.75,m2.b)*.35); g=lmix(g,s,pv); }
  vec3 alb=g.a, nn=vec3(g.n.x,0.,g.n.y)*mix(.9,.55,farK); float ro=g.r, ao=g.o;
  float rk=smoothstep(.80,.66,slope+(m2.b-.5)*.22+(m3.b-.5)*.10)*(1.-smoothstep(.3,.8,sable));
  // couloirs et éperons lisibles de loin : bruit étiré dans le sens de la pente, le long de la courbe de niveau de chaque face
  float creux=.5, loin=smoothstep(260.,1500.,eyeD);
  if(slope<.86&&loin>.01){ float wx=n0.x*n0.x/max(n0.x*n0.x+n0.z*n0.z,1e-4); wx=smoothstep(.3,.7,wx); vec2 dc=(m1.rg-.5)*.10; const float e=14.;
    #define COULOIR(c,k) (texture(tNoise,vec2((c)*5./4096.,p.y*.00055)+dc+(k)).r*.62+texture(tNoise,vec2((c)*19./4096.,p.y*.0019)+dc*2.+(k)).g*.38)
    float cz=COULOIR(p.z,.37), cx=COULOIR(p.x,.11), gz=COULOIR(p.z+e,.37)-cz, gx=COULOIR(p.x+e,.11)-cx; creux=mix(cx,cz,wx);
    n0=normalize(n0-vec3(gx*(1.-wx),0.,gz*wx)*5.*loin*smoothstep(.86,.62,slope)); }
  if(rk>.01){ float rouge0=smoothstep(1.5,2.1,vS.y/max(vS.w,.02)); vec3 a1,a2; float r1,r2,o1,o2; float str=texture(tNoise,vec2((p.x+p.z)*48./4096.,p.y*.004)).g, serre=1.-smoothstep(160.,700.,eyeD), band=mix(texture(tNoise,vec2((p.x-p.z)*9./4096.,p.y*.0062)).r,texture(tNoise,vec2((p.x-p.z)*9./4096.,p.y*.034)).r,serre); // strates : larges de loin, sinon la même série de lignes couvre toute la paroi
    band=mix(.5,band,mix(.45,1.,max(serre,rouge0))); float rouge=smoothstep(1.5,2.1,vS.y/max(vS.w,.02));
    vec3 tone=vS.yzw*mix(.62+.42*str+.36*band,.50+.35*str+.95*band,rouge);
    vec3 q1=vec3(0.); a1=tone; r1=.8; o1=1.; if(eyeD<400.) q1=rockN(p,n0,4096./745.,tone,a1,r1,o1); vec3 q2=rockN(p,n0,mix(4096./132.,4096./34.,step(700.,eyeD)),tone,a2,r2,o2);
    float fk=smoothstep(40.,400.,eyeD); vec3 a=mix(a1*(.5+a2/tone*.5),a2,fk);
    float moss=smoothstep(.55,.8,slope+q2.y*.45+(m3.r-.5)*.5)*vTe.a; a=mix(a,g.a,moss*.85);
    // au loin, la texture répétée s'efface au profit des grandes formes : éperons clairs, couloirs sombres, éboulis au pied
    vec3 gros=tone*mix(.40,.92,smoothstep(.34,.66,creux))*mix(.9,1.14,smoothstep(.62,.78,slope)); a=mix(a,gros,loin*.8);
    alb=mix(alb,a,rk); nn=mix(nn,q1*1.1*(1.-fk)+q2*1.7*(1.-loin*.85),rk); ro=mix(ro,.62+.3*r1,rk); ao=mix(ao,mix(o1*o2,o2,fk),rk); }
  // neige du pays, plus celle qui vient de tomber : elle prend par taches, puis fond quand l'averse est passée
  float nv=clamp(vT.w+clamp(uLampK.w,0.,1.)*smoothstep(.04,.85,uState.z)*.66,0.,1.), sn=smoothstep(.30,.62,nv+((m1.b-.5)*.35+(m2.r-.5)*.3+(m3.g-.5)*.2)*step(.01,nv)*step(nv,.97)+(.5-creux)*1.5*loin*step(.01,nv))*smoothstep(.50,.72,slope+(m2.g-.5)*.2+nn.y*.2+(.52-creux)*1.7*loin); sn*=1.-.75*pv;
  if(sn>.01){ Lay s=lay(4.,p.xz*293./4096.,ax*293./4096.,ay*293./4096.,vec3(.78,.82,.88)); s.a=mix(s.a,vec3(.78,.82,.88),.7); s.n*=.6; alb=mix(alb,s.a,sn); nn=mix(nn,vec3(s.n.x,0.,s.n.y)*.4,sn); ro=mix(ro,.55,sn); ao=mix(ao,1.,sn); }
  normalW=normalize(n0+nn*.85); gAO=mix(1.,ao,.85); gRough=clamp(ro+.12,.4,1.);
  float w=wet*(1.-sn); alb*=mix(1.,.62,w); gRough=mix(gRough,gRough*.62,w*.8);
  surfaceAlbedo=alb;
}
#endif
#if defined(RW_VOIE)&&!defined(RW_LEGER)
{ // vT : demi-largeur, genre, sous terre, tirage ; vS : marquage, revêtement et état, présence du marquage, neige ou sable du terrain ; vTe : bas-côté, part d'herbe
  vec3 p=vPositionW+vec3(uLampK.y,0.,uLampK.z), n0=normalW; float o=vUVw.x, s=vUVw.y, h=vT.x, rev=floor(vS.y+.03), mq0=floor(vS.x+.5), pave=step(7.5,mq0), mq=mq0-8.*pave, etat=clamp((vS.y-rev)/.9,0.,1.), frais=clamp(uLampK.w,0.,1.)*smoothstep(.04,.85,uState.z)*.66, neige=max(clamp(clamp(vS.w,0.,1.)+frais,0.,1.),step(3.5,rev)*step(rev,4.5)), sable=clamp(-vS.w,0.,1.)*(1.-step(3.5,rev)*step(rev,4.5)), dis=step(500.,h); gIndoor=vT.z; bool meuble=rev>1.5&&rev<5.5;
  vec2 ax=dFdx(p.xz), ay=dFdy(p.xz); vec4 m2=texture(tNoise,p.xz*132./4096.), m3=texture(tNoise,p.xz*773./4096.); const float U3=1862./4096.,U1=1575./4096.,E1=1241./4096.,E2=372./4096.;
  float px=fwidth(o)+1e-4, py=fwidth(s)+1e-4, worn=m2.r*.6+m3.g*.4;
  vec3 base=mix(vec3(.066,.066,.067),vec3(.138,.134,.127),clamp(worn*.7+(1.-etat)*.75,0.,1.)); if(rev==1.) base=mix(vec3(.27,.262,.245),vec3(.35,.34,.315),worn);
  Lay a=lmix(lay(5.,p.xz*E1,ax*E1,ay*E1,base),lay(5.,p.xz*E2,ax*E2,ay*E2,base),.35);
  if(rev==6.){ const float V=1706./4096.; a=lay(6.,p.xz*V,ax*V,ay*V,mix(vec3(.19,.17,.14),vec3(.27,.25,.21),m2.r)); }
  float voies=mq==4.?2.:1., larg=mq==4.?3.5:h*.5; // axe de chaque voie, puis bandes de roulement
  float lane=mq==4.?abs(abs(abs(o)-4.4)-1.75):abs(abs(o)-h*.5), tr=smoothstep(.42,.12,abs(lane-.78))*(1.-dis); a.a*=1.-.14*tr; a.r-=.10*tr;
  float hs=fract(sin(floor(vT.w+.5)*12.9898)*43758.5453), hp=fract(hs*17.31); // une dalle de 8 m, tirage entier commun à ses trois sommets
  if(rev<1.5&&dis<.5){ float usure=1.-etat; vec2 c=vec2((hs>.5?1.:-1.)*h*.5,4.), hf=vec2(h*(.2+.25*hp),1.2+2.4*fract(hs*31.)), q=abs(vec2(o,mod(s,8.))-c)-hf; float bd=max(q.x,q.y);
    if(fract(hs*7.7)<usure*.75){ a.a=mix(a.a,a.a*(fract(hs*53.)>.45?.66:1.2),smoothstep(px,-px,bd)); float jt=smoothstep(.035+px,.02,abs(bd)); a.a=mix(a.a,vec3(.022),jt*.8); a.r=mix(a.r,.45,jt*.7); }
    float cn=texture(tNoise,p.xz*315./4096.+m3.rg*.05).b, cw=fwidth(cn), crack=smoothstep(.022+cw,.0,abs(cn-.5))*(.022/(.022+cw))*smoothstep(.62-usure*.3,.8-usure*.3,m2.g)*(1.-smoothstep(20.,60.,eyeD)); a.a*=1.-.6*crack; }
  // marquage
  float scuff=mix(1.,smoothstep(.16,.5,m3.r*.6+a.o*.5+.08),.4+.6*(1.-etat)), dash=smoothstep(-py,py,mod(s,13.))*smoothstep(py,-py,mod(s,13.)-3.), dl=mix(dash,.23,smoothstep(2.,7.,py)); float paint=0.;
  #define LIGNE(x,e) smoothstep((e)+px,(e)-px,abs(x))*min(1.,2.*(e)/px)
  if(mq==1.||mq==3.) paint=max(paint,LIGNE(abs(o)-(h-.24),.07)*(mq==3.?1.:dl)); if(mq==2.||mq==3.) paint=max(paint,LIGNE(o,.075)*dl);
  if(mq==4.){ paint=max(LIGNE(abs(o)-(h-2.7),.11),LIGNE(abs(o)-1.0,.09)); paint=max(paint,LIGNE(abs(o)-4.6,.07)*dl); }
  paint*=max(vS.z,0.)*step(vT.y,.5)*(1.-dis)*mix(scuff,.8,smoothstep(15.,60.,eyeD))*step(rev,1.5); a.a=mix(a.a,vec3(.64,.62,.57)*(.8+.3*m3.g),paint*.92); a.r=mix(a.r,.55,paint);
  // entrée d'une place : l'enrobé s'arrête, la cour ou les pavés prennent la suite ; une rangée de bordures tient les pavés
  float place=0., bo=0.; Lay pc=a; if(vT.y<.5&&vS.z<0.&&!meuble){ vec4 n2=texture(tNoise,p.xz*72./4096.), n3=texture(tNoise,p.xz*455./4096.); float z=-vS.z, sz=mix(1862.,1706.,pave)/4096., q=fwidth(z)+1e-4; pc=lay(mix(3.,6.,pave),p.xz*sz,ax*sz,ay*sz,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),n2.r)*mix(vec3(.56,.565,.55),vec3(1.),pave)); pc.r=max(pc.r,mix(.9,0.,pave));
    place=mix(smoothstep(.38,.62,z+(n3.r-.5)*.30+(n2.g-.5)*.22+(m3.b-.5)*.10),smoothstep(-q,q,z-.5),pave); bo=pave*smoothstep(.019+q,.019-q,abs(z-.519)); gSol=place; }
  // accotement puis bas-côté du pays
  vec3 gr=mix(vec3(.175,.152,.118),vTe.rgb*1.25,.55); if(rev==3.) gr=vTe.rgb*1.04; if(rev==4.) gr=vec3(.62,.65,.69); if(rev==5.) gr=vec3(.17,.125,.082);
  Lay g=lay(rev==4.||rev==3.?4.:3.,p.xz*U3,ax*U3,ay*U3,gr*(.82+.36*m2.g)); g.r=max(g.r,.9); if(rev==4.||rev==3.){ g.a=mix(g.a,gr*(.82+.36*m2.g),.82); g.n*=.4; g.o=mix(g.o,1.,.7); } /* les brindilles de la photo de sable se répéteraient tous les deux mètres */ float gk=dis>.5?0.:smoothstep(h-.02,h+.32,abs(o)+(m3.b-.5)*.7+(g.o-.5)*.25)*(1.-place); if(vT.y>.5&&vT.y<1.5) gk=max(gk,smoothstep(2.,2.6,vS.x));
  if(meuble){ gk=1.; float orn=smoothstep(.5,.1,abs(abs(o)-.82+(m2.r-.5)*.3)); g.a*=mix(1.12,.80,orn); float milieu=smoothstep(.55,.1,abs(o))*step(h,2.6)*vTe.a; g=lmix(g,lay(0.,p.xz*U1,ax*U1,ay*U1,vTe.rgb),milieu*smoothstep(.3,.6,m3.r)*step(rev,5.5)*(rev==4.?0.:1.)); }
  float ras=!meuble&&vT.y>.5&&vT.y<1.5?clamp(vS.x,0.,1.):0., hb=dis>.5?0.:max(place,smoothstep(h+mix(meuble?-.45:.2,.08,ras),h+mix(meuble?1.05:1.25,.72,ras),abs(o)+(m2.b-.5)*mix(meuble?1.7:1.2,.3,ras)+(m3.r-.5)*mix(.9,.45,ras))); // largeur irrégulière : larges festons, puis grain
  if(hb>.01){ // teintes et bruits de RW_SOL : le bas-côté se confond avec le terrain qu'il touche
    const float U2=241./4096.; vec4 s1=texture(tNoise,p.xz*13./4096.), s2=texture(tNoise,p.xz*72./4096.), s3=texture(tNoise,p.xz*455./4096.); float mac=s1.r*.6+s2.g*.4, fk=smoothstep(25.,140.,eyeD); vec3 vb=vTe.rgb*(.80+.40*mac), vv=vb*mix(vec3(.86,1.03,.84),vec3(1.20,1.03,.98),smoothstep(.3,.72,mac));
    Lay bm=lmix(lay(3.,p.xz*U3,ax*U3,ay*U3,vb),lay(3.,p.xz*U2,ax*U2,ay*U2,vb),.3+.5*fk); bm.r=max(bm.r,.86); Lay b=lmix(bm,lmix(lay(0.,p.xz*U1,ax*U1,ay*U1,vv),lay(0.,p.xz*U2,ax*U2,ay*U2,vv),.35+.5*fk),smoothstep(.30,.70,vTe.a+((s3.g-.5)*.7+(s2.b-.5)*.5)*step(.01,vTe.a)*step(vTe.a,.985))); b.r=clamp(b.r+.12,.4,1.); if(sable>.02){ const float R1=1170./4096.,R2=170./4096.; Lay sa=lmix(lay(4.,p.xz*R1,ax*R1,ay*R1,vb),lay(4.,p.xz*R2,ax*R2,ay*R2,vb),.4+.4*fk); sa.a=mix(sa.a,vb,.7); sa.n*=.55; sa.o=mix(sa.o,1.,.6); float ph=dot(p.xz,vec2(1024.,384.))*6.2831853/4096.*4.+(s2.r-.5)*26.+(s3.g-.5)*3.; sa.n+=vec2(.93,.36)*cos(ph)*.34*(1.-smoothstep(8.,34.,eyeD))*sable*smoothstep(h+.6,h+2.,abs(o)); sa.r=1.; b=lmix(b,sa,smoothstep(.2,.7,sable)*(1.-smoothstep(.30,.70,vTe.a))); }
    if(neige>.01){ float sn=smoothstep(.30,.62,neige+((s1.b-.5)*.35+(s2.r-.5)*.3+(s3.g-.5)*.2)*step(neige,.97)); Lay sq=lay(4.,p.xz*293./4096.,ax*293./4096.,ay*293./4096.,vec3(.78,.82,.88)); sq.a=mix(sq.a,vec3(.78,.82,.88),.7); sq.n*=.4; sq.r=.67; sq.o=1.; b=lmix(b,sq,sn); } float fo=smoothstep(.22,.6,(vT.y-1.)*2.5+(s3.g-.5)*.5)*step(1.001,vT.y); if(fo>.01){ vec3 fA=mix(vec3(.104,.080,.050),vec3(.074,.086,.036),s2.b)*(.75+.5*s3.r); const float F1=1412./4096.; b=lmix(b,lmix(lay(1.,p.xz*F1,ax*F1,ay*F1,fA),lay(1.,p.xz*U2,ax*U2,ay*U2,fA),.3+.5*fk),fo); } g=lmix(g,b,hb*(1.-gIndoor)); }
  if(!meuble&&vT.y>.5&&vT.y<1.5&&abs(vS.z)>.01){ // même cour, mêmes bruits et mêmes seuils que RW_SOL : les deux bords se raccordent
    vec4 n2=texture(tNoise,p.xz*72./4096.), n3=texture(tNoise,p.xz*455./4096.); float port=step(0.,vS.z), sz=mix(1862.,1706.,port)/4096.; Lay c=lay(mix(3.,6.,port),p.xz*sz,ax*sz,ay*sz,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),n2.r)*mix(vec3(.56,.565,.55),vec3(1.),port)); c.r=max(c.r,mix(.9,0.,port)); c=lmix(c,g,port>.5?smoothstep(.62,.8,n3.g+n2.b*.35-.1)*.6*(1.-c.o):smoothstep(.55,.75,n2.b)*.35); g=lmix(g,c,smoothstep(.25,.7,abs(vS.z)+(n3.r-.5)*.45+(n2.g-.5)*.35)); }
  gSol=max(gSol,gk); a=lmix(a,g,gk); if(place>0.){ pc=lmix(pc,g,pave>.5?smoothstep(.62,.8,m3.g+m2.b*.35-.1)*.6*(1.-pc.o):smoothstep(.55,.75,m2.b)*.35); a=lmix(a,pc,place); float jo=smoothstep(.44,.45,abs(fract(o*1.1)-.5)); a.a=mix(a.a,vec3(.30,.285,.25)*(.72+.5*m3.g)*mix(1.,.45,jo),bo); a.n=mix(a.n,a.n*.3,bo); } if(meuble&&vS.z>.01){ vec4 mc=texture(tNoise,p.xz*72./4096.); Lay c=lay(3.,p.xz*U3,ax*U3,ay*U3,mix(vec3(.20,.178,.145),vec3(.29,.262,.215),mc.r)*vec3(.56,.565,.55)); c.r=max(c.r,.9); a=lmix(a,c,smoothstep(.15,.75,vS.z+(m3.g-.5)*.5*step(vS.z,.98))); } float fin=max(length(ax),length(ay));
  vec3 nn=vec3(a.n.x,0.,a.n.y)*mix(.5,.9,gk)*mix(1.,.12,smoothstep(.006,.09,fin)); { vec3 vx=dFdx(nn), vy=dFdy(nn); a.r=sqrt(min(1.,a.r*a.r+min(.35,.6*(dot(vx,vx)+dot(vy,vy))))); }
  // chaussée : une pellicule presque continue, que les roues usent dans leurs voies
  float sf=dis>.5?0.:smoothstep(.16,.46,frais+(m2.b-.5)*.22+(m3.r-.5)*.26-tr*.42)*(1.-hb)*(1.-gIndoor)*step(.01,frais); a.a=mix(a.a,vec3(.74,.78,.84),sf*.86); a.r=mix(a.r,.68,sf); nn*=1.-.5*sf;
  float dry=1.-gIndoor, film=wet*dry*(1.-sf), pud=smoothstep(.57,.75,m2.b*.55+m3.g*.12+tr*.16+film*.22)*film*(1.-gk);
  a.a*=mix(1.,mix(.5,.7,gk),film); a.r=mix(a.r+.05,mix(.24,.82,gk),film*.9); a.r=mix(a.r,.12,pud); nn*=1.-.6*film*(1.-gk); nn*=1.-pud;
  vec2 rg; ripples(p.xz,uState.x,rg); nn+=vec3(rg.x,0.,rg.y)*.22*uState.y*dry*(.25+.75*pud)*(1.-smoothstep(12.,30.,eyeD));
  normalW=normalize(n0+nn); surfaceAlbedo=a.a; gRough=clamp(a.r,.03,1.); gAO=mix(1.,a.o,mix(.6,.85,hb*gk)*(1.-pud))*(1.-.95*pud); if(pud>.004) gGlow+=miroirEau(p.xz,vEyePosition.xyz-vPositionW,vec2(m3.r-.5,m2.g-.5)*vec2(.2,1.))*pud*.85; // même miroir que les autres flaques : jamais plus clair que le ciel
}
#endif
`;
