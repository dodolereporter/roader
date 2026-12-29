/**
 * Rétroviseurs. Chaque glace a deux toiles : « proche », l'habitacle, la caisse et les remorques, qui ne bougent presque pas pour qui conduit ; et « dehors », la route.
 * Le dehors est refait à cadence fixe et, à chaque image, recalé sur la place exacte du véhicule : la route glisse sans à-coup même entre deux rendus.
 */
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import type { AbstractMesh, Camera, Mesh } from '@babylonjs/core';
import type { Quality } from '../api.ts';
import { baiesDe, champCote, parVitre, viser, viserFlanc, type Visee } from './baies.ts';
import { clamp } from './geo.ts';
import { Habillage } from './matieres.ts';
import { TETE_LAYER } from './personnage.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

/** Réglage « Rétroviseurs ». */
export type Retros = 'auto' | 'legers' | 'detailles';
type Nom = 'C' | 'G' | 'D';
/** Largeur des glaces en pixels ; portée du décor ordinaire et des grands reliefs, en mètres ; dessins par seconde en roulant, pour la glace regardée puis pour les autres ; secondes entre deux dessins de l'habitacle. Entre deux dessins, le nuanceur recale l'image. */
export const REGLAGE: Record<Quality, { c: number; l: number; pres: number; loin: number; vite: number; autres: number; tient: number }> = { haut: { c: 640, l: 256, pres: 700, loin: 2500, vite: 25, autres: 15, tient: 0.5 }, moyen: { c: 448, l: 192, pres: 320, loin: 1200, vite: 25, autres: 15, tient: 0.5 }, bas: { c: 256, l: 176, pres: 60, loin: 250, vite: 25, autres: 15, tient: 2 } };
/** Marge dessinée autour de la glace, pour le recalage et les mouvements de tête. */
const MARGE = 1.08, DECALE = 0.045;
/** Habitacle et passagers : jamais vus dans un rétroviseur de côté. */
const DEDANS = /^(interieur|planche|volant|siege|levier|pommeau|rideau|pavillon|h_)/;
interface Toile { tex: RenderTargetTexture; cam: FreeCamera }
interface Glace { nom: Nom; dehors: Toile; proche: Toile; mat: ShaderMaterial; mesh: Mesh | null; old: Mesh['material']; w: number; h: number; c: Vector3; vue: Visee; /** place d'où le dehors a été dessiné, un peu en avant de la glace */ pose: Matrix; /** vraie place de la glace à ce moment, et depuis combien de secondes */ lieu: Matrix; depuis: number; /** réglages envoyés au nuanceur, qui garde les objets eux-mêmes */ recale: Matrix; champ: Vector4; sol: Vector4; faite: boolean; /** ce que cette glace peut montrer du dehors d'ici le prochain tri */ vus: AbstractMesh[]; /** secondes depuis le dernier rendu du proche */ age: number; train: number[] }
const A = new Matrix(), B = new Matrix(), INV = new Matrix(), PROJ = new Matrix(), P = new Vector3(), ICI = new Matrix(), Q = new Quaternion(), DROIT = Quaternion.Identity();

