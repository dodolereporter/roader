/** Un pont redessiné par-dessus une ancienne partie : attelage et meuble garés là où passe maintenant une pile, un chevêtre ou un parapet. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { yawQuat } from '@roader/physics';
import { actif, nearestRoad, niveauEau } from '@roader/world';
import type { Vec3 } from '@roader/content';
import { enLigne } from '../apps/server/src/lieux.ts';
import { placeProche } from '../apps/server/src/proche.ts';
import { appuisDe, axeDe, solidesBeton, type MondeGen, type Ouvrage } from '../packages/world/src/gen/index.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2596); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat, ecart = (a: Vec3, c: Vec3) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);

test.each([['pile', 0, 40], ['culée', 1, 40], ['pile de viaduc, à 35 m sous la seule route du coin', 'ouvrage:route:114,-51,0:beton:1792', 600]] as const)('attelage dans une %s, meuble dans une autre, objet sur le trottoir : tout ressort libre et rien ne se perd', async (lieu, rang, loin) => {
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), g = actif!.gen as MondeGen, { ox, oz } = actif!; await a.faire({ k: 'descendre' });
  const L: Ouvrage[] = []; for (const k of g.cantonsDans(ox - 9000, oz - 9000, ox + 9000, oz + 9000)) for (const q of g.ouvrages(k.i, k.j)) if (q.genre === 'superieur' && q.piles.length > 1 && !L.some((e) => e.id === q.id)) L.push(q); const o = typeof rang === 'number' ? L[rang] : g.cantonsDans(ox + 50_000, oz + 28_000, ox + 54_000, oz + 33_000).flatMap((k) => g.ouvrages(k.i, k.j)).find((q) => q.id === rang); expect(o, 'un passage supérieur').toBeTruthy();
  const A = axeDe(o!), S = solidesBeton(o!), pied = (i: number): Vec3 => { const p = o!.piles[i]!, l = S.filter((s) => s.hy > 1.2 && Math.hypot(s.x - p.x, s.z - p.z) < 4).sort((q, r) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z))[0]!; return [l.x - ox, g.ground(l.x, l.z).y + 0.05, l.z - oz]; };
  // au nu de la culée, à moitié dans le mur, sur le talus sous le tablier
  const culee = (i: number): Vec3 => { const Q = appuisDe(o!, A).filter((q) => q.pile < 0), q = Q[i ? Q.length - 1 : 0]!, e = A.en(q.s + (i ? -1 : 1) * q.e); return [e.x - ox, g.ground(e.x, e.z).y + 0.05, e.z - oz]; }, place = lieu === 'culée' ? culee : pied;
  const p0 = place(0), p1 = place(1), m = A.en(A.long > 150 ? A.s(o!.piles[0]!.x, o!.piles[0]!.z) /* sur un long pont, l'objet reste près de l'attelage : sa tuile doit se charger */ : A.long / 2), t: Vec3 = [m.x + m.tz * (o!.largeur / 2 - 0.7) - ox, m.y + 0.02, m.z - m.tx * (o!.largeur / 2 - 0.7) - oz], yaw = Math.atan2(m.tx, m.tz), n = E().objets.size;
  const o1 = E().creerObjet('banquette', a.id, { at: 'monde', p: p1, yaw }, '#888888', 'Essai'), o2 = E().creerObjet('lampe', a.id, { at: 'monde', p: t, yaw }, '#888888', 'Essai'), poses = enLigne({ p: p0, q: yawQuat(yaw) }, P().gabarits(E().convoi(u.id)));
  await a.partir(); await pause(300); { const p = P(), s = [...p.sessions.values()].find((q) => q.f.id === a.id); if (s) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id), 'siège libéré'); for (const k of p.convoisActifs()) if (k.some((q) => q.e.owner === a.id)) p.ranger(k); }
  E().convoi(u.id).forEach((q, i) => { const w = poses[i]!.p; w[1] = Math.max(w[1], g.ground(w[0] + ox, w[2] + oz).y + 0.05); /* à flanc de vallon, chacun sur son sol : enterré, il relèverait de « passé sous la carte » */ q.e.pose = poses[i]!; E().sale('modules', q.e.id); }); const f = E().joueurs.get(a.id)!; f.position = { s: { p: [p0[0] + 5, p0[1], p0[2] + 5], vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [p0[0] + 5, p0[1], p0[2] + 5], cap: 0 }; E().sale('joueurs', a.id); await E().sauver();
  await b.redemarrer(); await a.entrer(); await jusqua(() => ecart(P().sim.pose(P().corps(u.id)!).p, p0) > 1 && P().degagement.faits.filter((q) => q.quoi === 'objet').length >= 2, 'dégagement', 25_000).catch(() => null); await pause(1500);
  const F = P().degagement.faits; console.log(o!.id, F.map((q) => `${q.quoi} ${ecart(q.de, q.vers).toFixed(1)} m (${(q.vers[1] - q.de[1]).toFixed(1)} en hauteur)`).join(', '));
  // au plus près, au sec, hors de la chaussée : jamais renvoyé à une aire lointaine, que ce soit le dégagement ou la ronde des départs qui l'ait rangé
  const v = P().sim.pose(P().corps(u.id)!).p, w = nearestRoad(v[0], v[2], 30), eau = niveauEau(v[0], v[2]); console.log(`convoi à ${ecart(v, p0).toFixed(1)} m`); expect(ecart(v, p0)).toBeLessThan(loin); if (w && Math.abs(w.sample.y - v[1]) < 3) expect(w.dist).toBeGreaterThan(w.road.half); if (eau !== null) expect(eau).toBeLessThan(v[1]);
  // déplacé loin, son propriétaire le lit dans son carnet, avec la distance et l'endroit
  const dits = vi.spyOn(P(), 'info'); /* à pied, au-delà de 50 m : le GPS y mène */
  (P().degagement as unknown as { annoncer(m: unknown[], de: Vec3, vers: Vec3): void }).annoncer(E().convoi(u.id), [v[0] + 90, v[1], v[2]], v); expect(E().joueurs.get(a.id)!.journal.some((q) => /Votre convoi était pris dans le décor\. Il a été déplacé de 90 m\. .{4,}/.test(q.text))).toBe(true);
  expect(dits).toHaveBeenCalledWith(a.id, expect.stringContaining('90 m'), undefined, { nom: 'Votre convoi', p: [v[0], v[2]] }); dits.mockRestore();
  expect(E().objets.size).toBe(n + 2); expect(E().modules.get(c.id)!.e.tow).toBe(u.id); const D = P() as unknown as { degagement: { pris(m: unknown, q: unknown): boolean } }; for (const id of [u.id, c.id]) { const q = P().corps(id)!; expect(D.degagement.pris(q, P().sim.pose(q)), id).toBe(false); }
  for (const i of [o1, o2]) { const l = E().objets.get(i.id)!.loc; expect(l.at).toBe('monde'); expect(F.some((q) => q.id === i.id), i.def + ' dégagé').toBe(true); expect(ecart((l as { p: Vec3 }).p, i === o1 ? p1 : t)).toBeLessThan(12); }
  // un sol qui tarde n'est pas un refus : la place trouvée est la même, dix-huit secondes plus tard
  if (lieu === 'pile') { const Q = P() as unknown as { pret(p: Vec3): boolean; sol(p: Vec3, h?: number, b?: number): number | null }, { pret, sol } = Q, chercher = async (retard: number) => { const t0 = Date.now(), tard = () => Date.now() - t0 < retard; Q.pret = (p) => !tard() && pret.call(Q, p); Q.sol = (...x) => (tard() ? null : sol.apply(Q, x)); const it = placeProche(P(), E().convoi(u.id), poses); let r = it.next(); while (!r.done) { if (r.value) await pause(15); r = it.next(); } return r.value.map((q) => q.p.map((v) => +v.toFixed(1))); };
    const tot = await chercher(0), tard = await chercher(18_000); Q.pret = pret; Q.sol = sol; expect(tard).toEqual(tot); }
}, 120_000);
