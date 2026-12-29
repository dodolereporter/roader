/** Un corps fixe vidé ressert à une autre tuile : il ne garde rien de l'ancienne, et ce qui repose immobile près de là ne le sent pas. */
import { beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, fabrique } from '@roader/world';
import { collisions } from '@roader/world/gen';
import { alongRoad, initPhysics, RAPIER, Sim, WalkerCtl, type WalkState } from '@roader/physics';
import { defaultSpec, layoutOf, type ItemEnt } from '@roader/content';
beforeAll(() => initPhysics());
type Vue = readonly [number, number, number]; const A = actif!, faits = new Map<string, ReturnType<typeof collisions>>();
fabrique.collisions = (i, j) => { const k = `${i},${j}`; let c = faits.get(k); if (!c) faits.set(k, c = collisions(A.gen, i, j, A.ox, A.oz)); return Promise.resolve(c); };
const souffler = () => new Promise((r) => setImmediate(r)), Y = (x: number, z: number) => A.surfaceY(x, z), vue = (x: number, z: number): Vue => [x, z, Y(x, z)];
interface Dedans { libres: RAPIER.RigidBody[]; adieux: RAPIER.RigidBody[]; surf: Map<number, string>; parCol: Map<number, unknown>; groupes: { dx: number; dy: number; dz: number; tuiles: Map<string, { i: number; j: number; corps: RAPIER.RigidBody[] }> }[]; corpsDe(...a: unknown[]): RAPIER.RigidBody }
const dans = (s: Sim) => s as unknown as Dedans;
/** Compte les corps resservis, à la source. */
const epier = (s: Sim) => { const n = { neufs: 0, repris: 0 }, d = dans(s), vrai = d.corpsDe.bind(s); d.corpsDe = (...a) => { /* témoin : jamais de reprise */ if (process.env.NEUFS) d.libres.length = 0; const b = d.libres.length; n[b ? 'repris' : 'neufs']++; return vrai(...a); }; return n; };
const f = (n: number) => Math.round(n * 1000) / 1000;
/** Tout ce qui décrit le sol d'une tuile ; la place de chaque corps dans le monde est vérifiée à part : volumes, places dans le monde, frottement, groupes, matière. */
function portrait(s: Sim, k: string) {
  const d = dans(s); for (const g of d.groupes) { const t = g.tuiles.get(k); if (!t) continue; const L: string[] = [];
    for (const b of t.corps) { const p = b.translation(), q = b.rotation(); expect([f(p.x + g.dx), f(p.y + g.dy), f(p.z + g.dz)]).toEqual([t.i * 256, 0, t.j * 256]); expect([q.x, q.y, q.z, q.w]).toEqual([0, 0, 0, 1]); expect(b.isFixed() && b.isEnabled()).toBe(true); expect(b.numColliders(), 'corps vide dans une tuile').toBeGreaterThan(0);
      for (let n = 0; n < b.numColliders(); n++) { const c = b.collider(n), w = c.translationWrtParent()!, r = c.rotationWrtParent()!, h = c.shape; expect(c.isValid()).toBe(true); const m = h instanceof RAPIER.TriMesh ? `m${h.vertices.length},${h.indices.length},${f(h.vertices.reduce((a, e) => a + e, 0) / h.vertices.length)}` : h instanceof RAPIER.Cuboid ? `b${f(h.halfExtents.x)},${f(h.halfExtents.y)},${f(h.halfExtents.z)}` : h instanceof RAPIER.Cylinder ? `c${f(h.radius)},${f(h.halfHeight)}` : '?';
        L.push([m, w.x, w.y, w.z, r.x, r.y, r.z, r.w, c.friction().toFixed(2), c.restitution(), c.collisionGroups(), c.solverGroups(), c.isSensor(), c.isEnabled(), c.activeEvents(), c.activeHooks(), d.surf.get(c.handle) ?? '-', d.parCol.has(c.handle)].join(' ')); } }
    return L.sort(); }
  return null;
}
const x0 = -1700, z0 = -1860;

