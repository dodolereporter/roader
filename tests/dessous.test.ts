/** Passé sous la carte : on remonte au jour en moins d'une seconde, avec convoi et chargement, sans y retomber, et sans fausse reprise dans un tunnel ou sous un pont. */
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { yawQuat, type WalkState } from '@roader/physics';
import { actif, duBac, FERRY, FLATS, ground, nearestRoad, niveauEau } from '@roader/world';
import type { Echantillon, MondeGen } from '../packages/world/src/gen/index.ts';
import { enLigne } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

type RouteGen = ReturnType<MondeGen['canton']>['routes'][number];
let b: Banc, a: Voyageur; beforeAll(async () => { b = await banc(2595); a = await Voyageur.arriver(b.port); }, 90_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, S = (v = a) => P().sessions.get(v.id)!, ici = (v = a) => P().posMonde(S(v)), M = () => actif!.gen as MondeGen, D = () => FLATS.find((f) => f.id === 'depart')!;
const tetes = [[103, -56], [102, -56], [101, -56], [138, 16], [74, 144], [-60, 40]] as const;
let R: RouteGen[] = []; beforeAll(() => { const vues = new Map<string, RouteGen>(); for (const [i, j] of tetes) for (const r of M().canton(i, j).routes) vues.set(r.id, r); for (const r of M().routesDans(D().x + actif!.ox - 2500, D().z + actif!.oz - 2500, D().x + actif!.ox + 2500, D().z + actif!.oz + 2500)) vues.set(r.id, r); R = [...vues.values()]; }, 120_000);
const loc = (q: Echantillon, dy = 0.1, o = 0): Vec3 => [q.x - actif!.ox + q.tz * o, q.y + dy, q.z - actif!.oz - q.tx * o];
/** Au-dessus du relief, ou sur la chaussée d'un tunnel. */
const auSec = (p: Vec3) => { const n = M().nearestRoad(p[0] + actif!.ox, p[2] + actif!.oz, 24, p[1]); return p[1] > ground(p[0], p[2]).y - 1 || !!n && n.dist < n.road.half + 1 && Math.abs(p[1] - n.sample.y) < 1; };
const tomber = (v = a, dy = 15) => { const s = S(v), w = ici(v); s.siege = null; s.walk = { p: [w[0], Math.min(w[1], ground(w[0], w[2]).y) - dy, w[2]], vy: -3, ground: false, crouch: false, aboard: null }; };
/** Temps de la remontée, en vraies millisecondes. */
const remonte = async (v = a, ms = 2500) => { const t = Date.now(); await jusqua(() => auSec(ici(v)), 'remonté au jour', ms); await pause(150); expect(auSec(ici(v))).toBe(true); return Date.now() - t - 150; };
const poser = async (v: Voyageur, p: Vec3) => { b.placer(v, p); await pause(1300); };
/** Les remontées d'un essai ne comptent pas pour le suivant. */
beforeEach(() => { const r = P().remontee as unknown as { gens: WeakMap<object, unknown>; convois: Map<string, unknown> } | undefined; if (r) { for (const s of P().sessions.values()) r.gens.delete(s); r.convois.clear(); } });

it('à pied : vite, au jour, et jamais deux fois de suite au même endroit', async () => {
  await poser(a, [D().x + 6, D().y + 0.1, D().z + 6]); const la: Vec3[] = []; for (let k = 0; k < 3; k++) { tomber(); expect(await remonte()).toBeLessThan(1300); la.push(ici()); await pause(700); }
  const d = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[2] - q[2]); expect(d(la[0]!, la[1]!)).toBeGreaterThan(3); expect(d(la[1]!, la[2]!)).toBeGreaterThan(3); expect(nearestRoad(la[1]![0], la[1]![2], 20)!.dist).toBeLessThan(12);
}, 30_000);

it('debout sur une surface enterrée : elle ne devient pas l’endroit sûr', async () => {
  await poser(a, [D().x - 6, D().y + 0.1, D().z + 4]); const s = S(), w = ici(); s.sec = [w[0], w[1] - 12, w[2]]; tomber(a, 12); await remonte(); expect(Math.hypot(ici()[0] - w[0], ici()[2] - w[2])).toBeLessThan(400);
}, 20_000);