function matiere(scene: Ctx['scene'], dehors: RenderTargetTexture, proche: RenderTargetTexture): ShaderMaterial {
  const m = new ShaderMaterial('glace', scene, { vertexSource: 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 world;uniform mat4 viewProjection;varying vec2 vU;void main(){vU=uv;gl_Position=viewProjection*world*vec4(position,1.);}',
    // un détail d'un seul point de large dans le proche (fils chauffants de la lunette) s'y casserait en pointillés : il n'est pas montré
    // chaque point de la glace vise le sol ou l'horizon ; on cherche où il était dans la dernière image du dehors
    fragmentSource: `precision highp float;varying vec2 vU;uniform sampler2D img;uniform sampler2D pres;uniform float voile;uniform mat4 recale;uniform vec4 champ;uniform vec4 sol;void main(){vec2 e=min(vU,1.-vU);vec2 d=vec2(1.-vU.x*2.,vU.y*2.-1.)*champ.xy+champ.zw,k=champ.xy*${MARGE.toFixed(2)};vec3 r=vec3(d,1.);float b=-dot(r,sol.xyz);r*=b>.0001?min(sol.w/b,400.):400.;vec3 q=(recale*vec4(r,1.)).xyz;vec3 c=texture2D(img,clamp(q.xy/max(q.z,.01)/k*.5+.5,.002,.998)).rgb;vec2 w=d/k*.5+.5,h=vec2(1.,0.)/vec2(textureSize(pres,0)).x,v=vec2(0.,1.)/vec2(textureSize(pres,0)).y;vec4 p=texture2D(pres,w)*smoothstep(.2,.7,min(max(texture2D(pres,w-h).a,texture2D(pres,w+h).a),max(texture2D(pres,w-v).a,texture2D(pres,w+v).a)));c=c*(1.-p.a)+p.rgb;gl_FragColor=vec4(c*mix(.45,1.12,smoothstep(0.,.05,min(e.x,e.y)))+vec3(.012,.016,.02)*voile,1.);}` },
    { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'voile', 'recale', 'champ', 'sol'], samplers: ['img', 'pres'] });
  m.setTexture('img', dehors); m.setTexture('pres', proche); m.backFaceCulling = false; return m;
}
const deRacine = (m: AbstractMesh, l: ReadonlySet<unknown>): unknown => { let p: { parent: unknown } | null = m; for (let i = 0; i < 10 && p; i++) { if (l.has(p)) return p; p = p.parent as { parent: unknown } | null; } return null; };

