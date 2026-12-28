/** Comptes : on joue sans, on rattache sans rien perdre, on reprend partout. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { itemDef } from '@roader/content';
import type { ResumePartie, Session } from '@roader/protocol';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2611, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
const nav = () => new Navigateur(b.port), rattacher = (n: Navigateur, s: Session, garder?: string) => n.post<{ etat: string; ici?: ResumePartie; compte?: ResumePartie }>('rattacher', garder ? { garder } : {}, s.token);
/** Tout ce qui appartient à un joueur, tel que le serveur le tient. */
const avoir = (id: string) => { const E = b.serveur.etat, f = E.joueurs.get(id)!; return JSON.parse(JSON.stringify({ nom: f.name, avatar: f.avatar, credits: f.credits, mat: f.mat, amis: f.friends, journal: f.journal.filter((j) => j.key !== 'lieu-depart'), invitation: f.code, objets: [...E.objets.values()].filter((i) => i.owner === id).map((i) => [i.id, i.def, i.loc]), vehicules: E.possede(id).map((m) => [m.e.id, m.e.name, m.e.access, m.e.tow]).sort() })); };
/** Une partie qui a vécu : un ami, un objet au dépôt, un autre en main, des crédits, une note, un droit. */
async function vecue() {
  const a = await Voyageur.arriver(b.port), ami = await Voyageur.arriver(b.port, a.hello.invite), E = b.serveur.etat, P = b.serveur.partie, f = E.joueurs.get(a.id)!; await jusqua(() => a.me.friends.length, 'ami');
  E.solde(f, 37, 5, { genre: 'essai' }); E.noter(f, 'lac', 'Vu le lac'); await a.faire({ k: 'acces', module: a.caravane().id, access: 'amis' }); await a.faire({ k: 'descendre' });
  P.majObjet(E.creerObjet('coussin', a.id, { at: 'consigne', player: a.id }, itemDef('coussin').color, 'Essai')); P.majObjet(E.creerObjet('tasse', a.id, { at: 'main', player: a.id }, '#ffffff', 'Essai')); await ami.partir(); return a;
}

