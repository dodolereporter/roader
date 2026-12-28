/** Effacer met à la corbeille : rien ne se voit plus dans le monde, tout revient pendant 30 jours, plus rien ensuite. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { CORBEILLE_MS } from '../apps/server/src/corbeille.ts';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; const NOM = 'Précieuse Lou', nav = () => new Navigateur(b.port), T = (c: string) => c.repeat(43), nom = (id: string) => b.serveur.etat.joueurs.get(id)!.name;
beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2614, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
const parti = async (v: Voyageur) => { await v.partir(); await jusqua(() => !b.serveur.partie.present(v.id), 'départ'); };
const partie = async (n = NOM) => { const a = await Voyageur.arriver(b.port); const f = b.serveur.etat.joueurs.get(a.id)!; f.name = n; b.serveur.etat.sale('joueurs', a.id); return a; };
const rangee = async (s: string, f = 'discord') => { const a = await partie(), n = nav(); await parti(a); await n.connecter(x, f, s); await n.post('rattacher', {}, a.session.token); return { a, n }; };
const avis = (type: string, sub: string) => nav().demander('/api/compte/avis/apple', { payload: x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000) + 2, events: JSON.stringify({ type, sub }) }) }).then((r) => r.status);
const lente = (ms: number) => { const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = async (r) => { await pause(ms); return lot.call(bd, r); }; return () => { bd.lot = lot; }; };
/** Fait croire que l'effacement date de `jours`. */
const vieillir = (id: string, jours: number) => { const r = (b.serveur.comptes.corbeille as unknown as { l: Map<string, { le: number }> }).l.get(id)!; r.le = Date.now() - jours * 864e5; };
const ici = async (chemin: string, corps: object) => { const r = await fetch(`http://localhost:${b.port}/api/parties${chemin}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); return { code: r.status, v: await r.json() }; };
/** Tout ce que les autres peuvent recevoir ou lire du monde, sans la corbeille. */
const monde = () => { const e = b.serveur.etat, c = b.serveur.com; return JSON.stringify([[...e.joueurs.values()], [...e.modules.values()].map((m) => m.e), [...e.objets.values()], e.bac, [...c.tels].map(([k, t]) => [k, t.numero, ...t.contacts]), [...c.convs.values()]]); };
async function page(n: Navigateur, m: Map<string, string>, faire: (c: typeof import('../apps/client/src/game/compte.ts')) => Promise<void>) {
  vi.resetModules(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); vi.stubGlobal('location', { href: ADRESSE + '/', reload: () => {} }); vi.stubGlobal('history', { replaceState: () => {} });
  const vrai = globalThis.fetch; vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => { if (!u.startsWith('/')) return vrai(u, o); const h = o.headers as Record<string, string> | undefined; return o.method === 'POST' ? n.demander(u, JSON.parse(o.body as string), { origin: ADRESSE, ...(h?.authorization && { authorization: h.authorization }) }) : n.demander(u); });
  try { await faire(await import('../apps/client/src/game/compte.ts')); } finally { vi.unstubAllGlobals(); }
}

describe('aller et retour', () => {
  test('tout quitte le monde, puis tout revient par la même connexion, même après un redémarrage', async () => {
    const a = await partie(), ami = await Voyageur.arriver(b.port), E = b.serveur.etat, C = b.serveur.com; const fa = E.joueurs.get(a.id)!, fo = E.joueurs.get(ami.id)!; fa.friends.push(ami.id); fo.friends.push(a.id); E.solde(fa, 41, 2, { genre: 'essai' }); E.noter(fa, 'secret', 'Un carnet bien à moi');
    const auto = E.possede(a.id)[0]!; auto.e.name = 'La Précieuse'; auto.e.spec.paint.text = 'PRECIEUX'; const chose = E.creerObjet('sherlock', ami.id, { at: 'consigne', player: ami.id }, '#123456', 'ici', {}); chose.tag.signed = ['Zoé', NOM]; chose.tag.signataires = [ami.id, a.id]; E.bac.slots[0] = { by: a.id, name: NOM } as never;
    C.convs.clear(); const tel = (id: string) => (C as unknown as { tel(i: string): { numero: string; contacts: Set<string>; bloques: Set<string> } }).tel(id), ta = tel(a.id), numero = ta.numero; ta.contacts.add(ami.id); tel(ami.id).contacts.add(a.id); tel(ami.id).bloques.add(a.id);
    const conv = { id: 'v_essai', nom: '', groupe: false, maj: Date.now(), membres: { [a.id]: { depuis: 0, vu: true, lu: 0 }, [ami.id]: { depuis: 0, vu: true, lu: 0 } }, messages: [{ id: 's_1', conv: 'v_essai', de: a.id, le: Date.now() - 9, texte: 'mot très privé', parti: true, remis: [ami.id], perdu: [] }, { id: 's_2', conv: 'v_essai', de: ami.id, le: Date.now(), texte: 'sa réponse', parti: true, remis: [a.id], perdu: [] }] };
    const D = C as unknown as { indexer(c: unknown): void; sales: { convs: Set<string>; messages: Map<string, unknown> } }; D.indexer(conv); D.sales.convs.add(conv.id); for (const m of conv.messages) D.sales.messages.set(m.id, m); await parti(a); await E.sauver(); await C.sauver();
    const n = nav(); await n.connecter(x, 'discord', 'r-1'); await n.post('rattacher', {}, a.session.token); const avant = JSON.parse(JSON.stringify({ ...fa, empreinte: '' })) as typeof fa /* comme en base : -0 y devient 0 */, objets = [...E.objets.values()].filter((i) => i.owner === a.id).length;
    expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); const m = monde(); for (const mot of [NOM, 'La Précieuse', 'PRECIEUX', 'mot très privé', 'carnet bien', numero]) expect(m, mot).not.toContain(mot); expect(E.possede(a.id).some((q) => q.actif), 'aucun véhicule sur la carte').toBe(false); expect(chose.tag.signed).toEqual(['Zoé']); expect(fo.friends).not.toContain(a.id); await jusqua(() => !JSON.stringify([...ami.joueurs.values()]).includes(NOM), 'chez les présents');
    await parti(ami); await b.redemarrer(); expect(monde()).not.toContain(NOM); const q = nav(); await q.connecter(x, 'discord', 'r-1'); const l = (await q.etat()).compte!.corbeille; expect(l.map((p) => [p.id, p.nom])).toEqual([[a.id, NOM]]); expect(l[0]!.fin).toBeGreaterThan(Date.now() + CORBEILLE_MS - 600_000);
    expect((await q.post('recuperer', { partie: a.id })).code).toBe(200); for (let k = 0; k < 2; k++) {
      const F = b.serveur.etat, f = F.joueurs.get(a.id)!, c = b.serveur.com; expect({ ...f, empreinte: '', position: null, vu: 0 }).toEqual({ ...avant, position: null, vu: 0 }); expect(f.position!.monde[0]).toBeCloseTo(avant.position!.monde[0], 0); expect([...F.objets.values()].filter((i) => i.owner === a.id)).toHaveLength(objets); const v = F.modules.get(auto.e.id)!.e; expect([v.name, v.spec.paint.text]).toEqual(['La Précieuse', 'PRECIEUX']); expect(F.objets.get(chose.id)!.tag).toMatchObject({ signed: ['Zoé', NOM], signataires: [ami.id, a.id] });
      expect(F.bac.slots[0]!.name).toBe(NOM); expect(F.joueurs.get(ami.id)!.friends).toContain(a.id); expect(c.tels.get(a.id)!.numero).toBe(numero); expect(c.tels.get(ami.id)!.bloques.has(a.id), 'un blocage tient').toBe(true); expect(c.convs.get('v_essai')!.messages.map((z) => z.texte)).toEqual(['mot très privé', 'sa réponse']); expect((await q.etat()).compte).toMatchObject({ partie: { id: a.id }, corbeille: [] }); await b.redemarrer();
    }
    const s = await b.serveur.etat.bd.lire<{ n: string }>('select sum(credits) as n from mouvements where joueur = $1', [a.id]); expect(Number(s[0]!.n), 'le journal redonne le solde').toBe(b.serveur.etat.joueurs.get(a.id)!.credits);
  }, 90_000);
  test('un inconnu ne voit ni ne prend rien ; l’empreinte gardée ne dit rien sans le secret', async () => {
    const { a, n } = await rangee('r-2'); await n.post('supprimer', { sur: true, garder: false }); const o = nav(); await o.connecter(x, 'google', 'r-2'); expect((await o.etat()).compte!.corbeille).toEqual([]); for (const k of ['recuperer', 'detruire']) expect((await o.post(k, { partie: a.id, sur: true })).code).toBe(404);
    const r = (await b.serveur.etat.bd.lire<{ liens: string[]; cle: string | null }>('select liens, cle from corbeille where joueur = $1', [a.id]))[0]!, { empreinteSujet } = await import('../apps/server/src/fournisseurs.ts'), { empreinteDe } = await import('../apps/server/src/etat.ts'); expect(r.cle).toBeNull(); expect(r.liens).toHaveLength(1); for (const s of [empreinteSujet('discord', 'r-2'), empreinteDe('r-2'), empreinteDe('discord:r-2'), empreinteDe('discord:' + empreinteSujet('discord', 'r-2'))]) expect(r.liens).not.toContain(s); expect(readFileSync(join(b.dossier, 'secret-corbeille'), 'utf8').trim().length).toBeGreaterThan(40);
  }, 60_000);
  test('le secret change : la connexion ne rend plus rien, la clé du navigateur toujours', async () => {
    const { a, n } = await rangee('r-3'), C = b.serveur.comptes, s = [...C.sessions.values()].find((q) => C.comptes.get(q.compte)?.partie === a.id)!; C.preparer(s, T('k')); expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); (C.corbeille as unknown as { secret: string }).secret = 'z'.repeat(40);
    const o = nav(); await o.connecter(x, 'discord', 'r-3'); expect((await o.etat()).compte!.corbeille).toEqual([]); await expect(Voyageur.arriver(b.port, undefined, { player: a.id, token: T('k') })).rejects.toThrow(/corbeille/); expect((await ici('', { jetons: [T('k'), T('z')] })).v).toMatchObject([{ etat: 'corbeille', partie: { nom: NOM } }, { etat: 'inconnue' }]);
    const m = new Map([['roader.laissees', JSON.stringify([{ player: a.id, token: T('k') }])]]); await page(nav(), m, async ({ compte }) => { await compte.regarder(); expect(compte.get().ici[0]!.etat).toBe('corbeille'); await compte.rouvrir(a.id); }); expect(m.get('roader.invite')).toContain(T('k')); expect(nom(a.id)).toBe(NOM); const v = await Voyageur.arriver(b.port, undefined, { player: a.id, token: T('k') }); await parti(v); await b.redemarrer();
  }, 60_000);
});
describe('pour de bon', () => {
  const traces = async (id: string) => (await b.serveur.etat.bd.lire('select joueur from corbeille where joueur = $1', [id])).length;
  test('après 30 jours, pas avant', async () => {
    const { a, n } = await rangee('f-1'); await n.post('supprimer', { sur: true, garder: false }); vieillir(a.id, 29); b.serveur.comptes.purger(); const o = nav(); await o.connecter(x, 'discord', 'f-1'); expect((await o.etat()).compte!.corbeille).toHaveLength(1); vieillir(a.id, 30.01); expect((await o.etat()).compte!.corbeille).toEqual([]); expect((await o.post('recuperer', { partie: a.id })).code).toBe(404); b.serveur.comptes.purger(); await b.serveur.etat.sauver(); expect(await traces(a.id)).toBe(0);
  }, 60_000);
  test('tout de suite, si on le demande ; et depuis la corbeille', async () => {
    const { a, n } = await rangee('f-2'); expect((await n.post('supprimer', { sur: true, garder: false, definitif: true })).code).toBe(200); expect(await traces(a.id)).toBe(0); expect(nom(a.id)).toBe('Voyageur parti');
    const q = await rangee('f-3'); await q.n.post('supprimer', { sur: true, garder: false }); const o = nav(); await o.connecter(x, 'discord', 'f-3'); expect((await o.post('detruire', { partie: q.a.id })).code, 'sans confirmation').toBe(404); expect((await o.post('detruire', { partie: q.a.id, sur: true })).code).toBe(200); expect(await traces(q.a.id)).toBe(0); expect((await o.etat()).compte!.corbeille).toEqual([]);
  }, 60_000);
  test('un autre appareil l’a mis à la corbeille : « pour toujours » ne ment pas', async () => {
    const { n } = await rangee('f-4'), m = nav(); await m.connecter(x, 'discord', 'f-4'); await n.etat(); await m.post('supprimer', { sur: true, garder: false }); const r = await n.post<{ erreur: string }>('supprimer', { sur: true, garder: false, definitif: true }); expect(r.code).toBe(409); expect(r.v.erreur).toMatch(/corbeille/);
  }, 60_000);
});
describe('la page envoie ce qu’elle a montré', () => {
  test.each([[true, false], [false, false], [false, true]])('garder %s, définitif %s : une partie arrivée ou changée depuis arrête tout, avant ou pendant', async (garder, definitif) => {
    const k = `l-${garder}-${definitif}`, { a, n } = await rangee(k), m = nav(), c = await partie('Deuxième'), d = { sur: true, garder, definitif, ...(garder && { jeton: T(garder ? 'm' : 'n') }) }; await parti(c); await m.connecter(x, 'discord', k); await n.etat(); const vu = { partie: a.id, autres: [], corbeille: [] };
    const fin = lente(300); let l; try { const s = n.post<{ erreur: string }>('supprimer', { ...vu, ...d }); await pause(120); l = await Promise.all([s, m.post('rattacher', { garder: 'compte' }, c.session.token)]); } finally { fin(); } expect(l[0].code).toBe(409); expect(l[0].v.erreur).toMatch(/Rien n’a été supprimé/);
    await m.post('reprendre', { partie: c.id }); for (const q of [vu, { ...vu, autres: [c.id] }, { ...vu, partie: c.id }, { partie: c.id, autres: [a.id, a.id], corbeille: [] }]) expect((await n.post('supprimer', { ...q, ...d })).code).toBe(409); for (const q of [{ partie: undefined }, { partie: a.id }, { partie: a.id, autres: 'x' }]) expect((await n.post('supprimer', { ...q, ...d })).code).toBe(400);
    expect([nom(a.id), nom(c.id)]).toEqual([NOM, 'Deuxième']); expect((await n.etat()).compte!.gardees.map((p) => p.id)).toEqual([a.id]); if (garder) return; expect((await n.post('supprimer', d)).code).toBe(200); expect([nom(a.id), nom(c.id)]).toEqual(['Voyageur parti', 'Voyageur parti']);
  }, 60_000);
});
describe('compte sans connexion', () => {
  test('Apple supprimé : pas de simple déconnexion ; une connexion ajoutée règle tout', async () => {
    const { a, n } = await rangee('o-1', 'apple'); expect(await avis('account-deleted', 'o-1')).toBe(200); expect((await n.etat()).compte!.liens).toEqual([]); for (const partout of [false, true]) expect((await n.post('sortir', { partout })).code).toBe(409); b.serveur.comptes.purger(); expect(nom(a.id)).toBe(NOM);
    expect(await n.connecter(x, 'google', 'o-1'), 'on demande d’abord').toBe('confirmer'); expect((await n.etat()).attente).toMatchObject({ fournisseur: 'google', autre: false }); expect((await n.post('confirmer', { choix: 'lier' })).code).toBe(200); expect((await n.etat()).attente).toBeUndefined(); expect((await n.etat()).compte!.partie!.id).toBe(a.id); expect((await n.post('sortir')).code).toBe(200); expect(nom(a.id)).toBe(NOM);
  }, 60_000);
  test('ou toutes ses parties restent sur ce navigateur', async () => {
    const { a, n } = await rangee('o-2', 'apple'), c = await partie('Deuxième'), m = new Map<string, string>(); await parti(c); await n.post('rattacher', { garder: 'compte' }, c.session.token); await avis('account-deleted', 'o-2'); await page(n, m, async ({ compte }) => { await compte.lire(); await compte.supprimer(true, { tout: true }); });
    expect([nom(a.id), nom(c.id)]).toEqual([NOM, 'Deuxième']); expect((await n.etat()).compte).toBeNull(); const l = [JSON.parse(m.get('roader.invite')!), ...JSON.parse(m.get('roader.laissees')!)]; expect(l.map((s) => s.player)).toEqual([a.id, c.id]); for (const s of l) await parti(await Voyageur.arriver(b.port, undefined, s));
    await page(nav(), m, async ({ compte, partieLocale }) => { await compte.regarder(); expect(compte.get().ici).toMatchObject([{ player: c.id, etat: 'libre' }]); await compte.rouvrir(c.id); expect(partieLocale()!.player).toBe(c.id); expect(m.get('roader.laissees')).toContain(a.id); });
  }, 60_000);
  test('plus personne de connecté : à la corbeille, et le même identifiant Apple la rend', async () => {
    const { a, n } = await rangee('o-3', 'apple'); await n.post('sortir'); await avis('account-deleted', 'o-3'); expect(nom(a.id)).toBe('Voyageur parti'); const o = nav(); await o.connecter(x, 'apple', 'o-3'); expect((await o.etat()).compte!.corbeille.map((p) => p.id)).toEqual([a.id]); expect((await o.post('recuperer', { partie: a.id })).code).toBe(200); expect(nom(a.id)).toBe(NOM);
  }, 60_000);
});
describe('ne pas jouer n’efface rien', () => {
  const AN = 366 * 864e5, plusTard = async (ms: number, f: () => Promise<void>) => { const vrai = Date.now; vi.spyOn(Date, 'now').mockImplementation(() => vrai() + ms); try { await f(); } finally { vi.restoreAllMocks(); } };
  test('un an plus tard : sans compte, avec une connexion, ou sans plus aucune', async () => {
    const seule = await partie(), lie = await rangee('t-1'), nu = await rangee('t-2', 'apple'), entree = await partie('Jeton'); await parti(seule); await parti(entree); await nu.n.etat(); await avis('account-deleted', 't-2'); const vide = nav(); await vide.connecter(x, 'discord', 't-3'); const v = (await vide.billet()).player, C = b.serveur.comptes, cv = C.parties.get(v)!.compte;
    await plusTard(AN, async () => {
      C.purger(); await b.serveur.etat.sauver(); C.purger(); for (const id of [seule.id, lie.a.id, nu.a.id]) expect(nom(id)).toBe(NOM); expect((await lie.n.etat()).compte, 'session finie').toBeNull(); expect((await nu.n.etat()).compte, 'dernière clé : elle ouvre encore').toMatchObject({ liens: [], partie: { id: nu.a.id } }); expect((await nu.n.billet()).player).toBe(nu.a.id);
      expect((await b.serveur.etat.bd.lire('select joueur from corbeille where joueur = any($1::text[])', [[seule.id, lie.a.id, nu.a.id]]))).toEqual([]); expect(C.comptes.has(cv), 'une connexion l’ouvre encore').toBe(true);
    });
    await lie.n.connecter(x, 'discord', 't-1'); expect((await lie.n.etat()).compte!.partie!.id).toBe(lie.a.id); await parti(await Voyageur.arriver(b.port, undefined, seule.session));
  }, 60_000);
  test('compte sans porte : une partie jamais commencée part, une partie commencée reste', async () => {
    const n = nav(), C = b.serveur.comptes; await n.connecter(x, 'discord', 't-4'); const v = (await n.billet()).player, cv = C.parties.get(v)!.compte, o = await rangee('t-5'), co = C.parties.get(o.a.id)!.compte; for (const k of [cv, co]) { C.fermerTout(k, 'fin'); for (const [q, l] of C.identites) if (l.compte === k) C.identites.delete(q); }
    C.purger(); expect([C.comptes.has(cv), C.comptes.has(co)]).toEqual([false, true]); expect(nom(v)).toBe('Voyageur parti'); expect(nom(o.a.id)).toBe(NOM);
  }, 60_000);
});
test('coupures : base en panne au moment d’effacer, puis au moment de rendre', async () => {
  const { a, n } = await rangee('c-1'), panne = () => { const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = () => Promise.reject(new Error('coupée')); return () => { bd.lot = lot; }; }; let fin = panne(); try { expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(503); } finally { fin(); } expect(nom(a.id)).toBe(NOM); expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200);
  const o = nav(); await o.connecter(x, 'discord', 'c-1'); const E = b.serveur.etat, sauver = E.sauver.bind(E); fin = panne(); try { expect((await o.post('recuperer', { partie: a.id })).code).toBe(503); } finally { fin(); } await sauver(); await b.redemarrer(); const e = (await o.etat()).compte!, la = nom(a.id) === NOM; expect(la ? e.partie?.id : e.corbeille[0]?.id, 'dans le monde ou à la corbeille, jamais nulle part').toBe(a.id); expect(await b.serveur.etat.bd.lire('select joueur from corbeille where rendue')).toEqual([]);
}, 90_000);
