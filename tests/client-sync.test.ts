import { describe, expect, test } from 'vitest';
import type { Quat, Vec3 } from '@roader/content';
import type { Cmd } from '@roader/protocol';
import { angleQ, compareConvoy, farMod, farPlay, fixConvoy, History, lerpAngle, mixMod, mixPlay, ServerClock, slerp, Smooth, Track, type Body, type Convoy } from '../apps/client/src/game/sync.ts';

const I: Quat = [0, 0, 0, 1], cmd = (n: number): Cmd => [0, n, 0, 0, 0, 0];
const body = (p: Vec3, v: Vec3 = [0, 0, 0], q: Quat = I): Body => ({ p, q, v, w: [0, 0, 0] });
const yaw = (a: number): Quat => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];

describe('historique numéroté', () => {
  test('numérote les pas et oublie ce qui est accusé', () => {
    const h = new History<number>(); for (let i = 1; i <= 9; i++) expect(h.push(cmd(i), i * 10)).toBe(i);
    expect(h.ack(6)).toBe(60); expect(h.pending().map((e) => e.s)).toEqual([7, 8, 9]);
  });
  test('un accusé répété ou plus ancien ne rend aucun état', () => { const h = new History<number>(); for (let i = 0; i < 6; i++) h.push(cmd(i), i); h.ack(3); expect(h.ack(3)).toBeNull(); expect(h.ack(1)).toBeNull(); expect(h.length).toBe(3); });
  test('reste borné pendant une longue coupure', () => { const h = new History<number>(60); for (let i = 0; i < 500; i++) h.push(cmd(i), i); expect(h.length).toBe(60); expect(h.seq).toBe(500); });
  test('la numérotation ne recule jamais après une reconnexion', () => { const h = new History<number>(); for (let i = 0; i < 5; i++) h.push(cmd(i), i); h.resume(2); expect(h.push(cmd(0), 0)).toBe(6); h.resume(40); expect(h.push(cmd(0), 0)).toBe(41); });
});

describe('correction du convoi', () => {
  const conv = (dx: number): Convoy => new Map([['a', body([dx, 0, 0], [10, 0, 0])], ['b', body([dx, 0, -5], [10, 0, 0])], ['c', body([dx, 0, -10], [10, 0, 0])]]);
  test('ne touche à rien quand la prédiction est juste', () => { expect(compareConvoy(conv(0), conv(0.001)).kind).toBe('ok'); });
  test('corrige tous les modules de la même fraction : les attelages restent joints', () => {
    const p = conv(0), v = compareConvoy(p, conv(0.4)); expect(v.kind).toBe('doux'); if (v.kind !== 'doux') return;
    const f = fixConvoy(p, v.fixes), gap = (c: Convoy) => c.get('a')!.p[2] - c.get('b')!.p[2]; const xs = [...f.values()].map((b) => b.p[0]);
    expect(xs[0]).toBeGreaterThan(0.05); expect(xs[0]).toBeLessThan(0.4); for (const x of xs) expect(x).toBeCloseTo(xs[0]!, 9); expect(gap(f)).toBeCloseTo(gap(p), 9);
  });
  test('converge sans dépasser, même quand la correction est reportée dans l’historique', () => {
    // cinq pas non accusés : sans report, la même erreur serait corrigée plusieurs fois
    const h = new History<Convoy>(); let x = 0; const target = 1; for (let i = 0; i < 5; i++) h.push(cmd(0), conv(x)); let max = 0;
    for (let s = 1; s <= 60; s++) { const st = h.ack(s)!, v = compareConvoy(st, conv(target)); if (v.kind === 'doux') { x = fixConvoy(conv(x), v.fixes).get('a')!.p[0]; h.map((c) => fixConvoy(c, v.fixes)); } max = Math.max(max, x); h.push(cmd(0), conv(x)); }
    expect(max).toBeLessThan(1.001); expect(x).toBeGreaterThan(0.98);
  });
  test('un grand écart recale le convoi entier', () => { expect(compareConvoy(conv(0), conv(6)).kind).toBe('recaler'); expect(compareConvoy(new Map([['a', body([0, 0, 0])]]), conv(0)).kind).toBe('recaler'); });
  test('corrige aussi l’orientation par le plus court chemin', () => { const p: Convoy = new Map([['a', body([0, 0, 0], [0, 0, 0], yaw(0))]]), a: Convoy = new Map([['a', body([0, 0, 0], [0, 0, 0], yaw(0.2))]]), v = compareConvoy(p, a); expect(v.kind).toBe('doux'); if (v.kind === 'doux') { const q = fixConvoy(p, v.fixes).get('a')!.q; expect(angleQ(q, yaw(0.2))).toBeLessThan(0.2); expect(angleQ(q, yaw(0))).toBeGreaterThan(0.02); } });
  test('l’écart visuel se résorbe', () => { const s = new Smooth(); s.shift([1, 0, 0], [0.4, 0, 0]); expect(s.d[0]).toBeCloseTo(0.6); for (let i = 0; i < 60; i++) s.step(1 / 60); expect(s.d[0]).toBeLessThan(0.001); });
});

