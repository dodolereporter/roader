/** Une partie d'avant l'inventaire, dans une base d'avant ses colonnes, ouverte deux fois : chaque objet est là, à sa place, une seule fois. */
import { cpSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { itemDef, RANGEMENTS, type ItemEnt, type ItemKey, type ItemLoc } from '@roader/content';
import { migrer, pglite, postgres } from '../apps/server/src/bd.ts';
import { banc, dossierTemporaire, Voyageur, type Banc } from './serveur.outils.ts';
import { fautes } from './regle.outils.ts';

const S = JSON.parse(readFileSync(new URL('./sauvegardes/coffre-a8901ca.json', import.meta.url), 'utf8')) as { session: Voyageur['session']; tables: Record<string, Record<string, unknown>[]> }, moi = S.session.player, SQL = new URL('../db/migrations/', import.meta.url).pathname;
const MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).filter((k) => !['sac_dos', 'cache'].includes(k) && !itemDef(k).wall && RANGEMENTS[k]!.places.length >= 4 && RANGEMENTS[k]!.dim.every((d) => d > 0.12))[0]!;
test('vieille partie ouverte deux fois', async () => {
  const { d, effacer } = dossierTemporaire(), vieux = dossierTemporaire(), avant = join(vieux.d, 'migrations'); mkdirSync(avant); for (const f of readdirSync(SQL)) if (f < '017') cpSync(join(SQL, f), join(avant, f));
  const auto = S.tables.modules!.map((m) => (m.donnees as { e: { id: string; owner: string; tow: string | null; pose: { p: number[] } } }).e).find((e) => e.owner === moi && !e.tow)!, p = auto.pose.p, neufs: ItemEnt[] = [];
  const mettre = (id: string, def: ItemKey, loc: ItemLoc) => neufs.push({ id, type: 'item', rev: 1, def, color: '#aa7744', owner: moi, loc, state: { on: false, open: false, feet: true }, tag: { origin: 'Hérité', km: 12, restored: 1, signed: [] } } as ItemEnt);
  mettre('v_depot', MEUBLE, { at: 'consigne', player: moi }); mettre('v_dehors', MEUBLE, { at: 'monde', p: [p[0]! + 4, p[1]!, p[2]!], yaw: 0 }); mettre('v_main', 'gourde', { at: 'main', player: moi }); mettre('v_bord', 'radio', { at: 'module', module: auto.id, p: [0, 0.6, 0], yaw: 0, on: null }); for (const rang of [0, 1]) { mettre('v_tasse' + rang, 'tasse', { at: 'meuble', meuble: 'v_depot', rang }); mettre('v_gourde' + rang, 'gourde', { at: 'meuble', meuble: 'v_dehors', rang }); }
  const tables = { ...S.tables, objets: [...S.tables.objets!, ...neufs.map((i) => ({ id: i.id, proprietaire: moi, rev: 1, lieu: i.loc.at, porteur: i.loc.at === 'main' ? moi : null, module: i.loc.at === 'module' ? i.loc.module : null, donnees: i }))] };
  const PG = process.env.ROADER_ESSAI_PG, g = PG ? await postgres(PG) : await pglite(d); await migrer(g, avant); await g.lot(Object.entries(tables).filter(([, l]) => l.length).map(([n, l]) => ({ sql: `insert into ${n} select * from jsonb_populate_recordset(null::${n}, $1::jsonb)`, params: [JSON.stringify(l)] }))); await g.fermer();
  const biens = (b: Banc) => new Map([...b.serveur.etat.objets.values()].filter((i) => i.owner && !i.butin && !i.fret).map((i) => [i.id, i])), voir = (b: Banc) => Object.fromEntries([...biens(b)].map(([k, i]) => [k, structuredClone({ def: i.def, owner: i.owner, color: i.color, loc: i.loc, tag: i.tag, state: i.state })]));
  const attendus = tables.objets.map((o) => o.donnees as ItemEnt).filter((i) => i.owner && !i.butin && !i.fret), ids = attendus.map((i) => i.id).sort();

  let b = await banc(2648, { dossier: d }); expect([...biens(b).keys()].sort(), 'rien de perdu, rien en double').toEqual(ids); for (const i of attendus) { const n = biens(b).get(i.id)!; expect([n.def, n.owner, n.loc], i.id).toEqual([i.def, i.owner, i.loc]); }
  const v = await Voyageur.arriver(b.port, undefined, S.session); expect(v.id).toBe(moi); expect(attendus.filter((i) => i.owner === moi && !v.items.has(i.id)).map((i) => i.id), 'tout ce qui est à soi se voit').toEqual([]);
  // on se sert des nouvelles places avant de refermer
  const P = b.serveur.partie, E = b.serveur.etat; P.deplacer(E.objets.get('v_main')!, { at: 'poche', player: moi, rang: 0 }); P.deplacer(E.objets.get('v_tasse0')!, { at: 'casier', module: auto.id, casier: 'gants', rang: 0 }); expect(fautes(P, ids)).toEqual([]); await v.partir(); const ferme = voir(b); await b.serveur.fermer();

  b = await banc(2648, { dossier: d }); expect(voir(b), 'seconde ouverture : tout est resté en place').toEqual(ferme); expect(fautes(b.serveur.partie, ids)).toEqual([]); await v.entrer(); expect(v.items.get('v_main')?.loc).toEqual({ at: 'poche', player: moi, rang: 0 }); expect([...biens(b).keys()].sort()).toEqual(ids); await v.partir(); await b.fermer(); effacer(); vieux.effacer();
}, 180_000);
