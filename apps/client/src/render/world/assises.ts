/** Ombre de contact sous chaque véhicule : le ciel n'éclaire presque pas le sol sous un plancher, même sans soleil. Un seul dessin pour tous. */
import { Buffer } from '@babylonjs/core/Buffers/buffer';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { WORLD_LAYER } from './air.ts';
import { repere } from './repere.ts';

const N = 32, F = 12;
const VERT = `precision highp float; attribute vec3 position; attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; uniform mat4 viewProjection; varying vec3 vU;
void main(){ vec3 p=a0.xyz+a1.xyz*position.x+a2.xyz*position.y; vU=vec3(position.xy,a0.w); vec4 q=viewProjection*vec4(p,1.); q.z-=q.w*.00012; gl_Position=a0.w<=0.?vec4(2.,2.,2.,1.):q; }`;
const FRAG = `precision highp float; varying vec3 vU; void main(){ vec2 a=1.-smoothstep(vec2(.5,.72),vec2(1.),abs(vU.xy)); gl_FragColor=vec4(0.,0.,0.,a.x*a.y*vU.z); }`;
export interface Assise { p: readonly [number, number, number]; /** demi-largeur et demi-longueur, en vecteurs du monde */ x: readonly [number, number, number]; z: readonly [number, number, number]; force: number }
export class Assises {
  private d = new Float32Array(N * F); private buf: Buffer; private mesh: Mesh;
  constructor(scene: Scene) {
    const m = this.mesh = new Mesh('ombres de contact', scene), v = new VertexData(); v.positions = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]; v.indices = [0, 1, 2, 2, 1, 3]; v.applyToMesh(m);
    const b = this.buf = new Buffer(scene.getEngine(), this.d, true, F, false, true); ['a0', 'a1', 'a2'].forEach((n, i) => m.setVerticesBuffer(b.createVertexBuffer(n, i * 4, 4))); m.forcedInstanceCount = N;
    const s = new ShaderMaterial('ombres de contact', scene, { vertexSource: VERT, fragmentSource: FRAG }, { attributes: ['position', 'a0', 'a1', 'a2'], uniforms: ['viewProjection'], needAlphaBlending: true });
    s.backFaceCulling = false; s.disableDepthWrite = true; s.alphaMode = Constants.ALPHA_COMBINE; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alphaIndex = 3; m.setEnabled(false);
  }
  poser(l: Assise[]) {
    const n = Math.min(N, l.length); this.mesh.setEnabled(n > 0); if (!n) return; this.mesh.forcedInstanceCount = n;
    for (let i = 0; i < n; i++) { const a = l[i]!; this.d.set([a.p[0] - repere.x, a.p[1], a.p[2] - repere.z, a.force, ...a.x, 0, ...a.z, 0], i * F); } this.buf.updateDirectly(this.d, 0);
  }
  dispose() { this.mesh.dispose(false, true); this.buf.dispose(); }
}
