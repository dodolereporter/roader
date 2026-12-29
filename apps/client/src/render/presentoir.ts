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
import { GESTES } from './entities/personnage.ts';
import type { AbstractMesh, Camera, DirectionalLight, Mesh, PointLight, Scene } from '@babylonjs/core';
import { GARNITURES, REVETEMENTS, itemSize, layoutOf, type ItemEnt, type ModuleEnt, type PlaceCarrosserie, type Pose, type Slot, type Vec3 } from '@roader/content';
import type { Cadre, Presente, Sujet, Touche, Vise } from '../ui/store.ts';
import type { EntityViewPlus } from './entities/index.ts';
import { cyl } from './entities/geo.ts';
import { metaOf } from './entities/matieres.ts';
import { ItemView } from './entities/objets.ts';
import { ModuleView } from './entities/vehicule.ts';
import { humainsDe, regarderDroit, SOURIRE } from './entities/personnage.ts';
import type { Humain } from './humains/index.ts';
import { rotQ } from './humains/math.ts';
import type { DonneesHumain } from './humains/donnees.ts';
import { viser } from './cadres.ts';
import { aJour, CABINE, Cabine, PRESENTE } from './cabine.ts';

/** Exposition des personnes en photo, réglée une fois pour toutes. Calculée sur chaque image, elle suivait la tenue : en habits sombres, la peau blanchissait. */
export const POSE = { brut: 1.25, ecran: 1 };
/** En « bas », la photo sort déjà mise à l'écran, plus contrastée : ramenée aux clartés du « haut », mesurées sur une peau claire et une foncée. */ const COMME_HAUT = (x: number) => 0.92 * x ** 0.62;
const ID = 'presentoir', PHOTO = 0x40000000, IMMOBILE = { speed: 0, steer: 0, brake: false, lights: false, wheelSpin: [], wheelComp: [0.09, 0.09, 0.09, 0.09, 0.09, 0.09] };
const P0 = (v: ModuleView): Vec3 => { const p = v.root.absolutePosition; return [p.x, p.y, p.z]; };
/** Point du monde vers l'écran, en pixels ; null s'il est derrière. */
export function versEcran(cam: Camera, p: Vector3): [number, number] | null { const v = p.subtract(cam.position).applyRotationQuaternion(Quaternion.Inverse((cam as FreeCamera).rotationQuaternion!)); if (v.z < 0.05) return null; const tv = Math.tan(cam.fov / 2), th = tv * innerWidth / innerHeight; return [(v.x / v.z / th + 1) / 2 * innerWidth, (1 - v.y / v.z / tv) / 2 * innerHeight]; }
const doux = (a: number, b: number, dt: number, k = 9) => a + (b - a) * (1 - Math.exp(-dt * k));
/** Un trait du visage vu de près : hauteur cadrée, point visé depuis le milieu des yeux (haut, côté, avant), part de profil. */
/** Un bout de peau : os visés, hauteur vue, direction de l'appareil (vers l'extérieur, le haut, l'avant), décalage vers le bas. */
const ZONES: Record<string, readonly [string, string, number, readonly [number, number, number], number]> = { bras: ['lowerarm01', 'wrist', 0.3, [0.8, 0.1, 0.6], 0], epaule: ['upperarm01', 'lowerarm01', 0.34, [0.92, 0.12, 0.35], 0], mollet: ['lowerleg01', 'foot', 0.48, [0.95, 0.05, -0.25], 0], cou: ['neck01', 'head', 0.26, [0.85, 0.05, 0.5], 0], main: ['wrist', 'wrist', 0.24, [0.75, 0.15, 0.62], 0.09] };
const TRAITS: Partial<Record<Cadre, readonly [number, number, number, number, number]>> = { yeux: [0.135, 0.004, 0, 0.02, 0.12], nez: [0.1, -0.03, 0, 0.055, 0.95], bouche: [0.11, -0.066, 0, 0.02, 0.2], dents: [0.085, -0.064, 0, 0.02, 0.08], machoire: [0.22, -0.05, 0, -0.02, 0.35], oreilles: [0.15, -0.02, 0.06, -0.08, 0.85], 'zone-joue_G': [0.15, -0.045, 0.03, 0.02, 0.55], 'zone-joue_D': [0.15, -0.045, -0.03, 0.02, -0.55] };

/** Moment du geste où il se reconnaît le mieux, en millisecondes. */
const TEMPS_GESTE: Record<string, number> = { salut: 1000, boire: 1100, danse: 1300, dormir: 2600 };
/** Un modèle isolé du monde change de calque, d'ombres et de lampes. Babylon garderait l'ancien programme le temps de compiler l'autre, avec des blocs de lampes qui ne lui vont plus, et la carte refuserait le dessin. On l'oublie : le modèle paraît une fois prêt. */
export const isolerModele = (m: AbstractMesh, calque: number) => { if (m.layerMask === calque && !m.receiveShadows) return; m.layerMask = calque; m.receiveShadows = false; m.resetDrawCache(); };
export class Presentoir {
  private p: Presente | null = null; private plateau: Mesh | null = null; private fond: Mesh | null = null; private tour = 0; private penche = 0; private zoom = 1; private libre = true; private t = 0;
  private cadre = { h: 1, l: 1, y: 0.5, neuf: true }; private q0: Quaternion | null = null; private pris = '';
  private cabine: Cabine | null = null; private masque: number | null = null; private virage = 0; /** quelques pas sur place pour voir tomber le tissu */ private marche = 0; private habit = ''; private la: { pied: Vector3; cap: number } | null = null;
  constructor(private ents: EntityViewPlus, private scene: Scene) { this.eteindre(); /* avant les premiers programmes : plus tard, toutes les matières seraient revues */ }
  /** La cabine d'essayage est une pièce close : tant qu'on y est, le monde derrière elle n'est pas dessiné. */
  private isoler(cam: Camera, oui: boolean) { if (oui && this.masque === null) { this.clore(true); this.masque = cam.layerMask; cam.layerMask = CABINE; this.eteindre(); } else if (!oui && this.masque !== null) { this.clore(false); cam.layerMask = this.masque; this.masque = null; } }
  /** Le soleil n'entre jamais dans la cabine : dit une fois pour toutes, car chaque changement fait revoir toutes les matières. */
  private eteindre() { for (const l of this.scene.lights) if (!l.name.startsWith('lampe-') && !(l.excludeWithLayerMask & CABINE)) l.excludeWithLayerMask |= CABINE; } // soleil, phares et lampadaires prenaient la place des lampes du modèle
  /** Pendant un temps calme : le mannequin, la cabine et leurs programmes se préparent, un petit morceau à la fois. Le premier essayage s'ouvre alors tout prêt. */
  async prechauffer(avatar: DonneesHumain, calme: () => Promise<void>) {
    if (this.cabine || this.p) return; const libre = async () => { await calme(); return !this.p; };
    this.eteindre(); if (!await libre()) return; this.ents.setPlayer(ID, avatar, ''); this.ents.batirJoueur(ID); if (!await libre()) return; const c = this.cabine = new Cabine(this.ents.ctx); c.cacher();
    while (await libre() && c.garnir()); for (let i = 0; i < 40 && await libre() && !this.ents.node(ID)?.getChildMeshes().some((m) => m.getTotalVertices() > 200); i++);
    for (const m of [...c.maillages, ...this.ents.node(ID)?.getChildMeshes() ?? []]) { if (!await libre()) return; if (m.name === 'nom' || !m.material || !m.getTotalVertices() || m.isDisposed()) continue; isolerModele(m, CABINE); m.renderingGroupId = 1; m.isPickable = false; try { await m.material.forceCompilationAsync(m); } catch { /* se fera à l'ouverture */ } }
  }
  get actif() { return !!this.p; }
  /** Dans la cabine fermée, rien du monde ne se voit : ni ses ombres, ni ses rétroviseurs ne sont recalculés, et ses milliers d'objets ne sont même plus passés en revue. */
  get clos() { return this.masque !== null; }
  private avantClos: Scene['getActiveMeshCandidates'] | null = null;
  private clore(oui: boolean) {
    const s = this.scene; s.renderTargetsEnabled = !oui; if (!oui) { if (this.avantClos) s.getActiveMeshCandidates = this.avantClos; this.avantClos = null; return; }
    this.avantClos = s.getActiveMeshCandidates; const data: AbstractMesh[] = [], l = { data, length: 0 }; s.getActiveMeshCandidates = () => { let n = 0; for (const m of s.meshes) if (m.layerMask & CABINE) data[n++] = m; data.length = l.length = n; return l; };
  }

