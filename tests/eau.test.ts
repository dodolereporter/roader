import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSpec, newParts, type Vec3 } from '@roader/content';
import { FLOTTE, IDLE, initPhysics, Sim, WalkerCtl, yawQuat, type WalkInput, type WalkState } from '@roader/physics';
import { ground } from '@roader/world';

const L: Vec3 = [0, 0, -300]; let s: Sim;
beforeAll(async () => { await initPhysics(); s = new Sim(); s.focus([[L[0], L[2]]], 200, 99); s.world.step(); });
const G: WalkInput = { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: Math.PI / 2 };
const nager = (w: WalkerCtl, e: WalkState, i: Partial<WalkInput>, sec: number) => { for (let k = 0; k < sec * 60; k++) w.step(e, { ...G, ...i }, [], () => undefined, () => []); return e; };

describe('nage', () => {
  it('flotte à la surface, plonge, puis remonte', () => {
    expect(ground(L[0], L[2]).y).toBeLessThan(-6); const w = new WalkerCtl(s), e: WalkState = { p: [L[0], 2.5, L[2]], vy: 0, ground: false, crouch: false, aboard: null };
    nager(w, e, {}, 5); expect(e.p[1]).toBeCloseTo(-FLOTTE, 1); const x = e.p[0]; nager(w, e, { fwd: 1 }, 4); expect(e.p[0] - x).toBeGreaterThan(3); expect(e.p[0] - x).toBeLessThan(7);
    nager(w, e, { crouch: true }, 4); expect(e.p[1]).toBeLessThan(-4); nager(w, e, {}, 9); expect(e.p[1]).toBeCloseTo(-FLOTTE, 1);
  });
  it('rejoint une berge en pente à la nage et ressort à pied', () => {
    let x = L[0]; while (ground(x, L[2]).y < 0.8 && x < 700) x += 2; const pied = x; while (ground(x, L[2]).y > -4) x -= 2; s.focus([[pied, L[2]]], 200, 99); s.world.step();
    const w = new WalkerCtl(s), e: WalkState = { p: [x, -1.4, L[2]], vy: 0, ground: false, crouch: false, aboard: null }; for (let k = 0; k < 60 * 90 && e.p[1] < 0.4; k++) w.step(e, { ...G, fwd: 1, run: true }, [], () => undefined, () => []);
    expect(e.p[1]).toBeGreaterThan(0.3); expect(e.ground).toBe(true); s.focus([[L[0], L[2]]], 200, 99);
  });
});
describe('véhicules à l’eau', () => {
  for (const kind of ['utilitaire', 'caravane'] as const) it(`${kind} : flotte d’abord, se remplit, puis coule droit`, () => {
    const m = s.add('v', 'a', defaultSpec(kind), { p: [L[0], 0.4, L[2]], q: yawQuat(0) }, newParts(kind)); let haut = 9, bas = -9, penche = 1;
    for (let k = 0; k < 60 * 6; k++) { s.step(() => ({ ...IDLE, hand: false })); if (k > 180) { const y = s.pose(m).p[1]; haut = Math.min(haut, y); bas = Math.max(bas, y); } }
    expect(haut, 'reste à la surface').toBeGreaterThan(-1.3); expect(bas).toBeLessThan(0.2); expect(m.inonde).toBeGreaterThan(0.02); expect(m.noye).toBe(false);
    let t = 6; for (; t < 90 && m.inonde < 1; t += 1 / 60) { s.step(() => ({ ...IDLE, hand: false })); const q = s.pose(m).q; penche = Math.min(penche, 1 - 2 * (q[0] ** 2 + q[2] ** 2)); }
    expect(t, 'laisse le temps de sortir').toBeGreaterThan(12); expect(t).toBeLessThan(80); expect(m.noye).toBe(true); for (let k = 0; k < 60 * 6; k++) s.step(() => ({ ...IDLE, hand: false })); expect(s.pose(m).p[1]).toBeLessThan(-2.5); expect(penche, 'ne se retourne pas').toBeGreaterThan(0.6); s.remove('v');
  });
  it('avance un peu en brassant l’eau tant que le moteur tourne', () => { const m = s.add('v', 'a', defaultSpec('utilitaire'), { p: [L[0], 0, L[2]], q: yawQuat(0) }, newParts('utilitaire')); for (let k = 0; k < 60 * 8; k++) s.step(() => ({ throttle: 1, brake: 0, steer: 0, hand: false })); expect(s.pose(m).p[2] - L[2]).toBeGreaterThan(4); s.remove('v'); });
  it('traverse un gué sans caler, et sèche une fois dehors', () => { const m = s.add('v', 'a', defaultSpec('utilitaire'), { p: [345, 2.4, -200], q: yawQuat(0) }, newParts('utilitaire')); s.focus([[345, -200]], 120, 99); m.inonde = 0.6; m.noye = true; for (let k = 0; k < 60 * 6; k++) s.step(() => ({ ...IDLE, hand: false })); expect(m.noye).toBe(false); s.remove('v'); });
});
