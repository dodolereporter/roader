/** Boîte à gants et coffre : qui peut ouvrir, d'où, ce qui y tient ; le contenu suit le véhicule, pèse, et ne se perd ni ne se double. */
import { GRACE_PRET, veillerPrets } from '../apps/server/src/prets.ts';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { casierDe, casiersDe, dansCasier, defaultSpec, itemDef, specModele, type CleCasier, type ItemKey, type ItemLoc } from '@roader/content';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2636); }, 60_000); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, S = (v: Voyageur) => P().sessions.get(v.id)!, dans = (m: string, c: CleCasier) => dansCasier(E().objets.values(), m, c), tete = (v: Voyageur) => [...E().modules.values()].find((m) => m.e.owner === v.id && !m.e.tow)!;
const donner = (v: Voyageur, def: ItemKey, loc: ItemLoc = { at: 'main', player: v.id }) => { const i = E().creerObjet(def, v.id, loc, itemDef(def).color, 'Essai'); P().majObjet(i); return i; };
const asseoir = (v: Voyageur, module: string, seat: number) => { const s = S(v); s.siege = { module, seat }; s.walk.aboard = null; };
/** Une mini à la place du fourgon : seuls les petits modèles ont un coffre. */
const mini = (v: Voyageur) => { const m = tete(v); m.e.spec = specModele('mini'); P().reconstruire(m); P().majModule(m, true); return m; };
const derriere = (v: Voyageur, m: string) => b.pres(v, m, [0, 0, -E().modules.get(m)!.e.spec.len / 2 - 1]);

