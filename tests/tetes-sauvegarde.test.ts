/** Entrées de tunnel reculées : ce qu'une ancienne partie avait laissé sur l'ancien relief s'y retrouve posé, ni sous terre ni en l'air ; et la route partagée se lit pareil des deux côtés d'une limite. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { itemSize, type Vec3 } from '@roader/content';
import { yawQuat } from '@roader/physics';
import { actif, nearestRoad } from '@roader/world';
import { galeries, Index, solCanton, type MondeGen } from '../packages/world/src/gen/index.ts';
import { enLigne } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const CAS = [[103, -56], [100, -49], [111, -65], [102, -66], [100, -68], [110, -44], [-141, -129], [-24, -140], [57, 157]] as const;
let b: Banc; beforeAll(async () => { b = await banc(2642); }, 60_000); afterAll(() => b.fermer());
/** Autour des têtes reculées d'un canton : points où le relief a le plus baissé, et le plus monté ; `y` : l'ancien. Hors chaussée et hors solide. */
function bouges(i: number, j: number) {
  const M = actif!, m = M.gen as MondeGen, c = m.canton(i, j), r = c.routes.find((q) => q.recule)!, [a, e, d] = r.id.slice(6).split(',').map(Number) as [number, number, 0 | 1], o = m.R.arete(a, e, d)!.r, ix = new Index(c.T.bb); for (const q of c.routes) ix.ajouter(q === r ? o : q);
  const vieux = { T: c.T, plats: c.plats, index: ix }, L: { x: number; z: number; y: number; e: number }[] = []; for (const [k, q] of r.samples.entries()) if (q.tunnel !== o.samples[k]!.tunnel) for (let x = -24; x <= 24; x += 3) for (let z = -24; z <= 24; z += 3) { const X = q.x + x, Z = q.z + z; if (c.index.bord(X, Z, 1.5) || m.eau(X, Z)?.dist! < 3) continue; const y = solCanton(vieux, X, Z).y; L.push({ x: X - M.ox, z: Z - M.oz, y, e: solCanton(c, X, Z).y - y }); }
  L.sort((p, q) => p.e - q.e); return { bas: L[0]!, haut: L[L.length - 1]!, L };
}

it('nearestRoad dit la même chose quel que soit le côté lu d’abord', () => {
  const M = actif!, m = M.gen as MondeGen, r = m.canton(103, -56).routes.find((q) => q.recule)!, k = galeries(r)[0]!.de, loin = r.samples.findIndex((q) => m.cantonEn(q.x, q.z).id === '104,-56'), lire = (n: number) => nearestRoad(r.samples[n]!.x - M.ox, r.samples[n]!.z - M.oz, 6)!; expect(loin).toBeGreaterThan(0);
  const voisin = () => { const q = lire(loin + 20); expect(q.road.id).toBe(r.id); return q; }; voisin(); for (let n = k - 6; n <= k + 6; n++) expect(lire(n).sample.tunnel, `échantillon ${n}`).toBe(n >= k); voisin(); for (let n = k - 6; n <= k + 6; n++) expect(lire(n).sample.tunnel, `échantillon ${n}, relu`).toBe(n >= k);
});

it('deux cantons ne reculent jamais la même route', () => {
  const m = actif!.gen as MondeGen, vus = new Map<string, string>(), doubles: string[] = []; for (const [i, j] of CAS) for (const [a, e] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const r of m.canton(i + a, j + e).routes) if (r.recule) { const c = `${i + a},${j + e}`, v = vus.get(r.id); if (v && v !== c) doubles.push(`${r.id} : ${v} et ${c}`); vus.set(r.id, c); } expect(vus.size).toBe(CAS.length); expect(doubles).toEqual([]);
}, 120_000);

