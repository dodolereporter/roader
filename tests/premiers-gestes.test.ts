/** Premiers gestes d'un débutant : ce que le jeu propose les mains pleines, devant quelqu'un, ou près d'un objet posé par terre. */
import { beforeAll, expect, test, vi } from 'vitest';
import type { ItemEnt, ModuleEnt, Vec3 } from '@roader/content';
type I = typeof import('../apps/client/src/game/interact.ts'); let G: I, C: typeof import('../apps/client/src/game/communication.ts'), T: typeof import('../apps/client/src/game/tolerance.ts');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', globalThis); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } });
  G = await import('../apps/client/src/game/interact.ts'); C = await import('../apps/client/src/game/communication.ts'); T = await import('../apps/client/src/game/tolerance.ts');
}, 60_000);
const objet = (p: Vec3, id = 'i1') => ({ type: 'item', id, def: 'colis', color: '#fff', owner: null, loc: { at: 'monde', p, yaw: 0 }, state: {} }) as unknown as ItemEnt, fourgon = { id: 'm1', name: 'Le Têtu' } as unknown as ModuleEnt, rien = () => {};
test('un colis dans les bras, près du véhicule : E range, s’asseoir vient en second', () => {
  const h = objet([0, 0, 0]), passage = (label: string) => ({ primary: { label, run: rien, passage: true }, secondary: null, pick: null });
  for (const l of ['Prendre le volant', 'Monter à côté', 'Entrer']) { const c = G.versLeBord(passage(l), fourgon, h, rien); expect(c.primary!.label).toMatch(/^Ranger à bord/); expect(c.secondary!.label).toBe(l); }
  const pose = G.versLeBord({ primary: { label: 'Poser le carton', run: rien, place: true }, secondary: null, pick: null }, fourgon, h, rien); expect(pose.primary!.place, 'une place visée passe avant').toBe(true); expect(pose.secondary!.label).toMatch(/^Ranger/);
  expect(G.versLeBord(passage('Entrer'), null, h, rien).primary!.label, 'rien où ranger').toBe('Entrer');
});
test('un visage au premier plan compte, une personne de dos à côté du regard non', () => {
  const v = (e: Vec3, vers: Vec3): Vec3 => { const d = [vers[0] - e[0], vers[1] - e[1], vers[2] - e[2]], l = Math.hypot(...d); return [d[0]! / l, d[1]! / l, d[2]! / l]; }, e: Vec3 = [0, 1.7, 0];
  for (const d of [0.35, 0.5, 0.8, 1.5, 2.8]) { const t: Vec3 = [0, 1.72, d]; expect(C.regarde(e, v(e, t), t), `ses yeux à ${d} m`).not.toBeNull(); expect(C.regarde(e, v(e, [0, 1.25, d]), t), `son torse à ${d} m`).not.toBeNull(); expect(C.regarde(e, v(e, [d, 1.6, d]), t), `à côté, à ${d} m`).toBeNull(); } expect(C.regarde(e, [0, 0, 1], [0, 1.72, 3.6]), 'trop loin').toBeNull(); expect(C.regarde(e, [0, 0, -1], [0, 1.72, 1]), 'dans le dos').toBeNull();
});
test('un colis par terre se prend en regardant juste à côté, jamais à travers un mur', () => {
  const o: Vec3 = [0, 1.7, 0], i = objet([0, 0, 1.6]), l = [i], vers = (p: Vec3): Vec3 => { const n = Math.hypot(p[0], p[1] - 1.7, p[2]); return [p[0] / n, (p[1] - 1.7) / n, p[2] / n]; };
  for (const p of [[0, 0.2, 1.6], [0.45, 0, 1.6], [-0.4, 0, 1.7]] as Vec3[]) expect(T.presDuRegard(l, o, vers(p), 2.6, 3)?.item.id, String(p)).toBe('i1'); expect(T.presDuRegard(l, o, vers([1.3, 0, 1.6]), 2.6, 3), 'bien à côté').toBeNull(); expect(T.presDuRegard(l, o, vers([0, 0.2, 1.6]), 0.9, 3), 'derrière un mur').toBeNull(); expect(T.presDuRegard([{ ...i, loc: { at: 'main', player: 'x' } } as unknown as ItemEnt], o, vers([0, 0.2, 1.6]), 2.6, 3)).toBeNull();
  expect(T.presDuRegard([i, objet([0.6, 0, 1.6], 'i2')], o, vers([0.55, 0.1, 1.6]), 2.6, 3)?.item.id, 'le plus près du regard').toBe('i2');
});
