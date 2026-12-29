import RAPIER from '@dimforge/rapier3d-compat';
import { aPorte, basse, footprint, itemDef, itemSize, solDe, type ItemEnt, type Layout, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { actif } from '@roader/world';
import { DT, RAY_GROUND, toLocal, toWorld, WALK_GROUPS, wrap, yawOf, type Mod, type Sim } from './sim.ts';

export interface WalkInput { fwd: number; side: number; run: boolean; jump: boolean; crouch: boolean; yaw: number }
/** Position des pieds, dans le repère du monde ou dans celui du module `aboard`. */
export interface WalkState { p: Vec3; vy: number; ground: boolean; crouch: boolean; aboard: string | null; /** élan de nage, propre au calcul */ nx?: number; nz?: number }
/** Pieds à cette profondeur : on ne touche plus, on nage. FLOTTE : l'œil affleure. */
export const NAGE = 1.2, FLOTTE = 1.42, PLONGE = 7;
export const EYE = 1.62, EYE_LOW = 0.95, RADIUS = 0.26;
/** place qu'il faut à quelqu'un debout, un peu au-dessus du sol pour ignorer la pente */ const PLACE = new RAPIER.Capsule(0.5, 0.22);

/** Seuil de la porte. Un modèle du garage a sa porte en retrait de la caisse : on entre et on sort au ras de celle-ci. */
const outXZ = (l: Layout, s: { wid: number; len: number }): { nx: number; nz: number; px: number; pz: number } => {
  const d = l.door!, i = l.inside!;
  return d.side === 'droite' ? { nx: 1, nz: 0, px: l.piece ? s.wid / 2 : i.x1, pz: d.at } : { nx: 0, nz: -1, px: d.x ?? 0, pz: l.piece ? Math.min(i.z0, l.rear[2] + 0.1) : i.z0 };
};

export class WalkerCtl {
  ctl: RAPIER.KinematicCharacterController; body: RAPIER.RigidBody; col: RAPIER.Collider;
  constructor(private sim: Sim) {
    this.ctl = sim.world.createCharacterController(0.03);
    this.ctl.enableAutostep(0.34, 0.12, false); this.ctl.enableSnapToGround(0.35); this.ctl.setMaxSlopeClimbAngle(0.95); this.ctl.setMinSlopeSlideAngle(1.05);
    this.body = sim.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -500, 0));
    this.col = sim.world.createCollider(RAPIER.ColliderDesc.capsule(0.55, RADIUS).setSensor(true).setCollisionGroups(0), this.body);
  }
  free() { this.sim.world.removeCharacterController(this.ctl); this.sim.world.removeRigidBody(this.body); }

  /** Rapier retient le marcheur sur un corps cinématique tourné : le temps du calcul, pont élévateur, bacs, véhicules portés ou distants passent pour fixes. */
  private figer(p: Vec3): RAPIER.RigidBody[] {
    const l: RAPIER.RigidBody[] = [], voir = (b: RAPIER.RigidBody, g: { dx: number; dz: number } | null, d: number) => { if (!g || !b.isKinematic()) return; const t = b.translation(); if (Math.hypot(t.x + g.dx - p[0], t.z + g.dz - p[2]) < d) { b.setBodyType(RAPIER.RigidBodyType.Fixed, false); l.push(b); } };
    for (const k of this.sim.ponts.values()) voir(k.corps, k.g, 9); for (const k of this.sim.bacs.values()) voir(k.corps, k.g, 40); for (const m of this.sim.mods.values()) if (m.kinematic || m.carried) voir(m.body, m.g, 9);
    return l;
  }
  /** Fait avancer d'un pas. Renvoie le lacet à appliquer au regard si le repère change (entrée ou sortie d'une cellule). */
  step(s: WalkState, i: WalkInput, mods: Iterable<Mod>, ent: (id: string) => ModuleEnt | undefined, items: (id: string) => ItemEnt[], /** avance du pont du bac pendant ce pas */ platform: { x: number; z: number } | null = null): number {
    s.crouch = i.crouch;
    const l = Math.hypot(i.fwd, i.side), k = l > 1 ? 1 / l : 1, sp = (i.crouch ? 1.3 : i.run ? 5 : 2.7) * k;
    const sn = Math.sin(i.yaw), cs = Math.cos(i.yaw); let dx = (i.fwd * sn + i.side * cs) * sp * DT, dz = (i.fwd * cs - i.side * sn) * sp * DT;
    if (s.aboard) return this.aboard(s, dx, dz, i, ent, items);
    // entrée à pied par une porte ouverte
    if (l > 0.1) for (const m of mods) {
      if (!m.lay.door || !m.lay.inside) continue; const e = ent(m.id); if (!e) continue;
      const q = this.sim.pose(m); if (Math.abs(q.p[0] - s.p[0]) > 5 || Math.abs(q.p[2] - s.p[2]) > 5) continue;
      if (aPorte(m.spec) ? !e.state.door : !e.state.deployed) continue;
      const sol = solDe(m.lay), o = outXZ(m.lay, m.spec), c = toLocal(q, s.p), out = (c[0] - o.px) * o.nx + (c[2] - o.pz) * o.nz, along = o.nx ? c[2] - o.pz : c[0] - o.px;
      const ya = yawOf(q.q), v = dx * Math.cos(ya) * o.nx - dz * Math.sin(ya) * o.nx + (dx * Math.sin(ya) + dz * Math.cos(ya)) * o.nz;
      if (Math.abs(along) < m.lay.door.w / 2 && out > -0.1 && out < 0.62 && v < -1e-4 && c[1] < sol + 0.5 && c[1] > -1.2) {
        const I = m.lay.inside, to: Vec3 = [o.nx ? I.x1 - RADIUS - 0.05 : o.px, sol, o.nx ? o.pz : I.z0 + RADIUS + 0.05];
        if (o.nx) to[2] += along * 0.6; else to[0] += along * 0.8;
        s.aboard = m.id; s.p = to; s.vy = 0; s.ground = true; return -ya;
      }
    }
    const niv = actif || s.p[1] < 4 || s.vy < -4 ? this.sim.niveau(s.p[0], s.p[2]) : null, prof = niv === null ? 0 : niv - s.p[1], nage = prof > NAGE;
    if (nage) { // gestes lents, on remonte tout seul ; s'accroupir fait plonger, sauter fait remonter et sortir
      const but = i.crouch ? prof < PLONGE ? -1.3 : 0.2 : i.jump ? prof < FLOTTE + 0.15 ? 2.6 : 1.5 : Math.max(-1, Math.min(0.9, (prof - FLOTTE) * 2.2)); s.vy += (but - s.vy) * Math.min(1, DT * (s.vy < -2 ? 5 : 3.2)); s.ground = false;
      const c = i.run ? 0.36 : 0.44; s.nx = (s.nx ?? 0) + (dx * c - (s.nx ?? 0)) * DT * 3; s.nz = (s.nz ?? 0) + (dz * c - (s.nz ?? 0)) * DT * 3; dx = s.nx; dz = s.nz;
    } else { if (prof > 0.35) { const f = 1 - Math.min(0.62, (prof - 0.35) * 0.75); dx *= f; dz *= f; } s.nx = dx; s.nz = dz; s.vy = s.ground && !i.jump ? -1.5 : s.vy - 13 * DT; if (i.jump && s.ground) s.vy = prof > 0.6 ? 3.6 : 4.6; }
    const half = i.crouch ? 0.24 : 0.55; this.col.setHalfHeight(half);
    const g = this.sim.groupeA(s.p); if (!g) { s.p = [s.p[0] + dx + (platform?.x ?? 0), s.p[1], s.p[2] + dz + (platform?.z ?? 0)]; s.vy = 0; return 0; } // sol pas encore là
    if (this.sim.sansSol(s.p)) { s.p = [s.p[0] + (platform?.x ?? 0), s.p[1], s.p[2] + (platform?.z ?? 0)]; s.vy = 0; return 0; } // sa tuile manque encore : on attend sur place
    this.col.setTranslation({ x: s.p[0] - g.dx, y: s.p[1] + half + RADIUS + 0.03 - g.dy, z: s.p[2] - g.dz });
    let bute = false; const figes = this.figer(s.p), va = (x: number, z: number) => this.ctl.computeColliderMovement(this.col, { x, y: s.vy * DT, z }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALK_GROUPS, (c) => { if (c.handle === this.col.handle) return false; bute ||= this.sim.surPieds(c.handle, s.p); return !this.sim.dedans(c.handle, s.p, RADIUS - 0.04); }); try {
      va(dx, dz);
      // un objet à hauteur des pieds : si l'on est pris dedans (lâché sur nous, ou arête entamée), on s'écarte par une issue libre, pas à pas, sans jamais s'y enfoncer
      const calme = l < 0.1 && s.vy <= 0, hors = bute && !nage ? this.sim.sortie(s.p, calme ? RADIUS + 0.025 /* immobile : jusqu'au sol, pas en équilibre sur l'arête */ : RADIUS - 0.04, calme, (x, z) => !this.sim.touche([x, s.p[1] + 0.95, z], [0, 0, 0, 1], PLACE, WALK_GROUPS) && !!this.sim.rayon([x, s.p[1] + 0.5, z], [0, -1, 0], 1.1) /* jamais vers un vide */) : null;
      if (hors) { const d = Math.hypot(hors[0], hors[1]) || 1, ox = hors[0] / d, oz = hors[1] / d, pousse = Math.min(d + 0.002, 1.3 * DT), k = pousse - Math.min(0, dx * ox + dz * oz); va(dx + ox * k, dz + oz * k);
        const q = this.ctl.computedMovement(); if (q.x * ox + q.z * oz < pousse * 0.3 && l > 0.1) va(dx, dz); } // l'issue se referme : on traverse l'objet plutôt que d'y rester coincé
    } finally { for (const k of figes) k.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, false); }
    const m = this.ctl.computedMovement(); s.ground = this.ctl.computedGrounded(); if (s.ground && s.vy < 0) s.vy = 0;
    s.p = [s.p[0] + m.x + (platform?.x ?? 0), s.p[1] + m.y, s.p[2] + m.z + (platform?.z ?? 0)]; // porté d'un bloc par le bac : le contrôleur n'a que ses propres pas à juger
    if (s.p[1] < -60) s.p[1] = 60;
    return 0;
  }
  private plan = { cle: '', libre: new Uint8Array(0), nx: 0, nz: 0 };
  /** Aucun chemin ne mène de là à la porte : les objets qui ferment l'allée se laissent alors traverser, personne ne reste enfermé. Le plan ne se refait que si un objet a bougé. */
  private enferme(lay: Layout, spec: Mod['spec'], objets: ItemEnt[], x: number, z: number): boolean {
    const I = lay.inside!, D = lay.door!, G = 0.08, R = 0.2, sol = solDe(lay), nx = Math.max(1, Math.floor((I.x1 - I.x0 - 2 * R) / G) + 1), nz = Math.max(1, Math.floor((I.z1 - I.z0 - 2 * R) / G) + 1), X = (i: number) => I.x0 + R + i * G, Z = (j: number) => I.z0 + R + j * G;
    let cle = `${spec.kind},${spec.modele ?? ''},${nx},${nz},${D.side},${D.at},${D.x ?? 0}`; for (const o of objets) if (o.loc.at === 'module') cle += `|${o.def}${o.state.open ? 1 : 0}${o.state.feet ? 1 : 0},${o.loc.p.join()},${o.loc.yaw}`;
    if (this.plan.cle !== cle) {
      // 0 : fermé, 1 : praticable, 2 : relié à la porte
      const c = new Uint8Array(nx * nz).fill(1), fermer = (x0: number, x1: number, z0: number, z1: number) => { for (let i = 0; i < nx; i++) if (X(i) > x0 && X(i) < x1) for (let j = 0; j < nz; j++) if (Z(j) > z0 && Z(j) < z1) c[i * nz + j] = 0; };
      for (const f of lay.piece?.fixes ?? []) if (f.y1 - sol >= 0.4) fermer(f.x0 - 0.12, f.x1 + 0.12, f.z0 - 0.12, f.z1 + 0.12);
      for (const o of objets) { if (o.loc.at !== 'module' || !pleinABord(o, sol)) continue; const t = itemSize(o), [fx, fz] = footprint(t, o.loc.yaw), [a, b, d] = o.loc.p; if (b > sol + 1.7 || b + t[1] <= sol + 0.36 /* on l'enjambe ou on saute dessus */) continue; fermer(a - fx - R * 0.7, a + fx + R * 0.7, d - fz - R * 0.7, d + fz + R * 0.7); }
      const L: number[] = [], r = D.side === 'droite'; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (c[i * nz + j] === 1 && (r ? i === nx - 1 && Math.abs(Z(j) - D.at) < D.w / 2 - 0.1 : j === 0 && Math.abs(X(i) - (D.x ?? 0)) < D.w / 2 - 0.1)) { c[i * nz + j] = 2; L.push(i * nz + j); }
      while (L.length) { const k = L.pop()!, i = Math.floor(k / nz), j = k % nz; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]] as const) if (a >= 0 && b >= 0 && a < nx && b < nz && c[a * nz + b] === 1) { c[a * nz + b] = 2; L.push(a * nz + b); } }
      this.plan = { cle, libre: c, nx, nz };
    }
    const i0 = Math.round((x - I.x0 - R) / G), j0 = Math.round((z - I.z0 - R) / G); for (let i = Math.max(0, i0 - 1); i <= Math.min(nx - 1, i0 + 1); i++) for (let j = Math.max(0, j0 - 1); j <= Math.min(nz - 1, j0 + 1); j++) if (this.plan.libre[i * nz + j] === 2) return false; return true;
  }
  private aboard(s: WalkState, dx: number, dz: number, i: WalkInput, ent: (id: string) => ModuleEnt | undefined, items: (id: string) => ItemEnt[]): number {
    const m = this.sim.mods.get(s.aboard!), e = ent(s.aboard!), ins = m?.lay.inside;
    if (!m || !e || !ins || !m.lay.door) { s.aboard = null; return 0; }
    const d = m.lay.door, R = 0.2, r = d.side === 'droite'; let [x, y, z] = s.p;
    const wasIn = [x, z]; x += dx; z += dz;
    const stop = Math.abs(this.sim.speed(m)) < 0.6, open = aPorte(m.spec) ? e.state.door : e.state.deployed;
    const dx0 = d.x ?? 0, inDoor = r ? Math.abs(z - d.at) < d.w / 2 - 0.1 : Math.abs(x - dx0) < d.w / 2 - 0.1; if (basse(m.lay)) s.crouch = true;
    if (open && stop && inDoor && (r ? x > ins.x1 - 0.06 : z < ins.z0 + 0.06)) {
      const pose = this.sim.pose(m), o = outXZ(m.lay, m.spec), out: Vec3 = r ? [o.px + 0.72 - (m.lay.piece ? 0.35 : 0), 0.3, z] : [x, 0.3, o.pz - 0.72 + (m.lay.piece ? 0.25 : 0)], w = toWorld(pose, out);
      const hit = this.sim.rayon([w[0], w[1] + 1.2, w[2]], [0, -1, 0], 4);
      s.p = [w[0], hit ? w[1] + 1.2 - hit.t + 0.04 : w[1], w[2]]; s.aboard = null; s.vy = 0; s.ground = true; return yawOf(pose.q);
    }
    const mr = open && stop && inDoor ? 0 : R;
    x = Math.min(Math.max(x, ins.x0 + R), ins.x1 - (r ? mr : R)); z = Math.min(Math.max(z, ins.z0 + (r ? R : mr)), ins.z1 - R);
    let floor = solDe(m.lay), clos: boolean | null = null;
    for (const f of m.lay.piece?.fixes ?? []) {
      const fx = (f.x1 - f.x0) / 2, fz = (f.z1 - f.z0) / 2, ix = (f.x0 + f.x1) / 2, iz = (f.z0 + f.z1) / 2, B = 0.12, px = fx + B - Math.abs(x - ix), pz = fz + B - Math.abs(z - iz); if (px <= 0 || pz <= 0) continue;
      if (f.y1 <= y + 0.05) { floor = Math.max(floor, f.y1); continue; } if (f.y1 - y < 0.2) { floor = Math.max(floor, f.y1); continue; }
      if (px < pz) x += Math.sign(x - ix || 1) * px; else z += Math.sign(z - iz || 1) * pz;
    }
    for (const it of items(m.id)) {
      if (it.loc.at !== 'module' || !pleinABord(it, y)) continue; const sz = itemSize(it), petit = sz[0] * sz[2] < 0.12;
      const [fx, fz] = footprint(sz, it.loc.yaw), [ix, iy, iz] = it.loc.p, top = iy + sz[1], ex = x - ix, ez = z - iz;
      if (Math.abs(ex) < fx + R * 0.7 && Math.abs(ez) < fz + R * 0.7) {
        if (top <= y + 0.05 || petit && top - y < 0.34 /* bidon, coussin : on monte dessus, il ne barre pas l'allée */) { floor = Math.max(floor, top); continue; }
        if (iy > y + 1.7) continue;
        // un occupant déjà dans l'emprise peut toujours s'en dégager
        const px = fx + R * 0.7 - Math.abs(ex), pz = fz + R * 0.7 - Math.abs(ez), was = Math.abs(wasIn[0]! - ix) < fx + R * 0.7 - 0.03 && Math.abs(wasIn[1]! - iz) < fz + R * 0.7 - 0.03;
        if (was || (clos ??= this.enferme(m.lay, m.spec, items(m.id), wasIn[0]!, wasIn[1]!))) continue; if (px < pz) x += Math.sign(ex || 1) * px; else z += Math.sign(ez || 1) * pz;
      }
    }
    x = Math.min(Math.max(x, ins.x0 + R), ins.x1 - (r ? mr : R)); z = Math.min(Math.max(z, ins.z0 + (r ? R : mr)), ins.z1 - R);
    if (i.jump && s.ground) s.vy = 2.9; s.vy -= 10 * DT; y += s.vy * DT; if (y <= floor) { y = floor; s.vy = 0; s.ground = true; } else s.ground = false;
    s.p = [x, y, z]; return 0;
  }
}
/** À bord, cet objet a-t-il un volume pour qui a les pieds à cette hauteur ? */
const pleinABord = (it: ItemEnt, y: number): boolean => { if (it.loc.at !== 'module' || itemDef(it.def).wall) return false; const s = itemSize(it); return s[0] * s[2] >= 0.12 || s[1] >= 0.08 && (Math.max(s[0], s[2]) >= 0.2 || s[1] >= 0.35) && it.loc.p[1] <= y + 0.35; };
export function walkWorld(sim: Sim, s: WalkState, yaw: number): { p: Vec3; yaw: number } {
  const m = s.aboard ? sim.mods.get(s.aboard) : null; if (!m) return { p: s.p, yaw };
  const q: Pose = sim.pose(m); return { p: toWorld(q, s.p), yaw: wrap(yaw + yawOf(q.q)) };
}
