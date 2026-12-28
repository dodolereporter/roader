import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSpec, itemSize, layoutOf, newParts, planDe, sAllume, TOUS_OBJETS, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { initPhysics, Sim, WalkerCtl, yawQuat, type WalkState } from '@roader/physics';
import { surfaceY } from '@roader/world';

const X = 345, Z = -200; let y = 0;
const objet = (def: ItemKey, x: number, z: number, yaw = 0, open = false): ItemEnt => ({ id: def, type: 'item', rev: 1, def, owner: null, loc: { at: 'monde', p: [x, y, z], yaw }, state: { on: false, open, feet: true }, color: '#ffffff', tag: { origin: '', km: 0, restored: 0, signed: [] } });
beforeAll(async () => { await initPhysics(); y = surfaceY(X, Z); });
const monde = (i?: ItemEnt) => { const s = new Sim(); for (let k = 0; k < 40; k++) s.focus([[X, Z]], 60, 9); if (i) s.objet(i.id, i); s.world.step(); return s; };
/** Marche deux secondes et demie vers +z depuis deux mètres avant l'objet. */
function marcher(s: Sim, dep: Vec3 = [X, y + 0.05, Z - 2]) { const w = new WalkerCtl(s), e: WalkState = { p: [...dep], vy: 0, ground: true, crouch: false, aboard: null }; for (let k = 0; k < 150; k++) { w.step(e, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: 0 }, [], () => undefined, () => []); s.world.step(); } return e; }

describe('objets posés dehors', () => {
  it('arrêtent le marcheur, quel que soit leur angle', () => {
    expect(marcher(monde()).p[2]).toBeGreaterThan(Z + 3);
    const s = monde(), o = objet('cuisine_frigo', X, Z), [w, , d] = itemSize(o);
    for (const yaw of [0, 0.3, 0.7, 1.2, 2.5]) for (const cote of [-0.25, 0, 0.25]) { s.objet(o.id, { ...o, loc: { at: 'monde', p: [X, y, Z], yaw } }); s.world.step(); const ctl = new WalkerCtl(s), e: WalkState = { p: [X + cote, y + 0.05, Z - 2], vy: 0, ground: true, crouch: false, aboard: null }; let pres = 9;
      for (let k = 0; k < 150; k++) { ctl.step(e, { fwd: 1, side: 0, run: k % 2 === 0, jump: false, crouch: false, yaw: 0 }, [], () => undefined, () => []); s.world.step(); const dx = e.p[0] - X, dz = e.p[2] - Z, c = Math.cos(yaw), n = Math.sin(yaw); pres = Math.min(pres, Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - w / 2), Math.max(0, Math.abs(dx * n + dz * c) - d / 2))); }
      expect(pres, `jamais dans le meuble : ${yaw} ${cote}`).toBeGreaterThan(0.2); ctl.free(); }
    for (const def of ['bibliotheque', 'cuisine_evier'] as const) expect(marcher(monde(objet(def, X, Z))).p[2], def).toBeLessThan(Z);
    for (const [def, yaw] of [['cuisine_frigo', 0], ['bibliotheque', 0], ['cuisine_evier', 0]] as const) expect(marcher(monde(objet(def, X, Z, yaw))).p[2], `${def} ${yaw}`).toBeLessThan(Z);
  });
  it('laissent passer sur un tapis et sous un auvent', () => { for (const def of ['tapis_kilim', 'auvent'] as const) expect(marcher(monde(objet(def, X, Z))).p[2], def).toBeGreaterThan(Z + 3); });
  it('laissent toujours se dégager celui qui est pris dedans', () => { expect(marcher(monde(objet('cuisine_frigo', X, Z)), [X, y + 0.05, Z]).p[2]).toBeGreaterThan(Z + 2); });
  it('n’arrêtent plus rien une fois ramassés', () => { const i = objet('cuisine_frigo', X, Z), s = monde(i); s.objet(i.id, { ...i, loc: { at: 'main', player: 'a' } }); expect(s.obstacles.size).toBe(0); expect(marcher(s).p[2]).toBeGreaterThan(Z + 3); });
  it('arrêtent un véhicule s’ils sont lourds, pas s’ils sont légers', () => {
    const roule = (def: ItemKey) => { const s = monde(objet(def, X, Z)), sp = defaultSpec('utilitaire'), m = s.add('v', 'a', sp, { p: [X, y + 0.05, Z - 9], q: yawQuat(0) }, newParts('utilitaire')); expect(layoutOf(sp).hull.length).toBeGreaterThan(0); for (let k = 0; k < 420; k++) s.step(() => ({ throttle: 0.5, brake: 0, steer: 0, hand: false })); return s.pose(m).p[2]; };
    expect(roule('cuisine_frigo')).toBeLessThan(Z); expect(roule('lampe')).toBeGreaterThan(Z);
  });
  it('donnent une hauteur de pose sensée à chaque support', () => { for (const k of TOUS_OBJETS) { const e = objet(k, 0, 0), h = planDe(e); expect(h, k).toBeGreaterThan(0); expect(h, k).toBeLessThanOrEqual(itemSize(e)[1] + 1e-6); } for (const k of ['cuisine_plaque', 'ventilateur', 'radio', 'lampe', 'cuisine_frigo'] as const) expect(sAllume(k), k).toBe(true); expect(sAllume('bibliotheque')).toBe(false); });
});
