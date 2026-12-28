/** Navigateur partagé avec un compte sans connexion : sa dernière clé reste, quoi que fassent les autres onglets, et rien ne passe d'une personne à l'autre. */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { fournisseursDe } from '../apps/server/src/fournisseurs.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; const COTE = '__Host-roader-cote', SESSION = '__Host-roader', nav = () => new Navigateur(b.port);
beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2629, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
const partie = async (n: string) => { const a = await Voyageur.arriver(b.port), f = b.serveur.etat.joueurs.get(a.id)!; f.name = n; b.serveur.etat.sale('joueurs', a.id); await a.partir(); await jusqua(() => !b.serveur.partie.present(a.id), 'départ'); return a; };
const avis = (sub: string) => nav().demander('/api/compte/avis/apple', { payload: x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000) + 2, events: JSON.stringify({ type: 'account-deleted', sub }) }) }).then((r) => r.status);
/** Compte sans connexion, tenu par ce seul navigateur. */
const seul = async (s: string) => { const a = await partie('Lou ' + s), n = nav(); await n.connecter(x, 'apple', s); await n.post('rattacher', {}, a.session.token); expect(await avis(s)).toBe(200); return { a, n }; };
/** Puis quelqu'un d'autre s'en sert, avec son compte Discord. */
const partage = async (s: string) => { const r = await seul(s); expect(await r.n.connecter(x, 'discord', s + 'B')).toBe('confirmer'); expect((await r.n.post('confirmer', { choix: 'ouvrir' })).code).toBe(200); return r; };
const jouee = async (n: Navigateur) => (await n.etat()).compte?.partie?.id ?? null, sessions = (id: string) => { const c = b.serveur.comptes, k = c.parties.get(id)!.compte; return [...c.sessions.values()].filter((s) => s.compte === k).length; };
const lente = (ms: number) => { const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = async (r) => { await pause(ms); return lot.call(bd, r); }; return () => { bd.lot = lot; }; };

