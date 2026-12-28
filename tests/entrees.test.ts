/** Portes du monde : places retenues, profils et connexions comptés par adresse. Un seul monde à la fois par processus. */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { PROTOCOL, ROOM } from '@roader/protocol';
import { adressePrivee, cleAdresse } from '../apps/server/src/debit.ts';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let x: Faux; const nav = (q: Banc) => new Navigateur(q.port), jeton = (c: string) => c.repeat(43);
beforeAll(async () => { x = await new Faux().ouvrir(); }); afterAll(() => x.fermer());

describe('places dans le monde', () => {
  const demander = (c: Banc, token: string, ip?: string) => fetch(`http://127.0.0.1:${c.port}/salle/matchmake/joinOrCreate/${ROOM}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(ip && { 'x-forwarded-for': ip }) }, body: JSON.stringify({ protocol: PROTOCOL, token }) }).then(async (r) => ({ ok: r.ok, t: await r.text() }));
  test('demandes anonymes ou répétées : le monde reste ouvert, et une même maison y entre à dix', async () => {
    const c = await banc(2616, { adresse: ADRESSE, fournisseurs: x.liste, relais: 1 }); try {
      const h = await Voyageur.profil(c.port), r = await Promise.all(Array.from({ length: 40 }, () => demander(c, jeton('x')))); expect(r.every((q) => !q.ok && /Jeton de profil inconnu/.test(q.t))).toBe(true); await (await Voyageur.arriver(c.port, undefined, h)).partir();
      const moi = await Promise.all(Array.from({ length: 40 }, () => demander(c, h.token, '198.51.100.1'))); expect(moi.filter((q) => q.ok).length, 'une personne ne retient pas tout').toBeLessThanOrEqual(2);
      const foule = await Promise.all(Array.from({ length: 24 }, () => Voyageur.profil(c.port))), f = await Promise.all(foule.map((s, i) => demander(c, s.token, `10.9.8.${i}, 198.51.100.2`))); expect(f.filter((q) => q.ok).length, 'une adresse non plus, même en inventant l’en-tête').toBeLessThanOrEqual(8); expect(f.find((q) => !q.ok)!.t, 'le client ne doit pas croire son jeton perdu').not.toMatch(/jeton|token|profil|auth/i);
      const maison: Voyageur[] = []; for (let i = 0; i < 10; i++) maison.push(await Voyageur.arriver(c.port)); expect(maison).toHaveLength(10); for (const v of maison) await v.partir();
    } finally { await c.fermer(); }
  }, 90_000);
  test('un billet refusé faute de place reste bon', async () => {
    const c = await banc(2617, { adresse: ADRESSE, fournisseurs: x.liste, joueursMax: 1 }); try {
      const n = nav(c); await n.connecter(x, 'discord', 'p-1'); const s = await n.billet(), o = await Voyageur.arriver(c.port); await expect(Voyageur.arriver(c.port, undefined, s)).rejects.toThrow(/complet/); await o.partir(); await pause(200); const v = await Voyageur.arriver(c.port, undefined, s); expect(v.id).toBe(s.player); await v.partir();
    } finally { await c.fermer(); }
  }, 60_000);
});

test('IPv6 : tout un /64 compte pour un, et personne ne chasse la connexion d’un autre', async () => {
  const c = await banc(2618, { adresse: ADRESSE, fournisseurs: x.liste, relais: 1, profilsParMinute: 30 }); try {
    const v = nav(c), r = x.accepter(await v.depart('discord'), 'v6'); let k = 0; const ip = (pre: string) => `${pre}:${(k >> 8).toString(16)}:0:0:${(k++ & 255).toString(16)}`, envoi = (chemin: string, a: string, corps: string) => fetch(`http://127.0.0.1:${c.port}${chemin}`, { method: 'POST', headers: { origin: ADRESSE, 'content-type': 'application/json', 'x-forwarded-for': a }, body: corps }).then(async (q) => { await q.arrayBuffer(); return q.status; });
    const l = await Promise.all(Array.from({ length: 60 }, () => envoi('/api/compte/depart', ip('2001:db8:0:1'), '{"fournisseur":"discord"}'))); expect(l.filter((q) => q === 200)).toHaveLength(10);
    const p = await Promise.all(Array.from({ length: 60 }, () => envoi('/api/invite', ip('2001:db8:0:2'), '{}'))); expect(p.filter((q) => q === 201)).toHaveLength(30); expect(await envoi('/api/invite', '2001:db8:0:3::1', '{}'), 'le voisin n’est pas gêné').toBe(201); expect(await envoi('/api/invite', '::ffff:192.0.2.7', '{}')).toBe(201);
    for (let i = 0; i < 55; i++) await Promise.all(Array.from({ length: 100 }, () => envoi('/api/compte/depart', `2001:db8:${(++k).toString(16)}:1::1`, '{"fournisseur":"discord"}'))); expect(await v.revenir(r), 'la victime revient').toBe('ok');
  } finally { await c.fermer(); }
}, 120_000);

test('joueurs présents par adresse : plafond, compté par /64, sans effet sous une adresse privée', async () => {
  const essai = async (o: Parameters<typeof banc>[1], n: number, ip: (i: number) => string) => {
    const c = await banc(2616, { relais: 1, ...o }), avis = vi.spyOn(console, 'warn').mockImplementation(() => {}); try {
      const l: Voyageur[] = [], vrai = globalThis.fetch; let refus = ''; const p = await Promise.all(Array.from({ length: n }, () => Voyageur.profil(c.port)));
      for (const [i, s] of p.entries()) { vi.stubGlobal('fetch', (u: string, q: RequestInit = {}) => { const h = new Headers(q.headers); h.set('x-forwarded-for', ip(i)); return vrai(u, { ...q, headers: h }); }); try { l.push(await Voyageur.arriver(c.port, undefined, s)); } catch (e) { refus = (e as Error).message; } }
      let retour = false; if (l.length) { await Voyageur.arriver(c.port, undefined, l[0]!.session).then((v) => { retour = true; l.push(v); }, () => {}); } vi.unstubAllGlobals(); const dits = avis.mock.calls.length; for (const v of l) await v.partir().catch(() => {}); return { entres: l.length - +retour, refus, retour, dits };
    } finally { vi.unstubAllGlobals(); avis.mockRestore(); await c.fermer(); }
  };
  const plein = await essai({}, 14, (i) => `2001:db8:0:7::${i + 1}`); expect(plein).toMatchObject({ entres: 12, retour: true, dits: 1 }); expect(plein.refus).toMatch(/12 joueurs/); expect(plein.refus).not.toMatch(/jeton|token|profil|auth/i);
  expect((await essai({ parAdresse: 3 }, 6, (i) => (i % 2 ? '203.0.113.1' : '203.0.113.2'))).entres).toBe(6); expect((await essai({ parAdresse: 0 }, 14, () => '203.0.113.1')).entres).toBe(14);
  expect(await essai({ parAdresse: 3 }, 6, () => '172.18.0.1'), 'relais non reconnu : on prévient, on ne ferme pas').toMatchObject({ entres: 6, dits: 1 });
}, 120_000);
test('adresses privées', () => { for (const a of ['10.1.2.3', '172.18.0.1', '192.168.1.4', '127.0.0.1', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '100.64.0.1', undefined]) expect(adressePrivee(cleAdresse(a)), a).toBe(true); for (const a of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '2001:db8::1', '2a01:e0a::1']) expect(adressePrivee(cleAdresse(a)), a).toBe(false); });
