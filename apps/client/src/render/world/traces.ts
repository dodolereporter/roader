/** Traces laissées par les roues : gomme au freinage, boue ramenée sur la route, neige et terre tassées. Un seul ruban en anneau, écrit bout par bout, qui pâlit avec le temps. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { type Air, WORLD_LAYER } from './air.ts';
import { repere } from './repere.ts';

/** Morceaux gardés ; chaque sommet : place (3), teinte et force (4), travers, long, naissance (3). */
const N = 2600, S = 10, F = S * 4;
const VERT = `precision highp float; attribute vec3 position; attribute vec4 teinte; attribute vec3 suite; uniform mat4 viewProjection; uniform vec3 oeil; uniform float t; varying vec4 vC; varying vec2 vU;
void main(){ float D=distance(position,oeil); vC=teinte; vC.a*=(1.-smoothstep(90.,240.,t-suite.z))*(1.-smoothstep(55.,95.,D)); vU=suite.xy; vec4 p=viewProjection*vec4(position,1.); p.z-=p.w*.00006; if(vC.a<=.004) p=vec4(2.,2.,2.,1.); gl_Position=p; }`;
const FRAG = `precision highp float; varying vec4 vC; varying vec2 vU; uniform vec3 clair; uniform float direct;
float h(vec2 p){ p=floor(p); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ float x=abs(vU.x), bord=1.-smoothstep(.72,1.,x), dessin=.78+.22*step(.16,abs(fract(vU.x*2.6)-.5)), n=.7+.3*h(vec2(vU.x*9.,vU.y*22.)); float a=vC.a*bord*dessin*n; vec3 c=vC.rgb*clair; if(direct>0.) c=pow(clamp(c*direct,0.,1.),vec3(.4545)); gl_FragColor=vec4(c,a); }`;
interface Bout { p: [number, number, number]; g: [number, number, number]; d: [number, number, number]; a: number; l: number; t: number }
export class Traces {
  /** Réglage du joueur. */ actif = true; private d = new Float32Array(N * F); private xz = new Float64Array(N * 8); private k = 0; private t = 0; private dernier = -1e9; private sale: [number, number] | null = null; private rx = 0; private rz = 0; private bouts = new Map<string, Bout>();
  private vb: VertexBuffer[]; private mesh: Mesh; private mat: ShaderMaterial;
  constructor(private scene: Scene, private air: Air, private q: Quality) {
    const m = this.mesh = new Mesh('traces de roues', scene), v = new VertexData(), e = scene.getEngine(), idx = new Uint32Array(N * 6); for (let i = 0; i < N; i++) idx.set([0, 1, 2, 2, 1, 3].map((j) => i * 4 + j), i * 6); v.positions = new Float32Array(N * 12); v.indices = idx; v.applyToMesh(m, true);
    const b = new VertexBuffer(e, this.d, 'position', { updatable: true, stride: S, offset: 0, size: 3 }); this.vb = [b, new VertexBuffer(e, b.getWrapperBuffer(), 'teinte', { stride: S, offset: 3, size: 4 }), new VertexBuffer(e, b.getWrapperBuffer(), 'suite', { stride: S, offset: 7, size: 3 })]; for (const x of this.vb) m.setVerticesBuffer(x);
    const s = this.mat = new ShaderMaterial('traces de roues', scene, { vertexSource: VERT, fragmentSource: FRAG }, { attributes: ['position', 'teinte', 'suite'], uniforms: ['viewProjection', 'oeil', 't', 'clair', 'direct'], needAlphaBlending: true });
    s.backFaceCulling = false; s.disableDepthWrite = true; s.alphaMode = Constants.ALPHA_COMBINE; m.material = s; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.layerMask |= WORLD_LAYER; m.alphaIndex = 2; m.setEnabled(false);
  }
  setQuality(q: Quality) { this.q = q; }
  /** La roue `cle` touche le sol en `p`, de normale `n`. Force nulle : la trace s'interrompt. */
  roue(cle: string, p: readonly [number, number, number], n: readonly [number, number, number], large: number, teinte: readonly [number, number, number], force: number) {
    if (!this.actif) return; const b = this.bouts.get(cle), pas = this.q === 'haut' ? 0.35 : 0.7, ici = (): Bout => ({ p: [...p], g: [0, 0, 0], d: [0, 0, 0], a: 0, l: 0, t: this.t }); if (this.bouts.size > 300) for (const [k, q] of this.bouts) if (this.t - q.t > 3) this.bouts.delete(k);
    if (!b || this.t - b.t > 0.6) { this.bouts.set(cle, ici()); return; } const dx = p[0] - b.p[0], dy = p[1] - b.p[1], dz = p[2] - b.p[2], L = Math.hypot(dx, dy, dz); if (L > 4) { this.bouts.set(cle, ici()); return; } if (L < pas) { if (force > 0.02) b.t = this.t; return; }
    // travers de la bande : normale du sol croisée avec la marche
    let sx = n[1] * dz - n[2] * dy, sy = n[2] * dx - n[0] * dz, sz = n[0] * dy - n[1] * dx; const s = large / 2 / (Math.hypot(sx, sy, sz) || 1); sx *= s; sy *= s; sz *= s; const y = 0.012, g: Bout['g'] = [p[0] - sx, p[1] - sy + y, p[2] - sz], d: Bout['d'] = [p[0] + sx, p[1] + sy + y, p[2] + sz], a0 = b.a, l1 = (b.l + L) % 512;
    if (force > 0.02 || a0 > 0.02) { const G = a0 > 0 || b.l > 0 ? b.g : [g[0] - dx, g[1] - dy, g[2] - dz], D = a0 > 0 || b.l > 0 ? b.d : [d[0] - dx, d[1] - dy, d[2] - dz], k = this.k, w = this.d; this.k = (k + 1) % N; ([[G, -1, b.l, a0], [D, 1, b.l, a0], [g, -1, b.l + L, force], [d, 1, b.l + L, force]] as const).forEach(([q, u, l, a], i) => { const o = k * F + i * S; this.xz[k * 8 + i * 2] = q[0]!; this.xz[k * 8 + i * 2 + 1] = q[2]!; w[o] = q[0]! - this.rx; w[o + 1] = q[1]!; w[o + 2] = q[2]! - this.rz; w[o + 3] = teinte[0]; w[o + 4] = teinte[1]; w[o + 5] = teinte[2]; w[o + 6] = a; w[o + 7] = u; w[o + 8] = l; w[o + 9] = this.t; }); this.dernier = this.t; this.sale = this.sale ? [Math.min(this.sale[0], k), Math.max(this.sale[1], k + 1)] : [k, k + 1]; }
    b.p = [...p]; b.g = g; b.d = d; b.a = force; b.l = l1; b.t = this.t;
  }
  update(dt: number, exposition: number | null) {
    this.t += dt; if (!this.actif || this.t - this.dernier > 240) { if (this.mesh.isEnabled()) this.mesh.setEnabled(false); return; }
    if (repere.x !== this.rx || repere.z !== this.rz) { this.rx = repere.x; this.rz = repere.z; for (let i = 0; i < N * 4; i++) { this.d[i * S] = this.xz[i * 2]! - this.rx; this.d[i * S + 2] = this.xz[i * 2 + 1]! - this.rz; } this.sale = [0, N]; }
    if (this.sale) { const [a, b] = this.sale; this.vb[0]!.updateDirectly(a === 0 && b === N ? this.d : this.d.subarray(a * F, b * F), a * F); this.sale = null; }
    this.mesh.setEnabled(true); const a = this.air, u = Math.max(a.sun[1]!, 0) * 0.3, m = this.mat; m.setVector3('oeil', this.scene.activeCamera!.globalPosition.subtract(repere)); m.setFloat('t', this.t); m.setVector3('clair', new Vector3(a.amb[0]! * 0.8 + a.sunCol[0]! * u, a.amb[1]! * 0.8 + a.sunCol[1]! * u, a.amb[2]! * 0.8 + a.sunCol[2]! * u)); m.setFloat('direct', exposition ?? 0);
  }
  dispose() { this.mesh.dispose(false, true); }
}
