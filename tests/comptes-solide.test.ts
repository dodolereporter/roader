/** Défauts trouvés à la relecture des comptes : chacun a ici l'essai qui l'aurait vu. */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { itemDef } from '@roader/content';
import type { Session } from '@roader/protocol';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; const nav = (q = b) => new Navigateur(q.port), jeton = (c: string) => c.repeat(43);
beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2615, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
const parti = (v: Voyageur) => v.partir().then(() => jusqua(() => !b.serveur.partie.present(v.id), 'départ'));
/** Une partie rangée dans un compte. */
const rangee = async (sujet: string) => { const a = await Voyageur.arriver(b.port), n = nav(); await parti(a); await n.connecter(x, 'discord', sujet); expect((await n.post('rattacher', {}, a.session.token)).v).toEqual({ etat: 'fait' }); return { a, n }; };
const entre = (s: Session) => Voyageur.arriver(b.port, undefined, s).then(async (v) => { await parti(v); return true; }, () => false);
const couper = () => { const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = () => Promise.reject(new Error('coupée')); return () => { bd.lot = lot; }; };

describe('supprimer le compte, garder la partie', () => {
  test('base coupée : rien n’est fait, et la même demande aboutit ensuite', async () => {
    const { a, n } = await rangee('s-1'), s = { player: a.id, token: jeton('a') }, d = { sur: true, garder: true, jeton: s.token }, remettre = couper(); try { expect((await n.post('supprimer', d)).code).toBe(503); expect((await n.etat()).compte!.partie!.id, 'le compte est toujours là').toBe(a.id); } finally { remettre(); }
    expect((await n.post('supprimer', d)).code).toBe(200); expect(await entre(s)).toBe(true); expect((await n.etat()).compte).toBeNull();
  });
  test('base coupée entre les deux temps : la partie s’ouvre, la demande répétée finit le travail, même après un redémarrage', async () => {
    const { a, n } = await rangee('s-2'), s = { player: a.id, token: jeton('b') }, d = { sur: true, garder: true, jeton: s.token }, bd = b.serveur.etat.bd, lot = bd.lot; let k = 0; bd.lot = (r) => (++k > 1 ? Promise.reject(new Error('coupée')) : lot.call(bd, r));
    try { expect((await n.post('supprimer', d)).code).toBe(503); expect(k).toBeGreaterThan(1); } finally { bd.lot = lot; }
    expect(await entre(s)).toBe(true); expect((await n.post('supprimer', d)).code).toBe(200); await b.redemarrer(); expect(await entre(s)).toBe(true);
  });
  test('arrêt brutal entre les deux temps : le compte et la partie sont là, l’ancien parcours reprend', async () => {
    const { a, n } = await rangee('s-3'), C = b.serveur.comptes, s = [...C.sessions.values()].find((q) => C.comptes.get(q.compte)?.partie === a.id)!, t = jeton('c'); expect(C.preparer(s, t)).toBe(true); await b.redemarrer();
    expect(await entre({ player: a.id, token: t }), 'la partie est encore au compte').toBe(false); expect((await n.post('rattacher', {}, t)).v).toEqual({ etat: 'fait' }); expect((await n.billet()).player).toBe(a.id); expect((await n.etat()).compte!.gardees).toHaveLength(0);
  });
  test('réponse perdue : la clé rangée d’avance par le navigateur ouvre la partie ; une clé déjà prise est refusée', async () => {
    const { a, n } = await rangee('s-4'), o = await Voyageur.profil(b.port); expect((await n.post('supprimer', { sur: true, garder: true, jeton: o.token })).code).toBe(409); expect((await n.etat()).compte!.partie!.id).toBe(a.id);
    const s = { player: a.id, token: jeton('d') }; void n.post('supprimer', { sur: true, garder: true, jeton: s.token }).catch(() => {}); await jusqua(() => !b.serveur.comptes.parties.has(a.id), 'suppression'); expect(await entre(s)).toBe(true); expect(await entre(o)).toBe(true);
  });
  test('côté page : la clé est rangée avant la demande, et y reste si la réponse se perd', async () => {
    const { a, n } = await rangee('s-5'), m = new Map<string, string>(); let vus = 0, perdre = false;
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); vi.stubGlobal('location', { href: ADRESSE + '/?compte=ok', reload: () => { vus++; } }); vi.stubGlobal('history', { replaceState: () => {} });
    const vrai = globalThis.fetch; vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => {
      if (!u.startsWith('/')) return vrai(u, o); if (u.endsWith('supprimer')) expect(m.get('roader.invite'), 'rangée d’abord').toContain(JSON.parse(o.body as string).jeton);
      const h = o.headers as Record<string, string> | undefined, r = o.method === 'POST' ? await n.demander(u, JSON.parse(o.body as string), { origin: ADRESSE, ...(h?.authorization && { authorization: h.authorization }) }) : await n.demander(u); if (perdre && u.endsWith('supprimer')) { perdre = false; throw new TypeError('coupé'); } return r;
    });
    try {
      const { compte, partieLocale } = await import('../apps/client/src/game/compte.ts'); expect(compte.get().mot, 'rien d’affirmé sur la foi de l’adresse').toBeNull(); expect((await compte.entrer())!.player).toBe(a.id); expect(compte.get().mot).toMatch(/enregistrée sur votre compte/);
      perdre = true; await compte.supprimer(true); expect(vus).toBe(1); const s = partieLocale()!; vi.unstubAllGlobals(); expect(await entre(s)).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  }, 30_000);
  test('adresse « ?compte=ok » inventée : la page dit que rien n’a abouti', async () => {
    vi.resetModules(); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }); vi.stubGlobal('location', { href: ADRESSE + '/?compte=ok' }); vi.stubGlobal('history', { replaceState: () => {} }); vi.stubGlobal('fetch', async () => Response.json({ fournisseurs: [], compte: null }));
    try { const { compte } = await import('../apps/client/src/game/compte.ts'); expect(await compte.entrer()).toBeNull(); expect(compte.get().mot).toMatch(/n’a pas abouti/); } finally { vi.unstubAllGlobals(); }
  });
});