it('une partie d’avant : objets, convoi et joueur se retrouvent posés sur le nouveau relief', async () => {
  const a = await Voyageur.arriver(b.port), P = () => b.serveur.partie, E = () => b.serveur.etat, u = a.voiture(), c = a.caravane(); await a.faire({ k: 'descendre' });
  const L: { id: string; nom: string; x: number; z: number; e: number }[] = []; for (const [i, j] of CAS) { const q = bouges(i, j); expect(q.bas.e).toBeLessThan(-2); for (const [n, s] of [['bas', q.bas], ['haut', q.haut]] as const) L.push({ id: E().creerObjet('lampe', a.id, { at: 'monde', p: [s.x, s.y + 0.01, s.z], yaw: 0.3 }, '#888888', 'Essai').id, nom: `${i},${j} ${n}`, x: s.x, z: s.z, e: s.e }); }
  const n = E().objets.size, vide = bouges(103, -56).L.filter((q) => q.e < -3), v = vide[0]!, w = vide[Math.floor(vide.length / 2)]!, poses = enLigne({ p: [v.x, v.y + 0.1, v.z], q: yawQuat(0.4) }, P().gabarits(E().convoi(u.id)));
  await a.partir(); await pause(300); { const s = [...P().sessions.values()].find((q) => q.f.id === a.id); if (s) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id), 'place libérée'); for (const k of P().convoisActifs()) if (k.some((m) => m.e.owner === a.id)) P().ranger(k); }
  E().convoi(u.id).forEach((m, i) => { m.e.pose = poses[i]!; E().sale('modules', m.e.id); }); const f = E().joueurs.get(a.id)!, la: Vec3 = [w.x, w.y, w.z]; f.position = { s: { p: la, vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [...la], cap: 0 }; E().sale('joueurs', a.id); await E().sauver();
  await b.redemarrer(); await a.entrer(); await jusqua(() => !!P().corps(u.id), 'convoi présent', 15_000); /* attendre le fait, pas une durée : sur une machine chargée, 4 s ne suffisaient pas */ await jusqua(() => P().degagement.faits.some((q) => q.id === u.id), 'convoi dégagé', 30_000); await pause(1500);
  const sol = (x: number, y: number, z: number) => { const h = P().sim.rayon([x, y + 0.4, z], [0, -1, 0], 60); return h ? y + 0.4 - h.t : NaN; }, fautes: string[] = [], rendus: string[] = [];
  const s = () => P().sessions.get(a.id)!, pj = P().posMonde(s()); if (!(Math.abs(pj[1] - sol(...pj)) < 0.5)) fautes.push(`joueur à ${(pj[1] - sol(...pj)).toFixed(1)} m du sol`);
  for (const id of [u.id, c.id]) { const q = P().sim.pose(P().corps(id)!), y = sol(q.p[0] + 3, q.p[1] + 1, q.p[2]); if (!(q.p[1] - actif!.surfaceY(q.p[0], q.p[2]) < 1.6 && q.p[1] - actif!.surfaceY(q.p[0], q.p[2]) > -0.6)) fautes.push(`${id} à ${(q.p[1] - actif!.surfaceY(q.p[0], q.p[2])).toFixed(1)} m du sol (${y.toFixed(1)})`); }
  for (const o of L) { P().chargerSol([o.x, 0, o.z]); P().mettreAPied(s(), P().placeSure([o.x + 6, actif!.surfaceY(o.x + 6, o.z), o.z])); await jusqua(() => P().degagement.faits.some((q) => q.id === o.id), o.nom, 15_000).catch(() => null); await pause(300); const i = E().objets.get(o.id); /* aucun point accessible alentour : rendu à son propriétaire, en consigne */ if (i?.loc.at === 'consigne') { rendus.push(o.nom); continue; } if (!i || i.loc.at !== 'monde') { fautes.push(`${o.nom} : ${i ? i.loc.at : 'perdu'}`); continue; } const [x, y, z] = i.loc.p, h = y - sol(x, y, z); if (y < actif!.surfaceY(x, z) - 0.6) fautes.push(`${o.nom} sous la colline de ${(actif!.surfaceY(x, z) - y).toFixed(1)} m`); if (!(h > -0.15 && h < 0.35)) fautes.push(`${o.nom} (relief ${o.e.toFixed(1)}) à ${h.toFixed(2)} m du sol`); }
  console.log(P().degagement.faits.map((q) => `${q.quoi} ${(q.vers[1] - q.de[1]).toFixed(1)}`).join(', ')); console.log('rendus en consigne', rendus); expect(rendus.length).toBeLessThan(4); expect(E().objets.size).toBe(n); expect(E().modules.get(c.id)!.e.tow).toBe(u.id); expect(fautes).toEqual([]);
  // un convoi ramené loin de sa place : son propriétaire le lit dans son carnet, avec la distance et l'endroit
  const loin = P().degagement.faits.find((q) => q.quoi === 'convoi' && Math.hypot(q.vers[0] - q.de[0], q.vers[2] - q.de[2]) > 30); process.stderr.write(E().joueurs.get(a.id)!.journal.filter((q) => /convoi/.test(q.text)).map((q) => q.text).join(' | ') + '\n'); expect(loin, 'un convoi ramené loin').toBeTruthy(); expect(E().joueurs.get(a.id)!.journal.some((q) => /Votre convoi était pris dans le décor\. Il a été déplacé de \d+ m\. .{4,}/.test(q.text))).toBe(true);
  await a.partir(); await P().autosave();
}, 170_000);

