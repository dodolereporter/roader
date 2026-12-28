/** Le client et un serveur simulés dans le même processus, avec retard, gigue et paquets groupés comme sur un vrai réseau. */
import { beforeAll, describe, expect, test } from 'vitest';
import { defaultSpec, layoutOf, newParts, type ModuleEnt, type ModuleKind, type Pose, type Vec3 } from '@roader/content';
import { BTN, type Cmd, type SelfState, type Snap } from '@roader/protocol';
import { alongRoad, checkPlace, driveSans, ferryAt, FERRY_MS, IDLE, initPhysics, Sim, WalkerCtl, yawOf, type WalkState } from '@roader/physics';
import { FERRY, flat, ROADS } from '@roader/world';
import { Local } from '../apps/client/src/game/local.ts';
import { placeInModule, placeOnGround } from '../apps/client/src/game/placement.ts';
import { hitchMate } from '../apps/client/src/game/interact.ts';
import type { Body } from '../apps/client/src/game/sync.ts';
beforeAll(() => initPhysics());

const ent = (id: string, kind: ModuleKind, pose: Pose, tow: string | null): ModuleEnt => ({ id, type: 'module', rev: 1, owner: 'moi', name: id, spec: defaultSpec(kind), pose, tow, state: { door: true, curtain: false, deployed: false, lamp: false, parked: true }, access: 'tous', marks: [], km: 0, parts: newParts(kind) });
const quais = new Map([['bac', { x: FERRY.west.x, z: FERRY.west.z }]]);
function pair(kinds: ModuleKind[], s0 = 600, sol = true) {
  const r = ROADS[0]!, poses = alongRoad(r, s0, 1, kinds.map((k) => layoutOf(defaultSpec(k)))), ents = kinds.map((k, i) => ent('m' + i, k, poses[i]!, i ? 'm' + (i - 1) : null)), srv = new Sim(), cli = new Local(), q = poses[0]!.p;
  srv.focus([[q[0], q[2]]], 220, 99); if (sol) cli.sim.focus([[q[0], q[2]]], 220, 99);
  for (const e of ents) { srv.add(e.id, e.owner, e.spec, e.pose, e.parts); if (e.tow) srv.hitch(e.tow, e.id); cli.setModule(e); } return { srv, cli, ents };
}
const bodyOf = (s: Sim, id: string): Body => { const m = s.mods.get(id)!, v = m.body.linvel(), w = m.body.angvel(); return { ...s.pose(m), v: [v.x, v.y, v.z], w: [w.x, w.y, w.z] }; };
const self = (p: Vec3, over: Partial<SelfState> = {}): SelfState => ({ p, vy: 0, ground: true, aboard: null, seat: null, yaw: 0, ...over });

