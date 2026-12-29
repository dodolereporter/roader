/** Rendu des entités : véhicules, objets, personnages, poste de conduite et Sherlock. */
import { Mots } from './mots.ts';
import '@babylonjs/core/Meshes/instancedMesh.js';
import '@babylonjs/core/Shaders/pbr.vertex.js';
import '@babylonjs/core/Shaders/pbr.fragment.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Light } from '@babylonjs/core/Lights/light.js';
import { PointLight } from '@babylonjs/core/Lights/pointLight.js';
import { SpotLight } from '@babylonjs/core/Lights/spotLight.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { AbstractMesh, Camera, Mesh, Node, Scene } from '@babylonjs/core';
import { dansCasier, dispoCoffre, itemSize, isBox, isCar, itemDef, pieceMeca, seBoit, surPlanche, montageHabitacle, posteBord, type CleMoteur, type DonneesHumain, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import type { CreateEntityView, EntityView, Env, Pick, Quality, WorldView } from '../api.ts';
import { Cockpit } from './cockpit.ts';
import { smooth } from './geo.ts';
import { materialsOf, metaOf } from './matieres.ts';
import { Lignes } from './reperes.ts';
import { Library } from './models.ts';
import { batir, ItemView } from './objets.ts';
import { basLibre, estFeuille } from './croquis.ts';
import { coucher } from './ranges.ts';
import { deuxMains } from './prises.ts';
import { Joueurs } from './joueurs.ts';
import { oublierJoueurs, PlayerView, qualiteJoueurs, type PlayerPose, prechargerJoueurs } from './personnage.ts';
import { repli } from './repli.ts';
import { Chevre, ecartChevre, suspendu } from './moteur.ts';
import { Gps, type EcranGps } from './gps.ts';
import { RetroDebout } from './retro-debout.ts';
import { SherlockPoses } from './sherlock.ts';
import { salle } from '../world/lampes.ts';
import { Relais, type Source } from '../world/relais.ts';
import { forceCadrans, lueurCadrans } from './cadrans.ts';
import { ModuleView, type Ctx, type Lampe, type Motion } from './vehicule.ts';

export { Sherlock, SherlockPoses, SherlockCaches } from './sherlock.ts';
/** Compléments facultatifs, au-delà du contrat commun. */
export interface EntityViewPlus extends EntityView {
  /** capot levé pour ce joueur seulement, le temps que l’atelier regarde le moteur */ montrerMoteur(id: string | null): void; /** véhicule levé sous lequel ce joueur se tient : sa boîte de vitesses se voit */ travaillerSous(id: string | null): void;
  /** construit d'un trait tout ce qui était étalé */ finir(): void; /** le même travail par tranches ; faux quand il n'en reste plus */ avancer(ms: number): boolean; /** bâtit tout de suite le corps du joueur local, au lieu d'attendre la première image */ incarner(id: string): void; readonly occupe: boolean;
  portiere(module: string, place: number, qui: string, entre: boolean): void; presser(oui: boolean): void; /** hauteur du sol sous un point, pour y poser chaque pied */ solDesPieds?(f: (x: number, y: number, z: number) => number | null): void;
  /** couche un objet au sol selon la pente du terrain */ coucher(id: string, px: number, pz: number): void;
  setQuality(q: Quality): void; retros(c: 'auto' | 'legers' | 'detailles', echelle: number): void; dispose(): void; premier(m: Node): boolean; node(id: string): TransformNode | null; vehicule(id: string): ModuleView | null; readonly sherlock: SherlockPoses; /** vraie place d'un point de la planche de bord, selon la carrosserie ; null ailleurs */ bord(module: string, p: Vec3, def?: string): Vec3 | null; /** Trouvaille à proximité : un Sherlock posé sort sa loupe. */ indice(on: boolean): void; ecranGps(e: EcranGps | null): void; /** Lampe du présentoir, servie par une des lampes du jeu. */ presente: boolean; studio: Lampe | Lampe[] | null; readonly ctx: Ctx; stats(): { files: Record<string, number>; missing: string[]; modules: number; items: number; meshes: number };
}
const same = (a: Pick, b: Pick | undefined) => { if (!b || a.t !== b.t) return false; const x = a as Record<string, unknown>, y = b as Record<string, unknown>; return Object.keys(x).every((k) => x[k] === y[k]); };
type Demande = Lampe & Source;
const POOL: Record<Quality, number> = { haut: 3, moyen: 2, bas: 1 };

class Entities implements EntityViewPlus {
  private mods = new Map<string, ModuleView>(); private items = new Map<string, ItemView>(); private peds = new Map<string, { v: PlayerView }>(); private cockpit: Cockpit; private gps: Gps; private debout: RetroDebout; private lights: PointLight[] = []; private spot: SpotLight; private hot: Pick | null = null; private lit: Mesh[] = []; private sil: { root: TransformNode; m: Mesh; key: string } | null = null; private localId: string | null = null; private seat: { module: string; seat: number } | null = null; private lastV = 0; private acc = 0; private drive = { speed: 0, rpm: 0, steer: 0, fuel: 0.7, temp: 0.4 }; readonly sherlock: SherlockPoses; private clue = false; private hand: TransformNode; private q: Quality;
  constructor(private c: Ctx, private world: WorldView) {
    this.q = c.quality; this.cockpit = new Cockpit(c, (m) => this.attelage(m)); this.gps = new Gps(c); this.debout = new RetroDebout(c.scene); this.sherlock = new SherlockPoses(c.scene); this.hand = new TransformNode('main-locale', c.scene);
    this.vie = new Joueurs(c, this.mods, this.items, this.peds);
    // nombre de lampes constant : on déplace les sources au lieu d'en créer, pour ne jamais recompiler en route
    this.lights = [0, 1, 2].map((i) => { const l = new PointLight('lampe-' + i, new Vector3(0, -900, 0), c.scene); l.intensity = 0; l.range = 6; l.renderPriority = i < POOL[c.quality] ? 50 : 5; return l; }); // toujours trois : en ôter une refait toutes les matières
    this.spot = new SpotLight('phares', new Vector3(0, -900, 0), new Vector3(0, 0, 1), 2.1, 11, c.scene); this.spot.intensity = 0; this.spot.range = 90; this.spot.falloffType = Light.FALLOFF_STANDARD; // portée d'un vrai faisceau : l'incidence rasante suffit à l'atténuer
    this.spot.renderPriority = 60; this.spot.diffuse = this.spot.specular = new Color3(1, 0.87, 0.64); for (const m of c.scene.meshes) m._resyncLightSources(); // le décor déjà posé gardait ses lampes dans l'ordre de création : phares coupés, et un double de chaque nuanceur
  }
  // -------------------------------------------------------------- modules
  private vie: Joueurs; private mots = new Mots();
  gesteProche(...a: Parameters<Joueurs['proche']>) { this.vie.proche(...a); }
  setModule(e: ModuleEnt) { const av = this.mods.get(e.id)?.ent; if (av) this.vie.module(av, e); let m = this.mods.get(e.id); const neuf = !m; if (!m) this.mods.set(e.id, m = new ModuleView(this.c, e.id)); m.set(e); if (neuf) { m.poser(e.pose, m.motion); for (const i of this.items.values()) if (i.ent.loc.at === 'module' && i.ent.loc.module === e.id) i.set(i.ent, m.root); } if (this.hot) this.highlight(this.hot, true); }
  /** Construction étalée : au plus 4 ms et un mégaoctet par image, tous véhicules confondus, le plus proche d'abord. */
  private etaler(e: Vec3) {
    const t = performance.now() + 4, M = this.c.mats; M.envoi = 0; const loin = (m: ModuleView) => { const p = m.root.position; return (p.x - e[0]) ** 2 + (p.y - e[1]) ** 2 + (p.z - e[2]) ** 2; }; let refait = false;
    for (const m of [...this.mods.values()].sort((a, b) => loin(a) - loin(b))) { const v = m.version; while (performance.now() < t && M.envoi < 6e5 && m.avancer()); refait ||= v !== m.version; if (performance.now() >= t || M.envoi >= 6e5) break; }
    if (refait && this.hot) this.highlight(this.hot, true);
  }
  /** Termine tout de suite ce qui était étalé : à l'arrivée dans le monde, derrière l'écran d'attente. */ finir() { for (const m of this.mods.values()) m.finir(); }
  avancer(ms: number) { const t = performance.now() + ms; for (const m of this.mods.values()) while (m.avancer(true)) if (performance.now() > t) return true; return false; }
  incarner(id: string) { this.peds.get(id)?.v.incarner(); }
  /** Vrai tant qu'un véhicule se prépare. */ get occupe() { for (const m of this.mods.values()) if (!m.aJour) return true; return false; }
  removeModule(id: string) { const m = this.mods.get(id); if (!m) return; if (this.cockpit.module === m) this.cockpit.set(null, 0, this.drive); if (this.seat?.module === id) this.seat = null; for (const i of this.items.values()) if (i.root.parent === m.root) { i.root.parent = null; i.root.setEnabled(false); } m.dispose(); this.mods.delete(id); this.mots.pose.delete(id); }
  poseModule(id: string, pose: Pose, motion: Motion) { this.mods.get(id)?.poser(pose, motion); }
  // -------------------------------------------------------------- objets
  /** Coffre levé, boîte à gants ouverte : le contenu se voit, couché à sa place ; refermé ou loin, on ne le dessine plus. */
  private casiers(m: ModuleView, d2: number) {
    for (const c of ['gants', 'coffre'] as const) {
      const V = d2 < (c === 'gants' ? 36 : 400) ? m.casierOuvert(c) : null; if (!V && !m.charge[c]) continue; const l = dansCasier([...this.items.values()].map((v) => v.ent), m.ent.id, c), k = V ? '|' + l.map((i) => i.id + i.rev).join() : ''; if (k === m.charge[c]) continue; m.charge[c] = k; const D = V && l.length ? dispoCoffre(l, V) : null, q = D?.vues ?? [];
      l.forEach((i, n) => { const v = this.items.get(i.id)!, g = q[n]; v.root.setEnabled(!!g); if (g) { v.auCoffre = true; coucher(v.root, itemSize({ def: i.def, state: { ...i.state, open: false } }).map((n) => n * g.e), g.o, g.p, m.root, true); v.root.scaling.setAll(g.e); } }); m.caisseCasier(c, D?.caisse ?? null); this.c.dirty++;
    }
  }
  setItem(e: ItemEnt) {
    { const a = this.items.get(e.id)?.ent?.loc; this.sortie = a?.at === 'installe' && a.site.startsWith('capot:') && e.loc.at === 'main' ? this.mods.get(a.site.slice(6))?.departMoteur() ?? null : null; }
    this.vie.objet(e); let v = this.items.get(e.id); if (!v) this.items.set(e.id, v = new ItemView(this.c, e.id)); const l = e.loc, par = l.at === 'module' ? this.mods.get(l.module)?.root ?? null : null; if (l.at === 'meuble') v.hote = this.items.get(l.meuble) ?? null; v.set(e, par); this.garnir(e.id, v); this.sacs(e.id, l.at === 'dos' ? l.player : null, e.color); if (l.at === 'module' && !par) v.root.setEnabled(false); if (l.at === 'main') this.carry(v, l.player); if (this.hot) this.highlight(this.hot, true);
  }
  /** Couche un objet posé au sol selon la pente : hauteur gagnée par mètre vers +x et vers +z. */
  coucher(id: string, px: number, pz: number) { const v = this.items.get(id), l = v?.ent.loc; if (!v || l?.at !== 'monde') return; const n = Math.hypot(px, 1, pz); v.root.rotationQuaternion = Quaternion.FromUnitVectorsToRef(new Vector3(0, 1, 0), new Vector3(-px / n, 1 / n, -pz / n), new Quaternion()).multiply(Quaternion.RotationAxis(new Vector3(0, 1, 0), l.yaw)); this.c.dirty++; }
  /** Objet porté : dans les mains d'un ami, réduit au coin de l'œil pour soi. */
  /** baie que l'objet reçu vient de quitter */ private sortie: Vec3 | null = null; private chevres = new Map<string, { c: Chevre; depuis: Vec3 | null; t: number; /** écart latéral du bras, pour contourner un véhicule */ b: number }>(); private pieds = new Map<string, { p: Vec3; yaw: number }>();
  /** Un moteur ne se porte pas : il pend à la chèvre que le joueur pousse. Sorti d'une baie, il s'élève puis avance jusqu'à lui. */
  private pousser(dt: number) {
    for (const [id, k] of this.chevres) { const v = this.items.get(id), l = v?.ent.loc; if (!v || l?.at !== 'main') { for (const x of v?.meshes ?? []) x.isPickable = true; k.c.dispose(); this.chevres.delete(id); continue; } const q = this.pieds.get(l.player), m = pieceMeca(v.ent.def); if (!q || !m) { v.root.setEnabled(false); k.c.root.setEnabled(false); continue; }
      const s = suspendu(m.cle as CleMoteur), a = q.yaw, vise = ecartChevre(q, this.mods.values()); k.b += (vise - k.b) * Math.min(1, dt * 4); const x = q.p[0] + Math.sin(a + k.b) * 1.55, z = q.p[2] + Math.cos(a + k.b) * 1.55; let p: Vec3 = [x, q.p[1] + s.y, z]; k.t = Math.min(1, k.t + dt / 3.2);
      if (k.depuis && k.t < 1) { const e = smooth(0.45, 1, k.t), h = smooth(0, 0.5, k.t), d = k.depuis, haut = Math.max(p[1], d[1] + 0.72); p = [d[0] + (x - d[0]) * e, d[1] + (haut - d[1]) * h + (p[1] - haut) * e, d[2] + (z - d[2]) * e]; }
      for (const x of v.meshes) x.isPickable = false;
      const r = v.root; r.parent = null; r.setEnabled(true); r.scaling.setAll(1); r.rotationQuaternion = null; r.position.set(...p); r.rotation.set(0, a, 0); const g = k.c.root; g.setEnabled(true); g.position.set(p[0], q.p[1], p[2]); g.rotation.y = a; k.c.tendre(s.l + s.y - (p[1] - q.p[1])); this.c.dirty++; }
  }
  travaillerSous(id: string | null) { for (const [k, v] of this.mods) v.dessous(k === id); }
  /** L'atelier regarde le moteur : le capot de ce véhicule se lève, chez ce joueur seulement. */ montrerMoteur(id: string | null) { for (const [k, v] of this.mods) v.montrer(k === id); }
  private carry(v: ItemView, player: string) { if (pieceMeca(v.ent.def)?.genre === 'moteur') { if (!this.chevres.has(v.ent.id)) { this.chevres.set(v.ent.id, { c: new Chevre(this.c), depuis: this.sortie, t: 0, b: 0 }); this.sortie = null; v.root.parent = null; v.root.setEnabled(false); } return; } const p = this.peds.get(player), d = itemDef(v.ent.def), big = Math.max(...d.size), deux = deuxMains(v.ent.def), r = v.root; if (player === this.localId || !p) { if (player !== this.localId) { r.setEnabled(false); return; } r.parent = this.hand; const k = Math.min(1, 0.34 / big); r.scaling.setAll(k); if (deux) r.position.set(big > 0.4 ? 0.3 : 0.24, -0.24 - d.size[1] * k * 0.55, 0.52); else r.position.set(0.2, -0.19 - d.size[1] * k * 0.55, 0.38); /* petit objet : à portée de bras, la main l'entoure vraiment */ r.rotation.set(0, big > 0.4 ? 2.5 : Math.PI, 0); } else { r.parent = deux ? p.v.prise : p.v.main; r.scaling.setAll(Math.min(1, 1.1 / big)); r.position.set(0, -d.size[1] * r.scaling.x * 0.5, deux ? d.size[2] * r.scaling.x * 0.2 : 0); r.rotation.set(0, 0, 0); } r.setEnabled(true); }
  /** Pendant une pose, l'objet tenu descend : il laisse voir la place où il ira. */ private efface = 0;
  /** Objet à deux mains : tenu devant soi par ses vrais flancs. Il suit le regard vers le bas, mais reste à hauteur de ventre quand on lève les yeux : les bras ne s'allongent pas. */
  private porter(camera: Camera, dt: number) {
    this.efface += ((this.sil?.root.isEnabled() ? 1 : 0) - this.efface) * (1 - Math.exp(-dt * 7));
    for (const v of this.items.values()) {
      const l = v.ent.loc, deux = deuxMains(v.ent.def); if (l.at !== 'main' || !deux || !v.root.parent || pieceMeca(v.ent.def)?.genre === 'moteur') continue;
      const r = v.root, k = r.scaling.x, { g, d } = v.prises, x = d[0] - g[0], z = d[2] - g[2], m = PORT.set((g[0] + d[0]) / 2 * k, (g[1] + d[1]) / 2 * k, (g[2] + d[2]) / 2 * k), a = Math.atan2(z, x);
      if (estFeuille(v.ent)) { this.lire(r, l.player === this.localId ? camera : null, m, dt); continue; }
      if (l.player !== this.localId) { r.rotation.set(0, a, 0); m.applyRotationQuaternionInPlace(Quaternion.RotationAxis(Vector3.UpReadOnly, a)); r.position.set(-m.x, -m.y, -m.z); continue; }
      const vue = camera.getDirection(Vector3.LeftHandedForwardReadOnly), site = -Math.asin(Math.max(-1, Math.min(1, vue.y))), q = Quaternion.RotationAxis(Vector3.RightReadOnly, Math.max(0, Math.min(0.75, site)) - site), tout = q.multiply(Quaternion.RotationAxis(Vector3.UpReadOnly, a));
      m.applyRotationQuaternionInPlace(tout); const but = (this.seat ? new Vector3(0, -0.36, 0.36) : new Vector3(0, -0.25 - 0.19 * this.efface, 0.47 - 0.05 * this.efface)).applyRotationQuaternionInPlace(q); r.rotationQuaternion = tout; r.position.copyFrom(but).subtractInPlace(m);
    }
  }
  /** Feuille tenue à deux mains, face à soi, sous la ligne d'horizon : on compare dessin et paysage d'un même regard. Baisser les yeux la rapproche. */
  private pres = 0; private marge = 0.12; private lire(r: TransformNode, camera: Camera | null, m: Vector3, dt: number) {
    const pli = Quaternion.RotationAxis(Vector3.RightReadOnly, camera ? -1.32 : -1.05); if (!camera) { r.rotationQuaternion = pli; m.applyRotationQuaternionInPlace(pli); r.position.set(-m.x, -m.y + 0.12, -m.z); return; }
    const vue = camera.getDirection(Vector3.LeftHandedForwardReadOnly), site = -Math.asin(Math.max(-1, Math.min(1, vue.y))); this.pres += (Math.max(0, Math.min(1, (site - 0.1) / 0.2)) * (1 - this.efface) - this.pres) * (1 - Math.exp(-dt * 8)); const k = this.pres * this.pres * (3 - 2 * this.pres), q = Quaternion.RotationAxis(Vector3.RightReadOnly, Math.max(0, (-site - 0.3) * 2.2)); /* un clocher se compare yeux un peu levés ; plus haut, elle descend hors de la vue */
    const t = Math.tan(camera.fov / 2), z = 0.38 - 0.07 * k /* à bout de bras, les doigts n'en feraient pas le tour */, e = Math.min(0.88 + 0.12 * k, z * t * camera.getEngine().getAspectRatio(camera) * 0.94 / 0.158) /* écran étroit : plus petite, pour la voir entière */; m.scaleInPlace(e / r.scaling.x); r.scaling.setAll(e); this.marge += (basLibre() - this.marge) * (1 - Math.exp(-dt * 6)); const y = Math.max(-0.16 + 0.105 * k, (2 * this.marge - 1) * t * (z - 0.014 * e) + 0.053 * e); /* bord bas au-dessus des actions */
    r.rotationQuaternion = q.multiply(pli); m.applyRotationQuaternionInPlace(r.rotationQuaternion); r.position.set(0, y - 0.2 * this.efface, z).applyRotationQuaternionInPlace(q).subtractInPlace(m);
  }
  /** Vu par soi : la tasse ou la gourde tenue monte aux lèvres, se penche, redescend ; la main la suit. */
  private gorgee = 0; private aussitot = false;
  private boire(dt: number) {
    if (this.localId && this.soif && !this.aussitot) this.gorgee = 0.001; this.aussitot = this.soif; if (!this.gorgee) return; this.gorgee += dt / 3.2; const t = this.gorgee >= 1 ? 0 : this.gorgee; if (!t) this.gorgee = 0;
    for (const v of this.items.values()) { const l = v.ent.loc; if (l.at !== 'main' || l.player !== this.localId || !seBoit(v.ent.def)) continue; this.carry(v, l.player); const u = smooth(0, 0.28, t) * (1 - smooth(0.74, 1, t)), p = v.root.position, h = itemDef(v.ent.def).size[1] * v.root.scaling.x; p.set(p.x * (1 - u) + 0.015 * u, p.y * (1 - u) + (-0.1 - h * 0.75) * u, p.z * (1 - u) + 0.27 * u); v.root.rotation.x = 0.85 * smooth(0.24, 0.42, t) * (1 - smooth(0.62, 0.78, t)); }
  }
  private soif = false;
  /** Objets rangés dans ce meuble : ils peuvent arriver avant lui, et lui survivent. */
  private garnir(id: string, hote: ItemView | null) { for (const i of this.items.values()) { const l = i.ent.loc; if (l.at === 'meuble' && l.meuble === id && i.hote !== hote) { i.hote = hote; i.set(i.ent, null); } } }
  /** Sac porté : il fait partie de la silhouette de celui qui le porte. */ private portes = new Map<string, { j: string; c: string }>();
  private sacs(id: string, j: string | null, c: string) { const a = this.portes.get(id); if (a && a.j !== j) { this.portes.delete(id); this.peds.get(a.j)?.v.porterSac(null); } if (j) { this.portes.set(id, { j, c }); this.peds.get(j)?.v.porterSac(c, this.items.get(id) ?? null); } }
  removeItem(id: string) { this.sacs(id, null, ''); this.sherlock.oublier(id); this.garnir(id, null); this.items.get(id)?.dispose(); this.items.delete(id); }
  // -------------------------------------------------------------- personnages
  setPlayer(id: string, avatar: DonneesHumain, name: string) { let p = this.peds.get(id); if (!p) this.peds.set(id, p = { v: new PlayerView(this.c, id) }); p.v.set(avatar, name); for (const [k, q] of this.portes) if (q.j === id) p.v.porterSac(q.c, this.items.get(k) ?? null); for (const i of this.items.values()) if (i.ent.loc.at === 'main' && i.ent.loc.player === id) this.carry(i, id); }
  batirJoueur(id: string) { this.peds.get(id)?.v.preparer(); }
  masquerJoueur(id: string) { this.peds.get(id)?.v.cacher(); this.vie.debouts.delete(id); this.pieds.delete(id); }
  removePlayer(id: string) { for (const i of this.items.values()) if (i.ent.loc.at === 'main' && i.ent.loc.player === id) { i.root.parent = null; i.root.setEnabled(false); } this.peds.get(id)?.v.porterSac(null); this.peds.get(id)?.v.dispose(); this.peds.delete(id); this.vie.debouts.delete(id); this.pieds.delete(id); }
  /** Quelqu'un vient de prendre ou de quitter une place. */
  portiere(module: string, place: number, qui: string, entre: boolean) { const m = this.mods.get(module); if (!m) return; m.portiere(place); this.peds.get(qui)?.v.passer(m, place, entre); }
  /** Le joueur local veut déjà partir. */ presser(oui: boolean) { this.vie.presse = oui; } /** Où est le sol, pour que chaque pied s'y pose. */ solDesPieds(f: (x: number, y: number, z: number) => number | null) { this.vie.sol = f; }
  /** Le corps de ce joueur est complet et affiché. */ corpsParu(id: string) { return this.peds.get(id)?.v.paru ?? false; }
  posePlayer(id: string, s: PlayerPose) { this.pieds.set(id, { p: s.p, yaw: s.yaw }); this.vie.pose(id, s); if (!s.visible) this.soif = s.emote === 'boire'; if (!s.visible && this.localId !== id) { this.localId = id; for (const i of this.items.values()) if (i.ent.loc.at === 'main') this.carry(i, i.ent.loc.player); } this.peds.get(id)?.v.poser(s); }
  // -------------------------------------------------------------- cabine
  setCockpit(module: string | null, seat: number, d: { speed: number; rpm: number; steer: number; fuel: number; temp: number }) {
    this.drive = d; const m = module ? this.mods.get(module) ?? null : null, car = m && isCar(m.ent.spec.kind) ? m : null; this.cockpit.set(car, seat, d); this.gps.poser(car); this.seat = car ? { module: module!, seat } : null;
  }
  indice(on: boolean) { this.clue = on; }
  bord(module: string, p: Vec3, def = 'sherlock'): Vec3 | null { const m = this.mods.get(module); if (!m || !surPlanche(m.ent.spec.kind, def, p)) return null; if (posteBord(def) !== 'retro') return m.forme?.bord(...p) ?? p; const g = m.glaces.get('C'), a = montageHabitacle(def)!.p, o: Vec3 = g ? [g.c[0] + p[0], g.c[1] - g.h / 2 + 0.004, g.c[2] + 0.012] : m.forme?.bord(...p) ?? p; return [o[0] - a[0]!, o[1] - a[1]!, o[2] - a[2]!]; }
  /** Objets posés sur la planche ou pendus au rétroviseur : à leur vraie place selon la carrosserie ; ce qui pend suit les virages et les freinages. */
  private poserBord(dt: number) {
    const s = this.seat?.module, v2 = this.drive.speed, lat = -Math.sin(Math.max(-0.6, Math.min(0.6, this.drive.steer))) * v2 * Math.abs(v2) / 3.2; let bouge = false;
    for (const v of this.items.values()) {
      const l = v.ent.loc, q = l.at === 'module' && v.ent.def !== 'sherlock' ? posteBord(v.ent.def) : null; if (!q || l.at !== 'module') continue; const p = this.bord(l.module, l.p, v.ent.def); if (!p) continue; const ici = l.module === s, b = v.balance;
      if (q === 'retro' && dt > 0 && (ici || Math.abs(b[0]) + Math.abs(b[1]) > 1e-3)) { const vise = [ici ? Math.max(-0.5, Math.min(0.5, -this.acc / 9.8)) : 0, ici ? Math.max(-0.5, Math.min(0.5, lat / 9.8)) : 0], pas = Math.min(dt, 0.05); for (const k of [0, 1] as const) { b[k + 2]! += ((vise[k]! - b[k]!) * 46 - b[k + 2]! * 1.9) * pas; b[k]! += b[k + 2]! * pas; } bouge ||= ici; }
      const h = montageHabitacle(v.ent.def)!.p[1]!, r = v.root; if (q === 'retro') { r.rotation.x = b[0]!; r.rotation.z = b[1]!; const y = r.rotation.y, dx = h * Math.sin(b[1]!), dz = -h * Math.sin(b[0]!); r.position.set(p[0] + dx * Math.cos(y) + dz * Math.sin(y), p[1] + h * (1 - Math.cos(b[0]!) * Math.cos(b[1]!)), p[2] - dx * Math.sin(y) + dz * Math.cos(y)); } else r.position.set(...p);
    } if (bouge && this.q === 'haut') this.c.dirty++;
  }
  // -------------------------------------------------------------- silhouette et surbrillance
  private lignes: Lignes | null = null;
  ghost(item: ItemEnt | null, pose: Pose | null, ok: boolean, reperes: readonly (readonly [Vec3, Vec3])[] = []) {
    if (reperes.length || this.lignes) (this.lignes ??= new Lignes(this.c.scene, this.c.mats.ghostOk)).montrer(item && pose ? reperes : [], this.c.scene.activeCamera?.globalPosition ?? Vector3.ZeroReadOnly);
    if (!item || !pose) { this.sil?.root.setEnabled(false); return; } const key = `${item.def}|${item.state.open}|${item.state.feet}`; if (this.sil?.key !== key) { this.sil?.m.dispose(); this.sil?.root.dispose(); const root = new TransformNode('silhouette', this.c.scene), m = batir(this.c, item, 'silhouette'); m.parent = root; m.isPickable = false; m.receiveShadows = false; m.scaling.setAll(1.004); this.sil = { root, m, key }; }
    const s = this.sil!; s.root.setEnabled(true); s.root.position.set(...pose.p); setQ(s.root, pose); s.m.material = ok ? this.c.mats.ghostOk : this.c.mats.ghostNo;
  }
  highlight(p: Pick | null, force = false) {
    if (!force && (p === this.hot || (p && this.hot && same(p, this.hot)))) return; this.hot = p; for (const m of this.lit) { const h = metaOf(m).hab; if (h) h.glow = 0; } this.lit = []; if (!p || p.t === 'module' || p.t === 'sol') return;
    const from = 'module' in p ? this.mods.get(p.module)?.meshes ?? [] : p.t === 'item' ? this.items.get(p.id)?.meshes ?? [] : []; this.lit = from.filter((m) => !m.isDisposed() && same(p, metaOf(m).pick)); if (p.t === 'item') this.lit.push(...this.sherlock.mailles(p.id));
  }
  // -------------------------------------------------------------- image
  update(dt: number, env: Env, camera: Camera) {
    this.pousser(dt); this.boire(dt);
    if (env.quality !== this.q) this.setQuality(env.quality); const e: Vec3 = [camera.globalPosition.x, camera.globalPosition.y, camera.globalPosition.z]; this.etaler(e); const ex = Math.max(0.02, this.c.scene.imageProcessingConfiguration.exposure), gain = 1 / ex, req: Demande[] = [], demander = (q: Lampe, cle: string) => { req.push({ ...q, x: q.p[0], y: q.p[1], z: q.p[2], cle }); }, inside = new Map<string, number>(), shelters: { m: ArrayLike<number>; d: number }[] = [];
    let near: ModuleView | null = null, nd = 1e9;
    for (const [id, m] of this.mods) {
      if (!m.built) continue; const p = m.root.position, d2 = (p.x - e[0]) ** 2 + (p.y - e[1]) ** 2 + (p.z - e[2]) ** 2, W = m.root.computeWorldMatrix(true), s = m.ent.spec; let mine = this.seat?.module === id;
      if (d2 < 60) { const l = Vector3.TransformCoordinates(new Vector3(...e), Matrix.Invert(W)); mine ||= Math.abs(l.x) < s.wid / 2 && Math.abs(l.z) < s.len / 2 && l.y > m.lay.floorY - 0.2 && l.y < s.hei; } if (d2 < 500 && (isBox(s.kind) || isCar(s.kind)) && p.y > -m.lay.floorY - 0.7) { const bas = Math.min(0.35, m.lay.floorY - 0.05) /* sous le plancher, sinon l'herbe le traverse */, I = Matrix.Scaling(s.wid / 2 - 0.03, (s.hei - bas) / 2, s.len / 2 - 0.05).multiply(Matrix.Translation(0, (s.hei + bas) / 2, 0)).multiply(W).invert(); shelters.push({ m: I.m, d: d2 }); }
      m.tick(dt, env, d2, mine); this.casiers(m, d2); if (m.ent.mots?.length || this.mots.pose.has(id)) this.mots.suivre(m.root, id, m.ent.mots?.length ?? 0, d2); inside.set(id, m.amb); if (d2 < 3600) m.lampes().forEach((q, i) => demander(q, id + '/' + i)); if (isCar(s.kind) && m.motion.lights && d2 < nd) { nd = d2; near = m; } m.eclat(gain);
    }
    (this.world as WorldView & { setShelters?(s: { m: ArrayLike<number>; d: number }[]): void }).setShelters?.(shelters.sort((a, b) => a.d - b.d).slice(0, 4));
    for (const m of this.mods.values()) m.lueur = 0;
    { const id = this.seat?.seat === 0 ? this.seat.module : '', m = this.mods.get(id); if (m?.built && m.motion.lights && env.day < 0.6) { const p = Vector3.TransformCoordinates(new Vector3(...lueurCadrans(m.centre)), m.root.getWorldMatrix()); demander({ p: [p.x, p.y, p.z], color: [1, 0.84, 0.52], power: forceCadrans(m.ent.spec.modele) * (1 - env.day), range: 1.5 }, 'cadrans ' + id); } } // la lueur des cadrans éclaire mains, bras et volant : entre deux lampadaires, ils devenaient noirs
    for (const v of this.items.values()) { const l = v.ent.loc; v.tick(dt, l.at === 'module' ? inside.get(l.module) ?? 1 : l.at === 'main' && l.player === this.localId ? 0.8 : 1, env.day); for (const m of v.meshes) { const h = metaOf(m).hab; if (h) h.lamp *= gain; } const q = v.lampe(); if (q) { demander(q, v.ent.id); const m = l.at === 'module' ? this.mods.get(l.module) : null; if (m) m.lueur += q.power; } }
    this.hand.position.copyFrom(camera.globalPosition); setRot(this.hand, camera); this.porter(camera, dt);
    { const m = this.seat?.seat === 0 && !this.studio ? this.mods.get(this.seat.module) : null, o = m?.built ? Vector3.TransformCoordinates(new Vector3(...m.oeil(0)), m.root.getWorldMatrix()) : null; this.debout.update(camera, o && Vector3.DistanceSquared(o, camera.globalPosition) < 0.8 ? this.cockpit.glaces.find((g) => g.nom === 'C') : undefined); } // seulement depuis le siège, jamais dans une vitrine
    this.gps.update(ex, camera); this.cockpit.update(dt, env, camera);
    this.vie.animer({ dt, oeil: e, camera, exposition: ex, dedans: inside, moi: this.localId, siege: this.seat, dans: (m, p) => this.within(m, p) });
    if (this.seat) { const m = this.mods.get(this.seat.module); if (m) { const v = this.drive.speed; this.acc += ((dt > 0 ? (v - this.lastV) / dt : 0) - this.acc) * (1 - Math.exp(-dt * 9)); this.lastV = v; } } else { this.lastV = this.acc = 0; }
    { const m = this.seat ? this.mods.get(this.seat.module) : null; this.sherlock.update(dt, [...this.items.values()].filter((v) => v.ent.def === 'sherlock'), { speed: m ? this.drive.speed : 0, accel: this.acc, steer: m ? this.drive.steer : 0, pente: m ? m.root.getWorldMatrix().m[9]! : 0, eye: e, quality: this.q, indice: this.clue }, this.seat?.module ?? null, (id, p) => this.bord(id, p), (id) => inside.get(id) ?? 1); this.poserBord(dt); }
    if (salle.force && !this.studio) demander({ p: salle.p, color: salle.c, power: salle.force, range: 12 }, 'parois'); // en « bas », la lumière rendue par les murs passe par la lampe d'objet
    if (this.studio) { if (Array.isArray(this.studio)) { req.length = 0; this.studio.forEach((q, i) => demander(q, 'studio ' + i)); } else demander(this.studio, 'studio'); } this.lamps(req, e, gain, env, near, dt); const pulse = 0.55 + 0.2 * Math.sin(env.time * 4.2); for (const m of this.lit) { const h = metaOf(m).hab; if (h) h.glow = pulse * gain * 0.5; } if (this.sil) { const k = gain * 0.55; this.lignes?.regler(k); this.c.mats.ghostOk.emissiveColor.set(0.08 * k, 0.72 * k, 0.24 * k); this.c.mats.ghostNo.emissiveColor.set(0.85 * k, 0.07 * k, 0.03 * k); }
  }
  private within(m: ModuleView, p: Vec3) { const l = Vector3.TransformCoordinates(new Vector3(...p), Matrix.Invert(m.root.getWorldMatrix())), s = m.ent.spec; return Math.abs(l.x) < s.wid / 2 && Math.abs(l.z) < s.len / 2 && l.y > 0.2 && l.y < s.hei; }
  /** un modèle est montré seul, hors du monde : au garage au contraire, trois lampes éclaireraient tout l'atelier */ presente = false;
  /** force des phares devant un véhicule proche */ private recul = 1;
  /** places des lampes d'objet, passées en fondu */ private objets = new Relais<Demande>(3, 0.4); private vuLampes: { q: Quality; e: Vec3; studio: boolean } | null = null;
  private lamps(req: Demande[], e: Vec3, gain: number, env: Env, near: ModuleView | null, dt: number) {
    const k = Math.pow(gain, 0.82) * 0.9; const vu = this.vuLampes, net = !vu || vu.q !== this.q || !!this.studio || vu.studio || d2(vu.e, e) > 1600; this.vuLampes = { q: this.q, e, studio: !!this.studio };
    const places = this.objets.suivre(req.map((g) => ({ g, rang: g.cle === 'parois' ? 0 : d2(g.p, e) / g.power })).sort((a, b) => a.rang - b.rang), dt, net, this.presente ? this.lights.length /* un modèle présenté garde ses trois lampes, même en « bas » : une seule le faisait de plâtre */ : POOL[this.q]); this.lights.forEach((l, i) => { const p = places[i]; if (!p) { l.intensity = 0; l.position.y = -900; return; } const r = p.g, paroi = r.cle === 'parois'; l.position.set(...r.p); l.diffuse.set(...r.color); if (paroi) l.specular.set(0, 0, 0); else l.specular.set(...r.color); l.range = r.range; l.intensity = r.power * (paroi ? 1 : k) * p.part; });
    const dark = Math.max(1 - env.day, env.rain * 0.25), on = near ? smooth(0.15, 0.6, dark) : 0; if (!near || on <= 0) { this.recul = 1; this.spot.intensity = 0; this.spot.position.y = -900; return; } const W = near.root.getWorldMatrix(), L = near.ent.spec.len / 2; Vector3.TransformCoordinatesToRef(new Vector3(0, 0.95, L + 0.05), W, this.spot.position); Vector3.TransformNormalToRef(new Vector3(0, -0.055, 1), W, this.spot.direction); 
    let proche = 26; for (const m of this.mods.values()) if (m !== near) { const v = m.root.getAbsolutePosition().subtract(this.spot.position), f = Vector3.Dot(v, this.spot.direction), r = m.ent.spec.len / 2; if (f > 0 && Math.sqrt(Math.max(0, v.lengthSquared() - f * f)) < 1.6 + f * 0.5) proche = Math.min(proche, Math.max(0.5, f - r)); }
    const vise = Math.max(0.05, Math.pow(proche / 26, 1.4)); this.recul += (vise - this.recul) * (1 - Math.exp(-dt * (vise < this.recul ? 8 : 3))); // un véhicule croisé sort du faisceau d'un coup : sans ce délai, la route s'illuminait vingt fois plus en une image
    this.spot.intensity = on * gain * (this.q === 'bas' ? 135 : 200) * this.recul; // l'œil se ferme devant une carrosserie proche, sinon elle brûle en blanc. // au-delà, rochers et feuillages proches brûlent en blanc
  }
  studio: Lampe | Lampe[] | null = null; get ctx() { return this.c; }
  meshesOf(id: string): AbstractMesh[] { return this.mods.get(id)?.meshes ?? this.items.get(id)?.meshes ?? this.peds.get(id)?.v.all() ?? []; }
  vehicule(id: string) { return this.mods.get(id) ?? null; }
  /** À préparer avant le décor : ce qui tient à un véhicule ou à un personnage. */
  premier(m: Node) { let n = m; while (n.parent) n = n.parent; for (const v of this.mods.values()) if (v.root === n) return true; for (const p of this.peds.values()) if (p.v.root === n) return true; return false; }
  node(id: string) { return this.mods.get(id)?.root ?? this.items.get(id)?.root ?? this.peds.get(id)?.v.root ?? null; }
  /** Remorques tirées par ce véhicule, de la plus proche à la dernière. */
  private attelage(m: ModuleView): ModuleView[] { const l: ModuleView[] = []; let id = m.ent.id; for (let i = 0; i < 12; i++) { let s: ModuleView | null = null; for (const v of this.mods.values()) if (v.ent?.tow === id && v.built) { s = v; break; } if (!s) break; l.push(s); id = s.ent.id; } return l; }
  retros(c: 'auto' | 'legers' | 'detailles', echelle: number) { this.cockpit.regler(c, echelle); }
  setQuality(q: Quality) { if (q === this.q) return; this.q = this.c.quality = q; this.c.mats.setQuality(q); this.cockpit.setQuality(q); qualiteJoueurs(this.c.scene, q); for (const m of this.mods.values()) m.setQuality(); this.lights.forEach((l, i) => { l.renderPriority = i < POOL[q] ? 50 : 5; }); }
  stats() { return { files: this.c.lib.files, missing: [...this.c.lib.missing], modules: this.mods.size, items: this.items.size, meshes: [...this.mods.values()].reduce((a, m) => a + m.meshes.length, 0) + [...this.items.values()].reduce((a, m) => a + m.meshes.length, 0) }; }
  /** Image du navigateur de bord, dessinée par l'interface. */ ecranGps(e: EcranGps | null) { this.gps.source = e; }
  dispose() { oublierJoueurs(this.c.scene); this.gps.dispose(); this.debout.dispose(); this.cockpit.dispose(); this.sherlock.dispose(); for (const m of this.mods.values()) m.dispose(); for (const i of this.items.values()) i.dispose(); for (const p of this.peds.values()) p.v.dispose(); for (const l of this.lights) l.dispose(); this.spot.dispose(); this.sil?.m.dispose(); this.sil?.root.dispose(); this.hand.dispose(); this.c.mats.dispose(); }
}
const d2 = (a: Vec3, b: Vec3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const setQ = (n: TransformNode, p: Pose) => { (n.rotationQuaternion ??= Quaternion.Identity()).set(...p.q); };
const PORT = new Vector3();
const setRot = (n: TransformNode, c: Camera) => { n.rotationQuaternion ??= Quaternion.Identity(); Quaternion.FromRotationMatrixToRef(c.getWorldMatrix().getRotationMatrix(), n.rotationQuaternion); };

/** À appeler avant la vue du monde : les pièces se lisent pendant que ses matières arrivent. */
export const devancerPieces = () => { void Library.devancer(`${import.meta.env?.BASE_URL ?? '/'}models/`); };
export const createEntityView: CreateEntityView = async (scene: Scene, world, quality): Promise<EntityViewPlus> => {
  prechargerJoueurs(scene, quality); const mats = materialsOf(scene, quality), lib = await Library.load(`${import.meta.env?.BASE_URL ?? '/'}models/`, repli); if (lib.missing.size) console.info('Pièces en repli :', [...lib.missing].join(', '));
  const c: Ctx = { scene, mats, lib, shadows: world.shadows, quality, dirty: 0, pivot: (name, parent, p) => { const n = new TransformNode(name, scene); n.parent = parent; n.position.set(...p); return n; } }; return new Entities(c, world);
};