test('effacer une partie retire le nom partout, même recopié, cédé ou changé depuis', async () => {
  const a = await Voyageur.arriver(b.port), ami = await Voyageur.arriver(b.port, a.hello.invite), E = b.serveur.etat, P = b.serveur.partie; const { quais } = await import('../apps/server/src/bac.ts') as unknown as { quais?: () => number[][] }, Q = (quais ?? (await import('../apps/server/src/lieux.ts') as unknown as { quais: () => number[][] }).quais)();
  await a.faire({ k: 'avatar', avatar: a.me.avatar, name: 'Zebulon' }); for (const v of [a, ami]) await v.faire({ k: 'descendre' });
  const tenir = (v: Voyageur, def: 'coussin' | 'tasse' | 'demibatterie') => { const i = E.creerObjet(def, v.id, { at: 'main', player: v.id }, itemDef(def).color, 'Essai'); P.majObjet(i); return i; };
  const garde = tenir(a, 'coussin'); await a.faire({ k: 'signer', item: garde.id }); P.deplacer(garde, { at: 'consigne', player: a.id }); const cede = tenir(a, 'tasse'); await a.faire({ k: 'signer', item: cede.id }); cede.owner = ami.id; P.deplacer(cede, { at: 'consigne', player: ami.id }); await ami.partir().then(() => jusqua(() => !P.present(ami.id), 'départ')); const w = await Voyageur.arriver(b.port, undefined, ami.session); await w.faire({ k: 'signer', item: cede.id }).catch(() => { cede.tag.signed.push(w.me.name); cede.tag.signataires?.push(w.id); });
  if (!w.me.friends.length) throw new Error('ami attendu'); for (const v of [a, w]) { const s = P.sessions.get(v.id)!; if (s.siege) await v.faire({ k: 'descendre' }); const i = tenir(v, 'demibatterie'); let mis = false; for (const q of Q) { b.placer(v, [q[0]!, q[1]!, q[2]!]); try { P.bac.installer(s, i); mis = true; break; } catch (e) { if (!/quai/.test((e as Error).message)) throw e; } } expect(mis).toBe(true); }
  expect(E.joueurs.get(w.id)!.journal.find((j) => j.key === 'bac')!.text).toMatch(/Zebulon et /); await a.faire({ k: 'avatar', avatar: a.me.avatar, name: 'Yolande' }); const numero = E.joueurs.get(a.id)!.numero; await parti(a);
  const n = nav(); await n.connecter(x, 'discord', 'n-1'); await n.post('rattacher', {}, a.session.token); expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); await E.sauver();
  for (const t of ['joueurs', 'modules', 'objets', 'monde', 'telephones', 'messages', 'conversations']) for (const l of await E.bd.lire<{ t: string }>(`select to_jsonb(q)::text as t from ${t} q`)) expect(l.t, t).not.toMatch(/Zebulon|Yolande/);
  expect(cede.tag.signed, 'la signature de l’ami reste').toEqual([w.me.name]); expect(E.joueurs.get(w.id)!.journal.find((j) => j.key === 'bac')!.text).toMatch(new RegExp(`grâce à Voyageur parti et ${w.me.name}\\.`)); await jusqua(() => w.bac.slots.some((q) => q?.name === 'Voyageur parti'), 'les présents le voient'); expect(E.joueurs.get(a.id)!.numero).not.toBe(numero); await w.partir();
});

