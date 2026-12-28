/** Une partie d'avant les panneaux : ce qui était garé ou posé à leur place n'est ni éjecté, ni bloqué, ni perdu. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, surfaceY } from '@roader/world';
import { yawOf, yawQuat } from '@roader/physics';
import type { Vec3 } from '@roader/content';
import { panneauxDe } from '../packages/world/src/gen/panneaux.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2587); }, 120_000); afterAll(() => b.fermer());
test('fourgon, caravane et objet garés sur les deux panneaux du départ', async () => {
  const A = actif!, m = A.gen, L = panneauxDe(m, m.canton(103, -56), m.sites(103, -56).filter((s) => s.role === 'garage')).map((p) => ({ x: p.x - A.ox, z: p.z - A.oz, yaw: p.yaw })); expect(L.length).toBeGreaterThan(1);
  const v = await Voyageur.arriver(b.port), u = v.voiture().id, c = v.caravane().id, P = () => b.serveur.partie, corps = (id: string) => P().corps(id)!, ou = (id: string) => P().sim.pose(corps(id)).p, plat = (a: ArrayLike<number>, q: ArrayLike<number>) => Math.hypot(a[0]! - q[0]!, a[2]! - q[2]!);
  await pause(3000); await v.faire({ k: 'descendre' }); await v.faire({ k: 'deteler', rear: c }); const lieu = (k: number, e = 0): Vec3 => { const x = L[k]!.x + e, z = L[k]!.z; P().chargerSol([x, surfaceY(x, z), z]); return [x, surfaceY(x, z), z]; };
  [u, c].forEach((id, k) => { const p = lieu(k); P().poserConvoi([b.serveur.etat.modules.get(id)!], [{ p: [p[0], p[1] + 0.05, p[2]], q: yawQuat(L[k]!.yaw) }]); });
  const p = lieu(0, 2.5), o = b.serveur.etat.creerObjet('lampe', v.id, { at: 'monde', p, yaw: 0 }, '#2f5d50', 'Essai'); b.placer(v, lieu(0, 6)); await pause(2500); const avant = [ou(u), ou(c)].map((q) => [...q]), noms = [v.voiture().name, v.caravane().name];
  await b.serveur.etat.sauver(); await b.redemarrer(); await v.entrer(); let pic = 0; for (let n = 0; n < 60; n++) { await pause(50); for (const id of [u, c]) pic = Math.max(pic, P().vitesse(id)); }
  [u, c].forEach((id, k) => { const q = ou(id); console.log(k ? 'caravane' : 'fourgon', 'écart', plat(q, avant[k]!).toFixed(2), 'hauteur', (q[1] - avant[k]![1]!).toFixed(2), 'cap', yawOf(P().sim.pose(corps(id)).q).toFixed(2)); expect(plat(q, avant[k]!)).toBeLessThan(3); expect(Math.abs(q[1] - avant[k]![1]!)).toBeLessThan(0.4); }); console.log('vitesse au pire', pic.toFixed(2)); expect(pic).toBeLessThan(1);
  expect([v.voiture().name, v.caravane().name]).toEqual(noms); const i = b.serveur.etat.objets.get(o.id)!; expect(i.loc.at).toBe('monde'); expect(plat(i.loc.at === 'monde' ? i.loc.p : [0, 0, 0], p)).toBeLessThan(2);
  // rien de coincé : on reprend l'objet, on remonte, on démarre et l'on s'en va
  const q = i.loc.at === 'monde' ? i.loc.p : p; b.placer(v, [q[0] + 0.9, q[1], q[2]]); await v.faire({ k: 'prendre', item: o.id }); await v.faire({ k: 'consigne', item: o.id }); b.pres(v, u, [-1.8, 0, 0.6]); await v.faire({ k: 'assoir', module: u, seat: 0 }); const d = [...ou(u)]; let loin = 0;
  for (const g of [1, -1]) for (let n = 0; n < 6; n++) { await v.tenir([0, g, 0, 0, 0, 0], 500); loin = Math.max(loin, plat(ou(u), d)); } console.log('parti de', loin.toFixed(1), 'm'); expect(loin).toBeGreaterThan(3); await v.partir();
}, 120_000);