test('chaque véhicule a sa boîte à gants ; le coffre va à ceux qui n’ont ni soute ni benne', () => {
  const l = (s: ReturnType<typeof specModele>) => casiersDe(s).map((c) => c.cle); expect(l(defaultSpec('utilitaire'))).toEqual(['gants']); expect(l(specModele('pickup'))).toEqual(['gants']); expect(l(specModele('camion'))).toEqual(['gants']); for (const k of ['mini', 'sport', 'bus'] as const) expect(l(specModele(k)), k).toEqual(['gants', 'coffre']); expect(l(defaultSpec('caravane'))).toEqual([]);
});
test('boîte à gants : assis à l’avant, quatre places, rien de gros, et refermée pour qui conduit', async () => {
  const v = await Voyageur.arriver(b.port), m = tete(v), id = m.e.id, ranger = (item: string) => v.envoyer({ k: 'caser', item, module: id, casier: 'gants' }); asseoir(v, id, 0);
  const l = []; for (let k = 0; k < 4; k++) { const i = donner(v, 'tasse'); expect((await ranger(i.id)).ok).toBe(true); expect(i.loc).toEqual({ at: 'casier', module: id, casier: 'gants', rang: k }); l.push(i); }
  const cinq = donner(v, 'tasse'); expect((await ranger(cinq.id)).why).toMatch(/pleine/); expect(cinq.loc.at).toBe('main'); await v.faire({ k: 'consigne', item: cinq.id }); await v.faire({ k: 'prendre', item: l[1]!.id }); expect(l[1]!.loc.at).toBe('main'); expect((await ranger(l[1]!.id)).ok, 'la place libérée ressert').toBe(true); expect(l[1]!.loc).toMatchObject({ rang: 1 });
  const vit = vi.spyOn(P(), 'vitesse').mockReturnValue(12); expect((await v.envoyer({ k: 'prendre', item: l[0]!.id })).why).toMatch(/conduisant/); asseoir(v, id, 1); expect((await v.envoyer({ k: 'prendre', item: l[0]!.id })).ok, 'le passager, lui, peut').toBe(true); vit.mockRestore(); await v.faire({ k: 'consigne', item: l[0]!.id });
  b.pres(v, id, [2, 0, 0]); expect((await v.envoyer({ k: 'prendre', item: l[2]!.id })).why).toMatch(/Asseyez-vous/); expect((await v.envoyer({ k: 'consigne', item: l[2]!.id })).ok, 'pas de dépôt à distance').toBe(false); const gros = donner(v, 'banquette'); asseoir(v, id, 1); expect((await ranger(gros.id)).why).toMatch(/trop grand/); await v.partir();
});
test('coffre : à pied derrière, un sac plein y tient, le poids suit', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, corps = () => P().sim.mods.get(id)!, vide = corps().load, sac = donner(v, 'sac_dos'), t = donner(v, 'tasse', { at: 'meuble', meuble: sac.id, rang: 0 });
  b.pres(v, id, [0, 0, 3.4]); expect((await v.envoyer({ k: 'caser', item: sac.id, module: id, casier: 'coffre' })).why).toMatch(/derrière/); derriere(v, id); await v.faire({ k: 'caser', item: sac.id, module: id, casier: 'coffre' }); expect(sac.loc.at).toBe('casier'); expect(corps().load - vide).toBeCloseTo(itemDef('sac_dos').mass + itemDef('tasse').mass, 3);
  await v.faire({ k: 'prendre', item: t.id }); expect(t.loc.at, 'droit dans le sac rangé').toBe('main'); expect(corps().load - vide).toBeCloseTo(itemDef('sac_dos').mass, 3); await v.faire({ k: 'caser', item: t.id, module: id, casier: 'coffre' }); expect(dans(id, 'coffre')).toHaveLength(2); await v.partir();
});
test('un inconnu ne voit ni n’ouvre ; un ami prend, et ce qu’il range doit être au propriétaire', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, x = await Voyageur.arriver(b.port), w = await Voyageur.arriver(b.port, v.hello.invite), t = donner(v, 'tasse', { at: 'casier', module: id, casier: 'coffre', rang: 0 }); m.e.access = 'amis'; derriere(v, id); derriere(x, id); derriere(w, id); await pause(900);
  expect(x.items.has(t.id)).toBe(false); expect(w.items.has(t.id)).toBe(true); expect((await x.envoyer({ k: 'prendre', item: t.id })).ok).toBe(false); const a = donner(w, 'tasse'); expect((await w.envoyer({ k: 'caser', item: a.id, module: id, casier: 'coffre' })).why).toMatch(/l’objet à/); await w.faire({ k: 'consigne', item: a.id });
  await v.faire({ k: 'acces', module: id, access: 'moi' }); await pause(300); expect(w.items.has(t.id), 'refermé, il disparaît chez l’ami').toBe(false); expect((await w.envoyer({ k: 'prendre', item: t.id })).ok).toBe(false); for (const q of [v, w, x]) await q.partir();
});
test('deux mains sur le même objet : une seule l’a, le compte est bon', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, w = await Voyageur.arriver(b.port, v.hello.invite), t = donner(v, 'tasse', { at: 'casier', module: id, casier: 'coffre', rang: 0 }); m.e.access = 'amis'; derriere(v, id); derriere(w, id); await pause(600); const n = E().objets.size;
  const r = await Promise.all([v.envoyer({ k: 'prendre', item: t.id }), w.envoyer({ k: 'prendre', item: t.id })]); expect(r.filter((q) => q.ok)).toHaveLength(1); expect(E().objets.size).toBe(n); expect(t.loc.at).toBe('main'); expect(dans(id, 'coffre')).toHaveLength(0); await w.partir(); await v.partir();
});
test('l’emprunteur coupe : cinq minutes pour revenir, puis l’objet retourne dans le coffre ; son propriétaire peut le reprendre avant', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, w = await Voyageur.arriver(b.port, v.hello.invite), t = donner(v, 'tasse', { at: 'casier', module: id, casier: 'coffre', rang: 3 }); m.e.access = 'amis'; derriere(v, id); derriere(w, id); await pause(600); await w.faire({ k: 'prendre', item: t.id }); const s = S(w); await w.partir(); await pause(300); expect(t.loc.at, 'un instant pour revenir').toBe('main'); (P() as unknown as { liberer(q: typeof s): void }).liberer(s); const absent = (ms: number) => { P().absents.set(w.id, P().t - ms); veillerPrets(P()); }; absent(GRACE_PRET - 5000); expect(t.loc, 'encore attendu').toEqual({ at: 'main', player: w.id }); absent(GRACE_PRET + 1000); expect(t.loc).toEqual({ at: 'casier', module: id, casier: 'coffre', rang: 3 }); expect(t.emprunt).toBeUndefined();
  // le propriétaire est là et le veut tout de suite : rien à attendre, et l’emprunteur de retour ne l’a plus
  await w.entrer(); derriere(w, id); await pause(600); await w.faire({ k: 'prendre', item: t.id }); await w.partir(); await pause(300); expect(t.loc.at).toBe('main'); await v.faire({ k: 'rappeler', item: t.id }); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); expect(t.emprunt).toBeUndefined(); await w.entrer(); await pause(300); expect(w.tenu()?.id).not.toBe(t.id); absent(GRACE_PRET + 1000); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); expect([...E().objets.values()].filter((q) => q.id === t.id)).toHaveLength(1); await w.partir(); await v.partir();
});
test('couvercles : ouverts de la bonne place seulement, vus des autres, refermés par qui prend le volant', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, x = await Voyageur.arriver(b.port), mettre = (q: Voyageur, set: { gants?: boolean; coffre?: boolean }) => q.envoyer({ k: 'module', module: id, set }); derriere(v, id); derriere(x, id); await pause(600);
  expect((await mettre(x, { coffre: true })).ok, 'pas un inconnu').toBe(false); expect((await mettre(v, { gants: true })).why).toMatch(/Asseyez-vous/); expect((await mettre(v, { coffre: true })).ok).toBe(true); await pause(300); expect(x.modules.get(id)!.state.coffre).toBe(true);
  b.pres(v, id, [2, 0, 0]); expect((await mettre(v, { coffre: true })).ok, 'pas de côté').toBe(false); expect((await mettre(v, { coffre: false })).ok, 'refermer, oui').toBe(true); expect(m.e.state.coffre).toBeUndefined();
  m.e.state.coffre = true; asseoir(v, id, 1); expect((await mettre(v, { gants: true })).ok).toBe(true); S(v).siege = null; b.pres(v, id, [-1.6, 0, 0.3]); await v.faire({ k: 'assoir', module: id, seat: 0 }); expect(m.e.state.coffre).toBeUndefined(); expect(m.e.state.gants).toBeUndefined(); await x.partir(); await v.partir();
});
test('serveur relancé : tout est à sa place ; un coffre disparu rend son contenu au dépôt', async () => {
  const v = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, g = donner(v, 'tasse', { at: 'casier', module: id, casier: 'gants', rang: 2 }).id, c = donner(v, 'tasse', { at: 'casier', module: id, casier: 'coffre', rang: 1 }).id; await v.partir(); const n = E().objets.size; await b.redemarrer(); expect(E().objets.size).toBe(n); expect(E().objets.get(g)!.loc).toEqual({ at: 'casier', module: id, casier: 'gants', rang: 2 }); expect(E().objets.get(c)!.loc).toEqual({ at: 'casier', module: id, casier: 'coffre', rang: 1 });
  const q = E().modules.get(id)!; q.e.spec = defaultSpec('utilitaire'); E().sale('modules', id); expect(casierDe(q.e.spec, 'coffre')).toBeNull(); await b.redemarrer(); expect(E().objets.get(c)!.loc).toEqual({ at: 'consigne', player: v.id }); expect(E().objets.get(g)!.loc.at).toBe('casier'); expect(E().objets.size).toBe(n);
});
test('véhicule en chemin : ce qui est rangé dedans voyage avec lui', async () => {
  const v = await Voyageur.arriver(b.port), x = await Voyageur.arriver(b.port), m = mini(v), id = m.e.id, l = (['gants', 'coffre'] as const).map((casier) => donner(v, 'tasse', { at: 'casier', module: id, casier, rang: 0 })), D = P().departs as unknown as { h: number; route: Map<string, string> }, f = E().joueurs.get(v.id)!; S(v).siege = null; b.pres(v, id, [2, 0, 0]); b.pres(x, id, [3, 0, 0]);
  P().ranger(E().convoi(id)); f.retours = [{ bien: id, arrive: D.h + 1_800_000 }]; D.route.set(id, v.id); for (const i of l) { const r = await v.envoyer({ k: 'consigne', item: i.id }); expect(r.ok).toBe(false); expect(r.why).toMatch(/en chemin/); expect(i.loc.at).toBe('casier'); }
  await v.faire({ k: 'troc', with: x.id }); await pause(100); const r = await v.envoyer({ k: 'offre', trade: v.trade!.id, offer: { items: [l[0]!.id], modules: [], credits: 0 } }); expect(r.why, 'ni par un échange').toMatch(/en chemin/); await v.faire({ k: 'annuler', trade: v.trade!.id }); f.retours = []; D.route.delete(id); expect((await v.envoyer({ k: 'consigne', item: l[0]!.id })).ok, 'arrivé').toBe(true); await x.partir(); await v.partir();
});