it('« Me dégager » depuis dessous', async () => { await poser(a, [D().x + 4, D().y + 0.1, D().z - 5]); S().dernierDegagement = -1e9; tomber(a, 30); const r = await a.envoyer({ k: 'degager' }); expect(r.ok, r.why).toBe(true); await pause(100); expect(auSec(ici())).toBe(true); }, 20_000);

it('au volant avec caravane et passager : tout le convoi remonte, attelé et chargé', async () => {
  const v = await Voyageur.arriver(b.port, a.hello.invite), E = b.serveur.etat, u = a.voiture().id, c = a.caravane().id, r = R.find((q) => q.rang === 'principale' && q.samples.length > 300 && q.samples.slice(100, 200).every((e) => !e.tunnel && !e.pont))!, n = E.toutDe(u).length + E.toutDe(c).length, e = r.samples[150]!;
  P().poserConvoi(E.convoi(u), enLigne({ p: loc(e, 0.15, r.half * 0.5), q: yawQuat(Math.atan2(e.tx, e.tz)) }, P().gabarits(E.convoi(u)))); S().siege = { module: u, seat: 0 }; S(v).siege = { module: u, seat: 1 }; await pause(2500);
  const la: Vec3[] = []; for (let k = 0; k < 3; k++) {
    const avant = E.convoi(u).map((m) => P().sim.pose(P().corps(m.e.id)!)); P().poserConvoi(E.convoi(u), avant.map((q) => ({ p: [q.p[0], q.p[1] - 14, q.p[2]] as Vec3, q: q.q }))); const t = Date.now();
    await jusqua(() => E.convoi(u).every((m) => auSec(P().sim.pose(P().corps(m.e.id)!).p)), `convoi remonté, essai ${k + 1}`, 4000); expect(Date.now() - t).toBeLessThan(1500); await pause(900); for (const m of E.convoi(u)) expect(auSec(P().sim.pose(P().corps(m.e.id)!).p)).toBe(true); la.push(P().sim.pose(P().corps(u)!).p);
  }
  expect(E.modules.get(c)!.e.tow).toBe(u); expect(E.toutDe(u).length + E.toutDe(c).length).toBe(n); expect(S().siege?.module).toBe(u); expect(S(v).siege?.module).toBe(u); expect(Math.hypot(la[1]![0] - la[2]![0], la[1]![2] - la[2]![2])).toBeGreaterThan(5); await a.faire({ k: 'descendre' }); await v.partir();
}, 60_000);

it('en montagne et au bord du lac', async () => {
  const haut = R.flatMap((r) => r.samples.filter((_, k) => k % 20 === 10)).filter((q) => q.y > 300 && !q.tunnel && !q.pont)[0]!; expect(haut).toBeTruthy(); await poser(a, loc(haut)); expect(auSec(ici())).toBe(true); tomber(a, 20); await remonte(); expect(ici()[1]).toBeGreaterThan(250);
  let rive: Vec3 | null = null; for (let d = 20; d < 2500 && !rive; d += 20) for (let k = 0; k < 24 && !rive; k++) { const x = D().x + Math.sin(k * 0.2618) * d, z = D().z + Math.cos(k * 0.2618) * d; if (niveauEau(x, z) !== null) rive = [x - Math.sin(k * 0.2618) * 24, 0, z - Math.cos(k * 0.2618) * 24]; }
  expect(rive).toBeTruthy(); rive![1] = ground(rive![0], rive![2]).y + 0.1; await poser(a, rive!); tomber(a, 10); await remonte(); const n = niveauEau(ici()[0], ici()[2]); expect(n === null || n < ici()[1] + 0.3).toBe(true);
}, 40_000);

