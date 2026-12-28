/** Sous le capot : tout se démonte, tout se remonte, tout moteur va sur tout véhicule, et rien ne se perd en route. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { boiteForcee, capotForce, elanDe, etatNeuf, froidDe, ITEMS, itemDef, MOTEURS, mecaNeuve, muet, newParts, objetDe, ORGANES, pieceMeca, PORTES, prevenir, type CleMoteur, type ItemKey, type Meca } from '@roader/content';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

const CLES = Object.keys(MOTEURS) as CleMoteur[], neuf = (cle: CleMoteur = 'quatre11'): Meca => { const m = mecaNeuve(newParts('utilitaire', 1, 'Essai')); return { ...m, moteur: { ...m.moteur!, cle } }; };

describe('règles pures', () => {
  test('jamais touché ou remonté à l’identique : même conduite qu’avant', () => {
    const p = newParts('utilitaire', 1, 'Essai'), a = elanDe(p), b = elanDe(p, mecaNeuve(p)); expect(b.kg).toBe(0); expect(b.puissance).toBeCloseTo(a.puissance, 1); expect(b.force).toBeCloseTo(a.force, 1);
  });
  test('tout moteur tourne dans le fourgon ; les gros le paient', () => {
    const p = newParts('utilitaire', 1, 'Essai'); for (const c of CLES) { const m = neuf(c), e = elanDe(p, m); expect(muet(m), c).toBe(null); expect(e.puissance, c).toBeGreaterThan(0.2); expect(e.force, c).toBeGreaterThan(0.3); expect(Number.isFinite(e.kg)).toBe(true); }
    expect(elanDe(p, neuf('camion60')).kg).toBeGreaterThan(300); expect(capotForce(neuf('camion60'))).toBe(true); expect(boiteForcee(neuf('camion60'))).toBeGreaterThan(boiteForcee(neuf('quatre11'))); expect(prevenir(neuf(), 'camion60')).toMatch(/capot ne fermera plus/);
  });
  test('ce qui manque se dit et se sent', () => {
    const p = newParts('utilitaire', 1, 'Essai'), sans = (o: Partial<Meca>) => ({ ...neuf(), ...o }); for (const m of [sans({ moteur: null }), sans({ batterie: null }), sans({ bougies: null }), sans({ panne: true })]) { expect(muet(m)).toBeTruthy(); expect(elanDe(p, m).force).toBe(0); }
    expect(froidDe(sans({ courroie: null }))).toBeLessThan(froidDe(neuf()) / 3); expect(froidDe(sans({ radiateur: null }))).toBeLessThan(0.1); expect(muet({ ...neuf('diesel21'), bougies: null })).toBe(null);
  });
  test('chaque pièce est un objet du jeu, et chaque objet retrouve sa pièce', () => {
    for (const c of CLES) for (const g of [...ORGANES, 'moteur'] as const) { const m = neuf(c), k = objetDe(m, g); expect(ITEMS[k as keyof typeof ITEMS], k).toBeTruthy(); expect(pieceMeca(k)?.genre).toBe(g); expect(etatNeuf(k)).toBeTruthy(); }
    for (const c of CLES) expect(Object.keys(etatNeuf(('moteur_' + c) as ItemKey)!.organes!).sort()).toEqual([...PORTES[c]].sort());
  });
});

describe('à la main', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2578); }); afterAll(() => b.fermer());
  const P = () => b.serveur.partie;
  const nez = async () => { const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(); await a.faire({ k: 'descendre' }); b.pres(a, u.id, [1.6, 0, -2.3]); await a.faire({ k: 'deteler', rear: c.id }); return { a, id: u.id, devant: () => b.pres(a, u.id, [0, 0, u.spec.len / 2 + 0.9]), m: () => a.voiture().meca!, tenu: () => P().etat.tenu(a.id)! }; };

  test('capot fermé : on ne démonte rien ; ouvert : la même pièce sort et revient', async () => {
    const { a, id, devant, m, tenu } = await nez(); b.pres(a, id, [0, 0, -4]); expect((await a.envoyer({ k: 'capot', module: id, open: true })).why).toMatch(/Approchez/); devant();
    expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'batterie' })).why).toMatch(/Ouvrez/); await a.faire({ k: 'capot', module: id, open: true }); expect(m().capot).toBe(true);
    expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'alternateur' })).why).toMatch(/courroie/);
    await a.faire({ k: 'deposer', module: id, quoi: 'batterie' }); const i = tenu(); expect(i.def).toBe('mec_batterie'); expect(m().batterie).toBe(null); expect(P().corps(id)!.elan.force).toBe(0); expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'courroie' })).why).toMatch(/mains pleines/);
    await a.faire({ k: 'reposer', module: id, item: i.id }); expect(m().batterie!.id).toBe(i.id); expect(P().corps(id)!.elan.force).toBeGreaterThan(0); expect(P().etat.objets.get(i.id)!.loc.at).toBe('installe'); await a.partir();
  });
  test('le moteur ne sort qu’au garage, batterie et radiateur ôtés ; un autre prend sa place et reste après un aller-retour', async () => {
    const { a, id, devant, m, tenu } = await nez(); devant(); await a.faire({ k: 'capot', module: id, open: true }); expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'moteur' })).ok).toBe(false);
    b.surPont(id); await pause(900); devant(); if (!m().capot) await a.faire({ k: 'capot', module: id, open: true }); expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'moteur' })).why).toMatch(/batterie/);
    const pieces: string[] = [];
    for (const q of ['batterie', 'radiateur'] as const) { await a.faire({ k: 'deposer', module: id, quoi: q }); pieces.push(tenu().id); P().deplacer(tenu(), { at: 'consigne', player: a.id }); }
    await a.faire({ k: 'deposer', module: id, quoi: 'moteur' }); const vieux = tenu(); expect(vieux.def).toBe('moteur_quatre16'); expect(vieux.meca!.organes!.bougies).toBeTruthy(); expect(m().moteur).toBe(null); P().deplacer(vieux, { at: 'consigne', player: a.id });
    const gros = P().etat.creerObjet('moteur_camion60' as ItemKey, a.id, { at: 'main', player: a.id }, '#888888', 'Casse'); gros.meca = etatNeuf(gros.def)!; P().majObjet(gros); const kg = P().corps(id)!.elan.kg;
    await a.faire({ k: 'reposer', module: id, item: gros.id }); expect(m().moteur!.cle).toBe('camion60'); expect(P().corps(id)!.elan.kg).toBeGreaterThan(kg + 300); expect(muet(m())).toMatch(/batterie/i);
    for (const q of pieces) { const i = P().etat.objets.get(q)!; P().deplacer(i, { at: 'main', player: a.id }); await a.faire({ k: 'reposer', module: id, item: q }); } expect(muet(m())).toBe(null); expect(P().corps(id)!.elan.force).toBeGreaterThan(0);
    expect(itemDef(gros.def).mass).toBeGreaterThan(400); expect(P().etat.objets.get(vieux.id)!.loc.at).toBe('consigne'); await a.partir();
  });
});
