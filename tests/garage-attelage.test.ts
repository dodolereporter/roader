/** Les véhicules du garage, sur le vrai serveur : construits, attelés à la main, sans panne d'origine, et accordés au chargement. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { boiteForcee, capotForce, layoutOf, mecaOrigine, MODELES, modeleDe, MOTEURS, newParts, prevenir, RADIATEURS, specModele, type CleModele, type CleMoteur } from '@roader/content';
import { behind } from '@roader/physics';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const AUTOS = (Object.keys(MODELES) as CleModele[]).filter((k) => modeleDe(k).auto), REM = (Object.keys(MODELES) as CleModele[]).filter((k) => !modeleDe(k).auto), moteurDe = (k: CleModele) => modeleDe(k).moteur as CleMoteur;

test.each(AUTOS)('%s : le moteur d’origine ne force ni la boîte, ni le radiateur, ni le capot', (k) => {
  const o = moteurDe(k), m = mecaOrigine(newParts('utilitaire'), k); expect(m.moteur!.cle).toBe(o); expect(boiteForcee(m)).toBe(0); expect(MOTEURS[o].chaleur).toBeLessThan(RADIATEURS[m.radiateur!.cle].kw); expect(capotForce(m, k)).toBe(false); expect(prevenir(m, o, k)).toBe('');
});

describe('sur le serveur', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2591); }); afterAll(() => b.fermer());
  test.each(AUTOS.map((k, i) => [k, REM[i % REM.length]!] as const))('%s attelle %s', async (k, r) => {
    const a = await Voyageur.arriver(b.port), P = b.serveur.partie; await a.faire({ k: 'descendre' }); b.fiche(a).credits = 5000;
    const id = String((await a.faire({ k: 'construire', kind: 'utilitaire', modele: k, name: 'Essai', color: '#b23a2e' })).data), rem = String((await a.faire({ k: 'construire', kind: 'plateau', modele: r, name: 'Remorque', color: '#b23a2e' })).data);
    expect(boiteForcee(P.etat.modules.get(id)!.e.meca!)).toBe(0);
    await jusqua(() => P.vitesse(id) < 0.05 && P.vitesse(rem) < 0.05, 'véhicules posés'); const A = P.corps(id)!, B = P.corps(rem)!; P.sim.setPose(B, behind(P.sim.pose(A), A.lay, B.lay));
    await pause(300); await jusqua(() => P.vitesse(id) < 0.3 && P.vitesse(rem) < 0.3, 'remorque posée'); b.pres(a, id, [specModele(k).wid / 2 + 0.7, 0, layoutOf(specModele(k)).rear[2]]);
    const h = await a.envoyer({ k: 'atteler', front: id, rear: rem }); expect(h.ok, h.why).toBe(true); await jusqua(() => a.modules.get(rem)!.tow === id, 'attelage vu'); await pause(600); expect(P.vitesse(id)).toBeLessThan(0.6); await a.partir();
  });
  test('un camion d’avant la correction reçoit sa boîte au chargement ; un moteur changé reste comme il est', async () => {
    const a = await Voyageur.arriver(b.port); await a.faire({ k: 'descendre' }); b.fiche(a).credits = 5000; const ids: string[] = [];
    for (const k of ['camion', 'sport'] as const) ids.push(String((await a.faire({ k: 'construire', kind: 'utilitaire', modele: k, name: 'Ancien', color: '#b23a2e' })).data));
    const vieillir = (id: string, moteur?: CleMoteur) => { const m = b.serveur.etat.modules.get(id)!.e.meca!; m.boite = { cle: 'cinq', cond: 0.4 }; m.radiateur!.cle = 'moyen'; if (moteur) m.moteur!.cle = moteur; b.serveur.etat.sale('modules', id); }; vieillir(ids[0]!); vieillir(ids[1]!, 'quatre16'); await a.partir(); await b.redemarrer();
    const [c, s] = ids.map((i) => b.serveur.etat.modules.get(i)!.e.meca!); expect(c!.boite).toEqual({ cle: 'huitCamion', cond: 1 }); expect(c!.radiateur!.cle).toBe('grand'); expect(s!.boite!.cle).toBe('cinq'); expect(s!.moteur!.cle).toBe('quatre16');
  });
});
