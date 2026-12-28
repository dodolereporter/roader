/** Dégagement au chargement : une ancienne sauvegarde prise dans un décor devenu solide. Garage, aire, maison ; joueur, attelage, objets. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { yawQuat } from '@roader/physics';
import { actif, FLATS, PONTS } from '@roader/world';
import type { Vec3 } from '@roader/content';
import { enLigne } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2598); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat, ecart = (a: Vec3, c: Vec3) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
type Mur = { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number };
/** Solides du décor assez grands pour enfermer, autour d'un point. */
const murs = (x: number, z: number, r: number): Mur[] => { const T = 256, out: Mur[] = []; for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((z - r) / T); j <= Math.floor((z + r) / T); j++) { const S = actif!.tuile(i, j, true)!.solides; for (let e = 0; e < S.length; e += 7) out.push({ x: S[e]! + i * T, y: S[e + 1]!, z: S[e + 2]! + j * T, yaw: S[e + 3]!, hx: S[e + 4]!, hy: S[e + 5]!, hz: S[e + 6]! }); } return out.filter((m) => Math.hypot(m.x - x, m.z - z) < r); };

test('garage, aire et maison : tout ressort libre, rien ne se perd, l’attelage tient', async () => {
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), G = PONTS[0]!, aire = FLATS.find((f) => f.id === 'depart')!; await a.faire({ k: 'descendre' });
  const tous = murs(G.x, G.z, 220), mur = tous.filter((m) => m.hy > 1 && Math.max(m.hx, m.hz) > 2 && Math.min(m.hx, m.hz) < 0.5 && Math.hypot(m.x - G.x, m.z - G.z) < 25)[0]!, maison = tous.filter((m) => m.hy > 1 && Math.hypot(m.x - G.x, m.z - G.z) > 30).sort((p, q) => Math.hypot(p.x - G.x, p.z - G.z) - Math.hypot(q.x - G.x, q.z - G.z))[0]!; expect(mur, 'mur du garage').toBeTruthy(); expect(maison, 'maison').toBeTruthy();
  const n = E().objets.size, g = P().gabarits(E().convoi(u.id)), poses = enLigne({ p: [mur.x, mur.y - mur.hy + 0.1, mur.z], q: yawQuat(mur.yaw) }, g);
  // un objet dans le mur du garage, un dans la maison avec un autre posé dessus, un au sol de l'aire enfoui de 30 cm, un sain
  const o = (def: 'lampe' | 'banquette' | 'tasse', p: Vec3) => E().creerObjet(def, a.id, { at: 'monde', p, yaw: maison.yaw }, '#888888', 'Essai');
  const o1 = o('lampe', [mur.x, mur.y, mur.z]), o2 = o('banquette', [maison.x, maison.y - 0.3, maison.z]), sain = P().placeSure([aire.x + 6, aire.y, aire.z + 6]), o4 = o('banquette', [...sain]);
  await a.partir(); await pause(300);
  { const p = P(), s = [...p.sessions.values()].find((q) => q.f.id === a.id); if (s) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id), 'siège libéré'); for (const k of p.convoisActifs()) if (k.some((m) => m.e.owner === a.id)) p.ranger(k); }
  E().convoi(u.id).forEach((m, i) => { m.e.pose = poses[i]!; E().sale('modules', m.e.id); }); const f = E().joueurs.get(a.id)!; f.position = { s: { p: [maison.x, maison.y - maison.hy, maison.z], vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [maison.x, maison.y - maison.hy + 0.02, maison.z], cap: 0 }; E().sale('joueurs', a.id); await E().sauver();
  await b.redemarrer(); await a.entrer(); await jusqua(() => P().degagement.faits.some((q) => q.quoi === 'convoi') && P().degagement.faits.filter((q) => q.quoi === 'objet').length >= 2, 'dégagement', 12_000); await pause(1500);
  const F = P().degagement.faits; console.log(F.map((q) => `${q.quoi} ${ecart(q.de, q.vers).toFixed(1)} m`).join(', '));
  expect(E().objets.size).toBe(n + 3); for (const i of [o1, o2, o4]) expect(E().objets.has(i.id)).toBe(true);
  expect(E().objets.get(o4.id)!.loc).toMatchObject({ at: 'monde', p: sain }); expect(F.filter((q) => q.id === o1.id || q.id === o2.id).every((q) => ecart(q.de, q.vers) < 17)).toBe(true);
  expect(E().modules.get(c.id)!.e.tow).toBe(u.id); const D = P() as unknown as { degagement: { pris(m: unknown, q: unknown): boolean } }; for (const id of [u.id, c.id]) { const m = P().corps(id)!; expect(D.degagement.pris(m, P().sim.pose(m)), id).toBe(false); }
  const s = P().sessions.get(a.id)!; expect(P().debout([s.walk.p[0], s.walk.p[1] + 0.02, s.walk.p[2]])).toBe(true); expect(ecart(s.walk.p, [maison.x, maison.y - maison.hy, maison.z])).toBeLessThan(40);
  // deuxième redémarrage : plus rien à dégager
  await a.partir(); await P().autosave(); await b.redemarrer(); await a.entrer(); await pause(3500); expect(P().degagement.faits).toEqual([]); await a.partir();
}, 90_000);
