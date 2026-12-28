/** « Me dégager » : droit sur la chaussée la plus proche, dans le bon sens, 40 m libres devant, sans abîmer la charge. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Pose, Vec3 } from '@roader/content';
import { yawOf, yawQuat } from '@roader/physics';
import { FLATS, nearestRoad, surfaceY, treesIn } from '@roader/world';
import { chevauche, emprise, murs, type Emprise } from '../apps/server/src/lieux.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2586); }, 60_000); afterAll(() => b.fermer());
const G = () => FLATS.find((f) => f.id === 'garage')!, ecart = (a: number, c: number) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)));
/** Ce que le conducteur a dans l'axe, jusqu'à `long` mètres. */
function devant(q: Pose, long: number, spec: Parameters<typeof emprise>[1]): string | null {
  const y = yawOf(q.q), arbres: Emprise[] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const t of treesIn(Math.floor(q.p[0] / 128) + a, Math.floor(q.p[2] / 128) + c)) if (t.kind !== 2) arbres.push({ x: t.x, z: t.z, hx: 0.3, hz: 0.3, yaw: 0 });
  for (let d = spec.len / 2; d < spec.len / 2 + long; d += 2) { const e: Emprise = { x: q.p[0] + Math.sin(y) * d, z: q.p[2] + Math.cos(y) * d, hx: spec.wid / 2, hz: 1, yaw: y }; if (arbres.some((t) => chevauche(e, t))) return `arbre à ${d} m`; if (murs(e.x, e.z, 3, surfaceY(e.x, e.z)).some((m) => chevauche(e, m))) return `mur à ${d} m`; } return null;
}
test('partout où l’on se coince : redressé tout près, jamais face à un obstacle', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie, u = a.voiture(), c = b.serveur.etat.convoi(u.id), S = P.sessions.get(a.id)!, fautes: string[] = []; await pause(500); expect(c.length).toBe(2); if (!S.siege) { b.pres(a, u.id, [-1.7, 0, 0]); await a.faire({ k: 'assoir', module: u.id, seat: 0 }); } let droits = 0, loin = 0, faits = 0;
  // des endroits tirés autour du garage, puis tout le long de la route qui y passe
  const R = nearestRoad(G().x, G().z, 64)!.road.samples, pas = Math.max(20, Math.floor(R.length / 24)), lieux = [...Array.from({ length: 90 }, (_, k) => { const an = k * 2.399, r = 90 + k * 35; return [G().x + Math.cos(an) * r, G().z + Math.sin(an) * r]; }).filter((_, k) => [0, 4, 21, 68, 85, 89].includes(k)), ...R.filter((_, k) => k % pas === 10).map((q) => [q.x, q.z])] as [number, number][];
  for (let k = 0; k < lieux.length && faits < 20; k++) {
    const [x0, z0] = lieux[k]!; P.chargerSol([x0, 0, z0]); const n = nearestRoad(x0, z0, 60); if (!n || n.sample.tunnel) continue; faits++;
    // fourgon de travers, le nez dans le bas-côté, remorque en portefeuille
    const cap = Math.atan2(n.sample.tx, n.sample.tz) + (k % 2 ? 0.7 : Math.PI + 0.7), h = n.road.half + 3, x = n.sample.x + n.sample.tz * h, z = n.sample.z - n.sample.tx * h, y = surfaceY(x, z) + 0.6; P.poserConvoi(c, c.map((_, i) => ({ p: [x - Math.sin(cap) * i * 5.3, y, z - Math.cos(cap) * i * 5.3] as Vec3, q: yawQuat(cap) }))); S.dernierDegagement = -1e9;
    const m = await a.envoyer({ k: 'degager' }), ps = c.map((q) => P.sim.pose(P.corps(q.e.id)!)), t = ps[0]!, w = nearestRoad(t.p[0], t.p[2], 30), ou = `n° ${k}`; if (!m.ok) { fautes.push(`${ou} refusé : ${m.why}`); continue; }
    const d = Math.hypot(t.p[0] - x, t.p[2] - z); loin = Math.max(loin, d); if (d > 300) fautes.push(`${ou} à ${Math.round(d)} m`); if (!w || w.dist > w.road.half) { fautes.push(`${ou} hors chaussée`); continue; }
    const axe = Math.atan2(w.sample.tx, w.sample.tz), e = Math.min(ecart(yawOf(t.q), axe), ecart(yawOf(t.q), axe + Math.PI)); if (e > 0.1) fautes.push(`${ou} de travers ${e.toFixed(2)}`); if (ecart(yawOf(t.q), yawOf(ps[1]!.q)) > 0.2) fautes.push(`${ou} convoi plié`); else droits++;
    const vue = devant(t, 40, u.spec); if (vue) fautes.push(`${ou} face à ${vue}`); const droite = w.side * (ecart(yawOf(t.q), axe) < 1 ? 1 : -1); if (droite < -0.2) fautes.push(`${ou} à contresens`);
  }
  console.log(`${faits} endroits, ${droits} convois droits, au plus loin ${Math.round(loin)} m`, fautes); expect(faits).toBeGreaterThanOrEqual(10); expect(fautes).toEqual([]); await a.partir();
}, 120_000);
test('la charge et la caisse n’en souffrent pas, et personne d’autre n’est touché', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie, u = a.voiture(), c = b.serveur.etat.convoi(u.id), S = P.sessions.get(a.id)!, vu: number[] = [], vrai = P.travaux.choc.bind(P.travaux); P.travaux.choc = (m, f) => { vu.push(f); vrai(m, f); }; await pause(1500); if (!S.siege) { b.pres(a, u.id, [-1.7, 0, 0]); await a.faire({ k: 'assoir', module: u.id, seat: 0 }); }
  const argent = b.fiche(a).credits, marques = JSON.stringify(c.map((m) => m.e.marks)); vu.length = 0; S.dernierDegagement = -1e9; const r = await a.faire({ k: 'degager' }); expect(r.why).toMatch(/sur la route/); await pause(3000); expect(vu, 'aucun choc à la pose').toEqual([]); expect(JSON.stringify(c.map((m) => m.e.marks))).toBe(marques); expect(b.fiche(a).credits, 'gratuit').toBe(argent); expect(c.length).toBe(b.serveur.etat.convoi(u.id).length); await a.partir();
}, 60_000);
test('à pied, sans véhicule : au bord de la route d’à côté', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie; await a.faire({ k: 'descendre' }).catch(() => null); P.ranger(b.serveur.etat.convoi(a.voiture().id)); const n = nearestRoad(G().x, G().z, 64)!, q = n.sample, x = q.x + q.tz * 25, z = q.z - q.tx * 25; b.placer(a, [x, surfaceY(x, z) + 0.1, z]); await pause(200); const de = P.posMonde(P.sessions.get(a.id)!); await a.faire({ k: 'degager' }); const p = P.posMonde(P.sessions.get(a.id)!); expect(Math.hypot(p[0] - de[0], p[2] - de[2])).toBeLessThan(60); expect(nearestRoad(p[0], p[2], 30)!.dist).toBeLessThan(n.road.half + 3); await a.partir();
}, 60_000);
