/** Un pont élévateur dans chaque garage du continent : même donnée, même identifiant, mêmes règles qu'au garage du départ. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { carcasses, FLATS, garageProche, PONT, PONTS, suiviPonts, actif, nearestRoad, pontMonde } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2579); }, 60_000); afterAll(() => b.fermer());
/** Garage voisin, le plus proche de celui du départ. */
const voisin = () => { const d = PONTS[0]!; for (let r = 4000; r <= 64_000; r *= 2) { const l = actif!.garages(d.x, d.z, r).filter((g) => g.pont.id !== 'garage').sort((p, q) => Math.hypot(p.pont.x - d.x, p.pont.z - d.z) - Math.hypot(q.pont.x - d.x, q.pont.z - d.z)); if (l[0]) return l[0]; } throw new Error('aucun autre garage'); };

test('le pont du bourg voisin entre en service à l’approche, porte, lève, puis se retire', async () => {
  const depart = PONTS.length; expect(PONTS[0]!.id).toBe('garage'); expect(FLATS.some((f) => f.id === 'garage')).toBe(true);
  const g = voisin(); expect(g.pont.id).toMatch(/^pont:-?\d+,-?\d+/); expect(actif!.garages(g.pont.x, g.pont.z, 50)[0]!.pont.id).toBe(g.pont.id);
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), P = b.serveur.partie; await a.faire({ k: 'descendre' }); b.pres(a, u.id, [1.6, 0, -2.3]); await pause(1800); /* le convoi se tasse sur ses ressorts */ await a.faire({ k: 'deteler', rear: c.id });
  b.placer(a, pontMonde(g.pont, PONT.cx - 0.8, 0, PONT.cz)); await jusqua(() => PONTS.some((p) => p.id === g.pont.id), 'pont en service', 5000); expect(PONTS.length).toBe(depart + 1); expect(garageProche([g.pont.x, g.pont.y, g.pont.z]).id).toBe(g.lieu.id);
  P.chargerSol([g.pont.x, g.pont.y, g.pont.z]); b.surPont(u.id, 0, 0, g.pont); await pause(1200); b.fiche(a).mat = 20; b.auBoitier(a, g.pont); await pause(300);
  await a.faire({ k: 'restaurer', module: u.id, slot: 'siege' }); await a.faire({ k: 'pont', pont: g.pont.id, ordre: 'monter' }); await jusqua(() => P.ponts.hauteur(g.pont.id) === PONT.course, 'pont en haut', 15_000); expect(P.sim.pose(P.corps(u.id)!).p[1]).toBeGreaterThan(g.pont.y + 1.7);
  expect(P.ponts.hauteur('garage')).toBe(0); const v = suiviPonts.version; b.placer(a, [PONTS[0]!.x, PONTS[0]!.y, PONTS[0]!.z + 12]); await pause(1500); expect(PONTS.some((p) => p.id === g.pont.id)).toBe(true); expect(suiviPonts.version).toBe(v); // levé et chargé : il reste
  b.auBoitier(a, g.pont); await pause(400); await a.faire({ k: 'pont', pont: g.pont.id, ordre: 'baisser' }); await jusqua(() => P.ponts.hauteur(g.pont.id) === 0, 'pont en bas', 15_000); await a.partir();
}, 90_000);

test('dépannage demandé dans la casse : le convoi ressort sur la route, attelé et entier', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie, u = a.voiture(), G = PONTS[0]!, l = carcasses(G.x, G.z).filter((e) => e.id.startsWith('epave:')), m = l.reduce((s, e) => [s[0]! + e.x / l.length, s[1]! + e.z / l.length], [0, 0]), c = b.serveur.etat.convoi(u.id); await pause(600); await a.faire({ k: 'assoir', module: u.id, seat: 0 }).catch(() => null);
  const q = P.sim.pose(P.corps(u.id)!).q; P.poserConvoi(c, c.map((_, k) => ({ p: [m[0]!, G.y + 0.3, m[1]! + k * 5.31] as [number, number, number], q }))); const S = P.sessions.get(a.id)!; if (!S.siege) b.pres(a, u.id, [1.6, 0, 0]); await pause(300); const de = P.sim.pose(P.corps(u.id)!).p, r = await a.faire({ k: 'degager' }); expect(r.why).toMatch(/sur la route/); await pause(1500);
  const p = P.sim.pose(P.corps(u.id)!).p, n = nearestRoad(p[0], p[2], 30)!; expect(n.dist).toBeLessThan(n.road.half + 1); expect(Math.hypot(p[0] - de[0], p[2] - de[2])).toBeGreaterThan(8); expect(l.every((e) => Math.hypot(e.x - p[0], e.z - p[2]) > 6)).toBe(true); expect(b.serveur.etat.convoi(u.id).length).toBe(c.length); await a.tenir([0, 1, 0, 0, 0, 0], 2500); const f = P.sim.pose(P.corps(u.id)!).p; if (S.siege) expect(Math.hypot(f[0] - p[0], f[2] - p[2])).toBeGreaterThan(4); await a.partir();
}, 60_000);

test('les carcasses de la cour se fouillent à pied : de quoi payer un gros moteur', async () => {
  const a = await Voyageur.arriver(b.port), f = b.fiche(a); await a.faire({ k: 'descendre' }); const g = FLATS.find((q) => q.id === 'garage')!, l = carcasses(g.x, g.z); expect(l.length).toBeGreaterThanOrEqual(3); expect((await a.envoyer({ k: 'fouiller', spot: 'epave-1' })).ok).toBe(false);
  b.placer(a, [PONTS[0]!.x, PONTS[0]!.y, PONTS[0]!.z]); let faits = 0; const avant = f.mat;
  for (const e of l) { b.placer(a, [e.x + Math.cos(e.yaw) * (e.larg / 2 + 0.7), e.y, e.z - Math.sin(e.yaw) * (e.larg / 2 + 0.7)]); const r = await a.envoyer({ k: 'fouiller', spot: e.id }); if (r.ok) { faits++; expect((await a.envoyer({ k: 'fouiller', spot: e.id })).why).toMatch(/Déjà fouillée/); } else console.log(e.id, r.why); await pause(200); const i = b.serveur.etat.tenu(a.id); if (i) b.serveur.partie.deplacer(i, { at: 'consigne', player: a.id }); }
  { const t = l.find((e) => e.id.startsWith('tas:voiture_bachee'))!; expect(f.fouilles[t.id], 'bâche soulevée').toBeGreaterThan(0); expect((await a.envoyer({ k: 'fouiller', spot: 'tas:benne:ailleurs:0' })).ok).toBe(false); }
  console.log(`${l.length} carcasses près du garage, ${faits} fouillées, ${f.mat - avant} matériaux`); expect(faits).toBeGreaterThanOrEqual(3); expect(f.mat - avant).toBeGreaterThanOrEqual(faits * 3); await a.partir();
}, 60_000);
