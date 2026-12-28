/** Travaux du continent : annonces tirées de la graine, charge réelle, paie unique, coupure, à deux. Le client ne fait que demander. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { casseDe, masseDe, paieDe, periodeTravaux, usureDe, type Offre, type Travail, type Vec3 } from '@roader/content';
import { actif, annonces, FLATS, lieuAutour, noteDe, surfaceY } from '@roader/world';
import { chevauche, murs, placeRoute } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2585); }, 60_000); afterAll(() => b.fermer());
const G = () => FLATS.find((f) => f.id === 'garage')!, ici = () => lieuAutour([G().x, G().y, G().z], 10)!, P = () => b.serveur.partie;
/** Première annonce d'un genre autour du départ, avec le lieu où elle est affichée. */
function trouver(genre: Offre['genre']): Offre { const g = actif!.gen, x = G().x + actif!.ox, z = G().z + actif!.oz, per = periodeTravaux(P().t), pris = b.serveur.etat.travaux.faits; for (const l of g.lieuxDans(x - 3500, z - 3500, x + 3500, z + 3500)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5); for (const o of q ? annonces(q, per) : []) if (o.genre === genre && pris[o.id] === undefined) return o; } throw new Error('aucune annonce : ' + genre); }
/** Lieu où l'annonce est lue : pour une remorque, c'est l'arrivée. */
const tableau = (o: Offre) => o.genre === 'remorque' ? o.vers : o.de;
const aller = (v: Voyageur, p: Vec3) => b.placer(v, [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]]);
const cours = (v: Voyageur) => b.serveur.etat.travaux.cours.filter((t) => t.par === v.id), route = (t: Travail) => { t.parcouru = t.trajet = t.o.metres; };
async function pieton() { const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); return v; }

