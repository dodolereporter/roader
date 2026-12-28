import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { TRAILER_PRICE } from '@roader/content';
import { flat } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2573); }); afterAll(() => b.fermer());
const A = flat('depart');
/** Deux voyageurs à pied, côte à côte, avec un objet chacun en consigne. */
async function deux() {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await a.faire({ k: 'descendre' }); await c.faire({ k: 'descendre' }); b.placer(a, [A.x - 14, A.y, A.z + 10]); b.placer(c, [A.x - 13, A.y, A.z + 10]);
  const E = b.serveur.etat, P = b.serveur.partie, x = E.creerObjet('lampe', a.id, { at: 'consigne', player: a.id }, '#2f5d50', 'Essai'), y = E.creerObjet('radio', c.id, { at: 'consigne', player: c.id }, '#a34a34', 'Essai'); P.majObjet(x); P.majObjet(y); await jusqua(() => a.items.has(x.id) && c.items.has(y.id), 'consignes'); return { a, c, x: x.id, y: y.id };
}
/** Rien ne se crée ni ne se perd : crédits, matériaux et objets, en mémoire comme en base. */
const total = () => { const E = b.serveur.etat; let credits = 0, mat = 0; for (const j of E.joueurs.values()) { credits += j.credits; mat += j.mat; } return { credits, mat, objets: E.objets.size }; };

describe('échange', () => {
  test('échange complet : biens et crédits conservés, reçu commun, survit au redémarrage', async () => {
    const { a, c, x, y } = await deux(); await pause(700); const avant = total(), sa = a.me.credits, sc = c.me.credits; await a.faire({ k: 'troc', with: c.id }); const t = await jusqua(() => c.trade, 'troc reçu');
    await a.faire({ k: 'offre', trade: t.id, offer: { items: [x], credits: 40, modules: [] } }); await c.faire({ k: 'offre', trade: t.id, offer: { items: [y], credits: 0, modules: [] } }); expect((await a.envoyer({ k: 'confirmer', trade: t.id })).ok).toBe(false);
    await a.faire({ k: 'verrou', trade: t.id, on: true }); await c.faire({ k: 'verrou', trade: t.id, on: true }); await a.faire({ k: 'confirmer', trade: t.id }); expect(b.serveur.etat.objets.get(x)!.owner).toBe(a.id);
    // la seconde confirmation part deux fois, avec le même numéro puis un autre : un seul échange
    const n = 9001, r = await Promise.all([c.envoyer({ k: 'confirmer', trade: t.id }, n), c.envoyer({ k: 'confirmer', trade: t.id }, 9002)]); expect(r.some((q) => q.ok)).toBe(true); await jusqua(() => a.me.credits === sa - 40 && c.me.credits === sc + 40, 'soldes'); expect(total()).toEqual(avant);
    expect(b.serveur.etat.objets.get(x)!.owner).toBe(c.id); expect(b.serveur.etat.objets.get(y)!.owner).toBe(a.id); const recu = (v: Voyageur) => jusqua(() => { const e = v.evs.find((q) => q.k === 'recu'); return e?.k === 'recu' && e.receipt; }, 'reçu'); expect((await recu(a)).id).toBe((await recu(c)).id);
    const l = await b.serveur.etat.bd.lire<{ n: number | string }>('select count(*) as n from recus'); expect(Number(l[0]!.n)).toBe(1); await a.partir(); await c.partir(); await b.redemarrer(); expect(b.serveur.etat.objets.get(x)!.owner).toBe(c.id); expect(b.serveur.etat.joueurs.get(a.id)!.credits).toBe(sa - 40); expect(b.serveur.etat.joueurs.get(c.id)!.credits).toBe(sc + 40); expect(total()).toEqual(avant);
    await a.entrer(); expect(a.me.credits).toBe(sa - 40); expect(a.items.get(y)!.owner).toBe(a.id); expect(b.serveur.etat.recus.size).toBe(1); await a.partir();
  });
  test('une offre modifiée après accord annule les accords', async () => {
    const { a, c, x, y } = await deux(); await a.faire({ k: 'troc', with: c.id }); const t = await jusqua(() => a.trade, 'troc'); await a.faire({ k: 'offre', trade: t.id, offer: { items: [x], credits: 0, modules: [] } }); await c.faire({ k: 'offre', trade: t.id, offer: { items: [y], credits: 0, modules: [] } });
    await a.faire({ k: 'verrou', trade: t.id, on: true }); await c.faire({ k: 'verrou', trade: t.id, on: true }); await c.faire({ k: 'confirmer', trade: t.id }); await a.envoyer({ k: 'verrou', trade: t.id, on: false }); const m = await a.envoyer({ k: 'offre', trade: t.id, offer: { items: [], credits: 0, modules: [] } }); expect(m.ok).toBe(true);
    await jusqua(() => c.trade && ![...Object.values(c.trade.confirmed), ...Object.values(c.trade.locked)].some(Boolean), 'accords annulés'); expect((await c.envoyer({ k: 'confirmer', trade: t.id })).ok).toBe(false); expect(b.serveur.etat.objets.get(x)!.owner).toBe(a.id); expect(b.serveur.etat.objets.get(y)!.owner).toBe(c.id); await a.partir(); await c.partir();
  });
  test('on n’offre ni le bien d’autrui, ni plus que son solde, ni des nombres trafiqués', async () => {
    const { a, c, y } = await deux(); await a.faire({ k: 'troc', with: c.id }); const t = await jusqua(() => a.trade, 'troc'); for (const o of [{ items: [y], credits: 0, modules: [] }, { items: [], credits: 501, modules: [] }, { items: [], credits: -5, modules: [] }, { items: [], credits: 0.5, modules: [] }, { items: [], credits: NaN, modules: [] }]) expect((await a.envoyer({ k: 'offre', trade: t.id, offer: o })).ok).toBe(false);
    await a.partir(); await jusqua(() => c.trade === null, 'troc fermé au départ', 14000); await c.partir();
  }, 25000);
});

