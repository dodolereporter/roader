/** Boîte de vitesses : elle se dépose et se remonte sous le véhicule levé ; toute boîte va partout, avec ses conséquences, sans perte ni doublon. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { boiteForcee, elanDe, itemDef, mecaDe, muet, prevenirBoite, rapports, type ItemKey, type Vec3 } from '@roader/content';
import { PONT, PONTS, pontMonde } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2585); }, 60_000); afterAll(() => b.fermer());
test('dépose par en dessous, rien ne passe aux roues, une coupure n’y change rien', async () => {
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), id = u.id, E = () => b.serveur.etat, P = () => b.serveur.partie, m = () => mecaDe(E().modules.get(id)!.e), dessous = () => { const s = [...P().sessions.values()].find((q) => q.f.id === a.id)!; P().mettreAPied(s, pontMonde(PONTS[0]!, 0, 0.02, 0) as Vec3); };
  const lever = async () => { b.surPont(id); await pause(1000); b.auBoitier(a); await a.faire({ k: 'pont', pont: 'garage', ordre: 'monter' }); await jusqua(() => P().ponts.hauteur('garage') === PONT.course, 'pont en haut', 14000); };
  const donner = (def: ItemKey, cond: number) => E().creerObjet(def, a.id, { at: 'main', player: a.id }, itemDef(def).color, 'Essai', { meca: { cond } } as never);
  await a.faire({ k: 'descendre' }); b.pres(a, id, [1.6, 0, -2.3]); await pause(1200); await a.faire({ k: 'deteler', rear: c.id });
  b.surPont(id); await pause(1000); b.auBoitier(a); expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'boite' })).why).toMatch(/Montez d’abord le pont/); await lever();
  expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'boite' })).why).toMatch(/Passez dessous/); dessous(); const base = m().boite!.cle, usure = m().boite!.cond;
  await a.faire({ k: 'deposer', module: id, quoi: 'boite' }); const v = E().tenu(a.id)!; expect(v.def).toBe('mec_boite_' + base); expect(v.meca!.cond).toBeCloseTo(usure, 2); expect(m().boite).toBe(null); expect(muet(m())).toMatch(/Sans boîte/);
  expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'boite' })).ok).toBe(false); P().deplacer(v, { at: 'consigne', player: a.id }); await E().sauver(); await a.partir();
  // coupure pendant que la boîte est au dépôt : elle y reste, le véhicule attend
  await b.redemarrer(); expect(m().boite).toBe(null); expect(E().objets.get(v.id)!.loc.at).toBe('consigne');
}, 90_000);
test('toute boîte va partout : elle change la force, l’allure et s’use si elle est trop faible', async () => {
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), id = u.id, E = () => b.serveur.etat, P = () => b.serveur.partie, m = () => mecaDe(E().modules.get(id)!.e);
  await a.faire({ k: 'descendre' }); b.pres(a, id, [1.6, 0, -2.3]); await pause(1200); await a.faire({ k: 'deteler', rear: c.id }); b.surPont(id); await pause(1000); b.auBoitier(a); await a.faire({ k: 'pont', pont: 'garage', ordre: 'monter' }); await jusqua(() => P().ponts.hauteur('garage') === PONT.course, 'pont en haut', 14000);
  const s = [...P().sessions.values()].find((q) => q.f.id === a.id)!; P().mettreAPied(s, pontMonde(PONTS[0]!, 0, 0.02, 0) as Vec3); const vus = new Set<string>(), forces: number[] = [];
  for (const cle of ['quatre', 'cinqCourte', 'six', 'huitCamion', 'reducteur'] as const) {
    const def = `mec_boite_${cle}` as ItemKey, i = E().creerObjet(def, a.id, { at: 'main', player: a.id }, itemDef(def).color, 'Essai', { meca: { cond: 0.8 } }); await a.faire({ k: 'reposer', module: id, item: i.id });
    expect(m().boite).toEqual({ id: i.id, cle, cond: 0.8 }); expect(E().objets.get(i.id)!.loc.at).toBe('installe'); const vieux = E().tenu(a.id)!; expect(vus.has(vieux.id)).toBe(false); vus.add(vieux.id); P().deplacer(vieux, { at: 'consigne', player: a.id });
    expect(muet(m())).toBe(null); forces.push(elanDe(E().modules.get(id)!.e.parts, m(), u.spec.modele).force); expect(rapports(m(), u.spec.modele).force).toBeGreaterThanOrEqual(0.7);
  }
  console.log('forces', forces); expect(new Set(forces).size).toBeGreaterThan(2); expect(vus.size).toBe(5); expect(boiteForcee({ ...m(), boite: { cle: 'quatre', cond: 1 } })).toBeGreaterThan(0); expect(prevenirBoite(m(), 'quatre', u.spec.modele)).toMatch(/s’usera/); expect([...E().objets.values()].filter((i) => i.loc.at === 'installe' && i.def.startsWith('mec_boite_') && i.owner === a.id)).toHaveLength(1); await a.partir();
}, 90_000);
