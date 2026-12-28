/**
 * Ce que les véhicules soulèvent et rejettent : poussière, brume d'eau, fumée, gravillons, gouttes. La carte graphique calcule seule la trajectoire
 * d'après l'instant de naissance : le processeur n'écrit que les grains nouveaux.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { Buffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER } from './air.ts';
import { repere } from './repere.ts';

/** Grains vivants au plus ; 16 réels chacun : place et naissance, vitesse et durée, taille, étalement, frein et graine, teinte et opacité (négative : grain dur). */
const N = 1000, F = 16;
const VERT = `precision highp float; attribute vec3 position; attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3; uniform mat4 viewProjection; uniform vec3 oeil; uniform vec4 temps; varying vec2 vU; varying vec4 vC; varying float vS; varying vec4 vP;
void main(){ float t=temps.x-a0.w, k=t/a1.w; vU=position.xy; vC=a3; vS=a2.w; vP=vec4(0.);
if(t<0.||k>=1.||a1.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
float dur=step(a3.a,0.), f=(1.-exp(-a2.z*t))/a2.z; vec3 vent=vec3(temps.y,0.,temps.z)*(1.-dur);
vec3 p=a0.xyz+a1.xyz*f+vent*(t-f); p.y-=dur*4.9*t*t; float sol=a0.y-.04; if(dur>.5&&p.y<sol) p.y=sol;
float s=mix(a2.x+a2.y*sqrt(k),a2.x,dur); vec3 d=p-oeil; float D=length(d); d/=max(D,.01);
vec3 c=normalize(cross(vec3(0.,1.,0.),d)), h=cross(d,c); float r=a2.w*6.283+t*(a2.w-.5)*.7, C=cos(r), S=sin(r); vec2 q=mat2(C,S,-S,C)*position.xy;
vec3 w=p+(c*q.x+h*q.y)*s; float voir=dur>.5?1.-smoothstep(.8,1.,k):smoothstep(0.,.07,k)*pow(1.-k,1.5)*smoothstep(1.2,3.6,D);
vC.a=abs(a3.a)*voir; vP=vec4(w.y-sol,s,dur,D); gl_Position=viewProjection*vec4(w,1.); }`;
const FRAG = `precision highp float; varying vec2 vU; varying vec4 vC; varying float vS; varying vec4 vP; uniform vec3 clair; uniform vec3 jour; uniform float direct;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float b(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ float r=dot(vU,vU); if(r>1.||vC.a<=.002) discard; float a; vec3 c;
if(vP.z>.5){ a=vC.a*(1.-smoothstep(.5,1.,r)); c=vC.rgb*clair; }
else { vec2 q=vU*1.7+vS*37.; float n=b(q)*.62+b(q*2.3+9.)*.38; a=vC.a*(1.-r)*smoothstep(.12,.72,n+(1.-r)*.42-.12)*smoothstep(0.,.35*vP.y+.05,vP.x); c=vC.rgb*(clair+jour*(.35+.65*clamp(vU.y*.5+.5,0.,1.))*(.6+.4*n)); }
if(direct>0.) c=pow(clamp(c*direct,0.,1.),vec3(.4545)); gl_FragColor=vec4(c,a); }`;

