/** La clé d'une partie n'est jamais écrasée dans le navigateur : c'est parfois la seule qui l'ouvre. */
import { afterEach, expect, test, vi } from 'vitest';
import type { Session } from '@roader/protocol';
import { ADRESSE } from './comptes.outils.ts';
import { banc, dossierTemporaire, pause, Voyageur, type Banc } from './serveur.outils.ts';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
type Memoire = Map<string, string>; const L = 'roader.laissees', I = 'roader.invite', lire = (m: Memoire, k: string) => JSON.parse(m.get(k) ?? 'null') as never;
/** Ouvre la page du jeu sur ce serveur, avec le stockage de ce navigateur, et attend d'être entré. */
async function ouvrir(c: Banc, m: Memoire) {
  vi.resetModules(); const mettre = (k: string, v: string) => { m.set(k, v); }; vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: mettre, removeItem: (k: string) => { m.delete(k); } }); vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }); vi.stubGlobal('history', { replaceState: () => {} }); vi.stubGlobal('location', { href: ADRESSE + '/', host: `localhost:${c.port}`, protocol: 'http:', reload: () => {} });
  const vrai = fetch; vi.stubGlobal('fetch', (u: string, o?: RequestInit) => vrai(typeof u === 'string' && u.startsWith('/') ? `http://localhost:${c.port}${u}` : u, o)); const { Net } = await import('../apps/client/src/game/net.ts'), { compte } = await import('../apps/client/src/game/compte.ts'); let moi = ''; const net = new Net({ hello: (h) => { moi = h.you; } }, () => {}, () => {}); await net.connect(); for (let k = 0; k < 200 && !moi; k++) await pause(20); net.close(); await pause(150); vi.unstubAllGlobals(); return { moi, mot: compte.get().mot };
}
test('serveur relancé un moment sur une autre sauvegarde : la clé reste, la partie revient, celle d’entre-temps est gardée', async () => {
  const d1 = dossierTemporaire(), d2 = dossierTemporaire(); let c = await banc(2613, { dossier: d1.d }); try {
    const v = await Voyageur.arriver(c.port); await v.partir(); await c.fermer(); c = await banc(2613, { dossier: d2.d }); const m: Memoire = new Map([[I, JSON.stringify(v.session)]]);
    const a = await ouvrir(c, m); expect(a.moi).not.toBe(v.id); expect(m.get(L), 'la clé d’origine').toContain(v.session.token); const b = await ouvrir(c, m); expect(b.moi, 'encore refusée : on reprend celle d’entre-temps, sans en créer une troisième').toBe(a.moi); expect((lire(m, L) as Session[])).toHaveLength(1);
    await c.fermer(); c = await banc(2613, { dossier: d1.d }); const z = await ouvrir(c, m); expect(z.moi).toBe(v.id); expect(z.mot).toMatch(/retrouvée/); expect((lire(m, I) as Session).token).toBe(v.session.token); expect((lire(m, L) as Session[]).map((s) => s.player)).toEqual([a.moi]); expect((await ouvrir(c, m)).mot, 'dit une fois').toBeNull();
  } finally { await c.fermer(); d1.effacer(); d2.effacer(); }
}, 60_000);
test('garder une clé pousse l’ancienne de côté ; une coupure entre deux écritures n’en perd aucune', async () => {
  vi.resetModules(); const m: Memoire = new Map(); let reste = 99; const bouger = (f: () => void) => { if (reste-- <= 0) throw new Error('coupé'); f(); }; vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { bouger(() => { m.set(k, v); }); }, removeItem: (k: string) => { bouger(() => { m.delete(k); }); } });
  const { garderLocale, partieLocale, ecarterLocale } = await import('../apps/client/src/game/compte.ts'), s = (c: string): Session => ({ player: 'j_' + c, token: c.repeat(43) }), tout = () => JSON.stringify([...m]);
  garderLocale(s('a')); garderLocale(s('b')); expect(partieLocale()).toEqual(s('b')); expect(lire(m, L)).toEqual([s('a')]); garderLocale(s('b')); expect(lire(m, L)).toEqual([s('a')]);
  for (const geste of [() => { garderLocale(s('a')); }, () => { garderLocale(s('c')); }, () => { ecarterLocale(); }]) for (let k = 0; k < 5; k++) { m.clear(); reste = 99; garderLocale(s('a')); garderLocale(s('b')); reste = k; try { geste(); } catch { /* coupé */ } expect(tout(), `coupure ${k}`).toContain(s('a').token); expect(tout(), `coupure ${k}`).toContain(s('b').token); } reste = 99;
});
