/** Règle : un doute garde la partie, seul un « effacer » explicite l'efface. Chaque essai est une course ou une coupure trouvée à la contre-vérification. */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { Session } from '@roader/protocol';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, x: Faux; const nav = () => new Navigateur(b.port), T = (c: string) => c.repeat(43), NOM = 'Précieuse';
beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2619, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
const parti = (v: Voyageur) => v.partir().then(() => jusqua(() => !b.serveur.partie.present(v.id), 'départ')), nom = (id: string) => b.serveur.etat.joueurs.get(id)!.name;
const rangee = async (sujet: string) => { const a = await Voyageur.arriver(b.port), n = nav(); await parti(a); await n.connecter(x, 'discord', sujet); await n.post('rattacher', {}, a.session.token); b.serveur.etat.joueurs.get(a.id)!.name = NOM; return { a, n }; };
/** Base lente : le temps qu'une autre demande passe pendant l'attente. */
const lente = (ms: number) => { const bd = b.serveur.etat.bd, lot = bd.lot; bd.lot = async (r) => { await pause(ms); return lot.call(bd, r); }; return () => { bd.lot = lot; }; };
const entre = (s: Session) => Voyageur.arriver(b.port, undefined, s).then(async (v) => { const ok = v.id === s.player && v.me.name === NOM; await parti(v); return ok; }, () => false);
const garder = (t: string) => ({ sur: true, garder: true, jeton: t });
/** Une page du jeu : son stockage, son adresse, et les demandes de son navigateur. */
async function page(n: Navigateur, m: Map<string, string>, faire: (c: typeof import('../apps/client/src/game/compte.ts')) => Promise<void>, filtre?: (u: string, o: RequestInit) => void) {
  vi.resetModules(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); vi.stubGlobal('location', { href: ADRESSE + '/', reload: () => {} }); vi.stubGlobal('history', { replaceState: () => {} });
  const vrai = globalThis.fetch; vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => { if (!u.startsWith('/')) return vrai(u, o); filtre?.(u, o); const h = o.headers as Record<string, string> | undefined; return o.method === 'POST' ? n.demander(u, JSON.parse(o.body as string), { origin: ADRESSE, ...(h?.authorization && { authorization: h.authorization }) }) : n.demander(u); });
  try { await faire(await import('../apps/client/src/game/compte.ts')); } finally { vi.unstubAllGlobals(); }
}

describe('supprimer le compte en gardant la partie, pendant que…', () => {
  test('la page se recharge : la partie reste, le compte aussi, et l’on peut recommencer', async () => {
    const { a, n } = await rangee('a-1'), fin = lente(300); let q, w; try { const s = n.post('supprimer', garder(T('a'))); await pause(120); w = await n.post('rattacher', {}, T('a')); q = await s; } finally { fin(); }
    expect(nom(a.id)).toBe(NOM); expect(w.v).toEqual({ etat: 'fait' }); expect(q.code).toBe(409); expect((await n.etat()).compte!.partie!.id).toBe(a.id); expect((await n.post('supprimer', garder(T('b')))).code).toBe(200); expect(await entre({ player: a.id, token: T('b') })).toBe(true);
  });
  test('un second onglet présente la clé avant qu’elle soit connue : il la garde', async () => {
    const { a, n } = await rangee('a-2'), m = new Map([['roader.invite', JSON.stringify({ player: a.id, token: T('d') })]]); await page(n, m, async ({ compte }) => { await compte.entrer(); });
    expect(m.get('roader.invite'), 'seule clé de la partie').toContain(T('d')); expect((await n.post('supprimer', garder(T('d')))).code).toBe(200); expect(await entre({ player: a.id, token: T('d') })).toBe(true);
  });
  test('un autre appareil supprime aussi : un seul la garde, l’autre l’apprend', async () => {
    const { a, n } = await rangee('b-1'), m = nav(); await m.connecter(x, 'discord', 'b-1'); const fin = lente(300); let l; try { const s = n.post('supprimer', garder(T('e'))); await pause(120); l = await Promise.all([s, m.post('supprimer', garder(T('f')))]); } finally { fin(); }
    expect(nom(a.id)).toBe(NOM); expect(l.map((q) => q.code).sort()).toEqual([200, 409]); const k = l[0]!.code === 200 ? 'e' : 'f', autre = k === 'e' ? 'f' : 'e'; expect(await entre({ player: a.id, token: T(k) })).toBe(true); expect((await (k === 'e' ? m : n).post<{ erreur: string }>('supprimer', garder(T(autre)))).v.erreur).toMatch(/autre appareil/);
  });
  test('un autre appareil l’efface : dans le doute, elle reste', async () => {
    const { a, n } = await rangee('b-2'), m = nav(); await m.connecter(x, 'discord', 'b-2'); const fin = lente(300); let l; try { const s = m.post('supprimer', { sur: true, garder: false }); await pause(120); l = await Promise.all([s, n.post('supprimer', garder(T('g')))]); } finally { fin(); }
    expect(l.map((q) => q.code)).toEqual([409, 200]); expect(await entre({ player: a.id, token: T('g') })).toBe(true);
  });
  test('sans partie, ou avec un jeton qui n’ouvre rien : refus, rien n’est effacé', async () => {
    const { a, n } = await rangee('b-3'), C = b.serveur.comptes, c = C.parties.get(a.id)!.compte; expect(C.supprimer(c, T('h'))).toBeNull(); expect(nom(a.id)).toBe(NOM); C.comptes.get(c)!.partie = null; expect((await n.post('supprimer', garder(T('h')))).code).toBe(409); expect(nom(a.id)).toBe(NOM); expect((await n.etat()).compte!.gardees).toHaveLength(1);
  });
  test('compte où plus personne n’entre : une partie qu’un navigateur ouvre encore lui est rendue', async () => {
    const { a, n } = await rangee('b-4'), o = await rangee('b-5'), C = b.serveur.comptes, c = C.parties.get(a.id)!.compte, d = C.parties.get(o.a.id)!.compte; C.preparer([...C.sessions.values()].find((s) => s.compte === c)!, T('i')); expect(n).toBeTruthy();
    for (const k of [c, d]) { C.fermerTout(k, 'fin'); for (const [q, l] of C.identites) if (l.compte === k) C.identites.delete(q); } C.purger(); expect(await entre({ player: a.id, token: T('i') })).toBe(true); expect(nom(o.a.id), 'commencée : gardée, même sans porte').toBe(NOM); expect(C.parties.get(o.a.id)!.compte).toBe(d);
  });
});

