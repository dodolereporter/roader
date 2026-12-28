/** La direction telle qu'on la sent : la vraie classe Input, driveOf, puis la physique, sur une piste plate et sèche. */
import { beforeAll, expect, test, vi } from 'vitest';
import { behind, driveOf, IDLE, initPhysics, RAPIER, Sim, wrap, yawOf } from '@roader/physics';
import { defaultSpec, layoutOf, mecaNeuve, newParts, type Vec3 } from '@roader/content';
import { ground, ROADS } from '@roader/world';
let I: typeof import('../apps/client/src/game/input.ts'), S: typeof import('../apps/client/src/ui/store.ts');
beforeAll(async () => { await initPhysics(); const f = Object.assign(globalThis, { addEventListener() {} }); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', f); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } }); I = await import('../apps/client/src/game/input.ts'); S = await import('../apps/client/src/ui/store.ts'); }, 60_000);
type Mode = 'clavier' | 'doigt' | 'manette';
let vieux: Sim | null = null;
function banc(remorque: boolean, kmh: number, assist: boolean) {
  Object.assign(S.settings, { assist }); const s = ROADS[0]!.samples[40]!, y = ground(s.x, s.z).y + 400, sim = (vieux = new Sim()); sim.focus([[s.x, s.z]], 120, 99); const p = newParts('utilitaire'), sp = defaultSpec('utilitaire'), a = { p: [s.x, y, s.z] as Vec3, q: [0, 0, 0, 1] as [number, number, number, number] }; sim.add('m0', 'a', sp, a, p, false, mecaNeuve(p)); const m = sim.mods.get('m0')!, t = m.body.translation(), c = sim.world.createCollider(RAPIER.ColliderDesc.cuboid(900, 0.5, 900).setTranslation(t.x, t.y - 0.52, t.z).setCollisionGroups(0x0001 << 16 | 0xffff)); (sim as unknown as { surf: Map<number, string> }).surf.set(c.handle, 'asphalte');
  if (remorque) { const k = defaultSpec('caravane'); sim.add('m1', 'a', k, behind(a, layoutOf(sp), layoutOf(k))); sim.hitch('m0', 'm1'); }
  const inp = new I.Input({ addEventListener() {}, style: {} } as never, () => {}, () => {}), q = inp as unknown as { down: Set<string>; padAx: { sx: number }; touch: { steer: number } }, pas = (dir: number, mode: Mode = 'clavier', force = 1) => { q.down.clear(); q.padAx.sx = 0; q.touch.steer = 0; if (mode === 'clavier') { if (dir) q.down.add(dir > 0 ? 'KeyD' : 'KeyA'); } else if (mode === 'doigt') q.touch.steer = dir * force; else q.padAx.sx = dir * force; const v = sim.speed(m), x = inp.step(1 / 60, v, null), g = v * 3.6 < kmh ? 1 : 0; sim.step((k) => (k.id === 'm0' ? driveOf([0, g, x.steer, 0, 0, 0], v) : null)); };
  for (let i = 0; i < 60; i++) sim.step(() => ({ ...IDLE, hand: true })); while (sim.speed(m) * 3.6 < kmh - 0.3) pas(0); const c0 = yawOf(sim.pose(m).q), x0 = m.body.translation().x; return { pas, inp, sim, m, cap: () => wrap(yawOf(sim.pose(m).q) - c0) * 57.3, x: () => Math.abs(m.body.translation().x - x0) };
}
/** Écart de côté, deux secondes après le début d'un appui. */
const ecart = (v: number, duree: number, o: { rem?: boolean; mode?: Mode; aide?: boolean } = {}) => { const b = banc(!!o.rem, v, o.aide ?? true); for (let i = 1; i <= 120; i++) b.pas(i / 60 <= duree + 1e-6 ? 1 : 0, o.mode); return b.x(); };
const cote = (v: number, aide: boolean, rem = false) => { const b = banc(rem, v, aide); let t = 0; while (b.x() < 2.5 && t < 300) { b.pas(1); t++; } return t / 60; };
test('un appui court corrige sans jeter dans le bas-côté, seul ou avec la caravane', () => {
  for (const rem of [false, true]) { expect(ecart(40, 0.3, { rem })).toBeLessThan(0.7); for (const v of [20, 50, 70]) expect(ecart(v, 0.3, { rem }), `${v} km/h`).toBeLessThan(0.95); expect(ecart(40, 0.2, { rem }), 'mais il se sent').toBeGreaterThan(0.1); }
}, 60_000);
test('au doigt et à la manette aussi', () => { for (const mode of ['doigt', 'manette'] as const) expect(ecart(40, 0.3, { mode }), mode).toBeLessThan(1); }, 60_000);
test('on garde l’évitement et les virages serrés', () => {
  for (const v of [40, 80]) for (const rem of [false, true]) expect(cote(v, true, rem), `2,5 m de côté à ${v} km/h`).toBeLessThan(1.25); const b = banc(false, 15, true); let t = 0; while (Math.abs(b.cap()) < 90 && t < 400) { b.pas(1); t++; } expect(t / 60, 'un angle droit au pas').toBeLessThan(2.4);
}, 60_000);
test('touche lâchée, le volant revient au centre et y reste', () => { const b = banc(false, 60, true); for (let i = 0; i < 30; i++) b.pas(1); for (let i = 0; i < 18; i++) b.pas(0); expect(Math.abs(b.inp.steer)).toBeLessThan(1e-6); const c = b.cap(); for (let i = 0; i < 60; i++) b.pas(0); expect(Math.abs(b.cap() - c), 'le cap ne bouge plus').toBeLessThan(1.5); }, 60_000);
test('aide coupée : la direction directe d’avant', () => { expect(ecart(40, 0.3, { aide: false })).toBeGreaterThan(2); expect(cote(40, false)).toBeLessThan(1); }, 60_000);
