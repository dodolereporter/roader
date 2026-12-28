/**
 * Présentoir : montre un vrai modèle du jeu à côté d'un écran (personnage, objet, véhicule), et prend les photos des listes.
 * Même moteur, même scène, un seul modèle à la fois. Rien n'existe ni ne se calcule quand l'écran est fermé.
 * Il passe par EntityView (setPlayer, setItem, setModule) : de nouveaux modèles branchés là s'affichent ici sans rien changer.
 */
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import type { AbstractMesh, Camera, Mesh, Scene } from '@babylonjs/core';
import { itemSize, layoutOf, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import type { Presente } from '../ui/store.ts';
import type { EntityViewPlus } from './entities/index.ts';
import { cyl } from './entities/geo.ts';
import { metaOf } from './entities/matieres.ts';
import { ItemView } from './entities/objets.ts';
import { ModuleView } from './entities/vehicule.ts';

const ID = 'presentoir', PHOTO = 0x40000000, IMMOBILE = { speed: 0, steer: 0, brake: false, lights: false, wheelSpin: [], wheelComp: [0.09, 0.09, 0.09, 0.09, 0.09, 0.09] };
const doux = (a: number, b: number, dt: number, k = 9) => a + (b - a) * (1 - Math.exp(-dt * k));

export class Presentoir {
  private p: Presente | null = null; private plateau: Mesh | null = null; private fond: Mesh | null = null; private tour = 0; private penche = 0; private zoom = 1; private libre = true; private t = 0;
  private cadre = { h: 1, l: 1, y: 0.5, neuf: true }; private q0: Quaternion | null = null; private pris = '';
  constructor(private ents: EntityViewPlus, private scene: Scene) {}
  get actif() { return !!this.p; }

  montrer(p: Presente | null) {
    if (!p) { if (this.p) this.ranger(this.p.genre); this.p = null; this.q0 = null; this.pris = ''; this.plateau?.dispose(); this.plateau = null; this.fond?.dispose(false, true); this.fond = null; this.ents.studio = null; return; }
    if (this.p && this.p.genre !== p.genre) { this.ranger(this.p.genre); this.pris = ''; }
    if (p.genre === 'joueur' && this.p?.genre === 'joueur' && (p.plan === 'dos') !== (this.p.plan === 'dos')) this.tour += Math.PI;
    const nom = p.genre === 'objet' ? p.item.id + p.item.def : p.genre === 'module' ? p.ent.id + p.ent.spec.kind + (p.ent.spec.modele ?? '') : 'joueur', autre = this.pris !== nom; this.p = p;
    if (autre) { this.pris = nom; this.tour = p.genre === 'joueur' ? (p.plan === 'dos' ? 0.35 + Math.PI : 0.35) : 0.7; this.penche = p.genre === 'joueur' ? 0 : 0.2; this.zoom = 1; this.libre = p.genre !== 'joueur'; this.cadre.neuf = true; }
    if (p.genre === 'joueur') this.ents.setPlayer(ID, p.avatar, '');
    else if (p.genre === 'objet') this.ents.setItem({ ...p.item, id: ID, loc: { at: 'monde', p: [0, -500, 0], yaw: 0 } as ItemEnt['loc'] });
    else this.ents.setModule({ ...p.ent, id: ID, tow: null, state: { ...p.ent.state, door: false, deployed: false, lamp: false } });
  }
  private ranger(g: Presente['genre']) { if (g === 'joueur') this.ents.removePlayer(ID); else if (g === 'objet') this.ents.removeItem(ID); else this.ents.removeModule(ID); }
  tourner(dx: number, dy: number) { this.libre = false; this.tour -= dx * 0.009; this.penche = Math.max(-0.5, Math.min(1.1, this.penche + dy * 0.006)); }
  approcher(k: number) { this.zoom = Math.max(0.45, Math.min(1.5, this.zoom * k)); }

  /** Regard mis à l'horizontale pendant la présentation, sans quitter l'endroit où l'on est. */
  oeil<E extends { p: Vec3; q: Pose['q'] }>(e: E, dt: number): E {
    if (!this.p) return e; const q = new Quaternion(...e.q), f = Vector3.Forward().applyRotationQuaternion(q), but = Quaternion.FromEulerAngles(0.05, Math.atan2(f.x, f.z), 0);
    this.q0 = this.q0 ? Quaternion.Slerp(this.q0, but, 1 - Math.exp(-dt * 8)) : q; return { ...e, q: [this.q0.x, this.q0.y, this.q0.z, this.q0.w] };
  }
  /** Mesure du sujet : hauteur et largeur à cadrer, hauteur du centre depuis son pied. */
  private mesure(): [number, number, number] {
    const p = this.p!; if (p.genre === 'joueur') { const h = p.avatar.taille, nu = !p.avatar.tenue.chapeau; return p.plan === 'visage' ? [nu ? 0.4 : 0.52, 0.4, h * (nu ? 0.925 : 0.95)] : p.plan === 'chaussures' ? [0.5, 0.6, 0.18] : p.plan === 'buste' || p.plan === 'dos' ? [h * 0.62, 0.8, h * 0.72] : nu ? [h * 1.1, 0.85, h * 0.52] : [h * 1.18, 0.85, h * 0.54]; }
    if (p.genre === 'objet') { const s = itemSize(p.item), d = Math.hypot(s[0], s[2]); return [s[1] * 1.12 + d * 0.35, d * 1.34, s[1] * 0.46]; }
    const s = p.ent.spec; return [s.hei * 1.3 + s.len * 0.16, s.len * 1.24, s.hei * 0.46];
  }
  /** À appeler une fois la caméra posée, avant la mise à jour des entités. */
  placer(dt: number, cam: Camera) {
    const p = this.p; if (!p) return; const r = document.querySelector('.scene3d')?.getBoundingClientRect(), W = innerWidth, H = innerHeight; if (!r || r.width < 20) return;
    this.t += dt; if (this.libre) this.tour += dt * 0.35;
    const [h, l, y] = this.mesure(), c = this.cadre; if (c.neuf) { c.h = h; c.l = l; c.y = y; c.neuf = false; } else { c.h = doux(c.h, h, dt, 6); c.l = doux(c.l, l, dt, 6); c.y = doux(c.y, y, dt, 6); }
    const tv = Math.tan(cam.fov / 2), th = tv * W / H, d = Math.max(0.16, Math.max(c.h / (2 * tv * r.height / H), c.l / (2 * th * r.width / W)) * 1.08 * this.zoom), cx = (r.left + r.right) / W - 1, cy = 1 - (r.top + r.bottom) / H;
    const q = (cam as FreeCamera).rotationQuaternion!, o = cam.position, au = (x: number, yy: number, z: number) => new Vector3(x, yy, z).applyRotationQuaternion(q).addInPlace(o), centre = au(cx * th * d, cy * tv * d, d), f = Vector3.Forward().applyRotationQuaternion(q), cap = Math.atan2(f.x, f.z) + Math.PI - Math.atan(cx * th);
    // un personnage reste debout ; un objet se penche vers nous comme dans la main
    const R = p.genre === 'joueur' ? Quaternion.RotationYawPitchRoll(cap + this.tour, 0, 0) : Quaternion.RotationYawPitchRoll(cap - Math.PI, -this.penche, 0).multiply(Quaternion.RotationYawPitchRoll(Math.PI + this.tour, 0, 0)), pied = centre.subtract(new Vector3(0, c.y, 0).applyRotationQuaternion(R)), P: Vec3 = [pied.x, pied.y, pied.z];
    if (p.genre === 'joueur') this.ents.posePlayer(ID, { p: P, yaw: cap + this.tour, pitch: 0, speed: 0, crouch: false, seated: false, driver: false, emote: null, ragdoll: null, holding: false, visible: true });
    else if (p.genre === 'module') this.ents.poseModule(ID, { p: P, q: [R.x, R.y, R.z, R.w] }, { ...IMMOBILE, wheelSpin: layoutOf(p.ent.spec).wheels.map(() => 0) });
    else { const n = this.ents.node(ID); if (n) { n.position.copyFrom(pied); (n.rotationQuaternion ??= Quaternion.Identity()).copyFrom(R); } }
    this.decor(p, pied, R, d, au, cx * th, cy * tv);
    // toujours devant le décor : ni mur, ni volant, ni portière ne passe sur le modèle
    const n = this.ents.node(ID); if (n) for (const m of n.getChildMeshes()) { if (m.renderingGroupId !== 1) { m.renderingGroupId = 1; m.receiveShadows = false; m.isPickable = false; } if (m.name === 'nom') m.layerMask = 0; }
    // lampe d'atelier : par-dessus l'épaule, elle emprunte une des lampes du jeu et n'en crée pas
    const L = d * 0.95, a = au(cx * th * d - L * 0.55, cy * tv * d + L * 0.62, d - L * 0.72); this.ents.studio = { p: [a.x, a.y, a.z], color: [1, 0.9, 0.76], power: 1.5 * L * L, range: Math.max(1.5, L * 5) };
  }
  private decor(p: Presente, pied: Vector3, R: Quaternion, d: number, au: (x: number, y: number, z: number) => Vector3, x: number, y: number) {
    if (!this.plateau) { const m = this.plateau = this.ents.ctx.mats.mesh('plateau-presentoir', [cyl('bois', 1, 1, [0, -0.5, 0], 'y', 64), cyl('laiton', 1.012, 0.35, [0, -0.62, 0], 'y', 64)], {}); m.renderingGroupId = 1; m.receiveShadows = false; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.rotationQuaternion = Quaternion.Identity(); }
    const s = p.genre === 'joueur' ? [0.46, 0.05] : p.genre === 'objet' ? (() => { const z = itemSize(p.item), e = Math.hypot(z[0], z[2]) / 2; return [e * 1.12 + 0.01, Math.max(0.004, e * 0.07)]; })() : [p.ent.spec.len * 0.58, 0.1]; this.plateau.scaling.set(s[0]!, s[1]!, s[0]!); this.plateau.position.copyFrom(pied); this.plateau.rotationQuaternion!.copyFrom(R);
    if (!this.fond) {
      const t = new DynamicTexture('fond-presentoir', { width: 128, height: 128 }, this.scene, false), g = t.getContext() as CanvasRenderingContext2D, k = g.createRadialGradient(64, 60, 4, 64, 64, 64); k.addColorStop(0, 'rgba(255,255,255,.8)'); k.addColorStop(0.6, 'rgba(255,255,255,.93)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, 128, 128); g.fillStyle = k; g.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true;
      const m = new StandardMaterial('fond-presentoir', this.scene); m.disableLighting = true; m.emissiveColor = new Color3(0.012, 0.034, 0.031); m.diffuseColor = m.specularColor = Color3.Black(); m.opacityTexture = t; m.disableDepthWrite = true; m.fogEnabled = false; m.backFaceCulling = false;
      const f = this.fond = CreatePlane('fond-presentoir', { size: 1 }, this.scene); f.material = m; f.renderingGroupId = 1; f.isPickable = false; f.alwaysSelectAsActiveMesh = true; f.alphaIndex = -50; f.rotationQuaternion = Quaternion.Identity();
    }
    const z = d + this.cadre.l + this.cadre.h; this.fond.position.copyFrom(au(x * z, y * z, z)); this.fond.rotationQuaternion!.copyFrom((this.scene.activeCamera as FreeCamera).rotationQuaternion!); const e = z * Math.tan((this.scene.activeCamera as FreeCamera).fov / 2) * 5.2; this.fond.scaling.set(e, e, 1);
  }

  // -------------------------------------------------------------- photos des listes
  private file: { q: ItemEnt | ModuleEnt; ok(u: string): void }[] = []; private pose: { v: ItemView | ModuleView; meshes: AbstractMesh[]; t: number } | null = null; private rtt: RenderTargetTexture | null = null; private cam: FreeCamera | null = null; private oisif = 0; private lit = false;
  photo(q: ItemEnt | ModuleEnt): Promise<string> { return new Promise((ok) => { this.file.push({ q, ok }); }); }
  /** Une photo à la fois, étalée sur plusieurs images. Le matériel est rendu dès que la file est vide. */
  photographier(now: number) {
    const f = this.file[0]; if (this.lit) return; if (!f) { if (this.rtt && now - this.oisif > 4000) { this.rtt.dispose(); this.cam?.dispose(); this.rtt = null; this.cam = null; } return; } this.oisif = now;
    if (!this.rtt) { const hdr = this.scene.getEngine().getCaps().textureHalfFloatRender; this.rtt = new RenderTargetTexture('photo', 192, this.scene, { generateMipMaps: false, type: hdr ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE }); this.rtt.clearColor = new Color4(0, 0, 0, 0); this.rtt.samples = 4; this.cam = new FreeCamera('photo', Vector3.Zero(), this.scene, false); this.cam.fov = 0.5; this.cam.minZ = 0.02; this.cam.maxZ = 60; this.cam.layerMask = PHOTO; this.cam.inputs.clear(); this.rtt.activeCamera = this.cam; this.rtt.renderList = [];
      // photo carrée quel que soit l'écran : sans cela, la caméra prend les proportions de la fenêtre
      const E = this.scene.getEngine(), inv = E.useReverseDepthBuffer, M = new Matrix(); (this.scene.useRightHandedSystem ? Matrix.PerspectiveFovRHToRef : Matrix.PerspectiveFovLHToRef)(0.5, 1, inv ? 60 : 0.02, inv ? 0.02 : 60, M, true, E.isNDCHalfZRange, 0, inv); this.cam.freezeProjectionMatrix(M); }
    const o = this.scene.activeCamera!.position, P: Vec3 = [o.x, o.y + 300, o.z];
    if (!this.pose) {
      let v: ItemView | ModuleView, h: number, l: number;
      if (f.q.type === 'item') { const s = itemSize(f.q), i = v = new ItemView(this.ents.ctx, 'photo'); i.set({ ...f.q, id: 'photo', loc: { at: 'monde', p: P, yaw: 0 } as ItemEnt['loc'] }, null); i.tick(1, 1, 1); h = s[1]; l = Math.hypot(s[0], s[2]); }
      else { const m = v = new ModuleView(this.ents.ctx, 'photo'); m.set({ ...f.q, id: 'photo', tow: null }); m.poser({ p: P, q: [0, 0, 0, 1] }, { ...IMMOBILE, wheelSpin: layoutOf(f.q.spec).wheels.map(() => 0) }); h = f.q.spec.hei; l = f.q.spec.len * 0.86 + 0.5; }
      
      const auto = f.q.type === 'module', d = Math.max(h, l) * (auto ? 0.98 : 1.08) / (2 * Math.tan(0.25)), c = this.cam!; c.position.set(P[0] + d * (auto ? 0.8 : 0.62), P[1] + h * 0.5 + d * (auto ? 0.2 : 0.3), P[2] + d * (auto ? 0.55 : 0.74)); c.setTarget(new Vector3(P[0], P[1] + h * 0.48, P[2])); this.rtt.renderList = []; this.pose = { v, meshes: this.eclairer(v), t: now }; return;
    }
    const p = this.pose; if (p.v instanceof ModuleView) { const fin = performance.now() + 4; while (performance.now() < fin && p.v.avancer()); } const charge = p.v instanceof ItemView ? p.v.pret : p.v.aJour; if (!charge && now - p.t < 9000) return; // le modèle arrive encore du réseau
    p.meshes = this.eclairer(p.v); this.rtt.renderList = p.meshes; if (!p.meshes.every((m) => !m.isEnabled() || m.isReady(true)) && now - p.t < 11000) return;
    this.rtt.render(); this.lit = true; const lineaire = this.scene.imageProcessingConfiguration.applyByPostProcess, finir = (u: string) => { this.lit = false; this.file.shift(); f.ok(u); };
    p.v.dispose(); this.pose = null; this.rtt.renderList = []; const lu = this.rtt.readPixels(); if (!lu) { finir(''); return; } lu.then((d) => finir(this.developper(d, lineaire)), () => finir(''));
  }
  /** Les pièces du sujet, isolées du monde : rien d'autre ne les voit ni ne les ombre. */
  private eclairer(v: ItemView | ModuleView) { v.root.setEnabled(true) /* le studio est loin du joueur : l'objet s'y croit hors de vue */; const l = v.root.getChildMeshes(); for (const m of l) { m.layerMask = PHOTO; m.receiveShadows = false; this.ents.ctx.shadows?.removeShadowCaster(m, false); m.computeWorldMatrix(true); const k = metaOf(m).hab; if (k) k.amb = 1; } return l; }
  /** Exposition calée sur le sujet : la photo reste lisible de jour comme de nuit. */
  private developper(d: ArrayBufferView, lineaire: boolean): string {
    const N = 192, a = d as unknown as ArrayLike<number>, demi = d instanceof Uint16Array, octet = d instanceof Uint8Array, v = (i: number) => { const x = a[i]!; if (octet) return x / 255; if (!demi) return x; const e = (x >> 10) & 31, m = x & 1023, s = x & 32768 ? -1 : 1; return s * (e === 0 ? m * 2 ** -24 : e === 31 ? 1e3 : (1 + m / 1024) * 2 ** (e - 15)); };
    const lum: number[] = []; for (let i = 0; i < N * N * 4; i += 28) if (v(i + 3) > 0.5) lum.push(v(i) * 0.3 + v(i + 1) * 0.59 + v(i + 2) * 0.11); if (lum.length < 12) return ''; lum.sort((x, y) => x - y);
    const but = lineaire ? 0.62 : 0.8, k = Math.min(400, but / Math.max(1e-4, lum[Math.floor(lum.length * 0.93)]!)), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, im = g.createImageData(N, N), ton = (x: number) => { const y = Math.max(0, x * k); return 255 * (lineaire ? Math.pow(Math.min(1, y * (1 + y * 0.12) / (1 + y * 0.45)), 1 / 2.2) : Math.min(1, y)); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = ((N - 1 - y) * N + x) * 4, o = (y * N + x) * 4; im.data[o] = ton(v(i)); im.data[o + 1] = ton(v(i + 1)); im.data[o + 2] = ton(v(i + 2)); im.data[o + 3] = Math.min(255, Math.max(0, v(i + 3) * 255)); }
    g.putImageData(im, 0, 0); return c.toDataURL('image/webp', 0.9);
  }
  dispose() { this.montrer(null); this.rtt?.dispose(); this.cam?.dispose(); }
}
