/** Peau : une texture composée par personnage (teint, taches, rides, barbe rasée, maquillage, tatouages) et une matière à diffusion approchée. */
import { Effect } from '@babylonjs/core/Materials/effect';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { ProceduralTexture } from '@babylonjs/core/Materials/Textures/Procedurals/proceduralTexture';
import '@babylonjs/core/Materials/Textures/Procedurals/proceduralTextureSceneComponent';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { Scene } from '@babylonjs/core/scene';
import { type DonneesHumain, MARQUES_MAX } from './donnees.ts';
import { abandonner, type Envois } from './envoi.ts';
import { borne, hex, lin, type V } from './math.ts';

export interface MarqueDef { nom: string; genre: 'encre' | 'cicatrice'; r: [number, number, number, number] }
const NOM = 'humainPeau';
Effect.ShadersStore[`${NOM}FragmentShader`] = `
precision highp float;varying vec2 vUV;
uniform sampler2D tj;uniform sampler2D tf;uniform sampler2D tv;uniform sampler2D m1;uniform sampler2D m2;uniform sampler2D m3;uniform sampler2D m4;uniform sampler2D mo;
${Array.from({ length: MARQUES_MAX }, (_, i) => `uniform sampler2D d${i};uniform vec4 r${i};uniform vec4 c${i};`).join('')}
uniform vec4 A;uniform vec4 B;uniform vec4 C;uniform vec4 D;uniform vec3 ton;uniform vec3 poil;uniform vec3 cuir;uniform vec4 levre;uniform vec4 fard;uniform vec4 ongle;uniform vec3 linge;
vec3 L(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.1));}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return bruit(p)*.5+bruit(p*2.1+3.7)*.28+bruit(p*4.3+9.1)*.15+bruit(p*8.7)*.07;}
float points(vec2 p,float seuil,float rmin,float rmax){vec2 g=floor(p);float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=g+vec2(x,y);vec2 o=h2(c);float k=h1(c+3.3);if(k<seuil){float r=mix(rmin,rmax,h1(c+8.8));vec2 d=p-c-o;d.x*=.8+.5*h1(c+5.);m=max(m,(1.-smoothstep(r*.45,r,length(d)))*(.45+.55*h1(c+1.7)));}}return m;}
void main(){vec2 uv=vUV;
 vec3 a=L(mix(mix(texture2D(tj,uv).rgb,texture2D(tf,uv).rgb,A.x),texture2D(tv,uv).rgb,A.y));vec3 M1=texture2D(m1,uv).rgb,M2=texture2D(m2,uv).rgb,M3=texture2D(m3,uv).rgb,M4=texture2D(m4,uv).rgb;
 vec3 moy=L(vec3(.804,.627,.525));vec3 det=a/moy;float lum=dot(det,vec3(.3,.5,.2));
 // peau foncée : les écarts de teinte se resserrent, les ombres restent
 det=mix(det,vec3(lum),A.z*.55);det=pow(det,vec3(mix(.95,1.18,B.w)));
 vec3 col=ton*det;
 float joues=clamp(M2.g+M4.b*.8,0.,1.);float n1=fbm(uv*38.),n2=fbm(uv*170.+4.);
 col*=mix(vec3(1.),vec3(1.10,.80,.76),clamp(B.x*(joues*.9+(n1-.45)*.9),0.,1.)*(1.-A.z*.6));
 col*=1.+(n1-.5)*.16*B.w+(n2-.5)*.10*B.w;
 // sang sous la peau : nez, joues, oreilles, menton et mains, d'autant plus que la peau est claire
 {float claire=1.-smoothstep(.1,.6,A.z);float rose=clamp(max(joues*.8,M4.b),0.,1.);col*=mix(vec3(1.),vec3(1.05,.79,.77),rose*(.42+.45*n1)*claire);}
 // paumes et plantes plus claires sur peau foncée
 float paume=M3.b<.62?M3.b*2.:0.;col=mix(col,mix(col,L(vec3(.80,.60,.50)),.55),clamp(paume,0.,1.)*A.z);
 // peau âgée : plus mate et plus jaune, irrégulière, jamais blanchie
 col*=mix(vec3(1.),vec3(.97,.89,.82)*(.94+.12*n1),A.y);
 // taches de rousseur, grains de beauté, taches d'âge
 float tache=max(points(uv*230.,.55*B.y,.12,.34),points(uv*410.+7.,.6*B.y,.12,.30)*.8)*smoothstep(.30,.62,fbm(uv*9.+2.)+B.y*.25);col*=mix(vec3(1.),vec3(.66,.46,.33),tache*.85);
 float grain=points(uv*26.+3.,.10*B.z,.018,.05);col=mix(col,ton*vec3(.24,.16,.12),grain*.9);
 float sen=points(uv*60.+11.,.35*max(0.,A.y-.35),.10,.34);col*=mix(vec3(1.),vec3(.78,.66,.55),sen*.7);
 // lèvres
 vec3 lv=mix(col*vec3(1.02,.80,.78),col*vec3(.86,.70,.72),A.z);col=mix(col,lv,M1.r*.8);col=mix(col,L(levre.rgb)*mix(.75,1.1,lum),M1.r*levre.a);
 // poil ras : barbe et cuir chevelu
 float pt=smoothstep(.45,.8,bruit(uv*1500.)*.6+bruit(uv*2300.+5.)*.5);float ba=clamp(max(M1.b,M2.r),0.,1.)*D.x;float cr=M1.g*D.y;
 col=mix(col,mix(col*vec3(.70,.72,.76),poil,.35),ba*.55);col=mix(col,poil,ba*pt*.55);col=mix(col,mix(col*.4,cuir,mix(.86,.985,C.w)),cr*(.55+.45*D.z));col=mix(col,cuir,cr*pt*.6);
 // creux du visage et des mains : la lumière y rebondit de peau en peau, l'ombre y est rouge plutôt que grise
 float fond=texture2D(mo,uv).r;{float o=fond;o=smoothstep(0.,1.,o)*.4+o*.6;col*=pow(vec3(max(o,.06)),mix(vec3(.55,.95,1.05),vec3(.8,.95,1.)*mix(1.,.6,smoothstep(.6,.95,A.z)),A.z));}
 // maquillage
 col=mix(col,L(fard.rgb),M2.b*fard.a*.75);col=mix(col,col*vec3(1.16,.70,.70),M2.g*C.x*.8);col=mix(col,vec3(.012,.010,.011),M4.r*C.y);col=mix(col,vec3(.10,.02,.02),M4.g*.85);
 if(M3.b>.75){col=mix(ton*vec3(1.08,.95,.93)*mix(1.,1.7,A.z),L(ongle.rgb),ongle.a);}
 float rug=mix(.50,.60,n1)-joues*.05-M1.r*(.14+.12*levre.a);rug=mix(rug,.83,clamp(cr*1.4,0.,1.));/* sous les cheveux, le cuir est à l'abri : son reflet passait entre les mèches en points clairs */rug=mix(max(rug,.69),rug,smoothstep(.35,.85,fond));/* conque de l'oreille, trait entre les lèvres, narines : à l'abri aussi */if(M3.b>.75)rug=mix(.38,.18,ongle.a);
 vec4 q;vec2 p;float e;
${Array.from({ length: MARQUES_MAX }, (_, i) => ` if(c${i}.a!=0.){p=(uv-r${i}.xy)/r${i}.zw;if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){e=texture2D(d${i},p).r;if(c${i}.a>0.){e*=c${i}.a*(.82+.18*n2);col=mix(col,mix(L(c${i}.rgb),col*L(c${i}.rgb)*2.5,.25),e*.9);}else{e*=-c${i}.a;col=mix(col,mix(col*vec3(1.18,.92,.90),vec3(.75,.45,.38),.25),e*.8);rug-=e*.12;}}}`).join('\n')}
 // sous-vêtement intégré au corps
 float li=max(smoothstep(.4,.6,M3.r)*C.z*mix(1.,smoothstep(.4,.6,texture2D(mo,uv).g),D.w),smoothstep(.4,.6,M3.g));float bord=1.-smoothstep(.0,.25,abs(max(M3.r,M3.g)-.75));vec3 et=linge*(.94+.1*bruit(uv*900.))*(1.-.25*bord*li);if(M3.g>.5)et*=.12;col=mix(col,et,li);rug=mix(rug,.92,li);
 gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),rug);}`;

