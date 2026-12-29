/** Entre un chargement immédiat et le pas suivant, la physique dit déjà le monde tel qu'il est : ni sol d'un groupe disparu, ni pont élévateur ou bac oublié. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Quat, Vec3 } from '@roader/content';
import { RAPIER, type Sim } from '@roader/physics';
import { actif, BACS, PONTS } from '@roader/world';
import { banc, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2644); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie as unknown as { sim: Sim; chargerSol(p: Vec3): void }, pas = () => P().sim.step(() => null as never), sol = (x: number, z: number) => actif!.surfaceY(x, z);
it('un groupe neuf ne se pose pas sur les restes d’un groupe disparu', () => {
  const S = P().sim, A = actif!, F: string[] = []; let n = 0;
  for (let k = 0; k < 14; k++) { // deux endroits éloignés dans le même intervalle : le premier vient de disparaître
    const L = [k * 2, k * 2 + 1].map((i): Vec3 => { const x = Math.cos(i * 2.4) * (2500 + i * 230), z = Math.sin(i * 2.4) * (2500 + i * 230); return [x, sol(x, z), z]; });
    S.focus([[L[0]![0], L[0]![2], L[0]![1]]], 90, 99); pas(); const [x0, , z0] = L[1]!; S.focus([[x0, z0, sol(x0, z0)]], 90, 99);
    const R = Array.from({ length: 60 }, (_, i): Vec3 => { const x = x0 + Math.cos(i * 2.4) * i * 1.3, z = z0 + Math.sin(i * 2.4) * i * 1.3; return [x, sol(x, z) + 40, z]; }), av = R.map((o) => S.rayon(o, [0, -1, 0], 80)?.t ?? 99); pas();
    R.forEach((o, i) => { const t = S.rayon(o, [0, -1, 0], 80)?.t ?? 99; n++; if (Math.abs(t - av[i]!) > 0.01) F.push((t - av[i]!).toFixed(2)); }); }
  console.log(`${F.length} rayons faux sur ${n}`); expect(A).toBeTruthy(); expect(F).toEqual([]);
}, 90_000);
it('ponts élévateurs et bacs comptent dès l’arrivée, avant tout pas', () => {
  const S = P().sim, A = actif!, corps = new RAPIER.Capsule(0.5, 0.24), droit: Quat = [0, 0, 0, 1], G: { x: number; y: number; z: number; quoi: string }[] = [];
  for (let k = 1; k < 1500 && G.length < 5; k++) { const d = 420 * Math.sqrt(k), x = Math.cos(k * 2.4) * d, z = Math.sin(k * 2.4) * d; for (const g of A.garages(x, z, 420)) if (!G.some((q) => Math.hypot(q.x - g.pont.x, q.z - g.pont.z) < 2000)) G.push({ x: g.pont.x, y: g.pont.y, z: g.pont.z, quoi: 'pont' }); }
  let bacs = 0; for (let k = 1; k < 200 && bacs < 2; k++) { const x = Math.cos(k * 2.4) * k * 600, z = Math.sin(k * 2.4) * k * 600; for (const c of A.bacs(x, z, 900)) if (!G.some((q) => Math.hypot(q.x - c.west.x, q.z - c.west.z) < 2000)) { G.push({ x: c.west.x, y: c.deckY, z: c.west.z, quoi: 'bac' }); bacs++; } }
  const F: string[] = []; let pris = 0; for (const g of G) { P().sim.focus([], 90, 1); pas(); P().chargerSol([g.x, g.y, g.z]); if (g.quoi === 'pont') expect(PONTS.some((p) => Math.hypot(p.x - g.x, p.z - g.z) < 1)).toBe(true); else expect(BACS.some((c) => Math.hypot(c.west.x - g.x, c.west.z - g.z) < 1)).toBe(true);
    const Q = Array.from({ length: 400 }, (_, i): Vec3 => [g.x + ((i % 20) - 9.5) * 0.35, g.y + (g.quoi === 'bac' ? 0.4 : 0.98), g.z + (Math.floor(i / 20) - 9.5) * 0.35]), av = Q.map((q) => [S.touche(q, droit, corps), S.rayon([q[0], g.y + 2.5, q[2]], [0, -1, 0], 6)?.t ?? 99] as const); pas();
    Q.forEach((q, i) => { const t = S.touche(q, droit, corps), r = S.rayon([q[0], g.y + 2.5, q[2]], [0, -1, 0], 6)?.t ?? 99; if (t) pris++; if (t !== av[i]![0] || Math.abs(r - av[i]![1]) > 0.01) F.push(`${g.quoi} ${t} ${av[i]![0]} ${r.toFixed(2)} ${av[i]![1].toFixed(2)}`); }); }
  console.log(`${G.map((g) => g.quoi).join(' ')} : ${F.length} écarts, ${pris} prises`); expect(pris).toBeGreaterThan(50); expect(G.some((g) => g.quoi === 'bac')).toBe(true); expect(F.slice(0, 5)).toEqual([]);
}, 90_000);
it('parti puis revenu avant tout pas : murs, troncs et ponts élévateurs sont toujours là', () => {
  const S = P().sim, A = actif!, corps = new RAPIER.Capsule(0.5, 0.24), droit: Quat = [0, 0, 0, 1], L: Vec3[] = []; for (let k = 1; k < 1500 && L.length < 5; k++) { const d = 420 * Math.sqrt(k), x = Math.cos(k * 2.4) * d, z = Math.sin(k * 2.4) * d; for (const g of A.garages(x, z, 420)) if (!L.some((q) => Math.hypot(q[0] - g.pont.x, q[2] - g.pont.z) < 2000)) L.push([g.pont.x, g.pont.y, g.pont.z]); }
  const F: string[] = []; let pris = 0; for (const g of L) for (const detours of [1, 3]) { P().chargerSol(g); pas(); P().chargerSol(g); const Q = Array.from({ length: 900 }, (_, i): Vec3 => [g[0] + ((i % 30) - 14.5) * 1.1, g[1] + 0.98, g[2] + (Math.floor(i / 30) - 14.5) * 1.1]), voir = () => Q.map((q) => [S.touche(q, droit, corps), S.rayon([q[0], g[1] + 12, q[2]], [0, -1, 0], 20)?.t ?? 99] as const);
    const av = voir(); pris += av.filter((v) => v[0]).length; for (let k = 1; k <= detours; k++) S.focus([[g[0] + k * 3000, g[2] + 500, g[1]]], 90, 1); P().chargerSol(g); const ap = voir(); pas(); const fin = voir(); ap.forEach((v, i) => { for (const [quand, w] of [['revenu', v], ['au pas', fin[i]!]] as const) if (w[0] !== av[i]![0] || Math.abs(w[1] - av[i]![1]) > 0.01) F.push(`${quand} ${av[i]!.join(' ')} -> ${w.join(' ')}`); }); }
  console.log(`${L.length} garages, ${pris} prises, ${F.length} écarts`); expect(L.length).toBeGreaterThan(2); expect(pris).toBeGreaterThan(100); expect(F.slice(0, 5)).toEqual([]);
}, 90_000);