/** Fait rouler client et serveur ensemble. `lag` est le retard aller, en pas de simulation. */
function drive(kinds: ModuleKind[], sec: number, cmdAt: (t: number) => Cmd, lag = 5, kick?: { t: number; dv: number }, fige?: { t: number; n: number; aide: boolean }) {
  const { srv, cli, ents } = pair(kinds), ids = ents.map((e) => e.id), up: { at: number; s: number; c: Cmd }[] = [], down: { at: number; ack: number; b: Map<string, Body> }[] = []; let cur: Cmd = [BTN.hand, 0, 0, 0, 0, 0], ack = 0, buf: { s: number; c: Cmd }[] = [], maxErr = 0, jeune = 0; const queue: { s: number; c: Cmd }[] = [];
  cli.predict(ids, (id) => bodyOf(srv, id)); const jumps: number[] = []; let last = cli.view('m0', 1)!.p;
  for (let t = 0; t < sec * 60; t++) {
    // image figée : rien ne sort ni n'entre chez le client ; au réveil, six pas au plus, comme dans la boucle d'image
    const dort = !!fige && t >= fige.t && t < fige.t + fige.n, reveil = !!fige && t === fige.t + fige.n; if (reveil && fige!.aide) cli.rattraper(fige!.n - 6, buf.length);
    for (let k = dort ? 0 : reveil ? 6 : 1; k > 0; k--) { const c = cmdAt(t), s = cli.step(c, quais, () => {}); buf.push({ s, c }); if (buf.length === 3) { const j = (t * 7) % 3; for (const b of buf) up.push({ at: t + lag + j, ...b }); buf = []; } }
    while (up.length && up[0]!.at <= t) queue.push(up.shift()!);
    const e = queue.shift(); if (e) { cur = e.c; ack = e.s; jeune = 0; } else jeune++; if (kick?.t === t) { const m = srv.mods.get('m0')!, v = m.body.linvel(); m.body.setLinvel({ x: v.x + kick.dv, y: v.y, z: v.z }, true); }
    srv.step((m) => m.id === 'm0' ? driveSans(cur, jeune, srv.speed(m)) : IDLE); if (t % 3 === 0) down.push({ at: t + lag, ack, b: new Map(ids.map((id) => [id, bodyOf(srv, id)])) });
    while (!dort && down.length && down[0]!.at <= t) { const d = down.shift()!; cli.correct({ t: 0, ack: d.ack, self: self([0, 0, 0]), mods: [], pl: [] } as Snap, (id) => d.b.get(id) ?? null, quais, () => 0, () => {}); if (t > 60) maxErr = Math.max(maxErr, cli.lastError); }
    cli.tick(1 / 60); const v = cli.view('m0', 1)!.p; jumps.push(Math.hypot(v[0] - last[0], v[1] - last[1], v[2] - last[2])); last = v;
  }
  const gap = ids.slice(1).map((id, i) => { const a = cli.view(ids[i]!, 1)!, b = cli.view(id, 1)!; const A = cli.sim.mods.get(ids[i]!)!, B = cli.sim.mods.get(id)!, w = (p: Pose, v: Vec3) => { const [x, y, z, k] = p.q, [q, r, s] = v, tx = 2 * (y * s - z * r), ty = 2 * (z * q - x * s), tz = 2 * (x * r - y * q); return [p.p[0] + q + k * tx + y * tz - z * ty, p.p[1] + r + k * ty + z * tx - x * tz, p.p[2] + s + k * tz + x * ty - y * tx]; }; const h = w(a, A.lay.rear), f = w(b, B.lay.front!); return Math.hypot(h[0]! - f[0]!, h[1]! - f[1]!, h[2]! - f[2]!); });
  return { srv, cli, maxErr, gap, step: Math.max(...jumps), speed: cli.sim.speed(cli.sim.mods.get('m0')!) };
}
describe('prédiction du convoi', () => {
  test('sol pas encore calculé : le convoi suit le serveur au lieu de tomber, puis repart sans correction', () => {
    const { srv, cli, ents } = pair(['utilitaire', 'caravane'], 600, false), ids = ents.map((e) => e.id), va = (): void => { const s = cli.step([0, 0.8, 0, 0, 0, 0], quais, () => {}); srv.step((m) => m.id === 'm0' ? driveSans([0, 0.8, 0, 0, 0, 0], 0, srv.speed(m)) : IDLE); if (s % 3 === 0) cli.correct({ t: 0, ack: s, self: self([0, 0, 0]), mods: [], pl: [] } as Snap, (id) => bodyOf(srv, id), quais, () => 0, () => {}); };
    const ecart = () => Math.max(...ids.map((id) => { const a = srv.pose(srv.mods.get(id)!).p, b = cli.sim.pose(cli.sim.mods.get(id)!).p; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }));
    cli.predict(ids, (id) => bodyOf(srv, id)); let pire = 0; for (let t = 0; t < 180; t++) { va(); pire = Math.max(pire, ecart()); } expect(pire).toBeLessThan(0.6); expect(cli.corrections + cli.resets).toBe(0);
    const q = srv.pose(srv.mods.get('m0')!).p; cli.sim.focus([[q[0], q[2]]], 220, 99); for (let t = 0; t < 120; t++) va(); expect(cli.resets).toBe(0); expect(ecart()).toBeLessThan(0.3);
  });
  test('deux modules : la prédiction colle au serveur sans recalage', () => {
    const r = drive(['utilitaire', 'caravane'], 8, (t) => [0, t < 220 ? 0.9 : 0, Math.sin(t / 40) * 0.1, t > 300 ? 0.6 : 0, 0, 0]);
    expect(r.cli.resets).toBe(0); expect(r.maxErr).toBeLessThan(0.6); for (const g of r.gap) expect(g).toBeLessThan(0.12);
  });
  test('cinq remorques restent attelées à l’écran après une poussée inattendue', () => {
    const r = drive(['utilitaire', 'plateau', 'cuisine', 'atelier', 'caravane', 'terrasse'], 9, () => [0, 0.8, 0, 0, 0, 0], 7, { t: 260, dv: 1.6 });
    for (const g of r.gap) expect(g).toBeLessThan(0.2); const s = bodyOf(r.srv, 'm0').p, c = r.cli.sim.pose(r.cli.sim.mods.get('m0')!).p; expect(Math.hypot(s[0] - c[0], s[2] - c[2])).toBeLessThan(4); expect(r.step).toBeLessThan(0.5);
  });
  test.each([18, 40])('une image figée de %i pas se rattrape sans recalage', (n) => {
    const c = (): Cmd => [0, 1, 0, 0, 0, 0], sans = drive(['utilitaire', 'caravane'], 7, c, 5, undefined, { t: 260, n, aide: false }), avec = drive(['utilitaire', 'caravane'], 7, c, 5, undefined, { t: 260, n, aide: true });
    console.log(`figée ${n} pas : écart ${sans.maxErr.toFixed(2)} → ${avec.maxErr.toFixed(2)} m, recalages ${sans.cli.resets} → ${avec.cli.resets}, corrections ${sans.cli.corrections} → ${avec.cli.corrections}`);
    expect(avec.cli.resets).toBe(0); expect(avec.maxErr).toBeLessThan(Math.min(1.5, sans.maxErr)); for (const g of avec.gap) expect(g).toBeLessThan(0.12);
  });
  test('une téléportation recale tout le convoi d’un bloc', () => {
    const { srv, cli, ents } = pair(['utilitaire', 'caravane']); cli.predict(ents.map((e) => e.id), (id) => bodyOf(srv, id)); for (let i = 0; i < 6; i++) cli.step([BTN.hand, 0, 0, 0, 0, 0], quais, () => {});
    const poses = alongRoad(ROADS[0]!, 760, 1, ents.map((e) => layoutOf(e.spec))), at = new Map(ents.map((e, i) => [e.id, { ...poses[i]!, v: [0, 0, 0] as Vec3, w: [0, 0, 0] as Vec3 }]));
    cli.correct({ t: 0, ack: 3, self: self([0, 0, 0]), mods: [], pl: [] }, (id) => at.get(id)!, quais, () => 0, () => {}); expect(cli.resets).toBe(1); ents.forEach((e, i) => { const p = cli.sim.pose(cli.sim.mods.get(e.id)!).p; expect(Math.hypot(p[0] - poses[i]!.p[0], p[2] - poses[i]!.p[2])).toBeLessThan(0.6); });
  });
});
describe('prédiction du marcheur', () => {
  test('reste identique au serveur, y compris en entrant dans la caravane', () => {
    const { srv, cli, ents } = pair(['utilitaire', 'caravane']), e = ents[1]!, l = layoutOf(e.spec), y = yawOf(e.pose.q), fx = Math.cos(y), fz = -Math.sin(y), ox = e.spec.wid / 2 + 1.6, dz = l.door!.at, p: Vec3 = [e.pose.p[0] + fx * ox + Math.sin(y) * dz, e.pose.p[1] + 0.4, e.pose.p[2] + fz * ox + Math.cos(y) * dz];
    const w: WalkState = { p: [...p], vy: 0, ground: true, crouch: false, aboard: null }, ctl = new WalkerCtl(srv); for (let i = 0; i < 3; i++) { srv.step(() => null); cli.sim.step(() => null); } cli.stand(self([...p])); let look = y - Math.PI / 2; const q: { s: number; c: Cmd }[] = [], snaps: { at: number; s: Snap }[] = [];
    for (let t = 0; t < 150; t++) {
      const c: Cmd = [0, t > 20 && t < 110 ? 1 : 0, 0, 0, look, 0]; const s = cli.step(c, quais, (d) => { look += d; }); q.push({ s, c });
      if (q.length > 5) { const k = q.shift()!; const d = ctl.step(w, { fwd: k.c[1], side: k.c[2], run: false, jump: false, crouch: false, yaw: k.c[4] }, srv.mods.values(), (id) => ents.find((m) => m.id === id), () => []); void d; srv.step(() => null); if (t % 3 === 0) snaps.push({ at: t + 5, s: { t: 0, ack: k.s, self: self([...w.p], { vy: w.vy, ground: w.ground, aboard: w.aboard }), mods: [], pl: [] } }); }
      while (snaps.length && snaps[0]!.at <= t) cli.correct(snaps.shift()!.s, () => null, quais, () => look, (v) => { look = v; });
    }
    expect(w.aboard).toBe('m1'); expect(cli.walk!.aboard).toBe('m1'); expect(Math.hypot(cli.walk!.p[0] - w.p[0], cli.walk!.p[2] - w.p[2])).toBeLessThan(0.05); expect(cli.corrections).toBeLessThan(4);
  });
});
describe('règles partagées', () => {
  const box = ent('c', 'caravane', { p: [0, 0, 0], q: [0, 0, 0, 1] }, null), l = layoutOf(box.spec), item = (def: 'lampe' | 'tablette' | 'lit' | 'table', id: string, p: Vec3 = [0, l.floorY, 0], yaw = 0) => ({ id, type: 'item' as const, rev: 1, def, owner: 'moi', loc: { at: 'module' as const, module: 'c', p, yaw, on: null }, state: { on: false, open: false, feet: true }, color: '#ffffff', tag: { origin: '', km: 0, restored: 0, signed: [] } });
  test('une tablette visée sur une paroi s’y adosse, la lampe se pose dessus', () => {
    const t = placeInModule(box, box.pose, [], item('tablette', 't'), { p: [l.inside!.x0, 1.2, -0.6], n: [1, 0, 0], dist: 1, pick: { t: 'module', module: 'c' } }, -Math.PI / 2, 0); expect(t.why).toBeNull();
    const tab = item('tablette', 't', t.p, t.yaw), a = placeInModule(box, box.pose, [tab], item('lampe', 'l'), { p: [t.p[0], t.p[1] + 0.05, t.p[2] + 0.1], n: [0, 1, 0], dist: 1, pick: { t: 'item', id: 't' } }, 0, 0); expect(a.on).toBe('t'); expect(a.why).toBeNull(); expect(a.p[1]).toBeCloseTo(t.p[1] + 0.05);
  });
  test('refuse la porte, la baie, les chevauchements et explique pourquoi', () => {
    expect(checkPlace(box.spec, [], item('table', 't'), [l.inside!.x1 - 0.4, l.floorY, l.door!.at], 0, null)).toMatch(/porte/); expect(checkPlace(box.spec, [], item('tablette', 't'), [l.inside!.x0 + 0.13, 1.6, 0.75], Math.PI / 2, null)).toMatch(/baie/);
    expect(checkPlace(box.spec, [item('table', 'a', [-0.5, l.floorY, 0.8])], item('table', 'b'), [-0.4, l.floorY, 0.9], 0, null)).toMatch(/Table/); expect(placeOnGround(item('lampe', 'l'), { p: [0, 0, 0], n: [0.75, 0.65, 0], dist: 1, pick: null }, 0, 0).why).toMatch(/pente/); expect(placeOnGround(item('lampe', 'l'), { p: [0, 0, 0], n: [1, 0, 0], dist: 1, pick: null }, 0, 0).why).toMatch(/par terre/); expect(placeOnGround(item('lampe', 'l'), { p: [0, 0, 0], n: [0, 1, 0], dist: 1, pick: { t: 'capot', module: 'm' } }, 0, 0).why).toMatch(/véhicule/);
  });
  test('le bac part et arrive en douceur, sans dépasser', () => { const f = { from: 'ouest' as const, moving: true, t0: 1000 }; expect(ferryAt(f, 1000).x).toBeCloseTo(FERRY.west.x); expect(ferryAt(f, 1000 + FERRY_MS).x).toBeCloseTo(FERRY.east.x); expect(ferryAt(f, 1e9).done).toBe(true); expect(Math.abs(ferryAt(f, 1016.7).x - FERRY.west.x)).toBeLessThan(0.01); });
  test('l’attelage ne propose qu’un module libre et proche', () => {
    const car = ent('v', 'utilitaire', { p: [0, 0, 0], q: [0, 0, 0, 1] }, null), a = layoutOf(car.spec), at = (z: number) => ent('r', 'plateau', { p: [0, 0, z], q: [0, 0, 0, 1] }, null), z0 = a.rear[2] - layoutOf(defaultSpec('plateau')).front![2]; const go = (r: ModuleEnt) => { const m = new Map([['v', car], ['r', r]]); return hitchMate({ modules: m, pose: (id) => m.get(id)!.pose }, 'v', 'arriere')?.id ?? null; };
    expect(go(at(z0 - 0.8))).toBe('r'); expect(go(at(z0 - 6))).toBeNull(); expect(go({ ...at(z0 - 0.8), tow: 'v' })).toBeNull();
  });
  test('l’aire de départ existe', () => { expect(flat('depart').label).toContain('Tilleuls'); });
});