it('une pile descend d’un bloc, une pile bien posée ne bouge pas, rien ne part au dépôt, et le second démarrage ne touche plus à rien', async () => {
  const a = await Voyageur.arriver(b.port), P = () => b.serveur.partie, E = () => b.serveur.etat; await a.faire({ k: 'descendre' }); const Q = bouges(103, -56).L, libre = (q: { x: number; z: number }) => nearestRoad(q.x, q.z, 14) === null, air = Q.filter((q) => q.e < -3 && libre(q))[0] ?? Q.filter((q) => q.e < -3)[0]!;
  let h = 0; const poser = (x: number, y: number, z: number): [string, string] => { const s = E().creerObjet('caisse_bois', a.id, { at: 'monde', p: [x, y, z], yaw: 0 }, '#888888', 'Essai'); h = itemSize(s)[1]; return [s.id, E().creerObjet('lampe', a.id, { at: 'monde', p: [x, y + h, z], yaw: 0 }, '#888888', 'Essai').id]; }, ou = (id: string) => { const l = E().objets.get(id)!.loc; return l.at === 'monde' ? l.p : null; };
  P().mettreAPied(P().sessions.get(a.id)!, P().placeSure([air.x + 5, actif!.surfaceY(air.x + 5, air.z), air.z])); await pause(1500); const sol = [...Array(48)].map((_, k) => { const r = 45 + (k >> 4) * 12, x = air.x + Math.cos(k * 0.3927) * r, z = air.z + Math.sin(k * 0.3927) * r, u = actif!.surfaceY(x, z), v = P().sim.rayon([x, u + 1.2, z], [0, -1, 0], 3); return { x, z, u, y: v ? u + 1.2 - v.t : NaN }; }).find((q) => Math.abs(q.y - q.u) < 0.15 && libre(q))!; expect(sol, 'un sol qui n’a pas bougé').toBeTruthy();
  const vol = poser(air.x, air.y + 0.01, air.z), pose = poser(sol.x, sol.y + 0.01, sol.z), avant = pose.map((id) => [...ou(id)!]);
  // une charge de mission, à personne, sans point libre : elle reste dans les parages
  const fret = E().creerObjet('lampe', null, { at: 'monde', p: [air.x, air.y, air.z], yaw: 0 }, '#888888', 'Essai'); (P().degagement as unknown as { ranger(i: unknown, n: number): void }).ranger(fret, 0); expect(fret.loc.at).toBe('monde'); expect(Math.hypot(ou(fret.id)![0] - air.x, ou(fret.id)![2] - air.z)).toBeLessThan(400);
  await E().sauver(); const passer = async () => { await b.redemarrer(); await a.entrer(); P().chargerSol([air.x, 0, air.z]); P().mettreAPied(P().sessions.get(a.id)!, P().placeSure([air.x + 5, actif!.surfaceY(air.x + 5, air.z), air.z])); await pause(2000); const D = P().degagement as unknown as { attente: Map<string, unknown>; objets: Map<string, unknown> }, k = `${Math.floor(air.x / 256)},${Math.floor(air.z / 256)}`; await jusqua(() => !D.objets.has(k) && !D.attente.size, 'contrôle passé', 30_000); await pause(600); };
  await passer(); const t = ou(vol[0])!, l = ou(vol[1])!; expect(t, 'la table est restée au monde').toBeTruthy(); expect(t[1]).toBeLessThan(air.y - 1.5); expect(l[1] - t[1], 'la lampe est toujours sur la table').toBeCloseTo(h, 2); expect(Math.hypot(l[0] - t[0], l[2] - t[2])).toBeLessThan(0.02); expect(P().degagement.faits.filter((q) => q.id === vol[1]), 'pas traitée une seconde fois').toEqual([]); expect(pose.map((id) => [...ou(id)!])).toEqual(avant);
  const carnet = E().joueurs.get(a.id)!.journal.length, places = [...vol, ...pose, fret.id].map((id) => [...ou(id)!]); await E().sauver(); await passer(); expect(P().degagement.faits.filter((q) => [...vol, ...pose, fret.id].includes(q.id))).toEqual([]); expect([...vol, ...pose, fret.id].map((id) => [...ou(id)!])).toEqual(places); expect(E().joueurs.get(a.id)!.journal.length).toBe(carnet);
  // convoi déplacé pendant une absence : le mot attend le retour
  const u = a.voiture().id; await a.partir(); await jusqua(() => !P().present(a.id), 'parti'); (P().degagement as unknown as { annoncer(m: unknown[], de: Vec3, vers: Vec3): void }).annoncer(E().convoi(u), [0, 0, 0], [500, 0, 0]); await E().sauver(); await b.redemarrer(); await a.entrer(); await pause(300); expect(E().joueurs.get(a.id)!.journal.some((q) => /^Pendant votre absence : Votre convoi était pris dans le décor\. Il a été déplacé de 500 m/.test(q.text))).toBe(true); await a.partir();
}, 120_000);
