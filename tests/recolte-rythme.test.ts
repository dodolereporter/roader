/** Rythme de la récolte sur les vraies routes : ce qu'on croise, en combien de temps, et le premier outil amélioré. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { ajouterLot, DUREE_GESTE, GISEMENT, poidsLot, RECETTES, RECOLTABLES, SAC_KG, tient, type Lot, type NiveauOutil } from '@roader/content';
import { actif, annonces, FLATS, gisements, lieuAutour, traceTrajet, type Gisement } from '@roader/world';

type Point = [number, number, number];
const G = FLATS.find((f) => f.id === 'garage')!, VITESSE = 13, /** fouille des épaves dans equilibre.test.ts : 4,5 matériaux en une minute et demie */ EPAVES = 4.5 / 1.5 * 60;
/** Gisements visibles depuis la route, dans l'ordre où l'on passe devant, et durée du trajet. */
function enChemin(p: Point[], vus: Set<string>) {
  const o: Gisement[] = []; let d = 0;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!; d += Math.hypot(b[0] - a[0], b[2] - a[2]); for (const g of gisements(b[0], b[2], 45)) if (!vus.has(g.id)) { vus.add(g.id); o.push(g); } }
  return { o, s: d / VITESSE };
}
/** Trajet du continent ramené en coordonnées locales, un point tous les 25 m au plus. */
function resserrer(T: readonly (readonly number[])[]): Point[] {
  const { ox, oz } = actif!, L: Point[] = [];
  for (const q of T) { const x = q[0]! - ox, z = q[1]! - oz, a = L.at(-1); if (!a) { L.push([x, 0, z]); continue; } const n = Math.ceil(Math.hypot(x - a[0], z - a[2]) / 25); for (let i = 1; i <= n; i++) L.push([a[0] + (x - a[0]) * i / n, 0, a[2] + (z - a[2]) * i / n]); }
  return L;
}
test('une grappe toutes les quelques minutes, un outil amélioré avant trois quarts d’heure, rien d’écrasant', () => {
  const chez = lieuAutour([G.x, G.y, G.z], 60)!, vus = new Set(gisements(G.x, G.z, 320).map((g) => g.id)), grappes: Gisement[] = [], rencontres: Gisement[] = [], but = new Set([chez.id]); let route = 0, ici = chez;
  for (let k = 0; k < 6; k++) {
    const o = annonces(ici, k).find((q) => q.genre !== 'remorque' && !but.has(q.vers.id)); if (!o) break; but.add(o.vers.id);
    const T = traceTrajet(ici.p, o.vers.p); if (!T) continue; const r = enChemin(resserrer(T), vus); route += r.s; for (const g of r.o) { if (!grappes.some((q) => Math.hypot(q.x - g.x, q.z - g.z) < 150)) grappes.push(g); rencontres.push(g); } ici = lieuAutour(o.vers.p, 30) ?? o.vers;
  }
  const min = route / 60 / Math.max(1, grappes.length);
  // tout récolter à pied autour du garage, puis ce qui se voit du chemin, jusqu'à la trousse d'atelier
  const faut: Lot = RECETTES.trousse.de; let t = 6 * 60 /* arriver et fouiller l'épave */, stock: Lot = {}, sac: Lot = {}, outil: NiveauOutil = 1, quand = 0, gestes = 0;
  const cueillir = (g: Gisement) => {
    const F = GISEMENT[g.genre], lot: Lot = { [F.matiere]: Math.round((F.gain[0] + F.gain[1]) / 2) }; if (F.outil > outil) return; t += 35;
    for (let c = 0; c < F.charges; c++) { if (!poidsLot(tient(sac, lot, SAC_KG))) { stock = ajouterLot(stock, sac); sac = {}; t += 30; } sac = ajouterLot(sac, tient(sac, lot, SAC_KG)); t += DUREE_GESTE[F.geste][outil] / 1000 + 1.5; gestes++; }
    if (!quand && RECOLTABLES.every((m) => (stock[m] ?? 0) + (sac[m] ?? 0) >= (faut[m] ?? 0))) { quand = t; outil = 2; }
  };
  for (const g of gisements(G.x, G.z, 320)) cueillir(g); for (const g of rencontres) cueillir(g); t += route; stock = ajouterLot(stock, sac);
  const mat = Math.floor((stock.ferraille ?? 0) / 4) * 2 + Math.floor((stock.bois ?? 0) / 5) * 2, heure = mat / (t / 3600);
  console.log(`RYTHME ${(route / 60).toFixed(0)} min de route, ${grappes.length} grappes, ${rencontres.length} gisements : une toutes les ${min.toFixed(1)} min`);
  console.log(`RYTHME trousse d’atelier à ${(quand / 60).toFixed(0)} min hors route ; ${gestes} gestes, ${JSON.stringify(stock)}, ${mat} matériaux en ${(t / 60).toFixed(0)} min, ${heure.toFixed(0)} par heure`);
  expect(min).toBeGreaterThan(1.5); expect(min).toBeLessThan(6); expect(quand).toBeGreaterThan(0); expect(quand).toBeLessThan(45 * 60); expect(heure).toBeLessThan(EPAVES * 0.75); // la récolte complète la fouille, elle ne la remplace pas
}, 120_000);
