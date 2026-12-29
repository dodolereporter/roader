/** Un convoi rangé d'office ne s'envole pas : posé d'un bloc, au ras de son sol, il ne fait que se tasser. Pentes, virages, abords de pont, reprise après redémarrage. */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; delete process.env.RECOLTE; });
import { layoutOf, defaultSpec, type ModuleKind, type Pose, type Vec3 } from '@roader/content';
import { alongRoad, toWorld } from '@roader/physics';
import { FLATS, nearestRoad, type Road } from '@roader/world';
import type { Module } from '../apps/server/src/etat.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2635); }, 60_000); afterAll(() => b.fermer());
type Lieu = { r: Road; s: number }; const P = () => b.serveur.partie, E = () => b.serveur.etat;
const CONVOIS: Record<number, ModuleKind[]> = { 1: ['caravane'], 2: ['utilitaire', 'caravane'], 3: ['utilitaire', 'plateau', 'caravane'], 5: ['utilitaire', 'plateau', 'cuisine', 'caravane', 'terrasse'] };
/** Trois endroits de chaque sorte, les plus marqués, à bonne distance l'un de l'autre. */
function lieux(): Record<string, Lieu[]> {
  const D = FLATS.find((f) => f.id === 'depart')!, R = new Set<Road>(); for (let a = 0; a < 120; a++) for (const d of [300, 700, 1200, 1800, 2600, 3400, 5000, 7500]) { const q = nearestRoad(D.x + Math.sin(a * 0.0524) * d, D.z + Math.cos(a * 0.0524) * d, 60); if (q) R.add(q.road); }
  const notes: Record<string, (Lieu & { n: number })[]> = { pente: [], virage: [], pont: [] };
  for (const r of R) suite: for (let i = 24; i < r.samples.length - 24; i++) { const u = r.samples[i - 5]!, m = r.samples[i]!, v = r.samples[i + 5]!, pont = (k: number) => !!(r.samples[k] as unknown as { pont?: boolean }).pont; for (let k = i - 20; k < i + 20; k += 4) if (r.samples[k]!.tunnel) continue suite;
    if (i % 5 === 0) notes.pente!.push({ r, s: i * 2, n: Math.abs(v.y - u.y) }); if (i % 5 === 0) notes.virage!.push({ r, s: i * 2, n: 1 - (u.tx * v.tx + u.tz * v.tz) }); if (pont(i) !== pont(i + 1)) notes.pont!.push({ r, s: i * 2, n: 1 + m.y * 1e-4 }); }
  return Object.fromEntries(Object.entries(notes).map(([k, l]) => { const out: Lieu[] = [], w = (q: Lieu) => q.r.samples[Math.round(q.s / 2)]!; for (const q of l.sort((x, y) => y.n - x.n)) if (out.length < 3 && out.every((o) => Math.hypot(w(o).x - w(q).x, w(o).z - w(q).z) > 150)) out.push(q); return [k, out]; }));
}
const creer = (v: Voyageur, l: Lieu, sortes: ModuleKind[], sens: 1 | -1 = 1): Module[] => { const lay = sortes.map((k) => layoutOf(defaultSpec(k))), poses = alongRoad(l.r, l.s, sens, lay, 0), m = sortes.map((k, i) => P().creerModule(k, v.id, `Essai ${k}`, poses[i]!, {})); m.forEach((q, i) => { if (i) q.e.tow = m[i - 1]!.e.id; }); P().chargerSol(poses[0]!.p); P().activer(m); return m; };
/** Cinq secondes de suivi : plus grande hauteur au-dessus du sol, et vitesses. */
async function suivre(c: Module[], ms = 5000) {
  let haut = 0, bas = 0, monte = 0, vite = 0, vus = 0; for (let t = 0; t < ms; t += 50) { for (const m of c) { const k = P().corps(m.e.id)!, q = P().sim.pose(k), V = k.body.linvel(), coins = ([[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0]] as const).map(([x, z]) => { const w = toWorld(q, [x * m.e.spec.wid / 2, 0, z * m.e.spec.len / 2]), h = P().sim.rayon([w[0], w[1] + 1.2, w[2]], [0, -1, 0], 12); return h ? h.t - 1.2 : NaN; }).filter((x) => !Number.isNaN(x)); if (!coins.length) continue; /* endormi, sa tuile est rendue */ vus++; haut = Math.max(haut, Math.min(...coins)); bas = Math.max(bas, -Math.min(...coins)); monte = Math.max(monte, V.y); vite = Math.max(vite, Math.hypot(V.x, V.y, V.z)); } await pause(50); } expect(vus, 'suivi au-dessus d’un sol en service').toBeGreaterThan(10); return { haut, bas, monte, vite };
}
const ranger = async (c: Module[]) => { const X = P().departs as unknown as { ranger(m: Module[]): void; file: Map<string, unknown>; poses: Map<string, unknown> }, avant = P().poserConvoi.bind(P()); let n = 0; P().poserConvoi = (m, l) => { if (m[0] === c[0]) n++; avant(m, l); }; X.ranger(c); await jusqua(() => n > 0, 'rangé', 30_000); P().poserConvoi = avant; };

