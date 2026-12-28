/** Meubles de rangement : place, poids, propriétaire, triche à deux, et rien de perdu quand le meuble bouge ou change de mains. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { itemDef, RANGEMENTS, type ItemKey, type ItemEnt } from '@roader/content';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2593); }); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, voir = (id: string) => E().objets.get(id)!;
/** Un placard posé au sol à côté du voyageur, et le voyageur à pied. */
async function placard(v: Voyageur) { await v.faire({ k: 'descendre' }); const p = P().posMonde(P().sessions.get(v.id)!), i = E().creerObjet('placard', v.id, { at: 'monde', p: [p[0] + 1.2, p[1], p[2]], yaw: 0 }, '#b98a56', 'Essai'); P().majObjet(i); return i; }
const enMain = (v: Voyageur, def: ItemKey) => { const t = E().tenu(v.id); if (t) P().deplacer(t, { at: 'consigne', player: v.id }); const i = E().creerObjet(def, v.id, { at: 'main', player: v.id }, '#ffffff', 'Essai'); P().majObjet(i); return i; };
const total = (v: Voyageur) => [...E().objets.values()].filter((i) => i.owner === v.id).length;

test('ranger, voir, ressortir ; le contenu survit au redémarrage', async () => {
  const a = await Voyageur.arriver(b.port), m = await placard(a), t = enMain(a, 'tasse'), n = total(a); await a.faire({ k: 'ranger', item: t.id, meuble: m.id }); expect(voir(t.id).loc).toEqual({ at: 'meuble', meuble: m.id, rang: 0 });
  await jusqua(() => a.items.get(t.id)?.loc.at === 'meuble', 'contenu reçu'); await E().sauver(); await b.redemarrer(); await a.entrer(); expect(voir(t.id).loc).toEqual({ at: 'meuble', meuble: m.id, rang: 0 });
  P().sessions.get(a.id)!.siege = null; const w = voir(m.id).loc as { p: [number, number, number] }; b.placer(a, [w.p[0] - 1.2, w.p[1], w.p[2]]); await a.faire({ k: 'prendre', item: t.id }); expect(voir(t.id).loc).toEqual({ at: 'main', player: a.id }); expect(total(a)).toBe(n); await a.partir();
});
test('place, poids et taille limités ; pas de meuble dans un meuble', async () => {
  const a = await Voyageur.arriver(b.port), m = await placard(a), r = RANGEMENTS.placard!, essai = async (def: ItemKey) => { const i = enMain(a, def); return { i, r: await a.envoyer({ k: 'ranger', item: i.id, meuble: m.id }) }; };
  expect((await essai('table')).r.why).toMatch(/trop grand/); expect((await essai('placard')).r.why).toMatch(/dans un autre/); expect((await essai('demibatterie')).r.ok).toBe(false);
  for (let k = 0; k < r.places.length; k++) expect((await essai('tasse')).r.ok, `place ${k}`).toBe(true); const trop = await essai('tasse'); expect(trop.r.why).toMatch(/places/); expect(voir(trop.i.id).loc.at).toBe('main');
  for (const i of E().objetsDe(m.id)) P().deplacer(i, { at: 'consigne', player: a.id }); const lourds = Math.floor(r.kg / itemDef('mec_batterie').mass); for (let k = 0; k < lourds; k++) expect((await essai('mec_batterie')).r.ok).toBe(true); expect((await essai('mec_batterie')).r.why).toMatch(/kg/); await a.partir();
});
test('deux joueurs sur le même objet : un seul l’obtient, dans tous les ordres', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await jusqua(() => a.me.friends.includes(c.id), 'amitié'); const m = await placard(a); await c.faire({ k: 'descendre' }); const w = m.loc as { p: [number, number, number] }; b.placer(c, [w.p[0], w.p[1], w.p[2] + 1.2]);
  for (let k = 0; k < 12; k++) {
    const t = enMain(a, 'tasse'); const ce = E().tenu(c.id); if (ce) P().deplacer(ce, { at: 'consigne', player: ce.owner! }); await a.faire({ k: 'ranger', item: t.id, meuble: m.id });
    const [ra, rc] = await Promise.all(k % 2 ? [a.envoyer({ k: 'prendre', item: t.id }), c.envoyer({ k: 'prendre', item: t.id })] : [c.envoyer({ k: 'prendre', item: t.id }), a.envoyer({ k: 'prendre', item: t.id })]);
    expect(+ra!.ok + +rc!.ok, `essai ${k}`).toBe(1); expect([a.id, c.id]).toContain((voir(t.id).loc as { player: string }).player); expect(E().objetsDe(m.id).filter((q) => q.id === t.id)).toHaveLength(0); expect(voir(t.id).owner).toBe(a.id);
  }
  // un ami ne glisse pas ses affaires chez l'autre, et ne vide pas à distance
  const s = enMain(c, 'coussin'); expect((await c.envoyer({ k: 'ranger', item: s.id, meuble: m.id })).ok).toBe(false); await a.partir(); await c.partir();
});
test('un inconnu, un absent ou un objet inventé : refusés', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port), m = await placard(a), t = enMain(a, 'tasse'); await a.faire({ k: 'ranger', item: t.id, meuble: m.id }); await c.faire({ k: 'descendre' }); const w = m.loc as { p: [number, number, number] }; b.placer(c, [w.p[0], w.p[1], w.p[2] + 1.2]);
  expect((await c.envoyer({ k: 'prendre', item: t.id })).ok).toBe(false); expect((await c.envoyer({ k: 'consigne', item: t.id })).ok).toBe(false); expect((await a.envoyer({ k: 'ranger', item: t.id, meuble: 'o_rien' })).ok).toBe(false); expect((await a.envoyer({ k: 'ranger', item: m.id, meuble: m.id })).ok).toBe(false);
  b.placer(a, [w.p[0] + 14, w.p[1], w.p[2]]); expect((await a.envoyer({ k: 'prendre', item: t.id })).why).toMatch(/loin/); expect(voir(t.id).loc.at).toBe('meuble'); await a.partir(); await c.partir();
});
test('le meuble part au dépôt : le contenu suit, invisible des autres, et se retire', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), m = await placard(a), t = enMain(a, 'tasse'); await a.faire({ k: 'ranger', item: t.id, meuble: m.id }); await jusqua(() => c.items.has(t.id), 'vu par l’ami');
  await a.faire({ k: 'consigne', item: m.id }); await jusqua(() => !c.items.has(t.id), 'caché à l’ami'); expect(voir(t.id).loc.at).toBe('meuble'); expect(a.items.get(t.id)?.loc.at).toBe('meuble'); await a.faire({ k: 'sortir', item: t.id }); expect(voir(t.id).loc.at).toBe('main'); await a.partir(); await c.partir();
});
test('troc : le meuble cédé vide son contenu au dépôt, sauf ce qui est aussi dans l’offre', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), m = await placard(a), garde: ItemEnt = enMain(a, 'tasse'); await a.faire({ k: 'ranger', item: garde.id, meuble: m.id });
  const bol = enMain(a, 'tasse'); await a.faire({ k: 'ranger', item: bol.id, meuble: m.id }); await c.faire({ k: 'descendre' }); const w = m.loc as { p: [number, number, number] }; b.placer(c, [w.p[0], w.p[1], w.p[2] + 1.2]);
  await a.faire({ k: 'troc', with: c.id }); await jusqua(() => a.trade && c.trade, 'échange'); const id = a.trade!.id; await a.faire({ k: 'offre', trade: id, offer: { items: [m.id, bol.id], modules: [], credits: 0 } });
  await a.faire({ k: 'verrou', trade: id, on: true }); await c.faire({ k: 'verrou', trade: id, on: true }); await a.faire({ k: 'confirmer', trade: id }); await c.faire({ k: 'confirmer', trade: id });
  expect(voir(m.id).owner).toBe(c.id); expect(voir(bol.id).owner).toBe(c.id); expect(voir(garde.id)).toMatchObject({ owner: a.id, loc: { at: 'consigne', player: a.id } }); for (const i of E().objetsDe(m.id)) expect(i.owner).toBe(c.id); await a.partir(); await c.partir();
});
test('poids du contenu porté par le véhicule', async () => {
  const a = await Voyageur.arriver(b.port), v = a.caravane(), m = E().creerObjet('placard', a.id, { at: 'module', module: v.id, p: [0, 0.52, 0], yaw: 0, on: null }, '#b98a56', 'Essai'); P().majObjet(m); P().charge(v.id); const avant = P().corps(v.id)!.load, k = E().creerObjet('mec_batterie', a.id, { at: 'consigne', player: a.id }, '#fff', 'Essai');
  P().deplacer(k, { at: 'meuble', meuble: m.id, rang: 0 }); expect(P().corps(v.id)!.load - avant).toBeCloseTo(itemDef('mec_batterie').mass); P().deplacer(m, { at: 'consigne', player: a.id }); expect(P().corps(v.id)!.load).toBeCloseTo(avant - itemDef('placard').mass); await a.partir();
});
