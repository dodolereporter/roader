/** Qui peut ouvrir quoi : une connexion retirée, un compte Apple supprimé puis de retour, un navigateur partagé, un arrêt entre la fiche et les messages. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { clePseudo } from '@roader/content';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, dossierTemporaire, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; const D = dossierTemporaire(), lancer = () => banc(2627, { dossier: D.d, adresse: ADRESSE, fournisseurs: x.liste }), nav = () => new Navigateur(b.port), nom = (id: string) => b.serveur.etat.joueurs.get(id)!.name, AN_2100 = Date.UTC(2100, 0, 1);
beforeAll(async () => { x = await new Faux().ouvrir(); b = await lancer(); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); D.effacer(); });
const partie = async (n: string) => { const a = await Voyageur.arriver(b.port), f = b.serveur.etat.joueurs.get(a.id)!; f.name = n; b.serveur.etat.sale('joueurs', a.id); await a.partir(); await jusqua(() => !b.serveur.partie.present(a.id), 'départ'); return a; };
const rangee = async (s: string, f = 'discord') => { const a = await partie('Lou ' + s), n = nav(); await n.connecter(x, f, s); await n.post('rattacher', {}, a.session.token); return { a, n }; };
const avis = (sub: string) => nav().demander('/api/compte/avis/apple', { payload: x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000) + 2, events: JSON.stringify({ type: 'account-deleted', sub }) }) }).then((r) => r.status);
const jetees = async (n: Navigateur) => (await n.etat()).compte!.corbeille.map((p) => p.id), fin = async (id: string) => Number((await b.serveur.etat.bd.lire<{ e: string }>('select expire_le as e from sessions_compte where compte = $1', [b.serveur.comptes.parties.get(id)!.compte]))[0]!.e);
const conversation = async (a: string, o: string, id: string) => { const C = b.serveur.com as any, t = Date.now(); C.tel(a).contacts.add(o); C.tel(o).contacts.add(a); const c = { id, nom: '', groupe: false, maj: t, membres: { [a]: { depuis: 0, vu: true, lu: 0 }, [o]: { depuis: 0, vu: true, lu: 0 } }, messages: [a, o].map((de, k) => ({ id: `${id}_${k}`, conv: id, de, le: t - 9 + k, texte: `mot ${k}`, parti: true, remis: [], perdu: [] })) }; C.indexer(c); C.sales.convs.add(id); for (const m of c.messages) C.sales.messages.set(m.id, m); await b.serveur.etat.sauver(); await C.sauver(); };
const messages = async (id: string) => (await b.serveur.etat.bd.lire('select id from messages where conversation = $1', [id])).length;

test('partie jetée : à son compte tant qu’il vit, puis à ses dernières connexions, jamais à une connexion retirée', async () => {
  const { a, n } = await rangee('p1'), c = await partie('Deux p1'); await n.post('rattacher', { garder: 'ici' }, c.session.token); expect((await n.post('effacer', { partie: a.id, sur: true })).code).toBe(200); expect(await n.connecter(x, 'google', 'p1g', true)).toBe('lie'); expect((await n.post('delier', { fournisseur: 'discord' })).code).toBe(200);
  const v = nav(); await v.connecter(x, 'discord', 'p1'); expect(await jetees(v), 'ancien Discord').toEqual([]); expect((await v.post('recuperer', { partie: a.id })).code).toBe(404); expect((await v.post('detruire', { partie: a.id, sur: true })).code).toBe(404); expect(await jetees(n), 'propriétaire').toEqual([a.id]);
  await b.redemarrer(); expect(await jetees(n)).toEqual([a.id]); expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); expect(await jetees(v)).toEqual([]); const g = nav(); await g.connecter(x, 'google', 'p1g'); expect((await jetees(g)).sort()).toEqual([a.id, c.id].sort()); expect((await g.post('recuperer', { partie: a.id })).code).toBe(200); expect(nom(a.id)).toBe('Lou p1');
}, 60_000);
describe('compte Apple supprimé, puis de retour', () => {
  test('même Apple sur un autre appareil : la partie est là, même plus tard et sans l’ancien cookie', async () => {
    const { a, n } = await rangee('p2', 'apple'); expect(await avis('p2')).toBe(200); expect(await fin(a.id), 'sa session ne finit pas').toBe(AN_2100); const vrai = Date.now; b.serveur.comptes.comptes.get(b.serveur.comptes.parties.get(a.id)!.compte)!.perdus[0]!.le = vrai() - 200 * 864e5; b.serveur.comptes.purger();
    const m = nav(); expect(await m.connecter(x, 'apple', 'p2')).toBe('ok'); expect((await m.etat()).compte).toMatchObject({ liens: ['apple'], partie: { id: a.id } }); await b.serveur.etat.sauver(); expect(await fin(a.id), 'une porte de nouveau : elle finit comme les autres').toBeLessThan(Date.now() + 91 * 864e5); expect((await n.etat()).compte!.partie!.id).toBe(a.id);
  }, 60_000);
  test('avis arrivé pendant une connexion : même Apple, rien à demander ; et personne d’autre ne prend cette connexion', async () => {
    const { a, n } = await rangee('p3', 'apple'), retour = x.accepter(await n.depart('apple'), 'p3'); await avis('p3'); const autre = await rangee('p3d'); expect(await autre.n.connecter(x, 'apple', 'p3', true)).toBe('pris'); expect(await n.revenir(retour)).toBe('ok'); expect((await n.etat()).compte).toMatchObject({ liens: ['apple'], partie: { id: a.id } });
  }, 60_000);
});
describe('navigateur partagé, compte sans connexion', () => {
  test('ce n’est pas la même personne : elle ouvre la sienne, et la partie gardée revient après elle', async () => {
    const { a, n } = await rangee('p4', 'apple'); await avis('p4'); const avant = [...n.cookies.values()][0]!.v; expect(await n.connecter(x, 'discord', 'p4-autre')).toBe('confirmer'); let e = await n.etat(); expect(e.compte).toMatchObject({ liens: [], partie: { id: a.id } }); expect(e.attente).toMatchObject({ fournisseur: 'discord', autre: false });
    expect((await n.post('confirmer', { choix: 'n’importe' })).code).toBe(400); expect((await n.post('confirmer', { choix: 'ouvrir' })).code).toBe(200); e = await n.etat(); expect(e.attente).toBeUndefined(); expect(e).toMatchObject({ compte: { liens: ['discord'], partie: null } }); const loin = nav(); await loin.connecter(x, 'discord', 'p4-autre'); expect((await loin.etat()).compte!.partie).toBeNull();
    expect((await n.post('sortir')).code).toBe(200); e = await n.etat(); expect(e.compte, 'elle est partie : la partie gardée revient').toMatchObject({ liens: [], partie: { id: a.id } }); expect([...n.cookies.values()].map((c) => c.v), 'sa clé, toujours la même').toEqual([avant]);
  }, 60_000);
  test('annuler ne change rien ; une connexion d’un autre compte ne se lie pas ; la sienne se lie après sa réponse', async () => {
    const { a, n } = await rangee('p5', 'apple'), q = await rangee('p5-pris'); await avis('p5'); await n.connecter(x, 'discord', 'p5-pris'); expect((await n.etat()).attente).toMatchObject({ fournisseur: 'discord', autre: true }); expect((await n.post('confirmer', { choix: 'lier' })).code).toBe(409); expect((await n.post('confirmer', { choix: 'annuler' })).code).toBe(200); expect((await n.post('confirmer', { choix: 'lier' })).code, 'plus rien n’attend').toBe(409);
    expect((await n.etat()).compte).toMatchObject({ liens: [], partie: { id: a.id } }); expect((await q.n.etat()).compte!.partie!.id).toBe(q.a.id); expect(await n.connecter(x, 'google', 'p5g', true), 'même demandée depuis Compte').toBe('confirmer'); expect((await n.post('confirmer', { choix: 'lier' })).code).toBe(200); expect((await n.etat()).compte).toMatchObject({ liens: ['google'], partie: { id: a.id } });
  }, 60_000);
  test('son cookie est reposé à chaque visite', async () => { const { n } = await rangee('p6', 'apple'); await avis('p6'); for (let k = 0; k < 2; k++) { const l = (await n.demander('/api/compte')).headers.getSetCookie(); expect(l.some((c) => /Max-Age=34560000/.test(c))).toBe(true); } });
});
describe('arrêt entre la fiche et les messages', () => {
  const relancer = async () => { const bd = b.serveur.etat.bd; bd.lot = () => Promise.reject(new Error('mort')); await b.redemarrer().catch(async () => { b = await lancer(); }); };
  test('les messages n’avancent jamais avant leur copie, même demandés par quelqu’un d’autre', async () => {
    const { a, n } = await rangee('p7'), o = await partie('Ami p7'); await conversation(a.id, o.id, 'v7'); const bd = b.serveur.etat.bd, lot = bd.lot; let copie = false; bd.lot = async (r) => { const s = r.map((q) => q.sql).join(';'); if (/into corbeille/.test(s)) { await pause(300); throw new Error('arrêt'); } if (/from messages|into messages/.test(s) && !copie) copie = true; return lot.call(bd, r); };
    const s = n.post('supprimer', { sur: true, garder: false }); await pause(120); await b.serveur.com.sauver().catch(() => {}); expect((await s).code).toBe(503); expect(copie, 'rien d’écrit côté messages').toBe(false); expect(await messages('v7')).toBe(2); bd.lot = lot; await b.serveur.com.sauver(); expect(await messages('v7')).toBe(0);
    const q = nav(); await q.connecter(x, 'discord', 'p7'); await q.post('recuperer', { partie: a.id }); expect(b.serveur.com.convs.get('v7')!.messages).toHaveLength(2);
  }, 60_000);
  test('« pour toujours » coupé avant les messages : fini au démarrage suivant', async () => {
    const { a, n } = await rangee('p8'), o = await partie('Ami p8'); await conversation(a.id, o.id, 'v8'); const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = (r) => (/messages|telephones|conversations/.test(r.map((q) => q.sql).join(';')) ? Promise.reject(new Error('arrêt')) : lot.call(bd, r)); expect((await n.post('supprimer', { sur: true, garder: false, definitif: true })).code).toBe(503); expect(await messages('v8')).toBe(2);
    await relancer(); expect(b.serveur.com.convs.has('v8')).toBe(false); expect(b.serveur.com.tels.has(a.id)).toBe(false); await b.serveur.com.sauver(); expect(await messages('v8')).toBe(0);
  }, 90_000);
});
test('acquis, récolte et secrets comptent comme une partie commencée', async () => {
  const c = await rangee('p9'), e = b.serveur.etat, q = async (k: string, v: unknown) => { const p = await Voyageur.arriver(b.port), f = e.joueurs.get(p.id)! as any; await p.partir(); await jusqua(() => !b.serveur.partie.present(p.id), 'départ'); for (const m of e.possede(p.id)) m.e.km = 0; f[k] = v; f.debut = e.empreinteDebut(f); return (await c.n.post<{ etat: string }>('rattacher', {}, p.session.token)).v.etat; };
  expect(await q('recolte', { sac: {}, outil: 0 }), 'sac vide').toBe('rien'); for (const [k, v] of [['acquis', ['habit:rare']], ['recolte', { sac: { bois: 4 }, outil: 0 }], ['secrets', { c: ['1:2'], o: [] }], ['trouve', true], ['uniques', ['q']], ['ensembles', { q: ['a'] }], ['butin', { z: { r: 1, n: 1, p: [0] } }]] as const) expect(await q(k, v), k).toBe('choix');
}, 60_000);
test('pseudos : lettres rares et sosies', () => { for (const [u, v] of [['Zoẜa', 'Zosa'], ['Zoẝa', 'Zosa'], ['Zoẟa', 'Zoda'], ['Zoỻa', 'Zolla'], ['ZoỺa', 'Zolla'], ['Zoỽa', 'Zova'], ['ZoỼa', 'Zova'], ['Zoỿa', 'Zoya'], ['ZoỾa', 'Zoya'], ['ßob', 'Bob'], ['þaul', 'Paul']]) expect(clePseudo(u!), u).toBe(clePseudo(v!)); });