const TONS: [number, V][] = [[0, [0.805, 0.635, 0.555]], [0.18, [0.785, 0.603, 0.51]], [0.34, [0.765, 0.57, 0.46]], [0.5, [0.735, 0.528, 0.402]], [0.66, [0.585, 0.388, 0.28]], [0.82, [0.44, 0.288, 0.21]], [1, [0.316, 0.211, 0.163]]];
/** Couleur de peau, espace linéaire. */
export function tonPeau(teint: number, sous: number): V {
  let i = 0; while (i < TONS.length - 2 && TONS[i + 1]![0] < teint) i++; const [a, x] = TONS[i]!, [b, y] = TONS[i + 1]!, t = borne((teint - a) / (b - a)), c = lin([0, 1, 2].map((k) => x[k]! + (y[k]! - x[k]!) * t) as V);
  return sous > 0 ? [c[0] * (1 + sous * 0.02), c[1] * (1 + sous * 0.045), c[2] * (1 - sous * 0.17)] : [c[0] * (1 - sous * 0.05), c[1] * (1 + sous * 0.06), c[2] * (1 - sous * 0.05)];
}

/** Sous un haut échancré, le sous-vêtement prend sa couleur : il dépasse aux épaules sans jurer. */
export const lingeDe = (d: DonneesHumain): string | null => { const h = d.tenue.haut; return h && ['debardeur', 'tshirt_cintre', 'chemise_cravate', 'blouse_lacee'].includes(h.id) ? h.c ?? (h.id === 'debardeur' ? '#2a2a2b' : h.id === 'tshirt_cintre' ? null : '#e8e6e0') : null; };
/** Les hauts échancrés gardent des bretelles à leur couleur ; sous les autres, elles se verraient dans le col. */
export const sansBretelles = (d: DonneesHumain) => !!d.tenue.haut && !['tshirt_cintre', 'chemise_cravate', 'blouse_lacee'].includes(d.tenue.haut.id);
export class Peaux {
  readonly fixe: Record<string, Texture> = {}; private marques = new Map<string, Texture>(); defs: Record<string, MarqueDef> = {}; private vide: Texture;
  constructor(private scene: Scene, private envois: Envois, private url: string, private max: { fond: number; relief: number }) {
    for (const n of ['peau_j', 'peau_f', 'peau_v', 'peau_nj', 'peau_nv', 'm1', 'm2', 'm3', 'm4', 'peau_o']) this.fixe[n] = this.tex(`${n}.webp`); this.fixe.trame = this.tex('trame_peau.webp', true); this.vide = this.fixe.m4!;
  }
  private tex(f: string, repete = false) { const t = this.envois.texture(`${this.url}/peau/${f}`, f.startsWith('peau_n') ? this.max.relief : this.max.fond); t.wrapU = t.wrapV = repete ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE; return t; }
  private marque(id: string) { let t = this.marques.get(id); if (!t) this.marques.set(id, (t = this.tex(`marque_${id}.webp`))); return t; }
  composer(d: DonneesHumain, taille: number, rase: number, ancienne?: ProceduralTexture | null): ProceduralTexture {
    let t = ancienne && ancienne.getSize().width === taille ? ancienne : null; if (!t) { ancienne?.dispose(); t = new ProceduralTexture('peau', taille, NOM, this.scene, null, true); t.refreshRate = 0; t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; }
    // sans cette attente, la peau serait composée une fois pour toutes avec des textures encore vides : noire
    const lues: Texture[] = [], socle = ProceduralTexture.prototype.isReady; t.isReady = function (this: ProceduralTexture) { return lues.every((x) => x.isReady()) && socle.call(this); };
    const f = this.fixe, p = d.peau, m = d.maquillage, v4 = (c: string | undefined, a: number) => { const x = hex(c ?? '#000000'); return new Vector4(x[0], x[1], x[2], c ? a : 0); }, c3 = (v: V) => new Color3(...v);
    for (const [a, b] of [['tj', 'peau_j'], ['tf', 'peau_f'], ['tv', 'peau_v'], ['m1', 'm1'], ['m2', 'm2'], ['m3', 'm3'], ['m4', 'm4'], ['mo', 'peau_o']] as const) { t.setTexture(a, f[b]!); lues.push(f[b]!); }
    const gris: V = [0.42, 0.40, 0.38], g = d.cheveux.gris, mel = (h: string): V => { const x = lin(hex(h)); return [0, 1, 2].map((k) => x[k]! * (1 - g * 0.8) + gris[k]! * g * 0.8) as V; };
    t.setVector4('A', new Vector4(1 - borne(d.traits * 1.4 - 0.2), borne(p.rides * 0.75 + d.age * 0.25), p.teint, 0)); t.setVector4('B', new Vector4(p.rougeur, p.taches, p.grains, p.relief)); t.setVector4('C', new Vector4(m.joues ?? 0, m.liner ?? 0, 1, /* entre des mèches rondes, le cuir est au fond d'une ombre */ /^dreads/.test(d.cheveux.id) ? 1 : 0)); t.setVector4('D', new Vector4(/* sous une barbe, la peau est ombrée de la même couleur : ni trou clair ni bord découpé */ Math.max(d.pilosite.ombre, /^barbe|^collier|^bouc/.test(d.pilosite.id) ? 0.75 : 0), rase > 0.5 ? Math.max(rase, 0.85) : rase, 1 - p.teint * 0.3, /* sous un haut, les bretelles du linge ne dépassent plus au col */ sansBretelles(d) ? 1 : 0));
    t.setColor3('ton', c3(tonPeau(p.teint, p.sousTon))); t.setColor3('poil', c3(mel(d.pilosite.c))); /* entre les mèches, la racine est à l'ombre des cheveux : plus sombre qu'eux, sinon le crâne fait une plaque claire au soleil */ t.setColor3('cuir', rase > 0.5 ? c3(lin(hex(d.cheveux.c)).map((x, k) => x * (1 - g) + [0.4, 0.43, 0.46][k]! * g) as V).scale(Math.min(1, 0.6 + g * 0.7)) : c3(mel(d.cheveux.c))); t.setVector4('levre', v4(m.levres, m.levresI ?? 0.7)); t.setVector4('fard', v4(m.paupieres, m.paupieresI ?? 0.6)); t.setVector4('ongle', v4(m.ongles, m.ongles ? 1 : 0)); { const l = lingeDe(d); t.setColor3('linge', l ? c3(lin(hex(l))).scale(0.9) : new Color3(0.36, 0.37, 0.39)); }
    for (let i = 0; i < MARQUES_MAX; i++) {
      const q = d.marques[i], e = q && this.defs[q.id]; if (!q || !e) { t.setTexture(`d${i}`, this.vide); t.setVector4(`r${i}`, new Vector4(0, 0, 1, 1)); t.setVector4(`c${i}`, new Vector4(0, 0, 0, 0)); continue; }
      const c = hex(q.c ?? '#16222b'), k = q.i ?? 1; { const x = this.marque(q.id); t.setTexture(`d${i}`, x); lues.push(x); } t.setVector4(`r${i}`, new Vector4(...e.r)); t.setVector4(`c${i}`, new Vector4(c[0], c[1], c[2], e.genre === 'encre' ? k : -Math.max(0.05, k)));
    }
    t.resetRefreshCounter(); return t;
  }
  pret() { return Object.values(this.fixe).every((t) => t.isReady()) && [...this.marques.values()].every((t) => t.isReady()); }
  dispose() { for (const t of [...Object.values(this.fixe), ...this.marques.values()]) abandonner(t); }
}

