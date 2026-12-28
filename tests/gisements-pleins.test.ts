/** Gisements qui arrêtent un corps : seulement récolte ouverte, mêmes volumes des deux côtés, et rien à payer ailleurs. */
import { beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, type Vec3 } from '@roader/content';
import { actif, fabrique, FLATS, gisements, obstaclesGisements, surfaceY } from '@roader/world';
import { IDLE, initPhysics, RAPIER, Sim, TILE, WalkerCtl, yawQuat, type WalkState } from '@roader/physics';
beforeAll(() => initPhysics());
const G = FLATS.find((f) => f.id === 'garage')!, L = gisements(G.x, G.z, 9000), un = (genre: string) => L.find((g) => g.genre === genre)!;
const autour = (s: Sim, p: { x: number; z: number }) => { for (let k = 0; k < 30; k++) s.focus([[p.x, p.z]], 60, 99); s.world.step(); };
const pris = (s: Sim, g: { x: number; y: number; z: number; yaw: number }) => s.touche([g.x, g.y + 0.35, g.z], yawQuat(g.yaw), new RAPIER.Cuboid(0.3, 0.1, 0.3));
/** Tous les volumes d'un monde physique, dans un ordre qui ne dépend pas de leur création. */
const volumes = (s: Sim) => { const o: string[] = []; s.world.forEachCollider((c) => { const h = (c.shape as { halfExtents?: { x: number; y: number; z: number } }).halfExtents, p = c.translation(); if (h) o.push([p.x, p.y, p.z, h.x, h.y, h.z].map((v) => v.toFixed(3)).join()); }); return o.sort(); };

