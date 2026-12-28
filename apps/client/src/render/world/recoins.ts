/**
 * Ombres dans les recoins : la lumière du ciel entre mal au pied d'un mur, sous un siège, entre deux planches.
 * Première passe : chaque point compare sa profondeur à celle de six couples de voisins opposés ; sur un plan, l'inverse de la profondeur est la moyenne exacte des deux,
 * si bien qu'une surface plate n'est jamais salie. Seconde passe : flou qui respecte les contours, puis assombrissement, moindre en plein soleil.
 */
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper';
Effect.ShadersStore.recoinsFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform highp sampler2D tProf; uniform vec4 uProj; uniform vec2 uPas;
float inv(vec2 u){ return max((textureLod(tProf,u,0.).r*uProj.z+uProj.w-uProj.x)*uProj.y,1e-5); }
void main(){
  vec4 c=textureLod(textureSampler,vUV,0.); float w=inv(vUV), z=1./w, o=0.;
  if(z<70.&&z>.12){
    float R=mix(.10,.34,smoothstep(.8,7.,z)), px=clamp(R*uPas.x*w,.002,.05); vec2 g=mod(floor(gl_FragCoord.xy),4.); float a=(mod(g.y+g.x*2.+floor(g.x*.5),4.)*4.+g.x+.5)*.0625;
    for(int i=0;i<6;i++){ float f=(float(i)+a)*.16667, t=float(i)*2.4+a*.5236, r=R*sqrt(f); vec2 d=vec2(cos(t),sin(t)*uPas.y)*px*sqrt(f); float p=inv(vUV+d), q=inv(vUV-d), e=z-2./(p+q), l=max(abs(1./p-z),abs(1./q-z));
      // un voisin plus loin que le rayon appartient à un autre objet : il ne compte pas, sinon chaque silhouette traîne un halo
      o+=smoothstep(.10,.60,e/r)*(1.-smoothstep(.7,1.15,l/R)); }
    o*=.16667*(1.-smoothstep(45.,70.,z)); }
  gl_FragColor=vec4(c.rgb,1.-o); }`;
Effect.ShadersStore.recoinsFlouFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform highp sampler2D tProf; uniform vec4 uProj; uniform vec4 uReg;
float inv(vec2 u){ return max((textureLod(tProf,u,0.).r*uProj.z+uProj.w-uProj.x)*uProj.y,1e-5); }
void main(){
  vec4 c=textureLod(textureSampler,vUV,0.); float w=inv(vUV), s=c.a*.05, n=.05;
  for(int i=0;i<4;i++){ vec2 u=vUV+vec2(i<2?-.5:1.5,(i&1)==0?-.5:1.5)*uReg.xy; float k=max(0.,1.-abs(inv(u)/w-1.)*14.); s+=textureLod(textureSampler,u,0.).a*k; n+=k; }
  float o=1.-s/n, l=dot(c.rgb,vec3(.2126,.7152,.0722))*uReg.w; o=min(o*1.1,.42)*uReg.z*(1.-.65*smoothstep(.35,1.4,l));
  gl_FragColor=vec4(c.rgb*(1.-o*vec3(1.,.985,.95)),1.); }`;
export class Recoins {
  private a: PostProcess; private b: PostProcess; private prof: InternalTexture | null = null; pose = false; force = 1; exposition = 1;
  constructor(private cam: Camera) {
    const E = cam.getEngine(), demi = Constants.TEXTURETYPE_HALF_FLOAT, proj = (f: Effect) => {
      const m = this.cam.getProjectionMatrix().m, h = E.isNDCHalfZRange; f.setFloat4('uProj', m[10]!, 1 / m[14]!, h ? 1 : 2, h ? 0 : -1); f._bindTexture('tProf', this.prof); return m;
    };
    this.a = new PostProcess('recoins', 'recoins', ['uProj', 'uPas'], ['tProf'], 1, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, E, false, null, demi);
    this.b = new PostProcess('recoins-flou', 'recoinsFlou', ['uProj', 'uReg'], ['tProf'], 1, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, E, false, null, demi);
    // la scène est dessinée dans l'entrée de la première passe : on demande que sa profondeur reste lisible
    this.a.onSizeChangedObservable.add(() => { const t = this.a.inputTexture as RenderTargetWrapper & { _depthStencilTexture: InternalTexture | null }; if (!t._depthStencilTexture) t.createDepthStencilTexture(0, false, true, 1, Constants.TEXTUREFORMAT_DEPTH24_STENCIL8); t.resolveMSAADepth = true; this.prof = t._depthStencilTexture; });
    this.a.onApply = (f) => { const m = proj(f); f.setFloat2('uPas', m[0]! * 0.5, m[5]! / m[0]!); };
    this.b.onApply = (f) => { proj(f); f.setFloat4('uReg', 1 / this.b.width, 1 / this.b.height, this.force, this.exposition); };
  }
  /** En tête de chaîne, ou retirées : rien à recompiler dans les deux cas. */
  poser(oui: boolean, lissage: number) { this.a.samples = lissage; if (oui === this.pose) return; this.pose = oui; if (oui) { this.cam.attachPostProcess(this.b, 0); this.cam.attachPostProcess(this.a, 0); } else { this.cam.detachPostProcess(this.a); this.cam.detachPostProcess(this.b); } }
  dispose() { this.a.dispose(this.cam); this.b.dispose(this.cam); }
}