  montrer(p: Presente | null) {
    if (!p) { if (this.p?.genre === 'joueur') this.reserver(); else if (this.p) this.ranger(this.p.genre); this.p = null; this.q0 = null; this.pris = ''; this.plateau?.dispose(); this.plateau = null; this.voileT?.dispose(); this.voileT = null; this.fond?.dispose(false, true); this.fond = null; this.ents.studio = null; this.ents.presente = false; this.la = null; if (this.scene.activeCamera) this.isoler(this.scene.activeCamera, false); return; }
    clearTimeout(this.reserve); if (this.p && this.p.genre !== p.genre) { this.ranger(this.p.genre); this.pris = ''; this.plateau?.dispose(); this.plateau = null; /* la cabine le verrait */ }
    if (p.genre === 'joueur' && this.p?.genre === 'joueur' && (p.plan === 'dos') !== (this.p.plan === 'dos')) this.tour += Math.PI;
    if (p.genre === 'joueur' && this.p?.genre === 'joueur' && (p.angle ?? this.p.angle) !== undefined && (p.angle !== this.p.angle || p.plan !== this.p.plan)) { const e = (p.angle ?? (p.plan === 'dos' ? Math.PI : 0) /* sans angle voulu, il revient de face */) + (p.plan === 'visage' ? 0.1 : 0.35) - this.tour; this.vers = this.tour + Math.atan2(Math.sin(e), Math.cos(e)); }
    const nom = p.genre === 'objet' ? p.item.id + p.item.def : p.genre === 'module' ? p.ent.id + p.ent.spec.kind + (p.ent.spec.modele ?? '') : 'joueur', autre = this.pris !== nom; this.p = p;
    if (autre) { this.entree = this.t; this.pris = nom; this.tour = p.genre === 'joueur' ? (p.plan === 'dos' ? 0.35 + Math.PI : p.plan === 'visage' ? 0.1 : 0.35) : 0.7; this.penche = p.genre === 'joueur' ? 0 : 0.2; this.zoom = 1; this.libre = p.genre !== 'joueur'; this.cadre.neuf = true; }
    if (p.genre === 'joueur') { this.ents.setPlayer(ID, p.avatar, ''); const h = p.plan === 'pied' ? JSON.stringify(p.avatar.tenue) : p.avatar.tenue.haut?.id ?? ''; if (p.plan === 'pied' && this.habit && h !== this.habit && !autre) this.marche = 3.2; if (this.habit && h !== this.habit && !autre) this.virage = 1; this.habit = h; }
    else if (p.genre === 'objet') this.ents.setItem({ ...p.item, id: ID, loc: { at: 'monde', p: [0, -500, 0], yaw: 0 } as ItemEnt['loc'] });
    else this.ents.setModule({ ...p.ent, id: ID, tow: null, state: { ...p.ent.state, door: false, deployed: false, lamp: false } });
  }
  /** La cabine et son mannequin restent prêts quelques minutes : la rouvrir ne rebâtit rien. */
  private reserve = 0; private entree = 0;
  private reserver() { this.cabine?.cacher(); this.ents.masquerJoueur(ID); clearTimeout(this.reserve); this.reserve = window.setTimeout(() => this.vider(), 240_000); }
  private vider() { clearTimeout(this.reserve); if (this.p?.genre === 'joueur') return; this.ranger('joueur'); this.cabine?.dispose(); this.cabine = null; }
  private ranger(g: Presente['genre']) { if (g === 'joueur') this.ents.removePlayer(ID); else if (g === 'objet') this.ents.removeItem(ID); else this.ents.removeModule(ID); }
  /** angle demandé par un bouton, rejoint en douceur */ private vers: number | null = null;
  tourner(dx: number, dy: number) { this.libre = false; this.vers = null; this.tour -= dx * 0.009; this.penche = Math.max(-0.5, Math.min(1.1, this.penche + dy * 0.006)); }
  approcher(k: number) { this.zoom = Math.max(0.45, Math.min(1.5, this.zoom * k)); }