it('dans un tunnel : aucune fausse reprise, et on revient sur sa chaussée', async () => {
  const r = R.find((q) => q.samples.some((e, k) => k > 20 && e.tunnel && q.samples.slice(k, k + 25).length === 25 && q.samples.slice(k, k + 25).every((o) => o.tunnel) && !q.samples[k - 1]!.tunnel))!, k0 = r.samples.findIndex((e, k) => k > 20 && e.tunnel && r.samples.slice(k, k + 25).every((o) => o.tunnel) && !r.samples[k - 1]!.tunnel), s = S(), y0 = P().remontee?.faits.length ?? 0;
  await poser(a, loc(r.samples[k0 - 6]!)); for (let k = k0 - 6; k < k0 + 24; k++) { const q = r.samples[k]!, cap = Math.atan2(q.tx, q.tz); s.yaw = cap; await a.tenir([0, 1, 0, 0, cap, 0] as never, 600); const w = ici(), n = M().nearestRoad(w[0] + actif!.ox, w[2] + actif!.oz, 24, w[1]); if (!n || n.dist > r.half) b.placer(a, loc(r.samples[k + 1]!)); } expect(P().remontee?.faits.length ?? 0).toBe(y0);
  await poser(a, loc(r.samples[k0 + 18]!)); const w = ici(); tomber(a, 0); s.walk.p[1] = w[1] - 9; await remonte(); const n = M().nearestRoad(ici()[0] + actif!.ox, ici()[2] + actif!.oz, 24, ici()[1])!; expect(n.sample.tunnel).toBe(true); expect(n.dist).toBeLessThan(r.half);
}, 60_000);

it('partie sauvée dessous puis rechargée : joueur et convoi', async () => {
  const E = () => b.serveur.etat, u = a.voiture().id; { const q = P().sim.pose(P().corps(u)!).p; await poser(a, [q[0] + 3, q[1] + 0.1, q[2] + 3]); } const w = ici(), f = E().joueurs.get(a.id)!, la: Vec3 = [w[0], w[1] - 11, w[2]], poses = E().convoi(u).map((m) => P().sim.pose(P().corps(m.e.id)!));
  await a.partir(); await pause(300); { const s = P().sessions.get(a.id); if (s) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id), 'place libérée'); } for (const k of P().convoisActifs()) if (k.some((m) => m.e.owner === a.id)) P().ranger(k);
  E().convoi(u).forEach((m, i) => { const q = poses[i]!; m.e.pose = { p: [q.p[0], q.p[1] - 11, q.p[2]], q: q.q }; E().sale('modules', m.e.id); }); f.position = { s: { p: la, vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [...la], cap: 0 }; E().sale('joueurs', a.id); await E().sauver();
  await b.redemarrer(); await a.entrer(); await jusqua(() => auSec(ici()), 'joueur au jour', 4000); await jusqua(() => !!P().corps(u) && E().convoi(u).every((m) => auSec(P().sim.pose(P().corps(m.e.id)!).p)), 'convoi au jour', 14_000); await pause(1500); expect(auSec(ici())).toBe(true); for (const m of E().convoi(u)) expect(auSec(P().sim.pose(P().corps(m.e.id)!).p)).toBe(true);
}, 60_000);

it('un objet posé dessous ressort au jour', () => { const x = D().x + 5, z = D().z + 5, i = b.serveur.etat.creerObjet('lampe', a.id, { at: 'consigne', player: a.id }, '#888888', 'Essai'); P().deplacer(i, { at: 'monde', p: [x, ground(x, z).y - 9, z], yaw: 0 }); expect(i.loc.at === 'monde' && auSec(i.loc.p)).toBe(true); });

