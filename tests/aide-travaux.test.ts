/** Arriver avec une annonce : où la ranger, quoi faire ensuite, et le dire en une phrase. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, periodeTravaux, type Offre, type Travail, type Vec3 } from '@roader/content';
import { actif, annonces, arrivee, FLATS, lieuAutour, nearestRoad, surfaceY } from '@roader/world';
import { yawQuat } from '@roader/physics';
import type { MondeGen } from '../packages/world/src/gen/monde.ts';
import { croise } from '../packages/world/src/habillage.ts';
import { dePlans, rect } from '../packages/world/src/habillage.monde.ts';
import { placesLivraison } from '../packages/world/src/place-livraison.ts';
import { chevauche, libre } from '../apps/server/src/lieux.ts';
import { consigne, reste, type Situation } from '../apps/client/src/game/consignes.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2597); }, 60_000); afterAll(() => b.fermer());
const G = () => FLATS.find((f) => f.id === 'garage')!, P = () => b.serveur.partie, gen = () => actif!.gen as MondeGen;
const lieux = (r: number) => { const x = G().x + actif!.ox, z = G().z + actif!.oz; return gen().lieuxDans(x - r, z - r, x + r, z + r).flatMap((l) => { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5); return q?.id === l.id ? [q] : []; }); };
const trouver = (genre: Offre['genre']) => { for (const l of lieux(3500)) for (const o of annonces(l, periodeTravaux(P().t))) if (o.genre === genre && b.serveur.etat.travaux.faits[o.id] === undefined) return o; throw new Error('aucune annonce : ' + genre); };
const aller = (v: Voyageur, p: Vec3) => b.placer(v, [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]]), cours = (v: Voyageur) => b.serveur.etat.travaux.cours.find((t) => t.par === v.id)!;
async function pieton() { const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); return v; }

test('la place marquée : hors de la route, loin des portes, libre et dans la zone acceptée', () => {
  const s = defaultSpec('plateau'), hx = s.wid / 2 + 0.35, hz = s.len / 2 + 0.5, g = [{ spec: s, lay: layoutOf(s) }], L = lieux(3500); let avec = 0; const sans: string[] = [], fautes: string[] = [];
  for (const l of L) {
    const places = placesLivraison(gen(), l.id, l.p[0], l.p[2], hx, hz, actif!.ox, actif!.oz); if (!places.length) { sans.push(l.genre); continue; } avec++; P().chargerSol(l.p); const x0 = l.p[0] + actif!.ox, z0 = l.p[2] + actif!.oz, portes = dePlans(gen().statiquesDans(x0 - 90, z0 - 90, x0 + 90, z0 + 90).plans, () => 0).reserves;
    for (const [x, y, z, yaw] of places) {
      const q = rect(x + actif!.ox, z + actif!.oz, yaw, hx, hz), dit = (m: string) => fautes.push(`${l.genre} ${l.id} : ${m}`); if (Math.hypot(x - l.p[0], z - l.p[2]) + hz > arrivee(l)) dit('hors zone'); if (portes.some((e) => croise(q, e))) dit('devant une porte'); if (!libre([{ p: [x, y + 0.04, z], q: yawQuat(yaw) }], g, [], 0)) dit('contre un obstacle ' + actif!.solides(x, z, 8).filter((e) => chevauche({ x, z, hx, hz, yaw }, e) && e.y + e.hy > y - 0.5 && e.y - e.hy < y + 3).map((e) => [e.x - x, e.y - y, e.z - z, e.hx, e.hy, e.hz].map((n) => n.toFixed(2)).join(' ')).join(' / '));
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]] as const) { const X = x + a * hx * Math.cos(yaw) + c * hz * Math.sin(yaw), Z = z - a * hx * Math.sin(yaw) + c * hz * Math.cos(yaw), n = nearestRoad(X, Z, 10); if (n && n.dist < n.road.half + 0.5) dit('sur la route'); }
    }
  }
  console.log(`places : ${avec} lieux sur ${L.length}, sans : ${sans.join(', ')}`); expect(fautes).toEqual([]); expect(avec).toBeGreaterThan(L.length * 0.6);
}, 120_000);
test('remorque : place montrée à l’équipe seule, distance dite, rendue depuis le siège', async () => {
  const v = await pieton(), w = await pieton(), o = trouver('remorque'); aller(v, o.vers.p); await pause(200); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); aller(v, o.de.p); const id = await jusqua(() => cours(v).module, 'remorque', 15_000), m = b.serveur.etat.modules.get(id)!, poser = (p: Vec3) => P().poserConvoi([m], [{ p: [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]], q: [0, 0, 0, 1] }]);
  poser([o.vers.p[0] + arrivee(o.vers) + 120, 0, o.vers.p[2]]); aller(v, o.vers.p); aller(w, o.vers.p); await pause(300); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/À ramener|à ramener : .*encore 1\d0 m/);
  const place = await jusqua(() => v.travaux?.places?.find((q) => q.id === o.id), 'place marquée', 20_000); expect(Math.hypot(place.p[0] - o.vers.p[0], place.p[2] - o.vers.p[2])).toBeLessThan(arrivee(o.vers)); expect(w.travaux?.places ?? []).toEqual([]);
  poser(place.p); cours(v).trajet = o.metres; const s = P().sessions.get(v.id)!, car = v.voiture().id, c = P().etat.convoi(car); void c; s.siege = { module: car, seat: 0 }; const f = P().posMonde(s); if (Math.hypot(f[0] - o.vers.p[0], f[2] - o.vers.p[2]) > arrivee(o.vers)) { const T = P(), vraie = T.posMonde; T.posMonde = function (q) { return q === s ? [...o.vers.p] : vraie.call(this, q); }; try { const r = await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id }); expect(r.ok, r.why).toBe(true); } finally { T.posMonde = vraie; } } else await v.faire({ k: 'travail', ordre: 'finir', id: o.id });
  expect(b.serveur.etat.modules.has(id)).toBe(false); await jusqua(() => !v.travaux?.places?.length, 'place effacée'); await v.partir(); await w.partir();
}, 90_000);
test('la marque s’efface quand l’annonce est rendue, et ne suit que la personne qui la reprend', async () => {
  const v = await pieton(), w = await pieton(), o = trouver('remorque'), vue = (q: Voyageur) => q.travaux?.places?.some((k) => k.id === o.id) ?? false, prise = async (q: Voyageur) => { aller(q, o.vers.p); await pause(200); await q.faire({ k: 'travail', ordre: 'prendre', id: o.id }); aller(q, o.de.p); await jusqua(() => cours(q).module, 'remorque', 15_000); aller(q, o.vers.p); await jusqua(() => vue(q), 'place marquée', 20_000); };
  await prise(v); aller(w, o.vers.p); await v.faire({ k: 'travail', ordre: 'rendre', id: o.id }); await jusqua(() => !vue(v), 'effacée', 3000); expect(vue(w)).toBe(false);
  await prise(w); expect(vue(v)).toBe(false); await w.faire({ k: 'travail', ordre: 'rendre', id: o.id }); await jusqua(() => !vue(w), 'effacée', 3000); await v.partir(); await w.partir();
}, 90_000);
test('chaque genre dit quoi faire, de loin, sans la charge, puis sur place', () => {
  const S = (o: Offre, p: Partial<Situation> = {}): Situation => ({ pos: o.vers.p, cap: 0, place: 'pied', arrete: true, charge: [o.vers.p], attelee: false, touche: { secondaire: 'touche F', photo: 'touche P' }, marque: o.vers.p, armoire: true, ...p }), T = (o: Offre, p: Partial<Travail> = {}): Travail => ({ o, par: 'x', etat: 1, objets: ['a'], module: null, pret: true, parcouru: 1, aides: {}, pas: 0, reste: 1, ...p });
  const r = trouver('remorque'), loin: Vec3 = [r.vers.p[0] + arrivee(r.vers) + 240, r.vers.p[1], r.vers.p[2]];
  expect(consigne(T(r), S(r))).toMatchObject({ phase: 'la', gps: 'Vous y êtes', phrase: 'Vous y êtes : regardez la remorque pour la rendre.' }); expect(consigne(T(r), S(r, { place: 'volant', arrete: false })).phrase).toMatch(/^Vous y êtes : arrêtez-vous, puis touche F pour rendre la remorque, ou descendez et regardez-la\. Des plots/);
  const plots: Vec3 = [r.vers.p[0] + 80, r.vers.p[1], r.vers.p[2]]; expect(consigne(T(r), S(r, { place: 'volant', arrete: false, marque: plots })), 'encore sur la route').toMatchObject({ phase: 'route', gps: 'Plots à 80 m' }); expect(consigne(T(r), S(r, { place: 'volant', marque: plots })).phase, 'arrêté ailleurs dans la zone').toBe('la');
  expect(consigne(T(r), S(r, { pos: loin, charge: [loin], attelee: true }))).toMatchObject({ phase: 'route', gps: 'Encore 250 m' }); expect(consigne(T(r), S(r, { charge: [loin] }))).toMatchObject({ phase: 'manque' }); expect(consigne(T(r), S(r, { pos: loin }))).toMatchObject({ phase: 'revenir' }); const juste: Vec3 = [r.vers.p[0] + arrivee(r.vers) + 8, r.vers.p[1], r.vers.p[2]]; expect(consigne(T(r), S(r, { pos: juste, charge: [[juste[0] - 12, juste[1], juste[2]]], attelee: true, place: 'volant', arrete: false })), 'on dépasse le lieu').toMatchObject({ phase: 'route', gps: 'Encore 10 m' }); expect(consigne(T(r), S(r, { pos: loin, charge: [loin] })).phrase).toMatch(/^Attelez/); expect(consigne(T(r, { pret: false }), S(r)).phase).toBe('chercher');
  for (const g of ['fragile', 'lourde', 'reparer', 'photo', 'convoi'] as const) { const o = trouver(g), v = consigne(T(o), S(o, { place: 'volant' })), p = consigne(T(o), S(o)); expect(v.phase, g).toBe('la'); expect(p.phase, g).toBe('la'); expect(p.phrase).toMatch({ fragile: /regardez la charge pour livrer/, lourde: /regardez la charge pour livrer/, reparer: /armoire électrique.*Geste 1 sur 3/, photo: /touche P/, convoi: /reprenez le volant/ }[g]); expect(p.phrase + v.phrase).not.toMatch(/undefined|NaN|Infinity/); }
  expect([reste(4), reste(131), reste(420), reste(2360)]).toEqual(['10 m', '140 m', '450 m', '2,4 km']);
});
