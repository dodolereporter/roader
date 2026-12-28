/** Croiser du monde sans texte libre : convois laissés garés, appel général à la CB, mots choisis sous l'essuie-glace. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { MOTS } from '@roader/content';
import { APPEL } from '@roader/protocol';
import { nearestRoad, PONTS, surfaceY } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2574); }, 60_000); afterAll(async () => { await b?.fermer(); });
/** Pose un convoi à l'écart, à au moins `d` mètres d'une route. */
const garer = async (id: string, loin: number, d: number) => { const P = b.serveur.partie, c = b.serveur.etat.convoi(id), G = PONTS[0]!; for (let k = 0; k < 200; k++) { const x = G.x + Math.cos(k * 0.7) * (loin + k * 2), z = G.z + Math.sin(k * 0.7) * (loin + k * 2), n = nearestRoad(x, z, 40), y = surfaceY(x, z); if (n && (n.dist < n.road.half + d || n.dist > 30) || Math.abs(surfaceY(x + 5, z) - y) > 0.4 || Math.abs(surfaceY(x, z + 9) - y) > 0.5 || y < 3) continue; P.poserConvoi(c, c.map((_, i) => ({ p: [x, y + 0.05, z - i * 5.31], q: [0, 0, 0, 1] }))); await pause(600); for (const m of c) P.sim.freeze(P.corps(m.e.id)!, true); return true; } return false; };
const partir = async (a: Voyageur) => { const P = b.serveur.partie; await a.partir(); const s = P.sessions.get(a.id); if (s) s.depart = -1e9; await jusqua(() => !P.sessions.has(a.id), 'départ'); P.absents.set(a.id, -1e9); };

test('un convoi garé hors de la route reste visible sans son propriétaire, celui du départ se range', async () => {
  const P = b.serveur.partie, a = await Voyageur.arriver(b.port), id = a.voiture().id; await a.faire({ k: 'descendre' }).catch(() => null); expect(await garer(id, 110, 6)).toBe(true); const c = b.serveur.etat.convoi(id); await partir(a);
  expect(P.gare(c)).toBe(true); const f = b.serveur.etat.joueurs.get(a.id)!, vu = f.vu!; expect(Date.now() - vu).toBeLessThan(20_000); f.vu = Date.now() - 4 * 86_400_000; expect(P.gare(c)).toBe(false); f.vu = vu;
  const d = await Voyageur.arriver(b.port); expect(d.modules.has(id)).toBe(true); expect((await d.envoyer({ k: 'assoir', module: id, seat: 0 })).ok).toBe(false);
  // un mot choisi, un seul par personne, jamais de texte libre
  await d.faire({ k: 'descendre' }).catch(() => null); expect((await d.envoyer({ k: 'mot', module: id, t: 0 })).ok).toBe(false); b.pres(d, id, [0, 0, 3.2]); await d.faire({ k: 'mot', module: id, t: 0 }); await d.faire({ k: 'mot', module: id, t: 2 }); expect(b.serveur.etat.modules.get(id)!.e.mots!.map((m) => MOTS[m.t])).toEqual([MOTS[2]]);
  for (const t of [99, -1, 1.5, 'Salut']) expect((await d.envoyer({ k: 'mot', module: id, t } as never)).ok).toBe(false); expect((await d.envoyer({ k: 'mot', module: id, t: null })).ok).toBe(false); expect((await d.envoyer({ k: 'mot', module: d.voiture().id, t: 1 })).ok).toBe(false);
  const e = b.serveur.etat.convoi(d.voiture().id); await partir(d); expect(P.gare(e)).toBe(false);
}, 60_000);
test('appel général : entendu sur un autre canal, avec de quoi répondre, une fois par vingt secondes', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); for (const v of [a, c]) if (!b.serveur.partie.sessions.get(v.id)!.siege) await v.faire({ k: 'assoir', module: v.voiture().id, seat: 0 }); const M = b.serveur.partie; void M;
  const com = (await import('../apps/server/src/communication.ts')).comDe(b.serveur.partie)!, s = b.serveur.partie.sessions.get(a.id)!, r = com.poste(c.voiture().id); (com as unknown as { postes: Map<string, unknown> }).postes.set(c.voiture().id, { allume: true, canal: r.canal + 3, volume: 0.7 });
  await a.faire({ k: 'radio', text: APPEL }); await jusqua(() => c.evs.some((e) => e.k === 'radio' && e.text === APPEL && e.voie === 'cb' && e.canal === com.posteDe(s)!.canal), 'appel reçu'); expect((await a.envoyer({ k: 'radio', text: APPEL })).why).toMatch(/Laissez le temps/);
  await c.faire({ k: 'descendre' }); expect((await c.envoyer({ k: 'radio', text: APPEL })).ok).toBe(false); await a.partir(); await c.partir();
}, 60_000);
