process.env['MONDE'] = 'continent'; // là-bas, la chaussée appartient à la tuile et manque avec elle
/** Une tuile de sol qui n'arrive pas ne fait pas tomber le véhicule : il attend au bord, puis repart. */
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSpec, layoutOf, newParts, type ModuleEnt, type ModuleKind } from '@roader/content';
import { type Cmd } from '@roader/protocol';
import { alongRoad, initPhysics, TILE, yawOf } from '@roader/physics';
import { FLATS, ground, nearestRoad, type Road } from '@roader/world';
import { Local } from '../apps/client/src/game/local.ts';
beforeAll(() => initPhysics());
const cle = (x: number, z: number) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
/** Départ sur une route, à une quarantaine de mètres d'un bord de tuile, à peu près droite jusque-là. */
function depart(lay: ReturnType<typeof layoutOf>[]): { r: Road; s: number } {
  for (let k = 0; k < 1500; k++) { const r = nearestRoad(FLATS[0]!.x + Math.cos(k * 2.4) * k * 2, FLATS[0]!.z + Math.sin(k * 2.4) * k * 2, 60)?.road; if (!r || r.length < 260 || r.samples.some((q) => q.tunnel)) continue;
    for (let s = 60; s < r.length - 100; s += 4) { const a = alongRoad(r, s, 1, lay), p = [10, 20, 30, 34].map((e) => alongRoad(r, s + e, 1, lay)[0]!), b = alongRoad(r, s + 41, 1, lay)[0]!, c = cle(a[0]!.p[0], a[0]!.p[2]); if ([...a, ...p].every((q) => cle(q.p[0], q.p[2]) === c) && cle(b.p[0], b.p[2]) !== c && Math.abs(Math.sin(yawOf(b.q) - yawOf(a[0]!.q))) < 0.12 && Math.abs(b.p[1] - a[0]!.p[1]) < 4) return { r, s }; } }
  throw new Error('aucun bord');
}
/** Tout droit ; relève la garde au sol et le tangage à la fin de la phase, et la garde la plus basse. */
function trajet(genres: ModuleKind[], manque: boolean, vmax: number) {
  const lay = genres.map((k) => layoutOf(defaultSpec(k))), { r, s } = depart(lay), poses = alongRoad(r, s, 1, lay), cli = new Local(), p0 = poses[0]!.p; cli.sim.focus([[p0[0], p0[2]]], manque ? 1 : 260, 99);
  const ents = genres.map((k, i): ModuleEnt => ({ id: 'm' + i, type: 'module', rev: 1, owner: 'moi', name: '', spec: defaultSpec(k), pose: poses[i]!, tow: i ? 'm' + (i - 1) : null, state: { door: true, curtain: false, deployed: false, lamp: false, parked: true }, access: 'tous', marks: [], km: 0, parts: newParts(k) }));
  for (const e of ents) cli.setModule(e); cli.predict(ents.map((e) => e.id), () => null); const c: Cmd = [0, 0.5, 0, 0, 0, 0], m = cli.sim.mods.get('m0')!;
  const phase = (n: number, jusque = Infinity) => { let bas = Infinity, tangage = 0, garde = 0, d = 0, arret = 0; for (let t = 0; t < n && d < jusque; t++) { c[1] = cli.sim.speed(m) < vmax ? 0.5 : 0; cli.step(c, new Map(), () => {}); const q = cli.sim.pose(m), v = Math.hypot(q.p[0] - p0[0], q.p[2] - p0[2]); arret = Math.abs(v - d) < 1e-6 ? arret + 1 : 0; d = v; garde = q.p[1] - ground(q.p[0], q.p[2]).y; bas = Math.min(bas, garde); tangage = 2 * (q.q[1] * q.q[2] - q.q[3] * q.q[0]); } return { bas, garde, tangage, d, arret }; };
  return { phase, arriver: () => { cli.sim.focus([[p0[0], p0[2]]], 260, 99); } };
}
for (const genres of [['utilitaire'], ['utilitaire', 'caravane']] as ModuleKind[][]) for (const v of [1.5, 30]) describe(`sol manquant : ${genres.join(' et ')}, ${v} m/s au plus`, () => {
  it('attend au bord sans tomber ni piquer du nez, puis repart comme si de rien n’était', () => {
    const A = trajet(genres, true, v), T = trajet(genres, false, v), a = A.phase(2600), t = T.phase(2600, a.d); expect(a.d).toBeGreaterThan(15); expect(a.arret).toBeGreaterThan(300); expect(a.bas).toBeGreaterThan(t.bas - 0.05); expect(Math.abs(a.garde - t.garde)).toBeLessThan(0.05); expect(Math.abs(a.tangage - t.tangage)).toBeLessThan(0.02);
    A.arriver(); const b = A.phase(2600, a.d + 12), u = T.phase(2600, a.d + 12); expect(b.d).toBeGreaterThanOrEqual(a.d + 12); expect(b.bas).toBeGreaterThan(u.bas - 0.05); expect(Math.abs(b.garde - u.garde)).toBeLessThan(0.05);
  });
});
it("à cheval sur le bord d'une tuile manquante, hors de la route, il ne bascule pas", () => {
  const f = FLATS[0]!, i = Math.floor(f.x / TILE), x = (i + 1) * TILE - 0.3, z = (Math.floor(f.z / TILE) + 0.5) * TILE, cli = new Local(), spec = defaultSpec('utilitaire'); cli.sim.focus([[x - 100, z]], 1, 99);
  cli.setModule({ id: 'm0', type: 'module', rev: 1, owner: 'moi', name: '', spec, pose: { p: [x, ground(x, z).y + 0.1, z], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }, tow: null, state: { door: true, curtain: false, deployed: false, lamp: false, parked: true }, access: 'tous', marks: [], km: 0, parts: newParts('utilitaire') }); cli.predict(['m0'], () => null);
  const m = cli.sim.mods.get('m0')!, a = cli.sim.pose(m); for (let t = 0; t < 240; t++) cli.step([0, 0.3, 0, 0, 0, 0], new Map(), () => {}); const b = cli.sim.pose(m); for (let k = 0; k < 3; k++) expect(b.p[k]).toBeCloseTo(a.p[k]!, 2); for (let k = 0; k < 4; k++) expect(b.q[k]).toBeCloseTo(a.q[k]!, 2);
});
