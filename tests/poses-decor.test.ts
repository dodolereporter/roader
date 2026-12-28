/** Une mise à jour pose du décor là où un joueur avait déjà ses affaires : le décor s'efface, rien de ce qu'il a posé ne bouge. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; delete process.env.RECOLTE; });
import { itemSize, prenable, type ItemKey, type Vec3 } from '@roader/content';
import { actif } from '@roader/world';
import { cleDecor, centreDecor } from '../packages/world/src/decor-pris.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2597); }, 60_000); afterAll(() => b.fermer());
const ecart = (a: readonly number[], c: readonly number[]) => Math.hypot(a[0]! - c[0]!, a[1]! - c[1]!, a[2]! - c[2]!);

test('le décor change dessous : après redémarrage, tout est au même endroit à un centimètre, et le décor a cédé', async () => {
  const a = await Voyageur.arriver(b.port), E = () => b.serveur.etat, P = () => b.serveur.partie, g = actif!.gen as MondeGen, { ox, oz } = actif!, S = habillageDe(g), D = g.premiereSoiree().arrivee.aire;
  // des tonneaux et des caisses pleins, posés au sol, loin les uns des autres : autant de places où une ancienne partie aurait pu avoir un meuble
  const pris: { k: string; p: Vec3; yaw: number }[] = []; for (const e of S.autour(D.x, D.z, 700)) if (pris.length < 4) for (const o of S.lieu(e.id)?.objets ?? []) { if (o.src !== 'habillage' || !o.solide || !/^(tonneau|bac_bois|servante|palettes_pile)$/.test(o.cle) || !prenable(o.cle)) continue; const c = centreDecor(o)!, p: Vec3 = [c[0] - ox, c[1], c[2] - oz]; if (Math.abs(g.ground(c[0], c[2]).y - c[1]) > 0.08 || pris.some((q) => ecart(q.p, p) < 14)) continue; pris.push({ k: cleDecor(o, ox, oz)!, p: [p[0], p[1] + 0.02, p[2]], yaw: o.yaw }); if (pris.length === 4) break; }
  expect(pris.length).toBe(4); const pose = (def: string, owner: string | null, p: Vec3, yaw: number, loc?: object) => E().creerObjet(def as ItemKey, owner as string, (loc ?? { at: 'monde', p, yaw }) as never, '#888888', 'Essai');
  const [A, B, C, T] = pris as [typeof pris[0], typeof pris[0], typeof pris[0], typeof pris[0]], seul = pose('banquette', a.id, A.p, A.yaw), table = pose('table', a.id, B.p, B.yaw), h = itemSize(table)[1], tasse = pose('tasse', a.id, [B.p[0], B.p[1] + h + 0.005, B.p[2]], B.yaw), commode = pose('commode', a.id, C.p, C.yaw), dedans = pose('tasse', a.id, C.p, 0, { at: 'meuble', meuble: commode.id, rang: 0 }), trouve = pose('banquette', a.id, T.p, T.yaw); trouve.owner = null;
  const miens = [seul, table, tasse, commode].map((i) => ({ id: i.id, p: [...(i.loc as { p: Vec3 }).p] as Vec3 })); await a.faire({ k: 'descendre' }).catch(() => null); await a.partir(); await E().sauver(); await b.redemarrer(); await a.entrer();
  for (const q of pris) { b.placer(a, [q.p[0] + 3, q.p[1] + 0.3, q.p[2]]); await pause(4500); }
  const carnet = E().joueurs.get(a.id)!.journal.filter((j) => j.key.startsWith('degage-')); console.log(P().degagement.faits.map((f) => `${f.quoi} ${ecart(f.de, f.vers).toFixed(2)} m`).join(', ') || 'rien de déplacé');
  for (const m of miens) { const l = E().objets.get(m.id)!.loc; expect(l.at).toBe('monde'); expect(ecart((l as { p: Vec3 }).p, m.p), E().objets.get(m.id)!.def).toBeLessThan(0.01); } expect(E().objets.get(dedans.id)!.loc).toMatchObject({ at: 'meuble', meuble: commode.id }); expect(carnet).toEqual([]);
  const F = P().decor.effaces; for (const q of [A, B, C]) expect(F.has(q.k), q.k.split('@')[0]).toBe(true); expect(F.has(T.k), 'une trouvaille ne fait rien céder').toBe(false);
  await jusqua(() => a.evs.some((e) => e.k === 'retires' && e.la && e.l.includes(A.k)), 'le joueur ne voit plus ce décor'); expect(E().decor).toEqual({});
}, 120_000);

test('dans un mur, il en sort par le plus court, et son carnet le dit au-delà de trente centimètres', async () => {
  const a = await Voyageur.arriver(b.port), E = () => b.serveur.etat, P = () => b.serveur.partie, g = actif!.gen as MondeGen, D = g.premiereSoiree().arrivee.aire, T = 256, M: { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number }[] = [], X = D.x - actif!.ox, Z = D.z - actif!.oz;
  for (let i = Math.floor((X - 400) / T); i <= Math.floor((X + 400) / T); i++) for (let j = Math.floor((Z - 400) / T); j <= Math.floor((Z + 400) / T); j++) { const s = actif!.tuile(i, j, true)!.solides; for (let e = 0; e < s.length; e += 7) if (s[e + 5]! > 1.2 && Math.max(s[e + 4]!, s[e + 6]!) > 2.5 && Math.min(s[e + 4]!, s[e + 6]!) < 0.2) M.push({ x: s[e]! + i * T, y: s[e + 1]!, z: s[e + 2]! + j * T, yaw: s[e + 3]!, hx: s[e + 4]!, hy: s[e + 5]!, hz: s[e + 6]! }); }
  const m = M[0]!; expect(m, 'un mur').toBeTruthy(); const p: Vec3 = [m.x, m.y - m.hy + 0.05, m.z], o = E().creerObjet('lampe' as ItemKey, a.id, { at: 'monde', p, yaw: m.yaw }, '#888888', 'Essai'), L = itemSize(o), mince = Math.min(m.hx, m.hz); await a.faire({ k: 'descendre' }).catch(() => null); await a.partir(); await E().sauver(); await b.redemarrer(); await a.entrer(); b.placer(a, [m.x + 3, p[1] + 1, m.z + 3]);
  await jusqua(() => P().degagement.faits.some((f) => f.id === o.id), 'dégagé', 15_000); const f = P().degagement.faits.find((q) => q.id === o.id)!, d = Math.hypot(f.vers[0] - f.de[0], f.vers[2] - f.de[2]); console.log(`mur de ${(mince * 200).toFixed(0)} cm : poussé de ${d.toFixed(2)} m`); expect(d).toBeLessThan(mince + Math.max(L[0], L[2]) / 2 + 0.35);
  expect(E().joueurs.get(a.id)!.journal.some((j) => j.key.startsWith('degage-' + o.id))).toBe(ecart(f.de, f.vers) > 0.3);
}, 90_000);