  /** Regard mis à l'horizontale pendant la présentation, sans quitter l'endroit où l'on est. */
  oeil<E extends { p: Vec3; q: Pose['q'] }>(e: E, dt: number): E {
    if (!this.p) return e; const q = new Quaternion(...e.q), f = Vector3.Forward().applyRotationQuaternion(q), but = Quaternion.FromEulerAngles(0.05, Math.atan2(f.x, f.z), 0);
    this.q0 = this.q0 ? Quaternion.Slerp(this.q0, but, 1 - Math.exp(-dt * 8)) : q; return { ...e, q: [this.q0.x, this.q0.y, this.q0.z, this.q0.w] };
  }
  /** Mesure du sujet : hauteur et largeur à cadrer, hauteur du centre depuis son pied. */
  private mesure(): [number, number, number] {
    const p = this.p!; if (p.genre === 'joueur') { const h = p.avatar.taille, nu = !p.avatar.tenue.chapeau; return p.plan === 'visage' ? [nu ? 0.4 : 0.52, 0.4, h * (nu ? 0.925 : 0.95)] : p.plan === 'chaussures' ? [0.5, 0.6, 0.18] : p.plan === 'jambes' ? [h * 0.66, 0.8, h * 0.29] : p.plan === 'coiffure' ? [0.6, 0.5, h * 0.925] : p.plan === 'buste' || p.plan === 'dos' ? (nu ? [h * 0.62, 0.8, h * 0.72] : [h * 0.7, 0.8, h * 0.755]) /* le chapeau entier */ : nu ? [h * 1.1, 0.85, h * 0.52] : [h * 1.18, 0.85, h * 0.54]; }
    if (p.genre === 'objet') { const s = itemSize(p.item), d = Math.hypot(s[0], s[2]); return [s[1] * 1.12 + d * 0.35, d * 1.34, s[1] * 0.46]; }
    const s = p.ent.spec; return [s.hei * 1.3 + s.len * 0.16, s.len * 1.24, s.hei * 0.46];
  }
  /** Le modèle ne se voit que devant la caméra de présentation. À rappeler après la mise à jour des entités : une pièce reconstruite revient dans le monde, sous le soleil, le temps d'une image. */
  voiler() { const p = this.p, n = p && this.ents.node(ID); if (n) for (const m of n.getChildMeshes()) { if (m.renderingGroupId !== 1) { m.renderingGroupId = 1; m.isPickable = false; } if (m.name === 'nom') m.layerMask = 0; else if (p?.genre === 'joueur' && m.layerMask) isolerModele(m, CABINE); else if (p?.genre !== 'joueur' && m.layerMask) isolerModele(m, PRESENTE); } }
  /** À appeler une fois la caméra posée, avant la mise à jour des entités. */
  placer(dt: number, cam: Camera) {
    const p = this.p; if (!p) return; const r = document.querySelector('.scene3d')?.getBoundingClientRect(), W = innerWidth, H = innerHeight; if (!r || r.width < 20) return;
    this.t += dt; if (this.vers !== null) { this.tour = doux(this.tour, this.vers, dt, 6); if (Math.abs(this.tour - this.vers) < 0.002) this.vers = null; } if (this.libre) { if (p.genre === 'module' && p.pose) this.tour = 0.7 + Math.sin(this.t * 0.45) * 0.22; else if (p.genre === 'objet') this.tour = 0.6 + Math.sin(this.t * 0.45) * 0.3; /* de trois quarts, façade en vue */ else this.tour += dt * 0.35; }
    const [h, l, y0] = this.mesure(), c = this.cadre, y = p.genre === 'joueur' && !p.assis && this.zoom < 1 && !/chaussures|jambes/.test(p.plan) ? y0 + (p.avatar.taille * 0.93 - y0) * Math.min(1, (1 - this.zoom) / 0.4) /* s'approcher mène aux yeux */ : y0; if (c.neuf) { c.h = h; c.l = l; c.y = y; c.neuf = false; } else { c.h = doux(c.h, h, dt, 6); c.l = doux(c.l, l, dt, 6); c.y = doux(c.y, y, dt, 6); }
    const tv = Math.tan(cam.fov / 2), th = tv * W / H, d = Math.max(0.16, Math.max(c.h / (2 * tv * r.height / H), c.l / (2 * th * r.width / W)) * 1.08 * this.zoom), cx = (r.left + r.right) / W - 1, cy = 1 - (r.top + r.bottom) / H;
    const q = (cam as FreeCamera).rotationQuaternion!, o = cam.position, au = (x: number, yy: number, z: number) => new Vector3(x, yy, z).applyRotationQuaternion(q).addInPlace(o), centre = au(cx * th * d, cy * tv * d, d), f = Vector3.Forward().applyRotationQuaternion(q), cap = Math.atan2(f.x, f.z) + Math.PI + Math.atan(cx * th) /* tourné vers l'œil, même quand il se tient sur le côté */;
    // un personnage reste debout ; un objet se penche vers nous comme dans la main
    const R = p.genre === 'joueur' ? Quaternion.RotationYawPitchRoll(cap + this.tour, 0, 0) : Quaternion.RotationYawPitchRoll(cap - Math.PI, -this.penche, 0).multiply(Quaternion.RotationYawPitchRoll(Math.PI + this.tour, 0, 0)), pied = centre.subtract(new Vector3(0, c.y, 0).applyRotationQuaternion(R)), P: Vec3 = [pied.x, pied.y, pied.z];
    if (p.genre !== 'joueur') this.isoler(cam, false); this.la = { pied, cap };
    // un habit neuf : il se tourne un peu à gauche, puis à droite, comme devant une glace
    this.virage = Math.max(0, this.virage - dt / 2.2); this.marche = Math.max(0, this.marche - dt); const v = 1 - this.virage, geste = this.virage ? Math.sin(v * Math.PI * 2) * 0.55 * Math.sin(v * Math.PI) : 0;
    if (p.genre === 'joueur') this.ents.posePlayer(ID, { p: P, droit: p.plan === 'visage' || p.plan === 'coiffure', sourire: !!p.sourire, yaw: cap + this.tour + (p.plan === 'visage' ? 0 : geste), pitch: p.plan === 'chaussures' ? 0.9 : 0, speed: this.marche && p.plan === 'pied' && !p.assis ? 1.3 : 0, crouch: false, seated: !!p.assis, driver: false, emote: null, ragdoll: null, holding: false, visible: true });
    else if (p.genre === 'module') this.ents.poseModule(ID, { p: P, q: [R.x, R.y, R.z, R.w] }, { ...IMMOBILE, wheelSpin: layoutOf(p.ent.spec).wheels.map(() => 0) });
    else { const n = this.ents.node(ID); if (n) { n.position.copyFrom(pied); (n.rotationQuaternion ??= Quaternion.Identity()).copyFrom(R); } }
    this.ents.presente = true; if (p.genre === 'joueur') { (this.cabine ??= new Cabine(this.ents.ctx)).placer(pied, cap, this.tour, !!p.assis); this.ents.studio = this.cabine.lampes(pied, cap, p.avatar.taille).map((q) => (p.plan === 'visage' || p.plan === 'coiffure' ? { ...q, power: q.power * 0.8 } : q)); } else this.decor(p, pied, R, d, au, cx * th, cy * tv);
    // toujours devant le décor : ni mur, ni volant, ni portière ne passe sur le modèle
    this.voiler(); const n = this.ents.node(ID);
    if (p.genre === 'joueur') { /* on n'entre qu'une fois la pièce et la personne prêtes à se dessiner : sinon, une image vide */ if (this.masque === null) { const l = n?.getChildMeshes().filter((m) => m.name !== 'nom' && m.isEnabled() && m.getTotalVertices() > 0) ?? []; if (l.length && [...this.cabine!.maillages, ...l].every(aJour) || this.t - this.entree > 2.5) this.isoler(cam, true); } return; }
    // trois lampes du jeu, aucune de créée : la principale devant, de trois quarts ; une douce de l'autre côté, qui garde l'ombre lisible la nuit ; un filet derrière, qui détache le contour. Venue du dessus, la lumière brûlait le plateau et laissait la face noire.
    const L = d * 0.95, w = (p.genre === 'module' ? 1.2 : 2.6) * L * L, lampe = (x: number, y: number, z: number, color: Vec3, k: number) => { const a = au(cx * th * d + x * L, cy * tv * d + y * L, d + z * L); return { p: [a.x, a.y, a.z] as Vec3, color, power: w * k, range: Math.max(1.5, L * 5) }; };
    this.ents.studio = [lampe(-0.6, 0.42, -0.85, [1, 0.94, 0.85], 1), lampe(0.8, 0.12, -0.7, [0.86, 0.93, 1], 0.42), lampe(0.45, 0.6, 0.7, [1, 0.86, 0.68], 0.4)];
  }
  private voileT: StandardMaterial['opacityTexture'] = null;
  private decor(p: Presente, pied: Vector3, R: Quaternion, d: number, au: (x: number, y: number, z: number) => Vector3, x: number, y: number) {
    if (!this.plateau) { const m = this.plateau = this.ents.ctx.mats.mesh('plateau-presentoir', [cyl('bois', 1, 1, [0, -0.5, 0], 'y', 64), cyl('laiton', 1.012, 0.35, [0, -0.62, 0], 'y', 64)], { look: (q) => (q === 'bois' ? { c: '#5d4530', r: 0.7 } : null) }); m.renderingGroupId = 1; m.layerMask = PRESENTE; m.receiveShadows = false; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.rotationQuaternion = Quaternion.Identity(); }
    const s = p.genre === 'joueur' ? [0.46, 0.05] : p.genre === 'objet' ? (() => { const z = itemSize(p.item), e = Math.hypot(z[0], z[2]) / 2; return [e * 1.12 + 0.01, Math.max(0.004, e * 0.07)]; })() : [p.ent.spec.len * 0.58, 0.1]; this.plateau.scaling.set(s[0]!, s[1]!, s[0]!); this.plateau.position.copyFrom(pied); this.plateau.rotationQuaternion!.copyFrom(R);
    if (!this.fond) {
      const t = new DynamicTexture('fond-presentoir', { width: 128, height: 128 }, this.scene, false), g = t.getContext() as CanvasRenderingContext2D, k = g.createRadialGradient(64, 60, 4, 64, 64, 64); const voile = (a: number) => `rgba(255,255,255,${this.scene.imageProcessingConfiguration.applyByPostProcess ? 1 - (1 - a) ** 2.2 : a})`; /* en « haut », on mélange avant la mise à l'écran : à opacité égale, une façade sous les phares restait éclatante */ k.addColorStop(0, voile(0.8)); k.addColorStop(0.6, voile(0.93)); k.addColorStop(1, voile(0)); g.clearRect(0, 0, 128, 128); g.fillStyle = k; g.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true;
      const m = new StandardMaterial('fond-presentoir', this.scene); m.disableLighting = true; m.emissiveColor = new Color3(0.012, 0.034, 0.031); m.diffuseColor = m.specularColor = Color3.Black(); m.opacityTexture = t; m.disableDepthWrite = true; m.fogEnabled = false; m.backFaceCulling = false;
      const f = this.fond = CreatePlane('fond-presentoir', { size: 1 }, this.scene); f.material = m; f.renderingGroupId = 1; f.isPickable = false; f.alwaysSelectAsActiveMesh = true; f.alphaIndex = -50; f.rotationQuaternion = Quaternion.Identity();
    }
    const uni = p.genre === 'module' && p.seul, mf = this.fond.material as StandardMaterial; this.voileT ??= mf.opacityTexture; if (uni === !!mf.opacityTexture) { mf.opacityTexture = uni ? null : this.voileT; } mf.emissiveColor.copyFromFloats(...(uni ? [0.13, 0.27, 0.25] : p.genre === 'objet' ? [0.21, 0.36, 0.33] : [0.012, 0.034, 0.031]) as [number, number, number]); // un objet sombre se détache du fond
    const z = d + this.cadre.l + this.cadre.h; this.fond.position.copyFrom(au(x * z, y * z, z)); this.fond.rotationQuaternion!.copyFrom((this.scene.activeCamera as FreeCamera).rotationQuaternion!); const e = z * Math.tan((this.scene.activeCamera as FreeCamera).fov / 2) * 5.2; this.fond.scaling.set(e, e, 1);
  }

