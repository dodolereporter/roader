/**
 * Sherlock, la mascotte de SherlockOS (tous droits réservés à son auteur) : cachettes, puis objet que son découvreur pose où il veut.
 * Chargé à la demande, une seule instance animée à la fois, animation coupée au-delà de 6 m et en qualité basse.
 */
import '@babylonjs/core/Bones/index.js';
import { Bone } from '@babylonjs/core/Bones/bone.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Skeleton } from '@babylonjs/core/Bones/skeleton.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import type { Mesh, PBRMaterial, Scene } from '@babylonjs/core';
import type { ItemEnt, Tenue, Vec3 } from '@roader/content';
import type { Pick, Quality } from '../api.ts';
import { box, clamp, cyl, lerp, merge, orient, tube, type Grp } from './geo.ts';
import { materialsOf, metaOf, T, type Hab, type Look } from './matieres.ts';
import { loadGlb, type Glb } from './models.ts';

export type Humeur = 'repos' | 'alerte' | 'inquiet' | 'dort' | 'enquete' | 'reussite' | 'salut';
const BASE = `${import.meta.env?.BASE_URL ?? '/'}models/sherlock/`, HAUT = 3.34;

interface Track { node: number; path: 't' | 'r' | 's'; time: Float32Array; val: Float32Array; n: number; step: boolean }
interface Clip { dur: number; tracks: Track[] }
interface Pose { t: Vec3; r: [number, number, number, number]; s: Vec3 }
interface Model { glb: Glb; /** tricot de l'écharpe */ tricot: Blob | null; /** ombrage peint par sommet */ ombre: number[]; groups: Grp[]; idx: number[]; wgt: number[]; looks: Record<string, Partial<Look>>; clips: Map<string, Clip>; rest: Pose[] }
const models = new Map<string, Promise<Model | null>>();
const hex = (f?: number[]) => '#' + (f ?? [0.8, 0.8, 0.8]).slice(0, 3).map((v) => Math.round(clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, '0')).join('');

async function load(file: string): Promise<Model | null> {
  const glb = await loadGlb(BASE + file); if (!glb) return null; const j = glb.json, rig = j.nodes.find((n) => n.mesh !== undefined)!, looks: Model['looks'] = {}, ombre: number[] = [], raw: Grp[] = [], sk: { i: number[]; w: number[] }[] = [];
  let tricot: Blob | null = null; for (const p of j.meshes[rig.mesh!]!.primitives) {
    const m = j.materials?.[p.material ?? 0], name = m?.name ?? 'plastique', q = m?.pbrMetallicRoughness; looks[name] = { c: hex(q?.baseColorFactor), r: Math.max(0.25, q?.roughnessFactor ?? 0.6), m: q?.metallicFactor ?? 0, t: q?.baseColorTexture ? T.livree : 0, e: 0 }; if (q?.baseColorTexture) { const s = (j as unknown as { textures: { source: number }[] }).textures[q.baseColorTexture.index]; tricot ??= s ? glb.image(s.source) : null; }
    raw.push(orient({ mat: name, pos: [...glb.read(p.attributes.POSITION!)], nor: [...glb.read(p.attributes.NORMAL!)], uv: p.attributes.TEXCOORD_0 === undefined ? [] : [...glb.read(p.attributes.TEXCOORD_0)], idx: [...glb.read(p.indices!)] })); { const k = p.attributes.COLOR_0, a = k === undefined ? null : glb.read(k), w = k === undefined ? 4 : j.accessors[k]!.type === 'VEC3' ? 3 : 4; for (let i = 0; i < raw[raw.length - 1]!.pos.length / 3; i++) ombre.push(a ? a[i * w]! : 1); } sk.push({ i: [...glb.read(p.attributes.JOINTS_0!)], w: [...glb.read(p.attributes.WEIGHTS_0!)] });
  }
  const clips = new Map<string, Clip>();
  for (const a of j.animations ?? []) {
    const tracks: Track[] = []; let dur = 0;
    for (const c of a.channels) { const s = a.samplers[c.sampler]!, path = c.target.path === 'translation' ? 't' : c.target.path === 'rotation' ? 'r' : c.target.path === 'scale' ? 's' : null; if (!path) continue; let val = glb.read(s.output); const n = path === 'r' ? 4 : 3, time = glb.read(s.input);
      if (s.interpolation === 'CUBICSPLINE') { const v = new Float32Array(time.length * n); for (let k = 0; k < time.length; k++) v.set(val.subarray((k * 3 + 1) * n, (k * 3 + 2) * n), k * n); val = v; }
      dur = Math.max(dur, time[time.length - 1]!); tracks.push({ node: c.target.node, path, time, val, n, step: s.interpolation === 'STEP' }); }
    clips.set(a.name, { dur, tracks });
  }
  return { glb, tricot, ombre, groups: raw, idx: sk.flatMap((s) => s.i), wgt: sk.flatMap((s) => s.w), looks, clips, rest: j.nodes.map((n) => ({ t: (n.translation ?? [0, 0, 0]) as Vec3, r: (n.rotation ?? [0, 0, 0, 1]) as Pose['r'], s: (n.scale ?? [1, 1, 1]) as Vec3 })) };
}
/** Boucles d'humeur : entrée, boucle, sortie quand le modèle les propose. */
const LOOP: Partial<Record<Humeur, true>> = { repos: true, inquiet: true, dort: true, enquete: true };
let actif: Sherlock | null = null;

