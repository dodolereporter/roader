/** Le pas des portes et le dessus des ponts élévateurs restent libres. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; delete process.env.RECOLTE; });
import { itemSize, type ItemKey, type Vec3 } from '@roader/content';
import { actif, FLATS, genePassage, passagesPres } from '@roader/world';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; const P = () => b.serveur.partie, E = () => b.serveur.etat, D = () => FLATS.find((f) => f.id === 'depart')!;
beforeAll(async () => { b = await banc(2593); }, 60_000); afterAll(() => b.fermer());
const pied = async () => { const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); return v; };

test('rien ne se pose devant une porte ni sur un pont élévateur ; à côté, si', async () => {
  const v = await pied(), g = actif!.gen, x = D().x + actif!.ox, z = D().z + actif!.oz; let portes = 0, refus = 0, cote = 0, ok = 0;
  const L = g.statiquesDans(x - 900, z - 900, x + 900, z + 900), points = [...L.plans.flatMap((p) => p.portes), ...L.houses].slice(0, 160);
  for (const o of points) for (const p of passagesPres(o.x - actif!.ox, o.z - actif!.oz, 4).slice(0, 1)) {
    if (portes >= 14 || p.quoi === 'pont') continue; const s = Math.sin(p.yaw), c = Math.cos(p.yaw), q: Vec3 = [p.x + s * 0.3, p.y0 + 0.7, p.z + c * 0.3]; b.placer(v, [q[0] + s * 1.6, q[1], q[2] + c * 1.6]); await pause(60); const i = E().creerObjet('chaise' as ItemKey, v.id, { at: 'main', player: v.id }, '#8f2d2d', 'Essai'); P().majObjet(i); portes++;
    const w = P().posMonde(P().sessions.get(v.id)!), r = await v.envoyer({ k: 'poser', item: i.id, module: null, p: [q[0], w[1], q[2]], yaw: p.yaw, on: null }); if (!r.ok) { refus++; if (/barrerait/.test(r.why ?? '')) ok++; }
    const m = p.hx + itemSize(i)[0] / 2 + 0.25, e = r.ok ? r : await v.envoyer({ k: 'poser', item: i.id, module: null, p: [w[0] + c * m, w[1], w[2] - s * m], yaw: p.yaw, on: null }); if (e.ok) cote++; E().effacer(i);
  }
  expect(portes, 'portes trouvées').toBeGreaterThan(5); expect(refus).toBe(portes); expect(ok, 'la raison est dite').toBeGreaterThan(portes / 2); expect(cote, 'à côté c’est permis').toBeGreaterThan(portes / 3); 
  // des choses basses empilées finissent par barrer : la hauteur compte depuis le seuil
  const p = points.flatMap((o) => passagesPres(o.x - actif!.ox, o.z - actif!.oz, 4).slice(0, 1)).find((q) => q.quoi === 'porte')!, y = p.y0 + 0.6; expect(genePassage(p.x, y, p.z, p.yaw, 0.4, 0.145, 0.4)).toBe(null); expect(genePassage(p.x, y + 0.145, p.z, p.yaw, 0.4, 0.145, 0.4)).toMatch(/porte/); await v.partir(); }, 90_000);

