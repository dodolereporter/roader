import RAPIER from '@dimforge/rapier3d-compat';
import { gripOf, itemDef, itemSize, layoutOf, type ItemEnt, elanDe, coupleDe, retenueDe, isCar, type Elan, type Meca, type Layout, type ModuleSpec, type Parts, type Pose, type Quat, type Vec3 } from '@roader/content';
import { actif, BACS, BOXES, ground, niveauEau, obstaclesGisements, PONT, PONTS, pontMonde, RAILS, ROADS, suiviBacs, suiviPonts, treesIn, TREE_CELL, type FicheBac, type Pont, type Road } from '@roader/world';
import { enveloppeRocher, type Collisions } from '@roader/world/gen';

export { RAPIER };
export const DT = 1 / 60;
export const TILE = 256, SEG = 64;
const HW = 0x0001, VEH = 0x0002, WALK = 0x0004, OBJ = 0x0008;
const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;
export const RAY_GROUND = groups(WALK, HW);
export const WALK_GROUPS = groups(WALK, HW | VEH | OBJ);

let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

// --------------------------------------------------------------- petites maths
export function rot(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q, [a, b, c] = v;
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}
export const conj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export const toWorld = (p: Pose, v: Vec3): Vec3 => { const r = rot(p.q, v); return [r[0] + p.p[0], r[1] + p.p[1], r[2] + p.p[2]]; };
export const toLocal = (p: Pose, v: Vec3): Vec3 => rot(conj(p.q), [v[0] - p.p[0], v[1] - p.p[1], v[2] - p.p[2]]);
export const yawQuat = (a: number): Quat => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
export const yawOf = (q: Quat) => { const f = rot(q, [0, 0, 1]); return Math.atan2(f[0], f[2]); };
export const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const xyz = (v: Vec3) => ({ x: v[0], y: v[1], z: v[2] });

