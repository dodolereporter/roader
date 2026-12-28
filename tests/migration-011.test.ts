/** Une partie commencée avant le rangement dans les meubles : la migration 011 n'y perd rien et n'y déplace rien. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { itemDef, type ItemEnt, type ItemKey, type ItemLoc } from '@roader/content';
import { migrer, pglite, RACINE, type Bd } from '../apps/server/src/bd.ts';
import { banc, dossierTemporaire, Voyageur } from './serveur.outils.ts';

const TABLES = ['joueurs', 'modules', 'objets', 'recus', 'mouvements', 'monde'] as const, AVANT = ['001_initial.sql', '010_communication.sql'], sql = (f: string) => readFileSync(join(RACINE, 'db/migrations', f), 'utf8');
type Ligne = Record<string, unknown>; const tout = async (g: Bd) => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await g.lire<{ l: Ligne }>(`select to_jsonb(q) as l from ${t} q order by 1`)).map((r) => r.l)] as const))) as Record<typeof TABLES[number], Ligne[]>;

test('partie en cours : tout est au même endroit après la 011, et le jeu reprend', async () => {
  // 1. une vraie partie, jouée par le serveur : deux joueurs, meubles posés, objets portés, au sol, au dépôt, à bord et montés
  const b = await banc(2598, { url: undefined }), a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), E = b.serveur.etat, P = b.serveur.partie, car = a.caravane().id, w = P.posMonde(P.sessions.get(a.id)!);
  const cree = (def: ItemKey, qui: string, loc: ItemLoc, plus: Partial<ItemEnt> = {}) => { const i = E.creerObjet(def, qui, loc, itemDef(def).color, 'Essai', plus); P.majObjet(i); return i.id; }, dehors = (x: number): ItemLoc => ({ at: 'monde', p: [w[0] + x, w[1], w[2] + 6], yaw: 0.3 });
  await a.faire({ k: 'descendre' }); await c.faire({ k: 'descendre' }); const table = cree('placard', a.id, { at: 'module', module: car, p: [-0.75, 0.52, -0.9], yaw: Math.PI / 2, on: null }), dehorsMeuble = cree('placard', a.id, dehors(3));
  const poses = [table, dehorsMeuble, cree('lampe', a.id, dehors(5)), cree('coussin', a.id, { at: 'consigne', player: a.id }), cree('tasse', a.id, { at: 'main', player: a.id }), cree('lampe', c.id, { at: 'main', player: c.id }), cree('coussin', c.id, { at: 'consigne', player: c.id }), cree('mec_batterie', a.id, { at: 'installe', site: a.voiture().id })];
  E.creerObjet('lampe', null, dehors(9), '#ffffff', 'Trouvaille'); const jeton = a.session; await a.partir(); await c.partir(); await E.sauver(); expect([...E.objets.values()].filter((i) => i.loc.at === 'meuble')).toHaveLength(0);
  const lus = Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await E.bd.lire<{ l: Ligne }>(`select to_jsonb(q) as l from ${t} q order by 1`)).map((r) => r.l)] as const))) as Record<typeof TABLES[number], Ligne[]>; await b.fermer();
  for (const l of ['monde', 'main', 'module', 'consigne', 'installe']) expect(lus.objets.some((o) => o.lieu === l), `un objet « ${l} »`).toBe(true); for (const id of poses) expect(lus.objets.some((o) => o.id === id)).toBe(true);

  // 2. la même partie dans une base d'avant : seulement 001 et 010
  const { d, effacer } = dossierTemporaire(), g = await pglite(d);
  await g.lot([{ sql: 'create table migrations (nom text primary key, le timestamptz not null default now())' }]); for (const f of AVANT) await g.lot([{ sql: sql(f) }, { sql: 'insert into migrations (nom) values ($1)', params: [f] }]);
  await g.lot(TABLES.map((n) => ({ sql: `insert into ${n} select * from jsonb_populate_recordset(null::${n}, $1::jsonb)`, params: [JSON.stringify(lus[n])] })));
  const avant = await tout(g); expect(avant).toEqual(lus); const change = `update objets set lieu = 'meuble', module = null, porteur = null where id = '${poses[2]}'`; await expect(g.lot([{ sql: change }]), 'l’ancienne base refuse encore un objet dans un meuble').rejects.toThrow(/objets_lieu_check/);

  // 3. la migration elle-même, par le code du serveur : mêmes lignes, au caractère près ; la relancer ne fait rien
  expect((await migrer(g))[0], 'puis celles d’après').toBe('011_rangement.sql'); expect(await tout(g)).toEqual(avant); expect(await migrer(g)).toEqual([]);
  await expect(g.lot([{ sql: `update objets set lieu = 'poubelle' where id = '${poses[2]}'` }]), 'les lieux inconnus restent refusés').rejects.toThrow(/objets_lieu_check/); expect(await tout(g)).toEqual(avant); await g.fermer();

  // 4. le serveur rouvre cette base, le joueur retrouve tout, puis range
  const n = await banc(2598, { dossier: d, url: undefined }); try {
    const M = n.serveur.etat; for (const o of avant.objets) { const i = M.objets.get(o.id as string); expect(i, o.id as string).toBeDefined(); expect(i!.loc, i!.def).toEqual((o.donnees as unknown as ItemEnt).loc); expect(i!.owner).toBe(o.proprietaire); }
    for (const m of avant.modules) expect(M.modules.get(m.id as string)?.e).toMatchObject({ owner: m.proprietaire, tow: m.attele_a }); for (const j of avant.joueurs) expect(M.joueurs.get(j.id as string)).toMatchObject({ credits: j.credits, mat: j.materiaux });
    const r = await Voyageur.arriver(n.port, undefined, jeton); expect(r.id).toBe(a.id); for (const id of poses.slice(0, 5)) expect(r.items.has(id), 'renvoyé au joueur').toBe(true); expect(r.tenu()?.id).toBe(poses[4]);
    n.serveur.partie.sessions.get(r.id)!.siege = null; const q = (M.objets.get(dehorsMeuble)!.loc as { p: [number, number, number] }).p; n.placer(r, [q[0] - 1.2, q[1], q[2]]); await r.faire({ k: 'ranger', item: poses[4]!, meuble: dehorsMeuble }); await M.sauver(); await n.redemarrer();
    expect(n.serveur.etat.objets.get(poses[4]!)!.loc).toEqual({ at: 'meuble', meuble: dehorsMeuble, rang: 0 }); expect(n.serveur.etat.objets.size).toBeGreaterThanOrEqual(avant.objets.length);
  } finally { await n.fermer(); effacer(); }
}, 90000);
