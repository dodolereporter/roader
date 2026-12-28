/** Sans clés, la connexion n'existe pas : ni bouton, ni chemin, ni session, même avec un vieux cookie ou l'adresse seule. */
import { expect, test } from 'vitest';
import { fournisseursDe } from '../apps/server/src/fournisseurs.ts';
import { ADRESSE } from './comptes.outils.ts';
import { banc, Voyageur } from './serveur.outils.ts';

test.each([['rien de réglé', {}], ['adresse seule', { ADRESSE_PUBLIQUE: ADRESSE }], ['identifiants sans secret', { ADRESSE_PUBLIQUE: ADRESSE, DISCORD_ID: '123', GOOGLE_ID: '456' }]] as [string, Record<string, string>][])('%s', async (_n, env) => {
  const r = fournisseursDe(env, () => {}), c = await banc(2612, { adresse: r.adresse?.origin, fournisseurs: r.liste }); try {
    const U = `http://localhost:${c.port}`, cookie = `roader_compte=${'a'.repeat(43)}; __Host-roader=${'a'.repeat(43)}`; expect(r.liste).toEqual([]); expect(await (await fetch(U + '/api/compte', { headers: { cookie } })).json()).toEqual({ fournisseurs: [], compte: null });
    for (const k of ['depart', 'rattacher', 'billet', 'reprendre', 'effacer', 'delier', 'sortir', 'supprimer', 'recuperer', 'detruire', 'avis/apple']) for (const f of ['discord', 'google', 'apple']) { const q = await fetch(`${U}/api/compte/${k}`, { method: 'POST', headers: { origin: ADRESSE, cookie, 'content-type': 'application/json' }, body: JSON.stringify({ fournisseur: f, sur: true, garder: false, payload: 'x' }) }); expect(q.ok && k !== 'sortir', `${k} ${f} ${q.status}`).toBe(false); expect(q.headers.get('set-cookie') ?? '').not.toMatch(/roader[^=]*=[\w-]{20}/); }
    for (const f of ['discord', 'google', 'apple']) { const q = await fetch(`${U}/api/compte/retour/${f}?code=x&state=${'s'.repeat(43)}`, { headers: { cookie }, redirect: 'manual' }); expect(q.headers.get('location')).toBe('/?compte=rate'); expect(q.headers.get('set-cookie') ?? '').not.toMatch(/roader[^=]*=[\w-]{20}/); }
    expect(c.serveur.comptes.comptes.size + c.serveur.comptes.sessions.size).toBe(0); const v = await Voyageur.arriver(c.port); expect(v.id).toBeTruthy(); await v.partir();
  } finally { await c.fermer(); }
}, 60_000);