  // -------------------------------------------------------------- photos des listes
  private file: { q: Sujet; cadre: Cadre; ok(u: string): void }[] = []; private pose: { v: ItemView | ModuleView; meshes: AbstractMesh[]; t: number; n?: number; seule?: { m: Mesh; c: Vec3; s: Vec3 } | null } | null = null; private rtt: RenderTargetTexture | null = null; private cam: FreeCamera | null = null; private oisif = 0; private lit = false;
  /** `cadre` : le sujet entier, une roue seule, la tête ou le buste. */
  photo(q: Sujet, cadre: Cadre = 'entier'): Promise<string> { return new Promise((ok) => { this.file.push({ q, cadre, ok }); }); }
  /** Modèles gardés d'une photo à l'autre : on n'y change que ce qui diffère, jamais tout le véhicule ni toute la personne. */
  private maquette: { v: ModuleView; id: string } | null = null; private mannequin: { h: Humain | null; pour: object | null; ok: boolean; n: number } | null = null;
  private remiser() { this.bout?.m.dispose(); this.bout = null; this.maquette?.v.dispose(); this.maquette = null; const m = this.mannequin; this.mannequin = null; m?.h?.dispose(); }
  /** Le personnage des photos se tient au pied de l'œil, sur un calque que l'œil ne voit pas : il garde ainsi son détail complet. */
  private poserHumain(f: { q: Sujet; cadre: Cadre }, now: number): AbstractMesh[] | null {
    if (f.q.type !== 'humain') return null; const a = f.q.avatar;
    if (!this.mannequin) { const m = this.mannequin = { h: null as Humain | null, pour: null as object | null, ok: false, n: 0 }; void humainsDe(this.scene, this.ents.ctx.quality).then((u) => u.creer(a, { nom: 'photo' })).then((h) => { if (this.mannequin !== m) { h.dispose(); return; } h.etat.socle = true; m.h = h; h.surMaillages = () => this.cacher(h); this.cacher(h); }, () => { if (this.mannequin === m) this.mannequin = null; this.file.shift()?.ok(''); }); this.debut = now; return null; }
    const m = this.mannequin, h = m.h; if (!h) return null; const o = this.scene.activeCamera!.position, y0 = o.y - 1.1; h.placer(o.x, y0, o.z, 0); h.racine.setEnabled(true);
    if (m.pour !== f) { h.etat.geste = f.q.geste ? GESTES[f.q.geste] ?? null : null; m.pour = f; m.ok = false; m.n = 0; this.debut = now; void h.modifier(a).then(() => { if (m.pour === f) m.ok = true; }); return null; }
    if (m.n === 0) h.exprimer(f.cadre === 'dents' ? SOURIRE : null); if (!f.q.geste) regarderDroit(h); (h as unknown as { cligne: number }).cligne = 9; // sur l'image, les yeux sont ouverts
    this.cacher(h); if (!m.ok || !h.pret() && now - this.debut < 9000) return null; /* tête encore en mouvement : on attend qu'elle regarde devant, sinon le cadre montre un cou */ if (!f.q.geste && m.n > 0) { const v = rotQ(h.sq.q(h.sq.idx.head!), [0, 0, 1]); if ((Math.abs(v[1]) > 0.14 || Math.abs(v[0]) > 0.14) && now - this.debut < 6000) return null; } if (++m.n < 4) { this.fige = now; if (m.n === 1 && f.q.geste === 'boire') h.jouer('boire'); return null; }
    if (f.q.geste && now - this.fige < (TEMPS_GESTE[f.q.geste] ?? 900)) return null; // le geste prend le temps de se poser
    const l = h.maillages.filter((q) => q.isEnabled(false) && q !== h.ombres[0]), trait = TRAITS[f.cadre];
    if (trait) { const g = h.sq.p(h.sq.idx['eye.L']!), r = h.sq.p(h.sq.idx['eye.R']!), [t, dy, dx, dz, k] = trait, d = t / (2 * Math.tan(0.25)), c = this.cam!, x = (g[0] + r[0]) / 2 + dx, y = y0 + (g[1] + r[1]) / 2 + dy, z = (g[2] + r[2]) / 2 + dz; c.position.set(o.x + x + d * k, y, o.z + z + d * Math.sqrt(1 - k * k)); c.setTarget(new Vector3(o.x + x, y, o.z + z)); return this.photogenique(l) || now - this.debut > 11000 ? l : null; }
    if (f.cadre.startsWith('zone-') && !trait) {
      const [z, s] = f.cadre.slice(5).split('_') as [string, 'G' | 'D'], [o1, o2, t, v, bas] = ZONES[z]!, os = (n: string) => h.sq.p(h.sq.idx[`${n}.${s === 'G' ? 'L' : 'R'}`] ?? h.sq.idx[n]!), a = os(o1), b = os(o2), ext = Math.sign(h.sq.p(h.sq.idx[`upperarm01.${s === 'G' ? 'L' : 'R'}`]!)[0]) || 1, d = t / (2 * Math.tan(0.25)), L = Math.hypot(...v), c = this.cam!, P = new Vector3(o.x + (a[0] + b[0]) / 2, y0 + (a[1] + b[1]) / 2 - bas, o.z + (a[2] + b[2]) / 2);
      c.position.set(P.x + ext * v[0] / L * d, P.y + v[1] / L * d, P.z + (s === 'G' && /bras|epaule/.test(z) ? -0.15 /* au repos, ce bras-là tourne son dehors vers l'arrière */ : v[2]) / L * d); c.setTarget(P); return this.photogenique(l) || now - this.debut > 11000 ? l : null;
    }
    const c = this.cam!, e = h.yeuxDebout, [haut, dy] = ({ visage: [0.38, e + 0.005], tete: [0.44, e + 0.005], silhouette: [e * 0.92, e * 0.66], jambes: [e * 0.72, e * 0.31], pieds: [0.5, 0.13], corps: [e * 1.22, e * 0.535], geste: f.q.geste === 'dormir' ? [1.5, 0.2] : f.q.geste === 'panne' ? [e * 0.72, e * 0.3] : f.q.geste === 'danse' ? [e * 1.18, e * 0.56] : [e * 0.86, e * 0.82] } as Partial<Record<Cadre, [number, number]>>)[f.cadre] ?? [0.86, e - 0.36], y = y0 + dy, d = haut / (2 * Math.tan(0.25)); if (f.q.geste === 'dormir') c.position.set(o.x + d * 0.8, y + d * 0.5, o.z + d * 0.35); else { const k = f.cadre === 'visage' ? 0.1 : f.cadre === 'tete' ? 0.2 : 0.42; c.position.set(o.x + d * k, y + d * 0.05, o.z + d * Math.sqrt(1 - k * k)); } c.setTarget(new Vector3(o.x, y, o.z)); return this.photogenique(l) || now - this.debut > 11000 ? l : null;
  }
  private fige = 0;
  /** Un échantillon : la pièce est taillée une fois, photographiée, puis rendue. */
  private bout: { m: Mesh; pour: object; t: number; n: number } | null = null;
  private poserMatiere(f: { q: Sujet }, P: Vec3, now: number): AbstractMesh[] | null {
    if (f.q.type !== 'matiere') return null; const q = f.q;
    if (this.maquette?.id !== q.module.id) { this.maquette?.v.dispose(); const v = new ModuleView(this.ents.ctx, 'photo'); this.maquette = { v, id: q.module.id }; v.set({ ...q.module, id: 'photo', tow: null }); this.debut = now; }
    const v = this.maquette!.v; { const fin = performance.now() + 4; while (performance.now() < fin && v.avancer()); } if (!v.aJour && now - this.debut < 9000) return null;
    if (this.bout?.pour !== f) {
      this.bout?.m.dispose(); const { m, c, s } = v.echantillon(q.ou, q.cle), plat = s[2] < 0.06 && s[0] > 0.7, long = q.ou === 'planche' && s[0] > 0.7, r = long ? 0.52 : Math.hypot(...s) * (plat ? 0.86 : 0.98), d = r / (2 * Math.tan(0.25)), k = this.cam!, ar = q.ou === 'volant' || q.ou === 'planche' ? -1 : 1;
      m.position.set(P[0] - c[0], P[1] - c[1], P[2] - c[2]); m.layerMask = PHOTO; m.isPickable = false; m.computeWorldMatrix(true); this.bout = { m, pour: f, t: now, n: 0 };
      if (long) { const X = P[0] + s[0] * 0.24; k.position.set(X + d * 0.62, P[1] + d * 0.46, P[2] - d * 0.64); k.setTarget(new Vector3(X, P[1], P[2])); return null; }
      if (q.ou === 'porte') k.position.set(P[0] + d * 0.94, P[1] + d * 0.12, P[2] + d * 0.3); else k.position.set(P[0] + d * (plat ? 0.2 : 0.5), P[1] + d * (plat ? 0.14 : 0.36), P[2] + ar * d * (plat ? 0.97 : 0.8)); k.setTarget(new Vector3(...P)); return null;
    }
    const b = this.bout; if (++b.n < 3) return null; return this.photogenique([b.m]) || now - b.t > 6000 ? [b.m] : null;
  }
  /** Prêt pour cet appareil-là : ses effets se compilent à part de ceux de l'écran, et une pièce en retard manquerait sur l'image. */
  private photogenique(l: AbstractMesh[]) { this.rtt!.renderList = l; return this.rtt!.isReadyForRendering(); }
  private debut = 0;
  private cacher(h: Humain) { for (const m of h.maillages) { if (m.layerMask) isolerModele(m, PHOTO); else m.receiveShadows = false; m.isPickable = false; } }
  /** Une photo à la fois, étalée sur plusieurs images. Le matériel est rendu dès que la file est vide. */
  photographier(now: number) {
    const f = this.file[0]; if (this.lit) return; if (!f) { if (this.rtt && now - this.oisif > 4000) { this.rtt.dispose(); this.cam?.dispose(); this.rtt = null; this.cam = null; this.remiser(); } else if (this.mannequin?.h) this.mannequin.h.racine.setEnabled(false); return; } this.oisif = now;
    if (!this.rtt) { const hdr = this.scene.getEngine().getCaps().textureHalfFloatRender; this.rtt = new RenderTargetTexture('photo', 192, this.scene, { generateMipMaps: false, type: hdr ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE }); this.rtt.clearColor = new Color4(0, 0, 0, 0); this.rtt.samples = 4; this.cam = new FreeCamera('photo', Vector3.Zero(), this.scene, false); this.cam.fov = 0.5; this.cam.minZ = 0.02; this.cam.maxZ = 60; this.cam.layerMask = PHOTO; this.cam.inputs.clear(); this.rtt.activeCamera = this.cam; this.rtt.renderList = [];
      // photo carrée quel que soit l'écran : sans cela, la caméra prend les proportions de la fenêtre
      const E = this.scene.getEngine(), inv = E.useReverseDepthBuffer, M = new Matrix(); (this.scene.useRightHandedSystem ? Matrix.PerspectiveFovRHToRef : Matrix.PerspectiveFovLHToRef)(0.5, 1, inv ? 60 : 0.02, inv ? 0.02 : 60, M, true, E.isNDCHalfZRange, 0, inv); this.cam.freezeProjectionMatrix(M); }
    if (f.q.type === 'humain') { const l = this.poserHumain(f, now); if (l) this.tirer(l, f); return; }
    const o = this.scene.activeCamera!.position, P: Vec3 = [o.x, o.y + 300, o.z]; if (f.q.type === 'matiere') { const l = this.poserMatiere(f, P, now); if (l) this.tirer(l, f, () => { this.bout?.m.dispose(); this.bout = null; }); return; }
    const garde = f.cadre !== 'entier';
    if (!this.pose) {
      let v: ItemView | ModuleView, h: number, l: number;
      if (f.q.type === 'item') { const s = itemSize(f.q), i = v = new ItemView(this.ents.ctx, 'photo'); i.set({ ...f.q, id: 'photo', loc: { at: 'monde', p: P, yaw: 0 } as ItemEnt['loc'] }, null); i.tick(1, 1, 1); h = s[1]; l = Math.hypot(s[0], s[2]); }
      else { if (garde && this.maquette && this.maquette.id !== f.q.id) { this.maquette.v.dispose(); this.maquette = null; } const m = v = garde && this.maquette ? this.maquette.v : new ModuleView(this.ents.ctx, 'photo'); if (garde) this.maquette = { v: m, id: f.q.id }; m.set({ ...f.q, id: 'photo', tow: null }); m.soigner(); m.poser({ p: P, q: [0, 0, 0, 1] }, { ...IMMOBILE, wheelSpin: layoutOf(f.q.spec).wheels.map(() => 0) }); h = f.q.spec.hei; l = f.q.spec.len * 0.86 + 0.5; }
      
      const auto = f.q.type === 'module', d = Math.max(h, l) * (auto ? 0.98 : 1.08) / (2 * Math.tan(0.25)), c = this.cam!; c.position.set(P[0] + d * (auto ? 0.8 : 0.62), P[1] + h * 0.5 + d * (auto ? 0.2 : 0.3), P[2] + d * (auto ? 0.55 : 0.74)); c.setTarget(new Vector3(P[0], P[1] + h * 0.48, P[2])); this.rtt.renderList = []; this.pose = { v, meshes: this.eclairer(v), t: now }; return;
    }
    const p = this.pose; if (p.v instanceof ModuleView) { const fin = performance.now() + 4; while (performance.now() < fin && p.v.avancer()); } const charge = p.v instanceof ItemView ? p.v.pret : p.v.aJour; if (!charge && now - p.t < 9000) return; // le modèle arrive encore du réseau
    if (garde && (p.n = (p.n ?? 0) + 1) < 5) { this.eclairer(p.v); return; } // la livrée neuve finit d'arriver sur la carte
    p.meshes = this.eclairer(p.v);
    // la roue seule, vue de trois quarts comme sur un étal
    if (f.cadre === 'roue' && p.v instanceof ModuleView) { const w = p.v.roueSeule(); if (w) { p.meshes = [w.m]; const s = Math.sign(w.p[0]) || 1, d = w.r * 2.3 / (2 * Math.tan(0.25)), x = P0(p.v), c = this.cam!; w.m.computeWorldMatrix(true); c.position.set(x[0] + w.p[0] + s * d * 0.84, x[1] + w.p[1] + d * 0.16, x[2] + w.p[2] + d * 0.5); c.setTarget(new Vector3(x[0] + w.p[0], x[1] + w.p[1], x[2] + w.p[2])); } }
    // une pièce sur le véhicule, vue du même angle qu'à l'atelier
    if (f.cadre.startsWith('piece-') && f.q.type === 'module' && p.v instanceof ModuleView) { const q = f.cadre.slice(6) as Vise, k = viser(q, f.q.spec), x = P0(p.v), c = this.cam!; if (k) { const s = /G$/.test(q) ? -1 : 1, d = k.r * 1.25, cx = /^(aile|porte|roues|siege|phares)/.test(q) ? s * f.q.spec.wid / 2 : 0; c.position.set(x[0] + cx + s * Math.sin(k.a) * d, x[1] + k.y + k.up, x[2] + k.z + Math.cos(k.a) * d); c.setTarget(new Vector3(x[0] + cx, x[1] + k.y, x[2] + k.z)); } }
    // une pièce de carrosserie seule : de trois quarts, un peu de dessus, elle remplit l'image
    if (f.cadre.startsWith('seule-') && p.v instanceof ModuleView) {
      const place = f.cadre.slice(6) as PlaceCarrosserie, s = p.seule ??= p.v.pieceSeule(place); if (s) { const x = P0(p.v), y = x[1] + 40, c = this.cam!, d = (place === 'phares' ? Math.hypot(...s.s) * 0.98 : Math.max(s.s[0], s.s[2]) * (place === 'galerie' ? 1.08 : 0.94)) / (2 * Math.tan(0.25)); s.m.position.set(x[0] - s.c[0], y - s.c[1], x[2] - s.c[2]); s.m.layerMask = PHOTO; s.m.isPickable = false; s.m.computeWorldMatrix(true); p.meshes = [s.m]; const [a, b] = place === 'galerie' ? [0.62, 0.5] : place === 'phares' ? [0.5, 0.18] : [0.55, 0.3]; c.position.set(x[0] + d * Math.sin(a!) * Math.cos(b!), y + d * Math.sin(b!), x[2] + d * Math.cos(a!) * Math.cos(b!)); c.setTarget(new Vector3(x[0], y, x[2])); }
    }
    if (f.cadre.startsWith('seule-') ? p.seule : (f.cadre === 'entier' || f.cadre === 'livree') && f.q.type === 'module') this.ajuster(p.meshes);
    if (!this.photogenique(p.meshes) && now - p.t < 11000) return;
    this.pose = null; this.tirer(p.meshes, f, () => { p.seule?.m.dispose(); if (!garde) p.v.dispose(); });
  }
  /** Recule ou avance l'appareil, sans le tourner, pour que tout le sujet tienne juste dans l'image avec une petite marge. */
  private ajuster(l: AbstractMesh[], marge = 0.93) {
    const c = this.cam!, t = Math.tan(0.25) * marge; c.getViewMatrix(true); const r = c.getDirection(Vector3.Right()), u = c.getDirection(Vector3.Up()), f = c.getDirection(Vector3.Forward()); let a = -1e9, b = 1e9, g = -1e9, h = 1e9;
    for (const m of l) if (m.name !== 'nom' && m.isEnabled() && m.isVisible && m.getTotalVertices()) for (const q of m.getBoundingInfo().boundingBox.vectorsWorld) { const x = Vector3.Dot(q, r), y = Vector3.Dot(q, u), z = Vector3.Dot(q, f) * t; a = Math.max(a, x - z); b = Math.min(b, x + z); g = Math.max(g, y - z); h = Math.min(h, y + z); }
    if (a < -1e8) return; c.position.copyFrom(r.scale((a + b) / 2).add(u.scale((g + h) / 2)).add(f.scale(Math.min(b - a, h - g) / (2 * t)))); c.getViewMatrix(true);
  }
  /** Le temps d'une photo, le soleil et une lampe du jeu deviennent un éclairage de studio, toujours le même : la nuit, la lune éclairait de dos et un visage devenait une silhouette. Seules des valeurs changent, aucun programme.
   *  Une personne n'a que ces deux lumières, ni ciel ni lampes voisines : à midi, à minuit, en « bas » ou en « haut », la même lumière, donc la même exposition et la même peau. */
  private studioPhoto(humain = false): () => void {
    const S = this.scene, c = this.cam!, s = S.lights.find((q) => q.name === 'soleil') as DirectionalLight | undefined, p = S.lights.find((q) => q.name === 'lampe-0') as PointLight | undefined; if (!s || !p) return () => {};
    c.getViewMatrix(true); const f = c.getDirection(Vector3.Forward()), r = c.getDirection(Vector3.Right()), av = { d: s.direction.clone(), c: s.diffuse.clone(), k: s.specular.clone(), p: p.position.clone(), q: p.diffuse.clone(), z: p.specular.clone(), g: p.range, ciel: S.environmentIntensity, l: S.lights.map((q) => q.intensity) }, L = Vector3.Distance(c.position, c.getTarget()), I = S.imageProcessingConfiguration, ex = humain && I.applyByPostProcess ? 1 /* la photo sort alors sans exposition */ : 1 / Math.max(0.05, I.exposure) /* l'œil s'ouvre la nuit : sans cela, la photo brûlerait */;
    if (humain) { S.environmentIntensity = 0; for (const q of S.lights) q.intensity = 0; }
    s.direction.copyFrom(f.scale(0.72).add(r.scale(0.5)).add(new Vector3(0, -0.5, 0)).normalize()); s.diffuse.set(1, 0.96, 0.9); s.specular.set(1, 0.96, 0.9); s.intensity = 2.4 * ex;
    p.position.copyFrom(c.position.add(r.scale(L * 0.8))); p.diffuse.set(0.9, 0.95, 1); p.specular.set(0.3, 0.32, 0.34); p.intensity = (humain ? 1.5 : 1.1) * L * L * ex; p.range = L * 8;
    return () => { s.direction.copyFrom(av.d); s.diffuse.copyFrom(av.c); s.specular.copyFrom(av.k); p.position.copyFrom(av.p); p.diffuse.copyFrom(av.q); p.specular.copyFrom(av.z); p.range = av.g; S.environmentIntensity = av.ciel; S.lights.forEach((q, i) => { q.intensity = av.l[i]!; }); };
  }
  private tirer(l: AbstractMesh[], f: { q: Sujet; cadre: Cadre; ok(u: string): void }, apres?: () => void) {
    const rtt = this.rtt!; rtt.renderList = l; const rendre = this.studioPhoto(f.q.type === 'humain'); rtt.render(); rendre(); this.lit = true; const lineaire = this.scene.imageProcessingConfiguration.applyByPostProcess, finir = (u: string) => { this.lit = false; this.file.shift(); f.ok(u); };
    apres?.(); rtt.renderList = []; const lu = rtt.readPixels(); if (!lu) { finir(''); return; } lu.then((d) => finir(this.developper(d, lineaire, f)), () => finir(''));
  }
  /** Les pièces du sujet, isolées du monde : rien d'autre ne les voit ni ne les ombre. */
  private eclairer(v: ItemView | ModuleView) { v.root.setEnabled(true) /* le studio est loin du joueur : l'objet s'y croit hors de vue */; const l = v.root.getChildMeshes(); for (const m of l) { isolerModele(m, PHOTO); this.ents.ctx.shadows?.removeShadowCaster(m, false); m.computeWorldMatrix(true); const k = metaOf(m).hab; if (k) k.amb = 1; } return l; }
  /** Exposition calée sur le sujet : la photo reste lisible de jour comme de nuit. */
  private developper(d: ArrayBufferView, lineaire: boolean, f: { q: Sujet; cadre: Cadre }): string {
    // le noir reste noir : une matière sombre ne remonte pas au gris clair ; un visage s'expose sur la peau, pas sur la chemise
    const c0 = f.q.type === 'matiere' && f.q.cle ? (GARNITURES as Record<string, { couleurs: readonly string[] }>)[f.q.cle] ?? (REVETEMENTS as Record<string, { couleurs: readonly string[] }>)[f.q.cle] : null, clair = c0 ? Math.max(f.q.type === 'matiere' && f.q.ou === 'planche' ? 0.5 : f.q.type === 'matiere' && f.q.ou === 'porte' ? 0.36 : 0.2, Math.min(1, Math.max(...c0.couleurs.map((h) => { const q = Color3.FromHexString(h).toLinearSpace(); return q.r * 0.3 + q.g * 0.59 + q.b * 0.11; })) * 1.7)) : 1, rang = f.cadre === 'tete' || f.cadre === 'visage' || TRAITS[f.cadre] || f.cadre.startsWith('zone-') ? 0.72 : 0.93;
    const N = 192, a = d as unknown as ArrayLike<number>, demi = d instanceof Uint16Array, octet = d instanceof Uint8Array, v = (i: number) => { const x = a[i]!; if (octet) return x / 255; if (!demi) return x; const e = (x >> 10) & 31, m = x & 1023, s = x & 32768 ? -1 : 1; return s * (e === 0 ? m * 2 ** -24 : e === 31 ? 1e3 : (1 + m / 1024) * 2 ** (e - 15)); };
    const lum: number[] = []; for (let i = 0; i < N * N * 4; i += 28) if (v(i + 3) > 0.5) lum.push(v(i) * 0.3 + v(i + 1) * 0.59 + v(i + 2) * 0.11); if (lum.length < 12) return ''; lum.sort((x, y) => x - y);
    const but = (lineaire ? 0.62 : 0.8) * clair * (f.cadre === 'tete' || f.cadre === 'visage' || TRAITS[f.cadre] || f.cadre.startsWith('zone-') ? 0.62 * (f.q.type === 'humain' ? 1 - 0.55 * f.q.avatar.peau.teint : 1) /* une peau foncée reste foncée */ : 1), doux = f.q.type === 'humain' && rang === 0.72, haut = TRAITS[f.cadre] || f.cadre.startsWith('zone-') ? 0.26 : 0.5 /* de près, le soleil ne raye pas la peau */, k = f.q.type === 'humain' ? POSE[lineaire ? 'brut' : 'ecran'] : Math.min(400, but / Math.max(1e-4, lum[Math.floor(lum.length * rang)]!)), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, im = g.createImageData(N, N), ton = (x: number) => { const z = Math.max(0, x * k), y = doux && z > 0.5 ? 0.5 + haut * (1 - Math.exp((0.5 - z) / haut)) : z; /* reflets adoucis */ return 255 * (lineaire ? Math.pow(Math.min(1, y * (1 + y * 0.12) / (1 + y * 0.45)), 1 / 2.2) : f.q.type === 'humain' ? Math.min(1, COMME_HAUT(Math.max(0, x * k))) : Math.min(1, y)); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = ((N - 1 - y) * N + x) * 4, o = (y * N + x) * 4; im.data[o] = ton(v(i)); im.data[o + 1] = ton(v(i + 1)); im.data[o + 2] = ton(v(i + 2)); im.data[o + 3] = Math.min(255, Math.max(0, v(i + 3) * 255)); }
    g.putImageData(im, 0, 0); return c.toDataURL('image/webp', 0.9);
  }
  /** Ce que désigne un point de l'écran sur le personnage : la partie du corps, et son cadre à souligner. */
  toucher(x: number, y: number, cam: Camera): Touche | null {
    const p = this.p, l = this.la; if (!p || p.genre !== 'joueur' || !l) return null; const q = (cam as FreeCamera).rotationQuaternion!, tv = Math.tan(cam.fov / 2), th = tv * innerWidth / innerHeight, r = new Vector3((2 * x / innerWidth - 1) * th, (1 - 2 * y / innerHeight) * tv, 1).applyRotationQuaternion(q), n = new Vector3(Math.sin(l.cap), 0, Math.cos(l.cap)), k = Vector3.Dot(r, n); if (Math.abs(k) < 1e-4) return null;
    const t = Vector3.Dot(l.pied.subtract(cam.position), n) / k; if (t <= 0) return null; const h = cam.position.add(r.scale(t)).subtract(l.pied), lat = Math.abs(h.x * n.z - h.z * n.x), u = h.y / p.avatar.taille;
    for (const [zone, bas, haut, w] of [['cheveux', 0.945, 1.06, 0.15], ['visage', 0.83, 0.945, 0.12], ['haut', 0.5, 0.83, 0.3], ['bas', 0.09, 0.5, 0.22], ['chaussures', -0.02, 0.09, 0.22]] as const) if (u >= bas && u < haut && lat < w + 0.06) {
      const dr = new Vector3(n.z, 0, -n.x), coin = (s: number, v: number) => versEcran(cam, l.pied.add(dr.scale(s * w)).add(new Vector3(0, v * p.avatar.taille, 0))), a = coin(-1, haut), b = coin(1, bas); if (!a || !b) return null; return { zone, x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), l: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) };
    } return null;
  }
  dispose() { this.montrer(null); this.vider(); this.remiser(); this.rtt?.dispose(); this.cam?.dispose(); }
}