describe('rattacher', () => {
  test('première connexion : tout suit, et le jeton du navigateur n’ouvre plus rien', async () => {
    const a = await vecue(), n = nav(); await a.partir(); await jusqua(() => !b.serveur.partie.present(a.id), 'départ'); const avant = avoir(a.id);
    expect((await n.etat()).fournisseurs.map((f) => f.cle)).toEqual(['discord', 'google', 'apple']); expect(await n.connecter(x, 'discord', 'd-1')).toBe('ok'); expect((await rattacher(n, a.session)).v).toEqual({ etat: 'fait' }); expect(avoir(a.id)).toEqual(avant);
    await expect(Voyageur.arriver(b.port, undefined, a.session)).rejects.toThrow(/dans un compte/); expect((await fetch(`http://127.0.0.1:${b.port}/api/photo/p_x`, { headers: { authorization: `Bearer ${a.session.token}` } })).status).toBe(401);
    expect((await rattacher(n, a.session)).v.etat, 'réponse perdue, on redemande').toBe('fait');
    // un appareil vierge, puis un serveur relancé
    const m = nav(); expect(await m.connecter(x, 'discord', 'd-1')).toBe('ok'); const v = await Voyageur.arriver(b.port, undefined, await m.billet()); expect(v.id).toBe(a.id); expect(v.me.credits).toBe(avant.credits); expect(v.tenu()?.def).toBe('tasse'); await v.partir();
    await b.redemarrer(); const w = await Voyageur.arriver(b.port, undefined, await n.billet()); expect(w.id).toBe(a.id); const apres = avoir(a.id); expect({ ...apres, objets: 0 }).toEqual({ ...avant, objets: 0 }); expect(apres.objets.map((o: string[]) => o[0]).sort()).toEqual(avant.objets.map((o: string[]) => o[0]).sort()); await w.partir();
  });
  test('compte tout neuf sans partie : il en commence une, la même partout', async () => { const n = nav(), m = nav(); await n.connecter(x, 'google', 'g-neuf'); await m.connecter(x, 'google', 'g-neuf'); const s = await n.billet(); expect((await m.billet()).player).toBe(s.player); });
  test('appareil où l’on n’a rien fait : la partie du compte continue, sans question', async () => {
    const a = await vecue(), n = nav(); await a.partir(); await n.connecter(x, 'discord', 'd-2'); await rattacher(n, a.session); const m = nav(), c = await Voyageur.arriver(b.port); await jusqua(() => c.me.journal.some((j) => j.key === 'lieu-depart'), 'note du départ'); await c.partir(); await m.connecter(x, 'discord', 'd-2'); expect((await rattacher(m, c.session)).v.etat).toBe('rien'); expect((await m.billet()).player).toBe(a.id);
  });
  for (const garder of ['ici', 'compte'] as const) test(`deux parties avancées, on garde « ${garder} » : l’autre reste récupérable, entière`, async () => {
    const a = await vecue(), c = await vecue(), n = nav(), m = nav(), id = 'd-choix-' + garder; await a.partir(); await c.partir(); await jusqua(() => !b.serveur.partie.present(a.id) && !b.serveur.partie.present(c.id), 'départs'); await n.connecter(x, 'discord', id); await rattacher(n, a.session); const [va, vc] = [avoir(a.id), avoir(c.id)];
    await m.connecter(x, 'discord', id); const q = (await rattacher(m, c.session)).v; expect(q).toMatchObject({ etat: 'choix', ici: { id: c.id }, compte: { id: a.id } });
    const libre = await Voyageur.arriver(b.port, undefined, c.session); expect(libre.id, 'sans réponse, rien n’a bougé').toBe(c.id); await libre.partir(); await jusqua(() => !b.serveur.partie.present(c.id), 'départ');
    expect((await rattacher(m, c.session, garder)).v.etat).toBe('fait'); const [joue, autre] = garder === 'ici' ? [c.id, a.id] : [a.id, c.id], e = (await m.etat()).compte!; expect(e.partie!.id).toBe(joue); expect(e.gardees.map((g) => g.id)).toEqual([autre]); expect([avoir(a.id), avoir(c.id)]).toEqual([va, vc]);
    const vieux = await m.billet(); expect(vieux.player).toBe(joue); expect((await m.post('reprendre', { partie: autre })).code).toBe(200); await expect(Voyageur.arriver(b.port, undefined, vieux), 'billet pris avant le changement').rejects.toThrow(/jeton/i); expect((await m.billet()).player).toBe(autre); expect((await m.etat()).compte!.gardees.map((g) => g.id)).toEqual([joue]);
  });
  test('deux rattachements au même instant : une seule partie, un seul compte gagnant', async () => {
    const a = await vecue(); await a.partir(); const n = nav(), m = nav(); await n.connecter(x, 'discord', 'd-3'); await m.connecter(x, 'google', 'g-3'); const l = await Promise.all([rattacher(n, a.session), rattacher(m, a.session), rattacher(n, a.session)]);
    expect(l.map((r) => r.v.etat).sort()).toEqual(['ailleurs', 'fait', 'fait']); const E = b.serveur.etat, lus = await E.bd.lire<{ compte: string }>('select compte from parties_compte where joueur = $1', [a.id]); expect(lus).toHaveLength(1); expect([(await n.etat()).compte?.partie?.id, (await m.etat()).compte?.partie?.id].filter((i) => i === a.id)).toHaveLength(1);
  });
  test('coupure de la base au milieu : rien n’est annoncé, et redemander termine le travail', async () => {
    const a = await vecue(); await a.partir(); const n = nav(); await n.connecter(x, 'discord', 'd-4'); const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = () => Promise.reject(new Error('coupée')); const r = await rattacher(n, a.session); bd.lot = lot; expect(r.code).toBe(503); expect((await rattacher(n, a.session)).v.etat).toBe('fait');
    await b.redemarrer(); expect((await n.billet()).player).toBe(a.id);
  });
});

