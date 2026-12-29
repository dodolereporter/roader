/** Les rochers arrêtent ce qu'on voit, rien de plus ; et une partie d'avant, où quelque chose était posé dedans, en ressort entière. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, newParts, type Vec3 } from '@roader/content';
import { RAPIER, Sim, WalkerCtl, yawQuat, type WalkState } from '@roader/physics';
import { actif } from '@roader/world';
import { enveloppeRocher, rayonRocher, ROCHER_SOLIDE, rochersDe, type MondeGen } from '../packages/world/src/gen/index.ts';
import { vnoise } from '../packages/world/src/noise.ts';
import { enLigne } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2641); }, 60_000); afterAll(() => b.fermer());
interface Roc { x: number; y: number; z: number; s: number; yaw: number; h: number }
const autour = (r: number): Roc[] => { const A = actif!, m = A.gen as MondeGen, o: Roc[] = []; for (let i = Math.floor(-r / 128); i <= r / 128; i++) for (let j = Math.floor(-r / 128); j <= r / 128; j++) { const q = rochersDe(m, i + A.ox / 128, j + A.oz / 128); for (let e = 0; e < q.length; e += 6) if (q[e + 3]! >= ROCHER_SOLIDE) o.push({ x: q[e]! - A.ox, y: q[e + 1]!, z: q[e + 2]! - A.oz, s: q[e + 3]!, yaw: q[e + 4]!, h: q[e + 5]! }); } return o.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)); };
const repos = () => ({ throttle: 0, brake: 0, steer: 0, hand: false });

it('arêtes émoussées, silhouette gardée', () => { for (let k = 0; k < 3; k++) for (let i = 0; i < 200; i++) { const y = 1 - (2 * i + 1) / 200, r = Math.sqrt(1 - y * y), x = Math.cos(i * 2.4) * r, z = Math.sin(i * 2.4) * r, o = k * 19.3 + 40; /* taille aux plans, arêtes vives */ let d = 1; for (let f = 0; f < 11; f++) { const a = f * 2.4 + k, h = 1 - (2 * (f + 0.5)) / 11, c = Math.sqrt(1 - h * h), t = x * Math.cos(a) * c + y * h + z * Math.sin(a) * c; if (t > 0.05) d = Math.min(d, (0.62 + 0.24 * vnoise(f * 3.7, k * 5.1, 5)) / t); } d *= 0.9 + 0.24 * vnoise(x * 2.3 + o, y * 2.3 + z * 1.7 + o, 7) + 0.08 * vnoise(x * 6 + o, y * 6 + z * 5 + o, 8); const q = rayonRocher(k, x, y, z) / d; expect(q).toBeLessThan(1.0001); expect(q).toBeGreaterThan(0.95); } });
it('chaque rocher solide est dans la tuile, au même endroit', () => { for (const c of autour(2500).slice(0, 40)) { const i = Math.floor(c.x / 256), j = Math.floor(c.z / 256), R = actif!.tuile(i, j, true)!.rochers; let vu = false; for (let e = 0; e < R.length; e += 6) if (Math.hypot(R[e]! + i * 256 - c.x, R[e + 2]! + j * 256 - c.z) < 0.01 && Math.abs(R[e + 1]! - c.y) < 0.01) vu = true; expect(vu, `${c.x.toFixed(1)}, ${c.z.toFixed(1)}`).toBe(true); } });
it('arrêtent le marcheur et le fourgon, à la surface vue', () => {
  let marche = 0, roule = 0; for (const c of autour(4000).filter((q) => q.s > 1.1)) { if (marche >= 6 && roule >= 3) break; for (let n = 0; n < 8; n++) { const w = n * Math.PI / 4, s = Math.sin(w), k = Math.cos(w), sol = (d: number) => actif!.surfaceY(c.x - s * d, c.z - k * d), P = enveloppeRocher(c.s, c.yaw, c.h); let face = 0; for (let e = 0; e < P.length; e += 3) if (P[e + 1]! + c.y > sol(c.s) + 0.3) face = Math.max(face, -(P[e]! * s + P[e + 2]! * k)); let plat = face > 0.4; for (let d = face; d < face + 12; d += 0.5) if (Math.abs(sol(d) - sol(d + 0.5)) > 0.12) plat = false; if (!plat) continue;
      const L = [face + 2.5, face + 9].map((d): Vec3 => [c.x - s * d, sol(d) + 0.06, c.z - k * d]), sim = new Sim(); sim.focus([[c.x, c.z]], 60, 99); sim.step(repos); if (sim.touche([L[1]![0], L[1]![1] + 1.6, L[1]![2]], [0, 0, 0, 1], new RAPIER.Ball(1.2))) continue;
      // de biais on ripe et on contourne : ce qui compte est de ne jamais entrer dans la pierre, et de l'avoir bien touchée
      const haut = c.y + Math.max(...Array.from(P).filter((_, e) => e % 3 === 1)), coeur = face * 0.45, p: WalkState = { p: [...L[0]!], vy: 0, ground: true, crouch: false, aboard: null }, ctl = new WalkerCtl(sim); let pres = 9; for (let t = 0; t < 150; t++) { ctl.step(p, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: w }, [], () => undefined, () => []); sim.step(repos); if (p.p[1] < haut - 0.35) pres = Math.min(pres, Math.hypot(p.p[0] - c.x, p.p[2] - c.z)); } expect(pres, 'marcheur dans la pierre').toBeGreaterThan(coeur); if (pres < face + 0.7) marche++;
      const v = sim.add('v', 'a', defaultSpec('utilitaire'), { p: L[1]!, q: yawQuat(w) }, newParts('utilitaire')); let choc = 0, avant = 0, dedans = false; for (let t = 0; t < 240; t++) { sim.step(() => ({ throttle: 0.7, brake: 0, steer: 0, hand: false })); const q = sim.pose(v), f = q.q, vx = 2 * (f[0] * f[2] + f[3] * f[1]), vz = 1 - 2 * (f[0] * f[0] + f[1] * f[1]), dx = c.x - q.p[0], dz = c.z - q.p[2], u = sim.speed(v); choc = Math.max(choc, avant - u); avant = u; if (Math.abs(dx * vz - dz * vx) < 0.6 && Math.abs(dx * vx + dz * vz) < 1.9 && q.p[1] + 0.45 < haut - 0.2) dedans = true; } expect(dedans, `fourgon dans la pierre en ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`).toBe(false); if (choc > 0.4) roule++; break; } }
  expect(marche).toBeGreaterThan(2); expect(roule).toBeGreaterThan(1); console.log(`marcheur arrêté ${marche}, fourgon heurté ${roule}`);
}, 60_000);

