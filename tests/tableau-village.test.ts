/** Le tableau d'un village donne les annonces du lieu habité le plus proche ; la charge se prend là-bas. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { periodeTravaux } from '@roader/content';
import { actif, annonce, FLATS, lieuRadio, lieuTableau, surfaceY } from '@roader/world';
import { A_TABLEAU } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/monde.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2597); }, 60_000); afterAll(() => b.fermer());
function village(): [number, number] { const g = actif!.gen as MondeGen, f = FLATS.find((q) => q.id === 'garage')!, [ci, cj] = g.coordsCanton(f.x + actif!.ox, f.z + actif!.oz); for (let r = 0; r < 5; r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const s of g.sites(i, j)) { if (s.role !== 'bourg') continue; const p: [number, number] = [s.emprise.x - actif!.ox, s.emprise.z - actif!.oz]; if (lieuTableau([p[0], 0, p[1]])?.loin) return p; } throw new Error('aucun village'); }
test('au village : les annonces du voisin habité, prises ici, chargées là-bas', async () => {
  const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); const [x, z] = village(); b.placer(v, [x, surfaceY(x, z) + 0.1, z]); const T = lieuTableau([x, 0, z])!; expect(A_TABLEAU.has(T.l.genre)).toBe(true);
  await jusqua(() => v.travaux?.tableau?.lieu === T.l.id && v.travaux.tableau.offres.length > 0, 'tableau du village lu', 25_000); const t = v.travaux!.tableau!; expect(t.quete, 'une quête se charge au pied du tableau').toBeUndefined();
  const o = t.offres.find((q) => q.fret)!; expect(o.texte).toContain(`À prendre : ${o.de.label}`); for (const q of t.offres) if (q.remorque) expect(q.texte).not.toContain('ramener ici'); expect(annonce(T.l, periodeTravaux(b.serveur.partie.t), 0)?.texte ?? '', 'l’annonce d’origine ne change pas').not.toContain('À prendre : ' + T.l.label);
  const r = await v.envoyer({ k: 'travail', ordre: 'prendre', id: o.id }); expect(r.ok, r.why).toBe(true); expect(r.why).toContain(o.de.label); const c = b.serveur.etat.travaux.cours.find((q) => q.o.id === o.id)!; expect(c.pret).toBe(false);
  b.placer(v, [o.de.p[0], surfaceY(o.de.p[0], o.de.p[2]) + 0.1, o.de.p[2]]); await jusqua(() => c.pret, 'charge posée là-bas', 20_000); const l = lieuRadio([x, 0, z], 2500); expect(l && A_TABLEAU.has(l.genre)).toBe(true); await v.partir();
}, 90_000);