describe('un convoi rangé ne s’envole pas', () => {
  const L = { l: null as Record<string, Lieu[]> | null };
  for (const genre of ['pente', 'virage', 'pont']) test(`${genre} : deux, trois et cinq véhicules attelés`, async () => {
    const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); L.l ??= lieux(); const l = L.l[genre]!, bilan: string[] = [], fautes: string[] = []; expect(l.length).toBe(3);
    for (const [k, q] of l.entries()) { const n = [2, 3, 5][k]!; for (const nombre of genre === 'pente' ? [2, 5] : genre === 'virage' && !k ? [1, n] : [n]) { const c = creer(v, q, CONVOIS[nombre]!, nombre === 5 && genre === 'pente' || nombre === 3 ? -1 : 1); await pause(700); const o = P().sim.pose(P().corps(c[0]!.e.id)!).p; b.placer(v, P().placeSure([o[0] + 45, o[1], o[2]] as Vec3)); await ranger(c); const r = await suivre(c), w = P().sim.pose(P().corps(c[0]!.e.id)!).p, t = `${nombre} véhicules ${w.map((x) => x.toFixed(0))} : ${r.haut.toFixed(2)} m, enfoncé ${r.bas.toFixed(2)}, monte ${r.monte.toFixed(1)}, vitesse ${r.vite.toFixed(1)} m/s`; bilan.push(t); if (r.haut > 0.5 || r.bas > 0.45 || r.monte > 2 || r.vite > 5) fautes.push(t); P().ranger(c); for (const m of c) E().oublier('modules', m.e.id); } }
    process.stderr.write(`>> ${genre} : ${bilan.join(' | ')}\n`); expect(fautes).toEqual([]); await v.partir(); }, 150_000);
  test('partie enregistrée avec un convoi de travers : rechargée puis rangée, elle ne s’envole pas non plus', async () => {
    const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); L.l ??= lieux(); const c = creer(v, L.l['pente']![1]!, CONVOIS[3]!), ids = c.map((m) => m.e.id); await pause(900); const w = P().sim.pose(P().corps(ids[0]!)!).p; b.placer(v, P().placeSure([w[0] + 8, w[1], w[2]] as Vec3)); await pause(300); await E().sauver();
    await b.redemarrer(); await v.entrer(); await jusqua(() => ids.every((i) => E().modules.get(i)?.actif), 'convoi de retour', 15_000); const d = ids.map((i) => E().modules.get(i)!); const a = await suivre(d, 1500); await ranger(d); const r = await suivre(d); process.stderr.write(`>> reprise : au retour ${a.haut.toFixed(2)} m et ${a.vite.toFixed(1)} m/s, rangé ${r.haut.toFixed(2)} m, monte ${r.monte.toFixed(1)}, vitesse ${r.vite.toFixed(1)} m/s\n`); expect(a.vite).toBeLessThan(5); expect(r.haut).toBeLessThanOrEqual(0.5); expect(r.monte).toBeLessThan(2); expect(r.vite).toBeLessThan(5); await v.partir(); }, 90_000);
  test('rien de libre à moins de 300 m : la place trouvée loin est rejugée sur son vrai sol, et une place refusée n’est pas reprise', async () => {
    const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); L.l ??= lieux(); const c = creer(v, L.l['pente']![0]!, CONVOIS[2]!), p = P(), X = p.departs as unknown as { ranger(m: Module[]): void }, vrai = p.heurte; await pause(700); const o = p.sim.pose(p.corps(c[0]!.e.id)!).p; b.placer(v, p.placeSure([o[0] + 45, o[1], o[2]] as Vec3));
    const la = (q: Vec3) => p.sim.tuilesEnPlace().has(Math.floor(q[0] / 256) + ',' + Math.floor(q[2] / 256)), refus: Vec3[] = []; let premier: Vec3 | null = null, mis: Pose[] | null = null; const poser = p.poserConvoi;
    // un obstacle à la première place lointaine, que rien ne montre avant l'arrivée de sa tuile
    p.heurte = (q, m) => { if (Math.hypot(q.p[0] - o[0], q.p[2] - o[2]) < 300) return true; premier ??= [...q.p] as Vec3; if (!la(q.p)) return false; if (Math.hypot(q.p[0] - premier[0], q.p[2] - premier[2]) < 4) { refus.push(q.p); return true; } return vrai(q, m); };
    try { p.poserConvoi = (m, l) => { if (m[0] === c[0]) mis = structuredClone(l); poser.call(p, m, l); }; X.ranger(c); await jusqua(() => mis, 'rangé au loin', 45_000); } finally { p.heurte = vrai; p.poserConvoi = poser; }
    const w = mis![0]!.p; b.placer(v, p.placeSure([w[0] + 8, w[1], w[2]] as Vec3)); const r = await suivre(c); process.stderr.write(`>> au loin : ${Math.hypot(w[0] - o[0], w[2] - o[2]).toFixed(0)} m, ${refus.length} refus, hauteur ${r.haut.toFixed(2)} m, enfoncé ${r.bas.toFixed(2)}, vitesse ${r.vite.toFixed(1)} m/s\n`);
    expect(Math.hypot(w[0] - premier![0], w[2] - premier![2]), 'ailleurs qu’à la place refusée').toBeGreaterThan(4); expect(r.haut).toBeLessThanOrEqual(0.5); expect(r.bas).toBeLessThan(0.45); expect(r.monte).toBeLessThan(2); expect(r.vite).toBeLessThan(5); await v.partir(); }, 90_000);
});