it('ni un tunnel, ni une tête, ni un dessous de pont, ni un versant ne passe pour un trou', async () => {
  const T = R.flatMap((r) => r.samples.flatMap((q, k) => q.tunnel && (k % 6 === 0 || !r.samples[k - 1]?.tunnel || !r.samples[k + 1]?.tunnel) ? [{ r, q }] : [])).slice(0, 260), B = R.flatMap((r) => r.samples.filter((q, k) => q.pont && k % 4 === 0)).slice(0, 90), fautes: string[] = []; let n = 0; expect(T.length).toBeGreaterThan(50); expect(B.length).toBeGreaterThan(10);
  const voir = (p: Vec3, quoi: string) => { n++; if (P().remontee.dessous(p)) fautes.push(`${quoi} ${p.map((v) => v.toFixed(1))} relief ${ground(p[0], p[2]).y.toFixed(1)}`); };
  for (const { r, q } of T) for (const o of [-r.half - 1, -r.half * 0.5, 0, r.half * 0.5, r.half + 1]) for (const h of [0, 1.2]) voir(loc(q, h, o), 'tunnel');
  for (const q of B) { P().chargerSol(loc(q)); await pause(4); for (const o of [-8, 0, 8]) { const p = loc(q, 0, o), y = P().sol([p[0], ground(p[0], p[2]).y + 0.5, p[2]], 0.6, 6); if (y !== null) voir([p[0], y, p[2]], 'sous un pont'); } voir(loc(q, 0), 'sur un pont'); }
  for (const { r, q } of T.filter((e) => e.r.samples.some((_, k) => e.r.samples[k] === e.q && (!e.r.samples[k - 1]?.tunnel || !e.r.samples[k + 1]?.tunnel)))) { P().chargerSol(loc(q)); await pause(4); for (let k = 0; k < 24; k++) { const o = 4 + (k % 4) * 6 + r.half, x = loc(q)[0] + Math.sin(k * 0.8) * o, z = loc(q)[2] + Math.cos(k * 0.8) * o, h = P().sim.rayon([x, q.y + 80, z], [0, -1, 0], 160); if (h) voir([x, q.y + 80 - h.t, z], 'autour d’une tête'); } }
  process.stderr.write(`>> ${n} points, ${fautes.length} fautes ${fautes.slice(0, 12).join(' ; ')}\n`); expect(fautes).toEqual([]);
}, 120_000);