describe('la dernière clé reste', () => {
  test.each([['se déconnecte', 'sortir', {}], ['supprime son compte', 'supprimer', { sur: true, garder: false }]] as const)('l’autre %s pendant qu’un onglet lit', async (_n, chemin, corps) => {
    const { a, n } = await partage('c1' + chemin); await n.etat(); const v = n.vu!, fin = lente(400), s = n.post(chemin, chemin === 'supprimer' ? { ...corps, partie: v.partie?.id ?? null, autres: [], corbeille: [] } : corps); let lu = 0; for (let k = 0; k < 12; k++) { await pause(60); if (await jouee(n) === a.id) lu++; } // les lectures rendent la partie avant la réponse, qui efface ensuite son cookie
    expect((await s).code).toBe(200); fin(); expect(lu, 'l’onglet a bien lu entre les deux').toBeGreaterThan(0); expect(await jouee(n)).toBe(a.id);
  }, 60_000);
  test('partie rendue pendant un échange avec le fournisseur : on demande à qui elle est, et sa clé reste', async () => {
    const { a, n } = await partage('c2'); await n.post('sortir'); const retour = x.accepter(await n.depart('google'), 'c2G'), vieux = new Navigateur(b.port); for (const [k, c] of n.cookies) vieux.cookies.set(k, c); expect(await jouee(n)).toBe(a.id); expect(n.cookies.has(COTE), 'jamais effacée en rendant la partie').toBe(true);
    const r = await vieux.demander(new URL(retour).pathname + new URL(retour).search); expect(r.headers.get('location')).toBe('/?compte=confirmer'); expect((await vieux.post('confirmer', { choix: 'ouvrir' })).code).toBe(200); expect(vieux.cookies.get(COTE)!.v).toBe(n.cookies.get(COTE)!.v);
    n.cookies.set(SESSION, vieux.cookies.get(SESSION)!); expect(await jouee(n)).toBeNull(); await n.post('sortir'); expect(await jouee(n)).toBe(a.id);
  }, 60_000);
  test('une clé de côté morte s’efface', async () => { const { a, n } = await partage('c3'); for (const s of [...b.serveur.comptes.sessions.values()]) if (s.compte === b.serveur.comptes.parties.get(a.id)!.compte) b.serveur.comptes.fermer(s, 'essai'); await n.etat(); expect(n.cookies.has(COTE)).toBe(false); });
});
test('le compte retrouve une connexion ailleurs : la session de côté se ferme aussitôt, et n’ouvre plus rien', async () => {
  const { a, n } = await partage('c4'), z = nav(); expect(sessions(a.id)).toBe(1); await z.connecter(x, 'apple', 'c4'); expect(await jouee(z)).toBe(a.id); expect(sessions(a.id), 'celle de l’autre appareil seulement').toBe(1); await n.post('sortir'); expect(await jouee(n)).toBeNull(); expect(n.cookies.has(COTE)).toBe(false);
}, 60_000);
test('celle qu’on lui a rendue, elle, reste ouverte quand elle ajoute une connexion', async () => {
  const { a, n } = await partage('c5'); await n.post('sortir'); expect(await jouee(n)).toBe(a.id); expect(await n.connecter(x, 'google', 'c5G', true)).toBe('confirmer'); expect((await n.post('confirmer', { choix: 'lier' })).code).toBe(200); expect((await n.etat()).compte).toMatchObject({ liens: ['google'], partie: { id: a.id } }); expect(n.cookies.has(COTE)).toBe(false); expect(await jouee(n)).toBe(a.id);
}, 60_000);
describe('à qui est cette partie ?', () => {
  test('deux onglets, deux connexions : la réponse ne vaut que pour la question affichée', async () => {
    const { a, n } = await seul('c6'); await n.connecter(x, 'discord', 'c6D'); const un = (await n.etat()).attente!; await n.connecter(x, 'google', 'c6-autre'); const deux = (await n.etat()).attente!; expect(un.no).toBeTruthy(); expect(deux.no).not.toBe(un.no);
    for (const choix of ['lier', 'ouvrir', 'annuler']) expect((await n.post('confirmer', { choix, no: un.no })).code, choix).toBe(409); expect((await n.post('confirmer', { choix: 'lier', no: undefined })).code, 'page d’avant').toBe(409); expect((await n.etat()).compte!.liens).toEqual([]);
    const z = nav(); await z.connecter(x, 'google', 'c6-autre'); expect(await jouee(z), 'l’autre personne n’entre pas').toBeNull(); expect((await n.etat()).attente!.no, 'la seconde question attend toujours').toBe(deux.no); expect((await n.post('confirmer', { choix: 'annuler', no: deux.no })).code).toBe(200); expect(await jouee(n)).toBe(a.id);
  }, 60_000);
  test('une question arrivée pendant l’écriture de la réponse n’est pas effacée', async () => { const { n } = await seul('c7'); await n.connecter(x, 'discord', 'c7D'); const no = (await n.etat()).attente!.no, s = b.serveur.comptes, q = [...s.sessions.values()].at(-1)!; const fin = lente(300), r = n.post('confirmer', { choix: 'ouvrir', no }); await pause(100); s.hesiter(q, 'google', { sujet: 'c7G', rappel: null }); expect((await r).code).toBe(200); fin(); expect(s.attente(q)?.fournisseur).toBe('google'); });
});
describe('partie d’un autre dans ce navigateur, compte sans connexion', () => {
  test('rien n’entre d’office, même à peine commencée ou jamais', async () => {
    const { a, n } = await partage('c8'); await n.post('sortir'); await n.etat(); const neuve = await Voyageur.arriver(b.port), peu = await partie('Voyageur 88001'); await neuve.partir(); b.serveur.etat.joueurs.get(peu.id)!.debut = undefined;
    for (const p of [neuve, peu]) { expect((await n.post('rattacher', {}, p.session.token)).v).toMatchObject({ etat: 'choix', laisser: true, ici: { id: p.id }, compte: { id: a.id } }); expect(b.serveur.comptes.parties.has(p.id)).toBe(false); }
    expect((await n.post<{ etat: string }>('rattacher', { garder: 'compte' }, peu.session.token)).v.etat, 'à sa demande seulement').toBe('fait');
  }, 60_000);
  test('compte qui n’a plus qu’une corbeille : on demande aussi', async () => { const { a, n } = await seul('c9'), s = b.serveur.comptes, c = s.comptes.get(s.parties.get(a.id)!.compte)!, p = await partie('Deux c9'); c.partie = null; expect((await n.post('rattacher', {}, p.session.token)).v).toMatchObject({ etat: 'choix', laisser: true, compte: null }); c.partie = a.id; });
  test.each([['celle du compte continue, la clé de l’autre reste ici', 'laisser'], ['la sienne continue, sans toucher au compte', 'seule']] as const)('la page demande : %s', async (_n, choix) => {
    const { a, n } = await partage('c10' + choix), p = await partie('Beta ' + choix); await n.post('sortir'); await n.etat(); const m = new Map([['roader.invite', JSON.stringify(p.session)]]); vi.resetModules(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); vi.stubGlobal('location', { href: ADRESSE + '/', reload: () => {} }); vi.stubGlobal('history', { replaceState: () => {} });
    const vrai = fetch; vi.stubGlobal('fetch', (u: string, o: RequestInit = {}) => { if (!u.startsWith('/')) return vrai(u, o); const h = o.headers as Record<string, string> | undefined; return o.method === 'POST' ? n.demander(u, JSON.parse(o.body as string), { ...(h?.authorization && { authorization: h.authorization }), ...(h?.['x-compte'] && { 'x-compte': h['x-compte'] }) }) : n.demander(u); });
    try { const { compte } = await import('../apps/client/src/game/compte.ts'), r = compte.entrer(); await jusqua(() => !!compte.get().choix, 'question'); expect(compte.get().choix).toMatchObject({ laisser: true, ici: { id: p.id } }); compte.choisir(choix); const s = await r; if (choix === 'laisser') { expect(s!.player).toBe(a.id); expect(m.get('roader.laissees')).toContain(p.session.token); } else { expect(s).toBeNull(); expect(m.get('roader.invite')).toContain(p.session.token); expect(await jouee(n)).toBe(a.id); expect(await Promise.race([compte.entrer(), pause(4000).then(() => 'question')]), 'liaison coupée puis reprise : pas de nouvelle question').toBeNull(); expect(compte.get().choix).toBeNull(); } expect(b.serveur.comptes.parties.has(p.id)).toBe(false); } finally { vi.unstubAllGlobals(); }
  }, 60_000);
});
test('une lecture en retard ne remplace pas la session qui vient de s’ouvrir', async () => {
  const { a, n } = await seul('c12'); await n.connecter(x, 'discord', 'c12B'); const lue = await fetch(`http://127.0.0.1:${b.port}/api/compte`, { headers: { cookie: [...n.cookies].map(([k, c]) => `${k}=${c.v}`).join('; ') } }), tard = lue.headers.getSetCookie(); expect((await n.post('confirmer', { choix: 'ouvrir' })).code).toBe(200);
  const sienne = n.cookies.get(SESSION)!.v; for (const c of tard) { const [k, v] = c.split(';')[0]!.split('=') as [string, string]; if (v) n.cookies.set(k, { v, attributs: '' }); else n.cookies.delete(k); } // réponse partie avant, reçue après
  expect(n.cookies.get(SESSION)?.v).toBe(sienne); expect(await jouee(n)).toBeNull(); await n.post('sortir'); expect(await jouee(n), 'et la partie gardée revient').toBe(a.id); expect(n.cookies.get(COTE)!.attributs, 'pour longtemps').toMatch(/Max-Age=34560000/);
}, 60_000);
test('« Ouvrir » sans pouvoir écrire : rien n’est mis de côté', async () => {
  const { a, n } = await seul('c13'); await n.connecter(x, 'discord', 'c13B'); await n.etat(); const e = b.serveur.etat, vrai = e.sauver, c = b.serveur.comptes, k = c.parties.get(a.id)!.compte; e.sauver = () => Promise.reject(new Error('coupée')); try { const no = c.attente([...c.sessions.values()].find((s) => s.compte === k)!)!.no; expect((await n.post('confirmer', { choix: 'ouvrir', no })).code).toBe(503); } finally { e.sauver = vrai; }
  expect([...c.sessions.values()].filter((s) => s.compte === k).map((s) => !!s.cote)).toEqual([false]); expect(await jouee(n)).toBe(a.id);
}, 60_000);
/** Une page ouverte avant : ses propres cookies partent avec elle, tels qu'ils sont maintenant dans le navigateur. */
const fermeAilleurs = async (n: Navigateur, s: string) => { const m = nav(); await m.connecter(x, 'discord', s); await m.etat(); expect((await m.post('sortir', { partout: true })).code).toBe(200); void n; };
test.each([[true], [false]])('A retrouve son compte chez elle, B sort sans rien relire (serveur relancé : %s) : fermé ici', async (relance) => {
  const s = 'c14' + relance, { a, n } = await partage(s); if (relance) await b.redemarrer(); const z = nav(); await z.connecter(x, 'apple', s); expect(await jouee(z)).toBe(a.id); await n.post('sortir'); expect((await n.etat()).compte, 'B ne voit pas le compte de A').toBeNull(); expect(n.cookies.has(COTE)).toBe(false); expect(sessions(a.id), 'reste celle de chez elle').toBe(1); expect(await jouee(z)).toBe(a.id);
}, 90_000);
test.each([['session de B fermée ailleurs', false], ['B sorti dans un autre onglet', true]] as const)('page de B restée ouverte, %s : elle n’agit jamais sur le compte de A', async (_n, sorti) => {
  const s = 'c15' + sorti, { a, n } = await partage(s), libre = await partie('Libre ' + s); await n.etat(); const qui = n.vu!.qui; if (sorti) { const o = new Navigateur(b.port); o.cookies = n.cookies; await o.etat(); await o.post('sortir'); } else await fermeAilleurs(n, s + 'B'); const mort = new Map(n.cookies), c = b.serveur.comptes, k = c.parties.get(a.id)!.compte;
  for (const [chemin, corps] of [['rattacher', {}], ['rattacher', { garder: 'ici' }], ['rattacher', { garder: 'compte' }], ['billet', {}], ['depart', { fournisseur: 'google', lier: true }], ['delier', { fournisseur: 'apple' }], ['confirmer', { choix: 'ouvrir', no: 'x' }], ['supprimer', { sur: true, garder: false, partie: a.id, autres: [], corbeille: [] }], ['sortir', { partout: true }]] as const) { n.cookies = new Map(mort); n.vu = { ...n.vu!, qui }; const r = await n.post(chemin, corps, libre.session.token); if (chemin !== 'sortir') expect(r.code, chemin).toBe(401); expect(n.cookies.has(SESSION), chemin + ' : la clé morte est effacée').toBe(false); expect(c.parties.get(a.id)?.compte, chemin).toBe(k); expect(c.parties.has(libre.id), chemin).toBe(false); expect(sessions(a.id), chemin).toBe(1); }
  expect(await jouee(n), 'la partie gardée revient, et sa page agit').toBe(a.id); expect((await n.post<{ player: string }>('billet')).v.player).toBe(a.id);
}, 90_000);
test('deux comptes sans connexion dans le même navigateur : aucune lecture n’écrit la session', async () => {
  const { a, n } = await partage('c16'), c = b.serveur.comptes, p = await partie('Beta c16'); await n.etat(); await n.post('rattacher', {}, p.session.token); const k = c.parties.get(p.id)!.compte; for (const l of c.liens(k)) c.identites.delete(`${l.fournisseur}:${l.sujet}`); expect(c.orphelin(k)).toBe(true);
  const r = await n.demander('/api/compte'); expect(r.headers.getSetCookie().filter((q) => q.startsWith(SESSION + '='))).toEqual([]); expect(await jouee(n)).toBe(p.id); expect(n.cookies.has(COTE)).toBe(true); const w = await n.demander('/api/compte/billet', {}); expect(w.status).toBe(200); expect(w.headers.getSetCookie().some((q) => q.startsWith(SESSION + '=' + n.cookies.get(SESSION)!.v)), 'renouvelée en entrant dans le jeu').toBe(true); expect(c.parties.get(a.id)).toBeTruthy();
}, 60_000);
test('lire son compte est limité, largement', async () => { const c = await banc(2630, { adresse: ADRESSE, fournisseurs: x.liste, profilsParMinute: 30 }); try { const l: number[] = []; for (let k = 0; k < 320; k++) l.push((await fetch(`http://127.0.0.1:${c.port}/api/compte`)).status); const n = l.indexOf(429); expect(n).toBeGreaterThanOrEqual(120); } finally { await c.fermer(); } }, 60_000);
test('Discord et Google réglés, rien pour Apple : Apple n’existe pas du tout', async () => {
  const dits: string[] = [], r = fournisseursDe({ ADRESSE_PUBLIQUE: ADRESSE, DISCORD_ID: '1', DISCORD_SECRET: 'a', GOOGLE_ID: '2', GOOGLE_SECRET: 'b' }, (t) => dits.push(t)); expect(r.liste.map((f) => f.cle)).toEqual(['discord', 'google']); expect(dits, 'aucun avertissement').toEqual([]); expect(fournisseursDe({ ADRESSE_PUBLIQUE: ADRESSE, APPLE_SERVICE_ID: 'x', APPLE_EQUIPE: 'y' }, () => {}).liste, 'clés incomplètes').toEqual([]);
  const c = await banc(2631, { adresse: r.adresse!.origin, fournisseurs: r.liste }); try {
    const n = new Navigateur(c.port); expect((await n.etat()).fournisseurs, 'la page ne montre que ces deux boutons').toEqual([{ cle: 'discord', nom: 'Discord' }, { cle: 'google', nom: 'Google' }]); for (const f of ['discord', 'google']) expect((await n.post<{ aller: string }>('depart', { fournisseur: f })).v.aller).toMatch(/^https:\/\/(discord\.com|accounts\.google\.com)\//);
    expect((await n.post('depart', { fournisseur: 'apple' })).code).toBe(404); const q = await n.demander(`/api/compte/retour/apple?code=x&state=${'s'.repeat(43)}`); expect(q.headers.get('location')).toBe('/?compte=rate'); const payload = x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000), events: JSON.stringify({ type: 'account-deleted', sub: 'z' }) }); expect((await n.demander('/api/compte/avis/apple', { payload })).status).toBe(404); expect(c.serveur.comptes.sessions.size).toBe(0);
  } finally { await c.fermer(); }
}, 60_000);