export class Sherlock {
  readonly root: TransformNode; readonly mesh: Mesh; private nodes: TransformNode[] = []; private queue: { clip: string; loop: boolean }[] = []; private clip = 'repos'; private loop = true; private t = 0; private fade = 1; private from: Pose[]; private now: Pose[]; private mood_: Humeur = 'repos';
  private tilt = 0; private nod = 0; private turn = 0; private wantTurn = 0; private idle = 6; private frozen = false; private skel: Skeleton; private laine: Texture | null = null; private peau: PBRMaterial | null = null; priorite = 0;
  private constructor(private scene: Scene, private m: Model, public readonly hiver: boolean, name: string) {
    const mats = materialsOf(scene), g = merge(m.groups.map((q) => q)); this.root = new TransformNode(name, scene); const flip = new TransformNode(name + '-repere', scene), k = 0.2 / HAUT; flip.parent = this.root; flip.scaling.set(k, k, -k);
    if (m.tricot) { const u = URL.createObjectURL(m.tricot); this.laine = new Texture(u, scene, { noMipmap: false, invertY: false, onLoad: () => URL.revokeObjectURL(u) }); this.peau = mats.make(name + '-tricot', this.laine); }
    this.mesh = mats.mesh(name + '-corps', g, { look: (n) => m.looks[n] ?? null, ...(this.peau ? { mat: this.peau, uv: (q: Grp, i: number): [number, number] => [q.uv[i * 2] ?? 0, q.uv[i * 2 + 1] ?? 0] } : {}) }); const teinte = this.mesh.getVerticesData('aTeinte'); if (teinte && teinte.length === m.ombre.length * 4) { const t = Array.from(teinte); m.ombre.forEach((o, i) => { for (let k = 0; k < 3; k++) t[i * 4 + k] = t[i * 4 + k]! * o; }); this.mesh.setVerticesData('aTeinte', t, false, 4); } this.mesh.parent = flip; this.mesh.setVerticesData('matricesIndices', m.idx, false, 4); this.mesh.setVerticesData('matricesWeights', m.wgt, false, 4); this.mesh.numBoneInfluencers = 4; metaOf(this.mesh).hab!.dust = 0;
    this.mesh.alwaysSelectAsActiveMesh = false; const j = m.glb.json; this.now = m.rest.map((p) => ({ t: [...p.t], r: [...p.r], s: [...p.s] })); this.from = m.rest.map((p) => ({ t: [...p.t], r: [...p.r], s: [...p.s] }));
    j.nodes.forEach((n, i) => { const o = new TransformNode(`${name}-${n.name ?? i}`, scene); o.rotationQuaternion = Quaternion.Identity(); o.parent = flip; this.nodes.push(o); }); j.nodes.forEach((n, i) => n.children?.forEach((c) => { this.nodes[c]!.parent = this.nodes[i]!; }));
    const skin = j.skins![0]!, ibm = m.glb.read(skin.inverseBindMatrices), sk = this.skel = new Skeleton(name + '-os', name, scene), bones = new Map<number, Bone>(), up = new Map<number, number>(); j.nodes.forEach((n, i) => n.children?.forEach((c) => up.set(c, i)));
    const make = (i: number): Bone | null => {
      const at = skin.joints.indexOf(i); if (at < 0) return null; const had = bones.get(i); if (had) return had; const p = up.get(i), par = p === undefined ? null : make(p), b = new Bone(j.nodes[i]!.name ?? `os${i}`, sk, par, Matrix.Identity(), null, null, at); bones.set(i, b);
      const inv = Matrix.FromArray(ibm, at * 16), base = Matrix.Invert(inv); if (par) base.multiplyToRef(par.getAbsoluteInverseBindMatrix(), base); b.updateMatrix(base, false, false); b._updateAbsoluteBindMatrices(undefined, false); b.linkTransformNode(this.nodes[i]!); return b;
    }; skin.joints.forEach((i) => make(i)); this.mesh.skeleton = sk; this.sample('repos', 0, this.now); this.write();
  }
  /** Charge la tenue voulue ; null si le fichier manque, le jeu continue sans lui. */
  static async create(scene: Scene, hiver: boolean, name = 'sherlock'): Promise<Sherlock | null> { const f = hiver ? 'sherlock-hiver.glb' : 'sherlock.glb'; let p = models.get(f); if (!p) models.set(f, p = load(f).catch(() => null)); const m = await p; return m && !scene.isDisposed ? new Sherlock(scene, m, hiver, name) : null; }
  get humeur() { return this.mood_; }
  get hab(): Hab { return metaOf(this.mesh).hab!; }
  /** Pose dans le monde, ou dans le repère d'un parent. Par défaut il regarde vers -z : le conducteur, s'il est sur la planche. */
  poser(p: Vec3, yaw = 0, parent: TransformNode | null = null) { this.root.parent = parent; this.root.position.set(...p); this.root.rotation.y = yaw; return this; }
  viser(p: Pick | null) { const m = metaOf(this.mesh); if (p) m.pick = p; else delete m.pick; this.mesh.isPickable = !!p; return this; }
  montrer(on: boolean) { this.root.setEnabled(on); }
  /** Change d'humeur ; les gestes brefs (alerte, réussite, salut) reviennent d'eux-mêmes à la précédente boucle. */
  mood(h: Humeur) {
    const gest = !LOOP[h]; if (h === this.mood_ && !gest) return; if (gest && this.clip === h && this.t < 0.6) return; const has = (c: string) => this.m.clips.has(c), out = !gest && this.mood_ !== 'repos' && has(this.mood_ + '_sortie') ? [{ clip: this.mood_ + '_sortie', loop: false }] : [];
    if (gest) this.queue = [{ clip: h, loop: false }, { clip: this.mood_, loop: true }]; else { this.queue = [...out, ...(has(h + '_entree') ? [{ clip: h + '_entree', loop: false }] : []), { clip: h, loop: true }]; this.mood_ = h; }
    this.next();
  }
  private next() { const q = this.queue.shift(); if (!q) return; for (let i = 0; i < this.now.length; i++) { const a = this.from[i]!, b = this.now[i]!; for (let k = 0; k < 3; k++) { a.t[k] = b.t[k]!; a.s[k] = b.s[k]!; } for (let k = 0; k < 4; k++) a.r[k] = b.r[k]!; } this.clip = q.clip; this.loop = q.loop; this.t = 0; this.fade = 0; }
  /** Inclinaison dans les virages (rad) et bascule au freinage (rad), lissées. */
  pencher(cote: number, avant: number) { this.tilt = cote; this.nod = avant; }
  /** Cap du regard, relatif à sa pose. */
  regarder(yaw: number) { this.wantTurn = clamp(yaw, -1.2, 1.2); }
  private sample(name: string, t: number, out: Pose[]) {
    const c = this.m.clips.get(name); for (let i = 0; i < out.length; i++) { const r = this.m.rest[i]!, o = out[i]!; for (let k = 0; k < 3; k++) { o.t[k] = r.t[k]!; o.s[k] = r.s[k]!; } for (let k = 0; k < 4; k++) o.r[k] = r.r[k]!; } if (!c) return;
    for (const q of c.tracks) {
      let a = 0, b = q.time.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q.time[m]! <= t) a = m; else b = m; } const d = q.time[b]! - q.time[a]!, u = q.step ? 0 : d > 1e-6 ? clamp((t - q.time[a]!) / d) : 0, o = out[q.node]![q.path] as number[]; let s = 1;
      if (q.n === 4) { let dot = 0; for (let k = 0; k < 4; k++) dot += q.val[a * 4 + k]! * q.val[b * 4 + k]!; s = dot < 0 ? -1 : 1; }
      for (let k = 0; k < q.n; k++) o[k] = q.val[a * q.n + k]! * (1 - u) + q.val[b * q.n + k]! * u * s;
    }
  }
  private write() { for (let i = 0; i < this.nodes.length; i++) { const n = this.nodes[i]!, p = this.now[i]!; n.position.set(p.t[0], p.t[1], p.t[2]); n.rotationQuaternion!.set(p.r[0], p.r[1], p.r[2], p.r[3]).normalize(); n.scaling.set(p.s[0], p.s[1], p.s[2]); } this.skel.prepare(true); }
  update(dt: number, dist: number, q: Quality) {
    if (!this.root.isEnabled()) { if (actif === this) actif = null; return; } this.root.rotation.z += (this.tilt - this.root.rotation.z) * (1 - Math.exp(-dt * 7)); this.root.rotation.x += (this.nod - this.root.rotation.x) * (1 - Math.exp(-dt * 10));
    if (dist < 6 && q !== 'bas' && (!actif || actif === this || this.priorite > actif.priorite)) actif = this; else if (actif === this) actif = null;
    if (actif !== this) { if (!this.frozen) { this.frozen = true; this.sample(this.mood_, 0, this.now); this.write(); } return; } this.frozen = false;
    const c = this.m.clips.get(this.clip), dur = Math.max(0.05, c?.dur ?? 1); this.t += dt; this.fade = Math.min(1, this.fade + dt / 0.22);
    if (this.t >= dur) { if (this.queue.length) this.next(); else if (this.loop) this.t %= dur; else this.t = dur; }
    if (this.clip === 'repos' && this.mood_ === 'repos' && !this.queue.length && (this.idle -= dt) < 0) { this.idle = 5 + Math.random() * 8; this.queue = [{ clip: ['repos_variante_1', 'repos_variante_2', 'cligne'][Math.floor(Math.random() * 3)]!, loop: false }, { clip: 'repos', loop: true }]; this.next(); }
    this.sample(this.clip, Math.min(this.t, dur), this.now);
    if (this.fade < 1) { const u = this.fade * this.fade * (3 - 2 * this.fade); for (let i = 0; i < this.now.length; i++) { const a = this.from[i]!, b = this.now[i]!; for (let k = 0; k < 3; k++) { b.t[k] = lerp(a.t[k]!, b.t[k]!, u); b.s[k] = lerp(a.s[k]!, b.s[k]!, u); } const d = a.r[0] * b.r[0] + a.r[1] * b.r[1] + a.r[2] * b.r[2] + a.r[3] * b.r[3] < 0 ? -1 : 1; for (let k = 0; k < 4; k++) b.r[k] = lerp(a.r[k]! * d, b.r[k]!, u); } }
    this.turn += (this.wantTurn - this.turn) * (1 - Math.exp(-dt * 4)); this.write(); const h = this.nodes[this.m.glb.json.nodes.findIndex((n) => n.name === 'head')]; if (h && Math.abs(this.turn) > 0.01) { h.rotationQuaternion!.multiplyInPlace(Quaternion.RotationAxis(Vector3.UpReadOnly, -this.turn)); this.skel.prepare(true); }
  }
  dispose() { if (actif === this) actif = null; this.mesh.dispose(); if (this.peau) materialsOf(this.scene).drop(this.peau); this.laine?.dispose(); this.skel.dispose(); this.root.dispose(); }
}