/** Vraies chutes : le sol manquait. Elles sont reprises, c'est voulu. */ const trous: string[] = [];
/** Marche dans huit directions autour d'un point, au pas du vrai contrôleur, et rend les endroits jugés « sous la carte ». */
const arpenter = async (p: Vec3, quoi: string, secondes = 6): Promise<string[]> => {
  const la = (x: number, z: number) => P().sim.tuilesEnPlace().has(`${Math.floor(x / 256)},${Math.floor(z / 256)}`), coins = [[-60, -60], [60, -60], [-60, 60], [60, 60]] as const; await jusqua(() => { P().chargerSol(p); return coins.every(([x, z]) => la(p[0] + x, p[2] + z)); }, 'sol de ' + quoi, 6000).catch(() => null); await pause(40); const s = S(), out: string[] = []; for (let k = 0; k < 8; k++) { const w: WalkState = { p: [...p], vy: 0, ground: true, crouch: false, aboard: null }, yaw = k * Math.PI / 4;
    for (let n = 0; n < secondes * 60; n++) { s.ctl.step(w, { fwd: 1, side: 0, run: true, jump: n % 90 === 60, crouch: false, yaw }, [], () => null as never, () => [], null); if (n % 20 === 0 && P().remontee.dessous(w.p)) { const p1 = [...w.p] as Vec3, g1 = w.ground; for (let e = 0; e < 90; e++) s.ctl.step(w, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw }, [], () => null as never, () => [], null); const ciel = P().sim.rayon([p1[0], p1[1] + 60, p1[2]], [0, -1, 0], 90), eau = niveauEau(p1[0], p1[2]); (!g1 && w.p[1] < p1[1] - 3 ? trous : out).push(`${quoi} cap ${k * 45} ${p1.map((v) => v.toFixed(1))} relief ${ground(p1[0], p1[2]).y.toFixed(1)}, au sol ${g1}, 1,5 s après ${w.p[1].toFixed(1)}, vu du ciel ${ciel ? (p1[1] + 60 - ciel.t).toFixed(1) : 'rien'}, eau ${eau?.toFixed(1) ?? 'non'}`); break; } if (!la(w.p[0], w.p[2]) || Math.hypot(w.p[0] - p[0], w.p[2] - p[2]) > 58) break; } } return out;
};
it('quais, bacs, ponceaux, passerelles et autres ouvrages, à pied : aucune fausse reprise', async () => {
  const fautes: string[] = [], genres: Record<string, number> = {}; await poser(a, [D().x + 6, D().y + 0.1, D().z + 6]); const [ci, cj] = M().coordsCanton(D().x + actif!.ox, D().z + actif!.oz);
  for (const f of FLATS.filter((q) => ['quai', 'est'].includes(q.id))) fautes.push(...await arpenter([f.x, f.y + 0.1, f.z], 'quai ' + f.id, 12)); for (const r of [FERRY.west, FERRY.east]) fautes.push(...await arpenter([r.x, FERRY.deckY + 0.1, r.z], 'embarcadère', 10));
  for (let t = 0; t <= 1; t += 0.05) for (const u of [-9, 0, 9]) for (const v of [-2.5, 0, 2.5]) for (const h of [0, 0.6, 3]) { const [x, z] = duBac(FERRY.west.x + (FERRY.east.x - FERRY.west.x) * t, FERRY.west.z + (FERRY.east.z - FERRY.west.z) * t, u, v); if (P().remontee.dessous([x, FERRY.deckY + h, z])) fautes.push(`sur le bac ${t} ${u} ${v}`); }
  for (const [i, j] of [...tetes, [ci, cj], [ci + 1, cj], [ci - 1, cj], [ci, cj + 1], [ci, cj - 1], [20, 90], [60, -100]] as [number, number][]) for (const o of M().ouvrages(i, j)) { if ((genres[o.genre] ?? 0) >= 3) continue; const r = M().canton(i, j).routes.find((q) => q.id === o.route), O = o.axe[o.axe.length >> 1]; if (!r || !O) continue; let k = 0; r.samples.forEach((q, n) => { const c = r.samples[k]!; if (Math.hypot(q.x - O.x, q.z - O.z) < Math.hypot(c.x - O.x, c.z - O.z)) k = n; }); genres[o.genre] = (genres[o.genre] ?? 0) + 1;
    for (const e of [0, 14]) { const q = r.samples[Math.min(r.samples.length - 1, k + e)]!; fautes.push(...await arpenter(loc(q), o.genre)); const x = q.x + q.tz * (r.half + 5), z = q.z - q.tx * (r.half + 5), y = M().ground(x, z).y; if (Math.abs(y - q.y) < 30) fautes.push(...await arpenter([x - actif!.ox, y + 0.3, z - actif!.oz], o.genre + ' à côté')); } }
  process.stderr.write(`>> ouvrages ${JSON.stringify(genres)}, vrais trous ${JSON.stringify(trous)}, ${fautes.length} fautes ${fautes.slice(0, 14).join('\n>> ')}\n`); expect(Object.keys(genres).length).toBeGreaterThan(4); expect(fautes).toEqual([]);
}, 170_000);