describe('côté page', () => {
  test('supprimer n’oublie pas une autre partie qui attend dans ce navigateur, que l’on garde ou que l’on efface', async () => {
    for (const g of [true, false]) { const { n } = await rangee('e-' + g), y = await Voyageur.profil(b.port), m = new Map([['roader.invite', JSON.stringify(y)]]); await page(n, m, async ({ compte }) => { await compte.supprimer(g); }); expect(JSON.stringify([...m]), String(g)).toContain(y.token); }
  });
  test('suppression refusée : la clé d’avant revient, la nouvelle n’est pas jetée', async () => {
    const { a, n } = await rangee('e-3'), y = await Voyageur.profil(b.port), m = new Map([['roader.invite', JSON.stringify(y)]]), bd = b.serveur.etat.bd, lot = bd.lot; let k = 0; bd.lot = (r) => (++k > 1 ? Promise.reject(new Error('coupée')) : lot.call(bd, r)); const C = b.serveur.comptes, vrai = C.supprimer.bind(C); C.supprimer = () => null;
    try { await page(n, m, async ({ compte, partieLocale }) => { await expect(compte.supprimer(true)).rejects.toThrow(); expect(partieLocale()).toEqual(y); expect(compte.laissees()).toBe(1); }); } finally { bd.lot = lot; C.supprimer = vrai; } expect(m.get('roader.laissees')).toContain(a.id); expect(nom(a.id)).toBe(NOM);
  });
  test('« garder » sans savoir quelle partie : rien ne part', async () => {
    const { a, n } = await rangee('c-1'), envois: string[] = [], m = new Map<string, string>(); await page(n, m, async ({ compte }) => { await expect(compte.supprimer(true)).rejects.toThrow(); }, (u, o) => { if (o.method !== 'POST') throw new TypeError('coupé'); envois.push(u); });
    expect(envois).toEqual([]); expect(nom(a.id)).toBe(NOM); await page(n, m, async ({ compte }) => { await compte.supprimer(true); }); expect(await entre(JSON.parse(m.get('roader.invite')!))).toBe(true);
  });
  test('compte plein : on continue celle du compte, l’autre reste au navigateur et revient ; ou l’on en efface une', async () => {
    const { a, n } = await rangee('d-1'), C = b.serveur.comptes, s = [...C.sessions.values()].find((q) => C.comptes.get(q.compte)?.partie === a.id)!, autres: string[] = []; for (let i = 0; i < 9; i++) { const p = await Voyageur.profil(b.port); autres.push(p.player); C.rattacher(s, p.token, 'compte'); } expect(C.gardees(s.compte)).toHaveLength(9);
    const v = await Voyageur.arriver(b.port), m = new Map([['roader.invite', JSON.stringify(v.session)]]); b.serveur.etat.modules.get(v.voiture().id)!.e.spec.paint.base = '#123456'; await parti(v); const choix = (c: typeof import('../apps/client/src/game/compte.ts').compte) => jusqua(() => c.get().choix, 'choix');
    await page(n, m, async ({ compte, partieLocale }) => { const e = compte.entrer(); expect((await choix(compte)).plein).toBe(true); compte.choisir('laisser'); expect((await e)!.player).toBe(a.id); expect(partieLocale()).toBeNull(); expect(compte.laissees()).toBe(1); });
    await page(n, m, async ({ compte }) => { expect((await compte.entrer())!.player, 'on ne redemande pas').toBe(a.id); await compte.rouvrir(v.id); const e = compte.entrer(); await choix(compte); await compte.effacer(autres[0]!); expect(compte.get().choix!.plein).toBe(false); compte.choisir('ici'); expect((await e)!.player).toBe(v.id); expect(compte.laissees()).toBe(0); });
    expect(nom(autres[0]!)).toBe('Voyageur parti'); expect(nom(a.id)).toBe(NOM); for (const q of [{ partie: autres[1], sur: false }, { partie: v.id, sur: true }, { partie: 'j_inconnue', sur: true }]) expect((await n.post('effacer', q)).code).toBe(404); await b.redemarrer(); expect((await n.etat()).compte!.gardees).toHaveLength(9);
  }, 60_000);
  test('déconnecté : la partie laissée à ce navigateur revient', async () => {
    const o = await Voyageur.profil(b.port), m = new Map([['roader.laissees', JSON.stringify([o])]]); await page(nav(), m, async ({ compte, partieLocale }) => { expect(await compte.entrer()).toBeNull(); expect(partieLocale()).toEqual(o); expect(compte.laissees()).toBe(0); });
  });
});
