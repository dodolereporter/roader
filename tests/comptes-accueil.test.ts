/** Ce que l'accueil attend de la connexion : l'étape où l'on était, et si la partie vient du compte. */
import { afterEach, expect, test, vi } from 'vitest';
import type { EtatCompte } from '@roader/protocol';

afterEach(() => { vi.unstubAllGlobals(); });
const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
async function page(onglet: ReturnType<typeof memoire>, href: string, compte: EtatCompte['compte'], rep: Record<string, unknown> = {}, local = memoire()) {
  vi.resetModules(); const parties: string[] = []; vi.stubGlobal('localStorage', local); vi.stubGlobal('sessionStorage', onglet); vi.stubGlobal('location', { href, assign: (u: string) => { parties.push(u); }, reload: () => {} }); vi.stubGlobal('history', { replaceState: () => {} });
  vi.stubGlobal('fetch', async (u: string) => Response.json(u === '/api/compte' ? { fournisseurs: [{ cle: 'discord', nom: 'Discord' }], compte } : rep[u.split('/').at(-1)!] ?? {})); return { c: (await import('../apps/client/src/game/compte.ts')).compte, parties };
}
const partie = { id: 'j_1', nom: 'Lou', credits: 1, vehicules: 2, objets: 3, notes: 0, vu: 0 }, J = 'https://jeu.exemple.fr';
test.each(['ok', 'annule', 'rate'])('retour « %s » : on reprend à la même étape, une seule fois, l’invitation gardée et rien dans l’adresse', async (mot) => {
  const o = memoire(); o.setItem('roader.invitation', 'CODE123'); const a = await page(o, J + '/', null, { depart: { aller: 'https://discord.com/x' } }); await a.c.partir('discord', false, 'connexion'); expect(a.parties).toEqual(['https://discord.com/x']);
  const b = await page(o, `${J}/?compte=${mot}`, null); expect(b.c.etapeRetour()).toBe('connexion'); expect(b.c.etapeRetour()).toBeNull(); expect(o.getItem('roader.invitation')).toBe('CODE123');
});
test('départ sans étape, étape trop vieille ou abîmée : on reprend au début', async () => {
  const o = memoire(), a = await page(o, J, null, { depart: { aller: 'x' } }); await a.c.partir('discord', false, 'connexion'); await a.c.partir('discord'); expect(a.c.etapeRetour()).toBeNull(); o.setItem('roader.etape', JSON.stringify(['connexion', Date.now() - 16 * 60_000])); expect(a.c.etapeRetour()).toBeNull(); o.setItem('roader.etape', '{'); expect(a.c.etapeRetour()).toBeNull();
});
test('partie retrouvée : inconnu d’abord, puis vrai seulement si le compte en avait déjà une', async () => {
  const billet = { player: 'j_1', token: 'x'.repeat(43) }, l = memoire(); l.setItem('roader.invite', JSON.stringify(billet));
  const a = await page(memoire(), J, null); expect(a.c.get().retrouvee).toBeNull(); await a.c.entrer(); expect(a.c.get().retrouvee).toBe(false);
  const b = await page(memoire(), J, { liens: ['discord'], partie: null, gardees: [], corbeille: [] }, { rattacher: { etat: 'fait' }, billet }, l); await b.c.entrer(); expect(b.c.get().retrouvee).toBe(false);
  const c = await page(memoire(), J, { liens: ['discord'], partie, gardees: [], corbeille: [] }, { billet }); await c.c.entrer(); expect(c.c.get().retrouvee).toBe(true);
});
