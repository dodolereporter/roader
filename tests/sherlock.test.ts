/** Sherlock se mérite : absent au départ, trouvé à pied, posé par son découvreur, gardé d'une partie à l'autre. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { defaultSpec, placePlanche, surPlanche, TENUES, tenueCachee, type ItemEnt, type Vec3 } from '@roader/content';
import { checkPlace } from '@roader/physics';
import { cachettes, flat } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const miens = (v: Voyageur) => [...v.items.values()].filter((i) => i.def === 'sherlock' && i.owner === v.id);
describe('règles', () => {
  const spec = defaultSpec('utilitaire'), un = (id: string) => ({ id, def: 'sherlock', state: {}, loc: { at: 'module', module: 'v', p: placePlanche(0.25), yaw: 0, on: null } }) as unknown as ItemEnt;
  test('la planche de bord n’accepte pas une lampe de salon, et un seul Sherlock par place', () => {
    const p = placePlanche(0.25), q = placePlanche(0.9); expect(surPlanche('utilitaire', 'sherlock', p)).toBe(true); expect(surPlanche('utilitaire', 'lampe', p)).toBe(false); expect(surPlanche('caravane', 'sherlock', p)).toBe(false);
    expect(checkPlace(spec, [], un('a'), p, 0, null)).toBeNull(); expect(checkPlace(spec, [un('b')], un('a'), p, 0, null)).toBe('La place est prise'); expect(checkPlace(spec, [un('b')], un('a'), q, 0, null)).toBeNull(); expect(checkPlace(spec, [], un('a'), [p[0], 0.9, p[2]], 0, null)).not.toBeNull();
  });
  test('objets de bord : même planche que Sherlock, deux crochets au rétroviseur, rien ailleurs', () => {
    const mis = (id: string, def: string, x: number) => ({ ...un(id), def, loc: { at: 'module', module: 'v', p: placePlanche(x, def), yaw: 0, on: null } }) as unknown as ItemEnt, ok = (l: ItemEnt[], i: ItemEnt) => checkPlace(spec, l, i, (i.loc as { p: Vec3 }).p, 0, null);
    const chat = mis('c', 'chat_porcelaine', 0.25), reve = mis('r', 'attrape_reves', -1), grelots = mis('g', 'grelots_cuir', 1);
    expect(ok([], chat)).toBeNull(); expect(ok([un('s')], chat)).toBe('La place est prise'); expect(ok([chat], un('s'))).toBe('La place est prise'); expect(ok([chat, reve], grelots)).toBeNull(); expect(ok([reve], mis('x', 'cadre_retro', -1))).toBe('La place est prise');
    expect(checkPlace(spec, [], reve, placePlanche(0.25), 0, null)).not.toBeNull(); expect(checkPlace(spec, [], chat, placePlanche(1, 'attrape_reves'), 0, null)).not.toBeNull(); expect(surPlanche('caravane', 'chat_porcelaine', placePlanche(0.25))).toBe(false);
  });
  test('chaque cachette donne une tenue nouvelle, jusqu’à la collection entière', () => { const c = { vus: [] as string[], tenues: [] as (typeof TENUES)[number][] }; expect(tenueCachee('x', true, c)).toBe('hiver'); for (let i = 0; i < 9; i++) { const t = tenueCachee('c' + i, i === 3, c); if (t) c.tenues.push(t); } expect([...c.tenues].sort()).toEqual([...TENUES].sort()); expect(tenueCachee('z', false, c)).toBeNull(); });
});
describe('en jeu', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2747); }, 30000); afterAll(() => b.fermer());
  const pres = (v: Voyageur, id: string) => { const c = cachettes(flat('garage').x, flat('garage').z, 5000).find((q) => q.id === id)!; b.placer(v, [c.x, c.y, c.z] as Vec3); };
  test('départ sans rien, découverte à pied, pose au tableau de bord, un ami le voit et trouve le sien, tout survit au redémarrage', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), planche = placePlanche(0.25);
    expect(miens(a)).toEqual([]); expect(a.me.sherlock).toBeUndefined(); await a.faire({ k: 'descendre' }); expect((await a.envoyer({ k: 'examiner', what: 'sherlock-ponton' })).ok).toBe(false); expect((await a.envoyer({ k: 'examiner', what: 'sherlock:9,9:0' })).ok).toBe(false); expect(miens(a)).toEqual([]);
    pres(a, 'sherlock-ponton'); await a.faire({ k: 'examiner', what: 'sherlock-ponton' }); await jusqua(() => a.tenu()?.def === 'sherlock' && a.me.sherlock, 'Sherlock en main'); expect((await a.envoyer({ k: 'examiner', what: 'sherlock-ponton' })).ok).toBe(false); expect(miens(a).length).toBe(1);
    // de dehors, la planche se refuse ; assis à l'avant, elle l'accueille
    const s = miens(a)[0]!, v = a.voiture(); b.pres(a, v.id); await pause(1200); expect((await a.envoyer({ k: 'poser', item: s.id, module: v.id, p: planche, yaw: 3, on: null })).ok).toBe(false);
    await a.faire({ k: 'assoir', module: v.id, seat: 0 }); await a.faire({ k: 'poser', item: s.id, module: v.id, p: planche, yaw: 3, on: null });
    await c.faire({ k: 'descendre' }); b.pres(c, v.id); const vu = await jusqua(() => { const i = c.items.get(s.id); return i?.loc.at === 'module' && i; }, 'vu par l’ami'); expect(vu.loc).toMatchObject({ module: v.id, p: planche }); expect(c.me.sherlock).toBeUndefined();
    // la même cachette attend encore l'ami
    pres(c, 'sherlock-ponton'); await c.faire({ k: 'examiner', what: 'sherlock-ponton' }); await jusqua(() => miens(c).length === 1, 'celui de l’ami');
    pres(c, 'sherlock-longue-vue'); await c.faire({ k: 'examiner', what: 'sherlock-longue-vue' }); await jusqua(() => miens(c).length === 2, 'autre tenue'); expect(new Set(miens(c).map((i) => i.tenue ?? 'base')).size).toBe(2);
    await a.partir(); await c.partir(); await b.redemarrer(); await a.entrer(); const r = a.items.get(s.id)!; expect(r.loc).toMatchObject({ at: 'module', module: v.id, p: planche }); expect(a.me.sherlock).toEqual({ vus: ['sherlock-ponton'], tenues: ['base'] });
    await a.faire({ k: 'prendre', item: s.id }); await jusqua(() => a.tenu()?.id === s.id, 'repris'); await a.partir();
  }, 40000);
  test('parties d’avant : une page de découverte vaut un Sherlock, les autres n’ont rien', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port); b.serveur.etat.noter(b.fiche(a), 'sherlock-longue-vue', 'Il était là.', true); await a.partir(); await c.partir(); await b.serveur.etat.sauver(); await b.redemarrer();
    await a.entrer(); await c.entrer(); expect(miens(a).map((i) => i.loc.at)).toEqual(['consigne']); expect(a.me.sherlock?.vus).toEqual(['sherlock-longue-vue']); expect(miens(c)).toEqual([]); expect(c.me.sherlock).toBeUndefined(); await a.partir(); await c.partir();
  }, 30000);
});