it('en véhicule : à quai, sur le bac qui traverse, sur chaque ouvrage, personne n’est repris', async () => {
  const E = b.serveur.etat, u = a.voiture().id, c = E.convoi(u), n0 = P().remontee.faits.length; S().siege = { module: u, seat: 0 }; const garer = async (p: Vec3, yaw: number, ms = 1600) => { P().poserConvoi(c, enLigne({ p, q: yawQuat(yaw) }, P().gabarits(c))); await pause(ms); expect(P().remontee.faits.slice(n0)).toEqual([]); };
  for (const f of FLATS.filter((q) => ['quai', 'est'].includes(q.id))) for (const y of [0, 1.6]) await garer([f.x, f.y + 0.15, f.z], y);
  const vus = new Set<string>(); for (const [i, j] of tetes) for (const o of M().ouvrages(i, j)) { if (vus.has(o.genre) || vus.size > 7) continue; const r = M().canton(i, j).routes.find((q) => q.id === o.route), O = o.axe[o.axe.length >> 1]; if (!r || !O) continue; const q = r.samples.reduce((m, e) => (Math.hypot(e.x - O.x, e.z - O.z) < Math.hypot(m.x - O.x, m.z - O.z) ? e : m)); vus.add(o.genre); await garer(loc(q, 0.15), Math.atan2(q.tx, q.tz), 1200); }
  const t = () => P().bac.phase; if (!E.bac.active) { E.bac.active = true; E.bac.since = P().t; } Object.assign(t(), { from: 'ouest', moving: false, t0: P().t }); P().poserConvoi(c, c.map((_, k) => { const [x, z] = duBac(FERRY.west.x, FERRY.west.z, 5 - k * 5.31, 0); return { p: [x, FERRY.deckY + 0.05, z] as Vec3, q: yawQuat(FERRY.yaw + Math.PI / 2) }; })); await pause(800); t().t0 -= FERRY.dwell * 1000;
  await jusqua(() => t().moving, 'départ du bac', 9000); await pause(300); const porte = c.some((m) => P().corps(m.e.id)!.carried); for (let k = 0; k < 8; k++) { t().t0 -= 4000; await pause(500); } process.stderr.write(`>> en véhicule : ${[...vus].join(', ')} ; bac parti, convoi porté ${porte}, repris ${P().remontee.faits.length - n0}\n`); expect(porte).toBe(true); expect(P().remontee.faits.slice(n0)).toEqual([]);
}, 90_000);

it('sol pas encore chargé : arrivée, vol libre puis pose, chargement lent, sans fausse reprise ; jamais chargé, on ne reste pas bloqué', async () => {
  if (S().siege) await a.faire({ k: 'descendre' }); const R0 = P().remontee, n0 = R0.faits.length, v = await Voyageur.arriver(b.port, a.hello.invite); await pause(2500); expect(R0.faits.slice(n0)).toEqual([]); await a.partir(); await pause(400); await a.entrer(); await pause(2000); expect(R0.faits.slice(n0)).toEqual([]);
  process.env.VOL = '1'; try { if (S().siege) await a.faire({ k: 'descendre' }); for (const r of R.filter((q) => q.rang === 'principale').slice(0, 40).filter((_, k) => k % 5 === 0)) { const q = r.samples[r.samples.length >> 1]!; await a.faire({ k: 'voler', p: loc(q, 40, 30) }); await a.tenir([0, 1, 0, 0, 1, 0] as never, 900); expect(R0.faits.slice(n0), r.id).toEqual([]); const w = ici(); process.stderr.write(`>> posé ${r.id} voulu ${loc(q, 0, 30).map((e) => e.toFixed(1))}, ici ${w.map((e) => e.toFixed(1))} relief ${ground(w[0], w[2]).y.toFixed(1)} au sol ${S().walk.ground} ciel ${(() => { const h = P().sim.rayon([w[0], w[1] + 60, w[2]], [0, -1, 0], 90); return h ? (w[1] + 60 - h.t).toFixed(1) : 'rien'; })()}\n`); expect(auSec(w)).toBe(true); } } finally { delete process.env.VOL; }
  // plus aucune tuile n'arrive : à plat sur trois mètres de relief, personne n'est repris tant que le sol peut encore venir
  await poser(a, [D().x + 6, D().y + 0.1, D().z + 6]); const sim = P().sim, place = sim.tuilesEnPlace, w = ici(), g = ground(w[0], w[2]).y; sim.tuilesEnPlace = () => new Set(); try {
    expect(R0.dessous([w[0], g - 4, w[2]])).toBe(false); expect(R0.dessous([w[0], g - 13, w[2]])).toBe(true); const t = Date.now(), tenir = setInterval(() => { if (R0.faits.length > n0) return clearInterval(tenir); S().walk.p = [w[0], g - 4, w[2]]; S().walk.vy = 0; }, 10); await pause(3000); expect(R0.faits.length).toBe(n0); await jusqua(() => R0.faits.length > n0, 'tranché', 5000); clearInterval(tenir); expect(Date.now() - t).toBeLessThan(7500);
  } finally { sim.tuilesEnPlace = place; } await pause(300); expect(auSec(ici())).toBe(true); await v.partir();
}, 60_000);
