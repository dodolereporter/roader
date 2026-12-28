/** Poste de conduite local : volant, aiguilles et trois rétroviseurs réellement rendus. */
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import '@babylonjs/core/Rendering/renderingManager.js';
import type { AbstractMesh, Camera, Mesh, ShaderMaterial } from '@babylonjs/core';
import type { Vec3 } from '@roader/content';
import type { Env, Quality } from '../api.ts';
import { clamp } from './geo.ts';
import { mirrorGlass } from './matieres.ts';
import { TETE_LAYER } from './personnage.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

/** Largeur en pixels des glaces et cadence, en images entre deux rendus. */
const REGLAGE: Record<Quality, { c: number; l: number; pc: number; pl: number }> = { haut: { c: 640, l: 256, pc: 2, pl: 4 }, moyen: { c: 448, l: 192, pc: 3, pl: 4 }, bas: { c: 288, l: 128, pc: 6, pl: 12 } };
interface Glace { nom: 'C' | 'G' | 'D'; tex: RenderTargetTexture; cam: FreeCamera; mat: ShaderMaterial; mesh: Mesh | null; old: Mesh['material']; w: number; h: number; c: Vector3; n: Vector3; next: number }
const PROJ = new Matrix(), PORTEE: Record<Quality, number> = { haut: 2500, moyen: 1200, bas: 500 };
export class Cockpit {
  module: ModuleView | null = null; seat = 0; private built = -1; private g: Glace[] = []; private frame = 0; private q: Quality; private d = { speed: 0, rpm: 0, steer: 0, fuel: 0.7, temp: 0.4 }; private vit = 0; private tr = 0; private angle = 0;
  constructor(private c: Ctx) { this.q = c.quality; }
  set(m: ModuleView | null, seat: number, d: Cockpit['d']) { this.d = d; if (m !== this.module || seat !== this.seat) { this.release(); this.module = m; this.seat = seat; this.built = -1; } }
  /** Rend au véhicule ses glaces ordinaires. */
  private release() { for (const g of this.g) if (g.mesh && !g.mesh.isDisposed()) { g.mesh.material = g.old; g.mesh = null; } }
  /** Les glaces gardent leur texture, seulement redimensionnée : en créer d'autres ferait recalculer les réglages de toutes les matières en vue, trois fois. */
  setQuality(q: Quality) { if (q === this.q) return; this.q = q; const R = REGLAGE[q]; for (const g of this.g) { const W = g.nom === 'C' ? R.c : R.l; g.tex.resize({ width: W, height: Math.max(16, Math.round(W * g.h / g.w)) }); g.cam.maxZ = PORTEE[q]; g.next = 0; } }
  private off(g: Glace) { const l = this.c.scene.customRenderTargets, i = l.indexOf(g.tex); if (i >= 0) l.splice(i, 1); g.tex.dispose(); g.cam.dispose(); g.mat.dispose(); }
  private glace(nom: Glace['nom'], w: number, h: number): Glace {
    const s = this.c.scene, R = REGLAGE[this.q], px = nom === 'C' ? R.c : R.l, caps = s.getEngine().getCaps(), hdr = caps.textureHalfFloatRender && this.q !== 'bas', W = px, H = Math.max(16, Math.round(px * h / w)), tex = new RenderTargetTexture('retro-' + nom, { width: W, height: H }, s, { generateMipMaps: false, type: hdr ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE, doNotChangeAspectRatio: true,  });
    const cam = new FreeCamera('retro-' + nom, Vector3.Zero(), s, false); cam.rotationQuaternion = Quaternion.Identity(); cam.minZ = 0.25; cam.maxZ = PORTEE[this.q]; cam.layerMask = 0x1fffffff | TETE_LAYER; cam.inputs.clear(); tex.activeCamera = cam; tex.renderList = null; tex.clearColor = s.clearColor; tex.refreshRate = 1; /* « une fois » ferait contrôler toutes les matières et ombres en entier à chaque glace ; `mirrors` décide déjà du moment */ tex.ignoreCameraViewport = true;
    // pas de renderListPredicate : Babylon y remet à jour les lumières de tous les maillages à chaque image
    // ni ce qui ferait moins d'un pixel dans la glace
    const vaut = (m: AbstractMesh) => { const b = m.getBoundingInfo().boundingSphere, d = Vector3.Distance(b.centerWorld, cam.globalPosition); return b.radiusWorld > d * 0.004; }, plans = Frustum.GetPlanes(cam.getTransformationMatrix()), list: AbstractMesh[] = []; let essais = 0; tex.getCustomRenderList = () => { let manque = false; list.length = 0; Frustum.GetPlanesToRef(cam.getTransformationMatrix(), plans); for (const m of s.meshes) if ((m.layerMask & cam.layerMask) !== 0 /* les volumes qui ne font que porter ombre : Babylon ne trie pas une liste donnée à la main */ && m.isEnabled() && m.isVisible && m.subMeshes && (m.alwaysSelectAsActiveMesh || m.isInFrustum(plans) && vaut(m)) && !this.cache(m, nom)) { list.push(m); manque ||= !m.isReady(false); } if (!manque) essais = 0; else if (essais++ < 20) g.next = 0; /* une matière se prépare, un objet manquera : on repasse à l'image suivante, vingt fois au plus */ return list; }; const g: Glace = { nom, tex, cam, mat: mirrorGlass(s, tex), mesh: null, old: null, w, h, c: Vector3.Zero(), n: Vector3.Zero(), next: 0 }; return g;
  }
  /** Le rétroviseur central voit à travers l'habitacle : la cabine et l'arrière du fourgon ne masquent jamais le convoi. */
  private cache(m: AbstractMesh, nom: Glace['nom']): boolean { if (m.name === 'nom' || m.name === 'glace-debout' || m.name === 'retro-debout-cadre' || m.name === 'herbe' || m.name === 'pluie') return true; const root = this.module?.root; if (!root) return false; if (nom !== 'C') return m.name.startsWith('glace') || m.name.startsWith('retro') || m.name.startsWith('mat-retro') || m.name === 'pare-brise' || m.name.endsWith('-verre'); let p: { parent: unknown } | null = m; for (let i = 0; i < 9 && p; i++) { if (p === root) return true; p = p.parent as { parent: unknown } | null; } return m.metadata?.soi === true; }
  private build() {
    const m = this.module!; this.release(); this.built = m.version;
    if (this.seat > 1) return; for (const nom of ['C', 'G', 'D'] as const) { const gl = m.glaces.get(nom); if (!gl) continue; let g = this.g.find((x) => x.nom === nom); if (!g) this.g.push(g = this.glace(nom, gl.w, gl.h)); g.mesh = gl.mesh; g.old = gl.mesh.material; g.w = gl.w; g.h = gl.h; g.c.set(...gl.c); g.n.set(...gl.n); gl.mesh.material = g.mat; }
  }
  update(dt: number, env: Env, camera: Camera) {
    const m = this.module; this.frame++; if (!m || !m.built || !m.volant) return; if (this.built !== m.version) this.build();
    const d = this.d, to = 1 - Math.exp(-dt * 7); this.vit += (Math.abs(d.speed) * 3.6 - this.vit) * to; this.tr += (d.rpm - this.tr) * to; this.angle += (d.steer * 4.3 - this.angle) * (1 - Math.exp(-dt * 13)); const tremble = Math.sin(env.time * 41) * 0.004 * (d.rpm > 200 ? 1 : 0);
    m.aiguilles(this.vit, this.tr / 1000, d.fuel, d.temp); m.volant.rotation.z = -this.angle + tremble * 0.3;
    this.mirrors(m, camera);
  }
  private mirrors(m: ModuleView, camera: Camera) {
    const R = REGLAGE[this.q], W = m.root.computeWorldMatrix(true), f = Vector3.TransformNormal(Vector3.LeftHandedForwardReadOnly, camera.getWorldMatrix()), eye = m.oeil(this.seat), list = this.c.scene.customRenderTargets; let cost = 0;
    for (const g of [...this.g].sort((a, b) => a.next - b.next)) {
      const i = list.indexOf(g.tex), per = (g.nom === 'C' ? R.pc : R.pl) * (this.q === 'bas' && this.vit < 2 ? 3 : 1) /* à l'arrêt, rien ne défile derrière */, seen = !!g.mesh && Vector3.Dot(Vector3.TransformCoordinates(g.c, W).subtract(camera.globalPosition).normalize(), f) > 0.35, due = seen && this.frame >= g.next && cost < 1;
      if (!due) { if (i >= 0) list.splice(i, 1); continue; } if (i < 0) list.push(g.tex); g.next = this.frame + per; cost++; g.tex.resetRefreshCounter();
      // réglage du conducteur : la lunette arrière au centre, le flanc et la route sur les côtés
      const r = g.nom === 'C' ? new Vector3(0.02, -0.05, -1) : new Vector3(g.nom === 'G' ? -0.03 : 0.03, -0.035, -1), dist = Math.hypot(g.c.x - eye[0], g.c.y - eye[1], g.c.z - eye[2]), dir = Vector3.TransformNormal(r, W).normalize();
      g.cam.position.copyFrom(Vector3.TransformCoordinates(g.c, W)); Quaternion.RotationYawPitchRollToRef(Math.atan2(dir.x, dir.z), -Math.asin(clamp(dir.y, -1, 1)), 0, g.cam.rotationQuaternion!); g.cam.fov = clamp(2 * Math.atan(g.h / 2 / dist) * (g.nom === 'C' ? 2.6 : 2.6), 0.15, 0.95);
      // grand angle au centre : la caravane entière et la route de chaque côté
      if (g.nom === 'C') { const E = this.c.scene.getEngine(), rev = E.useReverseDepthBuffer, a = g.cam.minZ, b = g.cam.maxZ; g.cam.fov = 0.42; Matrix.PerspectiveFovLHToRef(g.cam.fov, g.w / g.h, rev ? b : a, rev ? a : b, PROJ, true, E.isNDCHalfZRange, 0, rev); g.cam.freezeProjectionMatrix(PROJ); } // proportions de la glace, pas celles de l'écran : sinon l'image s'étire, surtout debout
    }
  }
  get glaces() { return this.g; }
  dispose() { this.release(); for (const g of this.g) this.off(g); this.g = []; }
}
