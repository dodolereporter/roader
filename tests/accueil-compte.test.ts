/** Première arrivée et connexion : ce que devient l'étape selon la façon dont on revient sur la page. */
import { afterEach, expect, test, vi } from 'vitest';
import type { EtatCompte } from '@roader/protocol';

afterEach(() => { vi.unstubAllGlobals(); });
const memoire = (o: Record<string, string> = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
const J = 'https://jeu.exemple.fr/', billet = { player: 'j_1', token: 'x'.repeat(43) }, partie = { id: 'j_1', nom: 'Lou', credits: 1, vehicules: 2, objets: 3, notes: 0, vu: 0 }, de = (p: typeof partie | null): EtatCompte['compte'] => ({ liens: ['discord'], partie: p, gardees: [], corbeille: [] });
/** Une page chargée : la connexion se fait pendant le chargement, puis l'accueil en tient compte. */
async function page(local: ReturnType<typeof memoire>, mot: string | null, c: EtatCompte['compte']) {
  vi.resetModules(); const href = J + (mot ? `?compte=${mot}` : ''); vi.stubGlobal('localStorage', local); vi.stubGlobal('sessionStorage', memoire()); vi.stubGlobal('location', { href, search: new URL(href).search, assign() {}, reload() {} }); vi.stubGlobal('history', { replaceState() {} });
  vi.stubGlobal('fetch', async (u: string) => Response.json(u === '/api/compte' ? { fournisseurs: [{ cle: 'discord', nom: 'Discord' }], compte: c } : u.endsWith('rattacher') ? { etat: 'fait' } : u.endsWith('billet') ? billet : {}));
  const { compte } = await import('../apps/client/src/game/compte.ts'), a = await import('../apps/client/src/ui/accueil.ts'); await compte.entrer(); a.revenu(); return { compte, ...a };
}
const garde = () => memoire({ 'roader.invite': JSON.stringify(billet) });
test('compte tout neuf : la porte est franchie, le parcours continue', async () => { for (const l of [memoire(), garde()]) { const p = await page(l, 'ok', de(null)); expect(p.accueil.get().etape).toBe('pseudo'); expect(p.compte.get().mot).toMatch(/connecté/); } });
test('partie retrouvée au retour de Discord : on entre en jeu, et le parcours ne revient plus', async () => { const l = memoire(); expect((await page(l, 'ok', de(partie))).accueil.get().etape).toBeNull(); expect((await page(l, null, de(partie))).accueil.get().etape).toBeNull(); });
test.each([['annule', /annulée/], ['rate', /pas abouti/], ['expire', /trop attendu/]])('retour « %s » : même étape, et on dit pourquoi', async (m, dit) => { const l = garde(); await page(l, null, null); const p = await page(l, m, null); expect(p.accueil.get()).toMatchObject({ etape: 'porte', ancien: true }); expect(p.compte.get().mot).toMatch(dit); });
test('« ok » écrit dans l’adresse sans connexion réelle : rien n’avance', async () => { const p = await page(memoire(), 'ok', null); expect(p.accueil.get().etape).toBe('porte'); expect(p.compte.get().mot).toMatch(/pas abouti/); });
test('page rechargée à chaque étape, connecté ou non : on y reste', async () => {
  for (const c of [null, de(partie)]) for (const etape of ['porte', 'pseudo', 'perso', 'reglages', 'ami', 'vehicule']) { const l = memoire({ 'roader.accueil': JSON.stringify({ etape, faites: etape === 'porte' ? [] : ['porte'], ancien: false }) }); for (let n = 0; n < 2; n++) expect((await page(l, null, c)).accueil.get().etape, `${etape} ${c ? 'connecté' : 'sans compte'}`).toBe(etape); }
});
