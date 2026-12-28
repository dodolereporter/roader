/** Effets dans l'eau : ronds et sillages qui déforment la surface (lus par le bloc RW_WATER), et gouttes projetées. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER } from './air.ts';
import { ONDES_MAX } from './glsl.ts';
import { repere } from './repere.ts';

const N = 1100, G = 9.81;
const VERT = `precision highp float; attribute vec3 position; attribute vec4 vit; attribute vec2 uv; uniform mat4 viewProjection; uniform vec3 oeil; varying vec2 vU; varying float vA;
void main(){ vec3 d=normalize(position-oeil), v=vit.xyz; float s=length(v); vec3 l=s>.05?v/s:vec3(0.,1.,0.), c=cross(l,d); float cl=length(c); c=cl>.05?c/cl:normalize(cross(vec3(0.,1.,0.),d)); float t=fract(vit.w)*.5, al=1.+min(s*.8,5.);
if(vit.w>=2.){ c=normalize(cross(vec3(0.,1.,0.),d)); l=cross(d,c); al=1.; t=fract(vit.w)*2.; }
vU=uv; vA=mod(floor(vit.w),2.)>.5?1.:0.; vA=vit.w>=2.?2.+vA:vA; gl_Position=viewProjection*vec4(position+(c*uv.x+l*uv.y*al)*t,1.); if(vit.w<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
const FRAG = `precision highp float; varying vec2 vU; varying float vA; uniform vec3 clair; uniform float direct;
void main(){ float r=dot(vU,vU); if(r>1.) discard; float a=vA>1.5?(1.-r)*(1.-r)*.16:(1.-smoothstep(.35,1.,r))*.55; vec3 c=clair*(vA>1.5?.85:.75+.9*smoothstep(.5,.0,length(vU-vec2(-.3,.35)))); if(direct>0.) c=pow(clamp(c*direct,0.,1.),vec3(.4545)); gl_FragColor=vec4(c,a); }`;
export class Remous {
  /** place des gouttes dans le monde : en double, sinon au loin le pas d'une image se perd dans l'arrondi */ private p = new Float64Array(N * 3); private v = new Float32Array(N * 3); private t = new Float32Array(N * 2); private vie = new Float32Array(N); private niv = new Float32Array(N); private suivant = 0; private vives = 0; private onde = 0;
  private pos = new Float32Array(N * 12); private vit = new Float32Array(N * 16); private bp: VertexBuffer; private bv: VertexBuffer; private mesh: Mesh; private mat: ShaderMaterial; private part = 1;
  constructor(private scene: Scene, private air: Air, q: Quality) {
    const m = this.mesh = new Mesh('éclaboussures', scene), e = scene.getEngine(), uv = new Float32Array(N * 8), idx = new Uint32Array(N * 6), d = new VertexData();
    for (let i = 0; i < N; i++) { uv.set([-1, -1, 1, -1, -1, 1, 1, 1], i * 8); idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); }
    d.positions = this.pos; d.uvs = uv; d.indices = idx; d.applyToMesh(m, true); m.setVerticesBuffer(this.bp = new VertexBuffer(e, this.pos, 'position', { updatable: true, stride: 3, size: 3 })); m.setVerticesBuffer(this.bv = new VertexBuffer(e, this.vit, 'vit', { updatable: true, stride: 4, size: 4 }));
    const s = this.mat = new ShaderMaterial('éclaboussures', scene, { vertexSource: VERT, fragmentSource: FRAG }, { attributes: ['position', 'vit', 'uv'], uniforms: ['viewProjection', 'oeil', 'clair', 'direct'], needAlphaBlending: true });
    s.backFaceCulling = false; s.disableDepthWrite = true; s.alphaMode = Constants.ALPHA_COMBINE; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alphaIndex = 900; m.setEnabled(false); this.setQuality(q);
  }
  setQuality(q: Quality) { this.part = q === 'haut' ? 1 : q === 'moyen' ? 0.6 : 0.3; }
  /** Un rond part de ce point. `force` de 0 à 1. */
  rond(x: number, z: number, force: number) { if (force < 0.01) return; const o = this.air.onde, k = this.onde * 4; this.onde = (this.onde + 1) % ONDES_MAX; o[k] = x; o[k + 1] = z; o[k + 2] = 0.001; o[k + 3] = Math.min(1, force); }
  /** Gouttes et embruns : `v` est la vitesse de ce qui frappe l'eau, `large` le rayon d'où elles partent. */
  gerbe(x: number, y: number, z: number, v: readonly [number, number, number], force: number, large: number) {
    const n = Math.round((12 + force * 110) * this.part), haut = 0.9 + force * 3.6;
    for (let i = 0; i < n; i++) {
      const k = this.suivant; this.suivant = (this.suivant + 1) % N; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * large, h = Math.random(), brume = Math.random() < 0.09 * Math.min(1, force * 2), e = (0.5 + Math.random()) * (0.5 + force * 1.6);
      this.p.set([x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r], k * 3); this.v.set([v[0] * (0.25 + h * 0.4) + Math.cos(a) * e, haut * (0.35 + h * 0.75) * (brume ? 0.45 : 1), v[2] * (0.25 + h * 0.4) + Math.sin(a) * e], k * 3);
      this.t[k * 2] = brume ? 0.12 + Math.random() * 0.2 * (1 + force) : 0.0028 + Math.random() ** 4 * 0.013 * (0.6 + force); this.t[k * 2 + 1] = brume ? 1 : 0; this.vie[k] = brume ? 0.5 + Math.random() * 0.5 : 2.5; this.niv[k] = y;
    }
    this.vives = 3;
  }
  update(dt: number, exposition: number | null) {
    const o = this.air.onde; let on = 0; for (let k = 0; k < ONDES_MAX; k++) { if (o[k * 4 + 3]! <= 0) continue; o[k * 4 + 2]! += dt; if (o[k * 4 + 2]! > 5) o[k * 4 + 3] = 0; else on++; } this.air.orig[3] = on;
    if (this.vives <= 0) { if (this.mesh.isEnabled()) this.mesh.setEnabled(false); return; } this.vives -= dt; const D = Math.min(dt, 0.05);
    for (let i = 0; i < N; i++) {
      const j = i * 3; let w = 0; if (this.vie[i]! > 0) {
        this.vie[i]! -= D; const brume = this.t[i * 2 + 1]! > 0, fr = Math.exp(-D * (brume ? 2.6 : 0.35)); this.v[j]! *= fr; this.v[j + 2]! *= fr; this.v[j + 1] = this.v[j + 1]! * fr - G * D * (brume ? 0.22 : 1);
        this.p[j]! += this.v[j]! * D; this.p[j + 1]! += this.v[j + 1]! * D; this.p[j + 2]! += this.v[j + 2]! * D; if (this.p[j + 1]! < this.niv[i]! && this.v[j + 1]! < 0) { this.vie[i] = 0; if (!brume && this.t[i * 2]! > 0.009 && Math.random() < 0.2) this.rond(this.p[j]!, this.p[j + 2]!, 0.05); }
        const s = this.t[i * 2]!; w = brume ? 2 + Math.min(0.49, s * (1.6 - this.vie[i]!) * 0.5) + 0.001 : Math.min(0.99, s * 2) + 0.001;
      }
      for (let q = 0; q < 4; q++) { const a = i * 12 + q * 3, b = i * 16 + q * 4; this.pos[a] = this.p[j]! - repere.x; this.pos[a + 1] = this.p[j + 1]!; this.pos[a + 2] = this.p[j + 2]! - repere.z; this.vit[b] = this.v[j]!; this.vit[b + 1] = this.v[j + 1]!; this.vit[b + 2] = this.v[j + 2]!; this.vit[b + 3] = w; }
    }
    this.bp.update(this.pos); this.bv.update(this.vit); this.mesh.setEnabled(true); const c = this.scene.activeCamera!, a = this.air, u = Math.max(a.sun[1]!, 0) * 0.3;
    this.mat.setVector3('oeil', c.globalPosition.subtract(repere)); this.mat.setVector3('clair', new Vector3(a.amb[0]! * 0.75 + a.sunCol[0]! * u, a.amb[1]! * 0.75 + a.sunCol[1]! * u, a.amb[2]! * 0.75 + a.sunCol[2]! * u)); this.mat.setFloat('direct', exposition ?? 0);
  }
  dispose() { this.mesh.dispose(false, true); }
}