describe('interpolation', () => {
  const mod = (x: number, deck = '') => ({ pose: { p: [x, 0, 0] as Vec3, q: I }, v: [0, 0, 0] as Vec3, w: [0, 0, 0] as Vec3, steer: 0, brake: 0, deck });
  const ped = (x: number, module = '') => ({ p: [x, 0, 0] as Vec3, yaw: 0, pitch: 0, module, seat: -1, flags: 0, deck: '' });
  test('relit entre deux états', () => { const t = new Track(mixMod, farMod); t.push(0, mod(0)); t.push(50, mod(1)); t.push(100, mod(3)); expect(t.at(25)!.pose.p[0]).toBeCloseTo(0.5); expect(t.at(75)!.pose.p[0]).toBeCloseTo(2); });
  test('prolonge brièvement, puis attend', () => { const t = new Track(mixMod, farMod); t.push(0, mod(0)); t.push(50, mod(1)); const near = t.at(100)!.pose.p[0], long = t.at(9000)!.pose.p[0]; expect(near).toBeCloseTo(2); expect(long).toBeLessThan(3.5); expect(t.at(20000)!.pose.p[0]).toBe(long); });
  test('ignore un paquet en retard', () => { const t = new Track(mixMod, farMod); t.push(100, mod(5)); t.push(50, mod(1)); expect(t.at(200)!.pose.p[0]).toBe(5); });
  test('ne glisse pas pendant une téléportation ou un changement de module', () => {
    const t = new Track(mixMod, farMod); t.push(0, mod(0)); t.push(50, mod(400)); expect(t.at(25)!.pose.p[0]).toBe(0); expect(t.at(50)!.pose.p[0]).toBe(400);
    const p = new Track(mixPlay, farPlay); p.push(0, ped(5)); p.push(50, ped(0.2, 'caravane')); expect(p.at(40)!.module).toBe(''); expect(p.at(51)!.module).toBe('caravane');
  });
  test('l’embarquement sur le bac change de repère sans glisser', () => { const t = new Track(mixMod, farMod); t.push(0, mod(-260)); t.push(50, mod(2, 'bac')); expect(t.at(30)!.deck).toBe(''); expect(t.at(60)!.deck).toBe('bac'); });
  test('les angles prennent le plus court chemin', () => { expect(Math.abs(lerpAngle(3.1, -3.1, 0.5))).toBeCloseTo(Math.PI, 1); expect(angleQ(slerp(yaw(0), yaw(1), 0.5), yaw(0.5))).toBeLessThan(1e-3); });
});
test('horloge : la gigue ne fait ni reculer ni sauter le temps', () => {
  const c = new ServerClock(); let last = -Infinity, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) { const local = i * 50 + rnd() * 40; c.sample(1_000_000 + i * 50 - 30, local); const t = c.received(i * 50 + 45); expect(t).toBeGreaterThan(last); last = t; }
  expect(Math.abs(c.received(20000) - 1_019_970)).toBeLessThan(6); expect(c.delay()).toBeGreaterThanOrEqual(85); expect(c.delay()).toBeLessThan(200);
});