test('après des kilomètres, chaque tuile sur corps resservis est la même que sur des corps neufs', async () => {
  const s = new Sim(), n = epier(s); let vues = 0, volumes = 0;
  for (let d = 0; d <= 3600; d += 2.5) { const v = vue(x0 + d * 0.98, z0 + d * 0.2); s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler();
    if (d % 600 || !d) continue; for (let e = 0; e < 60; e++) { s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); }
    const neuf = new Sim(); neuf.focus([v], 130, 99); for (let e = 0; e < 60; e++) { neuf.focus([v], 130, 1); await souffler(); } neuf.step(() => null); for (const k of neuf.tuilesEnPlace()) { const a = portrait(s, k), b = portrait(neuf, k); if (!a) continue; expect(a).toEqual(b); vues++; volumes += a.length; } neuf.world.free(); }
  const d = dans(s); expect(n.repris).toBeGreaterThan(30); expect(vues).toBeGreaterThan(8); for (const b of d.libres) expect(b.numColliders(), 'un corps en réserve est vide').toBe(0); expect(new Set(d.libres.map((b) => b.handle)).size, 'jamais deux fois en réserve').toBe(d.libres.length);
  const vivants = new Set<number>(); s.world.forEachCollider((c) => vivants.add(c.handle)); for (const h of [...d.surf.keys(), ...d.parCol.keys()]) expect(vivants.has(h), 'matière d’un volume disparu').toBe(true);
  process.stderr.write(`\n${n.neufs} corps neufs, ${n.repris} resservis, ${vues} tuiles et ${volumes} volumes comparés, ${d.libres.length} en réserve\n`);
}, 170_000);

/** Une route plate du départ : fourgon et caravane garés, un objet posé, quelqu'un debout à côté. */
async function halte() {
  const { gen, ox, oz } = A, R = gen.routesDans(ox - 6000, oz - 6000, ox + 6000, oz + 6000).find((r) => r.surface === 'asphalte' && r.length > 900 && !r.samples.some((q) => q.tunnel || q.pont) && r.samples[0]!.y > 2)!, r = { ...R, samples: R.samples.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) };
  const s = new Sim(), L = [defaultSpec('utilitaire'), defaultSpec('caravane')], P = alongRoad(r as never, 200, 1, L.map(layoutOf)), p = P[0]!.p, la: Vue = [p[0], p[2], p[1]]; s.focus([la], 130, 99); const M = L.map((l, i) => s.add('m' + i, 'a', l, P[i]!)); s.hitch('m0', 'm1');
  const ox1 = p[0] + 7, oz1 = p[2] + 7, y = s.rayon([ox1, p[1] + 5, oz1], [0, -1, 0], 20)!; s.objet('c', { id: 'c', def: 'comptoir_bar', state: {}, loc: { at: 'monde', p: [ox1, p[1] + 5 - y.t, oz1], yaw: 0 } } as unknown as ItemEnt);
  const w: WalkState = { p: [p[0] - 6, p[1] + 0.5, p[2] - 6], vy: 0, ground: false, crouch: false, aboard: null }, ctl = new WalkerCtl(s), pied = () => ctl.step(w, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: 0 }, [], () => undefined, () => []);
  for (let e = 0; e < 420; e++) { s.focus([la], 130, 1, undefined, 1); pied(); s.step(() => null); await souffler(); } expect(M.every((m) => m.frozen), 'garés').toBe(true); return { s, M, la, w, pied, objet: [ox1, p[1] + 3, oz1] as const };
}
test('immobiles pendant qu’un ami roule au loin : ni réveil, ni secousse, au millimètre', async () => {
  const { s, M, la, w, pied, objet } = await halte(), n = epier(s), a = M.map((m) => s.pose(m)), pa = [...w.p], ha = s.rayon([...objet], [0, -1, 0], 6, 0xffffffff)!.t; let reveils = 0, ecart = 0, pied1 = 0, vite = 0;
  for (let d = 0; d < 3000; d += 2.5) { s.focus([la, vue(la[0] + 60 + d * 0.8, la[1] + d * 0.6)], 130, 1, undefined, 1); pied(); s.step(() => null); await souffler();
    M.forEach((m, i) => { if (!m.frozen) reveils++; const p = s.pose(m).p; ecart = Math.max(ecart, ...p.map((v, k) => Math.abs(v - a[i]!.p[k]!))); const l = m.body.linvel(); vite = Math.max(vite, Math.hypot(l.x, l.y, l.z)); }); pied1 = Math.max(pied1, ...w.p.map((v, k) => Math.abs(v - pa[k]!))); expect(w.ground, `debout, ${d} m`).toBe(true); }
  process.stderr.write(`\nimmobiles : convoi ${ecart.toFixed(5)} m, à pied ${pied1.toFixed(5)} m, ${n.repris} corps resservis\n`); expect(n.repris).toBeGreaterThan(process.env.NEUFS ? -1 : 20); expect(reveils).toBe(0); expect(vite).toBe(0); expect(ecart).toBeLessThan(0.001); expect(pied1).toBeLessThan(0.005); expect(s.rayon([...objet], [0, -1, 0], 6, 0xffffffff)!.t).toBeCloseTo(ha, 3);
  // réveillés après coup, sur un sol monté autour de corps resservis : ils ne bougent pas
  s.wake('m0'); let saut = 0; for (let e = 0; e < 90; e++) { s.focus([la], 130, 1, undefined, 1); s.step(() => null); await souffler(); M.forEach((m, i) => { saut = Math.max(saut, Math.abs(s.pose(m).p[1] - a[i]!.p[1])); }); } expect(saut).toBeLessThan(0.03);
}, 170_000);
test('leur tuile libérée, puis reprise sur des corps resservis : tout se retrouve à sa place', async () => {
  const { s, M, la, w, pied, objet } = await halte(), k = `${Math.floor(la[0] / 256)},${Math.floor(la[1] / 256)}`, a = M.map((m) => s.pose(m)), pa = [...w.p], ha = s.rayon([...objet], [0, -1, 0], 6, 0xffffffff)!.t; let n = { neufs: 0, repris: 0 }, saut = 0, vite = 0, tours = 0;
  for (let t = 0; t < 3; t++) { let d = 0; for (; d < 2200; d += 5) { s.focus([vue(la[0] + d, la[1] + d * 0.3)], 130, 1, undefined, 1); s.step(() => null); await souffler(); } expect(s.tuilesEnPlace().has(k), 'partie').toBe(false); if (!t) n = epier(s);
    for (; d >= 0; d -= 5) { s.focus([vue(la[0] + d, la[1] + d * 0.3)], 130, 1, undefined, 1); s.step(() => null); await souffler(); M.forEach((m, i) => { const p = s.pose(m).p; saut = Math.max(saut, Math.abs(p[1] - a[i]!.p[1])); if (m.body.isDynamic()) { const l = m.body.linvel(); vite = Math.max(vite, Math.hypot(l.x, l.y, l.z)); } }); } expect(s.tuilesEnPlace().has(k), 'revenue').toBe(true);
    for (let e = 0; e < 60; e++) { s.focus([la], 130, 1, undefined, 1); pied(); s.step(() => null); await souffler(); } expect(w.ground).toBe(true); w.p.forEach((v, i) => expect(Math.abs(v - pa[i]!)).toBeLessThan(0.002)); expect(s.rayon([...objet], [0, -1, 0], 6, 0xffffffff)!.t).toBeCloseTo(ha, 3);
    s.wake('m0'); for (let e = 0; e < 120; e++) { s.focus([la], 130, 1, undefined, 1); s.step(() => null); await souffler(); M.forEach((m, i) => { saut = Math.max(saut, Math.abs(s.pose(m).p[1] - a[i]!.p[1])); }); } tours++; }
  process.stderr.write(`\n${tours} allers-retours, ${n.repris} corps resservis, écart de hauteur ${saut.toFixed(4)} m, vitesse ${vite.toFixed(3)} m/s\n`); expect(n.repris).toBeGreaterThan(20); expect(saut).toBeLessThan(0.05); expect(vite).toBeLessThan(0.1);
}, 170_000);

