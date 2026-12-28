/** Décors scellés (`fixe`) : ni portés, ni rangés, ni cédés, ni fabriqués ; un exemplaire acquis avant la règle n'est pas perdu. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { estFixe, itemDef, TOUS_OBJETS, type ItemKey, type ItemLoc } from '@roader/content';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2599); }); afterAll(() => b.fermer());
const cree = (def: ItemKey, qui: string | null, loc: ItemLoc) => { const i = b.serveur.etat.creerObjet(def, qui, loc, itemDef(def).color, 'Essai'); b.serveur.partie.majObjet(i); return i; };
const FIXES = TOUS_OBJETS.filter(estFixe);
/** Le serveur freine les rafales : on redemande, pour ne jamais prendre ce frein pour un vrai refus. */
const dire = async (v: Voyageur, a: object) => { for (;;) { const r = await v.envoyer(a); if (!/^Doucement/.test(r.why ?? '')) return r; await pause(120); } };
const devant = (v: Voyageur, x = 1.4): ItemLoc => { const w = b.serveur.partie.posMonde(b.serveur.partie.sessions.get(v.id)!); return { at: 'monde', p: [w[0] + x, w[1], w[2]], yaw: 0 }; };

test('chaque décor scellé refuse tout, qu’il soit à personne ou à soi', async () => {
  expect(FIXES).toEqual(expect.arrayContaining(['comptoir_bar', 'autel', 'pompe_double', 'cabine_telephone', 'point_eau', 'table_pingpong', 'barbecue_pierre', 'fontaine_place']));
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await a.faire({ k: 'descendre' }); await c.faire({ k: 'descendre' }); const w = b.serveur.partie.posMonde(b.serveur.partie.sessions.get(a.id)!); b.placer(c, [w[0], w[1], w[2] + 1.5]);
  const meuble = cree('placard', a.id, devant(a, -1.2)), t = await a.faire({ k: 'troc', with: c.id }), trade = (t.data as { id: string }).id;
  for (const def of FIXES) for (const qui of [null, a.id]) {
    const i = cree(def, qui, devant(a)), avant = JSON.stringify([i.loc, i.owner]); for (const acte of [{ k: 'prendre', item: i.id }, { k: 'consigne', item: i.id }, { k: 'ranger', item: i.id, meuble: meuble.id }, { k: 'offre', trade, offer: { items: [i.id], modules: [], credits: 0 } }]) expect((await dire(a, acte)).ok, `${def} ${acte.k}`).toBe(false);
    if (qui) expect((await dire(a, { k: 'prendre', item: i.id })).why).toMatch(/scellé au sol/); expect(JSON.stringify([i.loc, i.owner]), def).toBe(avant); expect((await dire(a, { k: 'fabriquer', def })).ok).toBe(false); b.serveur.partie.deplacer(i, { at: 'monde', p: [w[0] + 300, w[1], w[2]], yaw: 0 });
  }
  await a.partir(); await c.partir();
});
test('acquis avant la règle : sorti du dépôt ou du véhicule, il ne se pose que dehors, puis ne bouge plus', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie; await a.faire({ k: 'descendre' }); const car = a.caravane().id;
  const i = cree('point_eau', a.id, { at: 'consigne', player: a.id }); await a.faire({ k: 'sortir', item: i.id }); expect(i.loc.at).toBe('main'); expect((await dire(a, { k: 'poser', item: i.id, module: car, p: [0, 0.52, 0], yaw: 0, on: null })).why).toMatch(/trop lourd/i);
  await a.faire({ k: 'consigne', item: i.id }); await a.faire({ k: 'sortir', item: i.id }); const w = P.posMonde(P.sessions.get(a.id)!); let pose = false; for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2.6, -1.5], [-2.6, 1.5]] as const) if ((await dire(a, { k: 'poser', item: i.id, module: null, p: [w[0] + x, w[1], w[2] + z], yaw: 0, on: null })).ok) { pose = true; break; }
  expect(pose).toBe(true); expect((await dire(a, { k: 'prendre', item: i.id })).ok).toBe(false); await jusqua(() => a.items.get(i.id)?.loc.at === 'monde', 'vu posé');
  const k = cree('point_eau', a.id, { at: 'module', module: car, p: [0, 0.52, 0], yaw: 0, on: null }); b.aBord(a, car, [0, 0.52, 0.8]); await a.faire({ k: 'prendre', item: k.id }); expect(k.loc.at).toBe('main'); await a.partir();
});