describe('au quotidien', () => {
  test('deux appareils à la fois : le dernier prend la main, l’autre est prévenu, aucun objet en double', async () => {
    const a = await vecue(), n = nav(), m = nav(); await a.partir(); await n.connecter(x, 'discord', 'd-5'); await m.connecter(x, 'discord', 'd-5'); await rattacher(n, a.session); const avant = avoir(a.id).objets.length, u = await Voyageur.arriver(b.port, undefined, await n.billet()); let fin: [number, string | undefined] | null = null; u.room.onLeave((c, r) => { fin = [c, r]; });
    const v = await Voyageur.arriver(b.port, undefined, await m.billet()); await jusqua(() => fin, 'avertissement'); expect(fin![0]).toBe(4409); expect(fin![1]).toMatch(/autre écran/); expect(v.id).toBe(a.id); expect([...b.serveur.partie.sessions.values()].filter((s) => s.f.id === a.id)).toHaveLength(1); expect(avoir(a.id).objets).toHaveLength(avant); await v.partir();
  });
  test('un billet ne sert qu’une fois, ouvre les photos le temps de la partie, et meurt avec elle', async () => {
    const n = nav(); await n.connecter(x, 'discord', 'd-6'); const s = await n.billet(), photo = () => fetch(`http://127.0.0.1:${b.port}/api/photo/p_x`, { headers: { authorization: `Bearer ${s.token}` } }).then((r) => r.status); expect(await photo()).toBe(401);
    const v = await Voyageur.arriver(b.port, undefined, s); expect(await photo()).toBe(404); await expect(Voyageur.arriver(b.port, undefined, s)).rejects.toThrow(/jeton/i); await v.partir(); await jusqua(() => !b.serveur.partie.present(v.id), 'départ'); expect(await photo()).toBe(401);
  });
  test('Discord, Google et Apple sur le même compte ; on en retire, jamais le dernier', async () => {
    const n = nav(); await n.connecter(x, 'discord', 'd-7'); const p = (await n.billet()).player; expect(await n.connecter(x, 'google', 'g-7', true)).toBe('lie'); expect(await n.connecter(x, 'apple', 'a-7', true)).toBe('lie'); expect((await n.etat()).compte!.liens.sort()).toEqual(['apple', 'discord', 'google']);
    for (const [f, s] of [['google', 'g-7'], ['apple', 'a-7']] as const) { const m = nav(); await m.connecter(x, f, s); expect((await m.billet()).player).toBe(p); } const o = nav(); await o.connecter(x, 'google', 'g-autre'); expect(await o.connecter(x, 'discord', 'd-7', true), 'déjà le compte de quelqu’un').toBe('pris'); expect(await n.connecter(x, 'google', 'g-encore', true)).toBe('deja');
    expect((await n.post('delier', { fournisseur: 'discord' })).code).toBe(200); expect((await n.post('delier', { fournisseur: 'apple' })).code).toBe(200); expect((await n.post('delier', { fournisseur: 'google' })).code).toBe(409); await jusqua(() => x.revoques.includes('rappel-a-7'), 'Apple prévenu'); const m = nav(); await m.connecter(x, 'discord', 'd-7'); expect((await m.billet()).player).not.toBe(p);
  });
  test('déconnexion : ici seulement, puis partout ; celui qui joue est arrêté', async () => {
    const [n, m, o] = [nav(), nav(), nav()]; for (const q of [n, m, o]) await q.connecter(x, 'discord', 'd-8'); const v = await Voyageur.arriver(b.port, undefined, await m.billet()), vieux = new Map(n.cookies); await n.post('sortir'); expect((await n.etat()).compte).toBeNull(); n.cookies = vieux; expect((await n.etat()).compte, 'l’ancien cookie est mort').toBeNull(); expect(v.clos).toBe(false);
    await o.post('sortir', { partout: true }); await jusqua(() => v.clos, 'arrêt'); expect((await m.post('billet')).code).toBe(401);
  });
  test('session : la fin est repoussée quand elle sert, jamais au-delà d’un an', async () => {
    const n = nav(); await n.connecter(x, 'discord', 'd-9'); const C = b.serveur.comptes, s = [...C.sessions.values()].at(-1)!, J = 86_400_000; s.expire = Date.now() + 5 * J; await n.etat(); expect(s.expire).toBeGreaterThan(Date.now() + 89 * J); s.cree = Date.now() - 364 * J; s.expire = Date.now() + J / 2; await n.etat(); expect(s.expire).toBeLessThan(Date.now() + 1.01 * J); s.expire = Date.now() - 1; expect((await n.etat()).compte).toBeNull(); expect(C.sessions.has(s.empreinte)).toBe(false);
  });
});