/** Un pas comme au serveur : le moteur, puis le sol, par morceaux. */
const pasServeur = async (s: Sim, n: number, L: Vue[], morceaux = 2) => { s.step(() => null); if (n % 4 === 0) s.focus(L, 130, 1, undefined, morceaux); else s.etaler(morceaux); await souffler(); };
/** Corps fixes pleins que plus personne ne suit : ni tuile, ni chantier, ni départ, ni réserve. */
function oublies(s: Sim, annexes: ReadonlySet<number>) {
  const d = s as unknown as Dedans & { morts: Dedans['groupes']; chantier: { t: { corps: RAPIER.RigidBody[] } } | null }, v = new Set<number>(annexes); for (const g of [...d.groupes, ...d.morts]) for (const t of g.tuiles.values()) for (const b of t.corps) v.add(b.handle); for (const b of [...d.adieux, ...d.libres, ...(d.chantier?.t.corps ?? [])]) v.add(b.handle);
  let n = 0; s.world.forEachRigidBody((b) => { if (b.isFixed() && !v.has(b.handle)) n++; }); return n;
}
const fixes = (s: Sim) => { const v = new Set<number>(); s.world.forEachRigidBody((b) => { if (b.isFixed()) v.add(b.handle); }); return v; };
/** À l'arrêt, le compte est celui d'un moteur neuf mis au même endroit : mêmes tuiles communes, mêmes volumes, et rien d'autre dans le moteur. */
async function commeNeuf(s: Sim, L: Vue[], annexes: ReadonlySet<number>, quoi: string) {
  for (let e = 0; e < 200; e++) await pasServeur(s, e, L); expect(oublies(s, annexes), quoi).toBe(0); expect(dans(s).adieux.length, quoi).toBe(0);
  const neuf = new Sim(), base = neuf.world.colliders.len(); neuf.focus(L, 130, 99); for (let e = 0; e < 40; e++) { neuf.focus(L, 130, 1); await souffler(); } const a = s.tuilesEnPlace(), b = neuf.tuilesEnPlace(); let n = 0; for (const k of b) { expect(a.has(k), `${quoi} : ${k} manque`).toBe(true); expect(volumes(s, k), `${quoi} : ${k}`).toEqual(volumes(neuf, k)); n++; } expect(n).toBeGreaterThan(0);
  let total = 0; for (const k of a) total += volumes(s, k).reduce((x, y) => x + y, 0); expect(s.world.colliders.len(), `${quoi} : volumes hors des tuiles`).toBe(total + base); neuf.world.free();
}
/** Volumes d'une tuile, dans chaque groupe qui la tient ; deux groupes proches peuvent la tenir chacun. */
const volumes = (s: Sim, k: string) => [Math.max(...dans(s).groupes.map((g) => (g.tuiles.get(k)?.corps ?? []).reduce((a, b) => a + b.numColliders(), 0)))];
const Z = -1700, X0 = -1792 - 700, suite = [550, 556, 562, 568, 574, 580, 586, 592, 598, 602, 606, 608, 610, 612, 614, 616, 620, 626, 632, 640, 650, 660, 670, 680, 690, 700];
test('deux joueurs l’un derrière l’autre, de 550 à 700 m : une tuile change de groupe en plein montage, aucun corps oublié', async () => {
  const pire: string[] = []; for (const D of suite) { const s = new Sim(), annexes = fixes(s); let x = X0; const L = () => [vue(x, Z), vue(x + D, Z)]; for (let n = 0; n < 1400; n++) { if (n > 100) x += 0.6; await pasServeur(s, n, L()); } const o = oublies(s, annexes); if (o) pire.push(`${D} m : ${o}`); s.world.free(); } expect(pire).toEqual([]);
}, 280_000);
test('quatre joueurs en file, l’un se déconnecte ou se téléporte en plein montage : le compte d’un moteur neuf', async () => {
  let coupes = 0; for (const [e, D] of [550, 580, 606, 610, 613, 650, 700].entries()) { const s = new Sim(), annexes = fixes(s), dep = [0, D, 2 * D, 3 * D].map((q) => X0 + q); let la = dep.map((x) => ({ x, z: Z })), faits = 0, dernier = 0; const L = () => la.map((q) => vue(q.x, q.z));
    for (let n = 0; n < 1300; n++) { if (n > 80) for (const q of la) q.x += 0.6; await pasServeur(s, n, L()); if ((s as unknown as { chantier: unknown }).chantier && n - dernier > 170 && faits < 6) { dernier = n; coupes++; const k = (e + faits++) % 4; if (faits % 2 && la.length > 2) la = la.filter((_, i) => i !== k % la.length); else if (faits % 4 === 2) la[k % la.length] = { x: X0 + 300 * faits, z: Z + 400 }; else la.push({ x: la[0]!.x + D, z: Z }); } }
    expect(oublies(s, annexes), `${D} m, en route`).toBe(0); await commeNeuf(s, L(), annexes, `${D} m`); await commeNeuf(s, [vue(la[0]!.x, la[0]!.z)], annexes, `${D} m, resté seul`); s.world.free(); } expect(coupes).toBeGreaterThan(20);
}, 280_000);
test('un sol dit en service répond aussitôt, troncs compris, avant le pas suivant', async () => {
  let tuiles = 0, sols = 0, durs = 0, muets = 0; for (let e = 0; e < 5; e++) { const s = new Sim(), x = -1700 + e * 700, z = -1860 + e * 90, L = [vue(x, z)]; for (let n = 0; n < 160; n++) { const avant = s.tuilesEnPlace(); await pasServeur(s, n, L);
    for (const k of s.tuilesEnPlace()) { if (avant.has(k)) continue; tuiles++; const [i, j] = k.split(',').map(Number) as [number, number], T = faits.get(k)!.troncs, lire = () => { const r: boolean[] = []; for (let a = 0; a < T.length; a += 4 * Math.ceil(T.length / 160)) r.push(s.touche([i * 256 + T[a]!, T[a + 1]! + 1.6, j * 256 + T[a + 2]!], [0, 0, 0, 1], new RAPIER.Ball(0.15))); return r; }, X = i * 256 + 128, W = j * 256 + 128; if (s.rayon([X, Y(X, W) + 40, W], [0, -1, 0], 80)) sols++; const a = lire(); s.step(() => null); lire().forEach((q, m) => { if (q) { durs++; if (!a[m]) muets++; } }); } } s.world.free(); }
  expect(tuiles).toBeGreaterThan(10); expect(durs).toBeGreaterThan(200); expect(sols, 'sol visible').toBe(tuiles); expect(muets, 'troncs invisibles').toBe(0);
}, 120_000);
