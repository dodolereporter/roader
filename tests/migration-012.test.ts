/** Une partie d'avant les comptes : la migration 012 ne touche à aucune ligne, le jeton du navigateur marche toujours, puis la partie entre dans un compte. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { migrer, pglite, RACINE, type Bd } from '../apps/server/src/bd.ts';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, dossierTemporaire, Voyageur } from './serveur.outils.ts';

const M = join(RACINE, 'db/migrations'), AVANT = readdirSync(M).filter((f) => f < '012').sort(), TABLES = ['joueurs', 'modules', 'objets', 'recus', 'mouvements', 'monde', 'telephones'] as const;
const tout = async (g: Bd) => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await g.lire<{ l: object }>(`select to_jsonb(q) as l from ${t} q order by 1`)).map((r) => r.l)] as const)));
test('ancienne sauvegarde : rien ne bouge, on rejoue, puis on rattache', async () => {
  const b = await banc(2614, { url: undefined }), a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await a.partir(); await c.partir(); await b.serveur.etat.sauver(); const lus = await tout(b.serveur.etat.bd); await b.fermer();
  const { d, effacer } = dossierTemporaire(), g = await pglite(d); await g.lot([{ sql: 'create table migrations (nom text primary key, le timestamptz not null default now())' }]); for (const f of AVANT) await g.lot([{ sql: readFileSync(join(M, f), 'utf8') }, { sql: 'insert into migrations (nom) values ($1)', params: [f] }]);
  await g.lot(TABLES.map((n) => ({ sql: `insert into ${n} select * from jsonb_populate_recordset(null::${n}, $1::jsonb)`, params: [JSON.stringify(lus[n])] }))); const avant = await tout(g); expect(await migrer(g)).toContain('012_comptes.sql'); expect(await tout(g)).toEqual(avant); expect(await migrer(g)).toEqual([]); await g.fermer();
  const x = await new Faux().ouvrir(), n = await banc(2614, { dossier: d, url: undefined, adresse: ADRESSE, fournisseurs: x.liste }); try {
    const v = await Voyageur.arriver(n.port, undefined, a.session); expect(v.id).toBe(a.id); expect(v.me.friends).toEqual([c.id]); await v.partir(); const w = new Navigateur(n.port); await w.connecter(x, 'google', 'ancien'); expect((await w.post('rattacher', {}, a.session.token)).v).toEqual({ etat: 'fait' }); await n.redemarrer(); expect((await w.billet()).player).toBe(a.id); const r = await Voyageur.arriver(n.port, undefined, c.session); expect(r.id, 'l’ami, sans compte, joue comme avant').toBe(c.id); await r.partir();
  } finally { await n.fermer(); await x.fermer(); effacer(); }
}, 120_000);