test('signatures d’avant, sans auteur : retrouvé au chargement quand le nom ne laisse pas de doute', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port); await a.faire({ k: 'avatar', avatar: a.me.avatar, name: 'Isidore' }); const i = b.serveur.etat.creerObjet('tasse', c.id, { at: 'consigne', player: c.id }, '#ffffff', 'Essai'); i.tag.signed = ['Isidore', 'Personne', c.me.name]; for (const v of [a, c]) await parti(v); await b.serveur.etat.sauver(); await b.redemarrer();
  const j = b.serveur.etat.objets.get(i.id)!; expect(j.tag.signataires).toEqual([a.id, '', c.id]); b.serveur.etat.anonymiser(a.id); expect(j.tag.signed).toEqual(['Personne', c.me.name]); expect(j.tag.signataires).toEqual(['', c.id]);
});

test('partie commencée : apparence, nom de véhicule, peinture, contact ; dans le doute, de côté', async () => {
  const { a, n } = await rangee('c-1'), E = b.serveur.etat, com = b.serveur.com as unknown as { tel(i: string): { contacts: Set<string> } }, cas: [string, (v: Voyageur) => Promise<unknown> | unknown, string][] = [
    ['rien', () => {}, 'rien'], ['apparence', (v) => v.faire({ k: 'avatar', avatar: { ...v.me.avatar, taille: 1.95 }, name: v.me.name }), 'choix'], ['nom', (v) => v.faire({ k: 'nommer', module: v.voiture().id, name: 'Ma fidèle' }), 'choix'], ['peinture', (v) => { E.modules.get(v.voiture().id)!.e.spec.paint.base = '#123456'; }, 'choix'],
    ['contact', (v) => { com.tel(v.id).contacts.add(a.id); }, 'choix'], ['route', (v) => { E.modules.get(v.voiture().id)!.e.km = 12; }, 'cote'], ['dotation inconnue', (v) => { delete (E.joueurs.get(v.id) as { debut?: string }).debut; }, 'cote']];
  for (const [quoi, faire, etat] of cas) { const v = await Voyageur.arriver(b.port); await faire(v); await parti(v); expect((await n.post<{ etat: string }>('rattacher', {}, v.session.token)).v.etat, quoi).toBe(etat); expect(E.joueurs.has(v.id)).toBe(true); if (etat === 'cote') expect((await n.etat()).compte!.gardees.map((g) => g.id), quoi).toContain(v.id); }
  const neuf = await Voyageur.arriver(b.port); await parti(neuf); await b.redemarrer(); expect((await n.post<{ etat: string }>('rattacher', {}, neuf.session.token)).v.etat, 'relue en base, elle est toujours neuve').toBe('rien'); expect((await n.billet()).player).toBe(a.id);
});

test('rattacher ferme la liaison ouverte avec l’ancien jeton', async () => {
  const a = await Voyageur.arriver(b.port), n = nav(); await n.connecter(x, 'discord', 'l-1'); expect((await n.post('rattacher', {}, a.session.token)).v).toEqual({ etat: 'fait' }); await jusqua(() => a.clos, 'fermeture', 2000); expect((await n.billet()).player).toBe(a.id);
});

describe('avis d’Apple', () => {
  const s = () => Math.floor(Date.now() / 1000), avis = (type: string, sub: string, iat: number, fait: number = iat) => nav().demander('/api/compte/avis/apple', { payload: x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat, events: JSON.stringify({ type, sub, event_time: fait }) }) }).then((r) => r.status);
  test('en retard : il ne coupe pas une connexion refaite depuis, même après un redémarrage', async () => {
    const n = nav(); await n.connecter(x, 'apple', 't-1'); const l = () => [...b.serveur.comptes.identites.values()].find((q) => q.fournisseur === 'apple' && b.serveur.comptes.liens(q.compte).length === 1)!; l().le -= 86_400_000; await n.connecter(x, 'apple', 't-1'); await b.redemarrer();
    expect(await avis('consent-revoked', 't-1', s() - 3600)).toBe(200); expect(await avis('account-deleted', 't-1', s(), s() - 3600), 'signé maintenant, pour des faits d’il y a une heure').toBe(200); expect(l().rappel).not.toBeNull(); expect((await n.etat()).compte).not.toBeNull(); expect(await avis('consent-revoked', 't-1', s() + 2)).toBe(200); expect((await n.etat()).compte).toBeNull();
  });
  test.each(['account-delete', 'account-deleted'])('« %s » retire le lien', async (type) => {
    const n = nav(), sub = 't-' + type; await n.connecter(x, 'apple', sub); await n.connecter(x, 'discord', sub + '-d', true); expect((await n.etat()).compte!.liens).toHaveLength(2); expect(await avis(type, sub, s() + 2)).toBe(200); const m = nav(); await m.connecter(x, 'discord', sub + '-d'); expect((await m.etat()).compte!.liens).toEqual(['discord']);
  });
});

test('le jeu ne s’ouvre pas dans la page d’un autre site', async () => { for (const c of ['/', '/api/compte']) { const r = await fetch(`http://127.0.0.1:${b.port}${c}`); expect(r.headers.get('content-security-policy'), c).toMatch(/frame-ancestors 'none'/); expect(r.headers.get('x-frame-options')).toBe('DENY'); } });