/** Code ajouté à chaque lampe d'une matière, quel que soit son genre (soleil, ampoule, phare) : `avant` l'ombre, où LAMPE est sa couleur, puis `apres`, où `shadow` est la sienne. */
export const parLampe = (avant: string, apres: string): Record<string, string> => ({
  '!info\\.diffuse=computeDiffuseLighting\\(preInfo,(diffuse\\d)\\.rgb\\);': `info.diffuse=computeDiffuseLighting(preInfo,$1.rgb);${avant.replaceAll('LAMPE', '$1.rgb')}`,
  '!diffuseBase\\+=info\\.diffuse\\*shadow;': `diffuseBase+=info.diffuse*shadow;${apres}`,
});
/** Fonctions communes aux matières humaines. */
export const GLSL_REPERE = `
mat3 repereUV(vec3 n,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 r=cross(b,n),s=cross(n,a);vec3 t=r*c.x+s*d.x,u=r*c.y+s*d.y;float k=inversesqrt(max(max(dot(t,t),dot(u,u)),1e-20));float g=sign(dot(a,r));return mat3(t*k*g,u*k*g,n);}
vec3 nTex(vec4 t){vec2 x=t.xy*2.-1.;return vec3(x,sqrt(max(0.,1.-dot(x,x))));}
`;
export class PluginPeau extends MaterialPluginBase {
  age = 0; diffusion = 1; relief = 1; /** 0 à 1 : peau foncée, dont le reflet fait presque tout le modelé */ fonce = 0;
  constructor(m: PBRMaterial, private t: Record<string, Texture>) { super(m, 'HumainPeau', 200, { HUMAINPEAU: false }); this._enable(true); }
  override getClassName() { return 'PluginPeau'; }
  override isCompatible() { return true; }
  override prepareDefines(d: Record<string, unknown>) { d.HUMAINPEAU = true; }
  override getSamplers(s: string[]) { s.push('hNj', 'hNv', 'hPore'); }
  override getUniforms() { return { ubo: [{ name: 'hPeau', size: 4, type: 'vec4' }, { name: 'hNuit', size: 1, type: 'float' }], fragment: 'uniform vec4 hPeau;uniform float hNuit;' }; }
  override getActiveTextures(a: BaseTexture[]) { a.push(this.t.peau_nj!, this.t.peau_nv!, this.t.trame!); }
  override hasTexture(x: BaseTexture) { return Object.values(this.t).includes(x as Texture); }
  override isReadyForSubMesh() { return this.t.peau_nj!.isReady() && this.t.peau_nv!.isReady() && this.t.trame!.isReady(); }
  override bindForSubMesh(u: UniformBuffer, s: Scene, _e: AbstractEngine) { u.updateFloat4('hPeau', this.age, this.diffusion, this.relief, this.fonce); /* l'œil du jeu s'ouvre la nuit : son exposition dit s'il fait nuit */ { const x = Math.max(0, Math.min(1, (s.imageProcessingConfiguration.exposure - 5) / 6)); u.updateFloat('hNuit', x * x * (3 - 2 * x)); } u.setTexture('hNj', this.t.peau_nj!); u.setTexture('hNv', this.t.peau_nv!); u.setTexture('hPore', this.t.trame!); }
  override getCustomCode(type: string): Record<string, string> | null {
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D hNj;uniform sampler2D hNv;uniform sampler2D hPore;vec3 hGeo;vec3 hTraverse;vec3 hFuite;float hFond;${GLSL_REPERE}`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `hGeo=normalW;hTraverse=vec3(0.);{mat3 b=repereUV(normalW,vPositionW,vAlbedoUV);vec3 j=nTex(texture2D(hNj,vAlbedoUV)),v=nTex(texture2D(hNv,vAlbedoUV)),p=nTex(texture2D(hPore,vAlbedoUV*46.));vec2 q=j.xy*.55*(1.-hPeau.x*.6)+v.xy*hPeau.x*.95+p.xy*.34;float li=step(.85,albedoTexture.a);q*=(1.-li*.97)*hPeau.z;normalW=normalize(b*vec3(q,1.));}`,
      '!float microSurface=reflectivityOut\\.microSurface;': 'reflectivityOut.roughness=clamp(albedoTexture.a,.12,1.);reflectivityOut.microSurface=1.-reflectivityOut.roughness;float microSurface=reflectivityOut.microSurface;',
      // même règle que les cheveux : la peau, prise par la tranche, ne fait pas miroir : oreille et bord des lèvres devenaient blancs devant une lampe
      '!vec3 specularEnvironmentR90=reflectivityOut\\.colorReflectanceF90;': `{float cu=mix(.4*smoothstep(.72,.6,albedoTexture.a)+.1,.08,smoothstep(.7,.8,albedoTexture.a));cu=mix(cu,.85,hPeau.w*(1.-smoothstep(.62,.69,albedoTexture.a)));reflectivityOut.colorReflectanceF90*=cu;reflectivityOut.reflectanceF90*=cu;}vec3 specularEnvironmentR90=reflectivityOut.colorReflectanceF90;`,
      // chaque lampe, soleil compris, pénètre la peau et n'éclaire que là où son ombre le permet ; au bord de l'ombre il en reste un peu
      ...parLampe(`{float nl=dot(normalize(mix(normalW,hGeo,.6)),preInfo.L);vec3 w=vec3(.17,.10,.06)*hPeau.y;vec3 d=max((nl+w)/(1.+w),0.);d*=d*.35+.65;hFuite=max(d-max(nl,0.),0.)*vec3(1.,.82,.74)*.3183*preInfo.attenuation*LAMPE;hFond=(1.-smoothstep(-.05,.3,nl))*.1;}`, 'hTraverse+=hFuite*max(shadow,hFond)*(1.-step(.85,albedoTexture.a));'),
      // la lumière pénètre : le rouge déborde sur l'ombre, davantage aux endroits minces
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef REFLECTION
{float hl=dot(surfaceAlbedo,vec3(.3,.55,.15));float hz=max(1.,vLightingIntensity.z/1.35),hn=hPeau.w*hNuit*(1.-smoothstep(1.05,1.5,hz));/* dehors seulement : sous une lampe, le visage est déjà éclairé */finalIrradiance*=mix(max(1.+(.75+.35*hPeau.w)/(hz*hz),1.+hPeau.w*(.25+1.1*smoothstep(1.2,2.2,hz))+5.2*hn),1.,smoothstep(.02,.24,hl));/* sous la lune, le ciel se reflète doucement sur l'arête du nez, la pommette et le front : le relief se lit, la peau ne grise pas */if(hn>0.){float br=pow(clamp(dot(normalW,normalize(viewDirectionW+vec3(0.,.7,0.))),0.,1.),14.);finalIrradiance+=reflectionOut.environmentIrradiance*mix(vec3(1.),surfaceAlbedo/max(hl,.004),.45)*vLightingIntensity.z*aoOut.ambientOcclusionColor*br*.07*hn;}} // moins quand l'ambiance est déjà forte (lampes, la nuit)
// peau foncée : la lumière du ciel et du sol garde les traits lisibles à l'ombre
#endif
finalDiffuse+=hTraverse*surfaceAlbedo*vLightingIntensity.x;`,
    };
  }
}
export const uv2 = (x: number, y: number) => new Vector2(x, y);