export interface Route { speed: number; accel: number; steer: number; pente: number; eye: Vec3; quality: Quality; indice?: boolean }
/** Petit bagage posé contre lui : le modèle de Sherlock, lui, ne change jamais. Repère de l'objet, face vers +z. */
const BAGAGE: Partial<Record<Tenue, () => Grp[]>> = {
  valise: () => [box('cuir_valise', [0.03, 0.055, 0.078], [0.088, 0.03, 0.012], 0.005), box('laiton', [0.032, 0.007, 0.012], [0.088, 0.044, 0.046], 0.002), box('noir', [0.031, 0.056, 0.006], [0.088, 0.03, -0.008], 0.001), tube('noir', [[0.088, 0.057, -0.002], [0.088, 0.068, 0.002], [0.088, 0.068, 0.022], [0.088, 0.057, 0.026]], 0.0028, 6)],
  // lanterne-tempête : socle et chapeau vert bouteille, verre allumé bien dégagé, grande anse
  lanterne: () => { const x = 0.096, z = 0.02; return [cyl('tempete', 0.021, 0.013, [x, 0.0065, z], 'y', 18, 0.018), cyl('lampe', 0.0145, 0.044, [x, 0.035, z], 'y', 16), ...[0, 1, 2, 3].map((k) => cyl('tempete', 0.0019, 0.046, [x + 0.0185 * Math.cos(k * Math.PI / 2 + 0.78), 0.035, z + 0.0185 * Math.sin(k * Math.PI / 2 + 0.78)], 'y', 6)), cyl('tempete', 0.021, 0.012, [x, 0.063, z], 'y', 18, 0.009), cyl('tempete', 0.007, 0.007, [x, 0.072, z], 'y', 12), tube('noir', [[x, 0.058, z - 0.021], [x, 0.08, z - 0.022], [x, 0.096, z - 0.012], [x, 0.1, z], [x, 0.096, z + 0.012], [x, 0.08, z + 0.022], [x, 0.058, z + 0.021]], 0.0016, 6)]; },
  // parapluie fermé, bleu nuit : toile plissée autour de ses baleines, lien clair, crosse de bois
  parapluie: () => { const x = 0.092, z = 0.004; return [cyl('bois', 0.0028, 0.15, [x, 0.083, z], 'y', 8), cyl('toile_nuit', 0.0035, 0.1, [x, 0.07, z], 'y', 14, 0.0085), ...Array.from({ length: 8 }, (_, k) => { const c = Math.cos(k * Math.PI / 4), q = Math.sin(k * Math.PI / 4); return tube('toile_nuit', [[x + 0.0035 * c, 0.021, z + 0.0035 * q], [x + 0.0072 * c, 0.07, z + 0.0072 * q], [x + 0.0102 * c, 0.121, z + 0.0102 * q]], 0.0019, 5); }), cyl('lien', 0.0098, 0.006, [x, 0.088, z], 'y', 14), cyl('laiton', 0.0018, 0.016, [x, 0.012, z], 'y', 6), tube('bois', [[x, 0.156, z], [x, 0.167, z + 0.002], [x, 0.173, z + 0.01], [x, 0.169, z + 0.019], [x, 0.159, z + 0.021]], 0.0034, 8)]; },
  // petite luge de bois : ce qui distingue sa tenue d'hiver, car son écharpe est la même toute l'année
  hiver: () => { const x = 0.1; return [...[-0.017, 0.017].map((d) => tube('patin', [[x + d, 0.004, -0.045], [x + d, 0.004, 0.03], [x + d, 0.01, 0.046], [x + d, 0.024, 0.053], [x + d, 0.034, 0.048]], 0.0026, 6)), ...[-0.017, 0.017].flatMap((d) => [-0.03, 0.02].map((z) => cyl('bois', 0.0024, 0.02, [x + d, 0.014, z], 'y', 6))), ...[-0.0145, 0, 0.0145].map((d) => box('bois_clair', [0.0115, 0.004, 0.092], [x + d, 0.026, -0.002], 0.0012)), tube('patin', [[x - 0.017, 0.033, 0.048], [x, 0.036, 0.062], [x + 0.017, 0.033, 0.048]], 0.0014, 6)]; },
};
const HABIT: Record<string, Partial<Look>> = { cuir_valise: { c: '#8a4f2a', r: 0.55 }, lampe: { c: '#ffd48a', e: 1.4 }, tempete: { c: '#2c5a43', r: 0.45 }, toile_nuit: { c: '#24406e', r: 0.8 }, lien: { c: '#e9dfc4', r: 0.8 }, patin: { c: '#b3322a', r: 0.4 } };
/** Ajoute son bagage à un Sherlock, sous le même nœud. */
function bagage(scene: Scene, s: Sherlock, t: Tenue): Mesh | null {
  const g = BAGAGE[t]?.(); if (!g) return null; const m = materialsOf(scene).mesh('sherlock-bagage', g, { look: (n) => HABIT[n] ?? null }); m.parent = s.root; m.rotation.y = Math.PI; m.isPickable = false; metaOf(m).hab!.dust = 0; return m;
}
interface Vue { root: TransformNode; meshes: Mesh[]; ent: ItemEnt }
interface Pose1 { s: Sherlock | null; sac: Mesh | null; tenue: Tenue; occupe: boolean; ko: boolean }
/** Loin de l'œil, la petite forme simple suffit ; et jamais plus de quatre modèles détaillés à la fois. */
const PRES = 22, MAX = 4;
/** Les Sherlock trouvés puis posés par les joueurs : ils ne vivent que là où quelqu'un les a mis. Une humeur suit la route quand il voyage avec nous. */
export class SherlockPoses {
  private l = new Map<string, Pose1>(); private still = 0; private avec: Sherlock[] = [];
  constructor(private scene: Scene) {}
  /** Un Sherlock voyage avec nous, ou se tient tout près. */ get present() { return this.avec.length > 0; }
  mailles(id: string): Mesh[] { const p = this.l.get(id); return p?.s ? [p.s.mesh] : []; }
  mood(h: Humeur) { if (h !== 'repos') this.still = 0; for (const s of this.avec) s.mood(h); }
  oublier(id: string) { const p = this.l.get(id); if (p) { p.sac?.dispose(); p.s?.dispose(); this.l.delete(id); } }
  /** `vues` : objets Sherlock affichés. `bord` : vraie place sur la planche de ce véhicule, ou null. */
  update(dt: number, vues: Vue[], r: Route, module: string | null, bord: (module: string, p: Vec3) => Vec3 | null, amb: (module: string) => number) {
    const v = Math.abs(r.speed); this.still = module && v < 0.4 ? this.still + dt : 0; this.avec = []; const la = new Set<string>(); if (!vues.length && !this.l.size) return;
    const tri = vues.filter((q) => q.root.isEnabled()).map((q) => { const l = q.ent.loc, p = l.at === 'module' ? bord(l.module, l.p) : null; if (p) q.root.position.set(...p); q.root.computeWorldMatrix(true); const w = q.root.getAbsolutePosition(); return { q, p, w, d: Math.hypot(w.x - r.eye[0], w.y - r.eye[1], w.z - r.eye[2]) }; }).sort((a, b) => a.d - b.d);
    tri.forEach(({ q, p, w, d }, n) => {
      const id = q.ent.id, l = q.ent.loc, tenue = q.ent.tenue ?? 'base'; let e = this.l.get(id); if (n >= MAX || d > PRES + (e?.s ? 6 : 0)) return; la.add(id); if (e && e.tenue !== tenue) { this.oublier(id); e = undefined; }
      if (!e) { const n1: Pose1 = e = { s: null, sac: null, tenue, occupe: true, ko: false }; this.l.set(id, n1); void Sherlock.create(this.scene, tenue === 'hiver', 'sherlock-' + id).then((s) => { n1.occupe = false; if (!s) { n1.ko = true; return; } if (this.l.get(id) !== n1) { s.dispose(); return; } n1.s = s; n1.sac = bagage(this.scene, s, tenue); }); }
      const s = e.s; if (!s) return; for (const m of q.meshes) if (m.isEnabled(false)) m.setEnabled(false);
      if (s.root.parent !== q.root) s.poser([0, 0, 0], Math.PI, q.root); s.viser(l.at === 'main' ? null : { t: 'item', id }); s.root.scaling.setAll(p ? 0.85 : 1);
      const nous = l.at === 'module' && l.module === module; s.priorite = p && nous ? 2 : 0; if (nous || d < 4 && l.at !== 'main') this.avec.push(s); const a0 = l.at === 'module' ? amb(l.module) : 1; s.hab.amb = a0; if (e.sac) metaOf(e.sac).hab!.amb = a0;
      if (nous) {
        s.pencher(clamp(r.steer * v * 0.05, -0.3, 0.3), clamp(r.accel * 0.025, -0.22, 0.16)); if (r.accel < -5.5 && v > 3) s.mood('alerte');
        const want: Humeur = this.still > 120 ? 'dort' : r.indice ? 'enquete' : r.pente < -0.075 && v > 4 ? 'inquiet' : 'repos'; if (LOOP[s.humeur] && want !== s.humeur) s.mood(want);
      } else { s.pencher(0, 0); const want: Humeur = r.indice && d < 8 ? 'enquete' : 'repos'; if (LOOP[s.humeur] && want !== s.humeur) s.mood(want); }
      const f = Vector3.TransformNormal(Vector3.Forward(), q.root.getWorldMatrix()), a = Math.atan2(r.eye[0] - w.x, r.eye[2] - w.z) - Math.atan2(f.x, f.z); s.regarder(d < 5 && (!nous || v < 0.6 && this.still < 120) ? Math.atan2(Math.sin(a), Math.cos(a)) : 0); s.update(dt, d, r.quality);
    });
    for (const id of [...this.l.keys()]) if (!la.has(id)) { const q = vues.find((o) => o.ent.id === id); this.oublier(id); for (const m of q?.meshes ?? []) m.setEnabled(true); }
  }
  dispose() { for (const id of [...this.l.keys()]) this.oublier(id); }
}
/** Un Sherlock caché, tel qu'il attend ce joueur. */
export interface Cachette { what: string; p: Vec3; yaw: number; tenue: Tenue }
/** Cachettes à trouver à pied, chargées à moins de 45 m. Celles que ce joueur a vidées n'y sont plus, pour lui. */
export class SherlockCaches {
  private list: (Cachette & { s: Sherlock | null; sac: Mesh | null; busy: boolean; seen: boolean; ko: boolean })[] = [];
  constructor(private scene: Scene) {}
  /** `what` est repris dans `metadata.pick` : { t: 'lieu', what }. Le lacet suit la convention du jeu : 0 regarde vers +z. */
  regler(l: Cachette[]) {
    this.list = this.list.filter((c) => { const la = l.some((q) => q.what === c.what && q.tenue === c.tenue); if (!la) { c.ko = true; c.sac?.dispose(); c.s?.dispose(); c.s = null; } return la; });
    for (const q of l) if (!this.list.some((c) => c.what === q.what)) this.list.push({ ...q, s: null, sac: null, busy: false, seen: false, ko: false });
  }
  saluer(what: string) { this.list.find((c) => c.what === what)?.s?.mood('salut'); }
  update(dt: number, eye: Vec3, quality: Quality) {
    for (const c of this.list) {
      const dx = eye[0] - c.p[0], dz = eye[2] - c.p[2], d = Math.hypot(dx, eye[1] - c.p[1], dz);
      if (d < 45 && !c.s && !c.busy && !c.ko) { c.busy = true; void Sherlock.create(this.scene, c.tenue === 'hiver', c.what).then((s) => { c.busy = false; if (c.ko) { s?.dispose(); return; } c.s = s; c.ko = !s; s?.poser(c.p, c.yaw + Math.PI).viser({ t: 'lieu', what: c.what }); if (s) { s.priorite = 1; c.sac = bagage(this.scene, s, c.tenue); } }); }
      else if (d > 60 && c.s) { c.sac?.dispose(); c.sac = null; c.s.dispose(); c.s = null; c.seen = false; }
      if (!c.s) continue; const near = d < 2.4; if (near && !c.seen) { c.seen = true; c.s.mood('salut'); } if (d > 5) c.seen = false; let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.s.regarder(d < 5 ? a : 0); c.s.update(dt, d, quality);
    }
  }
  dispose() { this.regler([]); }
}
