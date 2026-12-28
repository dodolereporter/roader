/** Vitres ouvrantes et ligne d'échappement : règles pures et action côté serveur. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { banc, Voyageur, type Banc } from './serveur.outils.ts';
import { bruitEchappement, echappementDe, fumeeDe, mecaNeuve, newParts } from '@roader/content';
import { acte } from '../apps/server/src/valide.ts';
import { embrunsDe, poussiereDe, SOLS } from '../apps/client/src/game/roulage.ts';
import { MATIERE } from '../apps/client/src/audio/lieu.ts';

const neuve = () => mecaNeuve(newParts('utilitaire', 1));
describe('échappement', () => {
  it('se tait neuf, gronde percé, hurle démonté, et ne fait rien sur un moteur électrique', () => {
    const m = neuve(); expect(bruitEchappement(m)).toBe(0); m.echappement!.cond = 0.2; const perce = bruitEchappement(m); expect(perce).toBeGreaterThan(0.3); m.echappement = null; expect(bruitEchappement(m)).toBe(1); expect(perce).toBeLessThan(1); m.moteur!.cle = 'electro60'; expect(bruitEchappement(m)).toBe(0); expect(fumeeDe(m, 0.1, 1, -5)).toEqual({ noire: 0, bleue: 0, blanche: 0 });
  });
  it('les véhicules d’avant ont une ligne sans qu’on y touche', () => { const m = neuve(); delete m.echappement; expect(echappementDe(m)).toBeTruthy(); });
  it('la fumée suit le moteur : noire au gazole en charge, bleue quand il est usé, blanche à froid', () => {
    const m = neuve(); m.moteur!.cle = 'diesel21'; m.t = 90; expect(fumeeDe(m, 0.9, 1, 15).noire).toBeGreaterThan(fumeeDe(m, 0.9, 0.1, 15).noire); m.moteur!.cle = 'quatre16'; expect(fumeeDe(m, 0.9, 1, 15).noire).toBe(0); expect(fumeeDe(m, 0.15, 1, 15).bleue).toBeGreaterThan(0.3); expect(fumeeDe(m, 0.95, 1, 15).bleue).toBe(0); m.t = 10; expect(fumeeDe(m, 0.9, 0, 0).blanche).toBeGreaterThan(0.3);
  });
});
describe('messages', () => {
  it('le serveur accepte la vitre et la ligne d’échappement, et rien d’autre', () => { expect(acte({ k: 'module', module: 'm_a', set: { vitreG: true, autre: true } })).toEqual({ k: 'module', module: 'm_a', set: { vitreG: true } }); expect(acte({ k: 'deposer', module: 'm_a', quoi: 'echappement' })).toMatchObject({ quoi: 'echappement' }); expect(() => acte({ k: 'deposer', module: 'm_a', quoi: 'volant' })).toThrow(); });
});
describe('roulage', () => {
  it('poussière à sec, embruns sur chaussée mouillée, jamais l’inverse', () => {
    expect(poussiereDe('terre', 20, 0)).toBeGreaterThan(0.9); expect(poussiereDe('terre', 20, 0.8)).toBe(0); expect(poussiereDe('asphalte', 30, 0)).toBe(0); expect(poussiereDe('terre', 1, 0)).toBe(0); expect(embrunsDe('asphalte', 25, 0.8)).toBeGreaterThan(0.6); expect(embrunsDe('asphalte', 25, 0)).toBe(0); expect(embrunsDe('terre', 25, 1)).toBe(0); expect(embrunsDe('asphalte', 5, 1)).toBe(0);
  });
  it('chaque sol des biomes a sa poussière', () => { for (const s of Object.values(MATIERE)) expect(SOLS[s], s).toBeTruthy(); });
});
describe('en partie', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2594); }); afterAll(() => b.fermer());
  it('la vitre se baisse de l’intérieur, et les autres la voient', async () => {
    const a = await Voyageur.arriver(b.port), id = a.voiture().id; await a.faire({ k: 'module', module: id, set: { vitreG: true } }); expect(a.voiture().state.vitreG).toBe(true); await a.faire({ k: 'module', module: id, set: { vitreG: false } }); expect(a.voiture().state.vitreG).toBe(false);
    await a.faire({ k: 'descendre' }); expect((await a.envoyer({ k: 'module', module: id, set: { vitreG: true } })).why).toMatch(/montez à bord/); await a.partir();
  });
  it('la ligne d’échappement se démonte par l’arrière et se remonte, la même pièce', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), id = u.id, P = b.serveur.partie; await a.faire({ k: 'descendre' }); b.pres(a, id, [1.6, 0, -2.3]); await a.faire({ k: 'deteler', rear: c.id });
    b.pres(a, id, [0, 0, u.spec.len / 2 + 1.5]); expect((await a.envoyer({ k: 'deposer', module: id, quoi: 'echappement' })).why).toMatch(/arrière/);
    b.pres(a, id, [1.2, 0, -u.spec.len / 2 - 0.5]); await a.faire({ k: 'deposer', module: id, quoi: 'echappement' }); const i = P.etat.tenu(a.id)!; expect(i.def).toBe('silencieux'); expect(bruitEchappement(a.voiture().meca!)).toBe(1); expect(P.corps(id)!.elan.force).toBeGreaterThan(0);
    await a.faire({ k: 'reposer', module: id, item: i.id }); expect(a.voiture().meca!.echappement!.id).toBe(i.id); expect(P.etat.tenu(a.id)).toBeFalsy(); await a.partir();
  });
});