test('fermée, rien ; ouverte avant ou après les tuiles, la même chose ; refermée, plus rien', () => {
  const g = un('cables'), ferme = new Sim(), avant = new Sim(), apres = new Sim(); avant.recolter(true); for (const s of [ferme, avant, apres]) autour(s, g); const nu = volumes(ferme);
  expect(pris(ferme, g)).toBe(false); expect(pris(avant, g)).toBe(true); expect(volumes(apres)).toEqual(nu); apres.recolter(true); autour(apres, g); expect(volumes(apres)).toEqual(volumes(avant)); expect(volumes(avant).length).toBeGreaterThan(nu.length);
  apres.recolter(false); apres.world.step(); expect(volumes(apres)).toEqual(nu); expect(pris(apres, g)).toBe(false); expect(apres.world.colliders.len()).toBe(ferme.world.colliders.len());
});
test('la tuile partie puis revenue garde ses gisements, une seule fois', () => { const g = un('bois_mort'), s = new Sim(); s.recolter(true); autour(s, g); const n = () => volumes(s).filter((v) => v.endsWith('1.700,0.500,0.500')).length, k = n(); expect(k).toBeGreaterThan(0); autour(s, { x: g.x + 3000, z: g.z }); autour(s, g); expect(n()).toBe(k); expect(pris(s, g)).toBe(true); });
test('ce qui reste bas une fois vidé ne gêne pas ; chaque volume tient au sol', () => {
  let n = 0; for (const g of L) { const O = obstaclesGisements(Math.floor(g.x / TILE), Math.floor(g.z / TILE))!, la = O.some((_, e) => e % 7 === 0 && Math.hypot(O[e]! + Math.floor(g.x / TILE) * TILE - g.x, O[e + 2]! + Math.floor(g.z / TILE) * TILE - g.z) < 0.01), haut = ['bois_mort', 'cables', 'transfo'].includes(g.genre); expect(la, g.id).toBe(haut); if (haut) { n++; expect(Math.abs(g.y - surfaceY(g.x, g.z)), g.id).toBeLessThan(0.05); } } expect(n).toBeGreaterThan(3);
});
test('un marcheur bute dessus, un fourgon s’y arrête', () => {
  const g = un('cables'), s = new Sim(); s.recolter(true); autour(s, g); const w = new WalkerCtl(s), a = g.yaw, dir = [Math.sin(a), Math.cos(a)] as const, e: WalkState = { p: [g.x - dir[0] * 3, surfaceY(g.x - dir[0] * 3, g.z - dir[1] * 3) + 0.05, g.z - dir[1] * 3], vy: 0, ground: true, crouch: false, aboard: null };
  for (let k = 0; k < 180; k++) { w.step(e, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: a }, [], () => undefined, () => []); s.step(() => IDLE); } const reste = (g.x - e.p[0]) * dir[0] + (g.z - e.p[2]) * dir[1]; expect(reste, 'le marcheur est passé au travers').toBeGreaterThan(0.4);
  const v = defaultSpec('utilitaire'), d = 8, p: Vec3 = [g.x - dir[0] * d, surfaceY(g.x - dir[0] * d, g.z - dir[1] * d) + 0.4, g.z - dir[1] * d], m = s.add('v', 'j', v, { p, q: yawQuat(a) }); layoutOf(v); for (let k = 0; k < 240; k++) s.step(() => ({ throttle: 0.5, brake: 0, steer: 0, hand: false })); const q = s.pose(m).p; expect(Math.hypot(q[0] - p[0], q[2] - p[2])).toBeGreaterThan(1); expect((g.x - q[0]) * dir[0] + (g.z - q[2]) * dir[1], 'le fourgon est passé au travers').toBeGreaterThan(1);
});
test('loin des gisements, le pas de calcul ne coûte rien de plus', () => {
  let x = 0, z = 0; for (let k = 1; k < 60; k++) { x = G.x + k * 90; z = G.z + 300; if (!gisements(x, z, 500).length) break; } const mesure = (on: boolean) => { const s = new Sim(); if (on) s.recolter(true); autour(s, { x, z }); const t = performance.now(); for (let k = 0; k < 600; k++) { s.focus([[x, z]], 60, 2); s.step(() => IDLE); } return { ms: (performance.now() - t) / 600, n: s.world.colliders.len() }; };
  mesure(false); const a = mesure(false), b = mesure(true); console.log(`pas ${a.ms.toFixed(4)} ms fermée, ${b.ms.toFixed(4)} ms ouverte`); expect(b.n).toBe(a.n);
});
test('un canton manquant fait attendre la tuile, puis elle a tout', () => {
  const g = un('cables'), i = Math.floor(g.x / TILE), j = Math.floor(g.z / TILE), bon = obstaclesGisements(i, j)!, vrai = actif!.gisementsPrets; expect(bon.length).toBeGreaterThan(0);
  const s = new Sim(); s.recolter(true); actif!.gisementsPrets = () => false; try { expect(obstaclesGisements(i, j)).toBeNull(); autour(s, g); expect(pris(s, g)).toBe(false); } finally { actif!.gisementsPrets = vrai; }
  for (let k = 0; k < 60; k++) s.focus([[g.x, g.z]], 60, 2); s.world.step(); expect(pris(s, g)).toBe(true); expect(obstaclesGisements(i, j)).toEqual(bon);
  // chez un client dont un canton n'est pas arrivé : demandé, et la tuile qui le touche attend
  const demandes: string[] = [], f = fabrique.canton; fabrique.canton = (a, b) => { demandes.push(a + ',' + b); }; try { const loin = Math.floor((g.x + 60000) / TILE); expect(obstaclesGisements(loin, j)).toBeNull(); expect(demandes.length).toBeGreaterThan(0); } finally { fabrique.canton = f; }
});
test('garnir une tuile froide', () => { const T: number[] = []; for (let k = 0; k < 24; k++) { const i = Math.floor((G.x + 9000 + k * 4100) / TILE), j = Math.floor(G.z / TILE); actif!.tuile(i, j, true); const t = performance.now(); obstaclesGisements(i, j); T.push(performance.now() - t); } T.sort((a, b) => a - b); console.log(`tuile froide : médiane ${T[12]!.toFixed(1)} ms, pire ${T[23]!.toFixed(1)} ms`); });
