/** Quête à plusieurs, du papier à la paie, avec de vrais clients : invitation, lots séparés, geste à deux, départ, coupure. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { GESTES_QUETE, partsQuete, periodeTravaux, pointsQuete, POINTS_PLEINS, PRIME_CONVOI, type OffreQuete, type Quete, type Vec3 } from '@roader/content';
import { actif, FLATS, lieuAutour, queteDe, surfaceY } from '@roader/world';
import type { MondeGen } from '../packages/world/src/gen/monde.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import { consigneQuete } from '../apps/client/src/game/consignes.ts';
import { boiteDe, mord } from '@roader/physics';
import { placeOnGround } from '../apps/client/src/game/placement.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

/** L'autre papier à plusieurs a ses propres essais ; à refaire après un redémarrage. */ const ligne = () => { b.serveur.partie.travaux.lireGroupe = async (l, per) => queteDe(l, per); };
let b: Banc; beforeAll(async () => { b = await banc(2596); ligne(); }, 180_000); afterAll(() => b.fermer());
const G = () => FLATS.find((f) => f.id === 'garage')!, P = () => b.serveur.partie, E = () => b.serveur.etat;
function trouver(): OffreQuete { const g = actif!.gen, x = G().x + actif!.ox, z = G().z + actif!.oz, per = periodeTravaux(P().t); for (const l of g.lieuxDans(x - 9000, z - 9000, x + 9000, z + 9000)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5), o = q && queteDe(q, per); if (o && !P().quetes.prises.includes(o.id)) return o; } throw new Error('aucune quête'); }
const aller = (v: Voyageur, p: Vec3) => b.placer(v, [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]]);
async function pieton() { const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); return v; }
const cours = (v: Voyageur) => P().quetes.de(v.id)!, credits = (v: Voyageur) => b.fiche(v).credits;
async function prendre(v: Voyageur) { const o = trouver(); aller(v, o.de.p); await jusqua(() => v.travaux?.tableau?.quete?.id === o.id, 'papier lu', 15_000); await v.faire({ k: 'quete', ordre: 'prendre', id: o.id }); return o; }
async function inviter(a: Voyageur, c: Voyageur, id: string) { await a.faire({ k: 'quete', ordre: 'inviter', id, joueur: c.id }); await jusqua(() => c.travaux?.invitations?.some((i) => i.id === id), 'invitation reçue'); await c.faire({ k: 'quete', ordre: 'rejoindre', id }); }
/** Charge une caisse par le réseau : on la prend, puis elle entre dans la caravane de cette personne. */
async function charger(v: Voyageur, q: Quete, lot: 0 | 1, module = v.caravane().id) { for (const c of q.caisses.filter((k) => k.lot === lot)) { const i = E().objets.get(c.id)!; if (i.loc.at === 'monde') aller(v, i.loc.p); await pause(80); await v.faire({ k: 'prendre', item: c.id }); await pause(450); P().deplacer(i, { at: 'module', module, p: [0, 0.6, 0], yaw: 0, on: null }); } await pause(450); }
/** Fait avancer les caisses par petits pas, comme sur la route, sans attendre des kilomètres de conduite. */
function rouler(q: Quete, lots: number[], volant: Voyageur | null, module: string) {
  const T = P().quetes as unknown as { avancer(q: Quete): void; place(c: { id: string; lot: number }): Vec3 | null }, vraie = T.place, s = volant && P().sessions.get(volant.id)!, avant = s?.siege ?? null, de = q.o.de.p, vers = q.o.vers.p, n = Math.ceil(Math.hypot(de[0] - vers[0], de[2] - vers[2]) / 20); if (s) s.siege = { module: P().sim.head(module)!.id, seat: 0 };
  try { for (let k = 0; k <= n; k++) { T.place = function (c) { return lots.includes(c.lot) ? [de[0] + (vers[0] - de[0]) * k / n, vers[1], de[2] + (vers[2] - de[2]) * k / n] : vraie.call(this, c as never); }; T.avancer(q); } } finally { T.place = vraie; if (s) s.siege = avant; }
  for (const c of q.caisses) if (lots.includes(c.lot)) (P().quetes as unknown as { ou: Map<string, Vec3> }).ou.delete(c.id);
}
/** Décharge par le réseau d'état : en main, puis au sol près de l'arrivée. */
async function decharger(v: Voyageur, q: Quete, lot: 0 | 1) { const p = q.o.vers.p; for (const [k, c] of q.caisses.filter((e) => e.lot === lot).entries()) { const i = E().objets.get(c.id)!, x = p[0] + lot * 3 + k, z = p[2]; aller(v, [x, 0, z]); P().deplacer(i, { at: 'main', player: v.id }); await pause(450); P().deplacer(i, { at: 'monde', p: [x, surfaceY(x, z), z], yaw: 0 }); await pause(450); } }
const caisse = (q: Quete, lot: 0 | 1) => q.caisses.find((c) => c.lot === lot)!.id;
async function devant(v: Voyageur, q: Quete, lot: 0 | 1) { const l = E().objets.get(caisse(q, lot))!.loc; if (l.at === 'monde') aller(v, [l.p[0], 0, l.p[2] + 1.2]); await pause(150); }

