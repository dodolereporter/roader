/** La physique est la même partout : à 3 km comme à 900 km du départ, quand le repère du moteur change en roulant, quand deux convois se rejoignent. */
import { beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, type ItemEnt, type ModuleKind, type Vec3 } from '@roader/content';
import { actif, BACS, PONT, PONTS, pontMonde, suiviBacs, suiviPonts, duBac, type Road } from '@roader/world';
import { alongRoad, IDLE, initPhysics, Sim, toWorld, WalkerCtl, wrap, yawOf, yawQuat, type Drive, type Mod, type WalkState } from '@roader/physics';
beforeAll(() => initPhysics());

/** Route revêtue, en coordonnées locales, la plus proche d'un point situé à `km` du départ : longue, à l'air libre, sans pente forte. */
function route(km: number, long = 500, raide = 0): Road {
  const { gen, ox, oz } = actif!; let best: Road | null = null, note = -1e9;
  for (let k = 0; k < 24 && note < 0; k++) { const a = 2.4 + k * 0.61, x = Math.cos(a) * km * 1000, z = Math.sin(a) * km * 1000, W = x + ox, Z = z + oz; let R: ReturnType<typeof gen.routesDans>; try { R = gen.routesDans(W - 2500, Z - 2500, W + 2500, Z + 2500); } catch { continue; }
    for (const r of R) { const S = r.samples; if (r.surface !== 'asphalte' || r.length < long || S.some((q) => q.tunnel) || S[0]!.y < 2) continue; let pente = 0; for (let i = raide ? 32 : 8; i < S.length - (raide ? 48 : 0); i += 8) pente = Math.max(pente, Math.abs(S[i]!.y - S[i - 8]!.y) / 16); const n = -Math.abs(pente - raide) * 100 + (raide ? 2 : 7); if (n > note) { note = n; best = { ...r, samples: S.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) } as unknown as Road; } } }
  if (!best) throw new Error('aucune route à ' + km + ' km'); return best;
}
const poser = (sim: Sim, r: Road, s: number, dir: 1 | -1, kinds: ModuleKind[], id: string) => { const L = kinds.map((k) => defaultSpec(k)), P = alongRoad(r, s, dir, L.map(layoutOf)); sim.focus([...[...sim.mods.values()].map((m) => sim.pose(m).p), P[0]!.p].map((p) => [p[0], p[2], p[1]] as const), 200, 99); const M = L.map((l, i) => { const m = sim.add(id + i, id, l, P[i]!); if (i) sim.hitch(id + (i - 1), id + i); return m; }); return M; };
/** Suit la route dans sa file. */
function pilote(sim: Sim, m: Mod, r: Road, dir: 1 | -1, vitesse: number, cote = r.half * 0.5) { let bi = -1; const S = r.samples; return (): Drive => { const p = sim.pose(m), v = sim.speed(m); let bd = 1e18; for (let i = bi < 0 ? 0 : Math.max(0, bi - 25); i < (bi < 0 ? S.length : Math.min(S.length, bi + 26)); i++) { const d = (S[i]!.x - p.p[0]) ** 2 + (S[i]!.z - p.p[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
  const a = S[Math.max(0, Math.min(S.length - 1, bi + dir * (4 + Math.floor(Math.max(0, v) * 0.4))))]!, o = cote * dir, e = wrap(Math.atan2(a.x + a.tz * o - p.p[0], a.z - a.tx * o - p.p[2]) - yawOf(p.q)); return { steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: v < vitesse ? 0.8 : 0, brake: v > vitesse + 1 ? 0.5 : 0, hand: false }; }; }
/** Le moteur découpe le pas en dix : à la verticale, la vitesse lue en fin de pas compte la pesanteur entière, le chemin sa moyenne. */
const DEMI = 9.81 / 60 * 0.45;
const fleche = (sim: Sim, a: Mod, b: Mod) => { const p = toWorld(sim.pose(a), a.lay.rear), q = toWorld(sim.pose(b), b.lay.front!); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const marche = (yaw: number) => ({ fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw });

test.each([3, 21, 50, 98, 202, 340, 900])('à %i km, au pas, en roulant et à pied : le chemin parcouru est celui que donne la vitesse', (km) => {
  const r = route(km), sim = new Sim(), [v, c] = poser(sim, r, 200, 1, ['utilitaire', 'caravane'], 'a') as [Mod, Mod]; for (let k = 0; k < 90; k++) sim.step(() => IDLE);
  for (const allure of [1, 2, 9]) { const D = pilote(sim, v, r, 1, allure), a = sim.pose(v).p, s: Vec3 = [0, 0, 0]; let trou = 0; for (let k = 0; k < 240; k++) { if (k % 4 === 0) { const p = sim.pose(v).p; sim.focus([[p[0], p[2], p[1]]], 130, 99); } sim.step(D); const w = v.body.linvel(); s[0] += w.x / 60; s[1] += w.y / 60; s[2] += w.z / 60; trou = Math.max(trou, fleche(sim, v, c)); }
    const b = sim.pose(v).p; expect(Math.hypot(b[0] - a[0], b[2] - a[2])).toBeGreaterThan(allure * 1.6); for (const i of [0, 1, 2] as const) expect(Math.abs(b[i] - a[i] - s[i] - (i === 1 ? DEMI * 4 : 0)), `axe ${i} à ${allure} m/s`).toBeLessThan(allure > 2 ? 0.03 /* 36 m : la flèche rattrape son jeu, au départ aussi */ : 0.01); expect(trou).toBeLessThan(0.05); }
  const q = r.samples[60]!, w = new WalkerCtl(sim), e: WalkState = { p: [q.x, q.y + 0.1, q.z], vy: 0, ground: false, crouch: false, aboard: null }; sim.focus([[q.x, q.z, q.y]], 130, 99); sim.step(() => IDLE); for (let k = 0; k < 40; k++) { w.step(e, { ...marche(0), fwd: 0 }, [], () => undefined, () => []); sim.step(() => IDLE); }
  const d = [...e.p]; for (let k = 0; k < 120; k++) { w.step(e, marche(Math.atan2(q.tx, q.tz)), [], () => undefined, () => []); sim.step(() => IDLE); } const pente = (r.samples[62]!.y - q.y) / 4, fait = Math.hypot(e.p[0] - d[0]!, e.p[2] - d[2]!); expect(e.ground).toBe(true); expect(Math.abs(fait - 5.4), `marche, pente ${pente.toFixed(3)}`).toBeLessThan(0.02 + Math.abs(pente) * 3.4 /* on ralentit un peu en montant */);
  expect(Math.max(...sim.reperes().map((g) => Math.abs(sim.pose(v).p[0] - g.d[0])))).toBeLessThan(4000);
}, 60_000);

test('le repère change en roulant avec une caravane, sans à-coup', () => {
  const r = route(50, 3200), sim = new Sim(), [v, c] = poser(sim, r, 60, 1, ['utilitaire', 'caravane'], 'a') as [Mod, Mod], D = pilote(sim, v, r, 1, 17); for (let k = 0; k < 60; k++) sim.step(() => IDLE);
  let av = { x: 0, y: 0, z: 0 }, ap: Vec3 = sim.pose(v).p, rep = JSON.stringify(sim.reperes()[0]!.d), changes = 0; const H: { a: number; e: number; f: number; t: boolean }[] = [];
  for (let k = 0; k < 60 * 190 && v.body && Math.hypot(r.samples.at(-1)!.x - ap[0], r.samples.at(-1)!.z - ap[2]) > 120; k++) { if (k % 4 === 0) { const p = sim.pose(v).p; sim.focus([[p[0], p[2], p[1]]], 130, 99); } sim.step(D); const w = v.body.linvel(), p = sim.pose(v).p, n = JSON.stringify(sim.reperes()[0]!.d), t = n !== rep; if (t) { changes++; rep = n; }
    H.push({ a: Math.hypot(w.x - av.x, w.y - av.y, w.z - av.z), e: Math.max(Math.abs(p[0] - ap[0] - w.x / 60), Math.abs(p[1] - ap[1] - w.y / 60), Math.abs(p[2] - ap[2] - w.z / 60)), f: fleche(sim, v, c), t }); av = w; ap = p; }
  expect(changes).toBeGreaterThan(0); const S = H.slice(200), pire = (l: typeof H, c: 'a' | 'e' | 'f') => l.reduce((m, h) => Math.max(m, h[c]), 0), autour = S.filter((_, i) => S.slice(Math.max(0, i - 6), i + 1).some((h) => h.t)); const tri = S.map((h) => h.a).sort((a, b) => a - b), p99 = tri[Math.floor(tri.length * 0.99)]!;
  expect(pire(autour, 'a'), 'variation de vitesse au passage').toBeLessThanOrEqual(p99 * 1.5); expect(pire(autour, 'e')).toBeLessThan(0.002); expect(pire(autour, 'f')).toBeLessThan(0.03); expect(sim.reperes().length).toBe(1);
}, 90_000);

test('deux convois se rejoignent, se percutent et se séparent', () => {
  const r = route(98, 2600), sim = new Sim(), S = r.samples, n = S.length, A = poser(sim, r, 200, 1, ['utilitaire', 'caravane'], 'a'); const B = poser(sim, r, Math.min(n * 2 - 200, 2200), -1, ['utilitaire'], 'b'); const milieu = r.half * 0.02, DA = pilote(sim, A[0]!, r, 1, 14, milieu), DB = pilote(sim, B[0]!, r, -1, 14, milieu), va = A[0]!, vb = B[0]!;
  const loin = () => { const p = sim.pose(va).p, q = sim.pose(vb).p; return Math.hypot(p[0] - q[0], p[2] - q[2]); }; let choc = -1, max = 0, recul = 0, avant = [sim.pose(va).p, sim.pose(vb).p]; const vus = new Set<number>(); expect(loin()).toBeGreaterThan(900);
  for (let k = 0; k < 60 * 200; k++) { if (k % 4 === 0) sim.focus([va, vb].map((m) => { const p = sim.pose(m).p; return [p[0], p[2], p[1]] as const; }), 130, 99); const ap = choc >= 0; sim.step((h) => !ap ? h === va ? DA() : DB() : h === va ? IDLE : { throttle: -0.7, brake: 0, steer: 0, hand: false }); vus.add(sim.reperes().length); sim.drainContacts((a, b) => { if (a.startsWith('a') && b?.startsWith('b') && choc < 0) choc = k; });
    [va, vb].forEach((m, i) => { const p = sim.pose(m).p, w = m.body.linvel(), o = avant[i]!; max = Math.max(max, Math.abs(p[0] - o[0] - w.x / 60), Math.abs(p[2] - o[2] - w.z / 60)); avant[i] = p; }); if (ap) recul++; if (ap && (loin() > 60 || recul > 900)) break; if (choc < 0 && k > 60 * 150) break; }
  expect(choc, 'contact').toBeGreaterThan(0); expect(vus).toEqual(new Set([1, 2])); expect(max, 'aucun saut de position').toBeLessThan(0.02); expect(sim.reperes().length).toBe(1); expect(loin()).toBeGreaterThan(8);
  // l'un des deux est emmené loin, le long de la route : deux groupes, chacun sur son sol
  const P = [200, n * 2 - 200].map((s) => alongRoad(r, s, 1, [vb.lay])[0]!).sort((a, b) => { const p = sim.pose(va).p, d = (q: typeof a) => Math.max(Math.abs(q.p[0] - p[0]), Math.abs(q.p[2] - p[2])); return d(b) - d(a); })[0]!; sim.focus([...[va].map((m) => [sim.pose(m).p[0], sim.pose(m).p[2]] as const), [P.p[0], P.p[2]]], 130, 99); sim.wake(vb.id); sim.setPose(vb, P); for (let k = 0; k < 120; k++) { if (k % 4 === 0) sim.focus([va, vb].map((m) => [sim.pose(m).p[0], sim.pose(m).p[2]] as const), 130, 99); sim.step(() => IDLE); }
  expect(sim.reperes().length).toBe(2); for (const m of [va, vb]) { const p = sim.pose(m).p; expect(p[1]).toBeGreaterThan(actif!.surfaceY(p[0], p[2]) - 0.3); }
}, 120_000);

test('un véhicule garé et un objet posé retrouvent leur place exacte après le départ et le retour des joueurs', () => {
  const r = route(202, 900), sim = new Sim(), [v] = poser(sim, r, 300, 1, ['utilitaire'], 'a') as [Mod], q = r.samples[180]!, loin = r.samples[20]!, id = 'comptoir'; for (let k = 0; k < 400 && !v.frozen; k++) sim.step(() => IDLE); expect(v.frozen).toBe(true); const P = JSON.stringify(sim.pose(v));
  sim.objet(id, { id, def: 'comptoir_bar', state: {}, loc: { at: 'monde', p: [q.x, q.y, q.z], yaw: 0 } } as unknown as ItemEnt);
  for (let n = 0; n < 3; n++) { const w = new WalkerCtl(sim), yaw = Math.atan2(q.tx, q.tz), e: WalkState = { p: [q.x - q.tx * 3, q.y + 0.1, q.z - q.tz * 3], vy: 0, ground: false, crouch: false, aboard: null }; sim.focus([[q.x, q.z, q.y]], 130, 99); for (let k = 0; k < 3; k++) sim.step(() => null); for (let k = 0; k < 150; k++) { w.step(e, marche(yaw), [], () => undefined, () => []); sim.step(() => null); }
    expect((e.p[0] - q.x) * q.tx + (e.p[2] - q.z) * q.tz, 'arrêté par le comptoir').toBeLessThan(1); expect(v.g).not.toBeNull(); expect(JSON.stringify(sim.pose(v))).toBe(P); w.free(); sim.focus([[q.x + 40_000 * (n + 1), q.z + 9000, 50]], 60, 1); sim.step(() => null); expect(v.g).toBeNull(); expect(JSON.stringify(sim.pose(v))).toBe(P); void loin; }
}, 60_000);

test('vingt convois dispersés : chacun son repère, tous près du zéro du moteur, aucun sur un autre', () => {
  const sim = new Sim(), M: Mod[] = [], D: (() => Drive)[] = []; for (let k = 0; k < 20; k++) { const r = route(4 + k * 13, 300), m = poser(sim, r, 60, 1, ['utilitaire'], 'v' + k + '-')[0]!; M.push(m); D.push(pilote(sim, m, r, 1, 8)); }
  for (let k = 0; k < 240; k++) { if (k % 4 === 0) sim.focus(M.map((m) => { const p = sim.pose(m).p; return [p[0], p[2], p[1]] as const; }), 130, 99); sim.step((h) => D[M.indexOf(h)]!()); }
  expect(sim.reperes().length).toBe(20); const E = M.map((m) => { const t = m.body.translation(), p = sim.pose(m).p; expect(Math.max(Math.abs(t.x), Math.abs(t.y), Math.abs(t.z))).toBeLessThan(4096); expect(p[1]).toBeGreaterThan(actif!.surfaceY(p[0], p[2]) - 0.4); return t; });
  for (let a = 0; a < 20; a++) for (let b = 0; b < a; b++) expect(Math.max(Math.abs(E[a]!.x - E[b]!.x), Math.abs(E[a]!.z - E[b]!.z), Math.abs(E[a]!.y - E[b]!.y) * 1.2)).toBeGreaterThan(1000);
}, 120_000);

test.each([50, 340])('à %i km : démarrage en côte avec une caravane', (km) => {
  const r = route(km, 400, 0.1), S = r.samples; let i0 = 40, dir: 1 | -1 = 1, p = 0; for (let i = 24; i < S.length - 40; i++) for (const d of [1, -1] as const) { const e = d * (S[i + d * 8]!.y - S[i]!.y) / 16; if (e > p) { p = e; i0 = i; dir = d; } } expect(p).toBeGreaterThan(0.05);
  const sim = new Sim(), [v, c] = poser(sim, r, i0 * 2, dir, ['utilitaire', 'caravane'], 'a') as [Mod, Mod]; for (let k = 0; k < 120; k++) sim.step(() => IDLE); const a = sim.pose(v).p, D = pilote(sim, v, r, dir, 6); for (let k = 0; k < 360; k++) { if (k % 4 === 0) { const q = sim.pose(v).p; sim.focus([[q[0], q[2], q[1]]], 130, 99); } sim.step(D); }
  const b = sim.pose(v).p; expect(Math.hypot(b[0] - a[0], b[2] - a[2]), `pente ${(p * 100).toFixed(1)} %`).toBeGreaterThan(2.5) /* au pas : le convoi est lourd */; expect(b[1]).toBeGreaterThan(a[1]); expect(fleche(sim, v, c)).toBeLessThan(0.05);
}, 60_000);

test('pont élévateur et bac loin du départ : ce qu’ils portent les suit au centimètre', () => {
  const { garages, bacs } = actif!, cherche = <T,>(f: (x: number, z: number, r: number) => T[]) => { for (let k = 0; k < 30; k++) { const a = 2.4 + k * 0.61, l = f(Math.cos(a) * 240_000, Math.sin(a) * 240_000, 9000); if (l[0]) return l[0]; } throw new Error('rien à 240 km'); };
  const g = cherche(garages).pont; PONTS.push(g); suiviPonts.version++; const sim = new Sim(); sim.focus([[g.x, g.z, g.y]], 130, 99); sim.step(() => null); expect(sim.ponts.get(g.id)?.g).toBeTruthy();
  const m = sim.add('u', 'x', defaultSpec('utilitaire'), { p: pontMonde(g, 0.25, 0.05, 0), q: yawQuat(g.yaw) }); for (let k = 0; k < 120; k++) sim.step(() => IDLE); sim.carry(m, true); const y = sim.pose(m).p[1]; for (let k = 1; k <= 200; k++) { sim.movePont(g.id, PONT.course * k / 200); sim.porter(m, 0, y + PONT.course * k / 200 - sim.pose(m).p[1], 0); sim.step(() => null); }
  expect(sim.pose(m).p[1] - y).toBeCloseTo(PONT.course, 2); const h = sim.rayon(pontMonde(g, (PONT.int + PONT.ext) / 2, PONT.course + 1.5, PONT.len / 2 - 0.3), [0, -1, 0], 3); expect(h && 1.5 - h.t).toBeCloseTo(PONT.bas, 2); PONTS.pop(); suiviPonts.version++;
  const b = cherche(bacs), L = Math.hypot(b.east.x - b.west.x, b.east.z - b.west.z), ux = (b.east.x - b.west.x) / L, uz = (b.east.z - b.west.z) / L; BACS.push(b); suiviBacs.version++; let X = b.west.x, Z = b.west.z; sim.focus([[X, Z, b.deckY]], 130, 99); sim.step(() => null);
  const [ax, az] = duBac(X, Z, 3, 0, b), [wx, wz] = duBac(X, Z, -3, 2, b), v = sim.add('v', 'x', defaultSpec('utilitaire'), { p: [ax, b.deckY + 0.05, az], q: yawQuat(b.yaw + Math.PI / 2) }); for (let k = 0; k < 120; k++) sim.step(() => IDLE); sim.carry(v, true); const p0 = sim.pose(v).p, w = new WalkerCtl(sim), e: WalkState = { p: [wx, b.deckY + 0.05, wz], vy: 0, ground: false, crouch: false, aboard: null };
  for (let k = 0; k < 30; k++) { w.step(e, { ...marche(0), fwd: 0 }, [], () => undefined, () => []); sim.step(() => null); } const e0 = [...e.p], n = 900, pas = Math.min(3.2 / 60, L / n); let glisse = 0;
  for (let k = 0; k < n; k++) { X += ux * pas; Z += uz * pas; if (k % 4 === 0) sim.focus([[e.p[0], e.p[2], e.p[1]]], 130, 99); sim.moveFerry(b.id, X, Z); sim.porter(v, ux * pas, 0, uz * pas); w.step(e, { ...marche(0), fwd: 0 }, [], () => undefined, () => [], { x: ux * pas, z: uz * pas }); sim.step(() => null); const q = sim.pose(v).p, D = [X - b.west.x, Z - b.west.z]; glisse = Math.max(glisse, Math.abs(q[0] - p0[0] - D[0]!), Math.abs(q[2] - p0[2] - D[1]!), Math.abs(e.p[0] - e0[0]! - D[0]!), Math.abs(e.p[2] - e0[2]! - D[1]!)); }
  expect(glisse).toBeLessThan(0.02); expect(Math.abs(e.p[1] - e0[1]!)).toBeLessThan(0.02); expect(e.ground).toBe(true); BACS.pop(); suiviBacs.version++;
}, 90_000);
