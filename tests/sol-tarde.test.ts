// Un véhicule réveillé ou une personne à pied avant l'arrivée de leur sol attendent sur place : ni chute, ni kilomètres, ni élan perdu.
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, type Pose, type Vec3 } from '@roader/content';
import { alongRoad, initPhysics, Sim, TILE, WalkerCtl, yawOf, type WalkState } from '@roader/physics';
import { actif, fabrique, ground } from '@roader/world';
import { collisions } from '@roader/world/gen';

const A = actif!, faites = new Map<string, ReturnType<typeof collisions>>(), dus: [number, () => void][] = [], tuile = (p: Vec3) => `${Math.floor(p[0] / TILE)},${Math.floor(p[2] / TILE)}`;
let retard = 0, pas = 0, repos: Pose[];
const spec = [defaultSpec('utilitaire'), defaultSpec('caravane')], lay = spec.map((s) => layoutOf(s)), lache = { throttle: 0, brake: 0, steer: 0, hand: false };
const convoi = (q: Pose[]) => { const s = new Sim(); s.tenir = true; s.add('v', 'j', spec[0]!, q[0]!); s.add('c', 'j', spec[1]!, q[1]!); s.hitch('v', 'c'); return s; };
/** Un tour de serveur : le sol demandé arrive `retard` tours plus tard, monté par morceaux. */
const tour = async (s: Sim, p: Vec3, drive: Parameters<Sim['step']>[0] = () => null) => {
  pas++; for (let n = dus.length; n--;) if (dus[n]![0] <= pas) dus.splice(n, 1)[0]![1](); await new Promise((r) => setImmediate(r));
  s.step(drive); if (pas % 4 === 0) s.focus([[p[0], p[2], p[1]]], 130, 1, undefined, 2); else s.etaler(2);
};
const ecart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

beforeAll(async () => {
  await initPhysics(); A.apprete(-1500, -1750);
  fabrique.collisions = ((i: number, j: number) => { const k = i + ',' + j; let c = faites.get(k); if (!c) faites.set(k, c = collisions(A.gen, i, j, A.ox, A.oz)); return retard ? new Promise((ok) => dus.push([pas + retard, () => ok(c!)])) : Promise.resolve(c); }) as typeof fabrique.collisions;
  const r = [...Array(60)].map((_, k) => A.nearestRoad(-1500 + k * 23, -1750, 60)).find((q) => q && !q.sample.tunnel && q.road.samples.length > 60)!, p0 = alongRoad(r.road as never, 60, 1, lay);
  const s = convoi(p0); s.focus([[p0[0]!.p[0], p0[0]!.p[2], p0[0]!.p[1]]], 130, 99); for (let n = 0; n < 900; n++) s.step(() => null);
  repos = ['v', 'c'].map((k) => s.pose(s.mods.get(k)!)); expect(s.mods.get('c')!.frozen).toBe(true);
}, 120_000);

describe('un sol qui tarde', () => {
  for (const [r, conduit] of [[1, false], [10, false], [10, true], [60, false], [60, true]] as const) it(`convoi garé ${conduit ? 'pris en main' : 'réveillé'}, sol ${r} tours plus tard : il ne descend pas et ne compte aucun kilomètre`, async () => {
    retard = r; dus.length = 0; const s = convoi(repos), c = s.mods.get('c')!, v = s.mods.get('v')!; for (const m of [v, c]) s.freeze(m, true); s.wake('v'); expect(c.frozen).toBe(false);
    let bas = 0, saut = 0, service = -1, tenus = 0; const suite: Vec3[] = [];
    for (let n = 0; n < 300; n++) { await tour(s, repos[0]!.p, () => conduit && n < 120 ? lache : null); const p = s.pose(c).p; suite.push(p); if (c.tenu) tenus++; if (service < 0 && s.tuilesEnPlace().has(tuile(p))) service = n; bas = Math.min(bas, p[1] - repos[1]!.p[1]); if (n < service || service < 0) saut = Math.max(saut, ecart(p, repos[1]!.p)); }
    expect(service).toBeGreaterThanOrEqual(r); expect(tenus).toBeGreaterThan(0); expect(saut).toBeLessThan(1e-4); expect(bas).toBeGreaterThan(-0.02); expect(c.tenu ?? null).toBeNull();
    if (!conduit) { expect(ecart(suite.at(-1)!, repos[1]!.p)).toBeLessThan(0.01); for (let f = 0; f < 20; f++) for (let n = f + 20; n < 300; n += 20) expect(ecart(suite[n]!, suite[n - 20]!)).toBeLessThan(0.05); }
  }, 60_000);

  it('lancé, il attend au bord et repart avec son élan', async () => {
    retard = 40; dus.length = 0; const s = convoi(repos), v = s.mods.get('v')!, y = yawOf(repos[0]!.q), e: Vec3 = [Math.sin(y) * 14, 0, Math.cos(y) * 14]; for (const [k, m] of ['v', 'c'].entries()) s.setPose(s.mods.get(m)!, repos[k]!, e);
    let tenu = 0; for (let n = 0; n < 200 && (n < 5 || v.tenu); n++) { await tour(s, repos[0]!.p, () => lache); if (v.tenu) { tenu++; expect(ecart(s.pose(v).p, repos[0]!.p)).toBeLessThan(1e-3); } }
    expect(tenu).toBeGreaterThan(30); expect(v.tenu ?? null).toBeNull(); expect(s.speed(v)).toBeGreaterThan(12);
  }, 60_000);

  it('à pied, on attend son sol au lieu de tomber', async () => {
    retard = 40; dus.length = 0; const s = new Sim(); s.tenir = true; const m = new WalkerCtl(s), x = repos[0]!.p[0] + 4, z = repos[0]!.p[2] + 4, y = ground(x, z).y + 0.1, w: WalkState = { p: [x, y, z], vy: 0, ground: true, crouch: false, aboard: null };
    s.focus([[x, z, y]], 130, 0); let bas = 0; for (let n = 0; n < 160; n++) { m.step(w, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: 0 }, [], () => undefined, () => []); await tour(s, w.p); bas = Math.min(bas, w.p[1] - y); }
    expect(s.sansSol(w.p)).toBe(false); expect(bas).toBeGreaterThan(-0.3); expect(w.ground).toBe(true);
  }, 60_000);
});