it('une partie d’avant : joueur, attelage et objets pris dans des rochers en ressortent, rien ne se perd', async () => {
  const a = await Voyageur.arriver(b.port), P = () => b.serveur.partie, E = () => b.serveur.etat, u = a.voiture(), c = a.caravane(); await a.faire({ k: 'descendre' });
  // de gros rochers, loin les uns des autres, au pied d'une pente où un convoi peut se poser
  const L = autour(3000).filter((q) => q.s > 1.3), pris: Roc[] = []; for (const q of L) if (pris.length < 3 && !pris.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 60)) pris.push(q); expect(pris.length).toBe(3); const [r1, r2, r3] = pris as [Roc, Roc, Roc];
  const o1 = E().creerObjet('lampe', a.id, { at: 'monde', p: [r1.x, r1.y, r1.z], yaw: 0.4 }, '#888888', 'Essai'), o2 = E().creerObjet('tasse', a.id, { at: 'monde', p: [r3.x, r3.y, r3.z], yaw: 0 }, '#888888', 'Essai'), n = E().objets.size, poses = enLigne({ p: [r2.x, actif!.surfaceY(r2.x, r2.z) + 0.1, r2.z], q: yawQuat(r2.yaw) }, P().gabarits(E().convoi(u.id)));
  await a.partir(); await pause(300); { const s = [...P().sessions.values()].find((q) => q.f.id === a.id); if (s) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id), 'place libérée'); for (const k of P().convoisActifs()) if (k.some((m) => m.e.owner === a.id)) P().ranger(k); }
  E().convoi(u.id).forEach((m, i) => { m.e.pose = poses[i]!; E().sale('modules', m.e.id); }); const f = E().joueurs.get(a.id)!, la: Vec3 = [r2.x, r2.y, r2.z]; f.position = { s: { p: la, vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [...la], cap: 0 }; E().sale('joueurs', a.id); await E().sauver();
  await b.redemarrer(); await a.entrer(); await jusqua(() => P().degagement.faits.some((q) => q.quoi === 'convoi'), 'convoi dégagé', 15_000);
  { // dégagé, pas projeté : deux secondes durant, l'attelage ne file pas et ne monte pas
    const M = [u.id, c.id].map((id) => P().corps(id)!), d0 = M.map((m) => [...P().sim.pose(m).p]); let vit = 0, haut = 0, av = d0, v = performance.now(); for (let k = 0; k < 20; k++) { await pause(100); const w = performance.now(), n = M.map((m) => [...P().sim.pose(m).p]); n.forEach((q, i) => { vit = Math.max(vit, Math.hypot(q[0]! - av[i]![0]!, q[1]! - av[i]![1]!, q[2]! - av[i]![2]!) / ((w - v) / 1000)); haut = Math.max(haut, q[1]! - d0[i]![1]!); }); av = n; v = w; }
    console.log(`après dégagement : ${vit.toFixed(2)} m/s au plus, ${haut.toFixed(2)} m vers le haut`); expect(vit).toBeLessThan(2); expect(haut).toBeLessThan(0.5); }
  // les deux objets sont ailleurs : on fait venir leurs tuiles
  for (const [r, o] of [[r1, o1], [r3, o2]] as const) { const s = P().sessions.get(a.id)!; P().mettreAPied(s, P().placeSure([r.x + 12, actif!.surfaceY(r.x + 12, r.z), r.z])); await jusqua(() => P().degagement.faits.some((q) => q.id === o.id), 'objet dégagé', 15_000); }
  const F = P().degagement.faits; console.log(F.map((q) => `${q.quoi} ${Math.hypot(q.de[0] - q.vers[0], q.de[2] - q.vers[2]).toFixed(1)} m`).join(', ')); const loin = F.filter((q) => q.quoi === 'convoi').map((q) => Math.hypot(q.de[0] - q.vers[0], q.de[2] - q.vers[2])); expect(Math.max(...loin), 'pas une route à 900 m : il reste près de là').toBeLessThan(320); expect(E().objets.size).toBe(n); expect(E().modules.get(c.id)!.e.tow).toBe(u.id);
  const D = P() as unknown as { degagement: { pris(m: unknown, q: unknown): boolean } }; for (const id of [u.id, c.id]) { const m = P().corps(id)!; expect(D.degagement.pris(m, P().sim.pose(m)), id).toBe(false); }
  await a.partir(); await P().autosave();
}, 90_000);