export interface Grain { p: readonly [number, number, number]; v: readonly [number, number, number]; vie: number; taille: number; etale?: number; /** freinage par l'air, par seconde */ frein?: number; teinte: readonly [number, number, number]; alpha: number; /** gravillon ou goutte : tombe, et reste net */ dur?: boolean }
export class Poussieres {
  /** Réglage du joueur. */ actif = true; private part = 1; private d = new Float32Array(N * F); private places = new Float64Array(N * 2); private k = 0; private t = 0; private fin = 0; private sale: [number, number] | null = null; private rx = 0; private rz = 0;
  private buf: Buffer; private mesh: Mesh; private mat: ShaderMaterial; private reste = 0;
  constructor(private scene: Scene, private air: Air, q: Quality) {
    const m = this.mesh = new Mesh('poussières', scene), v = new VertexData(); v.positions = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]; v.indices = [0, 1, 2, 2, 1, 3]; v.applyToMesh(m);
    const b = this.buf = new Buffer(scene.getEngine(), this.d, true, F, false, true); ['a0', 'a1', 'a2', 'a3'].forEach((n, i) => m.setVerticesBuffer(b.createVertexBuffer(n, i * 4, 4))); m.forcedInstanceCount = N;
    const s = this.mat = new ShaderMaterial('poussières', scene, { vertexSource: VERT, fragmentSource: FRAG }, { attributes: ['position', 'a0', 'a1', 'a2', 'a3'], uniforms: ['viewProjection', 'oeil', 'temps', 'clair', 'jour', 'direct'], needAlphaBlending: true });
    s.backFaceCulling = false; s.disableDepthWrite = true; s.alphaMode = Constants.ALPHA_COMBINE; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alphaIndex = 890; m.setEnabled(false); this.setQuality(q);
  }
  setQuality(q: Quality) { this.part = q === 'haut' ? 1 : q === 'moyen' ? 0.55 : 0.25; }
  /** Part des grains à émettre selon la qualité : le hasard arrondit. */
  combien(n: number) { const x = n * (this.actif ? this.part : 0) + this.reste, e = Math.floor(x); this.reste = x - e; return e; }
  grain(g: Grain) {
    if (!this.actif) return; const k = this.k, o = k * F, d = this.d; this.k = (k + 1) % N; this.places[k * 2] = g.p[0]; this.places[k * 2 + 1] = g.p[2];
    d[o] = g.p[0] - this.rx; d[o + 1] = g.p[1]; d[o + 2] = g.p[2] - this.rz; d[o + 3] = this.t; d[o + 4] = g.v[0]; d[o + 5] = g.v[1]; d[o + 6] = g.v[2]; d[o + 7] = g.vie;
    d[o + 8] = g.taille; d[o + 9] = g.etale ?? 0; d[o + 10] = g.dur ? 0.25 : g.frein ?? 1.8; d[o + 11] = Math.random(); d[o + 12] = g.teinte[0]; d[o + 13] = g.teinte[1]; d[o + 14] = g.teinte[2]; d[o + 15] = g.dur ? -g.alpha : g.alpha;
    this.fin = Math.max(this.fin, this.t + g.vie); this.sale = this.sale ? [Math.min(this.sale[0], k), Math.max(this.sale[1], k + 1)] : [k, k + 1];
  }
  /** `vent` : vitesse de l'air en x et z. */
  update(dt: number, exposition: number | null, vent: readonly [number, number]) {
    this.t += dt; if (!this.actif || this.t >= this.fin) { if (this.mesh.isEnabled()) this.mesh.setEnabled(false); if (this.t > 600 && this.t >= this.fin) { this.d.fill(0); this.t = this.fin = 0; this.sale = [0, N]; } return; }
    if (repere.x !== this.rx || repere.z !== this.rz) { this.rx = repere.x; this.rz = repere.z; for (let i = 0; i < N; i++) { this.d[i * F] = this.places[i * 2]! - this.rx; this.d[i * F + 2] = this.places[i * 2 + 1]! - this.rz; } this.sale = [0, N]; }
    if (this.sale) { const [a, b] = this.sale; this.buf.updateDirectly(a === 0 && b === N ? this.d : this.d.subarray(a * F, b * F), a * F); this.sale = null; }
    this.mesh.setEnabled(true); const c = this.scene.activeCamera!, a = this.air, u = Math.max(a.sun[1]!, 0) ** 0.6, s = a.sunCol, m = this.mat;
    m.setVector3('oeil', c.globalPosition.subtract(repere)); m.setVector4('temps', new Vector4(this.t, vent[0], vent[1], 0)); m.setVector3('clair', new Vector3(a.amb[0]! * 0.8 + 0.002, a.amb[1]! * 0.8 + 0.002, a.amb[2]! * 0.8 + 0.002)); m.setVector3('jour', new Vector3(s[0]! * u * 0.27, s[1]! * u * 0.27, s[2]! * u * 0.27)); m.setFloat('direct', exposition ?? 0);
  }
  dispose() { this.mesh.dispose(false, true); this.buf.dispose(); }
}
