/** Une vieille clé morte dans le navigateur ne bloque pas la page : effacée par le premier refus, la demande repart une fois, pour le même compte seulement. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc, x: Faux; const SESSION = '__Host-roader', COTE = '__Host-roader-cote';
beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2632, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { vi.unstubAllGlobals(); await b.fermer(); await x.fermer(); });
test('clé morte et partie gardée de côté : la page entre toute seule dans le jeu', async () => {
  const a = await Voyageur.arriver(b.port), f = b.serveur.etat.joueurs.get(a.id)!; f.name = 'Lou reprise'; b.serveur.etat.sale('joueurs', a.id); await a.partir(); await jusqua(() => !b.serveur.partie.present(a.id), 'départ'); const n = new Navigateur(b.port); await n.connecter(x, 'apple', 'r1'); await n.post('rattacher', {}, a.session.token);
  const payload = x.signer({ iss: 'https://appleid.apple.com', aud: 'fr.exemple.jeu', iat: Math.floor(Date.now() / 1000) + 2, events: JSON.stringify({ type: 'account-deleted', sub: 'r1' }) }); expect((await n.demander('/api/compte/avis/apple', { payload })).status).toBe(200); await n.etat(); expect(n.cookies.has(COTE)).toBe(true); n.cookies.set(SESSION, { v: 'M'.repeat(43), attributs: '' });
  vi.resetModules(); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} }); vi.stubGlobal('location', { href: ADRESSE + '/', reload() {} }); vi.stubGlobal('history', { replaceState() {} }); const codes: number[] = [], vrai = fetch;
  vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => { if (!u.startsWith('/')) return vrai(u, o); const h = (o.headers ?? {}) as Record<string, string>, r = await n.demander(u, o.method === 'POST' ? JSON.parse(o.body as string) : undefined, h['x-compte'] ? { 'x-compte': h['x-compte'] } : {}); if (o.method === 'POST') codes.push(r.status); return r; });
  const { compte } = await import('../apps/client/src/game/compte.ts'), s = await compte.entrer(); expect(s?.player).toBe(a.id); expect(codes, 'un refus, puis une seule reprise').toEqual([401, 200]);
}, 60_000);