test('les annonces sont les mêmes pour tous, changent avec l’heure et mènent toutes quelque part', () => {
  const l = ici(), a = annonces(l, 100), c = annonces(l, 101); expect(a.length).toBeGreaterThanOrEqual(3); expect(a).toEqual(annonces(l, 100)); expect(JSON.stringify(a)).not.toBe(JSON.stringify(c)); expect(a[0]!.genre).toMatch(/fragile|photo/);
  for (const o of [...a, ...c]) { expect(o.prime).toBeGreaterThan(0); expect(o.minutes).toBeGreaterThan(0); expect(Math.hypot(o.de.p[0] - o.vers.p[0], o.de.p[2] - o.vers.p[2])).toBeGreaterThan(500); }
});
test('livrer : la charge existe, se casse, se paie une seule fois, et l’inventé est refusé', async () => {
  const v = await pieton(), o = trouver('fragile');
  expect((await v.envoyer({ k: 'travail', ordre: 'prendre', id: `${periodeTravaux(P().t)}|0|lieu:999,999:garage` })).ok).toBe(false); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).ok).toBe(false);
  aller(v, [o.de.p[0] + 900, 0, o.de.p[2]]); await pause(100); expect((await v.envoyer({ k: 'travail', ordre: 'prendre', id: o.id })).ok).toBe(false); // lue de trop loin
  aller(v, o.de.p); await pause(200); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); const t = await jusqua(() => cours(v)[0]?.pret && cours(v)[0], 'charge apparue'); expect(t.objets.length).toBe(o.fret!.n);
  const w = await pieton(); aller(w, o.de.p); await pause(100); expect((await w.envoyer({ k: 'travail', ordre: 'prendre', id: o.id })).why).toMatch(/déjà chargé/);
  const colis = await jusqua(() => v.items.get(t.objets[0]!), 'colis visible'); expect(masseDe(colis)).toBe(o.fret!.kg); if (colis.loc.at === 'monde') { aller(w, colis.loc.p); await pause(100); expect((await w.envoyer({ k: 'prendre', item: colis.id })).ok).toBe(false); aller(v, colis.loc.p); } await pause(100);
  await v.faire({ k: 'prendre', item: colis.id }); expect(b.serveur.etat.objets.get(colis.id)!.owner).toBe(null); expect((await v.envoyer({ k: 'consigne', item: colis.id })).ok).toBe(false);
  expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).ok).toBe(false); // pas arrivé
  for (const id of t.objets) { const i = b.serveur.etat.objets.get(id)!; P().deplacer(i, { at: 'module', module: v.caravane().id, p: [0, 0.6, 0], yaw: 0, on: null }); } const m = P().corps(v.caravane().id)!; expect(m.load).toBeGreaterThanOrEqual(o.fret!.n * o.fret!.kg);
  P().travaux.choc(v.caravane().id, 4); expect(t.etat).toBeLessThan(0.8); expect(t.etat).toBeGreaterThan(0.4);
  aller(v, o.vers.p); route(t); for (const [k, id] of t.objets.entries()) P().deplacer(b.serveur.etat.objets.get(id)!, { at: 'monde', p: [o.vers.p[0] + k, surfaceY(o.vers.p[0] + k, o.vers.p[2]), o.vers.p[2]], yaw: 0 }); await pause(500);
  const avant = b.fiche(v).credits, r = await Promise.all([1, 2, 3, 4].map(() => v.envoyer({ k: 'travail', ordre: 'finir', id: o.id }))); expect(r.filter((q) => q.ok).length).toBe(1); await pause(100);
  expect(v.me.credits - avant).toBe(paieDe(o, t.etat, 1).preneur); expect(b.serveur.etat.objets.has(colis.id)).toBe(false); expect(v.items.has(colis.id)).toBe(false);
  aller(v, o.de.p); await pause(100); expect((await v.envoyer({ k: 'travail', ordre: 'prendre', id: o.id })).ok).toBe(false); await v.partir(); await w.partir();
}, 60_000);
test('coupure : la charge en main et le travail survivent à un redémarrage, la paie aussi', async () => {
  let v = await pieton(); const o = trouver('fragile'); aller(v, o.de.p); await pause(200); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); const t = await jusqua(() => cours(v)[0]?.pret && cours(v)[0], 'charge'), i = b.serveur.etat.objets.get(t.objets[0]!)!; P().deplacer(i, { at: 'main', player: v.id }); const s = v.session;
  await b.redemarrer(); v = await Voyageur.arriver(b.port, undefined, s); expect(v.hello.travaux.miens[0]!.o.id).toBe(o.id); expect(v.tenu()?.id).toBe(i.id); const u = cours(v)[0]!; aller(v, o.vers.p); route(u);
  for (const id of u.objets) if (id !== i.id) P().deplacer(b.serveur.etat.objets.get(id)!, { at: 'monde', p: [o.vers.p[0], surfaceY(o.vers.p[0], o.vers.p[2]), o.vers.p[2]], yaw: 0 }); await pause(150); const avant = v.me.credits; await v.faire({ k: 'travail', ordre: 'finir', id: o.id }); await pause(100); const apres = v.me.credits; expect(apres).toBe(avant + o.prime);
  await b.redemarrer(); v = await Voyageur.arriver(b.port, undefined, s); expect(v.me.credits).toBe(apres); expect(v.hello.travaux.miens.length).toBe(0); expect(v.hello.items.some((q) => q.fret)).toBe(false); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).ok).toBe(false); await v.partir();
}, 90_000);
test('ramener une remorque : confiée, jamais gardée', async () => {
  const v = await pieton(), o = trouver('remorque'); aller(v, tableau(o).p); await pause(200); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); expect(cours(v)[0]!.module).toBe(null); aller(v, o.de.p); const id = await jusqua(() => cours(v)[0]?.module, 'remorque sur place', 15_000); await pause(300);
  const m = b.serveur.etat.modules.get(id)!; expect(m.e.owner).toBe(v.id); expect(v.modules.get(id)?.travail).toBe(o.id); expect((await v.envoyer({ k: 'nommer', module: id, name: 'À moi' })).ok).toBe(false); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).ok).toBe(false);
  const g = P().gabarits([m]), q = o.vers.p; P().poserConvoi([m], [{ p: [q[0] + 3, surfaceY(q[0] + 3, q[2]) + 0.1, q[2]], q: [0, 0, 0, 1] }]); void g; aller(v, [q[0] - 3, 0, q[2]]); await pause(2500); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/par la route/); route(cours(v)[0]!); const avant = v.me.credits, r = await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id }); expect(r.why).toMatch(/Remorque rendue/); await pause(100); expect(v.me.credits).toBeGreaterThan(avant); expect(b.serveur.etat.modules.has(id)).toBe(false); expect(v.modules.has(id)).toBe(false); await v.partir();
}, 60_000);
test('réparer coûte des matériaux et se fait en trois gestes ; sans matériaux, on le dit', async () => {
  const v = await pieton(), o = trouver('reparer'), f = b.fiche(v); aller(v, o.de.p); await pause(150); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); aller(v, o.vers.p); await pause(700); /* la prime de découverte du lieu tombe avant le relevé des crédits */ expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/par la route/); route(cours(v)[0]!);
  b.serveur.etat.solde(f, 0, -f.mat, { genre: 'essai' }); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/matériaux/); b.serveur.etat.solde(f, 0, 10, { genre: 'essai' }); const avant = f.credits;
  for (let k = 0; k < 3; k++) { await v.faire({ k: 'travail', ordre: 'finir', id: o.id }); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).ok).toBe(false); await pause(1700); } expect(f.mat).toBe(10 - o.mat!); expect(f.credits).toBe(avant + o.prime); await v.partir();
}, 60_000);
test('photo : sur place, tournée vers le lieu, une fois par personne ; une invitation ne vaut pas la route', async () => {
  const v = await pieton(), o = trouver('photo'), s = P().sessions.get(v.id)!; aller(v, o.de.p); await pause(150); await v.faire({ k: 'travail', ordre: 'prendre', id: o.id }); aller(v, [o.vers.p[0] + 14, 0, o.vers.p[2]]); await pause(150); expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/par la route/); route(cours(v)[0]!);
  s.yaw = Math.PI / 2; expect((await v.envoyer({ k: 'travail', ordre: 'finir', id: o.id })).why).toMatch(/Tournez-vous/); s.yaw = -Math.PI / 2; await v.faire({ k: 'travail', ordre: 'finir', id: o.id }); expect(b.fiche(v).photos).toContain(o.vers.id); await v.partir();
}, 60_000);
test('à deux : la course se partage, chacun gagne plus ; un passant de dernière minute n’a rien', async () => {
  const a = await pieton(), c = await pieton(), d = await pieton(), o = trouver('convoi'); aller(a, o.de.p); await pause(150); await a.faire({ k: 'travail', ordre: 'prendre', id: o.id }); const t = cours(a)[0]!; route(t); t.aides[c.id] = { m: o.metres, volant: o.metres }; t.aides[d.id] = { m: 40, volant: 40 };
  for (const v of [a, c, d]) aller(v, o.vers.p); const u = a.voiture(); const s = P().sessions.get(a.id)!; const m = P().etat.convoi(u.id); P().poserConvoi(m, placeRoute([o.vers.p[0], surfaceY(o.vers.p[0], o.vers.p[2]), o.vers.p[2]], P().gabarits(m), [])!); s.siege = { module: u.id, seat: 0 }; await a.tenir([8, 0, 0, 1, 0, 0], 3500);
  const av = [a, c, d].map((v) => b.fiche(v).credits), r = await a.faire({ k: 'travail', ordre: 'finir', id: o.id }), p = paieDe(o, 1, 1, 1, 1); expect(r.why).toMatch(/à 2/); expect([a, c, d].map((v, k) => b.fiche(v).credits - av[k]!)).toEqual([p.preneur, p.aide, 0]); expect(p.preneur).toBeGreaterThan(paieDe(o, 1, 1).preneur); for (const v of [a, c, d]) await v.partir();
}, 60_000);
test('la paie s’use au même endroit sans jamais s’éteindre ; les notes existent', () => {
  expect([0, 1, 2, 3, 9].map(usureDe)).toEqual([1, 1, 0.85, 0.7, 0.4]); let n = 0; for (let p = 0; p < 60; p++) { if (noteDe('epave:essai', [G().x, G().y, G().z], p)) n++; expect(noteDe('tas:moteur_sol:essai', [G().x, G().y, G().z], p)).toBeNull(); } expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(35);
});
test('un petit choc abîme un peu, un grand ne détruit pas tout', () => {
  for (const g of ['fragile', 'lourde', 'remorque'] as const) { expect(casseDe(g, 1.4), 'un cahot').toBe(0); expect(casseDe(g, 2.5), 'un frôlement').toBeLessThan(0.1); expect(casseDe(g, 4), 'un vrai choc se paie').toBeGreaterThan(0.05); expect(casseDe(g, 40), 'même très fort').toBeLessThanOrEqual(0.35); }
});
test('colis abîmés : des neufs au point de départ, sans frais ni double ; à refaire en entier', async () => {
  const v = await pieton(), o = trouver('fragile'), ordre = (q: 'prendre' | 'finir' | 'refaire') => v.envoyer({ k: 'travail', ordre: q, id: o.id }); aller(v, o.de.p); await pause(200); expect((await ordre('refaire')).ok, 'pas encore pris').toBe(false); await ordre('prendre'); const t = await jusqua(() => cours(v)[0]?.pret && cours(v)[0], 'charge'); expect((await ordre('refaire')).why, 'rien d’abîmé').toMatch(/abîmé/);
  const vieux = [...t.objets], credits = b.fiche(v).credits; P().deplacer(b.serveur.etat.objets.get(vieux[0]!)!, { at: 'module', module: v.caravane().id, p: [0, 0.6, 0], yaw: 0, on: null }); t.etat = 0; route(t); aller(v, [o.de.p[0] + 900, 0, o.de.p[2]]); await pause(150); expect((await ordre('refaire')).why, 'trop loin').toContain(o.de.label);
  aller(v, o.de.p); await pause(200); const r = await ordre('refaire'); expect(r.ok, r.why).toBe(true); await jusqua(() => t.pret, 'neufs'); expect(t).toMatchObject({ etat: 1, parcouru: 0 }); expect(t.objets.length).toBe(o.fret!.n); expect(vieux.some((id) => b.serveur.etat.objets.has(id)), 'les abîmés sont repris').toBe(false); expect(t.trajet, 'la route est à refaire').toBe(0); expect([...b.serveur.etat.objets.values()].filter((i) => i.fret?.travail === o.id).length).toBe(o.fret!.n); expect(b.fiche(v).credits, 'une prime de découverte a pu tomber').toBeGreaterThanOrEqual(credits);
  aller(v, o.vers.p); await pause(150); expect((await ordre('finir')).ok, 'il faut refaire la route').toBe(false); b.serveur.etat.objets.delete(t.objets[0]!); aller(v, o.de.p); await pause(200); expect((await ordre('refaire')).ok, 'perdu : pareil').toBe(true); await v.partir();
}, 60_000);
test('les colis apparaissent toujours à la vue de qui les attend, jamais derrière un mur ou un panneau', () => {
  const g = actif!.gen, x = G().x + actif!.ox, z = G().z + actif!.oz, places = (P().travaux as unknown as { places(w: Vec3, n: number, cap: number): Vec3[] }); let n = 0; const caches: string[] = [];
  for (const l of g.lieuxDans(x - 2500, z - 2500, x + 2500, z + 2500).slice(0, 12)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5); if (!q) continue; P().chargerSol([l.x - actif!.ox, l.y, l.z - actif!.oz]); for (const o of annonces(q, 100)) { if (!o.fret) continue; for (let c = 0; c < 8; c++) { const w: Vec3 = [o.de.p[0], surfaceY(o.de.p[0], o.de.p[2]), o.de.p[2]]; for (const p of places.places(w, 4, c * Math.PI / 4)) { n++; const d = Math.hypot(p[0] - w[0], p[2] - w[2]), m = { x: (p[0] + w[0]) / 2, z: (p[2] + w[2]) / 2, hx: 0.05, hz: d / 2, yaw: Math.atan2(p[0] - w[0], p[2] - w[2]) }; if (murs(m.x, m.z, d / 2 + 1, w[1]).some((k) => chevauche(k, m))) caches.push(`${o.de.label} ${p.map((k) => k.toFixed(1))}`); } } } }
  expect(n).toBeGreaterThan(30); expect(caches).toEqual([]);
});