/** Maillage d'une tuile de terrain ; les triangles qui boucheraient une tête de tunnel sont retirés. */
export function tileMesh(ix: number, iz: number, size = TILE, seg = SEG, sink = 0) {
  const n = seg + 1, pos = new Float32Array(n * n * 3), zone = new Uint8Array(n * n), st = size / seg, road = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ix * size + i * st, z = iz * size + j * st, g = ground(x, z), k = j * n + i;
    pos[k * 3] = x; pos[k * 3 + 1] = g.y - (g.zone === 1 ? sink : 0); pos[k * 3 + 2] = z; zone[k] = g.zone; road[k] = Math.min(g.road, 60);
  }
  const idx: number[] = [];
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    for (const [p, q, r] of [[a, c, b], [b, c, d]] as const) {
      const lo = Math.min(zone[p]!, zone[q]!, zone[r]!), hi = Math.max(zone[p]!, zone[q]!, zone[r]!);
      if (hi === 2 && (lo === 1 || (zone[p] === 1 || zone[q] === 1 || zone[r] === 1))) continue;
      idx.push(p, q, r);
    }
  }
  return { pos, idx: new Uint32Array(idx), road };
}
/** Ruban de chaussée avec accotements : la même géométrie est rendue et touchée. */
export function roadMesh(r: Road, from: number, to: number) {
  const prof: [number, number][] = [[-r.half - 2.2, -0.62], [-r.half - 0.7, -0.05], [-r.half, 0], [0, 0.05], [r.half, 0], [r.half + 0.7, -0.05], [r.half + 2.2, -0.62]];
  const k = prof.length, m = to - from + 1, pos = new Float32Array(m * k * 3), uv = new Float32Array(m * k * 2), idx: number[] = [];
  for (let i = 0; i < m; i++) {
    const q = r.samples[from + i]!;
    prof.forEach(([o, dy], j) => {
      const e = (i * k + j) * 3; pos[e] = q.x + q.tz * o; pos[e + 1] = q.y + dy - r.index * 0.012; pos[e + 2] = q.z - q.tx * o;
      uv[(i * k + j) * 2] = o; uv[(i * k + j) * 2 + 1] = q.s;
    });
    if (i) for (let j = 0; j < k - 1; j++) { const a = (i - 1) * k + j, b = a + 1, c = a + k, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  return { pos, uv, idx: new Uint32Array(idx) };
}

export interface Drive { throttle: number; brake: number; steer: number; hand: boolean }
export const IDLE: Drive = { throttle: 0, brake: 0, steer: 0, hand: true };
export interface Wheel { x: number; y: number; z: number; r: number; steer: boolean; drive: boolean; comp: number; spin: number; grounded: boolean; slip: number; jockey: boolean }
export interface Mod {
  id: string; owner: string; spec: ModuleSpec; lay: Layout; body: RAPIER.RigidBody; wheels: Wheel[]; mass: number; load: number; /** centre du chargement, repère du module */ centre: Vec3;
  tow: string | null; next: string | null; joint: RAPIER.ImpulseJoint | null; steer: number; still: number; frozen: boolean; carried: boolean; /** groupe où vit le corps ; aucun quand personne n'est à portée */ g: Groupe | null; /** pose exacte d'un corps figé ou endormi */ ancre: Pose | null; /** retenu en l'air faute de sol : l'élan à lui rendre */ tenu?: { v: RAPIER.Vector; w: RAPIER.Vector } | null;
  /** ce que le moteur donne */ elan: Elan; meca?: Meca; grip: number; ghost: Set<string>; pv: Vec3; surface: Surface; kinematic: boolean;
  /** part de l'habitacle remplie d'eau, moteur étouffé, niveau de l'eau à cet endroit */ inonde: number; noye: boolean; niv: number | null; immerge: number;
}
export type Surface = 'asphalte' | 'gravier' | 'herbe' | 'dur';
const MU: Record<Surface, number> = { asphalte: 1.0, gravier: 0.72, herbe: 0.58, dur: 0.9 };
const REST = 0.27, SAG = 0.09;

/** Volume plein d'un objet posé dehors. `lourd` : il arrête aussi les véhicules. */
export interface Obstacle { /** un volume par tuile chargée où il se trouve */ cols: RAPIER.Collider[]; cle: string; x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; lourd: boolean }
/** Petit mobilier du décor : arrête un marcheur, se renverse sous un véhicule. `ox`, `oz` : l'objet affiché. */
interface Leger extends Obstacle { kg: number; ox: number; oz: number }
/** `y` : bas du volume. Sans volume connu, l'objet n'en avait pas, ou sa tuile n'est pas encore venue. */
interface Retire { x: number; y: number; z: number; vols: Volume[] }
/** Tuiles où peut être rangé un volume, une clé arrondie pouvant tomber de l'autre côté d'un bord. */
const tuilesDe = (r: { x: number; z: number }) => [...new Set([-0.05, 0.05].flatMap((a) => [-0.05, 0.05].map((b) => Math.floor((r.x + a) / TILE) + ',' + Math.floor((r.z + b) / TILE))))];
const memePlace = (r: { x: number; y: number; z: number }, x: number, bas: number, z: number) => Math.abs(r.x - x) < 0.05 && Math.abs(r.z - z) < 0.05 && Math.abs(r.y - bas) < 0.05;
/** Volume de décor retiré, en coordonnées du monde, avec de quoi le refaire. */
interface Volume { x: number; y: number; z: number; yaw: number; hx: number; hy: number; hz: number; leger: { kg: number; ox: number; oz: number } | null }
export interface Renverse { x: number; z: number; /** vitesse donnée */ vx: number; vz: number; kg: number }
/** Sous une toile tendue on passe : seul le mât arrête. Un tapis, une assiette ou un livre se franchissent. */
function volume(i: ItemEnt): Vec3 | null {
  const s = itemSize(i), haut = s[1]; if (i.def === 'auvent' || i.def === 'hamac') return null; if (i.def === 'parasol' && i.state.open) return [0.1, haut, 0.1];
  return haut < 0.08 || Math.max(s[0], s[2]) < 0.2 && haut < 0.35 ? null : s;
}
/** Point autour duquel la physique vit : un joueur, un convoi qui roule. `sol` : il fait aussi charger le terrain. */
interface Point { x: number; y: number | null; z: number; sol: boolean; loin?: boolean }
interface Tuile { k: string; i: number; j: number; b: RAPIER.RigidBody; /** tous ses corps, `b` en tête : un par morceau au jeu, où ajouter ou retirer un volume fait recompter tout le corps au pas suivant */ corps: RAPIER.RigidBody[]; /** mobilier léger encore debout, par case de 16 m */ legers: Map<string, Leger[]>; /** volumes des gisements, récolte ouverte */ gis?: RAPIER.Collider[] }
/**
 * Joueurs proches les uns des autres et tout ce qui les entoure. Rapier calcule en 32 bits : à 340 km du départ, ses positions avancent par pas de 3 cm.
 * Chaque groupe a donc son décalage, monde = moteur + (dx, dy, dz), qui garde ses corps à quelques kilomètres du zéro du moteur. Des multiples de 64 m : la conversion est exacte.
 * Rien ne sort de `Sim` en coordonnées du moteur.
 */
export class Groupe { dx = 0; dy = 0; dz = 0; /** milieu voulu, côté moteur */ place: Vec3 = [0, 0, 0]; pts: Point[] = []; tuiles = new Map<string, Tuile>(); /** tuiles promises à un autre groupe */ cede = new Set<string>(); mort = false; /** ce que ses volumes occupent encore dans le moteur jusqu'au prochain pas, points partis compris */ reste: Boite | null = null }
/** Deux points se rejoignent sous JOINT mètres, se séparent au-delà de SEPARE ; un groupe ne s'étire pas au-delà d'ETENDUE, sauf joueurs vraiment proches. */
const JOINT = 560, SEPARE = 880, ETENDUE = 4096, COTE = 200, DERIVE = 1024, PRES = 500, LOIN = 600, PORTEE = 700, BORD = 640, HAUT = 512;
/** Emplacements dans le moteur, du plus proche de zéro au plus lointain. */
const PLACES: Vec3[] = []; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) for (let y = -1; y <= 1; y++) PLACES.push([x * 2048, y * 1536, z * 2048]); PLACES.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const rond = (v: number) => Math.round(v / 64) * 64, ecart = (a: { x: number; z: number }, x: number, z: number) => Math.max(Math.abs(a.x - x), Math.abs(a.z - z));
const pres = (g: Groupe, x: number, z: number) => { let d = Infinity; for (const p of g.pts) d = Math.min(d, ecart(p, x, z)); return d; };
const voisine = (g: Groupe, i: number, j: number) => g.pts.some((p) => p.sol && Math.abs(p.x - (i + 0.5) * TILE) < TILE * 1.4 && Math.abs(p.z - (j + 0.5) * TILE) < TILE * 1.4);
type Boite = [number, number, number, number, number, number];
/** Emprise d'un groupe dans le monde : x, y, z au plus petit puis au plus grand. */
const emprise = (g: Groupe): Boite => { const b: Boite = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (const p of g.pts) { const y = p.y ?? 0; b[0] = Math.min(b[0], p.x - BORD); b[1] = Math.min(b[1], y - HAUT); b[2] = Math.min(b[2], p.z - BORD); b[3] = Math.max(b[3], p.x + BORD); b[4] = Math.max(b[4], y + HAUT); b[5] = Math.max(b[5], p.z + BORD); } return b; };
const croise = (a: Boite, da: Vec3, m: number, b: Boite, g: Groupe) => a[0] - da[0] - m < b[3] - g.dx && a[3] - da[0] + m > b[0] - g.dx && a[1] - da[1] < b[4] - g.dy && a[4] - da[1] > b[1] - g.dy && a[2] - da[2] - m < b[5] - g.dz && a[5] - da[2] + m > b[2] - g.dz;
const unir = (a: Boite | null, b: Boite): Boite => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4]), Math.max(a[5], b[5])] : b;
/** Rotation `b` dans le repère de `a`. */
const composer = (a: RAPIER.Rotation, b: RAPIER.Rotation) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
/** Triangles, puis volumes simples, posés d'un même élan : à peu près une milliseconde chacun. */ const TRIANGLES = 2048, BOITES = 200, TRONCS = 300, LEGERS = 100, ROCHERS = 10;
/** Coupe un maillage en bandes de TRIANGLES. Les sommets se suivent rangée par rangée : chaque bande n'emporte que les siens. */
export function* bandes(m: { pos: Float32Array; idx: Uint32Array }): Generator<{ pos: Float32Array; idx: Uint32Array }> {
  for (let a = 0; a < m.idx.length; a += TRIANGLES * 3) { const idx = m.idx.slice(a, a + TRIANGLES * 3); let p = Infinity, g = 0; for (const v of idx) { if (v < p) p = v; if (v > g) g = v; } for (let e = 0; e < idx.length; e++) idx[e]! -= p; yield { pos: m.pos.slice(p * 3, (g + 1) * 3), idx }; }
}
const placeDe = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
export class Sim {
  /** objets posés dans le monde, pleins pour les marcheurs */ obstacles = new Map<string, Obstacle>(); private parCol = new Map<number, Obstacle>();
  /** objets posés, par tuile */ private poses = new Map<string, Set<Obstacle>>(); /** ce qui vient d'être renversé, à vider par qui l'affiche */ renverses: Renverse[] = [];
  /** mobilier léger couché, par place d'origine : une tuile rechargée ne le redresse pas. Oublié quand plus personne n'est à 400 m ; au-delà de 400, le plus ancien d'abord. */ readonly couches = new Map<string, Renverse>(); private menage = 0;
  /** Décor emporté par un joueur, par clé donnée par le serveur : son volume n'existe plus, et une tuile rechargée ne le recrée pas. */ private retires = new Map<string, Retire>();
  world: RAPIER.World; mods = new Map<string, Mod>(); wetness = 0;
  /** groupes vivants ; dans Rives un seul, sans décalage */ private groupes: Groupe[] = []; private morts: Groupe[] = []; private seul: Groupe | null = null; private sale = false; private surf = new Map<number, Surface>(); private byCollider = new Map<number, string>();
  /** ponts des bacs en service */ bacs = new Map<string, { b: FicheBac; corps: RAPIER.RigidBody; x: number; z: number; g: Groupe | null; /** groupe du dernier pas : ailleurs, les requêtes ne le voient pas encore */ vu: Groupe | null }>(); private vBacs = -1; events = new RAPIER.EventQueue(true);
  hooks: RAPIER.PhysicsHooks; /** ponts élévateurs : plateau cinématique, colonnes fixes */ ponts = new Map<string, { p: Pont; corps: RAPIER.RigidBody; fixe: RAPIER.RigidBody; rampes: RAPIER.Collider[]; h: number; g: Groupe | null; vu: Groupe | null }>(); private vPonts = -1;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = DT; this.world.numSolverIterations = 10;
    // après chaque pas, Rapier refait le tour de tous les volumes pour y chercher des corps mous qui se seraient déchirés : il n'y en a pas, et ce tour coûtait plus que la physique
    this.world.mapNewSoftBodies = () => {};
    if (!actif) this.groupes.push(this.seul = new Groupe()); const fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    // sur le continent, chaussées, murs et glissières viennent avec chaque tuile
    if (!actif) for (const r of ROADS) for (let i = 0; i < r.samples.length - 1; i += 100) {
      const m = roadMesh(r, i, Math.min(i + 100, r.samples.length - 1));
      const c = this.world.createCollider(RAPIER.ColliderDesc.trimesh(m.pos, m.idx).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.6), fixed);
      this.surf.set(c.handle, r.surface);
    }
    for (const b of BOXES) if (!b.ghost) {
      const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z)
        .setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) }).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.3), fixed);
      this.surf.set(c.handle, 'dur');
    }
    for (const g of RAILS) { const r = ROADS[g.road]!; for (let i = g.from; i < g.to; i += 2) {
      const a = r.samples[i]!, b = r.samples[Math.min(i + 2, g.to)]!, o = (r.half + 0.75) * g.side;
      const ax = a.x + a.tz * o, az = a.z - a.tx * o, bx = b.x + b.tz * o, bz = b.z - b.tx * o, l = Math.hypot(bx - ax, bz - az), w = Math.atan2(bx - ax, bz - az);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.06, 0.45, l / 2 + 0.05).setTranslation((ax + bx) / 2, (a.y + b.y) / 2 + 0.4, (az + bz) / 2)
        .setRotation({ x: 0, y: Math.sin(w / 2), z: 0, w: Math.cos(w / 2) }).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.15), fixed);
    } }
    if (!actif) for (const r of ROADS) this.tunnel(r, fixed);
    this.suivreBacs();
    this.suivrePonts();
    this.hooks = {
      filterContactPair: (c1, c2) => {
        const a = this.mods.get(this.byCollider.get(c1) ?? ''), b = this.mods.get(this.byCollider.get(c2) ?? '');
        if (a && b && (a.ghost.has(b.owner) || b.ghost.has(a.owner))) return RAPIER.SolverFlags.EMPTY;
        return RAPIER.SolverFlags.COMPUTE_IMPULSE;
      }, filterIntersectionPair: () => false,
    } as RAPIER.PhysicsHooks;
  }
  /** Colonnes et boîtier fixes ; chemins, traverses et rampes sur un corps qui monte. Baissé, tout se franchit en roulant. */
  private pont(p: Pont) {
    const g = this.groupeA([p.x, p.y, p.z], PRES), x0 = p.x - (g?.dx ?? 0), y0 = p.y - (g?.dy ?? 0), z0 = p.z - (g?.dz ?? 0), fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x0, y0, z0).setEnabled(!!g));
    const q = { x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }, corps = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x0, y0, z0).setRotation(q).setEnabled(!!g)), rampes: RAPIER.Collider[] = [];
    const mettre = (d: RAPIER.ColliderDesc, b: RAPIER.RigidBody) => { const c = this.world.createCollider(d.setCollisionGroups(groups(HW, 0xffff)).setFriction(0.5), b); this.surf.set(c.handle, 'dur'); return c; }, fixe = (hx: number, hy: number, hz: number, x: number, y: number, z: number) => { const [a, , c] = pontMonde(p, x, 0, z); mettre(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(a - p.x, y, c - p.z).setRotation(q), fixed); };
    for (const x of [-1, 1]) for (const z of [-1, 1]) fixe(PONT.pc, PONT.ph / 2, PONT.pc, x * PONT.px, PONT.ph / 2, z * PONT.pz); fixe(0.08, 0.48, 0.17, PONT.cx, PONT.cy - 0.22, PONT.cz);
    const e = PONT.bas / 2 - 0.01, m = (PONT.int + PONT.ext) / 2, l = (PONT.ext - PONT.int) / 2, pente = Math.atan2(PONT.bas, PONT.rampe);
    for (const x of [-1, 1]) { mettre(RAPIER.ColliderDesc.cuboid(l, e, PONT.len / 2).setTranslation(x * m, PONT.bas - e, 0), corps);
      for (const z of [-1, 1]) rampes.push(mettre(RAPIER.ColliderDesc.cuboid(l, 0.02, Math.hypot(PONT.rampe, PONT.bas) / 2).setTranslation(x * m, PONT.bas / 2 - 0.02, z * (PONT.len / 2 + PONT.rampe / 2)).setRotation({ x: Math.sin(z * pente / 2), y: 0, z: 0, w: Math.cos(pente / 2) }), corps)); }
    for (const z of [-1, 1]) mettre(RAPIER.ColliderDesc.cuboid(PONT.px - PONT.pc - 0.01, e, 0.1).setTranslation(0, PONT.bas - e - 0.004, z * PONT.pz), corps);
    this.ponts.set(p.id, { p, corps, fixe: fixed, rampes, h: 0, g, vu: null });
  }
  /** Ponts de la région : ceux qui entrent dans `PONTS` prennent corps, les autres s'effacent. */
  suivrePonts() {
    if (this.vPonts === suiviPonts.version) return; this.vPonts = suiviPonts.version; const ici = new Set(PONTS.map((p) => p.id));
    for (const [id, k] of this.ponts) if (!ici.has(id)) { for (const b of [k.corps, k.fixe]) { for (let c = 0; c < b.numColliders(); c++) this.surf.delete(b.collider(c).handle); this.world.removeRigidBody(b); } this.ponts.delete(id); }
    for (const p of PONTS) if (!this.ponts.has(p.id)) this.pont(p);
  }
  /** Bacs de la région : un corps mobile par pont, avec ses deux garde-corps. */
  suivreBacs() {
    if (this.vBacs === suiviBacs.version) return; this.vBacs = suiviBacs.version;
    for (const [id, k] of this.bacs) if (!BACS.includes(k.b)) { for (let c = 0; c < k.corps.numColliders(); c++) this.surf.delete(k.corps.collider(c).handle); this.world.removeRigidBody(k.corps); this.bacs.delete(id); }
    for (const b of BACS) if (!this.bacs.has(b.id)) {
      const { x: bx, z: bz } = b.west, g = this.groupeA([bx, b.deckY, bz], PRES), corps = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bx - (g?.dx ?? 0), b.deckY - (g?.dy ?? 0), bz - (g?.dz ?? 0)).setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) }).setEnabled(!!g));
      const fc = (hx: number, hy: number, hz: number, x: number, y: number, z: number) => this.surf.set(this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.5), corps).handle, 'dur');
      fc(b.len / 2, 0.25, b.wid / 2, 0, -0.25, 0); for (const k of [-1, 1]) fc(b.len / 2 - 0.5, 0.55, 0.08, 0, 0.55, k * (b.wid / 2 - 0.1)); this.bacs.set(b.id, { b, corps, x: bx, z: bz, g, vu: null });
    }
  }
  /** Amène le plateau à la hauteur `h` au prochain pas ; `saut` l'y place d'un coup. Les rampes se relèvent dès qu'il quitte le sol. */
  movePont(id: string, h: number, saut = false) {
    const k = this.ponts.get(id); if (!k || k.h === h && !saut) return; k.h = h; const g = k.g; if (g) { const v = { x: k.p.x - g.dx, y: k.p.y + h - g.dy, z: k.p.z - g.dz }; if (saut) k.corps.setTranslation(v, true); k.corps.setNextKinematicTranslation(v); } const bas = h < 0.02; for (const c of k.rampes) if (c.isEnabled() !== bas) c.setEnabled(bas);
  }
  private tunnel(r: Road, fixed: RAPIER.RigidBody) {
    for (let i = 0; i < r.samples.length - 4; i += 4) { const a = r.samples[i]!, b = r.samples[i + 4]!; if (!a.tunnel || !b.tunnel) continue;
      const w = Math.atan2(b.x - a.x, b.z - a.z), q = { x: 0, y: Math.sin(w / 2), z: 0, w: Math.cos(w / 2) };
      for (const k of [-1, 1]) this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 3.2, 4.1).setTranslation((a.x + b.x) / 2 + a.tz * k * (r.half + 1.7), (a.y + b.y) / 2 + 2.4, (a.z + b.z) / 2 - a.tx * k * (r.half + 1.7))
        .setRotation(q).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.2), fixed); }
  }

  // ------------------------------------------------------------- groupes et décalages
  /** Groupe dont un point est le plus proche, à moins de `r` mètres. */
  groupeA(p: Vec3, r = PORTEE): Groupe | null { if (this.seul) return this.seul; let g: Groupe | null = null; for (const q of this.groupes) { const d = pres(q, p[0], p[2]); if (d < r) { r = d; g = q; } } return g; }
  /** Répartit joueurs et convois en groupes. Les corps, eux, changent de repère juste avant le prochain calcul du moteur : les rayons du pas en cours restent justes. */
  private grouper(points: readonly (readonly [number, number, number?, boolean?])[]) {
    const P: Point[] = points.map(([x, z, y, loin]) => ({ x, z, y: y ?? null, sol: true, loin })); for (const m of this.mods.values()) if (!m.kinematic && !m.frozen && !m.carried) { const p = this.pose(m).p; P.push({ x: p[0], y: p[1], z: p[2], sol: false }); }
    for (const g of this.groupes) if (g.pts.length) g.reste = unir(g.reste, emprise(g));
    const n = P.length, L = P.map((p) => { let g: Groupe | null = null, d = SEPARE; for (const q of this.groupes) for (const o of q.pts) { const e = ecart(o, p.x, p.z); if (e < d) { d = e; g = q; if (p.y === null) p.y = o.y; } } p.y ??= ground(p.x, p.z).y; return g; });
    const A: [number, number, number][] = []; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const d = ecart(P[i]!, P[j]!.x, P[j]!.z); if (d < (L[i] && L[i] === L[j] ? SEPARE : JOINT)) A.push([d, i, j]); }
    // du lien le plus court au plus long : quand un groupe s'étire trop, c'est le plus grand vide qui le coupe
    const chef = P.map((_, i) => i), E = P.map((p) => [p.x, p.z, p.x, p.z]), de = (i: number): number => { while (chef[i] !== i) i = chef[i] = chef[chef[i]!]!; return i; }; A.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j] of A) { const a = de(i), b = de(j); if (a === b) continue; const u = E[a]!, v = E[b]!, w = [Math.min(u[0]!, v[0]!), Math.min(u[1]!, v[1]!), Math.max(u[2]!, v[2]!), Math.max(u[3]!, v[3]!)]; if (d >= COTE && Math.max(w[2]! - w[0]!, w[3]! - w[1]!) > (L[i] === L[j] ? ETENDUE * 1.25 : ETENDUE)) continue; chef[b] = a; E[a] = w; }
    const lots = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const c = de(i), l = lots.get(c); if (l) l.push(i); else lots.set(c, [i]); }
    const choix = [...lots.values()].map((l) => { const v = new Map<Groupe, number>(); for (const i of l) if (L[i]) v.set(L[i]!, (v.get(L[i]!) ?? 0) + 1); let g: Groupe | null = null, k = 0; for (const [q, e] of v) if (e > k) { k = e; g = q; } return { l, g, k }; }).sort((a, b) => b.k - a.k), pris = new Set<Groupe>(), neufs: Groupe[] = [];
    for (const c of choix) { let g = c.g; if (!g || pris.has(g)) { g = this.revenant(c.l.map((i) => P[i]!)); if (!g) neufs.push(g = new Groupe()); } pris.add(g); g.pts = c.l.map((i) => P[i]!); }
    for (const g of this.groupes) if (!pris.has(g)) { g.mort = true; g.pts = []; this.morts.push(g); }
    this.groupes = [...pris]; for (const g of neufs) this.placer(g); this.sale = true;
  }
  /** On revient, avant tout pas, là où un groupe vient de mourir : il reprend du service avec son décalage et ses tuiles, que les requêtes voient toujours. Un groupe neuf devrait attendre qu'on les lui passe. */
  private revenant(l: Point[]): Groupe | null {
    const i = this.morts.findIndex((g) => { const b = g.reste; return !!b && l.some((p) => p.x > b[0] && p.x < b[3] && p.z > b[2] && p.z < b[5]); }); if (i < 0) return null; const g = this.morts.splice(i, 1)[0]!; g.mort = false; return g;
  }
  /** Places prises dans le moteur, `g` mis à part. Un groupe mort en fait partie : ses volumes y restent jusqu'au pas, et le sol d'un autre s'y mêlerait. */
  private occupes(g: Groupe): [Boite, Groupe][] {
    const L: [Boite, Groupe][] = []; for (const q of [...this.groupes, ...this.morts]) if (q !== g) { const b = q.pts.length ? unir(q.reste, emprise(q)) : q.reste; if (b) L.push([b, q]); } return L;
  }
  /** Choisit le décalage d'un groupe : l'emplacement libre le plus proche du zéro du moteur. */
  private placer(g: Groupe) {
    this.demonter(Infinity); // rien ne doit rester des sols quittés là où un groupe s'installe
    const b = emprise(g), c: Vec3 = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], autres = this.occupes(g); let d: Vec3 = [0, 0, 0];
    for (const p of PLACES) { d = [rond(c[0] - p[0]), rond(c[1] - p[1]), rond(c[2] - p[2])]; g.place = p; if (!autres.some(([e, q]) => croise(b, d, BORD * 0.6, e, q))) break; }
    [g.dx, g.dy, g.dz] = d;
  }
  /** Repère à revoir : le groupe s'est éloigné de sa place, ou un autre arrive dessus. */
  private deborde(g: Groupe) {
    const b = emprise(g); if (Math.abs((b[0] + b[3]) / 2 - g.dx - g.place[0]) > DERIVE || Math.abs((b[2] + b[5]) / 2 - g.dz - g.place[2]) > DERIVE || Math.abs((b[1] + b[4]) / 2 - g.dy - g.place[1]) > HAUT) return true;
    const d: Vec3 = [g.dx, g.dy, g.dz]; return this.groupes.some((q) => q !== g && q.pts.length > 0 && croise(b, d, 0, emprise(q), q));
  }
  /** Applique ce que `grouper` a décidé : translations, passages d'un groupe à l'autre, réveils et mises en sommeil. */
  private deplacer() {
    if (!this.sale || this.seul) return; this.sale = false; for (const g of [...this.groupes, ...this.morts]) g.reste = null; // tout est recalé avant le pas
    for (const m of this.mods.values()) if (!m.g && !m.kinematic && !m.frozen && !m.carried && !this.groupeA(this.pose(m).p, PRES)) { const p = this.pose(m).p, g = new Groupe(); g.pts = [{ x: p[0], y: p[1], z: p[2], sol: false }]; this.groupes.push(g); this.placer(g); }
    for (const g of this.groupes) if (g.pts.length && this.deborde(g)) {
      const x = g.dx, y = g.dy, z = g.dz; this.placer(g); const ex = x - g.dx, ey = y - g.dy, ez = z - g.dz; if (!ex && !ey && !ez) continue;
      for (const t of g.tuiles.values()) this.caler(t, g); if (this.chantier?.g === g) this.caler(this.chantier.t, g); for (const k of this.ponts.values()) if (k.g === g) this.calerPont(k); for (const k of this.bacs.values()) if (k.g === g) this.calerBac(k);
      for (const m of this.mods.values()) if (m.g === g) this.decaler(m, ex, ey, ez);
    }
    const donner = (de: Groupe, t: Tuile) => { const a = this.groupes.find((q) => q !== de && !q.tuiles.has(t.k) && voisine(q, t.i, t.j)); if (!a) { this.liberer(de, t); return; } de.tuiles.delete(t.k); if (this.chantier?.g === a && this.chantier.t.k === t.k) { /* la même s'y montait : la tuile entière la remplace, l'ébauche s'en va */ this.adieux.push(...this.chantier.t.corps); this.chantier = null; } a.tuiles.set(t.k, t); this.caler(t, a); };
    for (const g of this.groupes) { for (const k of g.cede) { const t = g.tuiles.get(k); if (t && !voisine(g, t.i, t.j)) donner(g, t); } g.cede.clear(); } for (const g of this.morts) for (const t of [...g.tuiles.values()]) donner(g, t);
    for (const m of this.mods.values()) { if (m.tow && this.mods.has(m.tow)) continue; const p = this.pose(m).p, c = this.chain(m.id), actifs = c.some((q) => !q.kinematic && !q.frozen && !q.carried), g = actifs ? this.groupeA(p) : this.proche(m.g, p[0], p[2]); for (const q of c) this.passer(q, g); }
    for (const k of this.ponts.values()) { const g = this.proche(k.g, k.p.x, k.p.z); if (g !== k.g) { k.g = g; for (const b of [k.corps, k.fixe]) b.setEnabled(!!g); if (g) this.calerPont(k); } }
    for (const k of this.bacs.values()) { const g = this.proche(k.g, k.x, k.z); if (g !== k.g) { k.g = g; k.corps.setEnabled(!!g); if (g) this.calerBac(k); } }
    this.morts.length = 0;
  }
  /** Groupe d'une chose immobile : elle garde le sien tant qu'il est à portée et qu'aucun autre n'est tout près. */
  private proche(g: Groupe | null, x: number, z: number): Groupe | null {
    const n = this.groupeA([x, 0, z], LOIN); if (!n || n === g) return n; const d = pres(n, x, z), e = g && !g.mort ? pres(g, x, z) : Infinity; if (e < PRES && d > 100) return g; return d < PRES ? n : e < LOIN ? g : null;
  }
  private caler(t: Tuile, g: Groupe) { const o = { x: t.i * TILE - g.dx, y: -g.dy, z: t.j * TILE - g.dz }; for (const b of t.corps) b.setTranslation(o, false); }
  private calerPont(k: { p: Pont; corps: RAPIER.RigidBody; fixe: RAPIER.RigidBody; h: number; g: Groupe | null }) { const g = k.g!, v = { x: k.p.x - g.dx, y: k.p.y - g.dy, z: k.p.z - g.dz }; k.fixe.setTranslation(v, false); this.glisser(k.corps, { ...v, y: v.y + k.h }); }
  private calerBac(k: { b: FicheBac; corps: RAPIER.RigidBody; x: number; z: number; g: Groupe | null }) { const g = k.g!; this.glisser(k.corps, { x: k.x - g.dx, y: k.b.deckY - g.dy, z: k.z - g.dz }); }
  /** Mène un corps cinématique à `v` au prochain pas, comme si son repère n'avait pas changé : il garde sa vitesse. */
  private glisser(b: RAPIER.RigidBody, v: { x: number; y: number; z: number }) { const n = b.nextTranslation(), t = b.translation(); b.setTranslation({ x: v.x - (n.x - t.x), y: v.y - (n.y - t.y), z: v.z - (n.z - t.z) }, false); b.setNextKinematicTranslation(v); }
  private decaler(m: Mod, ex: number, ey: number, ez: number) {
    const b = m.body, g = m.g!; if (m.ancre) { const p = m.ancre.p; b.setTranslation({ x: p[0] - g.dx, y: p[1] - g.dy, z: p[2] - g.dz }, false); return; }
    if (b.isKinematic()) { const n = b.nextTranslation(); this.glisser(b, { x: n.x + ex, y: n.y + ey, z: n.z + ez }); } else { const t = b.translation(); b.setTranslation({ x: t.x + ex, y: t.y + ey, z: t.z + ez }, false); }
  }
  /** Fait passer un module dans un groupe, ou l'endort quand il n'y a personne à portée. */
  private passer(m: Mod, g: Groupe | null) {
    const a = m.g; if (a === g) return; if (!g) { m.ancre = this.pose(m); m.g = null; m.body.setEnabled(false); return; }
    m.g = g; if (a) { this.decaler(m, a.dx - g.dx, a.dy - g.dy, a.dz - g.dz); return; } const { p, q } = m.ancre!; m.body.setEnabled(true); m.body.setTranslation({ x: p[0] - g.dx, y: p[1] - g.dy, z: p[2] - g.dz }, true); m.body.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true); if (!m.frozen) m.ancre = null;
  }

  /** Premier obstacle fixe sur un rayon, en coordonnées du monde : distance et normale. */
  rayon(o: Vec3, d: Vec3, max: number, groupes = RAY_GROUND): { t: number; n: Vec3 } | null { // une tuile incomplète ne répond pas : son sol sans ses rochers ferait croire la place libre
    const g = this.groupeA(o); if (!g) return null; const h = this.world.castRayAndGetNormal(new RAPIER.Ray({ x: o[0] - g.dx, y: o[1] - g.dy, z: o[2] - g.dz }, xyz(d)), max, true, undefined, groupes, undefined, undefined, this.entiere()); let t = h ? h.timeOfImpact : Infinity, n = h?.normal;
    if (this.neuves.length) { const l = Math.hypot(d[0], d[2]) * max / 2, r = new RAPIER.Ray({ x: o[0] - g.dx, y: o[1] - g.dy, z: o[2] - g.dz }, xyz(d)); for (const c of this.neufsPres(g, o[0] - g.dx + d[0] * max / 2, o[2] - g.dz + d[2] * max / 2, l, groupes)) { const q = c.castRayAndGetNormal(r, max, true); if (q && q.timeOfImpact < t) { t = q.timeOfImpact; n = q.normal; } } }
    for (const e of this.engins(g, o, max * Math.hypot(d[0], d[2]), groupes)) { const q = e.f.castRayAndGetNormal(new RAPIER.Ray({ x: 0, y: 0, z: 0 }, xyz(d)), e.p, e.q, max, true); if (q && q.timeOfImpact < t) { t = q.timeOfImpact; n = q.normal; } }
    return n ? { t, n: [n.x, n.y, n.z] } : null;
  }
  /** Une forme posée là touche-t-elle du solide ? */
  touche(p: Vec3, q: Quat, forme: RAPIER.Shape, groupes = RAY_GROUND): boolean { const g = this.groupeA(p); if (!g) return false; const v = { x: p[0] - g.dx, y: p[1] - g.dy, z: p[2] - g.dz }, w = { x: q[0], y: q[1], z: q[2], w: q[3] };
    return !!this.world.intersectionWithShape(v, w, forme, undefined, groupes, undefined, undefined, this.entiere()) || (this.neuves.length > 0 && this.neufsPres(g, v.x, v.z, 8, groupes).some((c) => c.intersectsShape(forme, v, w))) || this.engins(g, p, 8, groupes).some((e) => e.f.intersectsShape(e.p, e.q, forme, { x: 0, y: 0, z: 0 }, w)); }
  /** Tuiles posées par un chargement immédiat : Rapier ne montre leurs volumes aux requêtes qu'au pas suivant. D'ici là on les interroge un à un, sinon on placerait quelqu'un dans un mur ou un rocher. */
  private neuves: { g: Groupe; t: Tuile }[] = []; private neufs: { g: Groupe; c: RAPIER.Collider; x: number; z: number; r: number }[] | null = null;
  private neufsPres(g: Groupe, x: number, z: number, r: number, groupes: number): RAPIER.Collider[] {
    const L = this.neufs ??= this.neuves.flatMap((e) => e.t.corps.map((b) => [e, b] as const)).flatMap(([e, b]) => Array.from({ length: b.numColliders() }, (_, k) => { const c = b.collider(k), v = c.translation(), h = c.shape.type === RAPIER.ShapeType.Cuboid ? c.halfExtents() : null; return { g: e.g, c, x: v.x, z: v.z, r: h ? Math.hypot(h.x, h.z) : c.shape.type === RAPIER.ShapeType.TriMesh ? Infinity : 8 }; }));
    return L.filter((e) => { if (e.g !== g || Math.hypot(e.x - x, e.z - z) > e.r + r || !e.c.isValid()) return false; const k = e.c.collisionGroups(); return !!((k >>> 16) & groupes & 0xffff) && !!((groupes >>> 16) & k & 0xffff); }).map((e) => e.c);
  }
  /** Ponts élévateurs et bacs proches qu'aucun pas n'a encore montrés dans ce groupe : volumes et poses, comptés depuis `o`. */
  private engins(g: Groupe, o: Vec3, r: number, groupes: number): { f: RAPIER.Shape; p: RAPIER.Vector; q: RAPIER.Rotation }[] {
    const L: { f: RAPIER.Shape; p: RAPIER.Vector; q: RAPIER.Rotation }[] = [], ajoute = (b: RAPIER.RigidBody, x: number, y: number, z: number, sans?: RAPIER.Collider[]) => { const w = b.rotation(), Q: Quat = [w.x, w.y, w.z, w.w]; for (let i = 0; i < b.numColliders(); i++) { const c = b.collider(i), k = c.collisionGroups(); if (sans?.includes(c) || !((k >>> 16) & groupes & 0xffff) || !((groupes >>> 16) & k & 0xffff)) continue; const t = c.translationWrtParent()!, u = c.rotationWrtParent()!, d = rot(Q, [t.x, t.y, t.z]); L.push({ f: c.shape, p: { x: x - o[0] + d[0], y: y - o[1] + d[1], z: z - o[2] + d[2] }, q: composer(w, u) }); } };
    for (const k of this.ponts.values()) if (k.vu !== g && Math.hypot(k.p.x - o[0], k.p.z - o[2]) < r + 8) { ajoute(k.fixe, k.p.x, k.p.y, k.p.z); ajoute(k.corps, k.p.x, k.p.y + k.h, k.p.z, k.h < 0.02 ? undefined : k.rampes); }
    for (const k of this.bacs.values()) if (k.vu !== g && Math.hypot(k.x - o[0], k.z - o[2]) < r + k.b.len) ajoute(k.corps, k.x, k.b.deckY, k.z);
    return L;
  }
  /** Point du moteur, près d'un module, ramené dans le monde. */
  versMonde(m: Mod, x: number, y: number, z: number): Vec3 { const g = m.g; return g ? [x + g.dx, y + g.dy, z + g.dz] : [x, y, z]; }
  /** Décalages en service, pour les mesures. */
  reperes() { return this.groupes.map((g) => ({ d: [g.dx, g.dy, g.dz] as Vec3, points: g.pts.length, tuiles: g.tuiles.size })); }

  /** Charge les tuiles autour des points donnés, [x, z] ou [x, z, y], et libère les autres. `budget` borne le travail par appel. `pour` : seul endroit, [x, y, z], dont le sol se calcule sur place s'il manque ; les autres attendent le leur. `morceaux` : au jeu, une tuile encore loin se monte en autant de morceaux par appel, au lieu d'arrêter l'image ; zéro, d'un coup. Quatrième valeur d'un point : personne n'y pose les pieds, rien n'y presse. */
  focus(points: readonly (readonly [number, number, number?, boolean?])[], radius = 150, budget = 2, pour?: Vec3, morceaux = 0): boolean {
    const presse = (k: string) => { if (!pour) return true; const [i, j] = k.split(',').map(Number) as [number, number]; return Math.max(i * TILE - pour[0], pour[0] - (i + 1) * TILE, j * TILE - pour[2], pour[2] - (j + 1) * TILE) <= radius; };
    if (this.seul) this.seul.pts = points.map(([x, z]) => ({ x, y: 0, z, sol: true })); else this.grouper(points); this.suivrePonts(); this.suivreBacs(); this.etale = morceaux > 0; this.demonter(morceaux ? morceaux * BOITES : Infinity);
    this.avancer(morceaux, budget > 50);
    if (this.couches.size && ++this.menage % 60 === 0) for (const [k, r] of this.couches) if (!points.some(([x, z]) => Math.hypot(x - r.x, z - r.z) < 400)) this.couches.delete(k);
    for (const g of this.groupes) for (const t of g.tuiles.values()) if (!voisine(g, t.i, t.j) && !g.pts.some((p) => p.sol && t.i >= Math.floor((p.x - radius) / TILE) && t.i <= Math.floor((p.x + radius) / TILE) && t.j >= Math.floor((p.z - radius) / TILE) && t.j <= Math.floor((p.z + radius) / TILE))) {
      // hystérésis : une tuile n'est libérée que loin de tous les points
      if (this.groupes.some((q) => q !== g && voisine(q, t.i, t.j) && !q.tuiles.has(t.k))) g.cede.add(t.k); else this.liberer(g, t);
    }
    actif?.devancer(points); if (actif) for (const [x, z] of points) { // la tuile sous le point d'abord : le nombre de calculs en cours est compté
      const a = Math.floor(x / TILE), b = Math.floor(z / TILE); if (!this.chargee(a + ',' + b)) actif.prevoir(a, b, true);
      for (let i = Math.floor((x - radius - 170) / TILE); i <= Math.floor((x + radius + 170) / TILE); i++) for (let k = Math.floor((z - radius - 170) / TILE); k <= Math.floor((z + radius + 170) / TILE); k++) if (!this.chargee(i + ',' + k)) actif.prevoir(i, k);
    }
    let left = budget, tout = true; if (this.sansGis.size) for (const t of [...this.sansGis].slice(0, budget > 50 ? undefined : 1)) { this.sansGis.delete(t); this.garnir(t); } // une par image ; celle qui attend son canton repasse en queue
    for (const g of this.groupes) { const want = new Set<string>(); for (const { x, z, sol } of g.pts) if (sol) for (let i = Math.floor((x - radius) / TILE); i <= Math.floor((x + radius) / TILE); i++) for (let k = Math.floor((z - radius) / TILE); k <= Math.floor((z + radius) / TILE); k++) want.add(i + ',' + k);
      for (const k of want) { if (g.tuiles.has(k) || this.promise(k)) continue; if (left <= 0) return false; if (this.chantier && morceaux) { const [i, j] = k.split(',').map(Number) as [number, number]; if (this.chantier.t.k === k || !this.presse(g, i, j)) { tout = false; continue; } } if (this.addTile(g, k, budget > 50 && presse(k), morceaux)) { left--; if (budget > 50) { this.neuves.push({ g, t: g.tuiles.get(k)! }); this.neufs = null; } } else tout = false; } }
    return tout;
  }
  /** Tuiles sous les quatre coins d'un module, avec un peu de marge. */
  tuilesSous(m: Mod): string[] {
    const { p, q } = this.pose(m), y = yawOf(q), l = m.spec.len / 2 + 0.5, w = m.spec.wid / 2 + 0.3, s = Math.sin(y), c = Math.cos(y);
    return ([[l, w], [l, -w], [-l, w], [-l, -w]] as const).map(([a, b]) => Math.floor((p[0] + a * s + b * c) / TILE) + ',' + Math.floor((p[2] + a * c - b * s) / TILE));
  }
  /** Vrai si le sol est en service sous tout ce module, coins compris : sans lui, il tomberait dans le vide ou piquerait du nez au bord. `vu` : et déjà passé par un pas, donc visible des roues. */
  solPret(m: Mod, vu = false): boolean { const g = m.g; if (!g) return true;
    /* loin d'un bord de tuile, une seule à regarder */ const { p } = this.pose(m), r = Math.hypot(m.spec.len / 2 + 0.5, m.spec.wid / 2 + 0.3), i = Math.floor((p[0] - r) / TILE), j = Math.floor((p[2] - r) / TILE); if (i === Math.floor((p[0] + r) / TILE) && j === Math.floor((p[2] + r) / TILE)) return this.solLa(g, i + ',' + j, vu);
    return this.tuilesSous(m).every((k) => this.solLa(g, k, vu));
  }
  private solLa(g: Groupe, k: string, vu: boolean) { const t = g.tuiles.get(k); return !!t && !(vu && this.neuves.some((e) => e.t === t)); }
  /** Le sol manque-t-il sous les pieds de quelqu'un ? Seulement là où l'on retient. */
  sansSol(p: Vec3): boolean { const g = this.tenir ? this.groupeA(p) : null; return !!g && !this.solLa(g, Math.floor(p[0] / TILE) + ',' + Math.floor(p[2] / TILE), true); }
  /** Au serveur : un convoi réveillé dont le sol manque reste où il est, et reprend son élan quand il arrive. Le client a sa propre règle (`local.ts`). */ tenir = false;
  private garder() {
    if (this.tenir) for (const m of this.mods.values()) if (!(m.tow && this.mods.has(m.tow) || m.kinematic)) this.garderUn(this.chain(m.id));
  }
  private garderUn(c: Mod[]) {
    if (!this.tenir) return; let L: Mod[] | null = null; for (const q of c) if (q.g && !q.kinematic && !q.frozen && !q.carried) (L ??= []).push(q); if (!L) return;
    {
      if (c.every((q) => q.carried || this.solPret(q, true))) { for (const q of L) this.relacher(q); return; }
      for (const q of L) if (!q.tenu) { const v = q.body.linvel(), w = q.body.angvel(); q.tenu = { v: { x: v.x, y: v.y, z: v.z }, w: { x: w.x, y: w.y, z: w.z } }; q.body.setBodyType(RAPIER.RigidBodyType.Fixed, false); }
    }
  }
  private relacher(m: Mod) { const t = m.tenu; if (!t) return; m.tenu = null; m.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); m.body.setLinvel(t.v, true); m.body.setAngvel(t.w, true); }
  /** Tuile en cours de montage : hors service tant qu'il manque un morceau, donc jamais sous un véhicule. */ private chantier: { g: Groupe; t: Tuile; suite: Generator<void> } | null = null;
  private finir() { while (this.chantier) this.chantier.suite.next(); }
  /** Écarte des rayons les volumes d'une tuile qui se monte ou se démonte ; rien à écarter le reste du temps. */
  private entiere(): ((c: RAPIER.Collider) => boolean) | undefined { if (!this.chantier && !this.adieux.length) return undefined; const s = new Set(this.adieux.map((b) => b.handle)); if (this.chantier) for (const b of this.chantier.t.corps) s.add(b.handle); return (c) => !s.has(c.parent()?.handle ?? -1); }
  private avancer(morceaux: number, muettes = false) { if (!this.chantier) return; const { g, t, suite } = this.chantier; if (!morceaux || g.mort || this.presse(g, t.i, t.j)) { this.finir(); if (muettes) { this.neuves.push({ g, t }); this.neufs = null; } } else for (let n = morceaux; n-- && this.chantier;) suite.next(); }
  /** Entre deux `focus`, avance le montage et le démontage en cours : le serveur le fait à chaque pas, au lieu de tout garder pour un pas sur quatre. */
  etaler(morceaux: number) { this.demonter(morceaux * BOITES); this.avancer(morceaux); }
  /** Un point y est, ou presque : plus le temps d'étaler. */
  private presse(g: Groupe, i: number, j: number) { return g.pts.some((p) => p.sol && !p.loin && Math.max(i * TILE - p.x, p.x - (i + 1) * TILE, j * TILE - p.z, p.z - (j + 1) * TILE) < 40); }
  /** Clés des tuiles en service. */
  tuilesEnPlace() { const s = new Set<string>(); for (const g of this.groupes) for (const k of g.tuiles.keys()) s.add(k); return s; }
  private chargee(k: string) { return this.chantier?.t.k === k /* calculée, on la monte */ || this.groupes.some((g) => g.tuiles.has(k)) || this.morts.some((g) => g.tuiles.has(k)); }
  /** Tuile déjà en mémoire, qui change de groupe au prochain pas. */
  private promise(k: string) { return this.morts.some((g) => g.tuiles.has(k)) || this.groupes.some((g) => g.cede.has(k)); }
  /** Gisements pleins ? Suit l'interrupteur de la récolte, donné par le serveur : fermée, aucun volume et aucun calcul. */ private pleins = false; private sansGis = new Set<Tuile>();
  recolter(ouverte: boolean) {
    if (ouverte === this.pleins) return; this.pleins = ouverte; this.sansGis.clear();
    for (const g of [...this.groupes, ...this.morts]) for (const t of g.tuiles.values()) { if (ouverte) { this.sansGis.add(t); continue; } for (const c of t.gis ?? []) { this.surf.delete(c.handle); this.world.removeCollider(c, true); } delete t.gis; }
  }
  /** Attachés au corps de la tuile : ils se déplacent et disparaissent avec elle. */
  private garnir(t: Tuile) {
    const S = obstaclesGisements(t.i, t.j); if (!S) { this.sansGis.add(t); return; } this.sansGis.delete(t); if (!S.length) return; t.gis = [];
    for (let e = 0; e < S.length; e += 7) { const w = S[e + 3]! / 2, c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(S[e + 4]!, S[e + 5]!, S[e + 6]!).setTranslation(S[e]!, S[e + 1]!, S[e + 2]!).setRotation({ x: 0, y: Math.sin(w), z: 0, w: Math.cos(w) }).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.3), t.b); this.surf.set(c.handle, 'dur'); t.gis.push(c); }
  }
  /** Sols quittés, démontés peu à peu quand le jeu étale son travail ; toujours avant qu'un repère ne bouge. */ private adieux: RAPIER.RigidBody[] = []; private etale = false;
  private demonter(n: number) { const tour = n; while (this.adieux.length && n > 0) { const b = this.adieux[0]!, l = b.numColliders(); if (l > n && n < tour) return; if (l > n && l > BOITES * 2) { /* tuile montée d'un bloc à l'entrée */ for (let c = l - 1; n > 0; c--, n--) { const q = b.collider(c); this.surf.delete(q.handle); this.parCol.delete(q.handle); this.world.removeCollider(q, false); } return; } n -= Math.max(BOITES, l); /* un maillage n'est qu'un volume, mais long à retirer : un corps par morceau */ this.vider(b); this.adieux.shift(); } }
  private vider(b: RAPIER.RigidBody) { for (let c = b.numColliders() - 1; c >= 0; c--) { const q = b.collider(c); this.surf.delete(q.handle); this.parCol.delete(q.handle); this.world.removeCollider(q, false); } this.libres.push(b); }
  private liberer(g: Groupe, t: Tuile) {
    this.sansGis.delete(t); if (this.neuves.length) { this.neuves = this.neuves.filter((e) => e.t !== t); this.neufs = null; }
    const O = this.poses.get(t.k); if (O) for (const o of O) o.cols = o.cols.filter((c) => c.parent()?.handle !== t.b.handle);
    if (this.etale) this.adieux.push(...t.corps); else for (const b of t.corps) this.vider(b); g.tuiles.delete(t.k); g.cede.delete(t.k);
  }
  /** Faux quand le calcul de la tuile n'est pas terminé : on repassera. */
  private addTile(g: Groupe, k: string, toutDeSuite: boolean, morceaux: number): boolean {
    const [i, j] = k.split(',').map(Number) as [number, number]; if (actif) return this.tuileContinent(g, k, i, j, toutDeSuite, morceaux); const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()), m = tileMesh(i, j);
    const c = this.world.createCollider(RAPIER.ColliderDesc.trimesh(m.pos, m.idx).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.7), b);
    this.surf.set(c.handle, 'herbe');
    const n = TILE / TREE_CELL;
    for (let a = 0; a < n; a++) for (let e = 0; e < n; e++) for (const t of treesIn(i * n + a, j * n + e)) if (t.kind !== 2)
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(1.6, 0.2 * t.s).setTranslation(t.x, t.y + 1.4, t.z).setCollisionGroups(groups(HW, 0xffff)).setFriction(0.2), b);
    g.tuiles.set(k, { k, i, j, b, corps: [b], legers: new Map() }); return true;
  }
  /** Tout est posé depuis le coin de la tuile : seul le corps porte le décalage du groupe. */
  private tuileContinent(G: Groupe, k: string, i: number, j: number, toutDeSuite: boolean, morceaux: number): boolean {
    const t = actif!.tuile(i, j, toutDeSuite); if (!t) return false; const b = this.corpsDe(G, i, j), T0: Tuile = { k, i, j, b, corps: [b], legers: new Map() }, suite = this.monter(G, T0, t, morceaux > 0); if (!morceaux || this.presse(G, i, j)) { while (!suite.next().done); return true; }
    this.chantier = { g: G, t: T0, suite }; suite.next(); return !this.chantier;
  }
  /** Corps fixes vidés, prêts à resservir : en retirer un du moteur fait relire tous les volumes du monde, le vider ne coûte rien. */ private libres: RAPIER.RigidBody[] = [];
  private corpsDe(g: Groupe, i: number, j: number) { const x = i * TILE - g.dx, y = -g.dy, z = j * TILE - g.dz, b = this.libres.pop(); if (b) { b.setTranslation({ x, y, z }, false); return b; } return this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)); }
  /** Un morceau par tour ; la tuile n'entre en service qu'au dernier. */
  private *monter(G: Groupe, T0: Tuile, t: Collisions, fendre: boolean): Generator<void> {
    let b = T0.b; const neuf = () => { if (!fendre || !b.numColliders()) return; T0.corps.push(b = this.corpsDe(this.chantier?.t === T0 ? this.chantier.g : G, i, j)); }, { k, i, j } = T0, X = i * TILE, Z = j * TILE, g = groups(HW, 0xffff);
    for (const [m, s, f] of [[t.sol, 'herbe', 0.7], [t.dur, 'asphalte', 0.6], [t.meuble, 'gravier', 0.6]] as const) if (m) for (const q of bandes(m)) { this.surf.set(this.world.createCollider(RAPIER.ColliderDesc.trimesh(q.pos, q.idx).setCollisionGroups(g).setFriction(f), b).handle, s); yield; neuf(); }
    const R = this.retires.size ? [...this.retires.values()].filter((r) => tuilesDe(r).includes(k)) : null;
    const S = t.solides; for (let e = 0; e < S.length; e += 7) { if (e && e % (BOITES * 7) === 0) { yield; neuf(); } if (R?.length && this.manque(R, { x: X + S[e]!, y: S[e + 1]!, z: Z + S[e + 2]!, yaw: S[e + 3]!, hx: S[e + 4]!, hy: S[e + 5]!, hz: S[e + 6]!, leger: null })) continue; const w = S[e + 3]! / 2; this.surf.set(this.world.createCollider(RAPIER.ColliderDesc.cuboid(S[e + 4]!, S[e + 5]!, S[e + 6]!).setTranslation(S[e]!, S[e + 1]!, S[e + 2]!).setRotation({ x: 0, y: Math.sin(w), z: 0, w: Math.cos(w) }).setCollisionGroups(g).setFriction(0.3), b).handle, 'dur'); }
    const T = t.troncs; for (let e = 0; e < T.length; e += 4) { if (e % (TRONCS * 4) === 0) { yield; neuf(); } this.world.createCollider(RAPIER.ColliderDesc.cylinder(1.6, T[e + 3]!).setTranslation(T[e]!, T[e + 1]! + 1.4, T[e + 2]!).setCollisionGroups(g).setFriction(0.2), b); }
    const C = t.rochers; for (let e = 0; e < C.length; e += 6) { if (e % (ROCHERS * 6) === 0) { yield; neuf(); } const f = RAPIER.ColliderDesc.convexHull(enveloppeRocher(C[e + 3]!, C[e + 4]!, C[e + 5]!)); if (f) this.world.createCollider(f.setTranslation(C[e]!, C[e + 1]!, C[e + 2]!).setCollisionGroups(g).setFriction(0.4), b); }
    const L = t.legers; for (let e = 0; e < L.length; e += 10) { if (e % (LEGERS * 10) === 0) { yield; neuf(); } const [x, cy, z, yaw, hx, hy, hz, kg, ox, oz] = L.subarray(e, e + 10) as unknown as [number, number, number, number, number, number, number, number, number, number]; if (R?.length && this.manque(R, { x: X + x, y: cy, z: Z + z, yaw, hx, hy, hz, leger: { kg, ox: X + ox, oz: Z + oz } })) continue; if (this.couches.has(placeDe(X + ox, Z + oz))) continue; const c = `${Math.floor((X + x) / 16)},${Math.floor((Z + z) / 16)}`;
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, cy, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(groups(OBJ, WALK)).setFriction(0.4), b), o: Leger = { cols: [col], cle: '', x: X + x, y: cy - hy, z: Z + z, hx, hy, hz, yaw, lourd: false, kg, ox: X + ox, oz: Z + oz }; this.parCol.set(col.handle, o); const l = T0.legers.get(c); if (l) l.push(o); else T0.legers.set(c, [o]); }
    if (this.chantier?.t === T0) { G = this.chantier.g; this.chantier = null; } G.tuiles.set(k, T0); for (const o of this.poses.get(k) ?? []) this.volumeSur(o, T0); if (this.pleins) this.garnir(T0);
    if (fendre) { /* en service, mais ses derniers volumes ne se verront qu'au prochain pas : d'ici là, on les interroge un à un */ this.neuves.push({ g: G, t: T0 }); this.neufs = null; }
  }
  private retenir(r: Renverse) { this.couches.set(placeDe(r.x, r.z), r); if (this.couches.size > 400) this.couches.delete(this.couches.keys().next().value!); }
  /** Couche un objet léger renversé avant notre arrivée : son volume disparaît, sans élan ni annonce. */
  coucher(r: Renverse) {
    const p = placeDe(r.x, r.z); if (this.couches.has(p)) return; this.finir(); this.retenir(r);
    for (const g of this.groupes) for (const t of g.tuiles.values()) for (const [k, L] of t.legers) { const i = L.findIndex((o) => placeDe(o.ox, o.oz) === p); if (i < 0) continue; for (const c of L[i]!.cols) { this.parCol.delete(c.handle); this.world.removeCollider(c, false); } L.splice(i, 1); if (!L.length) t.legers.delete(k); }
  }
  /** Ce volume est-il celui d'un objet emporté ? On garde alors de quoi le remettre. */
  private manque(R: Retire[], v: Volume) { const r = R.find((q) => memePlace(q, v.x, v.y - v.hy, v.z)); if (r && !r.vols.some((o) => Math.abs(o.x - v.x) + Math.abs(o.y - v.y) + Math.abs(o.z - v.z) < 1e-3)) r.vols.push(v); return !!r; }
  /** Un joueur emporte l'objet de décor dont le milieu est en (x, z) et le bas en y : son volume disparaît, ici et à chaque retour de la tuile. */
  retirer(cle: string, x: number, y: number, z: number) {
    if (this.retires.has(cle)) return; this.finir(); const r: Retire = { x, y, z, vols: [] }, R = [r]; this.retires.set(cle, r);
    for (const g of [...this.groupes, ...this.morts]) for (const k of tuilesDe(r)) { const t = g.tuiles.get(k); if (!t) continue;
      for (const [c, L] of [...t.legers]) { for (let i = L.length - 1; i >= 0; i--) { const o = L[i]!; if (!this.manque(R, { x: o.x, y: o.y + o.hy, z: o.z, yaw: o.yaw, hx: o.hx, hy: o.hy, hz: o.hz, leger: { kg: o.kg, ox: o.ox, oz: o.oz } })) continue; for (const q of o.cols) { this.parCol.delete(q.handle); this.world.removeCollider(q, true); } L.splice(i, 1); } if (!L.length) t.legers.delete(c); }
      const X = t.i * TILE, Z = t.j * TILE; for (const b of t.corps) for (let n = b.numColliders() - 1; n >= 0; n--) { const c = b.collider(n), s = c.shape, p = c.translationWrtParent(); if (this.surf.get(c.handle) !== 'dur' || !(s instanceof RAPIER.Cuboid) || !p || !memePlace(r, X + p.x, p.y - s.halfExtents.y, Z + p.z) || t.gis?.some((q) => q.handle === c.handle)) continue;
        const q = c.rotationWrtParent()!, h = s.halfExtents; this.manque(R, { x: X + p.x, y: p.y, z: Z + p.z, yaw: 2 * Math.atan2(q.y, q.w), hx: h.x, hy: h.y, hz: h.z, leger: null }); this.surf.delete(c.handle); this.world.removeCollider(c, true); } }
  }
  /** L'objet est revenu à sa place, debout. À l'appelant de vérifier d'abord qu'elle est libre. */
  remettre(cle: string) {
    const r = this.retires.get(cle); if (!r) return; this.finir(); this.retires.delete(cle);
    for (const g of [...this.groupes, ...this.morts]) for (const k of tuilesDe(r)) { const t = g.tuiles.get(k); if (!t) continue; const X = t.i * TILE, Z = t.j * TILE;
      // couché avant d'être pris : son volume n'existait plus, on le relit dans la tuile
      if (!r.vols.length) { const d = actif?.tuile(t.i, t.j, true); if (d) { const S = d.solides, L = d.legers; for (let e = 0; e < S.length; e += 7) this.manque([r], { x: X + S[e]!, y: S[e + 1]!, z: Z + S[e + 2]!, yaw: S[e + 3]!, hx: S[e + 4]!, hy: S[e + 5]!, hz: S[e + 6]!, leger: null }); for (let e = 0; e < L.length; e += 10) this.manque([r], { x: X + L[e]!, y: L[e + 1]!, z: Z + L[e + 2]!, yaw: L[e + 3]!, hx: L[e + 4]!, hy: L[e + 5]!, hz: L[e + 6]!, leger: { kg: L[e + 7]!, ox: X + L[e + 8]!, oz: Z + L[e + 9]! } }); } }
      for (const v of r.vols) { if (Math.floor(v.x / TILE) !== t.i || Math.floor(v.z / TILE) !== t.j) continue; const D = RAPIER.ColliderDesc.cuboid(v.hx, v.hy, v.hz).setTranslation(v.x - X, v.y, v.z - Z).setRotation({ x: 0, y: Math.sin(v.yaw / 2), z: 0, w: Math.cos(v.yaw / 2) }); if (!v.leger) { this.surf.set(this.world.createCollider(D.setCollisionGroups(groups(HW, 0xffff)).setFriction(0.3), t.b).handle, 'dur'); continue; }
        this.couches.delete(placeDe(v.leger.ox, v.leger.oz)); const col = this.world.createCollider(D.setCollisionGroups(groups(OBJ, WALK)).setFriction(0.4), t.b), o: Leger = { cols: [col], cle: '', x: v.x, y: v.y - v.hy, z: v.z, hx: v.hx, hy: v.hy, hz: v.hz, yaw: v.yaw, lourd: false, ...v.leger }, c = `${Math.floor(v.x / 16)},${Math.floor(v.z / 16)}`, l = t.legers.get(c); this.parCol.set(col.handle, o); if (l) l.push(o); else t.legers.set(c, [o]); } }
  }
  /** Refait la liste entière, à chaque nouvelle liaison. */
  retiresSeuls(l: readonly string[]) { const s = new Set(l); for (const k of [...this.retires.keys()]) if (!s.has(k)) this.remettre(k); }
  /** Un véhicule qui avance couche le mobilier léger sur son passage et y laisse un peu d'élan. */
  private renverser() {
    for (const m of this.mods.values()) {
      if (m.frozen || m.carried || !m.g) continue; const q = this.pose(m), v = m.body.linvel(), vit = Math.hypot(v.x, v.z); if (vit < 0.15) continue;
      const w = m.spec.wid / 2 + Math.max(0, m.spec.fender), l = m.spec.len / 2, R = Math.hypot(w, l), y = yawOf(q.q), s = Math.sin(y), c = Math.cos(y);
      for (let i = Math.floor((q.p[0] - R - 2) / TILE); i <= Math.floor((q.p[0] + R + 2) / TILE); i++) for (let j = Math.floor((q.p[2] - R - 2) / TILE); j <= Math.floor((q.p[2] + R + 2) / TILE); j++) { const legers = m.g.tuiles.get(i + ',' + j)?.legers; if (!legers?.size) continue;
      for (let a = Math.floor((q.p[0] - R - 2) / 16); a <= Math.floor((q.p[0] + R + 2) / 16); a++) for (let b = Math.floor((q.p[2] - R - 2) / 16); b <= Math.floor((q.p[2] + R + 2) / 16); b++) { const k = a + ',' + b, L = legers.get(k); if (!L) continue;
        for (let i = L.length - 1; i >= 0; i--) { const o = L[i]!, dx = o.x - q.p[0], dz = o.z - q.p[2]; if (o.y + o.hy * 2 < q.p[1] + 0.1 || o.y > q.p[1] + m.spec.hei) continue;
          // deux rectangles vus de dessus : séparés sur l'un des quatre axes, ils ne se touchent pas
          const os = Math.sin(o.yaw), oc = Math.cos(o.yaw), cd = Math.abs(c * oc + s * os), sd = Math.abs(s * oc - c * os); if (Math.abs(dx * c - dz * s) > w + o.hx * cd + o.hz * sd || Math.abs(dx * s + dz * c) > l + o.hx * sd + o.hz * cd || Math.abs(dx * oc - dz * os) > o.hx + w * cd + l * sd || Math.abs(dx * os + dz * oc) > o.hz + w * sd + l * cd) continue;
          // un véhicule qui s'en éloigne, ou garé contre, ne le touche pas
          if (v.x * dx + v.z * dz < 0 && Math.abs(dx * s + dz * c) > l * 0.9) continue;
          L.splice(i, 1); for (const c of o.cols) { this.parCol.delete(c.handle); this.world.removeCollider(c, false); } { const r = { x: o.ox, z: o.oz, vx: v.x, vz: v.z, kg: o.kg }; if (this.renverses.length < 64) this.renverses.push(r); this.retenir(r); } if (!m.kinematic) { const f = m.mass / (m.mass + o.kg * 1.5); m.body.setLinvel({ x: v.x * f, y: v.y, z: v.z * f }, true); } }
        if (!L.length) legers.delete(k); } }
    }
  }
  /** Niveau de l'eau à la verticale d'un point, ou rien s'il n'y en a pas. */
  niveau: (x: number, z: number) => number | null = niveauEau;
  /** À l'eau, un véhicule flotte sur l'air de son habitacle, se remplit, cale, puis coule. Les roues brassent assez pour regagner une rive proche. */
  private flotter(m: Mod, inp: Drive, head: boolean) {
    const g = m.g!, pose = this.poseMoteur(m); if (this.pas++ % 7 === 0 || m.niv === null && m.immerge) m.niv = actif || pose.p[1] < 3 || m.niv !== null ? this.niveau(pose.p[0] + g.dx, pose.p[2] + g.dz) : null; const niv = m.niv === null ? null : m.niv - g.dy;
    const { wid, len, hei } = m.spec, bas = m.lay.floorY * 0.7, lv = m.body.linvel(), av = m.body.angvel(), com = m.body.worldCom(); let somme = 0;
    if (niv !== null) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const q = toWorld(pose, [a * wid * 0.42, bas, b * len * 0.42]), imm = Math.min(hei, Math.max(0, niv - q[1])); if (!imm) continue; somme += imm / 4;
      const vy = lv.y + av.z * (q[0] - com.x) - av.x * (q[2] - com.z), F = wid * len / 4 * imm * 360 * 9.81 * (1 - m.inonde) + m.mass / 4 * 9.81 * 0.12 * Math.min(1, imm) - vy * m.mass / 4 * 2.2 * Math.min(1, imm * 2);
      m.body.applyImpulseAtPoint({ x: 0, y: F * DT, z: 0 }, xyz(q), true);
    }
    m.immerge = somme; if (somme < 0.04) { m.inonde = Math.max(0, m.inonde - DT / 8); if (m.inonde < 0.1) m.noye = false; return; }
    const k = Math.min(1, somme * 1.6), v = Math.hypot(lv.x, lv.z), fr = m.mass * (0.45 + 0.03 * v) * k * DT, I = m.mass / 12 * (len * len + wid * wid);
    m.body.applyImpulse({ x: -lv.x * fr, y: 0, z: -lv.z * fr }, true); m.body.applyTorqueImpulse({ x: -av.x * I * 0.7 * k * DT, y: -av.y * I * 0.8 * k * DT, z: -av.z * I * 0.7 * k * DT }, true);
    m.inonde = Math.min(1, m.inonde + DT * somme / (isCar(m.spec.kind) ? 13 : 10)); if (m.inonde > 0.45) m.noye = true;
    if (head && isCar(m.spec.kind) && !m.noye && inp.throttle) { const f = rot(pose.q, [0, 0, 1]), p = inp.throttle * m.mass * 0.8 * k * DT; m.body.applyImpulse({ x: f[0] * p, y: 0, z: f[2] * p }, true); m.body.applyTorqueImpulse({ x: 0, y: inp.steer * Math.sign(inp.throttle) * I * 0.35 * k * DT, z: 0 }, true); }
  }
  private pas = 0;
  /** Met à jour le volume d'un objet ; `null` ou un objet rangé, porté ou à bord n'en a plus dehors. */
  objet(id: string, i: ItemEnt | null) {
    const o = this.obstacles.get(id), s = i?.loc.at === 'monde' ? volume(i) : null; if (!s || i?.loc.at !== 'monde') { if (o) this.oter(id, o); return; }
    const [x, y, z] = i.loc.p, yaw = i.loc.yaw, cle = [x, y, z, yaw, ...s].join(); if (o?.cle === cle) return; if (o) this.oter(id, o);
    const lourd = itemDef(i.def).mass >= 12, hx = s[0] / 2, hy = s[1] / 2, hz = s[2] / 2, n: Obstacle = { cols: [], cle, x, y, z, hx, hy, hz, yaw, lourd }; this.obstacles.set(id, n); if (this.seul) { this.volumeSur(n, null); return; }
    const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE), l = this.poses.get(k); if (l) l.add(n); else this.poses.set(k, new Set([n])); for (const g of [...this.groupes, ...this.morts]) { const t = g.tuiles.get(k); if (t) this.volumeSur(n, t); }
  }
  /** Donne un volume à l'objet posé, attaché à sa tuile sur le continent : il apparaît et se déplace avec elle. */
  private volumeSur(o: Obstacle, t: Tuile | null) {
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(o.hx, o.hy, o.hz).setTranslation(o.x - (t?.i ?? 0) * TILE, o.y + o.hy, o.z - (t?.j ?? 0) * TILE).setRotation({ x: 0, y: Math.sin(o.yaw / 2), z: 0, w: Math.cos(o.yaw / 2) }).setCollisionGroups(groups(OBJ, o.lourd ? WALK | VEH : WALK)).setFriction(0.4), t?.b); o.cols.push(c); this.parCol.set(c.handle, o);
  }
  private oter(id: string, o: Obstacle) { for (const c of o.cols) { this.parCol.delete(c.handle); this.world.removeCollider(c, true); } this.obstacles.delete(id); const k = Math.floor(o.x / TILE) + ',' + Math.floor(o.z / TILE), l = this.poses.get(k); if (l?.delete(o) && !l.size) this.poses.delete(k); }
  /** Vrai si ces pieds sont déjà pris dans l'objet : on peut toujours s'en dégager. */
  dedans(col: number, p: Vec3, r: number) { const o = this.parCol.get(col); if (!o || p[1] > o.y + o.hy * 2 - 0.04) return false; const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = p[0] - o.x, dz = p[2] - o.z; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - o.hx), Math.max(0, Math.abs(dx * s + dz * c) - o.hz)) < r; }
  /** Cet obstacle est-il un objet dont le dessus dépasse les pieds ? */
  surPieds(col: number, p: Vec3) { const o = this.parCol.get(col); return !!o && p[1] <= o.y + o.hy * 2 - 0.04; }
  /**
   * Un objet occupe la place où quelqu'un se tient : par où en sortir, et de combien. Au plus court, mais jamais vers un recoin sans suite, entre l'objet et un mur.
   * Rien si l'on n'est pris dans aucun, si l'on se tient dessus, s'il n'a pas encore son volume, ou si toutes ses faces sont bouchées.
   */
  sortie(p: Vec3, r: number, immobile: boolean, libre: (x: number, z: number) => boolean): [number, number] | null {
    let pris: { o: Obstacle; u: number; v: number; c: number; s: number } | null = null, d = 0, n = 0; const voir = (L: Iterable<Obstacle> | undefined) => { if (L) for (const o of L) { const x = p[0] - o.x, z = p[2] - o.z, R = o.hx + o.hz + r; if (Math.abs(x) > R || Math.abs(z) > R || !o.cols.length || p[1] > o.y + o.hy * 2 - 0.04 || p[1] + 1 < o.y) continue;
      const c = Math.cos(o.yaw), s = Math.sin(o.yaw), u = x * c - z * s, v = x * s + z * c, k = Math.min(o.hx + r - Math.abs(u), o.hz + r - Math.abs(v)); if (k > 0) n++; if (k > d) { d = k; pris = { o, u, v, c, s }; } } };
    if (this.seul) voir(this.obstacles.values()); else { const E = 3, g = this.groupeA(p); if (!g) return null; for (let i = Math.floor((p[0] - E) / TILE); i <= Math.floor((p[0] + E) / TILE); i++) for (let j = Math.floor((p[2] - E) / TILE); j <= Math.floor((p[2] + E) / TILE); j++) { const k = i + ',' + j, t = g.tuiles.get(k); if (!t) continue; voir(this.poses.get(k));
      if (t.legers.size) for (let a = Math.floor((p[0] - E) / 16); a <= Math.floor((p[0] + E) / 16); a++) for (let b = Math.floor((p[2] - E) / 16); b <= Math.floor((p[2] + E) / 16); b++) voir(t.legers.get(a + ',' + b)); } }
    if (!pris || n > 1 && immobile) return null; /* entre deux objets, l'un renverrait vers l'autre sans fin : on attend un pas */ const { o, u, v, c, s } = pris as { o: Obstacle; u: number; v: number; c: number; s: number };
    const faces: [number, number][] = [[o.hx + r - u, 0], [-o.hx - r - u, 0], [0, o.hz + r - v], [0, -o.hz - r - v]]; faces.sort((q, w) => Math.abs(q[0] + q[1]) - Math.abs(w[0] + w[1]));
    let repli: [number, number] | null = null; const haut = o.y + o.hy * 2 - p[1] > 0.6; // au-delà, un saut sans élan ne suffit plus pour ressortir d'un recoin
    for (const [a, b] of faces) { const e = 0.3 / (Math.abs(a + b) || 1), x = a * c + b * s, z = b * c - a * s, X = p[0] + x * (1 + e), Z = p[2] + z * (1 + e), D = Math.hypot(X - p[0], Z - p[2]); if (!libre(X, Z) || this.rayon([p[0], p[1] + 1, p[2]], [(X - p[0]) / D, 0, (Z - p[2]) / D], D) /* un mur mince entre deux */) continue; if (!haut || this.debouche(X, Z, libre)) return [x, z]; repli ??= [x, z]; }
    return repli;
  }
  /** De cette place, peut-on s'éloigner d'un bon pas et demi, ou est-ce un recoin fermé ? Pas de 20 cm : plus court que la carrure, aucun mur n'est sauté. */
  private debouche(x: number, z: number, libre: (x: number, z: number) => boolean): boolean {
    const G = 0.2, N = 9, W = 2 * N + 1, vu = new Uint8Array(W * W), L = [N * W + N]; vu[N * W + N] = 1;
    while (L.length) { const k = L.pop()!, i = Math.floor(k / W) - N, j = k % W - N; if (i * i + j * j >= 64) return true;
      for (const [a, b] of [[i - 1, j], [i, j - 1], [i, j + 1], [i + 1, j]] as const) { const q = (a + N) * W + b + N; if (vu[q]) continue; vu[q] = 1; if (libre(x + a * G, z + b * G)) L.push(q); } }
    return false;
  }
  tileCount() { return this.groupes.reduce((n, g) => n + g.tuiles.size, 0); }

  // ------------------------------------------------------------- modules
  add(id: string, owner: string, spec: ModuleSpec, pose: Pose, parts: Parts = {}, kinematic = false, meca?: Meca): Mod {
    this.remove(id);
    const lay = layoutOf(spec), g = this.groupeA(pose.p); this.sale = true;
    const desc = (kinematic ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic())
      .setTranslation(pose.p[0] - (g?.dx ?? 0), pose.p[1] - (g?.dy ?? 0), pose.p[2] - (g?.dz ?? 0)).setEnabled(!!g).setRotation({ x: pose.q[0], y: pose.q[1], z: pose.q[2], w: pose.q[3] }).setLinearDamping(0.02).setAngularDamping(0.35).setCcdEnabled(true);
    const body = this.world.createRigidBody(desc);
    for (const h of lay.hull) {
      const c = this.world.createCollider(RAPIER.ColliderDesc.roundCuboid(h.h[0] - 0.04, h.h[1] - 0.04, h.h[2] - 0.04, 0.04).setTranslation(...h.c).setDensity(0).setFriction(0.25).setRestitution(0.08)
        .setCollisionGroups(groups(VEH, HW | VEH | WALK | OBJ)).setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
      this.byCollider.set(c.handle, id);
    }
    const mk = (x: number, z: number, r: number, steer: boolean, drive: boolean, jockey = false): Wheel => ({ x, y: r + REST - SAG, z, r, steer, drive, comp: SAG, spin: 0, grounded: true, slip: 0, jockey });
    const wheels = lay.wheels.map((w) => mk(w.x, w.z, w.r, w.steer, w.drive));
    // béquille avant : porte la flèche quand la remorque est dételée
    if (lay.front) wheels.push(mk(0, lay.front[2] - 0.35, 0.12, false, false, true));
    const m: Mod = { id, owner, spec, lay, body, wheels, mass: lay.mass, load: 0, centre: [0, 0, 0], tow: null, next: null, joint: null, steer: 0, still: 0, frozen: false, carried: false, g, ancre: g ? null : { p: [...pose.p], q: [...pose.q] },
      elan: elanDe(parts, meca, spec.modele), meca, grip: gripOf(parts), ghost: new Set(), pv: [0, 0, 0], surface: 'asphalte', kinematic, inonde: 0, noye: false, niv: null, immerge: 0 };
    this.mods.set(id, m); this.setLoad(id, 0); return m;
  }
  setLoad(id: string, kg: number, centre: Vec3 = [0, 0, 0]) {
    const m = this.mods.get(id); if (!m) return; m.load = kg; m.centre = centre; m.mass = m.lay.mass + kg + m.elan.kg;
    const M = m.mass, [w, h, l] = [m.spec.wid, m.spec.hei * 0.75, m.spec.len];
    // chargement léger vers l'avant de l'essieu : une remorque reste stable
    // le chargement tire l'équilibre vers lui, dans des bornes qui laissent toujours rouler droit : mal placé il penche, alourdit l'arrière ou fait danser la remorque
    const k = kg / M, bas = m.lay.cg ?? (isCar(m.spec.kind) ? 0.52 : 0.62), borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    m.body.setAdditionalMassProperties(M, { x: borne(centre[0] * k, -w * 0.09, w * 0.09), y: bas + borne((centre[1] + 0.25 - bas) * k, 0, 0.3), z: (m.lay.front ? 0.12 : 0.18 + /* moteur plus lourd ou absent : le nez plonge ou se lève */ m.elan.kg * 1.25 / M) + borne(centre[2] * k, -l * (m.lay.front ? 0.06 : 0.09), l * 0.09) }, { x: M / 12 * (h * h + l * l) * 1.1, y: M / 12 * (w * w + l * l) * 1.1, z: M / 12 * (w * w + h * h) * 1.2 }, { x: 0, y: 0, z: 0, w: 1 }, true);
  }
  setParts(id: string, p: Parts, meca?: Meca) { const m = this.mods.get(id); if (!m) return; m.meca = meca ?? m.meca; const kg = m.elan.kg; m.elan = elanDe(p, m.meca, m.spec.modele); m.grip = gripOf(p); if (kg !== m.elan.kg) this.setLoad(id, m.load, m.centre); }
  remove(id: string) {
    const m = this.mods.get(id); if (!m) return;
    this.unhitch(id); if (m.next) this.unhitch(m.next);
    for (let i = 0; i < m.body.numColliders(); i++) this.byCollider.delete(m.body.collider(i).handle);
    this.world.removeRigidBody(m.body); this.mods.delete(id);
  }
  hitch(front: string, rear: string) {
    const a = this.mods.get(front), b = this.mods.get(rear); if (!a || !b || !b.lay.front) return;
    this.unhitch(rear);
    if (!a.kinematic && !b.kinematic) {
      const j = this.world.createImpulseJoint(RAPIER.JointData.spherical(xyz(a.lay.rear), xyz(b.lay.front)), a.body, b.body, true); j.setContactsEnabled(false); b.joint = j;
    }
    b.tow = front; a.next = rear;
  }
  unhitch(rear: string) {
    const b = this.mods.get(rear); if (!b || !b.tow) return; const a = this.mods.get(b.tow);
    if (b.joint) this.world.removeImpulseJoint(b.joint, true);
    if (a) a.next = null; b.joint = null; b.tow = null;
  }
  head(id: string): Mod | null { let m = this.mods.get(id) ?? null; while (m?.tow) { const n = this.mods.get(m.tow); if (!n) break; m = n; } return m; }
  chain(id: string): Mod[] { const out: Mod[] = []; let m = this.head(id); while (m) { out.push(m); m = m.next ? this.mods.get(m.next) ?? null : null; } return out; }
  /** Pose dans le monde. */
  pose(m: Mod): Pose { if (m.ancre) return { p: [...m.ancre.p], q: [...m.ancre.q] }; const o = this.poseMoteur(m), g = m.g!; o.p[0] += g.dx; o.p[1] += g.dy; o.p[2] += g.dz; return o; }
  /** Pose dans le repère du moteur : pour ce qui se calcule avec ses rayons et ses impulsions. */
  private poseMoteur(m: Mod): Pose { const t = m.body.translation(), r = m.body.rotation(); return { p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w] }; }
  setPose(m: Mod, p: Pose, v: Vec3 = [0, 0, 0], w: Vec3 = [0, 0, 0]) {
    this.relacher(m); this.mettre(m, p); m.body.setLinvel(xyz(v), true); m.body.setAngvel(xyz(w), true);
  }
  /** Pose le corps quelque part, dans le groupe qui s'y trouve ; sans personne autour, il attend endormi. */
  private mettre(m: Mod, p: Pose) {
    const g = this.seul ?? (m.g && !m.g.mort && pres(m.g, p.p[0], p.p[2]) < PORTEE ? m.g : this.groupeA(p.p)); if (!!g !== !!m.g) m.body.setEnabled(!!g); m.g = g; m.ancre = g && !m.frozen ? null : { p: [...p.p], q: [...p.q] }; this.sale = true;
    if (g) { m.body.setTranslation({ x: p.p[0] - g.dx, y: p.p[1] - g.dy, z: p.p[2] - g.dz }, true); m.body.setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }, true); }
  }
  /** Mène un corps cinématique à cette pose au prochain pas ; `saut` l'y met d'un coup. */
  mener(m: Mod, p: Pose, saut = false) {
    if (saut || !m.g) this.mettre(m, p); const g = m.g; if (!g) return; m.body.setNextKinematicTranslation({ x: p.p[0] - g.dx, y: p.p[1] - g.dy, z: p.p[2] - g.dz }); m.body.setNextKinematicRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] });
  }
  /** Porte un module d'autant au prochain pas, sans le tourner. */
  porter(m: Mod, dx: number, dy: number, dz: number) {
    if (m.ancre) { const a = m.ancre.p; a[0] += dx; a[1] += dy; a[2] += dz; if (!m.g) return; } const t = m.body.translation(); m.body.setNextKinematicTranslation({ x: t.x + dx, y: t.y + dy, z: t.z + dz });
  }
  speed(m: Mod) { const v = m.body.linvel(), q = this.pose(m).q, f = rot(q, [0, 0, 1]); return v.x * f[0] + v.y * f[1] + v.z * f[2]; }
  freeze(m: Mod, on: boolean) {
    if (m.kinematic || m.frozen === on) return; if (on) m.ancre = this.pose(m); else if (m.g) m.ancre = null; m.frozen = on; m.tenu = null; this.sale = true;
    m.body.setBodyType(on ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.Dynamic, true); if (!on) m.still = 0;
  }
  wake(id: string) { for (const m of this.chain(id)) this.freeze(m, false); }
  /** Pendant la traversée, le bac porte les convois en repère local. Le pont élévateur porte de même ce qu'il lève. */
  carry(m: Mod, on: boolean) { if (m.carried === on) return; m.carried = on; m.tenu = null; if (on) { this.freeze(m, false); m.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); } else { m.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); m.frozen = false; m.still = 0; } }
  /** Place le pont pour le prochain pas, d'un coup : mené comme un plateau, il aurait une vitesse que le contrôleur de marche ajouterait un pas sur deux à celle que `WalkerCtl` donne déjà au passager. */
  moveFerry(id: string, x: number, z: number) { const k = this.bacs.get(id); if (!k) return; k.x = x; k.z = z; const g = k.g; if (!g) return; const v = { x: x - g.dx, y: k.b.deckY - g.dy, z: z - g.dz }; k.corps.setTranslation(v, true); k.corps.setNextKinematicTranslation(v); }

  /** Course de chaque roue pour une pose donnée, mesurée sous le milieu et les deux bords du pneu : en dévers, le bord haut ne s'enfonce pas. */
  appuis(id: string, pose: Pose): number[] {
    const m = this.mods.get(id), g = this.groupeA(pose.p); if (!m || !g) return []; const up = rot(pose.q, [0, 1, 0]), ici: Pose = { p: [pose.p[0] - g.dx, pose.p[1] - g.dy, pose.p[2] - g.dz], q: pose.q };
    return m.wheels.filter((w) => !w.jockey).map((w) => {
      let c = 0; for (const d of [-0.1, 0, 0.1]) { const o = toWorld(ici, [w.x + d, w.y, w.z]), h = this.world.castRay(new RAPIER.Ray(xyz(o), { x: -up[0], y: -up[1], z: -up[2] }), REST + w.r, true, undefined, RAY_GROUND); if (h) c = Math.max(c, REST + w.r - h.timeOfImpact); }
      return Math.min(0.2, c);
    });
  }

  /** Un pas de 1/60 s. `drive(m)` fournit les commandes de la tête de chaque convoi. */
  step(drive: (head: Mod) => Drive | null) {
    for (const m of this.mods.values()) {
      if (m.tow || m.kinematic) continue;
      const d = drive(m), c = this.chain(m.id);
      if (d && (d.throttle || !d.hand)) for (const q of c) this.freeze(q, false);
      const inp = d && m.elan.force <= 0 && isCar(m.spec.kind) ? { ...d, throttle: 0 } : d ?? IDLE; // moteur muet : on roule en roue libre, on freine encore
      this.garderUn(c); if (c.some((q) => q.tenu)) { m.still = 0; continue; } let moving = false;
      c.forEach((q, i) => { if (q.g && !q.frozen && !q.carried) { this.wheels(q, q.noye && i === 0 ? { ...inp, throttle: 0 } : inp, i === 0, c); this.flotter(q, inp, i === 0); const v = q.body.linvel(), w = q.body.angvel(); if (v.x * v.x + v.y * v.y + v.z * v.z > 0.013 || w.x * w.x + w.y * w.y + w.z * w.z > 0.006) moving = true; } });
      if (!d || d.hand) { m.still = moving ? 0 : m.still + 1; if (m.still === 50) for (const q of c) if (!q.carried) this.freeze(q, true); } else m.still = 0;
    }
    for (const m of this.mods.values()) { const v = m.body.linvel(); m.pv = [v.x, v.y, v.z]; }
    /* un groupe ou un corps a changé depuis : on revérifie */ if (this.sale) { this.deplacer(); this.garder(); } this.world.step(this.events, this.hooks); for (const k of this.ponts.values()) k.vu = k.g; for (const k of this.bacs.values()) k.vu = k.g; if (this.neuves.length) { this.neuves = []; this.neufs = null; } this.renverser();
  }

  private wheels(m: Mod, inp: Drive, head: boolean, chain: Mod[]) {
    const pose = this.poseMoteur(m), up = rot(pose.q, [0, 1, 0]), fwd0 = rot(pose.q, [0, 0, 1]), right0 = rot(pose.q, [1, 0, 0]);
    const lv = m.body.linvel(), av = m.body.angvel(), com = m.body.worldCom();
    const vf = lv.x * fwd0[0] + lv.y * fwd0[1] + lv.z * fwd0[2], sp = Math.abs(vf);
    if (head) { const max = m.elan.braquage / (1 + (sp / 11) ** 2 * 1.15 / m.elan.route), t = inp.steer * max, d = m.elan.direction; m.steer += Math.max(-d, Math.min(d, t - m.steer)); }
    const live = m.wheels.filter((w) => !w.jockey || (!m.tow && !m.next) || !m.tow), n = live.length, main = live.filter((w) => !w.jockey).length;
    const k = m.mass * 9.81 / (main * SAG), cr = 2 * Math.sqrt(k * m.mass / main) * 0.42;
    const total = chain.reduce((a, q) => a + q.mass, 0);
    for (const w of m.wheels) {
      if (w.jockey && m.tow) { w.grounded = false; continue; }
      const o = toWorld(pose, [w.x, w.y, w.z]), L = REST + w.r;
      const hit = this.world.castRayAndGetNormal(new RAPIER.Ray(xyz(o), { x: -up[0], y: -up[1], z: -up[2] }), L, true, undefined, RAY_GROUND);
      if (!hit) { w.grounded = false; w.comp = Math.max(0, w.comp - 0.02); continue; }
      w.grounded = true;
      const comp = L - hit.timeOfImpact, rate = (comp - w.comp) / DT; w.comp = comp;
      const N = Math.max(0, Math.min(k * comp * (comp > 0.2 ? 1 + (comp - 0.2) * 14 : 1) + cr * rate, m.mass * 9.81 * 2.2)) * (w.jockey ? 0.6 : 1);
      if (N <= 0) continue;
      const nrm: Vec3 = [hit.normal.x, hit.normal.y, hit.normal.z]; if (nrm[1] < 0) { nrm[0] *= -1; nrm[1] *= -1; nrm[2] *= -1; }
      const surface = this.surf.get(hit.collider.handle) ?? 'dur'; m.surface = surface;
      const mu = MU[surface] * (1 - this.wetness * (surface === 'asphalte' ? 0.22 : 0.3)) * m.grip * (head && m.spec.modele ? surface === 'herbe' || surface === 'gravier' ? m.elan.terre : m.elan.route : 1);
      const c: Vec3 = [o[0] - up[0] * hit.timeOfImpact, o[1] - up[1] * hit.timeOfImpact, o[2] - up[2] * hit.timeOfImpact];
      const st = w.steer ? m.steer : 0, cs = Math.cos(st), sn = Math.sin(st);
      let f: Vec3 = [fwd0[0] * cs + right0[0] * sn, fwd0[1] * cs + right0[1] * sn, fwd0[2] * cs + right0[2] * sn];
      const fn = dot(f, nrm); f = [f[0] - nrm[0] * fn, f[1] - nrm[1] * fn, f[2] - nrm[2] * fn]; const fl = Math.sqrt(dot(f, f)) || 1; f = [f[0] / fl, f[1] / fl, f[2] / fl];
      const s: Vec3 = [nrm[1] * f[2] - nrm[2] * f[1], nrm[2] * f[0] - nrm[0] * f[2], nrm[0] * f[1] - nrm[1] * f[0]];
      const rx = c[0] - com.x, ry = c[1] - com.y, rz = c[2] - com.z;
      const v: Vec3 = [lv.x + av.y * rz - av.z * ry, lv.y + av.z * rx - av.x * rz, lv.z + av.x * ry - av.y * rx];
      const vl = dot(v, s), vv = dot(v, f), share = m.mass / n, cap = mu * N * DT;
      let lat = w.jockey ? -vl * share * 0.5 : -vl * share * 0.62;
      let lon = 0;
      if (w.jockey) lon = -vv * share * 0.5;
      else {
        const hand = inp.hand && (!w.steer || !head);
        const brake = Math.max(inp.brake * (head ? 1 : 0.8), hand ? 0.9 : 0);
        if (head && w.drive && inp.throttle) {
          const drv = m.wheels.filter((q) => q.drive).length, P = 46000 * m.elan.puissance, rev = inp.throttle < 0;
          let F = Math.min(rev ? 4200 : 6400 * m.elan.force, P / Math.max(3, sp)) * coupleDe(m.elan, vf, inp.throttle) * inp.throttle; if (rev && vf < -5) F = 0; if (!rev && vf > m.elan.vmax) F = 0;
          // deux roues motrices : le pied dose, elles ne perdent jamais toute leur tenue de côté
          lon += drv < 4 ? Math.sign(F) * Math.min(Math.abs(F) * DT / drv, cap * 0.8) : F * DT / drv;
        }
        // première rampante : à très basse vitesse, chaque remorque annule sa part de pente. Un convoi lourd ou fatigué monte au pas, il ne reste jamais coincé
        if ((!head || m.spec.modele) && inp.throttle * f[1] > 0) lon += share * 9.81 * Math.max(-0.26, Math.min(0.26, f[1])) * Math.abs(inp.throttle) * Math.max(0, Math.min(1, (3 - sp) / 1.5)) * DT;
        const roll = (0.013 * N + (surface === 'herbe' ? 0.035 * N : surface === 'gravier' ? 0.014 * N : 0) + (head && !inp.throttle ? 40 + (w.drive ? Math.min(mu * N * 0.6, retenueDe(m.elan, vf) / m.wheels.filter((q) => q.drive).length) : 0) : 0)) * DT, stop = -vv * share;
        const bl = Math.min(brake * 0.95 * (head ? m.elan.frein : 1) * N * DT + roll, Math.abs(stop)); lon += Math.sign(stop) * bl;
      }
      const mag = Math.sqrt(lat * lat + lon * lon); w.slip = mag / Math.max(1e-6, cap); if (mag > cap) { lat *= cap / mag; lon *= cap / mag; }
      w.spin += vv / w.r * DT;
      m.body.applyImpulseAtPoint({ x: nrm[0] * N * DT, y: nrm[1] * N * DT, z: nrm[2] * N * DT }, xyz(c), true);
      // point d'application relevé : le roulis reste perceptible sans retournement
      const h = 0.62, ap: Vec3 = [c[0] + up[0] * h * w.r, c[1] + up[1] * h * w.r, c[2] + up[2] * h * w.r];
      m.body.applyImpulseAtPoint({ x: s[0] * lat + f[0] * lon, y: s[1] * lat + f[1] * lon, z: s[2] * lat + f[2] * lon }, xyz(ap), true);
    }
    const drag = 0.42 * m.spec.wid * m.spec.hei * (head ? 0.6 * m.elan.air : 0.3) * sp * DT; m.body.applyImpulse({ x: -lv.x * drag, y: 0, z: -lv.z * drag }, true);
    // articulation : amortit le louvoiement et retient la flèche avant la butée
    if (m.tow) {
      const a = this.mods.get(m.tow)!, aw = a.body.angvel(), rel = av.y - aw.y, ang = wrap(yawOf(pose.q) - yawOf(this.pose(a).q));
      const I = m.mass / 12 * (m.spec.len ** 2 + m.spec.wid ** 2); let t = -rel * I * (0.5 + Math.min(2.2, sp * 0.12));
      const ex = Math.abs(ang) - 1.2; if (ex > 0) t -= Math.sign(ang) * ex * I * 60;
      m.body.applyTorqueImpulse({ x: 0, y: t * DT, z: 0 }, true); a.body.applyTorqueImpulse({ x: 0, y: -t * DT * 0.4, z: 0 }, true);
    }
    void total;
    // redressement doux si le module penche beaucoup
    if (up[1] < 0.8) m.body.applyTorqueImpulse({ x: up[2] * m.mass * -6 * DT, y: 0, z: up[0] * m.mass * 6 * DT }, true);
  }
  /** Chocs du dernier pas : variation de vitesse normale de chaque module et partenaire éventuel. */
  drainContacts(cb: (id: string, other: string | null) => void) {
    this.events.drainCollisionEvents((a, b, started) => { if (!started) return; const x = this.byCollider.get(a), y = this.byCollider.get(b); if (x) cb(x, y ?? null); if (y) cb(y, x ?? null); });
  }
  overlapping(a: Mod, b: Mod) { const p = this.pose(a).p, q = this.pose(b).p; return Math.hypot(p[0] - q[0], p[2] - q[2]) < (a.spec.len + b.spec.len) / 2 + 0.6; }
}
/** Pose alignée d'une remorque derrière un module arrêté. */
export function behind(front: Pose, a: Layout, b: Layout): Pose {
  const h = toWorld(front, a.rear), f = b.front!, r = rot(front.q, f);
  return { p: [h[0] - r[0], h[1] - r[1], h[2] - r[2]], q: front.q };
}
/** Poses d'un convoi déposé le long d'une route, chaque essieu sur la chaussée. `side` est l'écart à l'axe. */
export function alongRoad(r: Road, s: number, dir: 1 | -1, lays: Layout[], side = r.half * 0.5): Pose[] {
  const at = (d: number) => { const q = r.samples[Math.max(0, Math.min(r.samples.length - 1, Math.round(d / 2)))]!; const o = side * dir; return { x: q.x + q.tz * o, y: q.y, z: q.z - q.tx * o }; };
  const out: Pose[] = []; let d = s, hitch: Vec3 | null = null;
  for (const l of lays) {
    let f: { x: number; y: number; z: number }, L: number, zf: number;
    if (!hitch) { f = at(d); L = 3; zf = 0; } else { f = { x: hitch[0], y: hitch[1] - l.front![1], z: hitch[2] }; L = l.front![2]; zf = L; }
    let e = d, b = at(e); for (let i = 0; i < 40 && Math.hypot(b.x - f.x, b.z - f.z) < L; i++) { e -= dir * 0.5; const t = r.samples, k = Math.max(0, Math.min(t.length - 1.001, e / 2)), a = t[Math.floor(k)]!, c = t[Math.floor(k) + 1]!, u = k - Math.floor(k), o = side * dir; b = { x: a.x + (c.x - a.x) * u + a.tz * o, y: a.y + (c.y - a.y) * u, z: a.z + (c.z - a.z) * u - a.tx * o }; }
    const dx = f.x - b.x, dy = f.y - b.y, dz = f.z - b.z, h = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, h);
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), q: Quat = [cy * sp, sy * cp, -sy * sp, cy * cp];
    const off = rot(q, [0, 0, zf]), p: Vec3 = [f.x - off[0], f.y - off[1] + (hitch ? 0 : 0.08), f.z - off[2]];
    const pose = { p, q }; out.push(pose); hitch = toWorld(pose, l.rear); d = e;
  }
  return out;
}