describe('dépenses', () => {
  test('requête répétée : une seule dépense, une seule remorque', async () => {
    const a = await Voyageur.arriver(b.port), avant = [...a.modules.values()].filter((m) => m.owner === a.id).length, acte = { k: 'construire', kind: 'plateau', name: 'Plateau', color: '#2f5f73' } as const, solde = a.me.credits;
    a.room.send('act', { n: 501, a: acte }); a.room.send('act', { n: 501, a: acte }); expect((await a.envoyer(acte, 501)).ok).toBe(true);
    await pause(500); const miens = [...a.modules.values()].filter((m) => m.owner === a.id); expect(miens.length).toBe(avant + 1); expect(a.me.credits).toBe(b.fiche(a).credits); expect(a.me.credits).toBe(solde - TRAILER_PRICE.plateau); await a.envoyer(acte, 501); expect(a.me.credits).toBe(solde - TRAILER_PRICE.plateau); await a.partir();
  }, 15000);
  test('fabriquer au garage seulement, débit exact et journalisé', async () => {
    const a = await Voyageur.arriver(b.port); await a.faire({ k: 'descendre' }); expect((await a.envoyer({ k: 'fabriquer', def: 'lampe' })).ok).toBe(false); b.placer(a, [flat('garage').x - 12, flat('garage').y, flat('garage').z + 6]); await pause(700); const c = a.me.credits, m = a.me.mat; await a.faire({ k: 'fabriquer', def: 'lampe' }); expect(a.tenu()!.def).toBe('lampe'); expect(a.me.credits).toBeLessThan(c); expect(a.me.mat).toBeLessThan(m);
    expect((await a.envoyer({ k: 'fabriquer', def: 'sherlock' })).ok).toBe(false); expect((await a.envoyer({ k: 'fabriquer', def: 'demibatterie' })).ok).toBe(false); await b.serveur.etat.sauver();
    const l = await b.serveur.etat.bd.lire<{ credits: number }>('select credits from mouvements where joueur = $1 and genre = $2', [a.id, 'fabrication']); expect(l.reduce((s, q) => s + Number(q.credits), 0)).toBe(a.me.credits - c); await a.partir();
  });
  test('les deux Sherlock cachés offrent un Sherlock, une seule fois et pas à distance', async () => {
    const a = await Voyageur.arriver(b.port); await a.faire({ k: 'descendre' }); expect((await a.envoyer({ k: 'examiner', what: 'sherlock-longue-vue' })).ok).toBe(false); const V = flat('belvedere'), Q = flat('est'); b.placer(a, [V.x, V.y, V.z]); await a.faire({ k: 'examiner', what: 'sherlock-longue-vue' }); b.placer(a, [Q.x, Q.y, Q.z]); await a.faire({ k: 'examiner', what: 'sherlock-ponton' }); await a.faire({ k: 'examiner', what: 'sherlock-ponton' });
    await jusqua(() => a.objet('sherlock', a.id), 'Sherlock'); expect([...a.items.values()].filter((i) => i.def === 'sherlock' && i.owner === a.id).length).toBe(1); await pause(800); const cr = a.me.credits; await a.faire({ k: 'examiner', what: 'sherlock-ponton' }); await pause(200); expect(a.me.credits).toBe(cr); await a.partir();
  });
});