export class Glaces {
  private g: Glace[] = []; private module: ModuleView | null = null; private image = 0; private q: Quality; private choix: Retros = 'auto'; private echelle = 1; private part = 1; private repos = 0;
  /** durée lissée d'une image ; pas de cadence retenus pour une seconde */ private f = 1 / 60; private pas: [number, number] = [2, 4]; private seconde = 0; private regardee: Nom = 'C'; /** secondes avant de rendre leur cadence aux autres glaces, après un ralentissement */ private peine = 0; private lente = false;
  private lDehors: AbstractMesh[] = []; private lProche: AbstractMesh[] = []; private trie = 0; private monde = Matrix.Identity(); private remorques: readonly ModuleView[] = []; private bord = false; /** pièces du véhicule conduit */ private miens = new Set<AbstractMesh>(); private jour = 1;
  constructor(private c: Ctx, /** remorques tirées par ce véhicule */ private train: (m: ModuleView) => ModuleView[]) { this.q = c.quality; }
  /** Rend au véhicule ses glaces ordinaires. */
  rendre() { for (const g of this.g) { if (g.mesh && !g.mesh.isDisposed()) g.mesh.material = g.old; g.mesh = null; this.poser(g.dehors, false); this.poser(g.proche, false); } this.module = null; }
  equiper(m: ModuleView) {
    this.rendre(); this.module = m; this.trie = 0; this.neuf = 3; const S = m.ent.spec, oeil = m.oeil(0);
    for (const nom of ['C', 'G', 'D'] as const) {
      const gl = m.glaces.get(nom); if (!gl) continue; let g = this.g.find((x) => x.nom === nom); if (!g) this.g.push(g = this.creer(nom, gl.w, gl.h)); g.mesh = gl.mesh; g.old = gl.mesh.material; g.w = gl.w; g.h = gl.h; g.c.set(...gl.c); gl.mesh.material = g.mat; g.faite = false; g.age = 9;
      if (nom === 'C') g.vue = viser(baiesDe(m.root, m.vitrages()), gl.c, oeil, gl.w / gl.h); else g.vue = viserFlanc(gl.c, S.wid / 2, -S.len / 2, champCote(gl.c, oeil, gl.h), gl.w / gl.h);
      this.cadrer(g);
    }
  }
  setQuality(q: Quality) { if (q === this.q) return; this.q = q; this.neuf = 3; for (const g of this.g) this.cadrer(g); }
  /** `echelle` : baisse de résolution en cours, 1 quand tout va bien. En automatique, les glaces la suivent. */
  regler(c: Retros, echelle: number) { this.echelle = echelle; if (c !== this.choix) { this.choix = c; this.repos = 0; } }
  private largeur(nom: Nom) { const R = REGLAGE[this.choix === 'detailles' ? (this.q === 'bas' ? 'moyen' : 'haut') : this.q]; return Math.round((nom === 'C' ? R.c : R.l) * this.part / 16) * 16; }
  /** En « bas », l'habitacle est dessiné si rarement qu'il peut l'être deux fois plus fin : ses bords ne font plus d'escalier. */
  private get finesse() { return this.q === 'bas' ? 2 : 1; }
  /** Toiles, champ et portée d'une glace. Les toiles sont redimensionnées, jamais recréées : des neuves feraient recalculer toutes les matières en vue. */
  private cadrer(g: Glace) {
    const E = this.c.scene.getEngine(), rev = E.useReverseDepthBuffer;
    for (const t of [g.dehors, g.proche]) { const W = this.largeur(g.nom) * (t === g.proche ? this.finesse : 1), H = Math.max(16, Math.round(W * g.h / g.w)), s = t.tex.getSize(); if (s.width !== W || s.height !== H) { t.tex.resize({ width: W, height: H }); g.faite = false; g.age = 9; }
      const a = t.cam.minZ = t === g.proche ? 0.1 : 1, b = t.cam.maxZ = t === g.proche ? 60 : REGLAGE[this.q].loin; t.cam.fov = 2 * Math.atan(g.vue.ty * MARGE); Matrix.PerspectiveFovLHToRef(t.cam.fov, g.vue.tx / g.vue.ty, rev ? b : a, rev ? a : b, PROJ, true, E.isNDCHalfZRange, 0, rev); t.cam.freezeProjectionMatrix(PROJ.clone()); /* la caméra garde la matrice donnée */ }
  }
  private creer(nom: Nom, w: number, h: number): Glace {
    const s = this.c.scene, caps = s.getEngine().getCaps(), hdr = caps.textureHalfFloatRender && this.q !== 'bas', L = this.largeur(nom);
    const toile = (proche: boolean): Toile => {
      const W = L * (proche ? this.finesse : 1), H = Math.max(16, Math.round(W * h / w));
      const id = `retro-${nom}${proche ? '-proche' : ''}`, tex = new RenderTargetTexture(id, { width: W, height: H }, s, { generateMipMaps: false, type: hdr ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE, doNotChangeAspectRatio: true }), cam = new FreeCamera(id, Vector3.Zero(), s, false);
      cam.rotationQuaternion = Quaternion.Identity(); cam.layerMask = 0x1fffffff | TETE_LAYER; cam.inputs.clear(); tex.activeCamera = cam; tex.renderList = null; tex.clearColor = proche ? new Color4(0, 0, 0, 0) : s.clearColor; tex.ignoreCameraViewport = true; tex.refreshRate = 1; // « une fois » ferait contrôler toutes les matières et ombres en entier ; `animer` décide déjà du moment
      // pas de renderListPredicate : Babylon y remet à jour les lumières de tous les maillages à chaque image
      const plans = Frustum.GetPlanes(Matrix.Identity()), l: AbstractMesh[] = []; let essais = 0;
      tex.getCustomRenderList = () => { Frustum.GetPlanesToRef(cam.getTransformationMatrix(), plans); l.length = 0; let manque = false; const controle = this.neuf > 0; for (const m of proche ? this.lProche : g.vus) if (!m.isDisposed() && (m.layerMask & cam.layerMask) !== 0 && m.isVisible && m.isEnabled() && (m.alwaysSelectAsActiveMesh || m.isInFrustum(plans)) && this.montre(m, g, proche, 1)) { l.push(m); if (controle) manque ||= !m.isReady(false); }
        if (!manque) essais = 0; else if (essais++ < 20) { if (proche) g.age = 9; else g.faite = false; } /* une matière se prépare, un objet manquera : on repasse à l'image suivante, vingt fois au plus */ return l; };
      if (proche && nom === 'C') { tex.onBeforeRenderObservable.add(() => { Habillage.abri = this.miens; Habillage.ombre = 0.88 * this.jour; }); tex.onAfterRenderObservable.add(() => { Habillage.abri = null; }); }
      return { tex, cam };
    }, dehors = toile(false), proche = toile(true);
    const g: Glace = { nom, dehors, proche, mat: matiere(s, dehors.tex, proche.tex), mesh: null, old: null, w, h, c: Vector3.Zero(), vue: { z: [0, 0, -1], x: [-1, 0, 0], y: [0, 1, 0], tx: 1, ty: 1, trous: [] }, pose: new Matrix(), lieu: new Matrix(), depuis: 9, recale: new Matrix(), champ: new Vector4(), sol: new Vector4(), faite: false, vus: [], age: 9, train: [] }; g.mat.setMatrix('recale', g.recale); g.mat.setVector4('champ', g.champ); g.mat.setVector4('sol', g.sol); return g;
  }
  /** Partage la scène en deux, quatre fois par seconde : ce qui tient au véhicule, et le dehors. */
  private trier(m: ModuleView) {
    const D = this.lDehors, N = this.lProche, S = m.ent.spec, I = this.monde.invertToRef(INV).m, racines = new Set<unknown>([m.root, ...this.remorques.map((r) => r.root)]); D.length = N.length = 0; this.miens.clear(); this.bord = false;
    for (const q of this.c.scene.meshes) {
      const n = q.name; if (!q.subMeshes || !q.layerMask || n === 'nom' || n === 'herbe' || n === 'pluie' || n === 'poussières' || n === 'traces de roues' || n === 'glace-debout' || n === 'retro-debout-cadre') continue; const de = deRacine(q, racines);
      if (de === m.root) { if (n !== 'pare-brise' && !n.startsWith('glace') && !n.startsWith('retro') && !n.startsWith('mat-retro') && !n.endsWith('-verre')) { N.push(q); this.miens.add(q); } continue; } if (de || q.metadata?.soi === true) { N.push(q); continue; } if (q.alwaysSelectAsActiveMesh && !q.skeleton) { D.push(q); continue; }
      const b = q.getBoundingInfo().boundingSphere, c = b.centerWorld; if (b.radiusWorld < 1.8) { const X = c.x * I[0]! + c.y * I[4]! + c.z * I[8]! + I[12]!, Y = c.x * I[1]! + c.y * I[5]! + c.z * I[9]! + I[13]!, Z = c.x * I[2]! + c.y * I[6]! + c.z * I[10]! + I[14]!; if (Math.abs(X) < S.wid / 2 && Math.abs(Z) < S.len / 2 && Y > 0 && Y < S.hei) { N.push(q); this.bord ||= !!q.skeleton; continue; } if (q.skeleton && Math.hypot(X, Z) < 8) { N.push(q); this.bord = true; continue; } } /* passagers et objets à bord ; gens tout près */ D.push(q);
    }
    for (const g of this.g) { Vector3.TransformCoordinatesToRef(g.c, this.monde, g.dehors.cam.position); g.vus = D.filter((q) => this.montre(q, g, false, 1.3)); }
  }
  /** Ce que cette glace montre d'une liste déjà réduite au champ de vision. */
  private montre(m: AbstractMesh, g: Glace, proche: boolean, large: number): boolean {
    if (m.alwaysSelectAsActiveMesh && !proche) return true; const b = m.getBoundingInfo().boundingSphere, c = b.centerWorld, o = g.dehors.cam.position, x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, r = b.radiusWorld, d = Math.hypot(x, y, z); if (r * large * g.dehors.tex.getSize().width < d * 3 * g.vue.tx) return false; // moins de deux ou trois pixels
    if (proche) { if (g.nom === 'C') return r >= 0.2 || d >= 0.22; /* ce qui pend au rétroviseur est contre l'objectif */ if (DEDANS.test(m.name)) return false; if (r > 0.7) return true; const I = this.inverse, X = c.x * I[0]! + c.y * I[4]! + c.z * I[8]! + I[12]!, Z = c.x * I[2]! + c.y * I[6]! + c.z * I[10]! + I[14]!, S = this.module!.ent.spec; return Math.abs(X) > S.wid / 2 - 0.25 || Math.abs(Z) > S.len / 2; /* l'habitacle ne se voit pas de côté */ }
    const R = REGLAGE[this.q]; if (r < 15 && d - r > R.pres * large || d - r > R.loin * large || this.q === 'bas' && d - r > R.pres * 1.3 * large && m.name.startsWith('eau')) return false; if (large > 1) { const z2 = g.vue.z, W = this.monde.m, dx = z2[0] * W[0]! + z2[1] * W[4]! + z2[2] * W[8]!, dy = z2[0] * W[1]! + z2[1] * W[5]! + z2[2] * W[9]!, dz = z2[0] * W[2]! + z2[1] * W[6]! + z2[2] * W[10]!; return d < r + 6 || (x * dx + y * dy + z * dz) / d > Math.cos(Math.min(3, Math.atan(Math.hypot(g.vue.tx, g.vue.ty) * MARGE) + 0.35 + Math.asin(Math.min(1, r / d)))); } if (g.nom !== 'C') return true; const V = g.dehors.cam.getViewMatrix().m; return parVitre(g.vue.trous, x * V[0]! + y * V[4]! + z * V[8]!, x * V[1]! + y * V[5]! + z * V[9]!, x * V[2]! + y * V[6]! + z * V[10]!, r);
  }
  private inverse: ArrayLike<number> = Matrix.IdentityReadOnly.m;
  private poser(t: Toile, oui: boolean) { const l = this.c.scene.customRenderTargets, i = l.indexOf(t.tex); if (oui) { if (i < 0) l.push(t.tex); t.tex.resetRefreshCounter(); } else if (i >= 0) l.splice(i, 1); }
  private viserToile(t: Toile, M: Matrix) { t.cam.position.set(M.m[12]!, M.m[13]!, M.m[14]!); Quaternion.FromRotationMatrixToRef(M, t.cam.rotationQuaternion!); }
  /** Pas de cadence, en images, refaits une fois par seconde : toujours réguliers. Trop lent pour deux glaces par image, on alterne. */
  private cadence(roule: boolean) {
    // sous 30 images/s, les glaces qu'on ne regarde pas descendent à 6 dessins par seconde ; elles remontent après trois secondes au-dessus de 36
    if (this.f > 1 / 30) this.peine = 3; else if (this.peine && this.f < 1 / 36) this.peine--;
    const f = this.f, R = REGLAGE[this.q], leger = this.choix === 'legers' || this.q === 'bas'; /* une seule glace par image, une image sur deux ; en « bas », un tour de trois images : la glace regardée, une de côté, l'habitacle. Le recalage fait glisser le reste */ if (!roule) { const n = Math.max(8, Math.round(0.3 / f)); this.pas = [n, n * 2]; return; }
    /* sous 50 images/s, viser une cadence par seconde ferait dessiner d'autant plus par image que la machine peine : on y borne le nombre de dessins */ const lente = this.lente = f > 1 / 50, vite = this.q === 'haut' && this.choix !== 'legers' && f < 1 / 50, a = vite ? 1 : Math.max(this.q === 'bas' ? 3 : lente ? (this.q === 'haut' ? 2 : 3) : leger ? 2 : 1, Math.floor(1 / R.vite / f + 0.25)), b = Math.max(2 * a, this.peine ? 2 * Math.round(1 / 12 / f) : Math.floor(1 / R.autres / f + 0.25)); this.pas = [a, b - (b % 2)];
  }
  animer(dt: number, camera: Camera, kmh: number, jour: number) {
    this.jour = jour;
    const m = this.module; if (!m) return; this.image++; camera.getViewMatrix(true); // la caméra vient d'être placée : sans cela, tout serait calculé avec sa place d'avant, un mètre plus loin à 60 km/h
    if (dt > 0 && dt < 0.25) this.f += (dt - this.f) * 0.05; const W = this.monde.copyFrom(m.root.computeWorldMatrix(true)), roule = kmh > 1.5;
    if ((this.seconde -= dt) <= 0 || roule !== this.roulait) { this.seconde = 1; this.roulait = roule; this.cadence(roule); }
    if (this.repos-- <= 0) { const e = this.echelle, part = this.choix === 'legers' ? 0.66 : this.choix === 'detailles' || this.q === 'bas' /* déjà au plus petit */ || e < 1.15 ? 1 : e < 1.35 ? 0.8 : 0.66; this.repos = 300; /* la toile est refaite : cinq secondes au moins entre deux tailles */ if (part !== this.part || this.g.some((g) => g.dehors.tex.getSize().width !== this.largeur(g.nom))) { this.part = part; for (const g of this.g) this.cadrer(g); } }
    if ((this.trie -= dt) <= 0) { this.trie = 0.25; this.remorques = this.train(m); this.trier(m); } if (this.neuf > 0) this.neuf -= dt; this.inverse = W.invertToRef(INV).m;
    const avant = Vector3.TransformNormal(Vector3.LeftHandedForwardReadOnly, camera.getWorldMatrix()), vp = camera.getTransformationMatrix().m, faces = new Map<Nom, number>(), voile = Math.min(1, 1 / Math.max(0.05, this.c.scene.imageProcessingConfiguration.exposure)); let tete = -1;
    for (const g of this.g) { const v = g.mesh ? Vector3.Dot(Vector3.TransformCoordinatesToRef(g.c, W, P).subtract(camera.globalPosition).normalize(), avant) : -1; faces.set(g.nom, v); if (v > tete + (g.nom === this.regardee ? -0.04 : 0.04)) { tete = v; this.regardee = g.nom; } }
    const oeil = Vector3.TransformCoordinates(camera.globalPosition, INV), ref = m.oeil(0); let rang = 0, proche: Glace | null = null, urgent = 0, dessins = 0;
    for (const g of this.g) {
      const vue = g.nom === 'C' && innerWidth < innerHeight /* écran debout : la glace descend dans le pare-brise */ ? faces.get('C')! > 0.35 : !!g.mesh && faces.get(g.nom)! > 0 && this.auChamp(g, W, vp), { x, y, z } = g.vue; if (!g.mesh || !vue) { this.poser(g.dehors, false); this.poser(g.proche, false); g.faite = false; if (g.nom !== this.regardee) rang++; continue; }
      Matrix.FromValuesToRef(x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, g.c.x, g.c.y, g.c.z, 1, B); B.multiplyToRef(W, A); const [a, b] = this.pas, principale = g.nom === this.regardee, du = principale ? this.image % a === 0 : this.image % b === (rang++ * (b >> 1) + (a > 1 ? 1 : 0)) % b;
      if (g.faite && Math.hypot(A.m[12]! - g.pose.m[12]!, A.m[13]! - g.pose.m[13]!, A.m[14]! - g.pose.m[14]!) > 15) g.faite = false; /* téléporté, ou origine du monde déplacée */ g.depuis += dt; if (du || !g.faite) { this.anticiper(g, (principale ? a : b) * this.f); this.viserToile(g.dehors, g.pose); g.faite = true; dessins++; this.poser(g.dehors, true); } else this.poser(g.dehors, false);
      // la même image vue d'où l'on est maintenant
      g.pose.invertToRef(B); A.multiplyToRef(B, g.recale); const dist = Math.hypot(ref[0] - g.c.x, ref[1] - g.c.y, ref[2] - g.c.z), ex = oeil.x - ref[0], ey = oeil.y - ref[1], ez = oeil.z - ref[2], borne = (v: number) => clamp(v, -DECALE * g.vue.ty, DECALE * g.vue.ty);
      g.champ.set(g.vue.tx, g.vue.ty, borne(-(ex * x[0] + ey * x[1] + ez * x[2]) / dist), borne(-(ex * y[0] + ey * y[1] + ez * y[2]) / dist)); g.sol.set(x[1], y[1], z[1], g.c.y); g.mat.setFloat('voile', voile);
      this.poser(g.proche, false); g.age += dt; const bouge = this.articule(g, W), presse = g.age > 5 ? 9 : bouge && g.age > (this.q === 'bas' ? 1 / 8 : 1 / 16) ? 2 + g.age : g.age > (this.bord && g.nom === 'C' ? 0.24 : 1) * REGLAGE[this.q].tient ? 1 + g.age : 0; if (presse > urgent) { urgent = presse; proche = g; }
    }
    if (proche && (!(this.q === 'bas' || this.q === 'moyen' && this.lente) || !dessins || urgent >= 9)) { /* en « bas », et en « moyen » quand ça rame, un seul dessin par image : l'habitacle attend une image libre */ const g = proche, { x, y, z } = g.vue; Matrix.FromValuesToRef(x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, g.c.x, g.c.y, g.c.z, 1, B); B.multiplyToRef(W, A); this.viserToile(g.proche, A); this.poser(g.proche, true); g.age = 0; g.train = this.places(); }
  }
  /** Place d'où dessiner le dehors : celle que la glace, en A, atteindra au dessin suivant, un peu au-delà si une image traîne. La route qui entre par le bas de la glace entre-temps est ainsi déjà dans l'image ; dessinée d'ici, il faudrait en étirer le bord. */
  private anticiper(g: Glace, attente: number) {
    const t = g.depuis; g.pose.copyFrom(A); if (g.faite && t < 1 && t > attente * 0.25) { g.lieu.invertToRef(ICI); A.multiplyToRef(ICI, ICI); const k = Math.min(3, attente * 1.25 / t), m = ICI.m; P.set(m[12]! * k, m[13]! * k, m[14]! * k); Quaternion.FromRotationMatrixToRef(ICI, Q); Quaternion.SlerpToRef(DROIT, Q, k / 2, Q); /* l'angle à mi-chemin : l'écart se partage entre le début et la fin */ Q.normalize(); Matrix.FromQuaternionToRef(Q, ICI); ICI.setTranslation(P); ICI.multiplyToRef(A, g.pose); }
    g.lieu.copyFrom(A); g.depuis = 0;
  }
  /** Un coin de la glace tombe-t-il à l'écran ? Calculé ici : la boîte que Babylon garde date de l'image d'avant. */
  private auChamp(g: Glace, W: Matrix, v: ArrayLike<number>): boolean { Vector3.TransformCoordinatesToRef(g.c, W, P); const w = P.x * v[3]! + P.y * v[7]! + P.z * v[11]! + v[15]!, r = Math.hypot(g.w, g.h) / 2; if (w < 0.05) return false; const x = Math.abs(P.x * v[0]! + P.y * v[4]! + P.z * v[8]! + v[12]!), y = Math.abs(P.x * v[1]! + P.y * v[5]! + P.z * v[9]! + v[13]!); return x < w + r * Math.hypot(v[0]!, v[4]!, v[8]!) && y < w + r * Math.hypot(v[1]!, v[5]!, v[9]!); }
  /** secondes pendant lesquelles on vérifie que les matières sont prêtes : inutile ensuite à chaque image */ private neuf = 3; private roulait = false;
  /** Avant et arrière de chaque remorque, vus du véhicule. */
  private places(): number[] { const l: number[] = []; for (const r of this.remorques) { const R = r.root.computeWorldMatrix(true), k = r.ent.spec.len / 2; for (const s of [k, -k]) { Vector3.TransformCoordinatesFromFloatsToRef(0, 1, s, R, P); Vector3.TransformCoordinatesToRef(P, INV, P); l.push(P.x, P.y, P.z); } } return l; }
  private articule(g: Glace, _: Matrix): boolean { const l = this.places(); if (l.length !== g.train.length) return true; const jeu = this.q === 'bas' ? 0.03 : 0.012; return l.some((v, i) => Math.abs(v - g.train[i]!) > jeu); }
  get liste() { return this.g; } get reglages() { return REGLAGE; }
  dispose() { this.rendre(); for (const g of this.g) { for (const t of [g.dehors, g.proche]) { t.tex.dispose(); t.cam.dispose(); } g.mat.dispose(); } this.g = []; }
}
