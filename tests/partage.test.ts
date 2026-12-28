/** À plusieurs : une chose du décor donnée de main en main, le lourd qui demande des bras, le panneau du garage qui demande un outil et revient vite. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import { DECOR, itemDef, prenable, type ItemKey, type Vec3 } from '@roader/content';
import { actif } from '@roader/world';
import { centreDecor, cleDecor, poseDessus } from '../packages/world/src/decor-pris.ts';
import type { Objet } from '../packages/world/src/habillage.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, A: Voyageur, B: Voyageur; beforeAll(async () => { b = await banc(2594); A = await Voyageur.arriver(b.port); B = await Voyageur.arriver(b.port); }, 240_000); afterAll(() => b.fermer());
interface But { lieu: string; o: Objet; p: Vec3; k: string; r: number }
function buts(ok: (cle: string, lieu: string) => boolean, rayon = 900): But[] {
  const g = actif!.gen as MondeGen, S = habillageDe(g), a = g.premiereSoiree().arrivee.aire, P = b.serveur.partie; return S.autour(a.x, a.z, rayon).flatMap((e) => { const l = S.lieu(e.id)?.objets ?? []; return l.flatMap((o): But[] => { const d = prenable(o.cle); if (o.src !== 'habillage' || !d || !ok(o.cle, e.id) || poseDessus(o, l).length) return []; const c = centreDecor(o)!, T = itemDef(d).size, p: Vec3 = [c[0] - actif!.ox, c[1], c[2] - actif!.oz]; return [{ lieu: e.id, o, p, k: cleDecor(o, actif!.ox, actif!.oz)!, r: Math.hypot(T[0], T[2]) / 2 }]; }); }).filter((q) => (P.chargerSol(q.p), Math.abs((P.sol([q.p[0] + q.r + 1, q.p[1] + 0.5, q.p[2]], 1, 2.5) ?? 1e9) - q.p[1]) < 1.6));
}
const a = (v: Voyageur, q: But, d = 1) => { const P = b.serveur.partie, p: Vec3 = [q.p[0] + q.r + d, 0, q.p[2]]; p[1] = (P.sol([p[0], q.p[1] + 0.5, p[2]], 1, 2.5) ?? q.p[1]) + 0.1; P.mettreAPied(P.sessions.get(v.id)!, p); }, acte = (q: But) => ({ k: 'ramasser' as const, lieu: q.lieu, cle: q.o.cle, x: q.p[0], y: q.p[1], z: q.p[2] });
const masse = (cle: string) => itemDef(prenable(cle)!).mass, scelle = (cle: string) => !!(DECOR as Record<string, readonly unknown[]>)[cle]?.[3];

it('de main en main : tenu, il ne s’arrache pas ; donné, il change de propriétaire, une seule fois, et tient après un redémarrage', async () => {
  const q = buts((c) => masse(c) < 15 && !scelle(c))[0]!; a(A, q); a(B, q, 1.6); await A.faire(acte(q)); const i = A.tenu()!, nb = b.serveur.etat.objets.size; expect((await B.envoyer({ k: 'prendre', item: i.id })).why).toMatch(/dans les mains/);
  await A.faire({ k: 'troc', with: B.id }); const t = await jusqua(() => B.trade, 'échange proposé'); await A.faire({ k: 'offre', trade: t.id, offer: { items: [i.id], credits: 0, modules: [] } }); for (const v of [A, B]) await v.faire({ k: 'verrou', trade: t.id, on: true }); for (const v of [A, B]) await v.faire({ k: 'confirmer', trade: t.id });
  const o = () => b.serveur.etat.objets.get(i.id)!; expect(o().owner).toBe(B.id); expect(A.tenu()).toBeFalsy(); console.log('après le don :', o().loc.at); if (o().loc.at === 'consigne') { await pause(300); await B.faire({ k: 'sortir', item: i.id }); } expect(B.tenu()?.id).toBe(i.id); expect(b.serveur.etat.objets.size).toBe(nb);
  expect((await A.envoyer(acte(q))).ok, 'la place est vide').toBe(false); const sB = B.session, sA = A.session; await b.redemarrer(); A = await Voyageur.arriver(b.port, undefined, sA); B = await Voyageur.arriver(b.port, undefined, sB); expect(o().owner).toBe(B.id); expect([...b.serveur.etat.objets.values()].filter((e) => e.ramasse === q.k).length).toBe(1); await B.faire({ k: 'consigne', item: i.id });
}, 120_000);
it('le lourd : refusé seul loin d’un véhicule, possible avec quelqu’un à côté', async () => {
  const P = b.serveur.partie, l = buts((c) => masse(c) > 50 && !scelle(c)), q = l.find((e) => [...b.serveur.etat.modules.values()].every((m) => !m.actif || P.distModule(e.p, P.corps(m.e.id)!) > 25)); expect(q, `${l.length} objets lourds`).toBeTruthy();
  a(A, q!); a(B, q!, 40); await pause(200); const r = await A.envoyer(acte(q!)); expect(r.why).toMatch(/lourd/); a(B, q!, 2.5); await pause(200); await A.faire(acte(q!)); console.log(q!.o.cle, masse(q!.o.cle), 'kg'); expect(A.tenu()!.def).toBe(prenable(q!.o.cle)); expect(b.serveur.etat.decor[q!.k]).toBeTruthy(); await A.faire({ k: 'consigne', item: A.tenu()!.id }).catch(() => null); if (A.tenu()) b.serveur.etat.oublier('objets', A.tenu()!.id);
}, 120_000);
it('le panneau du garage : scellé, un outil le décroche, et il est revenu en quelques heures', async () => {
  const l = buts((c, id) => id.startsWith('panneau:') && c.startsWith('panneau_garage'), 3000), q = l[0]!; expect(q, 'un panneau atteignable à pied').toBeTruthy(); a(A, q); a(B, q, 30); await pause(200); expect((await A.envoyer(acte(q))).why).toMatch(/Scellé/); expect(b.serveur.etat.decor[q.k]).toBeUndefined();
  const p = b.serveur.partie.posMonde(b.serveur.partie.sessions.get(A.id)!), cle = b.serveur.etat.creerObjet('cle_croix' as ItemKey, A.id, { at: 'monde', p: [p[0] + 0.8, p[1], p[2]], yaw: 0 }, '#888888', 'Essai'); a(B, q, 2.5); await pause(200); await A.faire(acte(q)); expect(A.tenu()!.def).toMatch(/^panneau_garage/); const d = b.serveur.etat.decor[q.k]!, h = (d.r - d.t) / 3_600_000; console.log(`${q.o.cle}, ${masse(q.o.cle)} kg, de retour dans ${h.toFixed(1)} h`); expect(h).toBeLessThan(6); b.serveur.etat.oublier('objets', cle.id);
  const P = b.serveur.partie, D = P.decor, t = Date.now(); D.maintenant = () => t + 8 * 3_600_000; const tour = () => { for (let k = 0; k < 21; k++) D.veiller(); }; tour(); expect(b.serveur.etat.decor[q.k], 'jamais sous les yeux').toBeTruthy(); for (const v of [A, B]) { const w: Vec3 = [q.p[0] + 900, 0, q.p[2] + 900]; P.chargerSol(w); w[1] = (P.sol([w[0], 400, w[2]], 1, 800) ?? 60) + 0.1; P.mettreAPied(P.sessions.get(v.id)!, w); } tour(); expect(b.serveur.etat.decor[q.k]).toBeUndefined();
}, 120_000);
