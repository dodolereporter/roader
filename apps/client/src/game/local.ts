/** Prédiction locale : même simulation et même marcheur que le serveur, corrigés par ses états. */
import { casierDe, vehiculeDe, chargement, chargeVrac, masseDe, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { BTN, type Cmd, type SelfState, type Snap } from '@roader/protocol';
import { driveOf, driveSans, IDLE, montePont, Sim, WalkerCtl, yawOf, type Mod, type WalkState } from '@roader/physics';
import { BACS, surLeBac } from '@roader/world';
import { Allure, compareConvoy, fixConvoy, History, slerp, lerp3, Smooth, wrapAngle, type Body, type Convoy } from './sync.ts';

type State = { t: 'convoi'; c: Convoy } | { t: 'pied'; w: WalkState; bacs: Bacs } | { t: 'rien' };
const copy = (w: WalkState): WalkState => ({ ...w, p: [...w.p] });
/** Place de chaque bac en service, par identifiant. */
export type Bacs = ReadonlyMap<string, { x: number; z: number }>;
/** Bac dont le pont porte ce point, ou une chaîne vide. */
export const bacSous = (p: Vec3, bacs: Bacs): string => { for (const b of BACS) { const f = bacs.get(b.id); if (f && surLeBac(p, f.x, f.z, b)) return b.id; } return ''; };

export class Local {
  sim = new Sim(); walker = new WalkerCtl(this.sim); hist = new History<State>(); walk: WalkState | null = null; smooth = new Smooth(); /** ralentit nos pas quand le serveur ne suit plus */ allure = new Allure();
  ents = new Map<string, ModuleEnt>(); items = new Map<string, ItemEnt>();
  /** Convoi prédit, de la voiture à la dernière remorque ; vide quand on ne conduit pas. */
  convoy: string[] = []; private prev = new Map<string, Pose>(); private cur = new Map<string, Pose>(); private shift = new Map<string, Smooth>();
  private walkPrev: Vec3 = [0, 0, 0]; private bacs: Bacs = new Map(); /** Droit d'entrer dans un module, même règle que le serveur. */ allowed: (e: ModuleEnt) => boolean = () => true; corrections = 0; resets = 0; lastError = 0;

  itemsOf = (id: string) => { const out: ItemEnt[] = []; for (const i of this.items.values()) if (i.loc.at === 'module' && i.loc.module === id) out.push(i); return out; };
  /** Véhicule où se trouve l'objet, directement ou dans un meuble. */
  moduleDe(i: ItemEnt | undefined): string | null { const l = i?.loc.at === 'meuble' ? this.items.get(i.loc.meuble)?.loc : i?.loc; return vehiculeDe(l); }
  ent = (id: string) => this.ents.get(id);
  // -------------------------------------------------------------- entités
  setModule(e: ModuleEnt, pose: Pose = e.pose) {
    const old = this.ents.get(e.id), m = this.sim.mods.get(e.id); this.ents.set(e.id, e);
    if (!m || !old || JSON.stringify(old.spec) !== JSON.stringify(e.spec)) this.build(e.id, m ? this.sim.pose(m) : pose); else if (old.rev !== e.rev) this.sim.setParts(e.id, e.parts, e.meca);
    this.relink();
  }
  removeModule(id: string) { this.ents.delete(id); this.sim.remove(id); this.convoy = this.convoy.filter((c) => c !== id); if (this.walk?.aboard === id) this.walk.aboard = null; }
  private build(id: string, pose: Pose, b?: Body) {
    const e = this.ents.get(id)!, dyn = this.convoy.includes(id), m = this.sim.add(id, e.owner, e.spec, pose, e.parts, !dyn, e.meca);
    if (b) this.sim.setPose(m, { p: b.p, q: b.q }, b.v, b.w); this.load(id); return m;
  }
  load(id: string) { if (!this.sim.mods.has(id)) return; const { kg, c } = chargement([...this.items.values()].filter((i) => this.moduleDe(i) === id).map((i) => { const l = i.loc.at === 'meuble' ? this.items.get(i.loc.meuble)?.loc : i.loc; return { kg: masseDe(i), p: l?.at === 'module' ? l.p : l?.at === 'casier' ? casierDe(this.ents.get(id)!.spec, l.casier)?.p ?? null : null }; }).concat(chargeVrac(this.ents.get(id)?.vrac))), m = this.sim.mods.get(id)!; if (m.load !== kg || c.some((v, i) => Math.abs(v - m.centre[i]!) > 1e-6)) this.sim.setLoad(id, kg, c); }
  /** Refait les attelages d'après les entités : reconstruire un corps les défait. */
  private relink() {
    for (const [id, e] of this.ents) { const m = this.sim.mods.get(id); if (!m || m.tow === e.tow) continue; if (e.tow && this.sim.mods.has(e.tow)) this.sim.hitch(e.tow, id); else if (m.tow) this.sim.unhitch(id); }
  }
  /** Convoi dont `id` est la tête, d'après les entités. */
  chain(id: string): string[] { const out = [id]; for (let k = 0; k < 12; k++) { const n = [...this.ents.values()].find((e) => e.tow === out[out.length - 1]); if (!n || out.includes(n.id)) break; out.push(n.id); } return out; }
  /** Choisit le convoi à prédire. Les corps passent de cinématiques à dynamiques, tous ensemble. */
  predict(ids: string[], auth: (id: string) => Body | null) {
    if (ids.length === this.convoy.length && ids.every((d, i) => d === this.convoy[i])) return;
    const old = this.convoy; this.convoy = ids; this.allure.recevoir(undefined); this.hist.map(() => ({ t: 'rien' }));
    for (const id of new Set([...old, ...ids])) { if (!this.ents.has(id)) continue; const a = auth(id), m = this.sim.mods.get(id); this.build(id, a ? { p: a.p, q: a.q } : m ? this.sim.pose(m) : this.ents.get(id)!.pose, a ?? undefined); }
    this.relink(); this.prev.clear(); this.cur.clear(); this.shift.clear(); for (const id of ids) { const p = this.sim.pose(this.sim.mods.get(id)!); this.prev.set(id, p); this.cur.set(id, p); this.shift.set(id, new Smooth()); }
  }
  /** Place un module distant là où il est affiché : il sert d'obstacle et de sol. */
  place(id: string, pose: Pose) {
    const m = this.sim.mods.get(id); if (!m || !m.kinematic) return; const t = this.sim.pose(m).p;
    this.sim.mener(m, pose, Math.hypot(t[0] - pose.p[0], t[1] - pose.p[1], t[2] - pose.p[2]) > 3);
  }
  private bodies(): Convoy { const o: Convoy = new Map(); for (const id of this.convoy) { const m = this.sim.mods.get(id)!, p = this.sim.pose(m), v = m.body.linvel(), w = m.body.angvel(); o.set(id, { ...p, v: [v.x, v.y, v.z], w: [w.x, w.y, w.z] }); } return o; }
  private put(c: Convoy) { for (const [id, b] of c) { const m = this.sim.mods.get(id); if (m) this.sim.setPose(m, { p: b.p, q: b.q }, b.v, b.w); } }
  /** Le sol manque sous le convoi (reprise, dépanneuse, calcul en retard) : la prédiction attend, l'état du serveur fait foi. */
  private get sansSol() { return this.convoy.some((id) => !this.sim.solPret(this.sim.mods.get(id)!)); }
  private advance(c: Cmd) { if (this.sansSol) { /* le pas se fait quand même : c'est lui qui range les tuiles */ const b = this.bodies(); this.sim.step(() => IDLE); this.put(b); return; } const h = this.convoy[0]; this.sim.step((m: Mod) => m.id === h ? driveOf(c, this.sim.speed(m)) : IDLE); }

  /**
   * Image figée : le serveur a continué `n` pas sans commande fraîche. `gardees` : commandes jouées ici mais pas encore envoyées. On refait ces pas avec sa règle, l'écran rattrape en glissant,
   * au lieu d'attendre une correction. Au-delà d'une seconde, refaire les pas figerait encore : l'état du serveur recale.
   */
  rattraper(n: number, gardees = 0) {
    const h = this.convoy[0], l = this.hist.pending(), k = l.length - gardees - 1, e = l[k]; if (!h || !e || e.state.t !== 'convoi' || n < 1 || n > 60 || this.sansSol) return; const avant = this.convoy.map((id) => this.sim.pose(this.sim.mods.get(id)!).p);
    // les commandes pas encore parties n'ont pas été jouées là-bas : on revient avant elles, et on les rejoue après
    if (gardees) this.put(e.state.c); for (let i = 1; i <= n; i++) this.sim.step((m: Mod) => m.id === h ? driveSans(e.c, i, this.sim.speed(m)) : IDLE);
    for (const q of l.slice(k + 1)) { this.advance(q.c); q.state = { t: 'convoi', c: this.bodies() }; } this.convoy.forEach((id, i) => this.slide(id, avant[i]!, this.sim.pose(this.sim.mods.get(id)!).p));
  }

  // -------------------------------------------------------------- pas fixe
  /** Hauteur d'un pont élévateur au prochain pas ; qui se tient sur le plateau le suit. */
  lift(id: string, h: number) { const k = this.sim.ponts.get(id); if (!k || k.h === h) return; const d = h - k.h, w = this.walk; if (w && !w.aboard && Math.abs(d) < 0.1 && montePont(k.p, k.h, w.p)) w.p[1] += d; this.sim.movePont(id, h, Math.abs(d) >= 0.1); }
  /** Avance d'un pas et renvoie le numéro de la commande. `turn` reçoit le changement de repère du regard. */
  step(c: Cmd, bacs: Bacs, turn: (d: number) => void, active = true): number {
    const avant = this.bacs, sous = this.walk && !this.walk.aboard ? bacSous(this.walk.p, bacs) : ''; let dep: { x: number; z: number } | null = null; this.bacs = bacs;
    for (const [id, f] of bacs) { const a = avant.get(id), saut = !a || Math.hypot(f.x - a.x, f.z - a.z) > 3; if (id === sous && !saut) dep = { x: f.x - a.x, z: f.z - a.z }; this.sim.moveFerry(id, f.x, f.z); }
    if (this.convoy.length) {
      this.advance(c); for (const id of this.convoy) { this.prev.set(id, this.cur.get(id)!); this.cur.set(id, this.sim.pose(this.sim.mods.get(id)!)); }
      return this.hist.push(c, { t: 'convoi', c: this.bodies() });
    }
    if (this.walk) {
      const w = this.walk; this.walkPrev = [...w.p]; const was = w.aboard;
      if (active) { const d = this.move(w, c, dep); if (d) turn(d); if (w.aboard !== was) this.walkPrev = [...w.p]; }
      this.sim.step(() => null); return this.hist.push(c, { t: 'pied', w: copy(w), bacs });
    }
    this.sim.step(() => null); return this.hist.push(c, { t: 'rien' });
  }
  private open(): Mod[] { const o: Mod[] = []; for (const m of this.sim.mods.values()) { const e = this.ents.get(m.id); if (e && this.allowed(e)) o.push(m); } return o; }
  private move(w: WalkState, c: Cmd, dep: { x: number; z: number } | null) {
    const plat = !w.aboard && dep && (dep.x || dep.z) ? dep : null;
    return this.walker.step(w, { fwd: c[1], side: c[2], run: !!(c[0] & BTN.run), jump: !!(c[0] & BTN.jump), crouch: !!(c[0] & BTN.crouch), yaw: c[4] }, this.open(), this.ent, this.itemsOf, plat);
  }

  // -------------------------------------------------------------- états du serveur
  /** Recale le marcheur sur l'état donné, sans rejouer : changement de siège, chute, téléportation. */
  stand(s: SelfState) { this.walk = { p: [...s.p], vy: s.vy, ground: s.ground, crouch: false, aboard: s.aboard }; this.walkPrev = [...s.p]; this.smooth.d = [0, 0, 0]; this.hist.map(() => ({ t: 'rien' })); }
  correct(snap: Snap, auth: (id: string) => Body | null, alors: Bacs, worldYaw: () => number, setYaw: (y: number) => void) {
    this.allure.recevoir(this.convoy.length ? snap.file : undefined); const st = this.hist.ack(snap.ack);
    if (this.convoy.length) {
      const a: Convoy = new Map(); for (const id of this.convoy) { const b = auth(id); if (!b) return; a.set(id, b); }
      if (st?.t !== 'convoi') return; // accusé déjà traité, ou pas antérieur à la prise du volant
      if (this.sansSol) { const avant = this.bodies(); this.put(a); this.hist.map((s) => s.t === 'convoi' ? { t: 'convoi', c: a } : s); for (const id of this.convoy) this.slide(id, avant.get(id)!.p, a.get(id)!.p); return; }
      const v = compareConvoy(st.c, a), h = this.convoy[0]!, p = st.c.get(h)?.p, q = a.get(h)!.p; if (p) this.lastError = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (v.kind === 'doux') { this.corrections++; const before = this.bodies(), after = fixConvoy(before, v.fixes); this.put(after); for (const id of this.convoy) this.slide(id, before.get(id)!.p, after.get(id)!.p); this.hist.map((s) => s.t === 'convoi' ? { t: 'convoi', c: fixConvoy(s.c, v.fixes) } : s); }
      if (v.kind === 'recaler') {
        this.resets++; const before = this.bodies(); this.sim.wake(this.convoy[0]!); this.put(a);
        // au-delà d'une demi-seconde de commandes, rejouer coûterait plus que l'écart
        const pend = this.hist.pending(), skip = Math.max(0, pend.length - 30); pend.forEach((e, i) => { if (i >= skip) this.advance(e.c); e.state = { t: 'convoi', c: this.bodies() }; });
        const after = this.bodies(); for (const id of this.convoy) this.slide(id, before.get(id)!.p, after.get(id)!.p);
      }
      return;
    }
    const w = this.walk; if (!w || st?.t !== 'pied') return;
    const s = snap.self, deck = s.aboard ? '' : bacSous(s.p, alors), f0 = alors.get(deck), f1 = st.bacs.get(deck), ax = s.p[0] + (f0 && f1 ? f1.x - f0.x : 0), az = s.p[2] + (f0 && f1 ? f1.z - f0.z : 0), e = Math.hypot(ax - st.w.p[0], s.p[1] - st.w.p[1], az - st.w.p[2]); this.lastError = e;
    if (s.aboard === st.w.aboard && e < (deck ? 0.15 : 0.03)) return;
    this.corrections++; const yaw = worldYaw(), r: WalkState = { p: [ax, s.p[1], az], vy: s.vy, ground: s.ground, crouch: st.w.crouch, aboard: s.aboard };
    for (const q of this.hist.pending()) if (q.state.t === 'pied') { this.move(r, q.c, null); q.state = { t: 'pied', w: copy(r), bacs: q.state.bacs }; }
    const changed = r.aboard !== w.aboard; this.walk = r; this.walkPrev = [...r.p];
    if (changed) { const m = r.aboard ? this.sim.mods.get(r.aboard) : null; setYaw(wrapAngle(yaw - (m ? yawOf(this.sim.pose(m).q) : 0))); } else this.smooth.shift(w.p, r.p);
  }
  /** La pose affichée ne saute pas : l'écart est rendu puis résorbé. */
  private slide(id: string, from: Vec3, to: Vec3) { const p = this.sim.pose(this.sim.mods.get(id)!); this.cur.set(id, p); const pr = this.prev.get(id)!; this.prev.set(id, { p: [pr.p[0] + to[0] - from[0], pr.p[1] + to[1] - from[1], pr.p[2] + to[2] - from[2]], q: pr.q }); this.shift.get(id)?.shift(from, to); }
  tick(dt: number) { this.smooth.step(dt); for (const s of this.shift.values()) s.step(dt); }
  /** Pose affichée d'un module prédit. Le décalage visuel est celui de la tête : le convoi reste d'un seul tenant. */
  view(id: string, a: number): Pose | null { const p = this.prev.get(id), c = this.cur.get(id); if (!p || !c) return null; const q = lerp3(p.p, c.p, a), d = this.shift.get(this.convoy[0]!)?.d ?? [0, 0, 0]; return { p: [q[0] + d[0], q[1] + d[1], q[2] + d[2]], q: slerp(p.q, c.q, a) }; }
  viewWalk(a: number): Vec3 { const q = lerp3(this.walkPrev, this.walk!.p, a), d = this.smooth.d; return [q[0] + d[0], q[1] + d[1], q[2] + d[2]]; }
}