describe('supprimer', () => {
  test('garder la partie : elle redevient celle de ce navigateur, sans compte', async () => {
    const a = await vecue(), n = nav(); await a.partir(); await jusqua(() => !b.serveur.partie.present(a.id), 'départ'); await n.connecter(x, 'apple', 'a-1'); await rattacher(n, a.session); const avant = avoir(a.id); expect((await n.post('supprimer', { garder: true })).code, 'il faut confirmer').toBe(400);
    const neuf = { player: a.id, token: 'n'.repeat(43) }; expect((await n.post('supprimer', { sur: true, garder: true })).code, 'sans nouvelle clé, rien').toBe(400); expect((await n.post('supprimer', { sur: true, garder: true, jeton: neuf.token })).code).toBe(200); expect(avoir(a.id)).toEqual(avant); await expect(Voyageur.arriver(b.port, undefined, a.session)).rejects.toThrow(/jeton/i); const v = await Voyageur.arriver(b.port, undefined, neuf); expect(v.id).toBe(a.id); await v.partir();
    await jusqua(() => x.revoques.includes('rappel-a-1'), 'Apple prévenu'); const m = nav(); await m.connecter(x, 'apple', 'a-1'); expect((await m.etat()).compte!.partie, 'un compte neuf').toBeNull();
  });
  test('tout effacer, en pleine partie : plus un mot sur la personne, le monde continue', async () => {
    const a = await vecue(), n = nav(); await a.partir(); await n.connecter(x, 'discord', 'd-10'); await rattacher(n, a.session); const v = await Voyageur.arriver(b.port, undefined, await n.billet()), ami = b.serveur.etat.joueurs.get(v.me.friends[0]!)!; await v.faire({ k: 'nommer', module: v.voiture().id, name: 'Zorglub' }); await v.faire({ k: 'avatar', avatar: v.me.avatar, name: 'Zébulon' }); expect(ami.friends).toContain(a.id);
    expect((await n.post('supprimer', { sur: true, garder: false })).v).toEqual({ ok: true }); await jusqua(() => v.clos, 'arrêt'); expect(ami.friends).not.toContain(a.id); expect(b.serveur.partie.sessions.has(a.id)).toBe(false);
    const bd = b.serveur.etat.bd; for (const t of ['joueurs', 'modules', 'objets', 'telephones', 'comptes', 'identites', 'sessions_compte', 'parties_compte']) for (const l of await bd.lire<{ t: string }>(`select to_jsonb(q)::text as t from ${t} q`)) expect(l.t).not.toMatch(/Zorglub|Zébulon/); expect(await bd.lire('select 1 from parties_compte where joueur = $1', [a.id])).toHaveLength(0);
    await b.redemarrer(); expect(b.serveur.etat.joueurs.get(a.id)!.name).toBe('Voyageur parti'); const w = await Voyageur.arriver(b.port); await w.partir();
  });
  test('avis d’Apple : accès retiré déconnecte ; compte Apple supprimé retire ce lien, et le compte s’il n’a plus d’autre porte', async () => {
    const avis = (type: string, sub: string, plus = {}) => nav().demander('/api/compte/avis/apple', { payload: x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000) + 2, jti: 'j', events: { type, sub, event_time: 1 }, ...plus }) }, { origin: 'https://appleid.apple.com' }).then((r) => r.status);
    const n = nav(); await n.connecter(x, 'apple', 'a-2'); const p = (await n.billet()).player; expect(await avis('consent-revoked', 'a-2', { aud: 'autre' })).toBe(400); expect((await n.etat()).compte).not.toBeNull(); expect(await avis('email-disabled', 'a-2')).toBe(200); expect((await n.etat()).compte).not.toBeNull(); expect(await avis('consent-revoked', 'a-2')).toBe(200); expect((await n.etat()).compte).toBeNull(); await n.connecter(x, 'apple', 'a-2'); expect((await n.billet()).player).toBe(p);
    await n.connecter(x, 'discord', 'd-11', true); expect(await avis('account-deleted', 'a-2')).toBe(200); const m = nav(); await m.connecter(x, 'discord', 'd-11'); expect((await m.etat()).compte!.liens).toEqual(['discord']); expect((await m.billet()).player).toBe(p);
  });
});
