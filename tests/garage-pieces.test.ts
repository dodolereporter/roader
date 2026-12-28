/** Pièces roulantes, benne et cellule du camion : on y entre à pied, on y marche sans traverser les meubles, on y pose des objets. */
import { beforeAll, describe, expect, test } from 'vitest';
import { aPorte, hautA, INTERIEURS, itemSize, layoutOf, newParts, solDe, specModele, type CleModele, type ItemEnt, type ItemKey, type ModuleEnt, type Vec3 } from '@roader/content';
import { checkPlace, initPhysics, RAPIER, Sim, toWorld, WalkerCtl, yawOf, type WalkState } from '@roader/physics';
import { ground, ROADS } from '@roader/world';
beforeAll(() => initPhysics());
const PIECES = ['serre', 'sauna', 'chambre', 'goutte', 'camion'] as const;
const objet = (def: ItemKey, id = 'o'): ItemEnt => ({ id, type: 'item', rev: 0, owner: 'a', def, state: { on: false, open: false, feet: false }, loc: { at: 'main', player: 'a' } }) as unknown as ItemEnt;
function scene(k: CleModele, porte = true) {
  const s = ROADS[0]!.samples[40]!, y = ground(s.x, s.z).y + 300, sim = new Sim(); sim.focus([[s.x, s.z]], 120, 99); const spec = specModele(k);
  const m = sim.add('m', 'a', spec, { p: [s.x, y, s.z], q: [0, 0, 0, 1] }, newParts(spec.kind), false), t = m.body.translation();
  sim.world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.5, 40).setTranslation(t.x, t.y - 0.5, t.z).setCollisionGroups(0x0001 << 16 | 0xffff)); sim.freeze(m, true); sim.world.step();
  const ent = { id: 'm', type: 'module', owner: 'a', spec, state: { door: porte, deployed: false, curtain: false, lamp: false, parked: true } } as unknown as ModuleEnt, w = new WalkerCtl(sim); let lacet = 0;
  const etat: WalkState = { p: [0, 0, 0], vy: 0, ground: true, crouch: false, aboard: null };
  /** marche vers un point du module (repère local) */
  const vers = (c: Vec3, n: number, items: ItemEnt[] = []) => { for (let i = 0; i < n; i++) { const pos = etat.aboard ? etat.p : [etat.p[0] - s.x, 0, etat.p[2] - s.z], dx = c[0] - pos[0]!, dz = c[2] - pos[2]!; if (Math.hypot(dx, dz) < 0.04) break; lacet += w.step(etat, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: Math.atan2(dx, dz) }, sim.mods.values(), () => ent, () => items); } };
  return { sim, m, etat, vers, base: [s.x, y, s.z] as Vec3, ent, spec, lay: layoutOf(spec) };
}
const dehors = (k: CleModele): [Vec3, Vec3] => { const l = layoutOf(specModele(k)), d = l.door!; return d.side === 'droite' ? [[2.4, 0, d.at], [0.2, 0, d.at]] : [[d.x ?? 0, 0, l.inside!.z0 - 2], [d.x ?? 0, 0, l.inside!.z0 + 0.6]]; };
describe('pièces du garage', () => {
  for (const k of PIECES) test(`${k} : on entre, on marche entre les meubles, on ressort`, () => {
    const c = scene(k), [de, a] = dehors(k); c.etat.p = [c.base[0] + de[0], c.base[1] + 0.1, c.base[2] + de[2]]; c.vers(a, 200); expect(c.etat.aboard, 'entré').toBe('m'); c.vers(a, 60);
    const i = c.lay.inside!, F = INTERIEURS[k]!.fixes; let n = 0;
    for (let j = 0; j < 40; j++) { c.vers([i.x0 + (i.x1 - i.x0) * ((j * 7) % 11) / 10, 0, i.z0 + 0.35 + (i.z1 - i.z0 - 0.35) * ((j * 5) % 13) / 12], 45); if (!c.etat.aboard) break; const [x, y, z] = c.etat.p; n++; expect(x >= i.x0 && x <= i.x1 && z >= i.z0 && z <= i.z1).toBe(true); for (const f of F) expect(x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && y < f.y1 - 0.01, `${f.nom} traversé en ${x.toFixed(2)} ${z.toFixed(2)}`).toBe(false); }
    expect(n).toBeGreaterThan(30); if (k === 'goutte') expect(c.etat.crouch).toBe(true);
    const milieu: Vec3 = k === 'goutte' ? [0, 0, 0.5] : [de[0], 0, i.z0 + 0.5]; if (k === 'chambre') c.vers([0.4, 0, -0.5], 200); if (k === 'sauna' || k === 'serre') c.vers([0, 0, 0], 200); c.vers(milieu, 200); c.vers(de, 200); expect(c.etat.aboard, 'sorti').toBeNull(); c.sim.world.step();
    const l = [c.etat.p[0] - c.base[0], c.etat.p[2] - c.base[2]], hw = c.spec.wid / 2, hl = c.spec.len / 2; expect(Math.abs(l[0]!) > hw || Math.abs(l[1]!) > hl, 'dehors').toBe(true); expect(Math.abs(c.etat.p[1] - c.base[1])).toBeLessThan(0.6);
  });
  test('porte fermée, on n’entre pas', () => { for (const k of PIECES) { const c = scene(k, false), [de, a] = dehors(k); c.etat.p = [c.base[0] + de[0], c.base[1] + 0.1, c.base[2] + de[2]]; c.vers(a, 150); expect(c.etat.aboard, k).toBeNull(); } });
  test('chaque plan de travail porte un objet, aucun objet ne flotte ni ne traverse', () => {
    for (const [k, P] of Object.entries(INTERIEURS) as [CleModele, NonNullable<(typeof INTERIEURS)[CleModele]>][]) {
      const s = specModele(k), it = objet('lampe'), h = itemSize(it)[1]; expect(solDe(layoutOf(s))).toBe(P.sol); expect(aPorte(s)).toBe(!!P.porte);
      for (const f of P.fixes) { const c: Vec3 = [(f.x0 + f.x1) / 2, f.y1, f.nom === 'La banquette' ? 0.6 : (f.z0 + f.z1) / 2]; if (f.plan) { expect(checkPlace(s, [], it, c, 0, null), `${k} ${f.nom}`).toBeNull(); expect(checkPlace(s, [], it, [c[0], c[1] + 0.2, c[2]], 0, null), k).toBe('L’objet flotte'); } expect(checkPlace(s, [], it, [c[0], P.sol, c[2]], 0, null), `${k} dans ${f.nom}`).toMatch(/gêne|dépasse/); }
      const lib: Vec3 = k === 'chambre' ? [0.3, P.sol, -0.6] : k === 'goutte' ? [-0.2, P.sol, -0.2] : [0, P.sol, k === 'sauna' ? 0.2 : -1.0]; expect(checkPlace(s, [], it, lib, 0, null), `${k} au sol`).toBeNull(); expect(hautA(P.toit, 0) - P.sol).toBeGreaterThan(h);
    }
  });
  test('le camion et le pick-up chargent un gros meuble, la goutte non', () => {
    const pl = objet('placard'), ta = objet('table'); expect(checkPlace(specModele('camion'), [], pl, [-0.6, 0.99, -1], 0, null)).toBeNull(); expect(checkPlace(specModele('pickup'), [], ta, [0, 0.715, -2], 0, null)).toBeNull(); expect(checkPlace(specModele('goutte'), [], pl, [0, 0.595, 0.2], 0, null)).toBe('Le plafond est trop bas'); expect(checkPlace(specModele('mini'), [], ta, [0, 0.4, -1], 0, null)).toBe('Rien ne tient ici'); void toWorld; void yawOf;
  });
});