test('un papier à plusieurs n’existe que là où un tableau se lit', () => {
  const g = actif!.gen as MondeGen, x = G().x + actif!.ox, z = G().z + actif!.oz, per = periodeTravaux(P().t); let n = 0, lieux = 0, tab = 0; const m: number[] = [], primes: number[] = []; for (const l of g.lieuxDans(x - 9000, z - 9000, x + 9000, z + 9000)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5); if (!q) continue; lieux++; if (habillageDe(g).lieu(q.id)?.objets.some((o) => o.cle === 'panneau_affichage')) tab++; const o = queteDe(q, per); if (!o) continue; n++; m.push(Math.round(o.metres)); primes.push(o.prime); expect(habillageDe(g).lieu(q.id)!.objets.some((o) => o.cle === 'panneau_affichage'), q.id).toBe(true); } process.stderr.write(`quêtes : ${n}, tableaux ${tab}, lieux ${lieux}, ${m.map((v, k) => `${v} m ${primes[k]}`).join(', ')}\n`); expect(n).toBeGreaterThan(2);
  expect(m.filter((v) => v >= 4000 && v <= 8000).length, 'près du départ, surtout des trajets courts').toBeGreaterThanOrEqual(n * 0.6); expect(Math.min(...m)).toBeGreaterThanOrEqual(600); for (const [k, v] of m.entries()) for (const [h, w] of m.entries()) if (v > w) expect(primes[k]!, 'plus loin, jamais moins payé').toBeGreaterThanOrEqual(primes[h]!);
}, 90_000);
test('la part suit les actes : personne ne gagne à être là, et la somme est bornée', () => {
  const l = { id: 'x', genre: 'poste', label: 'x', r: 10 }, o = { id: '1|q|x', de: { ...l, p: [0, 0, 0] }, vers: { ...l, p: [1000, 0, 0] }, metres: 1200, minutes: 2, prime: 100, titre: '', texte: '', lots: ['a', 'b'], kg: 1 } as OffreQuete;
  const q: Quete = { o, equipe: ['a', 'b', 'c'], caisses: [0, 0, 1, 1].map((lot, k) => ({ id: 'c' + k, lot: lot as 0 | 1, m: 900, charge: 'a', livre: 'a', la: true })), lots: [{ proche: 0, volants: { a: 1000 }, arrive: 0 }, { proche: 0, volants: { b: 1000 }, arrive: 1000 }], pas: 3, gestes: { a: 3, b: 3 }, vu: 0 };
  expect(pointsQuete(q)).toEqual({ a: 13, b: 5 }); expect(partsQuete(q)).toEqual({ a: 100 * PRIME_CONVOI, b: Math.round(100 * PRIME_CONVOI * 5 / POINTS_PLEINS) }); q.lots[1].arrive = 3600_000; expect(partsQuete(q).a).toBe(100);
});
test('la quête dit elle aussi quoi faire, à chaque étape', () => {
  const l = { genre: 'poste', r: 10 }, o = { id: 'q', de: { ...l, id: 'a', label: 'Départ', p: [0, 0, 0] }, vers: { ...l, id: 'b', label: 'Arrivée', p: [3000, 0, 0] }, lots: ['a', 'b'] } as unknown as OffreQuete, q = (la: boolean): Quete => ({ o, equipe: ['a'], caisses: [0, 1].map((lot) => ({ id: 'c' + lot, lot: lot as 0 | 1, m: 0, charge: null, livre: null, la })), lots: [{ proche: 0, volants: {}, arrive: null }, { proche: 0, volants: {}, arrive: null }], pas: 0, gestes: {}, vu: 0 }), c = (but: 'de' | 'vers', la: boolean, x: number) => consigneQuete({ q: q(la), but, noms: {}, attente: null }, { pos: [x, 0, 0], place: 'volant', arrete: false });
  expect(c('de', false, 0).phrase).toMatch(/^Vous y êtes : arrêtez-vous, descendez et chargez/); expect(c('vers', false, 2700).gps).toBe('Encore 300 m'); expect(c('vers', false, 3000).phrase).toMatch(/posez les caisses au sol\. Arrivées : 0 sur 2/); expect(c('vers', true, 0).phase).toBe('revenir'); expect(c('vers', true, 3000).phrase).toMatch(/Une personne à chaque lot/);
});
test('à deux : du papier à la paie, une seule fois', async () => {
  const a = await pieton(), c = await pieton(), o = await prendre(a), q = cours(a); expect(q.caisses.length).toBe(4); expect(P().quetes.peutPorter(c.id, E().objets.get(q.caisses[0]!.id)!)).toBe(false);
  aller(c, o.de.p); await jusqua(() => c.travaux?.tableau?.quete?.id === o.id, 'papier lu', 15_000); expect((await c.envoyer({ k: 'quete', ordre: 'prendre', id: o.id })).why).toMatch(/autre équipe/); expect((await c.envoyer({ k: 'quete', ordre: 'rejoindre', id: o.id })).ok, 'sans invitation').toBe(false);
  await inviter(a, c, o.id); expect(q.equipe).toEqual([a.id, c.id]); expect(c.travaux!.quete!.q.o.id).toBe(o.id);
  await charger(a, q, 0); await charger(c, q, 1); expect(q.caisses.map((k) => k.charge)).toEqual([a.id, a.id, c.id, c.id]);
  aller(a, o.vers.p); expect((await a.envoyer({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) })).ok, 'rien n’est arrivé').toBe(false);
  rouler(q, [0], a, a.caravane().id); rouler(q, [1], c, c.caravane().id); await decharger(a, q, 0); await decharger(c, q, 1); await jusqua(() => q.caisses.every((k) => k.la), 'caisses arrivées');
  await devant(a, q, 0); await a.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) }); await devant(a, q, 1); await a.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 1) }); expect(q.pas, 'une personne seule ne suffit pas').toBe(0); await pause(4300);
  await devant(a, q, 0); await devant(c, q, 0); await a.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) }); expect(await c.envoyer({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) })).toMatchObject({ ok: true, why: expect.stringMatching(/tient déjà ce lot/) }); expect(q.pas, 'deux personnes au même lot').toBe(0); await devant(c, q, 1); await c.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 1) }); expect(q.pas, 'le premier contact tenait toujours').toBe(1); q.pas = 0; q.gestes = {}; await pause(1400);
  await devant(a, q, 0); await devant(c, q, 1); const av = [credits(a), credits(c)], parts = () => partsQuete({ ...q, gestes: { [a.id]: GESTES_QUETE, [c.id]: GESTES_QUETE } }), attendu = parts();
  for (let k = 0; k < GESTES_QUETE; k++) { await a.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) }); await c.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 1) }); await pause(1400); }
  expect([credits(a) - av[0]!, credits(c) - av[1]!]).toEqual([attendu[a.id], attendu[c.id]]); expect(attendu[a.id]).toBeGreaterThanOrEqual(o.prime); expect(P().quetes.de(a.id)).toBe(null); expect([...E().objets.values()].some((i) => i.fret?.travail === o.id)).toBe(false);
  expect((await a.envoyer({ k: 'quete', ordre: 'geste', id: o.id, item: 'x1' })).ok).toBe(false); expect((await a.envoyer({ k: 'quete', ordre: 'prendre', id: o.id })).ok, 'déjà faite').toBe(false); await a.partir(); await c.partir();
}, 90_000);
test('un seul véhicule : les deux lots ensemble ne comptent pas, deux trajets oui ; une caisse mal venue se remplace', async () => {
  const a = await pieton(), c = await pieton(), o = await prendre(a), q = cours(a); aller(c, o.de.p); await inviter(a, c, o.id); const m = a.caravane().id; await charger(a, q, 0, m); await charger(c, q, 1, m);
  rouler(q, [0, 1], a, m); const D = Math.hypot(o.de.p[0] - o.vers.p[0], o.de.p[2] - o.vers.p[2]); expect(q.caisses.every((k) => k.m < D * 0.1), 'lots mélangés').toBe(true); expect(pointsQuete(q)[a.id], 'conduire ainsi ne paie pas').toBeLessThan(2.3);
  await decharger(a, q, 0); expect(q.caisses.some((k) => k.la)).toBe(false); aller(a, o.de.p); await pause(150); await a.faire({ k: 'quete', ordre: 'refaire', id: o.id }); expect(q.caisses.filter((k) => k.lot === 0).every((k) => k.m === 0 && E().objets.get(k.id)!.loc.at === 'monde')).toBe(true); expect([...E().objets.values()].filter((i) => i.fret?.travail === o.id).length, 'ni double ni perte').toBe(4);
  rouler(q, [1], a, m); await decharger(c, q, 1); await charger(a, q, 0, m); rouler(q, [0], a, m); await decharger(a, q, 0); await jusqua(() => q.caisses.every((k) => k.la), 'deux trajets'); expect(q.caisses[0]!.charge, 'chargée deux fois, comptée une').toBe(a.id); for (const v of [a, c]) await v.faire({ k: 'quete', ordre: 'quitter', id: o.id }); expect(E().quetes.cours.some((k) => k.o.id === o.id)).toBe(false); await a.partir(); await c.partir();
}, 90_000);
test('à trois : arriver en route, partir, être coupé, redémarrer ; chacun touche sa part, pas le simple passager', async () => {
  let a = await pieton(), c = await pieton(); const d = await pieton(), o = await prendre(a); let q = cours(a); aller(c, o.de.p); aller(d, o.de.p); await inviter(a, c, o.id); await charger(a, q, 0); await charger(c, q, 1); rouler(q, [0], a, a.caravane().id); rouler(q, [1], c, c.caravane().id);
  aller(d, [o.de.p[0] + 900, 0, o.de.p[2]]); await pause(100); expect((await a.envoyer({ k: 'quete', ordre: 'inviter', id: o.id, joueur: d.id })).why, 'ni contact ni voisin').toMatch(/tout près/); aller(a, o.de.p); aller(d, o.de.p); await pause(100); await a.faire({ k: 'quete', ordre: 'inviter', id: o.id, joueur: d.id }); await jusqua(() => d.travaux?.invitations?.length, 'invitation'); await d.faire({ k: 'quete', ordre: 'refuser', id: o.id }); expect(q.equipe).not.toContain(d.id); await inviter(a, d, o.id);
  await decharger(a, q, 0); await decharger(c, q, 1); await jusqua(() => q.caisses.every((k) => k.la), 'arrivées'); const sc = c.session, sa = a.session, avantC = credits(c), points = pointsQuete(q); expect(points[d.id]).toBeUndefined();
  await c.partir(); await b.redemarrer(); ligne(); a = await Voyageur.arriver(b.port, undefined, sa); const e = await Voyageur.arriver(b.port, undefined, d.session); q = cours(a); expect(pointsQuete(q), 'avancée gardée').toEqual(points); expect(a.hello.travaux.quete!.q.equipe).toEqual([a.id, sc.player, e.id]); expect(q.caisses.every((k) => E().objets.has(k.id))).toBe(true);
  for (const v of [a, e]) if (P().sessions.get(v.id)!.siege) await v.faire({ k: 'descendre' }); await devant(a, q, 0); await devant(e, q, 1); await pause(700); /* prime de découverte du lieu */ const avantE = credits(e);
  for (let k = 0; k < GESTES_QUETE; k++) { await e.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 1) }); await a.faire({ k: 'quete', ordre: 'geste', id: o.id, item: caisse(q, 0) }); await pause(1400); }
  expect(credits(e) - avantE, 'arrivé tard : trois gestes, une demi-part').toBe(partsQuete(q)[e.id]); const fc = E().joueurs.get(sc.player)!; expect(fc.credits - avantC, 'payé hors ligne').toBe(partsQuete(q)[sc.player]);
  c = await Voyageur.arriver(b.port, undefined, sc); expect(c.me.credits).toBe(fc.credits); expect(c.hello.travaux.quete).toBe(null); for (const v of [a, c, e]) await v.partir();
}, 120_000);
test('quitter : la part reste acquise ; un étranger ne touche pas aux caisses', async () => {
  const a = await pieton(), c = await pieton(), d = await pieton(), o = await prendre(a), q = cours(a); aller(c, o.de.p); await inviter(a, c, o.id); await charger(c, q, 1); const i = E().objets.get(caisse(q, 0))!; if (i.loc.at === 'monde') aller(d, i.loc.p); await pause(150); expect((await d.envoyer({ k: 'prendre', item: i.id })).ok).toBe(false);
  await c.faire({ k: 'quete', ordre: 'quitter', id: o.id }); expect(q.equipe).toEqual([a.id]); expect(partsQuete(q)[c.id]).toBeGreaterThan(0); expect((await c.envoyer({ k: 'quete', ordre: 'geste', id: o.id, item: i.id })).ok).toBe(false); for (const v of [a, c, d]) await v.partir();
}, 60_000);
test('revenir pendant l’attente du sol : la même quête, une seule fois', async () => {
  const a = await pieton(), c = await pieton(), o = await prendre(a), q = cours(a); aller(c, o.de.p); await inviter(a, c, o.id); await charger(c, q, 1); const points = pointsQuete(q), objets = () => [...E().objets.values()].filter((i) => i.fret?.travail === o.id).map((i) => i.id).sort(), av = objets(), sc = c.session;
  await c.partir(); await jusqua(() => !P().present(sc.player), 'parti'); P().congedier(sc.player, 'essai'); P().sessions.delete(sc.player); const vrai = P().pret; P().pret = () => false; const un = new Voyageur(b.port, sc), deux = new Voyageur(b.port, sc);
  try { const p = un.entrer().catch(() => {}); await pause(300); const r = deux.entrer(); await pause(700); expect(P().sessions.has(sc.player), 'pas encore entré').toBe(false); expect(q.equipe).toEqual([a.id, sc.player]); expect(objets()).toEqual(av); P().pret = vrai; await r; await p; } finally { P().pret = vrai; }
  expect(deux.hello.travaux.quete!.q.o.id).toBe(o.id); expect(cours(a)).toBe(q); expect(P().quetes.de(sc.player)).toBe(q); expect(q.equipe).toEqual([a.id, sc.player]); expect(E().quetes.cours.filter((k) => k.o.id === o.id).length).toBe(1); expect(objets()).toEqual(av); expect(pointsQuete(q)).toEqual(points); await a.partir(); await deux.partir();
}, 60_000);
test('une caisse visée avec une autre en main : posée à côté, jamais dessus ni dedans', async () => {
  const a = await pieton(), o = await prendre(a), q = cours(a), p = o.de.p, sim = P().sim, posees: string[] = [];
  const [x0, z0] = [p[0], p[2]], sol = surfaceY(x0, z0); aller(a, [x0, 0, z0 + 1.6]); await pause(300);
  for (const c of q.caisses) P().deplacer(E().objets.get(c.id)!, { at: 'monde', p: [x0 + 30, sol, z0 + 30 + posees.length], yaw: 0 });
  for (const [n, c] of q.caisses.entries()) { const i = E().objets.get(c.id)!; P().deplacer(i, { at: 'main', player: a.id }); const premiere = posees[0], aim = { p: [x0 + 0.05, premiere ? sol + 0.34 : sol, z0] as Vec3, n: [0, 1, 0] as Vec3, dist: 2, pick: premiere ? { t: 'item' as const, id: premiere } : { t: 'sol' as const } };
    const s = placeOnGround(i, aim as never, 0.4 * n, 0, { sim, items: [...E().objets.values()], vehicules: [] }); expect(s.why, `caisse ${n + 1}`).toBe(null); const r = await a.envoyer({ k: 'poser', item: i.id, module: null, p: s.p, yaw: s.yaw, on: null, exact: true }); expect(r.ok, r.why).toBe(true);
    for (const v of posees) { expect(mord(boiteDe(i)!, boiteDe(E().objets.get(v)!)!, 0.006 /* bord à bord */), 'chevauchement').toBe(false); } expect(Math.abs(s.p[1] - sol), 'au sol').toBeLessThan(0.3); posees.push(i.id); }
  await a.partir();
}, 60_000);
